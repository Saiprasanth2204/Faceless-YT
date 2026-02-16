# 🎬 Local AI Cinematic Shorts Generator

A local-first application for generating cinematic short videos from scripts. Everything runs on your machine except image generation (via Replicate API).

## ✨ Features

- **Script → Video Pipeline**: Simple workflow from text to MP4
- **Local Processing**: All rendering happens locally using FFmpeg
- **AI Image Generation**: Uses Replicate SDXL for high-quality images
- **Local TTS**: Edge TTS for free, high-quality narration
- **Camera Motion**: FFmpeg-powered cinematic movements (zoom, pan)
- **Sound Effects**: Automatic SFX matching from local library
- **Preview & Download**: Preview in browser, download MP4 locally

## 🏗️ Architecture

```
React / Simple HTML UI
        ↓
Local Backend (FastAPI)
        ↓
Replicate API (images only)
        ↓
Local TTS (Edge TTS)
        ↓
FFmpeg (local rendering)
        ↓
MP4 saved locally
        ↓
Preview in browser
```

## 📋 Prerequisites

1. **Python 3.8+**
2. **FFmpeg** (required for video rendering)
   - macOS: `brew install ffmpeg`
   - Linux: `sudo apt-get install ffmpeg`
   - Windows: Download from [ffmpeg.org](https://ffmpeg.org/download.html)

3. **API Keys** (optional but recommended):
   - Replicate API key (required for image generation)
   - OpenAI API key (optional, for better script segmentation)

## 🚀 Setup

### ⚠️ Python Version

**Recommended: Python 3.11 or 3.12**

If you're using Python 3.13 or 3.14, see [INSTALL.md](INSTALL.md) for troubleshooting.

1. **Clone/Download the project**

2. **Create virtual environment** (use Python 3.11 or 3.12):
   ```bash
   python3.12 -m venv .venv  # Or python3.11
   source .venv/bin/activate  # On Windows: .venv\Scripts\activate
   ```

3. **Install dependencies**:
   ```bash
   pip install -r requirements.txt
   ```
   
   **If Pillow fails to install** (Python 3.13/3.14):
   ```bash
   pip install -r requirements-minimal.txt
   ```
   The app will work fine, but placeholder images won't be generated if Replicate fails.

4. **Install FFmpeg** (if not already installed):
   ```bash
   # macOS
   brew install ffmpeg
   
   # Linux
   sudo apt-get install ffmpeg
   ```

5. **Set up folder structure** (already created):
   ```
   ai-shorts/
   ├── app.py
   ├── templates/
   ├── static/
   ├── assets/
   │   ├── images/
   │   ├── audio/
   │   ├── sfx/        # Add your sound effects here
   │   └── music/       # Optional background music
   ├── tmp/
   ├── output/
   └── requirements.txt
   ```

## 🎯 Usage

1. **Start the server**:
   ```bash
   python app.py
   ```
   Or:
   ```bash
   uvicorn app:app --reload --host 0.0.0.0 --port 8000
   ```

2. **Open browser**:
   Navigate to `http://localhost:8000`

3. **Enter your script**:
   Paste your script in the textarea

4. **Add API keys**:
   - Replicate API key (required)
   - OpenAI API key (optional)

5. **Click "Generate Video"**:
   - Wait 1-2 minutes for processing
   - Preview the video
   - Download MP4

## 💰 Cost Estimate

For **8 videos per month** with **12 images per video**:

- **96 images** × $0.003/image = **$0.29/month**
- Voice (Edge TTS) = **$0** (free)
- FFmpeg = **$0** (free)
- Server = **$0** (local)

**Total: ~₹25/month** 🎉

## 📁 Project Structure

```
Faceless-YT/
├── app.py                 # FastAPI backend
├── modules/
│   ├── __init__.py
│   ├── segmentation.py    # Script → cinematic blocks
│   ├── image_generator.py # Replicate image generation
│   ├── tts_generator.py   # Edge TTS narration
│   ├── sfx_matcher.py     # Sound effects matching
│   └── video_renderer.py  # FFmpeg video rendering
├── templates/
│   └── index.html         # Frontend UI
├── static/                # Static files (CSS, JS)
├── assets/
│   ├── images/            # Generated images
│   ├── audio/             # Generated narration
│   ├── sfx/               # Sound effects library
│   └── music/             # Background music (optional)
├── tmp/                   # Temporary files
├── output/                # Final MP4 videos
└── requirements.txt       # Python dependencies
```

## 🎨 Workflow

1. **Script Input**: User enters script
2. **Segmentation**: LLM converts script into 8-12 cinematic blocks
3. **Image Generation**: Replicate generates vertical images (1024x1792)
4. **Narration**: Edge TTS generates audio from script
5. **Sound Effects**: System matches SFX to blocks
6. **Video Rendering**: FFmpeg creates clips with camera motion, combines with audio
7. **Preview**: Video displayed in browser
8. **Download**: MP4 available for download

## 🔧 Configuration

### Voice Selection

Default voice: `en-US-AriaNeural`

Available voices can be listed by running:
```python
import asyncio
from modules.tts_generator import list_available_voices

voices = asyncio.run(list_available_voices())
print(voices)
```

### Sound Effects

Add your sound effects to `assets/sfx/` as MP3 files:
- `rain.mp3`
- `thunder.mp3`
- `wind.mp3`
- `fire.mp3`
- etc.

The system automatically matches SFX based on script content and tags.

### Camera Motion

Available motions:
- `zoom_in`: Slow zoom into image
- `zoom_out`: Slow zoom out
- `pan_left`: Pan left across image
- `pan_right`: Pan right across image
- `static`: No motion

Motion is determined automatically during segmentation, or can be customized.

## 🐛 Troubleshooting

### FFmpeg not found
- Ensure FFmpeg is installed and in PATH
- Test with: `ffmpeg -version`

### Replicate API errors
- Check API key is correct
- Ensure you have credits in your Replicate account

### Edge TTS not working
- Falls back to system TTS (macOS `say` command)
- On Linux/Windows, ensure Edge TTS is installed: `pip install edge-tts`

### Video rendering fails
- Check FFmpeg installation
- Ensure sufficient disk space in `tmp/` and `output/` folders
- Check logs for specific FFmpeg errors

## 📝 Notes

- **Local-first**: All processing happens on your machine
- **Privacy**: Scripts and videos never leave your computer (except image generation API calls)
- **Performance**: Video rendering is CPU-intensive; 16GB RAM + decent CPU recommended
- **Apple Silicon**: Works great on M1/M2 Macs

## 🎬 Example Script

```
In the ancient land of Ayodhya, Lord Rama stood tall as a beacon of righteousness. 
The golden city shimmered under the morning sun as he prepared for his journey into the forest. 
The people gathered, their hearts heavy with both pride and sorrow, knowing that their beloved 
prince was about to embark on a path that would define his destiny.
```

## 📄 License

Personal use - Feel free to modify and use for your projects!

---

**Enjoy creating cinematic shorts! 🎥✨**
