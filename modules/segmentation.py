"""
Cinematic Segmentation Module
Converts script into cinematic visual blocks using LLM
"""

import json
import os
from typing import List, Dict, Optional

try:
    from openai import OpenAI
except ImportError:
    OpenAI = None


async def segment_script(script: str, openai_api_key: Optional[str] = None, target_duration: Optional[float] = None) -> List[Dict]:
    """
    Segment script into cinematic visual blocks
    Returns list of blocks with descriptions, timing, and visual prompts
    
    Args:
        script: The full script text
        openai_api_key: Optional OpenAI API key for LLM-based segmentation
        target_duration: Optional target audio duration in seconds (used to calculate optimal number of blocks)
    """
    
    # Calculate optimal number of blocks based on target duration
    # Aim for 4-7 seconds per block, but adjust based on total duration
    if target_duration:
        # Calculate number of blocks: aim for 5-6 seconds per block
        optimal_blocks = max(8, min(15, int(target_duration / 5.5)))
        print(f"Target duration: {target_duration:.2f}s, creating {optimal_blocks} blocks (~{target_duration/optimal_blocks:.1f}s each)")
    else:
        optimal_blocks = 10  # Default
    
    # If no API key, use simple rule-based segmentation
    if not openai_api_key or not OpenAI:
        return simple_segmentation(script, target_duration=target_duration, num_blocks=optimal_blocks)
    
    try:
        client = OpenAI(api_key=openai_api_key)
        
        # Calculate target duration per block
        if target_duration:
            duration_per_block = target_duration / optimal_blocks
            duration_range = f"{max(3, duration_per_block - 1):.1f}-{min(8, duration_per_block + 1):.1f}"
            total_duration_note = f"Total video duration should be approximately {target_duration:.0f} seconds"
        else:
            duration_range = "4-7"
            total_duration_note = "Total video should be 45-90 seconds"
        
        prompt = f"""Convert this script into {optimal_blocks} cinematic visual blocks for a short video.

Script:
{script}

Return ONLY valid JSON (no markdown, no code blocks) with this structure:
{{
  "blocks": [
    {{
      "block_number": 1,
      "description": "Brief visual description",
      "visual_prompt": "Detailed prompt for image generation (cinematic, vertical 9:16 format)",
      "duration_seconds": {duration_range.split('-')[0] if target_duration else 5},
      "camera_motion": "zoom_in|zoom_out|pan_left|pan_right|static",
      "emotion": "epic|mystical|peaceful|adventure",
      "tags": ["tag1", "tag2"]
    }}
  ]
}}

Guidelines:
- Create exactly {optimal_blocks} blocks
- Each block should be {duration_range} seconds
- Visual prompts should be cinematic, detailed, suitable for vertical video (9:16)
- Include camera motion suggestions
- Group by location, action, and emotional shifts
- {total_duration_note}
- Distribute blocks evenly throughout the script - don't rush the beginning or end
"""

        response = client.chat.completions.create(
            model="gpt-4o-mini",  # Cheap model
            messages=[
                {"role": "system", "content": "You are a cinematic video editor. Return only valid JSON."},
                {"role": "user", "content": prompt}
            ],
            temperature=0.7,
            max_tokens=2000
        )
        
        content = response.choices[0].message.content.strip()
        
        # Remove markdown code blocks if present
        if content.startswith("```"):
            content = content.split("```")[1]
            if content.startswith("json"):
                content = content[4:]
            content = content.strip()
        
        result = json.loads(content)
        return result.get("blocks", [])
        
    except Exception as e:
        print(f"LLM segmentation failed: {e}, using simple segmentation")
        return simple_segmentation(script, target_duration=target_duration, num_blocks=optimal_blocks)


def simple_segmentation(script: str, target_duration: Optional[float] = None, num_blocks: int = 10) -> List[Dict]:
    """
    Simple rule-based segmentation as fallback
    Splits script into sentences and groups them
    
    Args:
        script: The script text
        target_duration: Optional target duration in seconds
        num_blocks: Number of blocks to create
    """
    sentences = [s.strip() for s in script.split('.') if s.strip()]
    
    if not sentences:
        # Fallback: split by paragraphs or lines
        sentences = [s.strip() for s in script.split('\n') if s.strip()]
        if not sentences:
            sentences = [script]
    
    # Calculate duration per block
    if target_duration:
        duration_per_block = target_duration / num_blocks
    else:
        duration_per_block = 5.0  # Default 5 seconds
    
    # Group sentences into blocks
    blocks = []
    sentences_per_block = max(1, len(sentences) // num_blocks)
    
    for i in range(0, len(sentences), sentences_per_block):
        if len(blocks) >= num_blocks:
            # Add remaining sentences to last block
            if blocks:
                remaining = '. '.join(sentences[i:]) + '.'
                blocks[-1]["description"] += " " + remaining[:100]
                blocks[-1]["visual_prompt"] += f" {remaining}"
            break
            
        block_sentences = sentences[i:i + sentences_per_block]
        block_text = '. '.join(block_sentences) + '.'
        
        blocks.append({
            "block_number": len(blocks) + 1,
            "description": block_text[:100],
            "visual_prompt": f"Cinematic vertical image: {block_text}. Epic, dramatic lighting, 9:16 aspect ratio, high quality",
            "duration_seconds": round(duration_per_block, 2),
            "camera_motion": ["zoom_in", "zoom_out", "pan_left", "pan_right", "static"][len(blocks) % 5],
            "emotion": ["epic", "mystical", "peaceful", "adventure"][len(blocks) % 4],
            "tags": ["cinematic", "dramatic"]
        })
    
    # Ensure we have the right number of blocks
    while len(blocks) < num_blocks:
        # Duplicate and adjust last block
        last_block = blocks[-1].copy()
        last_block["block_number"] = len(blocks) + 1
        blocks.append(last_block)
    
    return blocks[:num_blocks]
