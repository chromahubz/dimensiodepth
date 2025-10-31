/**
 * AnimationEngine - Generate animated videos from depth maps
 * Creates camera movements and parallax animations
 */

import * as THREE from 'three';

export class AnimationEngine {
    constructor(viewer) {
        this.viewer = viewer;
        this.frames = [];
        this.isRecording = false;
        this.mediaRecorder = null;
        this.recordedChunks = [];
    }

    /**
     * Camera animation presets
     */
    static PRESETS = {
        ZOOM_IN: {
            name: 'Zoom In',
            duration: 3,
            path: (t) => ({
                position: { z: 2 - t },
                offset: { x: 0, y: 0 }
            })
        },
        PAN_RIGHT: {
            name: 'Pan Right',
            duration: 4,
            path: (t) => ({
                position: { z: 2 },
                offset: { x: t * 0.5, y: 0 }
            })
        },
        CIRCULAR: {
            name: 'Circular Motion',
            duration: 5,
            path: (t) => {
                const angle = t * Math.PI * 2;
                return {
                    position: { z: 2 },
                    offset: {
                        x: Math.sin(angle) * 0.3,
                        y: Math.cos(angle) * 0.2
                    }
                };
            }
        },
        DOLLY_ZOOM: {
            name: 'Dolly Zoom (Vertigo)',
            duration: 4,
            path: (t) => {
                const z = 2 - t * 0.5;
                const fov = 45 + t * 20;
                return {
                    position: { z },
                    fov,
                    offset: { x: 0, y: 0 }
            };
            }
        },
        KEN_BURNS: {
            name: 'Ken Burns Effect',
            duration: 6,
            path: (t) => {
                const easeT = t * t * (3 - 2 * t); // Smooth ease in-out
                return {
                    position: { z: 2 - easeT * 0.4 },
                    offset: {
                        x: easeT * 0.2,
                        y: easeT * 0.15
                    }
                };
            }
        },
        PARALLAX_WAVE: {
            name: 'Parallax Wave',
            duration: 4,
            path: (t) => ({
                position: { z: 2 },
                offset: {
                    x: Math.sin(t * Math.PI * 2) * 0.4,
                    y: Math.cos(t * Math.PI * 4) * 0.2
                }
            })
        }
    };

    /**
     * Generate animation from preset
     */
    async generateAnimation(presetName, options = {}) {
        const preset = AnimationEngine.PRESETS[presetName];
        if (!preset) {
            throw new Error(`Unknown preset: ${presetName}`);
        }

        const {
            fps = 30,
            quality = 0.9,
            format = 'webm'
        } = options;

        const duration = preset.duration;
        const totalFrames = Math.floor(duration * fps);

        console.log(`🎬 Generating ${preset.name} animation...`);
        console.log(`   Duration: ${duration}s, FPS: ${fps}, Frames: ${totalFrames}`);

        // Prepare frames
        this.frames = [];

        for (let i = 0; i < totalFrames; i++) {
            const t = i / (totalFrames - 1); // 0 to 1
            const state = preset.path(t);

            // Apply camera state
            if (state.position) {
                if (state.position.z !== undefined) {
                    this.viewer.camera.position.z = state.position.z;
                }
            }

            if (state.offset) {
                this.viewer.cameraOffset.x = state.offset.x;
                this.viewer.cameraOffset.y = state.offset.y;
            }

            if (state.fov !== undefined) {
                this.viewer.camera.fov = state.fov;
                this.viewer.camera.updateProjectionMatrix();
            }

            // Render frame
            this.viewer.renderer.render(this.viewer.scene, this.viewer.camera);

            // Capture frame
            const frameData = this.viewer.renderer.domElement.toDataURL('image/png');
            this.frames.push(frameData);

            // Progress callback
            if (options.onProgress) {
                options.onProgress({
                    frame: i + 1,
                    total: totalFrames,
                    percent: ((i + 1) / totalFrames) * 100
                });
            }

            // Small delay to allow rendering
            await new Promise(resolve => setTimeout(resolve, 1));
        }

        console.log(`✓ Generated ${this.frames.length} frames`);

        return this.frames;
    }

    /**
     * Start recording canvas to video
     */
    startRecording(options = {}) {
        const {
            fps = 30,
            videoBitsPerSecond = 2500000
        } = options;

        const canvas = this.viewer.renderer.domElement;
        const stream = canvas.captureStream(fps);

        this.recordedChunks = [];

        const mediaRecorderOptions = {
            mimeType: 'video/webm;codecs=vp9',
            videoBitsPerSecond
        };

        // Fallback to vp8 if vp9 not supported
        if (!MediaRecorder.isTypeSupported(mediaRecorderOptions.mimeType)) {
            mediaRecorderOptions.mimeType = 'video/webm;codecs=vp8';
        }

        this.mediaRecorder = new MediaRecorder(stream, mediaRecorderOptions);

        this.mediaRecorder.ondataavailable = (event) => {
            if (event.data.size > 0) {
                this.recordedChunks.push(event.data);
            }
        };

        this.mediaRecorder.start();
        this.isRecording = true;

        console.log('🔴 Recording started');
    }

    /**
     * Stop recording and get video blob
     */
    async stopRecording() {
        if (!this.isRecording || !this.mediaRecorder) {
            throw new Error('Not currently recording');
        }

        return new Promise((resolve) => {
            this.mediaRecorder.onstop = () => {
                const blob = new Blob(this.recordedChunks, {
                    type: 'video/webm'
                });

                this.isRecording = false;
                this.mediaRecorder = null;

                console.log('⏹ Recording stopped');
                console.log(`   Size: ${(blob.size / 1024 / 1024).toFixed(2)} MB`);

                resolve(blob);
            };

            this.mediaRecorder.stop();
        });
    }

    /**
     * Play animation with preset
     */
    async playAnimation(presetName, options = {}) {
        const preset = AnimationEngine.PRESETS[presetName];
        if (!preset) {
            throw new Error(`Unknown preset: ${presetName}`);
        }

        const {
            loop = false,
            onComplete = () => {}
        } = options;

        const duration = preset.duration * 1000; // Convert to ms
        const startTime = Date.now();

        const animate = () => {
            const elapsed = Date.now() - startTime;
            const t = Math.min(elapsed / duration, 1);

            const state = preset.path(t);

            // Apply camera state
            if (state.position?.z !== undefined) {
                this.viewer.camera.position.z = state.position.z;
            }

            if (state.offset) {
                this.viewer.cameraOffset.x = state.offset.x;
                this.viewer.cameraOffset.y = state.offset.y;
            }

            if (state.fov !== undefined) {
                this.viewer.camera.fov = state.fov;
                this.viewer.camera.updateProjectionMatrix();
            }

            if (t < 1) {
                requestAnimationFrame(animate);
            } else if (loop) {
                setTimeout(() => {
                    this.playAnimation(presetName, options);
                }, 500);
            } else {
                onComplete();
            }
        };

        animate();
    }

    /**
     * Export frames as ZIP
     */
    async exportFrames() {
        // Note: Requires JSZip library
        // This is a placeholder for the export functionality

        console.log('Exporting frames...');
        console.log(`Total frames: ${this.frames.length}`);

        // In a real implementation, you would:
        // 1. Create a JSZip instance
        // 2. Add each frame as an image
        // 3. Generate and download the ZIP

        return this.frames;
    }

    /**
     * Download video from blob
     */
    static downloadVideo(blob, filename = 'depth-animation.webm') {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        a.click();
        URL.revokeObjectURL(url);

        console.log(`✓ Downloaded: ${filename}`);
    }
}
