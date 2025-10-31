/**
 * Main application file
 * Ties together DepthViewer, DepthAPI, and UI
 */

import { DepthViewer } from './viewer/DepthViewer.js';
import { DepthAPI } from './sdk/DepthAPI.js';

// Initialize
let viewer = null;
let api = new DepthAPI('http://localhost:8000');
let currentImageUrl = null;
let currentDepthUrl = null;
let autoRotateEnabled = false;

// DOM elements
const uploadArea = document.getElementById('uploadArea');
const fileInput = document.getElementById('fileInput');
const viewerContainer = document.getElementById('viewerContainer');
const controls = document.getElementById('controls');
const status = document.getElementById('status');
const statusText = document.getElementById('statusText');
const progressFill = document.getElementById('progressFill');

const parallaxSlider = document.getElementById('parallaxSlider');
const parallaxValue = document.getElementById('parallaxValue');
const depthSlider = document.getElementById('depthSlider');
const depthValue = document.getElementById('depthValue');

const toggleDepthBtn = document.getElementById('toggleDepthBtn');
const autoRotateBtn = document.getElementById('autoRotateBtn');
const downloadBtn = document.getElementById('downloadBtn');
const newImageBtn = document.getElementById('newImageBtn');
const presetSelect = document.getElementById('presetSelect');
const recordBtn = document.getElementById('recordBtn');
const recordDuration = document.getElementById('recordDuration');
const durationValue = document.getElementById('durationValue');
const loopCount = document.getElementById('loopCount');
const loopValue = document.getElementById('loopValue');
const exportResolution = document.getElementById('exportResolution');
const exportQuality = document.getElementById('exportQuality');
const recordingIndicator = document.getElementById('recordingIndicator');
const recordingTime = document.getElementById('recordingTime');

const previewTimeEl = document.getElementById('previewTime');
const hqTimeEl = document.getElementById('hqTime');
const modelUsedEl = document.getElementById('modelUsed');

