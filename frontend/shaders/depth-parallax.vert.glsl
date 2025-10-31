// Vertex shader for depth-based parallax effect
// Inspired by DepthFlow's GPU-accelerated approach

varying vec2 vUv;
varying float vDepth;

uniform sampler2D depthMap;
uniform float parallaxStrength;
uniform vec2 cameraOffset;

void main() {
    vUv = uv;

    // Sample depth at this vertex
    float depth = texture2D(depthMap, uv).r;
    vDepth = depth;

    // Calculate parallax offset based on depth and camera movement
    vec2 parallaxOffset = cameraOffset * depth * parallaxStrength;

    // Apply parallax to position
    vec3 newPosition = position;
    newPosition.xy += parallaxOffset;

    gl_Position = projectionMatrix * modelViewMatrix * vec4(newPosition, 1.0);
}
