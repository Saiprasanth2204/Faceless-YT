"""
Video Rendering Module
Renders final video using FFmpeg with camera motion
"""

import subprocess
import json
import subprocess as sp
from pathlib import Path
from typing import List, Dict, Optional

BASE_DIR = Path(__file__).parent.parent
OUTPUT_DIR = BASE_DIR / "output"
TMP_DIR = BASE_DIR / "tmp"


async def render_video(
    image_paths: List[str],
    narration_path: str,
    sfx_paths: List[Optional[str]],
    blocks: List[Dict],
    job_id: str = "default"
) -> str:
    """
    Render final video with:
    - Image clips with camera motion
    - Narration audio
    - Sound effects
    - Background music (optional)
    """
    
    output_path = OUTPUT_DIR / f"{job_id}_final.mp4"
    
    # Step 1: Create video clips from images with motion
    clip_paths = []
    for i, (image_path, block) in enumerate(zip(image_paths, blocks)):
        clip_path = TMP_DIR / f"{job_id}_clip_{i:02d}.mp4"
        duration = block.get("duration_seconds", 5)
        motion = block.get("camera_motion", "zoom_in")
        
        await create_image_clip_with_motion(
            image_path=image_path,
            output_path=clip_path,
            duration=duration,
            motion=motion
        )
        clip_paths.append(str(clip_path))
    
    # Step 2: Concatenate clips
    concat_file = TMP_DIR / f"{job_id}_concat.txt"
    with open(concat_file, "w") as f:
        for clip_path in clip_paths:
            f.write(f"file '{clip_path}'\n")
    
    video_without_audio = TMP_DIR / f"{job_id}_video_no_audio.mp4"
    subprocess.run([
        "ffmpeg",
        "-f", "concat",
        "-safe", "0",
        "-i", str(concat_file),
        "-c:v", "libx264",
        "-pix_fmt", "yuv420p",
        "-r", "30",
        str(video_without_audio),
        "-y"
    ], check=True, capture_output=True)
    
    # Step 3: Mix audio (narration + SFX + background music)
    final_audio = TMP_DIR / f"{job_id}_final_audio.mp3"
    await mix_audio(
        narration_path=narration_path,
        sfx_paths=sfx_paths,
        blocks=blocks,
        output_path=final_audio
    )
    
    # Step 4: Combine video and audio
    # Get audio duration to ensure video matches
    import subprocess as sp
    result = sp.run([
        "ffprobe",
        "-v", "error",
        "-show_entries", "format=duration",
        "-of", "default=noprint_wrappers=1:nokey=1",
        str(final_audio)
    ], capture_output=True, text=True)
    
    audio_duration = None
    if result.returncode == 0:
        try:
            audio_duration = float(result.stdout.strip())
            print(f"Audio duration: {audio_duration} seconds")
        except:
            pass
    
    # Get video duration
    result = sp.run([
        "ffprobe",
        "-v", "error",
        "-show_entries", "format=duration",
        "-of", "default=noprint_wrappers=1:nokey=1",
        str(video_without_audio)
    ], capture_output=True, text=True)
    
    video_duration = None
    if result.returncode == 0:
        try:
            video_duration = float(result.stdout.strip())
            print(f"Video duration: {video_duration} seconds")
        except:
            pass
    
    # If audio is longer than video, extend video with last frame
    if audio_duration and video_duration and audio_duration > video_duration:
        print(f"Audio ({audio_duration}s) is longer than video ({video_duration}s). Extending video...")
        extended_video = TMP_DIR / f"{job_id}_video_extended.mp4"
        extra_duration = audio_duration - video_duration
        
        # Extract last frame
        last_frame = TMP_DIR / f"{job_id}_last_frame.jpg"
        sp.run([
            "ffmpeg",
            "-sseof", "-1",
            "-i", str(video_without_audio),
            "-vsync", "0",
            "-q:v", "2",
            "-update", "1",
            str(last_frame),
            "-y"
        ], capture_output=True)
        
        # Create extension clip
        extension_clip = TMP_DIR / f"{job_id}_extension.mp4"
        sp.run([
            "ffmpeg",
            "-loop", "1",
            "-i", str(last_frame),
            "-t", str(extra_duration),
            "-vf", "scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920",
            "-c:v", "libx264",
            "-pix_fmt", "yuv420p",
            "-r", "30",
            str(extension_clip),
            "-y"
        ], capture_output=True)
        
        # Concatenate original video with extension
        concat_extended = TMP_DIR / f"{job_id}_concat_extended.txt"
        with open(concat_extended, "w") as f:
            f.write(f"file '{video_without_audio}'\n")
            f.write(f"file '{extension_clip}'\n")
        
        sp.run([
            "ffmpeg",
            "-f", "concat",
            "-safe", "0",
            "-i", str(concat_extended),
            "-c", "copy",
            str(extended_video),
            "-y"
        ], capture_output=True)
        
        video_without_audio = extended_video
    
    # Combine video and audio - use audio duration to ensure full audio plays
    subprocess.run([
        "ffmpeg",
        "-i", str(video_without_audio),
        "-i", str(final_audio),
        "-c:v", "libx264",
        "-c:a", "aac",
        "-b:a", "192k",
        "-map", "0:v:0",
        "-map", "1:a:0",
        "-shortest",  # Still use shortest, but video should now match audio
        str(output_path),
        "-y"
    ], check=True, capture_output=True)
    
    return str(output_path)


