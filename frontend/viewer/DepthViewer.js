/**
 * DepthViewer - Interactive 3D depth visualization
 * Uses Three.js and custom GLSL shaders for real-time parallax effects
 */

import * as THREE from 'three';

export class DepthViewer {
    constructor(container, options = {}) {
        this.container = container;
        this.options = {
            parallaxStrength: options.parallaxStrength || 0.3,
            depthIntensity: options.depthIntensity || 1.0,
            autoRotate: options.autoRotate || false,
            showDepth: options.showDepth || false,
            ...options
        };

        this.mouse = new THREE.Vector2();
        this.targetMouse = new THREE.Vector2();
        this.cameraOffset = new THREE.Vector2();

        // Initialize properties
        this.material = null;
        this.mesh = null;
        this.colorTexture = null;
        this.depthTexture = null;

        // Animation presets
        this.currentPreset = null;
        this.presetStartTime = 0;

        // Original image dimensions
        this.originalImageWidth = 1920;
        this.originalImageHeight = 1080;

        // Video export (offline rendering)
        this.isExporting = false;
        this.exportProgress = 0;
        this.exportFrames = [];
        this.exportSettings = {
            duration: 10,
            fps: 30,
            width: 1920,
            height: 1080,
            quality: 'high',
            loops: 1
        };

        this.init();
        this.setupEventListeners();
    }

    init() {
        // Scene setup
        this.scene = new THREE.Scene();
        this.scene.background = new THREE.Color(0x1a1a1a);

        // Camera setup
        const aspect = this.container.clientWidth / this.container.clientHeight;
        this.camera = new THREE.PerspectiveCamera(45, aspect, 0.1, 1000);
        this.camera.position.z = 2;

        // Renderer setup
        this.renderer = new THREE.WebGLRenderer({
            antialias: true,
            alpha: true,
            powerPreference: 'high-performance'
        });
        this.renderer.setSize(this.container.clientWidth, this.container.clientHeight);
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        this.container.appendChild(this.renderer.domElement);

        // Clock for animations
        this.clock = new THREE.Clock();

        // Start render loop
        this.animate();
    }

    async loadImage(imageUrl, depthUrl) {
        /**
         * Load image and depth map, create 3D mesh with parallax shader
         */

        console.log('🔍 DEBUG: Loading textures...', { imageUrl: imageUrl.substring(0, 50), depthUrl: depthUrl.substring(0, 50) });

        // Load textures
        const textureLoader = new THREE.TextureLoader();

        const [colorTexture, depthTexture] = await Promise.all([
            new Promise((resolve, reject) => {
                textureLoader.load(imageUrl, (tex) => {
                    console.log('✅ Color texture loaded:', tex.image.width, 'x', tex.image.height);
                    resolve(tex);
                }, undefined, (err) => {
                    console.error('❌ Color texture failed:', err);
                    reject(err);
                });
            }),
            new Promise((resolve, reject) => {
                textureLoader.load(depthUrl, (tex) => {
                    console.log('✅ Depth texture loaded:', tex.image.width, 'x', tex.image.height);
                    resolve(tex);
                }, undefined, (err) => {
                    console.error('❌ Depth texture failed:', err);
                    reject(err);
                });
            })
        ]);

        // Store textures for later use
        this.colorTexture = colorTexture;
        this.depthTexture = depthTexture;

        // Store original image dimensions
        this.originalImageWidth = colorTexture.image.width;
        this.originalImageHeight = colorTexture.image.height;
        console.log('📸 Original image size:', this.originalImageWidth, 'x', this.originalImageHeight);

        console.log('🎨 Creating material with shaders...');

        // Load shaders
        const vertexShader = await this.loadShader('/shaders/depth-vertex.glsl');
        const fragmentShader = await this.loadShader('/shaders/depth-fragment.glsl');

        // Create shader material with depth-based displacement
        this.material = new THREE.ShaderMaterial({
            uniforms: {
                colorTexture: { value: colorTexture },
                depthMap: { value: depthTexture },
                depthIntensity: { value: this.options.depthIntensity },
                parallaxStrength: { value: this.options.parallaxStrength },
                showDepth: { value: this.options.showDepth }
            },
            vertexShader: vertexShader,
            fragmentShader: fragmentShader,
            side: THREE.DoubleSide
        });

        console.log('📐 Shader material created with 3D displacement');

        // Calculate geometry size based on image aspect ratio
        const imgAspect = colorTexture.image.width / colorTexture.image.height;
        const width = imgAspect > 1 ? 2 : 2 * imgAspect;
        const height = imgAspect > 1 ? 2 / imgAspect : 2;

        console.log('📏 Plane dimensions:', { width, height, aspect: imgAspect });

        // Create plane geometry with high detail for vertex displacement
        // More segments = smoother 3D depth effect
        const geometry = new THREE.PlaneGeometry(width, height, 200, 200);

        console.log('🔷 Geometry created:', geometry);

        // Remove old mesh if exists
        if (this.mesh) {
            console.log('🗑️ Removing old mesh');
            this.scene.remove(this.mesh);
            this.mesh.geometry.dispose();
            this.mesh.material.dispose();
        }

        // Create mesh
        this.mesh = new THREE.Mesh(geometry, this.material);
        console.log('🎭 Mesh created:', this.mesh);
        console.log('📍 Mesh position:', this.mesh.position);
        console.log('📷 Camera position:', this.camera.position);

        this.scene.add(this.mesh);

        // Make sure camera is looking at the mesh
        this.camera.lookAt(0, 0, 0);
        console.log('📷 Camera looking at mesh');

        console.log('✅ Mesh added to scene');
        console.log('🎬 Scene children:', this.scene.children.length);

        console.log('✓ Loaded image and depth map - SHOULD BE VISIBLE NOW!');
    }

