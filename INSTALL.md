# Installation Guide

## Python Version Compatibility

**Important**: This application works best with **Python 3.11** or **Python 3.12**.

If you're using Python 3.13 or 3.14, you may encounter build issues with some packages (especially Pillow).

### Recommended: Use Python 3.11 or 3.12

1. **Install Python 3.12** (recommended):
   ```bash
   # macOS (using Homebrew)
   brew install python@3.12
   
   # Or download from python.org
   ```

2. **Create virtual environment with Python 3.12**:
   ```bash
   python3.12 -m venv .venv
   source .venv/bin/activate
   ```

3. **Install dependencies**:
   ```bash
   pip install -r requirements.txt
   ```

## If You Must Use Python 3.13/3.14

### Option 1: Install Pillow from Pre-built Wheels

```bash
# Try installing Pillow separately first
pip install --upgrade pip setuptools wheel
pip install Pillow --only-binary :all:
```

### Option 2: Install System Dependencies First (macOS)

```bash
brew install libjpeg libpng libtiff
pip install Pillow
```

### Option 3: Skip Pillow (App Still Works!)

Pillow is only used for placeholder images if Replicate fails. The app will work without it, but you won't get placeholder images.

```bash
# Install everything except Pillow
pip install fastapi uvicorn python-multipart replicate httpx edge-tts openai
```

### Option 4: Use Conda

Conda often has pre-built packages for newer Python versions:

```bash
conda create -n faceless-yt python=3.12
conda activate faceless-yt
conda install pillow
pip install -r requirements.txt
```

## Troubleshooting

### "Failed to build Pillow"

1. **Try Python 3.11 or 3.12** (recommended)
2. Install system dependencies: `brew install libjpeg libpng` (macOS)
3. Upgrade pip: `pip install --upgrade pip setuptools wheel`
4. Skip Pillow if not needed (app works without it)

### "FFmpeg not found"

Install FFmpeg:
```bash
# macOS
brew install ffmpeg

# Linux
sudo apt-get install ffmpeg

# Windows
# Download from https://ffmpeg.org/download.html
```

### "edge-tts not working"

Edge TTS should work on all platforms. If it fails, the app falls back to system TTS (macOS `say` command).

## Quick Start (Recommended)

```bash
# 1. Use Python 3.12
python3.12 -m venv .venv
source .venv/bin/activate

# 2. Install dependencies
pip install -r requirements.txt

# 3. Install FFmpeg
brew install ffmpeg  # macOS

# 4. Run
python app.py
```
