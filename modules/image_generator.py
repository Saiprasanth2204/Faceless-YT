"""
Image Generation Module
Generates images using Replicate API
"""

import os
import asyncio
from pathlib import Path
from typing import List, Dict, Optional
import httpx

BASE_DIR = Path(__file__).parent.parent
ASSETS_DIR = BASE_DIR / "assets" / "images"
ASSETS_DIR.mkdir(parents=True, exist_ok=True)


async def generate_images(
    blocks: List[Dict],
    replicate_api_key: Optional[str] = None,
    job_id: str = "default"
) -> List[str]:
    """
    Generate images for each block using Replicate
    Returns list of image file paths
    
    Rate limiting: Respects Replicate's rate limits (6 requests/minute for accounts with <$5 credit)
    """
    
    if not replicate_api_key:
        # Use placeholder images or raise error
        raise ValueError("Replicate API key required for image generation")
    
    image_paths = []
    
    # Rate limiting: 6 requests per minute = 1 request every 10 seconds
    # Add a small buffer to be safe: 11 seconds between requests
    RATE_LIMIT_DELAY = 11.0  # seconds between requests
    
    async def generate_single_image(block: Dict, index: int):
        prompt = block.get("visual_prompt", block.get("description", ""))
        prompt = f"{prompt}, vertical 9:16 aspect ratio, 1024x1792, cinematic, high quality"
        
        # Add delay between requests to respect rate limits
        if index > 0:
            await asyncio.sleep(RATE_LIMIT_DELAY)
        
        image_path = await generate_with_replicate(
            prompt=prompt,
            replicate_api_key=replicate_api_key,
            job_id=job_id,
            block_number=block.get("block_number", index + 1)
        )
        return image_path
    
    # Generate images sequentially to respect rate limits
    # This is slower but avoids hitting rate limits
    for i, block in enumerate(blocks):
        print(f"Generating image {i+1}/{len(blocks)}...")
        image_path = await generate_single_image(block, i)
        image_paths.append(image_path)
    
    return image_paths


