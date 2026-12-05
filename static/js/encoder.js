/**
 * Animation encoder using ffmpeg.js
 * Generates MP4, GIF, and WebM from image sequences
 */

class AnimationEncoder {
    constructor() {
        this.ready = false;
        this.ffmpeg = null;
        this.checkFFmpegReady();
    }

    async checkFFmpegReady() {
        // Check if FFmpeg global is available (exported as FFmpegWASM)
        if (typeof FFmpegWASM === 'undefined') {
            console.warn('FFmpeg not yet loaded, will retry...');
            setTimeout(() => this.checkFFmpegReady(), 500);
            return;
        }

        const { FFmpeg: FFmpegClass, fetchFile } = FFmpegWASM;
        
        if (!FFmpegClass || !fetchFile) {
            console.warn('FFmpeg.FFmpeg or fetchFile not available, will retry...');
            setTimeout(() => this.checkFFmpegReady(), 500);
            return;
        }

        this.FFmpeg = FFmpegClass;
        this.fetchFile = fetchFile;
        
        const ffmpeg = new this.FFmpeg();
        
        ffmpeg.on('log', ({ type, message }) => {
            if (type === 'error') {
                console.error('[FFmpeg]', message);
            }
        });

        try {
            await ffmpeg.load();
            this.ffmpeg = ffmpeg;
            this.ready = true;
            console.log('FFmpeg is ready');
        } catch (error) {
            console.error('Failed to load FFmpeg:', error);
            setTimeout(() => this.checkFFmpegReady(), 1000);
        }
    }

    /**
     * Wait for FFmpeg to be ready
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
     * Convert image element to canvas then to blob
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
     * Create MP4 animation
     */
    async createMP4(images, fps = 30, loop = true) {
        await this.waitForReady();

        if (images.length === 0) {
            throw new Error('No images provided');
        }

        try {
            const ffmpeg = this.ffmpeg;
            ffmpeg.FS('mkdir', '-p', '/tmp');

            // Write images to virtual filesystem
            for (let i = 0; i < images.length; i++) {
                const blob = await this.imageToBlob(images[i]);
                const arrayBuffer = await blob.arrayBuffer();
                const uint8Array = new Uint8Array(arrayBuffer);
                ffmpeg.FS('writeFile', `/tmp/frame_${String(i).padStart(4, '0')}.png`, uint8Array);
            }

            // Create MP4 with H.264 codec
            const args = [
                '-framerate', fps.toString(),
                '-pattern_type', 'glob',
                '-i', '/tmp/frame_*.png',
                '-c:v', 'libx264',
                '-pix_fmt', 'yuv420p',
                '-preset', 'medium',
                '-crf', '23',
                loop ? '-loop' : '-noloop',
                '/tmp/output.mp4'
            ];

            await ffmpeg.run(...args);

            // Read output file
            const data = ffmpeg.FS('readFile', '/tmp/output.mp4');
            
            // Cleanup
            this.cleanup();

            return new Blob([data.buffer], { type: 'video/mp4' });

        } catch (error) {
            console.error('MP4 encoding error:', error);
            throw new Error(`Failed to create MP4: ${error.message}`);
        }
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
            const ffmpeg = this.ffmpeg;
            ffmpeg.FS('mkdir', '-p', '/tmp');

            // Write images to virtual filesystem
            for (let i = 0; i < images.length; i++) {
                const blob = await this.imageToBlob(images[i]);
                const arrayBuffer = await blob.arrayBuffer();
                const uint8Array = new Uint8Array(arrayBuffer);
                ffmpeg.FS('writeFile', `/tmp/frame_${String(i).padStart(4, '0')}.png`, uint8Array);
            }

            // Create GIF with optimized palette
            const args = [
                '-framerate', fps.toString(),
                '-pattern_type', 'glob',
                '-i', '/tmp/frame_*.png',
                '-vf', 'split[s0][s1];[s0]palettegen[p];[s1][p]paletteuse',
                loop ? '-loop' : '-noloop',
                '-compression_level', '9',
                '/tmp/output.gif'
            ];

            await ffmpeg.run(...args);

            // Read output file
            const data = ffmpeg.FS('readFile', '/tmp/output.gif');
            
            // Cleanup
            this.cleanup();

            return new Blob([data.buffer], { type: 'image/gif' });

        } catch (error) {
            console.error('GIF encoding error:', error);
            throw new Error(`Failed to create GIF: ${error.message}`);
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
            const ffmpeg = this.ffmpeg;
            ffmpeg.FS('mkdir', '-p', '/tmp');

            // Write images to virtual filesystem
            for (let i = 0; i < images.length; i++) {
                const blob = await this.imageToBlob(images[i]);
                const arrayBuffer = await blob.arrayBuffer();
                const uint8Array = new Uint8Array(arrayBuffer);
                ffmpeg.FS('writeFile', `/tmp/frame_${String(i).padStart(4, '0')}.png`, uint8Array);
            }

            // Create WebM with VP9 codec
            const args = [
                '-framerate', fps.toString(),
                '-pattern_type', 'glob',
                '-i', '/tmp/frame_*.png',
                '-c:v', 'libvpx-vp9',
                '-pix_fmt', 'yuv420p',
                '-crf', '32',
                '-b:v', '0',
                loop ? '-loop' : '-noloop',
                '/tmp/output.webm'
            ];

            await ffmpeg.run(...args);

            // Read output file
            const data = ffmpeg.FS('readFile', '/tmp/output.webm');
            
            // Cleanup
            this.cleanup();

            return new Blob([data.buffer], { type: 'video/webm' });

        } catch (error) {
            console.error('WebM encoding error:', error);
            throw new Error(`Failed to create WebM: ${error.message}`);
        }
    }

    /**
     * Cleanup temporary files
     */
    cleanup() {
        try {
            const ffmpeg = this.ffmpeg;
            const files = ffmpeg.FS('readdir', '/tmp');
            
            for (const file of files) {
                if (file.startsWith('frame_') || file === 'output.mp4' || 
                    file === 'output.gif' || file === 'output.webm') {
                    ffmpeg.FS('unlink', `/tmp/${file}`);
                }
            }
        } catch (error) {
            console.warn('Cleanup error:', error);
        }
    }

    /**
     * Generate animation in specified format
     */
    async generateAnimation(images, format, fps = 5, loop = true, progressCallback = null) {
        try {
            if (progressCallback) {
                progressCallback(0, 'Initializing encoder...');
            }

            let blob;

            switch (format.toLowerCase()) {
                case 'mp4':
                    blob = await this.createMP4(images, fps, loop);
                    break;
                case 'gif':
                    blob = await this.createGIF(images, fps, loop);
                    break;
                case 'webm':
                    blob = await this.createWebM(images, fps, loop);
                    break;
                default:
                    throw new Error(`Unsupported format: ${format}`);
            }

            if (progressCallback) {
                progressCallback(100, 'Animation ready!');
            }

            return blob;

        } catch (error) {
            console.error('Animation generation error:', error);
            throw error;
        }
    }
}

// Export for use in app.js
window.AnimationEncoder = AnimationEncoder;
