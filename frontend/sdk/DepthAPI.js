/**
 * DepthAPI - Client SDK for Depth Flow Pro API
 * Handles progressive enhancement: fast preview → high quality
 */

export class DepthAPI {
    constructor(baseUrl = 'http://localhost:8000') {
        this.baseUrl = baseUrl;
        this.ws = null;
    }

    /**
     * Fast preview depth estimation (uses small model)
     * Returns quickly for immediate feedback
     */
    async getPreview(imageFile, onProgress = null) {
        const formData = new FormData();
        formData.append('file', imageFile);

        if (onProgress) onProgress({ status: 'uploading', progress: 0 });

        const response = await fetch(`${this.baseUrl}/api/v1/depth/preview`, {
            method: 'POST',
            body: formData
        });

        if (!response.ok) {
            throw new Error(`Preview failed: ${response.statusText}`);
        }

        const result = await response.json();

        if (onProgress) onProgress({ status: 'complete', progress: 100 });

        return {
            depthMap: result.depth_map,
            metadata: result.metadata,
            processingTime: result.processing_time_ms
        };
    }

    /**
     * High-quality depth estimation (uses large model)
     * Slower but more accurate
     */
    async getHighQuality(imageFile, onProgress = null) {
        const formData = new FormData();
        formData.append('file', imageFile);

        if (onProgress) onProgress({ status: 'uploading', progress: 0 });

        const response = await fetch(`${this.baseUrl}/api/v1/depth/hq`, {
            method: 'POST',
            body: formData
        });

        if (!response.ok) {
            throw new Error(`HQ depth failed: ${response.statusText}`);
        }

        const result = await response.json();

        if (onProgress) onProgress({ status: 'complete', progress: 100 });

        return {
            depthMap: result.depth_map,
            metadata: result.metadata,
            processingTime: result.processing_time_ms
        };
    }

    /**
     * Progressive enhancement workflow
     * 1. Quick preview for immediate feedback
     * 2. High quality upgrade in background
     */
    async getProgressiveDepth(imageFile, callbacks = {}) {
        const {
            onPreview = () => {},
            onHighQuality = () => {},
            onError = (err) => console.error(err)
        } = callbacks;

        try {
            // Step 1: Get fast preview
            console.log('🚀 Fetching preview...');
            const preview = await this.getPreview(imageFile);
            console.log(`✓ Preview ready in ${preview.processingTime}ms`);

            onPreview(preview);

            // Step 2: Upgrade to high quality in background
            console.log('⬆️  Upgrading to high quality...');
            const hq = await this.getHighQuality(imageFile);
            console.log(`✓ HQ ready in ${hq.processingTime}ms`);

            onHighQuality(hq);

            return { preview, hq };

        } catch (error) {
            onError(error);
            throw error;
        }
    }

    /**
     * WebSocket streaming for real-time depth estimation
     */
    connectWebSocket(onMessage, onError = console.error) {
        this.ws = new WebSocket(`ws://${this.baseUrl.replace(/^https?:\/\//, '')}/api/v1/stream`);

        this.ws.onopen = () => {
            console.log('✓ WebSocket connected');
        };

        this.ws.onmessage = (event) => {
            const data = JSON.parse(event.data);
            onMessage(data);
        };

        this.ws.onerror = (error) => {
            console.error('WebSocket error:', error);
            onError(error);
        };

        this.ws.onclose = () => {
            console.log('WebSocket closed');
        };

        return this.ws;
    }

    /**
     * Send image through WebSocket for streaming depth
     */
    streamDepth(imageBase64, model = 'small') {
        if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
            throw new Error('WebSocket not connected');
        }

        this.ws.send(JSON.stringify({
            action: 'estimate',
            image: imageBase64,
            model: model
        }));
    }

    /**
     * Check API health
     */
    async checkHealth() {
        const response = await fetch(`${this.baseUrl}/health`);
        return await response.json();
    }

    /**
     * Convert File to base64 for API requests
     */
    static async fileToBase64(file) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result);
            reader.onerror = reject;
            reader.readAsDataURL(file);
        });
    }

    /**
     * Create object URL from base64
     */
    static base64ToObjectURL(base64String) {
        // Extract base64 data
        const parts = base64String.split(',');
        const contentType = parts[0].match(/:(.*?);/)[1];
        const raw = atob(parts[1]);

        // Convert to Uint8Array
        const rawLength = raw.length;
        const uInt8Array = new Uint8Array(rawLength);
        for (let i = 0; i < rawLength; i++) {
            uInt8Array[i] = raw.charCodeAt(i);
        }

        // Create blob and object URL
        const blob = new Blob([uInt8Array], { type: contentType });
        return URL.createObjectURL(blob);
    }
}
