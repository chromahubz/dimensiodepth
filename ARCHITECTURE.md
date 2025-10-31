# Architecture - Depth Flow Pro

## System Overview

Depth Flow Pro is a **hybrid cloud-edge depth visualization system** designed for speed and universal device compatibility.

```
┌─────────────────────────────────────────────────────────────┐
│                         FRONTEND                             │
│  ┌────────────┐  ┌──────────────┐  ┌──────────────────┐    │
│  │   WebGL    │  │   Three.js   │  │  Animation       │    │
│  │  Viewer    │◄─┤   Renderer   │◄─┤  Engine          │    │
│  └────────────┘  └──────────────┘  └──────────────────┘    │
│         ▲                                                    │
│         │                                                    │
│  ┌──────┴───────┐                                           │
│  │  Client SDK  │  Progressive Enhancement                  │
│  └──────┬───────┘  (Preview → HQ)                           │
└─────────┼──────────────────────────────────────────────────┘
          │ HTTP/WebSocket
          ▼
┌─────────────────────────────────────────────────────────────┐
│                         BACKEND                              │
│  ┌────────────┐  ┌──────────────┐  ┌──────────────────┐    │
│  │  FastAPI   │  │  ONNX RT     │  │  Redis Cache     │    │
│  │  Server    │─►│  Inference   │◄─┤  (Optional)      │    │
│  └────────────┘  └──────────────┘  └──────────────────┘    │
│         │              │                                     │
│         ▼              ▼                                     │
│  ┌────────────────────────────────────┐                     │
│  │   Depth-Anything V2 Models         │                     │
│  │   • Small (25M) - Fast Preview     │                     │
│  │   • Large (1.3B) - High Quality    │                     │
│  └────────────────────────────────────┘                     │
└─────────────────────────────────────────────────────────────┘
```

## Core Components

### 1. Backend (Python)

**Technology Stack:**
- **FastAPI** - Async HTTP server
- **ONNX Runtime** - Model inference engine
- **OpenCV/Pillow** - Image processing
- **Redis** - Optional caching layer

**Key Files:**
- `api/main.py` - API endpoints and routing
- `utils/model_loader.py` - ONNX model management
- `utils/image_processing.py` - Image preprocessing/postprocessing
- `config.py` - Configuration management

**Processing Pipeline:**
```
Image Upload → Validation → Preprocessing → Model Inference →
Postprocessing → Colorization → Base64 Encoding → Response
```

**Performance Optimizations:**
- GPU acceleration (CUDA)
- TensorRT optimization
- Async processing
- Image caching
- Batch inference support

---

### 2. Frontend (JavaScript)

**Technology Stack:**
- **Three.js** - 3D rendering engine
- **WebGL** - GPU-accelerated graphics
- **Vite** - Build tool and dev server
- **Vanilla JS** - No framework overhead

**Key Files:**
- `viewer/DepthViewer.js` - 3D visualization core
- `viewer/AnimationEngine.js` - Camera animation system
- `shaders/*.glsl` - Custom depth shaders
- `sdk/DepthAPI.js` - API client library
- `main.js` - Application orchestration

**Rendering Pipeline:**
```
Depth Map → Texture Loading → Shader Compilation →
Mesh Generation → Parallax Application → 60fps Rendering
```

**Performance Optimizations:**
- High-resolution plane geometry (200x200 segments)
- GPU-accelerated shaders
- Smooth mouse interpolation
- Efficient texture handling
- Progressive loading

---

### 3. GLSL Shaders

**Vertex Shader** (`depth-parallax.vert.glsl`):
- Samples depth map per vertex
- Calculates parallax offset based on:
  - Depth value (0-1)
  - Camera offset (mouse/animation)
  - Parallax strength
- Displaces vertex position for 3D effect

**Fragment Shader** (`depth-parallax.frag.glsl`):
- Renders final pixel color
- Depth visualization modes:
  - Normal: Subtle depth shading
  - Depth view: Colorized depth map
- Edge detection for rim lighting
- Depth-based shadow effects

---

## Data Flow

### Progressive Enhancement Workflow

```
1. User uploads image
   ↓
2. Client → Server: POST /api/v1/depth/preview
   ↓
3. Server: Small model inference (~50-100ms)
   ↓
4. Server → Client: Preview depth map
   ↓
5. Client: Display in 3D viewer (instant feedback)
   ↓
6. Client → Server: POST /api/v1/depth/hq (background)
   ↓
7. Server: Large model inference (~500-1500ms)
   ↓
8. Server → Client: HQ depth map
   ↓
9. Client: Seamlessly update viewer (quality upgrade)
```

### WebSocket Streaming

```
Client                          Server
  │                               │
  ├─── WebSocket Connect ─────►  │
  │◄─── Connected ────────────── │
  │                               │
  ├─── Image + Action ──────────► │
  │                               │ (Processing)
  │◄─── Progress Update ───────── │
  │                               │ (Inference)
  │◄─── Depth Map ────────────── │
  │                               │
```

---

## Model Architecture

### Depth-Anything V2

**Small Model (ViT-S):**
- Parameters: 25M
- Input: 518x518 RGB
- Output: 518x518 depth map
- Speed: 50-100ms (GPU)
- Use case: Real-time preview

**Large Model (ViT-L):**
- Parameters: 1.3B
- Input: 518x518 RGB
- Output: 518x518 depth map
- Speed: 500-1500ms (GPU)
- Use case: Production quality

**Inference Pipeline:**
```python
1. Preprocess
   - Resize to 518x518
   - Normalize (ImageNet stats)
   - Transpose to NCHW

2. Inference
   - ONNX Runtime execution
   - GPU/TensorRT acceleration

3. Postprocess
   - Resize to original dimensions
   - Normalize to 0-1 range
   - Optional colorization
```