async def generate_with_replicate(
    prompt: str,
    replicate_api_key: str,
    job_id: str,
    block_number: int
) -> str:
    """
    Generate single image using Replicate SDXL with retry logic for rate limits
    """
    import replicate
    from replicate.exceptions import ReplicateError
    
    # Set API key
    os.environ["REPLICATE_API_TOKEN"] = replicate_api_key
    
    max_retries = 3
    retry_delay = 60  # Wait 60 seconds if rate limited
    
    for attempt in range(max_retries):
        try:
            # Use SDXL model
            print(f"Generating image for block {block_number} (attempt {attempt + 1}/{max_retries})...")
            print(f"Prompt: {prompt[:100]}...")
            
            output = replicate.run(
                "stability-ai/sdxl:39ed52f2a78e934b3ba6e2a89f5b1c712de7dfea535525255b1aa35c5565e08b",
                input={
                    "prompt": prompt,
                    "aspect_ratio": "9:16",
                    "output_format": "png",
                    "output_quality": 90,
                    "num_outputs": 1
                }
            )
            
            print(f"Replicate output received: {type(output)}")
            
            # Handle different output types from Replicate
            image_data = output[0] if isinstance(output, list) else output
            print(f"Image data type: {type(image_data)}, value: {image_data}")
            
            # Save locally
            image_path = ASSETS_DIR / f"{job_id}_block_{block_number:02d}.png"
            
            # Handle FileOutput object (newer Replicate format)
            from replicate.helpers import FileOutput
            
            if isinstance(image_data, FileOutput):
                # FileOutput object - read the file content asynchronously
                print(f"FileOutput object detected, reading content...")
                # Use aread() for async reading
                file_content = await image_data.aread()
                with open(image_path, "wb") as f:
                    f.write(file_content)
                print(f"Saved FileOutput content to {image_path}")
            elif isinstance(image_data, str):
                # String URL
                print(f"Image URL: {image_data}")
                async with httpx.AsyncClient() as client:
                    response = await client.get(image_data)
                    response.raise_for_status()
                    with open(image_path, "wb") as f:
                        f.write(response.content)
            elif hasattr(image_data, 'read'):
                # File-like object - read directly
                print("Reading from file-like object")
                with open(image_path, "wb") as f:
                    content = image_data.read()
                    if isinstance(content, bytes):
                        f.write(content)
                    else:
                        f.write(content.encode())
            else:
                # Try to convert to string and check if it's a URL
                image_url = str(image_data)
                if image_url.startswith('http'):
                    print(f"Image URL (converted): {image_url}")
                    async with httpx.AsyncClient() as client:
                        response = await client.get(image_url)
                        response.raise_for_status()
                        with open(image_path, "wb") as f:
                            f.write(response.content)
                else:
                    raise ValueError(f"Unexpected output format from Replicate: {type(image_data)}, value: {image_data}")
            
            print(f"Successfully saved image to {image_path}")
            return str(image_path)
            
        except ReplicateError as e:
            error_str = str(e)
            # Check if it's a rate limit error (429)
            if "429" in error_str or "throttled" in error_str.lower() or "rate limit" in error_str.lower():
                if attempt < max_retries - 1:
                    print(f"Rate limited. Waiting {retry_delay} seconds before retry...")
                    print(f"Error details: {error_str}")
                    await asyncio.sleep(retry_delay)
                    retry_delay *= 2  # Exponential backoff
                    continue
                else:
                    print(f"Rate limit exceeded after {max_retries} attempts. Using placeholder.")
                    return create_placeholder_image(job_id, block_number)
            else:
                # Other Replicate errors
                print(f"Replicate error: {error_str}")
                if attempt < max_retries - 1:
                    await asyncio.sleep(5)  # Short delay for other errors
                    continue
                else:
                    return create_placeholder_image(job_id, block_number)
                    
        except Exception as e:
            import traceback
            error_msg = f"Error generating image for block {block_number}: {str(e)}"
            print(error_msg)
            print(f"Full traceback:\n{traceback.format_exc()}")
            
            if attempt < max_retries - 1:
                await asyncio.sleep(5)
                continue
            else:
                # Create placeholder image after all retries failed
                return create_placeholder_image(job_id, block_number)
    
    # Should never reach here, but just in case
    return create_placeholder_image(job_id, block_number)


def create_placeholder_image(job_id: str, block_number: int) -> str:
    """
    Create a placeholder image if generation fails
    Falls back to a simple colored image if PIL is not available
    """
    image_path = ASSETS_DIR / f"{job_id}_block_{block_number:02d}.png"
    
    try:
        from PIL import Image, ImageDraw, ImageFont
        
        # Create a simple placeholder
        img = Image.new("RGB", (1024, 1792), color=(30, 30, 50))
        draw = ImageDraw.Draw(img)
        
        # Add text
        try:
            font = ImageFont.truetype("/System/Library/Fonts/Helvetica.ttc", 60)
        except:
            font = ImageFont.load_default()
        
        text = f"Block {block_number}\n(Placeholder)"
        bbox = draw.textbbox((0, 0), text, font=font)
        text_width = bbox[2] - bbox[0]
        text_height = bbox[3] - bbox[1]
        
        position = ((1024 - text_width) // 2, (1792 - text_height) // 2)
        draw.text(position, text, fill=(255, 255, 255), font=font)
        
        img.save(image_path)
        return str(image_path)
    except ImportError:
        # PIL not available - create a simple solid color image using ImageMagick or just return path
        # For now, create a minimal placeholder file
        print(f"Warning: Pillow not available. Creating minimal placeholder for block {block_number}")
        # Create a simple 1x1 pixel PNG (minimal valid PNG)
        minimal_png = b'\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR\x00\x00\x04\x00\x00\x00\x07\x00\x08\x02\x00\x00\x00\xd0\x8b\xb8\xc4\x00\x00\x00\tpHYs\x00\x00\x0b\x13\x00\x00\x0b\x13\x01\x00\x9a\x9c\x18\x00\x00\x00\nIDATx\x9cc\x00\x01\x00\x00\x05\x00\x01\r\n-\xdb\x00\x00\x00\x00IEND\xaeB`\x82'
        with open(image_path, 'wb') as f:
            f.write(minimal_png)
        return str(image_path)
