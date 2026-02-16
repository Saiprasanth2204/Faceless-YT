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


async def segment_script(script: str, openai_api_key: Optional[str] = None) -> List[Dict]:
    """
    Segment script into 8-12 cinematic visual blocks
    Returns list of blocks with descriptions, timing, and visual prompts
    """
    
    # If no API key, use simple rule-based segmentation
    if not openai_api_key or not OpenAI:
        return simple_segmentation(script)
    
    try:
        client = OpenAI(api_key=openai_api_key)
        
        prompt = f"""Convert this script into 8-12 cinematic visual blocks for a short video.

Script:
{script}

Return ONLY valid JSON (no markdown, no code blocks) with this structure:
{{
  "blocks": [
    {{
      "block_number": 1,
      "description": "Brief visual description",
      "visual_prompt": "Detailed prompt for image generation (cinematic, vertical 9:16 format)",
      "duration_seconds": 5,
      "camera_motion": "zoom_in|zoom_out|pan_left|pan_right|static",
      "emotion": "epic|mystical|peaceful|adventure",
      "tags": ["tag1", "tag2"]
    }}
  ]
}}

Guidelines:
- Each block should be 4-7 seconds
- Visual prompts should be cinematic, detailed, suitable for vertical video (9:16)
- Include camera motion suggestions
- Group by location, action, and emotional shifts
- Total video should be 45-90 seconds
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
        return simple_segmentation(script)


def simple_segmentation(script: str) -> List[Dict]:
    """
    Simple rule-based segmentation as fallback
    Splits script into sentences and groups them
    """
    sentences = [s.strip() for s in script.split('.') if s.strip()]
    
    # Group sentences into blocks (2-3 sentences per block)
    blocks = []
    sentences_per_block = max(2, len(sentences) // 10)
    
    for i in range(0, len(sentences), sentences_per_block):
        block_sentences = sentences[i:i + sentences_per_block]
        block_text = '. '.join(block_sentences) + '.'
        
        blocks.append({
            "block_number": len(blocks) + 1,
            "description": block_text[:100],
            "visual_prompt": f"Cinematic vertical image: {block_text}. Epic, dramatic lighting, 9:16 aspect ratio, high quality",
            "duration_seconds": 5,
            "camera_motion": ["zoom_in", "zoom_out", "pan_left", "pan_right", "static"][len(blocks) % 5],
            "emotion": ["epic", "mystical", "peaceful", "adventure"][len(blocks) % 4],
            "tags": ["cinematic", "dramatic"]
        })
    
    return blocks[:12]  # Max 12 blocks
