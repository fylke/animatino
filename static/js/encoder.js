/**
 * Animation encoder
 * Uses gif.js for GIF creation (simple, no WASM issues)
 * MP4/WebM coming later with proper FFmpeg setup
 */

class AnimationEncoder {
    constructor() {
        this.ready = false;
        this.gif = null;
        this.checkReady();
    }

    async checkReady() {
        // Wait for gif.js to load
        if (typeof GIF === 'undefined') {
            console.log('[Encoder] Waiting for gif.js to load...');
            setTimeout(() => this.checkReady(), 100);
            return;
        }

        this.gif = GIF;
        this.ready = true;
        console.log('[Encoder] gif.js ready!');
    }

    /**
     * Wait for encoder to be ready
     */
    async waitForReady() {
        return new Promise((resolve) => {
            const checkReady = () => {
                if (this.ready) {
                    resolve();
                } else {
                    setTimeout(checkReady, 100);
                }
            };
            checkReady();
        });
    }

    /**
     * Create GIF animation using gif.js
     */
    async createGIF(imageElements, fps = 5, loop = true) {
        await this.waitForReady();

        if (imageElements.length === 0) {
            throw new Error('No images provided');
        }

        return new Promise((resolve, reject) => {
            try {
                const gif = new this.gif({
                    workers: 2,
                    quality: 10,
                    width: imageElements[0].width,
                    height: imageElements[0].height,
                    workerScript: '/static/lib/gif.worker.js'
                });

                // Add each image to the GIF
                imageElements.forEach((img) => {
                    gif.addFrame(img, { delay: Math.round(1000 / fps) });
                });

                // Handle completion
                gif.on('finished', function(blob) {
                    console.log('[Encoder] GIF created successfully');
                    resolve(blob);
                });

                // Handle errors
                gif.on('error', function(error) {
                    console.error('[Encoder] GIF creation error:', error);
                    reject(error);
                });

                // Render the GIF
                console.log('[Encoder] Rendering GIF...');
                gif.render();

            } catch (error) {
                console.error('[Encoder] GIF creation failed:', error);
                reject(error);
            }
        });
    }

    /**
     * Create MP4 animation (not yet implemented)
     */
    async createMP4(imageElements, fps = 30, loop = true) {
        throw new Error('MP4 export coming soon! Use GIF for now.');
    }

    /**
     * Create WebM animation (not yet implemented)
     */
    async createWebM(imageElements, fps = 30, loop = true) {
        throw new Error('WebM export coming soon! Use GIF for now.');
    }

    /**
     * Generate animation from image sequence
     */
    async generateAnimation(imageElements, format = 'gif', fps = 5, loop = true, progressCallback = null) {
        await this.waitForReady();

        if (progressCallback) {
            progressCallback(0, 'Preparing images...');
        }

        if (progressCallback) {
            progressCallback(50, `Creating ${format.toUpperCase()}...`);
        }

        switch (format.toLowerCase()) {
            case 'gif':
                return await this.createGIF(imageElements, fps, loop);
            case 'mp4':
                return await this.createMP4(imageElements, fps, loop);
            case 'webm':
                return await this.createWebM(imageElements, fps, loop);
            default:
                throw new Error(`Unknown format: ${format}`);
        }
    }
}

// Export to global scope
window.AnimationEncoder = AnimationEncoder;
