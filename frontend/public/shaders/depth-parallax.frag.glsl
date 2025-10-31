// Fragment shader for depth-based parallax effect
// Creates beautiful 3D depth visualization

varying vec2 vUv;
varying float vDepth;

uniform sampler2D colorMap;
uniform sampler2D depthMap;
uniform float time;
uniform float depthIntensity;
uniform vec3 depthColor;
uniform bool showDepth;

void main() {
    // Sample the original color
    vec4 color = texture2D(colorMap, vUv);

    // Sample depth
    float depth = texture2D(depthMap, vUv).r;

    if (showDepth) {
        // Depth visualization mode
        // Apply color gradient based on depth
        vec3 nearColor = vec3(1.0, 0.5, 0.2); // Orange for near
        vec3 farColor = vec3(0.2, 0.5, 1.0);  // Blue for far

        vec3 depthViz = mix(nearColor, farColor, depth);
        gl_FragColor = vec4(depthViz, 1.0);
    } else {
        // Normal mode with subtle depth enhancement
        // Add depth-based lighting/shadow effect
        float depthShadow = 1.0 - (depth * depthIntensity * 0.3);

        // Apply depth shading to color
        vec3 shadedColor = color.rgb * depthShadow;

        // Optional: Add subtle rim lighting to edges
        float edgeDetection = length(vec2(
            dFdx(depth),
            dFdy(depth)
        ));

        float rimLight = smoothstep(0.0, 0.1, edgeDetection) * 0.2;
        shadedColor += vec3(rimLight);

        gl_FragColor = vec4(shadedColor, color.a);
    }
}