// Setup event listeners
function init() {
    // Upload area click
    uploadArea.addEventListener('click', () => {
        fileInput.click();
    });

    // File input change
    fileInput.addEventListener('change', (e) => {
        if (e.target.files.length > 0) {
            handleFile(e.target.files[0]);
        }
    });

    // Drag and drop
    uploadArea.addEventListener('dragover', (e) => {
        e.preventDefault();
        uploadArea.classList.add('dragging');
    });

    uploadArea.addEventListener('dragleave', () => {
        uploadArea.classList.remove('dragging');
    });

    uploadArea.addEventListener('drop', (e) => {
        e.preventDefault();
        uploadArea.classList.remove('dragging');

        if (e.dataTransfer.files.length > 0) {
            handleFile(e.dataTransfer.files[0]);
        }
    });

    // Controls
    parallaxSlider.addEventListener('input', (e) => {
        const value = parseFloat(e.target.value);
        parallaxValue.textContent = value.toFixed(2);
        if (viewer) {
            viewer.setParallaxStrength(value);
        }
    });

    depthSlider.addEventListener('input', (e) => {
        const value = parseFloat(e.target.value);
        depthValue.textContent = value.toFixed(1);
        if (viewer) {
            viewer.setDepthIntensity(value);
        }
    });

    toggleDepthBtn.addEventListener('click', () => {
        if (viewer) {
            viewer.toggleDepthView();
        }
    });

    autoRotateBtn.addEventListener('click', () => {
        autoRotateEnabled = !autoRotateEnabled;
        if (viewer) {
            viewer.setAutoRotate(autoRotateEnabled);
        }
        autoRotateBtn.textContent = autoRotateEnabled ? 'Stop Rotation' : 'Auto Rotate';
        autoRotateBtn.classList.toggle('btn-primary');
        autoRotateBtn.classList.toggle('btn-secondary');
    });

    downloadBtn.addEventListener('click', () => {
        if (currentDepthUrl) {
            const link = document.createElement('a');
            link.href = currentDepthUrl;
            link.download = 'depth-map.png';
            link.click();
        }
    });

    newImageBtn.addEventListener('click', () => {
        resetUI();
    });

    presetSelect.addEventListener('change', (e) => {
        const presetName = e.target.value;
        if (viewer) {
            if (presetName) {
                viewer.playPreset(presetName);
                // Disable auto-rotate when using presets
                autoRotateEnabled = false;
                autoRotateBtn.textContent = 'Auto Rotate';
                autoRotateBtn.classList.add('btn-secondary');
                autoRotateBtn.classList.remove('btn-primary');
            } else {
                viewer.stopPreset();
            }
        }
    });

    // Recording duration slider
    recordDuration.addEventListener('input', (e) => {
        durationValue.textContent = e.target.value;
    });

    // Loop count slider
    loopCount.addEventListener('input', (e) => {
        loopValue.textContent = e.target.value;
    });

    // Export button
    recordBtn.addEventListener('click', async () => {
        if (!viewer) return;

        if (viewer.isExporting) {
            // Already exporting, ignore
            return;
        }

        // Get export settings
        const duration = parseInt(recordDuration.value);
        const loops = parseInt(loopCount.value);
        const fps = 30;
        const quality = exportQuality.value;

        // Calculate resolution based on selection
        const resolutionType = exportResolution.value;
        let width, height;

        switch(resolutionType) {
            case 'original':
                width = viewer.originalImageWidth;
                height = viewer.originalImageHeight;
                break;
            case '4k':
                width = 3840;
                height = 2160;
                break;
            case '1080p':
                width = 1920;
                height = 1080;
                break;
            case '720p':
                width = 1280;
                height = 720;
                break;
            case 'square-1080':
                width = 1080;
                height = 1080;
                break;
            case 'portrait-1080':
                width = 1080;
                height = 1920;
                break;
            case 'portrait-720':
                width = 720;
                height = 1280;
                break;
            default:
                width = 1920;
                height = 1080;
        }

        // Update UI
        recordBtn.textContent = '⏳ Exporting...';
        recordBtn.disabled = true;
        recordBtn.classList.add('recording');
        recordingIndicator.classList.add('active');

        // Start export progress monitoring
        const updateProgress = setInterval(() => {
            if (!viewer.isExporting) {
                clearInterval(updateProgress);
                recordingIndicator.classList.remove('active');
                recordBtn.textContent = '🎬 Export Video';
                recordBtn.disabled = false;
                recordBtn.classList.remove('recording');
                return;
            }
            const progress = Math.round(viewer.exportProgress);
            recordingTime.textContent = `Exporting: ${progress}%`;
        }, 100);

        try {
            // Start export
            await viewer.exportVideo({ duration, fps, width, height, quality, loops });
            showStatus('✓ Video exported successfully!', 'success');
        } catch (error) {
            console.error('Export error:', error);
            showStatus(`Export failed: ${error.message}`, 'processing');
            clearInterval(updateProgress);
            recordBtn.textContent = '🎬 Export Video';
            recordBtn.disabled = false;
            recordBtn.classList.remove('recording');
            recordingIndicator.classList.remove('active');
        }
    });

    console.log('✓ Dimensio initialized');
    checkAPIHealth();
}

// Check if API is running
async function checkAPIHealth() {
    try {
        const health = await api.checkHealth();
        console.log('✓ API health:', health);

        if (health.models && Object.keys(health.models).length === 0) {
            showStatus('✨ Running in DEMO MODE - Using synthetic depth maps. Upload an image to test!', 'success');
        }
    } catch (error) {
        console.error('❌ API not accessible:', error);
        showStatus('⚠️ API server not running. Start backend first: uvicorn api.main:app --reload', 'processing');
    }
}

