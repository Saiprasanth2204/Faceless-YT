"""
Local AI Cinematic Shorts Generator
FastAPI backend for generating cinematic videos from scripts
"""

import os
import json
import asyncio
from datetime import datetime
from pathlib import Path
from typing import List, Dict, Optional

from fastapi import FastAPI, HTTPException
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse, HTMLResponse
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, ConfigDict

from modules.segmentation import segment_script
from modules.image_generator import generate_images
from modules.tts_generator import generate_narration
from modules.sfx_matcher import match_sound_effects
from modules.video_renderer import render_video

app = FastAPI(title="Local AI Cinematic Shorts Generator")

# CORS middleware for local development
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Mount static files
app.mount("/static", StaticFiles(directory="static"), name="static")
app.mount("/output", StaticFiles(directory="output"), name="output")
app.mount("/assets", StaticFiles(directory="assets"), name="assets")

# Project directories
BASE_DIR = Path(__file__).parent
ASSETS_DIR = BASE_DIR / "assets"
TMP_DIR = BASE_DIR / "tmp"
OUTPUT_DIR = BASE_DIR / "output"

# Ensure directories exist
ASSETS_DIR.mkdir(exist_ok=True)
(ASSETS_DIR / "images").mkdir(exist_ok=True)
(ASSETS_DIR / "audio").mkdir(exist_ok=True)
(ASSETS_DIR / "sfx").mkdir(exist_ok=True)
(ASSETS_DIR / "music").mkdir(exist_ok=True)
TMP_DIR.mkdir(exist_ok=True)
OUTPUT_DIR.mkdir(exist_ok=True)


class ScriptRequest(BaseModel):
    model_config = ConfigDict(extra='forbid')
    
    script: str
    replicate_api_key: Optional[str] = None
    openai_api_key: Optional[str] = None  # For segmentation LLM
    voice: Optional[str] = "en-GB-RyanNeural"  # Edge TTS voice (male, epic/mythological)


class GenerationStatus(BaseModel):
    model_config = ConfigDict(extra='forbid')
    
    status: str
    progress: float
    message: str
    video_path: Optional[str] = None


# Store generation status
generation_status: Dict[str, GenerationStatus] = {}


@app.get("/", response_class=HTMLResponse)
async def read_root():
    """Serve the main HTML page"""
    with open("templates/index.html", "r") as f:
        return HTMLResponse(content=f.read())


@app.post("/api/generate")
async def generate_video(request: ScriptRequest):
    """
    Main endpoint to generate video from script
    Returns immediately with job ID, processes in background
    """
    job_id = datetime.now().strftime("%Y%m%d_%H%M%S")
    
    # Initialize status
    generation_status[job_id] = GenerationStatus(
        status="queued",
        progress=0.0,
        message="Starting generation..."
    )
    
    # Start background task using asyncio (avoids Pydantic BackgroundTasks issue)
    task = asyncio.create_task(
        process_video_generation(
            job_id,
            request.script,
            request.replicate_api_key,
            request.openai_api_key,
            request.voice
        )
    )
    # Store task reference to prevent garbage collection
    # Errors are handled inside process_video_generation
    
    return {"job_id": job_id, "status": "processing"}


@app.get("/api/status/{job_id}")
async def get_status(job_id: str):
    """Get generation status"""
    if job_id not in generation_status:
        raise HTTPException(status_code=404, detail="Job not found")
    
    status = generation_status[job_id]
    
    # If complete, include video path
    if status.status == "completed" and status.video_path:
        return {
            **status.model_dump(),
            "video_url": f"/output/{Path(status.video_path).name}"
        }
    
    return status.model_dump()


@app.get("/api/video/{filename}")
async def download_video(filename: str):
    """Download generated video"""
    video_path = OUTPUT_DIR / filename
    if not video_path.exists():
        raise HTTPException(status_code=404, detail="Video not found")
    
    return FileResponse(
        video_path,
        media_type="video/mp4",
        filename=filename
    )


@app.get("/api/voices/male")
async def list_male_voices_endpoint():
    """List available male voices for TTS"""
    from modules.tts_generator import list_male_voices
    voices = await list_male_voices()
    return {"voices": voices, "recommended": "en-GB-RyanNeural"}