    async loadShader(url) {
        /**
         * Load shader file from URL
         */
        const response = await fetch(url);
        return await response.text();
    }

    setupEventListeners() {
        // Mouse/touch movement for interactive parallax
        const onPointerMove = (event) => {
            const rect = this.container.getBoundingClientRect();
            const x = event.clientX || (event.touches && event.touches[0].clientX);
            const y = event.clientY || (event.touches && event.touches[0].clientY);

            this.targetMouse.x = ((x - rect.left) / rect.width) * 2 - 1;
            this.targetMouse.y = -((y - rect.top) / rect.height) * 2 + 1;
        };

        this.container.addEventListener('mousemove', onPointerMove);
        this.container.addEventListener('touchmove', onPointerMove);

        // Window resize
        window.addEventListener('resize', () => this.onWindowResize());
    }

    onWindowResize() {
        const width = this.container.clientWidth;
        const height = this.container.clientHeight;

        this.camera.aspect = width / height;
        this.camera.updateProjectionMatrix();

        this.renderer.setSize(width, height);
    }

    animate() {
        requestAnimationFrame(() => this.animate());

        const elapsedTime = this.clock.getElapsedTime();

        // Auto-stop recording after duration
        if (this.isRecording) {
            const recordingTime = elapsedTime - this.recordingStartTime;
            if (recordingTime >= this.recordingDuration) {
                this.stopRecording();
            }
        }

        // If a preset is active, use it
        if (this.currentPreset) {
            this.applyPresetAnimation(elapsedTime);
        }
        // Auto-rotate if enabled (simple rotation)
        else if (this.options.autoRotate && this.mesh) {
            this.cameraOffset.x = Math.sin(elapsedTime * 0.3) * 0.2;
            this.cameraOffset.y = Math.cos(elapsedTime * 0.2) * 0.15;
            this.camera.position.x = this.cameraOffset.x;
            this.camera.position.y = this.cameraOffset.y;
            this.camera.lookAt(0, 0, 0);
        }
        // Otherwise use mouse-based parallax
        else {
            // Smooth mouse following (lerp)
            this.mouse.x += (this.targetMouse.x - this.mouse.x) * 0.05;
            this.mouse.y += (this.targetMouse.y - this.mouse.y) * 0.05;

            // Update camera offset for parallax
            this.cameraOffset.x = this.mouse.x * 0.1;
            this.cameraOffset.y = this.mouse.y * 0.1;

            // Apply camera offset for parallax effect
            this.camera.position.x = this.cameraOffset.x;
            this.camera.position.y = this.cameraOffset.y;
            this.camera.lookAt(0, 0, 0);
        }

        this.renderer.render(this.scene, this.camera);

        // Debug once after first render with mesh
        if (this.mesh && !this._debugged) {
            this._debugged = true;
            console.log('🎬 RENDER DEBUG:');
            console.log('  Scene:', this.scene);
            console.log('  Camera:', this.camera);
            console.log('  Renderer:', this.renderer);
            console.log('  Mesh visible:', this.mesh.visible);
            console.log('  Material:', this.material);
            console.log('  Texture:', this.material.map);
        }
    }

