/**
 * Animatino - Main application logic
 * Client-side image processing and animation generation
 */

class Animatino {
    constructor() {
        this.files = [];
        this.alignedImages = [];
        this.aligner = new ImageAligner();
        this.encoder = new AnimationEncoder();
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

            // Align images using OpenCV.js
            if (!this.aligner.ready) {
                this.setStatus('Waiting for OpenCV.js to load...', 'info');
                await this.waitForAligner();
            }

            if (!this.aligner.ready) {
                throw new Error('OpenCV.js failed to load. Check browser console for errors.');
            }

            this.alignedImages = await this.alignImages(sortedImages);

            // Show preview if enabled
            if (document.getElementById('showPreview').checked) {
                await this.showPreview();
            }

            // Generate animation
            this.setStatus('Initializing encoder...', 'info');
            if (!this.encoder.ready) {
                this.setStatus('Waiting for FFmpeg.js to load...', 'info');
                await this.encoder.waitForReady();
            }

            if (!this.encoder.ready) {
                throw new Error('FFmpeg.js failed to load. Check browser console for errors.');
            }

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

    async waitForAligner() {
        return new Promise((resolve) => {
            const checkReady = () => {
                if (this.aligner.ready) {
                    resolve();
                } else {
                    setTimeout(checkReady, 100);
                }
            };
            checkReady();
        });
    }

    async alignImages(sortedImages) {
        if (sortedImages.length === 0) {
            return [];
        }

        const referenceElement = sortedImages[0].element;
        const targetElements = sortedImages.slice(1).map(img => img.element);

        const alignedElements = await this.aligner.alignMultiple(
            referenceElement,
            targetElements,
            (current, total) => {
                this.setStatus(`Aligning images... ${current}/${total}`, 'info');
            }
        );

        // Combine reference with aligned targets, handling failures
        let result = [{ ...sortedImages[0], element: alignedElements[0] }];

        for (let i = 1; i < alignedElements.length; i++) {
            const alignedElement = alignedElements[i];

            if (alignedElement === null) {
                // Alignment failed - ask user what to do
                const userChoice = await this.askUserAboutFailure(sortedImages[i].file.name, i, sortedImages.length);

                if (userChoice === 'skip') {
                    continue; // Skip this image
                } else if (userChoice === 'use-unaligned') {
                    result.push(sortedImages[i]); // Use original unaligned
                }
            } else {
                result.push({
                    ...sortedImages[i],
                    element: alignedElement,
                    aligned: true
                });
            }
        }

        // Crop to content if enabled
        if (document.getElementById('cropToContent').checked) {
            this.setStatus('Cropping to content...', 'info');
            result = await this.cropToLargestBounds(result);
        }

        return result;
    }

    async cropToLargestBounds(images) {
        // Find the intersection of content bounds from all aligned images
        let commonBounds = null;

        for (let i = 0; i < images.length; i++) {
            const img = images[i];
            let bounds = img.element.contentBounds;
            
            // For the reference image (first one), assume full bounds since it's not warped
            if (!bounds && i === 0) {
                bounds = {
                    x: 0,
                    y: 0,
                    width: img.element.width,
                    height: img.element.height
                };
                console.log(`[Crop] Reference image bounds: ${bounds.width}x${bounds.height}`);
            }
            
            if (!bounds) {
                console.warn('No bounds available for image, skipping crop');
                continue;
            }

            if (commonBounds === null) {
                commonBounds = bounds;
            } else {
                // Find intersection of bounds
                const x1 = Math.max(commonBounds.x, bounds.x);
                const y1 = Math.max(commonBounds.y, bounds.y);
                const x2 = Math.min(
                    commonBounds.x + commonBounds.width,
                    bounds.x + bounds.width
                );
                const y2 = Math.min(
                    commonBounds.y + commonBounds.height,
                    bounds.y + bounds.height
                );

                if (x2 > x1 && y2 > y1) {
                    commonBounds = {
                        x: x1,
                        y: y1,
                        width: x2 - x1,
                        height: y2 - y1
                    };
                }
            }
        }

        if (commonBounds === null || commonBounds.width <= 0 || commonBounds.height <= 0) {
            console.warn('No common bounds found, skipping crop');
            return images;
        }

        console.log(`[Crop] Common bounds: ${commonBounds.width}x${commonBounds.height} at (${commonBounds.x}, ${commonBounds.y})`);

        // Crop all images to the common bounds
        const croppedImages = [];
        for (const img of images) {
            const croppedElement = await this.aligner.cropImage(img.element, commonBounds);
            croppedImages.push({
                ...img,
                element: croppedElement
            });
        }
        return croppedImages;
    }

    async askUserAboutFailure(filename, index, total) {
        return new Promise((resolve) => {
            const message = `Alignment failed for "${filename}" (${index}/${total})\n\nWhat would you like to do?\n\n- Skip: Remove from animation\n- Use Unaligned: Keep original image`;
            
            // Show custom dialog
            const dialogHtml = `
                <div class="alignment-dialog" style="display: none;">
                    <div class="dialog-content">
                        <h3>Alignment Failed</h3>
                        <p>Could not align: <strong>${filename}</strong></p>
                        <p>What would you like to do?</p>
                        <div class="dialog-buttons">
                            <button class="btn btn-secondary" onclick="window.alignmentDialogChoice = 'skip'; document.querySelector('.alignment-dialog').style.display = 'none';">Skip Image</button>
                            <button class="btn btn-primary" onclick="window.alignmentDialogChoice = 'use-unaligned'; document.querySelector('.alignment-dialog').style.display = 'none';">Use Unaligned</button>
                        </div>
                    </div>
                </div>
            `;

            // Insert dialog if not already present
            if (!document.querySelector('.alignment-dialog')) {
                const container = document.body;
                const temp = document.createElement('div');
                temp.innerHTML = dialogHtml;
                container.appendChild(temp.firstElementChild);
            }

            // Show and wait for choice
            const dialog = document.querySelector('.alignment-dialog');
            dialog.style.display = 'block';

            const checkChoice = () => {
                if (window.alignmentDialogChoice) {
                    const choice = window.alignmentDialogChoice;
                    window.alignmentDialogChoice = null;
                    dialog.style.display = 'none';
                    resolve(choice);
                } else {
                    setTimeout(checkChoice, 100);
                }
            };

            checkChoice();
        });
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
            this.setStatus(`Generating ${format.toUpperCase()}...`, 'info');
            
            // Extract image elements from aligned images
            const imageElements = this.alignedImages.map(img => img.element);

            // Generate animation
            const blob = await this.encoder.generateAnimation(
                imageElements,
                format,
                fps,
                loop,
                (progress, message) => {
                    this.setStatus(message, 'info');
                }
            );

            // Create download link
            await this.downloadAnimation(blob, format);
            this.setStatus(`${format.toUpperCase()} animation created! Download started.`, 'success');

        } catch (error) {
            console.error('Animation creation failed:', error);
            throw new Error(`Failed to create ${format.toUpperCase()}: ${error.message}`);
        }
    }

    async downloadAnimation(blob, format) {
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        const timestamp = new Date().toISOString().slice(0, 19).replace(/:/g, '-');
        
        link.href = url;
        link.download = `animation_${timestamp}.${this.getFileExtension(format)}`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
    }

    getFileExtension(format) {
        const extensions = {
            'mp4': 'mp4',
            'gif': 'gif',
            'webm': 'webm'
        };
        return extensions[format.toLowerCase()] || format;
    }
}

// Initialize app when DOM is ready
let app;
document.addEventListener('DOMContentLoaded', () => {
    app = new Animatino();
    console.log('Animatino initialized');
});