async def process_video_generation(
    job_id: str,
    script: str,
    replicate_api_key: Optional[str],
    openai_api_key: Optional[str],
    voice: str
):
    """
    Main processing pipeline:
    1. Segment script into cinematic blocks
    2. Generate images for each block
    3. Generate narration
    4. Match sound effects
    5. Render video with FFmpeg
    """
    try:
        # Step 1: Generate narration FIRST to know actual duration
        # Ensure we're using a male voice (fallback if not provided)
        if not voice or voice == "en-US-AriaNeural":
            voice = "en-GB-RyanNeural"
            print(f"Using default male voice: {voice}")
        
        update_status(job_id, "generating_narration", 20.0, f"Generating narration with voice: {voice}...")
        print(f"Generating narration with voice: {voice}")
        print(f"Full script length: {len(script)} characters")
        narration_path = await generate_narration(script, voice, job_id)
        
        # Get actual audio duration
        import subprocess as sp
        result = sp.run([
            "ffprobe",
            "-v", "error",
            "-show_entries", "format=duration",
            "-of", "default=noprint_wrappers=1:nokey=1",
            narration_path
        ], capture_output=True, text=True)
        
        audio_duration = None
        if result.returncode == 0:
            try:
                audio_duration = float(result.stdout.strip())
                print(f"Audio duration: {audio_duration:.2f} seconds")
            except:
                pass
        
        # Step 2: Segment script with audio duration in mind
        update_status(job_id, "segmenting", 30.0, "Segmenting script into cinematic blocks...")
        blocks = await segment_script(script, openai_api_key, target_duration=audio_duration)
        
        # Adjust block durations to match audio duration
        if audio_duration and blocks:
            total_block_duration = sum(b.get("duration_seconds", 5) for b in blocks)
            if total_block_duration != audio_duration:
                print(f"Adjusting block durations: {total_block_duration:.2f}s -> {audio_duration:.2f}s")
                # Scale durations proportionally
                scale_factor = audio_duration / total_block_duration
                for block in blocks:
                    block["duration_seconds"] = round(block.get("duration_seconds", 5) * scale_factor, 2)
                print(f"Adjusted durations: {sum(b.get('duration_seconds', 5) for b in blocks):.2f}s")
        
        blocks_file = TMP_DIR / f"{job_id}_blocks.json"
        with open(blocks_file, "w") as f:
            json.dump(blocks, f, indent=2)
        
        # Step 3: Generate images
        if not replicate_api_key:
            update_status(job_id, "error", 0.0, "Replicate API key is required for image generation")
            raise ValueError("Replicate API key is required")
        
        update_status(job_id, "generating_images", 50.0, f"Generating {len(blocks)} images with Replicate...")
        print(f"Starting image generation for {len(blocks)} blocks with Replicate API key: {replicate_api_key[:10]}...")
        image_paths = await generate_images(blocks, replicate_api_key, job_id)
        print(f"Successfully generated {len(image_paths)} images")
        
        # Verify audio file exists and get its duration
        import subprocess as sp
        if Path(narration_path).exists():
            result = sp.run([
                "ffprobe",
                "-v", "error",
                "-show_entries", "format=duration",
                "-of", "default=noprint_wrappers=1:nokey=1",
                narration_path
            ], capture_output=True, text=True)
            if result.returncode == 0:
                try:
                    duration = float(result.stdout.strip())
                    print(f"Generated narration duration: {duration:.2f} seconds")
                    # Estimate: ~150 words per minute = ~2.5 words per second
                    # Average word length ~5 chars, so ~12.5 chars per second
                    estimated_duration = len(script.split()) / 2.5
                    print(f"Estimated duration based on script: {estimated_duration:.2f} seconds")
                except:
                    pass
        
        # Step 4: Match sound effects
        update_status(job_id, "matching_sfx", 70.0, "Matching sound effects...")
        sfx_paths = await match_sound_effects(blocks, job_id)
        
        # Verify we have enough images for all blocks
        if len(image_paths) < len(blocks):
            print(f"Warning: Only {len(image_paths)} images for {len(blocks)} blocks. Repeating last image.")
            # Repeat last image for remaining blocks
            while len(image_paths) < len(blocks):
                image_paths.append(image_paths[-1])
        
        # Step 5: Render video
        update_status(job_id, "rendering", 80.0, f"Rendering video with {len(blocks)} blocks ({sum(b.get('duration_seconds', 5) for b in blocks):.1f}s total)...")
        video_path = await render_video(
            image_paths=image_paths,
            narration_path=narration_path,
            sfx_paths=sfx_paths,
            blocks=blocks,
            job_id=job_id
        )
        
        # Complete
        update_status(
            job_id,
            "completed",
            100.0,
            "Video generation complete!",
            str(video_path)
        )
        
    except Exception as e:
        import traceback
        error_details = f"Error: {str(e)}\n{traceback.format_exc()}"
        print(f"Video generation error for job {job_id}:\n{error_details}")
        update_status(
            job_id,
            "error",
            0.0,
            f"Error: {str(e)}"
        )
        raise


def update_status(job_id: str, status: str, progress: float, message: str, video_path: Optional[str] = None):
    """Update generation status"""
    generation_status[job_id] = GenerationStatus(
        status=status,
        progress=progress,
        message=message,
        video_path=video_path
    )


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
