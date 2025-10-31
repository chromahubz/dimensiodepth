// Fragment shader for rendering the textured surface
uniform sampler2D colorTexture;
uniform sampler2D depthMap;
uniform bool showDepth;

varying vec2 vUv;
varying vec3 vPosition;
varying float vDepth;

void main() {
    if (showDepth) {
        // Show depth map for debugging
        float depth = vDepth;
        gl_FragColor = vec4(vec3(depth), 1.0);
    } else {
        // Show color texture with subtle depth-based shading
        vec4 color = texture2D(colorTexture, vUv);

        // Add subtle ambient occlusion based on depth
        // Darker in crevices (low depth), lighter on peaks (high depth)
        float ao = 0.7 + (vDepth * 0.3);

        gl_FragColor = vec4(color.rgb * ao, color.a);
    }
}
