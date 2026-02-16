"""
Sound Effects Matching Module
Matches blocks to sound effects from local SFX folder
"""

import os
from pathlib import Path
from typing import List, Dict, Optional
import json

BASE_DIR = Path(__file__).parent.parent
SFX_DIR = BASE_DIR / "assets" / "sfx"


async def match_sound_effects(
    blocks: List[Dict],
    job_id: str = "default"
) -> List[Optional[str]]:
    """
    Match sound effects to blocks based on tags and content
    Returns list of SFX file paths (or None if no match)
    """
    
    # Get available SFX files
    available_sfx = {}
    if SFX_DIR.exists():
        for sfx_file in SFX_DIR.glob("*.mp3"):
            name = sfx_file.stem.lower()
            available_sfx[name] = str(sfx_file)
    
    matched_sfx = []
    
    for block in blocks:
        tags = block.get("tags", [])
        description = block.get("description", "").lower()
        
        # Simple keyword matching
        matched = None
        
        # Check tags first
        for tag in tags:
            tag_lower = tag.lower()
            for sfx_name, sfx_path in available_sfx.items():
                if tag_lower in sfx_name or sfx_name in tag_lower:
                    matched = sfx_path
                    break
            if matched:
                break
        
        # Check description keywords
        if not matched:
            keywords = {
                "rain": ["rain", "raining", "rainy"],
                "thunder": ["thunder", "lightning", "storm"],
                "wind": ["wind", "windy", "breeze"],
                "fire": ["fire", "burning", "flame"],
                "water": ["water", "ocean", "sea", "wave"],
                "crowd": ["crowd", "people", "audience"],
                "footsteps": ["walk", "step", "footstep"],
                "sword": ["sword", "blade", "fight", "battle"],
            }
            
            for keyword, matches in keywords.items():
                if any(m in description for m in matches):
                    if keyword in available_sfx:
                        matched = available_sfx[keyword]
                        break
        
        matched_sfx.append(matched)
    
    return matched_sfx


def create_default_sfx_structure():
    """
    Create placeholder SFX files structure
    Users can add their own SFX files here
    """
    SFX_DIR.mkdir(parents=True, exist_ok=True)
    
    readme = SFX_DIR / "README.md"
    if not readme.exists():
        readme.write_text("""# Sound Effects Folder

Add your sound effects here as MP3 files.

Naming convention:
- rain.mp3
- thunder.mp3
- wind.mp3
- fire.mp3
- water.mp3
- crowd.mp3
- footsteps.mp3
- sword.mp3

The system will automatically match SFX to video blocks based on tags and content.
""")