    // Control methods
    setParallaxStrength(value) {
        this.options.parallaxStrength = value;
        if (this.material && this.material.uniforms) {
            this.material.uniforms.parallaxStrength.value = value;
        }
    }

    setDepthIntensity(value) {
        this.options.depthIntensity = value;
        if (this.material && this.material.uniforms) {
            this.material.uniforms.depthIntensity.value = value;
        }
    }

    toggleDepthView() {
        this.options.showDepth = !this.options.showDepth;
        // Switch between showing original image and depth map
        if (this.material && this.material.uniforms) {
            this.material.uniforms.showDepth.value = this.options.showDepth;
        }
    }

    setAutoRotate(enabled) {
        this.options.autoRotate = enabled;
        if (!enabled) {
            this.currentPreset = null;
        }
    }

    // Ken Burns style animation presets
    playPreset(presetName) {
        this.currentPreset = presetName;
        this.presetStartTime = this.clock.getElapsedTime();
        this.options.autoRotate = false;
        console.log(`🎬 Playing preset: ${presetName}`);
    }

    stopPreset() {
        this.currentPreset = null;
        console.log('⏹️ Preset stopped');
    }

    getAnimationPresets() {
        return {
            'ken-burns-zoom': 'Ken Burns - Slow Zoom In',
            'ken-burns-zoom-out': 'Ken Burns - Epic Zoom Out',
            'ken-burns-pan-right': 'Ken Burns - Pan Right + Zoom',
            'ken-burns-pan-left': 'Ken Burns - Pan Left + Zoom',
            'ken-burns-diagonal': 'Ken Burns - Diagonal Sweep',
            'dolly-zoom': 'Dolly Zoom (Vertigo Effect)',
            'orbit': 'Orbit Around Center',
            'spiral': 'Spiral Movement',
            'figure-8': 'Figure-8 Motion',
            'slide-horizontal': 'Smooth Horizontal Slide',
            'slide-vertical': 'Smooth Vertical Slide',
            'wave': 'Wave Motion',
            'reveal': 'Cinematic Reveal',
            'flyby': 'Dynamic Flyby',
            'twist': 'Twist & Zoom',
            'pendulum': 'Pendulum Swing'
        };
    }

