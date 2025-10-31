// Vertex shader for depth-based 3D displacement
uniform sampler2D depthMap;
uniform float depthIntensity;
uniform float parallaxStrength;

varying vec2 vUv;
varying vec3 vPosition;
varying float vDepth;

void main() {
    vUv = uv;

    // Sample depth at this vertex
    vec4 depthColor = texture2D(depthMap, uv);
    float depth = depthColor.r; // Use red channel for depth

    vDepth = depth;

    // Displace vertex along Z axis based on depth
    vec3 newPosition = position;
    newPosition.z = depth * depthIntensity * parallaxStrength;

    vPosition = newPosition;

    gl_Position = projectionMatrix * modelViewMatrix * vec4(newPosition, 1.0);
}