// Handle file upload
async function handleFile(file) {
    console.log('📁 File selected:', file.name);

    // Validate file
    if (!file.type.startsWith('image/')) {
        alert('Please select an image file');
        return;
    }

    if (file.size > 10 * 1024 * 1024) {
        alert('File too large. Maximum 10MB');
        return;
    }

    // Create object URL for original image
    currentImageUrl = URL.createObjectURL(file);

    // Show status
    showStatus('Processing image...', 'processing');
    updateProgress(10);

    try {
        // Progressive enhancement: preview first, then HQ
        await api.getProgressiveDepth(file, {
            onPreview: (result) => {
                console.log('✓ Preview ready:', result);

                // Update stats
                previewTimeEl.textContent = Math.round(result.processingTime);
                modelUsedEl.textContent = result.metadata.model;

                // Convert base64 to object URL
                currentDepthUrl = DepthAPI.base64ToObjectURL(result.depthMap);

                // Show viewer
                showViewer(currentImageUrl, currentDepthUrl);

                showStatus('Preview ready! Upgrading to high quality...', 'processing');
                updateProgress(50);
            },

            onHighQuality: (result) => {
                console.log('✓ HQ ready:', result);

                // Update stats
                hqTimeEl.textContent = Math.round(result.processingTime);
                modelUsedEl.textContent = result.metadata.model;

                // Update depth map
                const newDepthUrl = DepthAPI.base64ToObjectURL(result.depthMap);

                // Clean up old URL
                if (currentDepthUrl) {
                    URL.revokeObjectURL(currentDepthUrl);
                }

                currentDepthUrl = newDepthUrl;

                // Reload viewer with HQ depth
                if (viewer) {
                    viewer.loadImage(currentImageUrl, currentDepthUrl);
                }

                showStatus('High quality depth map ready!', 'success');
                updateProgress(100);
            },

            onError: (error) => {
                console.error('Error:', error);
                showStatus(`Error: ${error.message}`, 'processing');
                updateProgress(0);
            }
        });

    } catch (error) {
        console.error('Error processing image:', error);
        showStatus(`Error: ${error.message}`, 'processing');
        updateProgress(0);
    }
}

// Show viewer
async function showViewer(imageUrl, depthUrl) {
    // Show UI FIRST so container has dimensions
    viewerContainer.classList.add('active');
    controls.classList.add('active');

    // Initialize viewer if needed (after container is visible!)
    if (!viewer) {
        const viewerEl = document.getElementById('viewer');
        console.log('🎬 Creating viewer with container dimensions:', viewerEl.clientWidth, 'x', viewerEl.clientHeight);

        viewer = new DepthViewer(viewerEl, {
            parallaxStrength: 0.3,
            depthIntensity: 1.0,
            autoRotate: false,
            showDepth: false
        });
    }

    // Load image and depth
    await viewer.loadImage(imageUrl, depthUrl);
}

// Update status
function showStatus(message, type = '') {
    statusText.textContent = message;
    status.className = `status active ${type}`;
}

function updateProgress(percent) {
    progressFill.style.width = `${percent}%`;
}

// Reset UI
function resetUI() {
    // Clean up viewer
    if (viewer) {
        viewer.dispose();
        viewer = null;
    }

    // Clean up URLs
    if (currentImageUrl) {
        URL.revokeObjectURL(currentImageUrl);
        currentImageUrl = null;
    }
    if (currentDepthUrl) {
        URL.revokeObjectURL(currentDepthUrl);
        currentDepthUrl = null;
    }

    // Reset UI
    viewerContainer.classList.remove('active');
    controls.classList.remove('active');
    status.classList.remove('active');
    fileInput.value = '';

    // Reset stats
    previewTimeEl.textContent = '-';
    hqTimeEl.textContent = '-';
    modelUsedEl.textContent = '-';

    // Reset controls
    parallaxSlider.value = 0.3;
    parallaxValue.textContent = '0.3';
    depthSlider.value = 1.0;
    depthValue.textContent = '1.0';
    autoRotateEnabled = false;
    autoRotateBtn.textContent = 'Auto Rotate';
    autoRotateBtn.classList.add('btn-secondary');
    autoRotateBtn.classList.remove('btn-primary');
    presetSelect.value = '';

    updateProgress(0);
}

// Start the app
init();