    // Apply preset animation based on elapsed time
    applyPresetAnimation(elapsedTime) {
        const t = elapsedTime - this.presetStartTime;
        const duration = 10; // 10 second loops
        const progress = (t % duration) / duration;

        switch(this.currentPreset) {
            case 'ken-burns-zoom':
                // Slow zoom in from z=2 to z=1
                this.camera.position.z = 2 - progress * 1;
                this.camera.position.x = 0;
                this.camera.position.y = 0;
                break;

            case 'ken-burns-pan-right':
                // Pan from left to right while slightly zooming
                this.camera.position.x = -0.3 + progress * 0.6;
                this.camera.position.y = 0;
                this.camera.position.z = 2 - progress * 0.3;
                break;

            case 'ken-burns-pan-left':
                // Pan from right to left while slightly zooming
                this.camera.position.x = 0.3 - progress * 0.6;
                this.camera.position.y = 0;
                this.camera.position.z = 2 - progress * 0.3;
                break;

            case 'dolly-zoom':
                // Dolly zoom (Vertigo effect)
                const dollyProgress = Math.sin(progress * Math.PI * 2);
                this.camera.position.z = 2 + dollyProgress * 0.5;
                this.camera.fov = 45 - dollyProgress * 10;
                this.camera.updateProjectionMatrix();
                break;

            case 'orbit':
                // Orbit around the center
                const angle = progress * Math.PI * 2;
                const radius = 0.3;
                this.camera.position.x = Math.sin(angle) * radius;
                this.camera.position.y = Math.cos(angle) * radius * 0.5;
                this.camera.position.z = 2;
                break;

            case 'slide-horizontal':
                // Smooth horizontal slide
                this.camera.position.x = Math.sin(progress * Math.PI * 2) * 0.4;
                this.camera.position.y = 0;
                this.camera.position.z = 2;
                break;

            case 'slide-vertical':
                // Smooth vertical slide
                this.camera.position.x = 0;
                this.camera.position.y = Math.sin(progress * Math.PI * 2) * 0.3;
                this.camera.position.z = 2;
                break;

            case 'wave':
                // Wave motion (both horizontal and vertical)
                this.camera.position.x = Math.sin(progress * Math.PI * 2) * 0.3;
                this.camera.position.y = Math.cos(progress * Math.PI * 4) * 0.15;
                this.camera.position.z = 2 + Math.sin(progress * Math.PI * 2) * 0.2;
                break;

            case 'ken-burns-zoom-out':
                // Epic zoom out reveal
                this.camera.position.z = 1 + progress * 1.5;
                this.camera.position.x = Math.sin(progress * Math.PI) * 0.1;
                this.camera.position.y = Math.cos(progress * Math.PI) * 0.05;
                break;

            case 'ken-burns-diagonal':
                // Diagonal sweep from bottom-left to top-right
                this.camera.position.x = -0.4 + progress * 0.8;
                this.camera.position.y = -0.3 + progress * 0.6;
                this.camera.position.z = 2.2 - progress * 0.4;
                break;

            case 'spiral':
                // Spiral inward motion
                const spiralAngle = progress * Math.PI * 4;
                const spiralRadius = 0.5 * (1 - progress);
                this.camera.position.x = Math.cos(spiralAngle) * spiralRadius;
                this.camera.position.y = Math.sin(spiralAngle) * spiralRadius * 0.6;
                this.camera.position.z = 2.5 - progress * 0.8;
                break;

            case 'figure-8':
                // Figure-8 motion pattern
                const fig8t = progress * Math.PI * 2;
                this.camera.position.x = Math.sin(fig8t) * 0.4;
                this.camera.position.y = Math.sin(fig8t * 2) * 0.25;
                this.camera.position.z = 2 + Math.cos(fig8t) * 0.15;
                break;

            case 'reveal':
                // Cinematic reveal (zoom in + slight rotation)
                this.camera.position.z = 3 - progress * 1.2;
                this.camera.position.x = Math.sin(progress * 0.5) * 0.15;
                this.camera.position.y = -0.2 + progress * 0.25;
                break;

            case 'flyby':
                // Dynamic flyby effect
                const easeInOut = progress < 0.5
                    ? 2 * progress * progress
                    : 1 - Math.pow(-2 * progress + 2, 2) / 2;
                this.camera.position.x = -0.6 + easeInOut * 1.2;
                this.camera.position.y = Math.sin(progress * Math.PI) * 0.2;
                this.camera.position.z = 2 + Math.sin(progress * Math.PI) * 0.3;
                break;

            case 'twist':
                // Twist and zoom
                const twistAngle = progress * Math.PI;
                this.camera.position.x = Math.sin(twistAngle) * 0.3;
                this.camera.position.y = Math.cos(twistAngle) * 0.3;
                this.camera.position.z = 2.5 - progress * 0.7;
                // Rotate camera FOV for twist effect
                this.camera.fov = 45 + Math.sin(progress * Math.PI) * 5;
                this.camera.updateProjectionMatrix();
                break;

            case 'pendulum':
                // Pendulum swing
                const pendulumSwing = Math.sin(progress * Math.PI * 3);
                this.camera.position.x = pendulumSwing * 0.4;
                this.camera.position.y = Math.abs(pendulumSwing) * 0.1;
                this.camera.position.z = 2 + (1 - Math.abs(pendulumSwing)) * 0.2;
                break;
        }

        this.camera.lookAt(0, 0, 0);
    }