---

## Animation System

### Camera Presets

**Available Animations:**
1. **Zoom In** - Dolly forward
2. **Pan Right** - Horizontal movement
3. **Circular** - Orbital motion
4. **Dolly Zoom** - Vertigo effect
5. **Ken Burns** - Slow zoom + pan
6. **Parallax Wave** - Wave motion

**Animation Generation:**
```javascript
for each frame in animation {
  1. Calculate camera state from preset path
  2. Apply to Three.js camera
  3. Update shader uniforms
  4. Render frame
  5. Capture canvas data
}
```

**Export Options:**
- Real-time playback
- Frame sequence export
- Video recording (WebM)
- GIF generation (future)

---

## Performance Characteristics

### Backend Performance

| Operation | Small Model | Large Model |
|-----------|-------------|-------------|
| Preview | 50-100ms | - |
| HQ Depth | - | 500-1500ms |
| Batch (10) | 800ms | 5-10s |

**Factors:**
- GPU: RTX 3060+ recommended
- TensorRT: 2-3x speedup
- Resolution: Linear scaling
- Batch size: Amortized overhead

### Frontend Performance

| Device | FPS | Quality |
|--------|-----|---------|
| Desktop (RTX) | 60 fps | Ultra |
| Laptop (Integrated) | 40-60 fps | High |
| Mobile (High-end) | 30-60 fps | Medium |
| Mobile (Low-end) | 20-30 fps | Low |

**Optimizations:**
- Adaptive quality based on device
- Dynamic resolution scaling
- Shader complexity reduction
- Geometry LOD (future)

---

## Deployment Architectures

### Development

```
localhost:5173 (Frontend - Vite)
     ↓
localhost:8000 (Backend - Uvicorn)
     ↓
Local GPU (CUDA)
```

### Production - Single Server

```
nginx:443 (HTTPS + Static)
     ↓
Frontend (CDN)  Backend API (Gunicorn + Uvicorn)
                    ↓
                GPU Instance
                    ↓
                Redis Cache
```

### Production - Scaled

```
CloudFlare CDN (Frontend + Cache)
     ↓
Load Balancer
     ↓
┌────────┬────────┬────────┐
│ API 1  │ API 2  │ API 3  │ (Auto-scaling)
└────────┴────────┴────────┘
     ↓
┌────────┬────────┐
│ GPU 1  │ GPU 2  │ (GPU Pool)
└────────┴────────┘
     ↓
Redis Cluster (Shared Cache)
```

---

## Security Considerations

### Input Validation
- File type checking
- Size limits (10MB default)
- Dimension limits (4096px default)
- Malicious file detection

### Rate Limiting
- Per-IP limits
- Token bucket algorithm
- WebSocket connection limits

### API Security (Production)
- API key authentication
- CORS configuration
- HTTPS only
- Input sanitization

---

## Extensibility

### Adding New Models

```python
# In model_loader.py
model_manager.load_model(
    "custom_model",
    "path/to/model.onnx",
    use_gpu=True
)
```

### Custom Shaders

```javascript
// Create new shader files
depth-custom.vert.glsl
depth-custom.frag.glsl

// Load in DepthViewer.js
const customShader = await this.loadShader('/shaders/depth-custom.vert.glsl');
```

### Animation Presets

```javascript
// In AnimationEngine.js
AnimationEngine.PRESETS.MY_CUSTOM = {
    name: 'My Animation',
    duration: 5,
    path: (t) => ({
        position: { z: 2 - t },
        offset: { x: t * 0.5, y: 0 }
    })
};
```

---

## Future Enhancements

### Planned Features
- [ ] TensorFlow.js browser inference
- [ ] Video depth estimation
- [ ] Point cloud export
- [ ] 3D mesh reconstruction
- [ ] Multi-frame temporal consistency
- [ ] Depth-guided editing tools

### Performance Improvements
- [ ] WebGPU support
- [ ] WASM acceleration
- [ ] Model quantization (INT8)
- [ ] Smart caching strategies
- [ ] Edge deployment

### Quality Improvements
- [ ] Multi-model ensemble
- [ ] Depth refinement networks
- [ ] Edge-aware filtering
- [ ] Semantic segmentation integration

---

## Technical Decisions

### Why ONNX?
- Cross-platform compatibility
- TensorRT optimization
- Smaller than PyTorch
- Production-ready

### Why Three.js?
- Mature and stable
- Large community
- WebGL abstraction
- Performance proven

### Why FastAPI?
- Async support
- Auto documentation
- Type safety
- Modern Python

### Why Progressive Enhancement?
- Best user experience
- Perceived performance
- Network resilient
- Device agnostic

---

## Monitoring & Debugging

### Metrics to Track
- Inference time (p50, p95, p99)
- Request rate
- Error rate
- GPU utilization
- Memory usage

### Debug Tools
- Browser DevTools (WebGL inspector)
- FastAPI /docs (Swagger UI)
- ONNX Runtime profiler
- Three.js stats.js

### Logging
```python
# Backend
logger.info(f"Inference: {processing_time}ms, Model: {model_name}")

# Frontend
console.log('✓ Loaded:', { preview: time1, hq: time2 });
```

---

## References

- [Depth-Anything V2 Paper](https://arxiv.org/abs/2406.09414)
- [ONNX Runtime Docs](https://onnxruntime.ai/)
- [Three.js Documentation](https://threejs.org/docs/)
- [FastAPI Documentation](https://fastapi.tiangolo.com/)

