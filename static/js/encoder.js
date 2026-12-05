/**
 * Animation encoder using FFmpeg.js with proper WASM configuration
 * Generates MP4, GIF, and WebM from image sequences
 */

class AnimationEncoder {
    constructor() {
        this.ready = false;
        this.ffmpeg = null;
        this.FFmpegLib = null;
        this.checkFFmpegReady();
    }

    async checkFFmpegReady() {
        // Check if FFmpegWASM is available
        if (typeof FFmpegWASM === 'undefined') {
            console.warn('[Encoder] FFmpegWASM not yet available, retrying...');
            setTimeout(() => this.checkFFmpegReady(), 500);
            return;
        }

        try {
            const { FFmpeg, fetchFile } = FFmpegWASM;
            
            if (!FFmpeg) {
                console.warn('[Encoder] FFmpegWASM.FFmpeg not available');
                setTimeout(() => this.checkFFmpegReady(), 500);
                return;
            }

            this.FFmpegLib = FFmpeg;
            this.fetchFile = fetchFile;

            // Create FFmpeg instance with proper configuration
            const ffmpeg = new FFmpeg({
                log: true,
                logger: ({ message }) => console.log('[FFmpeg]', message),
            });

            // Set up event handlers
            ffmpeg.on('log', ({ type, message }) => {
                console.log(`[FFmpeg-${type}]`, message);
            });

            ffmpeg.on('progress', ({ time, ratio }) => {
                console.log(`[FFmpeg] Progress: ${(ratio * 100).toFixed(2)}%`);
            });

            console.log('[Encoder] Loading FFmpeg WASM...');
            await ffmpeg.load({
                coreURL: new URL('/static/lib/ffmpeg-core.wasm', window.location.origin).href
            });

            this.ffmpeg = ffmpeg;
            this.ready = true;
            console.log('[Encoder] FFmpeg ready!');

        } catch (error) {
            console.error('[Encoder] Failed to load FFmpeg:', error);
            // Retry after delay
            setTimeout(() => this.checkFFmpegReady(), 1000);
        }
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
     * Convert image element to blob
     */
    async imageToBlob(imageElement) {
        return new Promise((resolve, reject) => {
            const canvas = document.createElement('canvas');
            canvas.width = imageElement.width;
            canvas.height = imageElement.height;
            const ctx = canvas.getContext('2d');
            ctx.drawImage(imageElement, 0, 0);
            
            canvas.toBlob(resolve, 'image/png');
        });
    }

    /**
     * Create GIF animation
     */
    async createGIF(images, fps = 5, loop = true) {
        await this.waitForReady();

        if (images.length === 0) {
            throw new Error('No images provided');
        }

        try {
            const ff = this.ffmpeg;
            
            // Write images to virtual filesystem
            console.log('[Encoder] Writing images to virtual filesystem...');
            for (let i = 0; i < images.length; i++) {
                const data = new Uint8Array(await images[i].arrayBuffer());
                const filename = `img_${String(i).padStart(4, '0')}.png`;
                await ff.writeFile(filename, data);
                console.log(`[Encoder] Wrote ${filename}`);
            }

            // Create GIF with ffmpeg
            console.log('[Encoder] Generating GIF...');
            await ff.exec([
                '-framerate', fps.toString(),
                '-i', 'img_%04d.png',
                '-loop', loop ? '0' : '-1',
                '-y',
                'output.gif'
            ]);

            // Read output
            const data = await ff.readFile('output.gif');
            
            // Cleanup
            console.log('[Encoder] Cleaning up temporary files...');
            for (let i = 0; i < images.length; i++) {
                const filename = `img_${String(i).padStart(4, '0')}.png`;
                await ff.deleteFile(filename);
            }
            await ff.deleteFile('output.gif');

            return new Blob([data.buffer], { type: 'image/gif' });

        } catch (error) {
            console.error('[Encoder] GIF creation failed:', error);
            throw error;
        }
    }

    /**
     * Create MP4 animation
     */
    async createMP4(images, fps = 30, loop = true) {
        await this.waitForReady();

        if (images.length === 0) {
            throw new Error('No images provided');
        }

        try {
            const ff = this.ffmpeg;
            
            console.log('[Encoder] Writing images to virtual filesystem...');
            for (let i = 0; i < images.length; i++) {
                const data = new Uint8Array(await images[i].arrayBuffer());
                const filename = `img_${String(i).padStart(4, '0')}.png`;
                await ff.writeFile(filename, data);
            }

            console.log('[Encoder] Generating MP4...');
            await ff.exec([
                '-framerate', fps.toString(),
                '-i', 'img_%04d.png',
                '-c:v', 'libx264',
                '-preset', 'medium',
                '-crf', '23',
                '-pix_fmt', 'yuv420p',
                '-y',
                'output.mp4'
            ]);

            const data = await ff.readFile('output.mp4');
            
            console.log('[Encoder] Cleaning up...');
            for (let i = 0; i < images.length; i++) {
                const filename = `img_${String(i).padStart(4, '0')}.png`;
                await ff.deleteFile(filename);
            }
            await ff.deleteFile('output.mp4');

            return new Blob([data.buffer], { type: 'video/mp4' });

        } catch (error) {
            console.error('[Encoder] MP4 creation failed:', error);
            throw error;
        }
    }

    /**
     * Create WebM animation
     */
    async createWebM(images, fps = 30, loop = true) {
        await this.waitForReady();

        if (images.length === 0) {
            throw new Error('No images provided');
        }

        try {
            const ff = this.ffmpeg;
            
            console.log('[Encoder] Writing images to virtual filesystem...');
            for (let i = 0; i < images.length; i++) {
                const data = new Uint8Array(await images[i].arrayBuffer());
                const filename = `img_${String(i).padStart(4, '0')}.png`;
                await ff.writeFile(filename, data);
            }

            console.log('[Encoder] Generating WebM...');
            await ff.exec([
                '-framerate', fps.toString(),
                '-i', 'img_%04d.png',
                '-c:v', 'libvpx-vp9',
                '-crf', '32',
                '-b:v', '0',
                '-pix_fmt', 'yuv420p',
                '-y',
                'output.webm'
            ]);

            const data = await ff.readFile('output.webm');
            
            console.log('[Encoder] Cleaning up...');
            for (let i = 0; i < images.length; i++) {
                const filename = `img_${String(i).padStart(4, '0')}.png`;
                await ff.deleteFile(filename);
            }
            await ff.deleteFile('output.webm');

            return new Blob([data.buffer], { type: 'video/webm' });

        } catch (error) {
            console.error('[Encoder] WebM creation failed:', error);
            throw error;
        }
    }

    /**
     * Generate animation from image sequence
     */
    async generateAnimation(imageElements, format = 'gif', fps = 5, loop = true, progressCallback = null) {
        await this.waitForReady();

        if (progressCallback) {
            progressCallback(0, 'Preparing images...');
        }

        const images = await Promise.all(
            imageElements.map(img => this.imageToBlob(img))
        );

        if (progressCallback) {
            progressCallback(50, `Creating ${format.toUpperCase()}...`);
        }

        switch (format.toLowerCase()) {
            case 'gif':
                return await this.createGIF(images, fps, loop);
            case 'mp4':
                return await this.createMP4(images, fps, loop);
            case 'webm':
                return await this.createWebM(images, fps, loop);
            default:
                throw new Error(`Unknown format: ${format}`);
        }
    }
}

// Export to global scope
window.AnimationEncoder = AnimationEncoder;