    // Professional Video Export (Offline Rendering)
    async exportVideo(settings = {}) {
        if (this.isExporting) {
            console.warn('Already exporting');
            return;
        }

        // Merge settings with defaults
        this.exportSettings = {
            ...this.exportSettings,
            ...settings
        };

        const { duration, fps, width, height, quality, loops } = this.exportSettings;
        const totalDuration = duration * loops; // Total duration including all loops
        const totalFrames = totalDuration * fps;

        console.log(`🎬 Starting video export: ${duration}s x ${loops} loop(s) = ${totalDuration}s @ ${fps}fps (${width}x${height})`);
        console.log(`   Total frames to render: ${totalFrames}`);

        this.isExporting = true;
        this.exportProgress = 0;

        // Store original settings to restore after export
        const originalWidth = this.renderer.domElement.width;
        const originalHeight = this.renderer.domElement.height;
        const originalShowDepth = this.options.showDepth;

        // CRITICAL: Always show the real photo (not depth map) during export
        // This ensures the exported video shows the color image with 3D parallax, not the grayscale depth visualization
        this.options.showDepth = false;
        if (this.material && this.material.uniforms) {
            this.material.uniforms.showDepth.value = false;
        }
        console.log('✅ Ensured real photo will be rendered (not depth map)');

        // Resize canvas to export resolution
        this.renderer.setSize(width, height);
        this.camera.aspect = width / height;
        this.camera.updateProjectionMatrix();

        // Setup MediaRecorder with manual frame capture for glitch-free export
        const stream = this.renderer.domElement.captureStream(0); // 0 = manual control
        const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
            ? 'video/webm;codecs=vp9'
            : 'video/webm';

        const bitrate = quality === 'high' ? 8000000 : quality === 'medium' ? 5000000 : 3000000;

        const mediaRecorder = new MediaRecorder(stream, {
            mimeType: mimeType,
            videoBitsPerSecond: bitrate
        });

        const chunks = [];
        mediaRecorder.ondataavailable = (e) => chunks.push(e.data);
        mediaRecorder.onstop = () => {
            const blob = new Blob(chunks, { type: 'video/webm' });
            this.downloadVideo(blob);

            // Restore original settings
            this.renderer.setSize(originalWidth, originalHeight);
            this.camera.aspect = originalWidth / originalHeight;
            this.camera.updateProjectionMatrix();

            // Restore original depth view setting
            this.options.showDepth = originalShowDepth;
            if (this.material && this.material.uniforms) {
                this.material.uniforms.showDepth.value = originalShowDepth;
            }

            this.isExporting = false;
            console.log('✅ Video export complete!');
        };

        mediaRecorder.start();

        // Render all frames with manual capture for smooth, glitch-free export
        const framesPerLoop = duration * fps;
        const frameInterval = 1000 / fps; // Time per frame in milliseconds

        let frameIndex = 0;
        const renderNextFrame = () => {
            if (frameIndex >= totalFrames) {
                // All frames rendered, stop recording
                mediaRecorder.stop();
                return;
            }

            // Calculate progress within a single loop (0 to 1)
            const frameInLoop = frameIndex % framesPerLoop;
            const progress = frameInLoop / framesPerLoop;

            // Apply animation at exact frame time
            if (this.currentPreset) {
                this.applyPresetAnimationAtTime(progress);
            }

            // Render this frame
            this.renderer.render(this.scene, this.camera);

            // Manually capture this frame to video stream
            const track = stream.getVideoTracks()[0];
            if (track.requestFrame) {
                track.requestFrame();
            }

            // Update export progress
            this.exportProgress = ((frameIndex + 1) / totalFrames) * 100;

            frameIndex++;

            // Schedule next frame with precise timing
            setTimeout(renderNextFrame, frameInterval);
        };

        // Start rendering first frame
        renderNextFrame();
    }