async def create_image_clip_with_motion(
    image_path: str,
    output_path: Path,
    duration: float,
    motion: str
):
    """
    Create video clip from image with camera motion using FFmpeg zoompan filter
    """
    width, height = 1080, 1920  # 9:16 vertical format
    
    # Define motion filters
    motion_filters = {
        "zoom_in": f"zoompan=z='min(zoom+0.0015,1.15)':d={int(duration * 30)}:x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)'",
        "zoom_out": f"zoompan=z='max(zoom-0.0015,1.0)':d={int(duration * 30)}:x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)'",
        "pan_left": f"zoompan=z=1.1:x='if(lte(on,{int(duration * 30)}), on*2, {int(duration * 30)}*2)':y=0:d={int(duration * 30)}",
        "pan_right": f"zoompan=z=1.1:x='if(lte(on,{int(duration * 30)}), -on*2, -{int(duration * 30)}*2)':y=0:d={int(duration * 30)}",
        "static": "scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920"
    }
    
    filter_complex = motion_filters.get(motion, motion_filters["zoom_in"])
    
    subprocess.run([
        "ffmpeg",
        "-loop", "1",
        "-i", image_path,
        "-vf", f"scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,{filter_complex}",
        "-t", str(duration),
        "-r", "30",
        "-c:v", "libx264",
        "-pix_fmt", "yuv420p",
        str(output_path),
        "-y"
    ], check=True, capture_output=True)


async def mix_audio(
    narration_path: str,
    sfx_paths: List[Optional[str]],
    blocks: List[Dict],
    output_path: Path
):
    """
    Mix narration, sound effects, and background music
    """
    # Filter out None SFX paths
    valid_sfx = [sfx for sfx in sfx_paths if sfx and Path(sfx).exists()]
    
    if not valid_sfx:
        # Just copy narration
        subprocess.run([
            "ffmpeg",
            "-i", narration_path,
            "-c:a", "libmp3lame",
            "-b:a", "192k",
            str(output_path),
            "-y"
        ], check=True, capture_output=True)
        return
    
    # Build inputs and filter complex for mixing
    inputs = ["-i", narration_path]
    filter_inputs = ["[0:a]"]
    
    for i, sfx_path in enumerate(valid_sfx):
        inputs.extend(["-i", sfx_path])
        # Lower volume for SFX (30%)
        filter_inputs.append(f"[{i+1}:a]volume=0.3")
    
    # Mix all audio tracks
    filter_complex = ",".join(filter_inputs) + f"amix=inputs={len(filter_inputs)}:duration=first:dropout_transition=2"
    
    subprocess.run([
        "ffmpeg",
        *inputs,
        "-filter_complex", filter_complex,
        "-c:a", "libmp3lame",
        "-b:a", "192k",
        str(output_path),
        "-y"
    ], check=True, capture_output=True)
