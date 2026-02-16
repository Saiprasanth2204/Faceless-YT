"""
Text-to-Speech Module
Generates narration using local TTS (Edge TTS)
"""

import asyncio
from pathlib import Path
from typing import Optional

BASE_DIR = Path(__file__).parent.parent
ASSETS_DIR = BASE_DIR / "assets" / "audio"


async def generate_narration(
    script: str,
    voice: str = "en-GB-RyanNeural",  # Default: male epic voice
    job_id: str = "default"
) -> str:
    """
    Generate narration audio using Edge TTS (free, local)
    Returns path to generated audio file
    """
    try:
        import edge_tts
        
        output_path = ASSETS_DIR / f"{job_id}_narration.mp3"
        
        # Ensure voice is set (fallback to male voice if not provided)
        if not voice or voice == "en-US-AriaNeural":
            voice = "en-GB-RyanNeural"  # Force male voice
        
        print(f"Generating narration with voice: {voice}")
        print(f"Script length: {len(script)} characters")
        
        # Edge TTS might have issues with very long scripts
        # Split into chunks if needed (Edge TTS limit is ~5000 characters per request)
        MAX_CHUNK_SIZE = 4000  # Safe limit
        
        if len(script) > MAX_CHUNK_SIZE:
            print(f"Script is long ({len(script)} chars), splitting into chunks...")
            # Split by sentences to avoid cutting mid-sentence
            import re
            sentences = re.split(r'(?<=[.!?])\s+', script)
            
            audio_chunks = []
            current_chunk = ""
            
            for sentence in sentences:
                if len(current_chunk) + len(sentence) + 1 > MAX_CHUNK_SIZE:
                    if current_chunk:
                        chunk_path = ASSETS_DIR / f"{job_id}_narration_chunk_{len(audio_chunks)}.mp3"
                        communicate = edge_tts.Communicate(current_chunk.strip(), voice)
                        await communicate.save(str(chunk_path))
                        audio_chunks.append(chunk_path)
                    current_chunk = sentence
                else:
                    current_chunk += " " + sentence if current_chunk else sentence
            
            # Process last chunk
            if current_chunk.strip():
                chunk_path = ASSETS_DIR / f"{job_id}_narration_chunk_{len(audio_chunks)}.mp3"
                communicate = edge_tts.Communicate(current_chunk.strip(), voice)
                await communicate.save(str(chunk_path))
                audio_chunks.append(chunk_path)
            
            # Concatenate all chunks
            if len(audio_chunks) > 1:
                print(f"Concatenating {len(audio_chunks)} audio chunks...")
                concat_list = ASSETS_DIR / f"{job_id}_concat_audio.txt"
                with open(concat_list, "w") as f:
                    for chunk in audio_chunks:
                        f.write(f"file '{chunk}'\n")
                
                import subprocess
                subprocess.run([
                    "ffmpeg",
                    "-f", "concat",
                    "-safe", "0",
                    "-i", str(concat_list),
                    "-c", "copy",
                    str(output_path),
                    "-y"
                ], check=True, capture_output=True)
                print(f"Concatenated narration saved to: {output_path}")
            else:
                # Only one chunk, just rename it
                import shutil
                shutil.move(str(audio_chunks[0]), str(output_path))
            
            return str(output_path)
        else:
            # Generate speech normally for shorter scripts
            communicate = edge_tts.Communicate(script, voice)
            await communicate.save(str(output_path))
            
            print(f"Narration saved to: {output_path}")
            return str(output_path)
        
    except ImportError:
        # Fallback: use system TTS (macOS)
        return await generate_with_system_tts(script, job_id)
    except Exception as e:
        print(f"Edge TTS failed: {e}, trying system TTS")
        return await generate_with_system_tts(script, job_id)


async def generate_with_system_tts(script: str, job_id: str) -> str:
    """
    Fallback: Use system TTS (macOS say command)
    """
    import subprocess
    
    output_path = ASSETS_DIR / f"{job_id}_narration.aiff"
    
    # Use macOS say command
    subprocess.run([
        "say",
        "-v", "Samantha",  # Good voice on macOS
        "-o", str(output_path),
        script
    ])
    
    # Convert to MP3 if ffmpeg available
    mp3_path = ASSETS_DIR / f"{job_id}_narration.mp3"
    try:
        subprocess.run([
            "ffmpeg",
            "-i", str(output_path),
            "-acodec", "libmp3lame",
            str(mp3_path),
            "-y"
        ], check=True, capture_output=True)
        return str(mp3_path)
    except:
        return str(output_path)


async def list_available_voices() -> list:
    """
    List available Edge TTS voices
    """
    try:
        import edge_tts
        voices = await edge_tts.list_voices()
        return [v["ShortName"] for v in voices]
    except:
        return ["en-US-AriaNeural", "en-US-DavisNeural", "en-US-GuyNeural"]


async def list_male_voices() -> list:
    """
    List available male Edge TTS voices (good for mythological/epic content)
    Recommended options:
    - en-GB-RyanNeural: British male, epic/mythological feel
    - en-US-DavisNeural: Deep American male
    - en-US-GuyNeural: American male
    - en-AU-WilliamNeural: Australian male, deep
    """
    try:
        import edge_tts
        voices = await edge_tts.list_voices()
        male_voices = [
            v["ShortName"] for v in voices 
            if v.get("Gender", "").lower() == "male" and v.get("Locale", "").startswith("en")
        ]
        # Prioritize epic-sounding voices
        recommended = [
            "en-GB-RyanNeural",  # British, epic
            "en-US-DavisNeural",  # Deep American
            "en-AU-WilliamNeural",  # Deep Australian
            "en-US-GuyNeural",  # American
        ]
        # Return recommended first, then others
        result = [v for v in recommended if v in male_voices]
        result.extend([v for v in male_voices if v not in result])
        return result if result else ["en-GB-RyanNeural", "en-US-DavisNeural", "en-US-GuyNeural"]
    except:
        return ["en-GB-RyanNeural", "en-US-DavisNeural", "en-US-GuyNeural"]
