/**
 * Animatino - Main application logic
 * Client-side image processing and animation generation
 */

class Animatino {
    constructor() {
        this.files = [];
        this.alignedImages = [];
        this.setupEventListeners();
    }

    setupEventListeners() {
        // File upload handling
        const uploadArea = document.getElementById('uploadArea');
        const fileInput = document.getElementById('fileInput');

        uploadArea.addEventListener('click', () => fileInput.click());

        uploadArea.addEventListener('dragover', (e) => {
            e.preventDefault();
            uploadArea.classList.add('dragover');
        });

        uploadArea.addEventListener('dragleave', () => {
            uploadArea.classList.remove('dragover');
        });

        uploadArea.addEventListener('drop', (e) => {
            e.preventDefault();
            uploadArea.classList.remove('dragover');
            this.handleFileSelect(e.dataTransfer.files);
        });

        fileInput.addEventListener('change', (e) => {
            this.handleFileSelect(e.target.files);
        });

        // Generate button
        document.getElementById('generateBtn').addEventListener('click', () => {
            this.generateAnimation();
        });
    }

    handleFileSelect(fileList) {
        const validFiles = Array.from(fileList).filter(file => {
            const ext = file.name.split('.').pop().toLowerCase();
            return ['jpg', 'jpeg', 'png', 'bmp', 'tiff'].includes(ext);
        });

        if (validFiles.length === 0) {
            this.setStatus('No valid image files selected', 'error');
            return;
        }

        this.files = validFiles;
        this.renderFileList();
        this.setStatus(`${validFiles.length} images selected`, 'success');
    }

    renderFileList() {
        const fileList = document.getElementById('fileList');
        fileList.innerHTML = '';

        this.files.forEach((file, index) => {
            const item = document.createElement('div');
            item.className = 'file-item';
            item.innerHTML = `
                <span>${file.name} <span class="size">(${this.formatFileSize(file.size)})</span></span>
                <span class="remove" onclick="app.removeFile(${index})">✕</span>
            `;
            fileList.appendChild(item);
        });
    }

    removeFile(index) {
        this.files.splice(index, 1);
        this.renderFileList();
        if (this.files.length === 0) {
            this.setStatus('');
        }
    }

    formatFileSize(bytes) {
        if (bytes === 0) return '0 Bytes';
        const k = 1024;
        const sizes = ['Bytes', 'KB', 'MB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return Math.round(bytes / Math.pow(k, i) * 100) / 100 + ' ' + sizes[i];
    }

    setStatus(message, type = 'info') {
        const status = document.getElementById('status');
        status.textContent = message;
        status.className = `status ${type}`;
    }

    async generateAnimation() {
        if (this.files.length === 0) {
            this.setStatus('Please select images first', 'error');
            return;
        }

        // Disable generate button during processing
        const generateBtn = document.getElementById('generateBtn');
        generateBtn.disabled = true;

        try {
            this.setStatus('Loading images...', 'info');

            // Load images into memory
            const images = await Promise.all(
                this.files.map(file => this.readImageFile(file))
            );

            // Sort by date taken if available, otherwise by name
            const sortedImages = await this.sortImagesByDateTaken(images);

            this.setStatus('Processing alignment...', 'info');

            // Align images (placeholder - actual alignment will use OpenCV.js)
            this.alignedImages = sortedImages;

            // Show preview if enabled
            if (document.getElementById('showPreview').checked) {
                await this.showPreview();
            }

            // Generate animation
            this.setStatus('Generating animation...', 'info');
            await this.createAnimation();

        } catch (error) {
            console.error('Animation generation failed:', error);
            this.setStatus(`Error: ${error.message}`, 'error');
        } finally {
            generateBtn.disabled = false;
        }
    }

    async readImageFile(file) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = (e) => {
                const img = new Image();
                img.onload = () => resolve({ file, element: img, data: e.target.result });
                img.onerror = reject;
                img.src = e.target.result;
            };
            reader.onerror = reject;
            reader.readAsDataURL(file);
        });
    }

    async sortImagesByDateTaken(images) {
        // TODO: Extract EXIF date taken, fallback to filename sort
        // For now, sort by filename
        return images.sort((a, b) => a.file.name.localeCompare(b.file.name));
    }

    async showPreview() {
        const previewSection = document.getElementById('previewSection');
        const previewContainer = document.getElementById('previewContainer');

        previewSection.style.display = 'block';
        previewContainer.innerHTML = '<p>Preview: Showing first frame</p>';

        if (this.alignedImages.length > 0) {
            const img = this.alignedImages[0].element.cloneNode();
            previewContainer.appendChild(img);
        }

        this.setStatus('Preview ready. Click "Generate Animation" to create the final file.', 'info');
    }

    async createAnimation() {
        const format = document.getElementById('outputFormat').value;
        const fps = parseInt(document.getElementById('fps').value) || 5;
        const loop = document.getElementById('loopCount').value === 'loop';
        const saveAligned = document.getElementById('saveAligned').checked;

        try {
            if (format === 'gif') {
                await this.createGIF(fps, loop);
            } else if (format === 'mp4' || format === 'webm') {
                await this.createVideo(format, fps, loop);
            }
        } catch (error) {
            throw new Error(`Failed to create ${format.toUpperCase()}: ${error.message}`);
        }
    }

    async createGIF(fps, loop) {
        // TODO: Implement using gif.js or similar library
        this.setStatus('GIF generation not yet implemented', 'error');
        throw new Error('GIF generation will be implemented with gif.js');
    }

    async createVideo(format, fps, loop) {
        // TODO: Implement using ffmpeg.js
        this.setStatus('Video generation not yet implemented', 'error');
        throw new Error('Video generation will be implemented with ffmpeg.js');
    }
}

// Initialize app when DOM is ready
let app;
document.addEventListener('DOMContentLoaded', () => {
    app = new Animatino();
    console.log('Animatino initialized');
});
