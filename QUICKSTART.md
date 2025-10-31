# Quick Start Guide - Depth Flow Pro

Get up and running in 5 minutes!

## Prerequisites

- Python 3.8+ (for backend)
- Node.js 18+ (for frontend)
- NVIDIA GPU with CUDA (recommended for best performance)
- 8GB+ RAM

## Step 1: Clone and Navigate

```bash
cd depth-flow-pro
```

## Step 2: Backend Setup

### Install Python dependencies

```bash
cd backend
pip install -r requirements.txt
```

### Download/Convert Models

**IMPORTANT:** You need ONNX models for depth estimation. Two options:

#### Option A: Use Pre-converted Models (Recommended)
If you have access to ONNX models, place them in `backend/models/cache/`:
- `depth_anything_v2_vits.onnx` (small, ~100MB)
- `depth_anything_v2_vitl.onnx` (large, ~5GB)

#### Option B: Convert PyTorch Models to ONNX

```bash
# Run the download script to see instructions
python download_models.py

# This will create convert_to_onnx.py
# Edit it for your needs and run:
pip install torch transformers
python convert_to_onnx.py
```

### Configure Environment

```bash
cp .env.example .env
# Edit .env if needed (defaults should work)
```

### Start Backend Server

```bash
uvicorn api.main:app --reload
```

Backend will run on http://localhost:8000

## Step 3: Frontend Setup

Open a new terminal:

```bash
cd frontend
npm install
npm run dev
```

Frontend will run on http://localhost:5173

## Step 4: Test It Out!

1. Open http://localhost:5173 in your browser
2. Drag and drop an image
3. Watch the magic happen!

## What You Get

### Fast Preview (50-100ms)
- Uses small model for instant feedback
- Good enough for real-time interaction

### High Quality (500-1500ms)
- Automatically upgrades to large model
- Professional depth quality

### Interactive 3D Viewer
- Mouse/touch controls
- Real-time parallax effects
- 60fps rendering

## Troubleshooting

### "No models loaded"
- Make sure ONNX models are in `backend/models/cache/`
- Check file names match settings in `.env`

### "API not accessible"
- Ensure backend is running: `uvicorn api.main:app --reload`
- Check backend URL in `frontend/main.js` (default: http://localhost:8000)

### Slow performance
- Use GPU if available (set `USE_GPU=True` in .env)
- Try TensorRT optimization (set `TRT_OPTIMIZATION=True`)
- Use small model only for faster results

### CORS errors
- Check `CORS_ORIGINS` in `.env` includes your frontend URL

## Next Steps

- Read ARCHITECTURE.md for system design
- Check PERFORMANCE.md for optimization tips
- See API.md for API documentation

## Quick Commands Cheat Sheet

```bash
# Backend
cd backend
uvicorn api.main:app --reload          # Start dev server
uvicorn api.main:app --host 0.0.0.0    # Expose to network
python download_models.py small        # Download small model only

# Frontend
cd frontend
npm run dev                            # Start dev server
npm run build                          # Production build
npm run preview                        # Preview production build
```

## Performance Tips

1. **For speed:** Use small model only
2. **For quality:** Use large model
3. **For balance:** Use progressive enhancement (default)
4. **For GPU:** Enable CUDA and TensorRT in `.env`
5. **For mobile:** Reduce `MAX_IMAGE_SIZE` in `.env`

## Demo Images

Test with high-contrast images for best results:
- Landscapes with clear foreground/background
- Portraits with subject separation
- Architecture with depth layers

Avoid:
- Flat images with no depth
- Very dark/bright images
- Motion-blurred images

Happy depth mapping! 🚀
