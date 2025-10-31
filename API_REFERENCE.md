# API Reference - Depth Flow Pro

Complete API documentation for integrating depth estimation into your applications.

## Base URL

```
http://localhost:8000
```

## Authentication

Currently no authentication required. Add API keys in production.

---

## Endpoints

### Health Check

#### GET `/`

Basic health check.

**Response:**
```json
{
  "name": "Depth Flow Pro API",
  "version": "1.0.0",
  "status": "online",
  "models_loaded": ["small", "large"]
}
```

#### GET `/health`

Detailed health check.

**Response:**
```json
{
  "status": "healthy",
  "models": {
    "small": "loaded",
    "large": "loaded"
  },
  "gpu_enabled": true,
  "tensorrt_enabled": true
}
```

---

### Depth Estimation

#### POST `/api/v1/depth/preview`

Fast depth estimation using small model (~50-100ms).

**Request:**
- Method: `POST`
- Content-Type: `multipart/form-data`
- Body: Image file

**Example (cURL):**
```bash
curl -X POST \
  http://localhost:8000/api/v1/depth/preview \
  -F "file=@image.jpg"
```

**Response:**
```json
{
  "depth_map": "data:image/png;base64,iVBORw0KGgo...",
  "metadata": {
    "model": "small",
    "input_size": [1080, 1920],
    "output_size": [1080, 1920]
  },
  "processing_time_ms": 87.23
}
```

#### POST `/api/v1/depth/hq`

High-quality depth estimation using large model (~500-1500ms).

**Request:**
Same as preview endpoint.

**Response:**
Same structure as preview, but with better quality depth map.

#### POST `/api/v1/depth/estimate`

Custom depth estimation with options.

**Request:**
- Method: `POST`
- Content-Type: `application/json`

```json
{
  "image": "data:image/jpeg;base64,...",
  "model": "small",
  "output_format": "colormap",
  "colormap": "inferno"
}
```

**Parameters:**
- `image` (string, required): Base64 encoded image
- `model` (string): "small" or "large" (default: "small")
- `output_format` (string): "grayscale", "colormap", or "both" (default: "colormap")
- `colormap` (string): "inferno", "viridis", "plasma", or "turbo" (default: "inferno")

**Response:**
```json
{
  "depth_map": "data:image/png;base64,...",
  "metadata": {
    "model": "small",
    "output_format": "colormap",
    "colormap": "inferno",
    "input_size": [1080, 1920],
    "output_size": [1080, 1920]
  },
  "processing_time_ms": 92.15
}
```

---

### WebSocket Streaming

#### WS `/api/v1/stream`

Real-time depth estimation via WebSocket.

**Connection:**
```javascript
const ws = new WebSocket('ws://localhost:8000/api/v1/stream');
```

**Send Message:**
```javascript
ws.send(JSON.stringify({
  action: 'estimate',
  image: 'data:image/jpeg;base64,...',
  model: 'small'
}));
```

**Receive Messages:**

Progress update:
```json
{
  "status": "processing",
  "progress": 50
}
```

Complete:
```json
{
  "status": "complete",
  "depth_map": "data:image/png;base64,...",
  "processing_time_ms": 89.34
}
```

Error:
```json
{
  "error": "Model 'large' not loaded"
}
```

---

## Client SDKs

### JavaScript SDK

```javascript
import { DepthAPI } from './sdk/DepthAPI.js';

const api = new DepthAPI('http://localhost:8000');

// Fast preview
const preview = await api.getPreview(imageFile);

// High quality
const hq = await api.getHighQuality(imageFile);

// Progressive enhancement
await api.getProgressiveDepth(imageFile, {
  onPreview: (result) => {
    console.log('Preview ready:', result);
  },
  onHighQuality: (result) => {
    console.log('HQ ready:', result);
  }
});

// WebSocket streaming
const ws = api.connectWebSocket((data) => {
  console.log('Received:', data);
});

api.streamDepth(imageBase64, 'small');
```

### Python SDK

```python
import requests

# Preview
with open('image.jpg', 'rb') as f:
    response = requests.post(
        'http://localhost:8000/api/v1/depth/preview',
        files={'file': f}
    )

result = response.json()
depth_map = result['depth_map']
print(f"Processing time: {result['processing_time_ms']}ms")

# Custom options
import base64

with open('image.jpg', 'rb') as f:
    image_base64 = base64.b64encode(f.read()).decode()

response = requests.post(
    'http://localhost:8000/api/v1/depth/estimate',
    json={
        'image': f'data:image/jpeg;base64,{image_base64}',
        'model': 'large',
        'output_format': 'colormap',
        'colormap': 'viridis'
    }
)

result = response.json()
```