    // Apply animation at specific time (for offline rendering)
    applyPresetAnimationAtTime(progress) {
        switch(this.currentPreset) {
            case 'ken-burns-zoom':
                this.camera.position.z = 2 - progress * 1;
                this.camera.position.x = 0;
                this.camera.position.y = 0;
                break;

            case 'ken-burns-pan-right':
                this.camera.position.x = -0.3 + progress * 0.6;
                this.camera.position.y = 0;
                this.camera.position.z = 2 - progress * 0.3;
                break;

            case 'ken-burns-pan-left':
                this.camera.position.x = 0.3 - progress * 0.6;
                this.camera.position.y = 0;
                this.camera.position.z = 2 - progress * 0.3;
                break;

            case 'dolly-zoom':
                const dollyProgress = Math.sin(progress * Math.PI * 2);
                this.camera.position.z = 2 + dollyProgress * 0.5;
                this.camera.fov = 45 - dollyProgress * 10;
                this.camera.updateProjectionMatrix();
                break;

            case 'orbit':
                const angle = progress * Math.PI * 2;
                const radius = 0.3;
                this.camera.position.x = Math.sin(angle) * radius;
                this.camera.position.y = Math.cos(angle) * radius * 0.5;
                this.camera.position.z = 2;
                break;

            case 'slide-horizontal':
                this.camera.position.x = Math.sin(progress * Math.PI * 2) * 0.4;
                this.camera.position.y = 0;
                this.camera.position.z = 2;
                break;

            case 'slide-vertical':
                this.camera.position.x = 0;
                this.camera.position.y = Math.sin(progress * Math.PI * 2) * 0.3;
                this.camera.position.z = 2;
                break;

            case 'wave':
                this.camera.position.x = Math.sin(progress * Math.PI * 2) * 0.3;
                this.camera.position.y = Math.cos(progress * Math.PI * 4) * 0.15;
                this.camera.position.z = 2 + Math.sin(progress * Math.PI * 2) * 0.2;
                break;

            case 'ken-burns-zoom-out':
                this.camera.position.z = 1 + progress * 1.5;
                this.camera.position.x = Math.sin(progress * Math.PI) * 0.1;
                this.camera.position.y = Math.cos(progress * Math.PI) * 0.05;
                break;

            case 'ken-burns-diagonal':
                this.camera.position.x = -0.4 + progress * 0.8;
                this.camera.position.y = -0.3 + progress * 0.6;
                this.camera.position.z = 2.2 - progress * 0.4;
                break;

            case 'spiral':
                const spiralAngle = progress * Math.PI * 4;
                const spiralRadius = 0.5 * (1 - progress);
                this.camera.position.x = Math.cos(spiralAngle) * spiralRadius;
                this.camera.position.y = Math.sin(spiralAngle) * spiralRadius * 0.6;
                this.camera.position.z = 2.5 - progress * 0.8;
                break;

            case 'figure-8':
                const fig8t = progress * Math.PI * 2;
                this.camera.position.x = Math.sin(fig8t) * 0.4;
                this.camera.position.y = Math.sin(fig8t * 2) * 0.25;
                this.camera.position.z = 2 + Math.cos(fig8t) * 0.15;
                break;

            case 'reveal':
                this.camera.position.z = 3 - progress * 1.2;
                this.camera.position.x = Math.sin(progress * 0.5) * 0.15;
                this.camera.position.y = -0.2 + progress * 0.25;
                break;

            case 'flyby':
                const easeInOut = progress < 0.5
                    ? 2 * progress * progress
                    : 1 - Math.pow(-2 * progress + 2, 2) / 2;
                this.camera.position.x = -0.6 + easeInOut * 1.2;
                this.camera.position.y = Math.sin(progress * Math.PI) * 0.2;
                this.camera.position.z = 2 + Math.sin(progress * Math.PI) * 0.3;
                break;

            case 'twist':
                const twistAngle = progress * Math.PI;
                this.camera.position.x = Math.sin(twistAngle) * 0.3;
                this.camera.position.y = Math.cos(twistAngle) * 0.3;
                this.camera.position.z = 2.5 - progress * 0.7;
                this.camera.fov = 45 + Math.sin(progress * Math.PI) * 5;
                this.camera.updateProjectionMatrix();
                break;

            case 'pendulum':
                const pendulumSwing = Math.sin(progress * Math.PI * 3);
                this.camera.position.x = pendulumSwing * 0.4;
                this.camera.position.y = Math.abs(pendulumSwing) * 0.1;
                this.camera.position.z = 2 + (1 - Math.abs(pendulumSwing)) * 0.2;
                break;
        }

        this.camera.lookAt(0, 0, 0);
    }

    downloadVideo(blob) {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.style.display = 'none';
        a.href = url;

        const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, -5);
        const preset = this.currentPreset || 'manual';
        const { width, height, fps, loops, duration } = this.exportSettings;
        const totalDuration = duration * loops;
        a.download = `dimensio-${preset}-${width}x${height}-${fps}fps-${totalDuration}s-${timestamp}.webm`;

        document.body.appendChild(a);
        a.click();

        setTimeout(() => {
            document.body.removeChild(a);
            URL.revokeObjectURL(url);
        }, 100);
    }

    // Cleanup
    dispose() {
        // Stop exporting if active
        if (this.isExporting) {
            this.isExporting = false;
        }

        if (this.mesh) {
            this.mesh.geometry.dispose();
            this.mesh.material.dispose();
        }
        this.renderer.dispose();
        this.container.removeChild(this.renderer.domElement);
    }
}