---

## Error Handling

### Error Responses

All errors return JSON with details:

```json
{
  "detail": "Error message here"
}
```

### Common HTTP Status Codes

- `200` - Success
- `400` - Bad request (invalid parameters)
- `422` - Validation error (missing required fields)
- `500` - Internal server error (processing failed)
- `503` - Service unavailable (models not loaded)

### Example Error Handling

```javascript
try {
  const result = await api.getPreview(file);
} catch (error) {
  if (error.status === 503) {
    console.error('Models not loaded on server');
  } else if (error.status === 400) {
    console.error('Invalid image file');
  } else {
    console.error('Unexpected error:', error);
  }
}
```

---

## Rate Limiting

Default: 60 requests per minute per IP.

Configure in `.env`:
```
RATE_LIMIT_PER_MINUTE=60
```

When rate limited:
```json
{
  "detail": "Rate limit exceeded. Try again in 60 seconds."
}
```

---

## Image Requirements

### Supported Formats
- JPEG
- PNG
- WebP
- BMP
- GIF (first frame only)

### Size Limits
- Max upload: 10MB (configurable)
- Max dimension: 4096px (configurable)
- Recommended: 1080p-4K for best results

### Preprocessing
Images are automatically:
- Converted to RGB
- Resized to model input size (518x518 or 384x384)
- Normalized for model

---

## Performance Tips

### Client-Side
1. **Compress images** before upload (JPEG quality 85-90)
2. **Use WebSocket** for multiple images
3. **Cache results** for repeated images
4. **Progressive enhancement** for best UX

### Server-Side
1. **Enable GPU** (`USE_GPU=True`)
2. **Enable TensorRT** (`TRT_OPTIMIZATION=True`)
3. **Use Redis caching** (reduces duplicate processing)
4. **Batch requests** when possible

---

## Integration Examples

### React Component

```jsx
import { useState } from 'react';
import { DepthAPI } from './DepthAPI';

function DepthEstimator() {
  const [depth, setDepth] = useState(null);
  const [loading, setLoading] = useState(false);

  const api = new DepthAPI();

  const handleUpload = async (file) => {
    setLoading(true);

    await api.getProgressiveDepth(file, {
      onPreview: (result) => {
        setDepth(result.depthMap);
        setLoading(false);
      },
      onHighQuality: (result) => {
        setDepth(result.depthMap);
      }
    });
  };

  return (
    <div>
      <input type="file" onChange={(e) => handleUpload(e.target.files[0])} />
      {loading && <p>Processing...</p>}
      {depth && <img src={depth} alt="Depth map" />}
    </div>
  );
}
```

### Node.js Server

```javascript
const express = require('express');
const multer = require('multer');
const axios = require('axios');
const FormData = require('form-data');

const app = express();
const upload = multer();

app.post('/process-depth', upload.single('image'), async (req, res) => {
  const formData = new FormData();
  formData.append('file', req.file.buffer, {
    filename: req.file.originalname,
    contentType: req.file.mimetype
  });

  try {
    const response = await axios.post(
      'http://localhost:8000/api/v1/depth/preview',
      formData,
      { headers: formData.getHeaders() }
    );

    res.json(response.data);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.listen(3000);
```

---

## Deployment

### Docker

```dockerfile
FROM python:3.10

WORKDIR /app
COPY requirements.txt .
RUN pip install -r requirements.txt

COPY . .

CMD ["uvicorn", "api.main:app", "--host", "0.0.0.0", "--port", "8000"]
```

### Production Settings

```bash
# .env.production
DEBUG=False
WORKERS=4
USE_GPU=True
TRT_OPTIMIZATION=True
ENABLE_CACHE=True
CACHE_TTL=7200
```

### Reverse Proxy (nginx)

```nginx
location /api {
    proxy_pass http://localhost:8000;
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    client_max_body_size 10M;
}
```

---

## Support

- Documentation: See QUICKSTART.md and ARCHITECTURE.md
- Issues: GitHub Issues
- Performance: See PERFORMANCE.md

