/**
 * Image alignment using OpenCV.js
 * Performs feature-based registration using ORB descriptors and homography
 */

class ImageAligner {
    constructor() {
        this.ready = false;
        this.checkOpenCVReady();
    }

    checkOpenCVReady() {
        if (typeof cv !== 'undefined') {
            this.ready = true;
            console.log('OpenCV.js is ready');
        } else {
            console.warn('OpenCV.js not yet loaded, will retry...');
            setTimeout(() => this.checkOpenCVReady(), 500);
        }
    }

    /**
     * Convert canvas/image element to OpenCV Mat
     */
    imageToMat(imageElement) {
        const canvas = document.createElement('canvas');
        canvas.width = imageElement.width;
        canvas.height = imageElement.height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(imageElement, 0, 0);
        
        const mat = cv.imread(canvas);
        return mat;
    }

    /**
     * Convert OpenCV Mat to image element
     */
    matToImage(mat) {
        const canvas = document.createElement('canvas');
        cv.imshow(canvas, mat);
        const image = new Image();
        image.src = canvas.toDataURL();
        return image;
    }

    /**
     * Convert image to grayscale for feature detection
     */
    toGrayscale(mat) {
        const gray = new cv.Mat();
        cv.cvtColor(mat, gray, cv.COLOR_BGR2GRAY);
        return gray;
    }

    /**
     * Detect ORB features and compute descriptors
     */
    detectFeatures(grayMat) {
        const orb = new cv.ORB(2000, 1.2, 8);
        const keypoints = new cv.KeyPointVector();
        const descriptors = new cv.Mat();

        orb.detectAndCompute(grayMat, new cv.Mat(), keypoints, descriptors);

        console.log(`[Alignment] Detected ${keypoints.size()} features`);
        return { keypoints, descriptors };
    }

    /**
     * Match features between two images using Hamming distance
     */
    matchFeatures(descriptors1, descriptors2) {
        const matcher = new cv.BFMatcher(cv.NORM_HAMMING, false);
        const matches = new cv.DMatchVector();
        matcher.match(descriptors1, descriptors2, matches);

        // Sort matches by distance
        const sortedMatches = [];
        for (let i = 0; i < matches.size(); i++) {
            sortedMatches.push(matches.get(i));
        }
        sortedMatches.sort((a, b) => a.distance - b.distance);

        // Keep top 15% of matches
        const keepCount = Math.max(10, Math.floor(sortedMatches.length * 0.15));
        const keptMatches = sortedMatches.slice(0, keepCount);
        console.log(`[Alignment] Found ${sortedMatches.length} total matches, keeping top ${keepCount}`);
        return keptMatches;
    }

    /**
     * Extract point coordinates from keypoints and matches
     */
    extractMatchPoints(keypoints1, keypoints2, matches) {
        const points1 = [];
        const points2 = [];

        for (const match of matches) {
            const kp1 = keypoints1.get(match.queryIdx);
            const kp2 = keypoints2.get(match.trainIdx);
            points1.push([kp1.pt.x, kp1.pt.y]);
            points2.push([kp2.pt.x, kp2.pt.y]);
        }

        return { points1, points2 };
    }

    /**
     * Find homography matrix using RANSAC
     */
    findHomography(points1, points2) {
        if (points1.length < 4) {
            console.warn('Not enough matches to compute homography');
            return null;
        }

        // Points are [x, y] pairs, so matrix should have 2 columns
        const srcPoints = cv.matFromArray(points1.length, 2, cv.CV_32F, points1.flat());
        const dstPoints = cv.matFromArray(points2.length, 2, cv.CV_32F, points2.flat());

        const h = cv.findHomography(srcPoints, dstPoints, cv.RANSAC, 5.0);

        srcPoints.delete();
        dstPoints.delete();

        return h;
    }

    /**
     * Warp image using homography matrix
     */
    warpImage(mat, homography, referenceWidth, referenceHeight) {
        if (!homography) {
            return mat.clone();
        }

        const warped = new cv.Mat();
        cv.warpPerspective(
            mat,
            warped,
            homography,
            new cv.Size(referenceWidth, referenceHeight)
        );

        return warped;
    }

    /**
     * Align a target image to a reference image
     * Returns the aligned image element
     */
    async alignImage(referenceElement, targetElement) {
        if (!this.ready) {
            throw new Error('OpenCV.js not ready');
        }

        try {
            console.log('[Alignment] Starting alignment...');
            
            // Convert images to OpenCV matrices
            const refMat = this.imageToMat(referenceElement);
            const tgtMat = this.imageToMat(targetElement);

            console.log(`[Alignment] Reference: ${refMat.rows}x${refMat.cols}, Target: ${tgtMat.rows}x${tgtMat.cols}`);

            // Convert to grayscale for feature detection
            const refGray = this.toGrayscale(refMat);
            const tgtGray = this.toGrayscale(tgtMat);

            // Detect features
            const refFeatures = this.detectFeatures(refGray);
            const tgtFeatures = this.detectFeatures(tgtGray);

            // Match features
            const matches = this.matchFeatures(
                tgtFeatures.descriptors,
                refFeatures.descriptors
            );

            if (matches.length < 4) {
                console.warn(`[Alignment] FAILED: Only ${matches.length} matches found (need at least 4)`);
                return null;
            }

            console.log(`[Alignment] Found ${matches.length} matches, computing homography...`);

            // Extract point coordinates
            const { points1, points2 } = this.extractMatchPoints(
                tgtFeatures.keypoints,
                refFeatures.keypoints,
                matches
            );

            // Find homography
            const homography = this.findHomography(points1, points2);

            if (!homography) {
                console.warn('[Alignment] FAILED: Could not compute homography');
                return null;
            }

            console.log('[Alignment] Homography computed, warping image...');

            // Compute content bounds from the homography transformation
            const contentBounds = this.computeContentBoundsFromHomography(
                homography,
                tgtMat.cols,
                tgtMat.rows,
                refMat.cols,
                refMat.rows
            );

            // Warp image to align
            const aligned = this.warpImage(
                tgtMat,
                homography,
                refMat.cols,
                refMat.rows
            );

            // Convert back to image
            const alignedImage = this.matToImage(aligned);
            
            // Store the content bounds on the image for later use
            alignedImage.contentBounds = contentBounds;

            // Cleanup
            refMat.delete();
            tgtMat.delete();
            refGray.delete();
            tgtGray.delete();
            refFeatures.descriptors.delete();
            tgtFeatures.descriptors.delete();
            homography.delete();
            aligned.delete();

            return alignedImage;

        } catch (error) {
            console.error('Alignment error:', error);
            throw error;
        }
    }

    /**
     * Compute content bounds based on homography transformation
     * Maps the corners of the target image through the warping to find valid content area
     */
    computeContentBoundsFromHomography(homography, targetWidth, targetHeight, refWidth, refHeight) {
        // Get the 4 corners of the target image
        const corners = [
            [0, 0],
            [targetWidth, 0],
            [targetWidth, targetHeight],
            [0, targetHeight]
        ];

        // Create matrices for homography transformation
        const srcCorners = cv.matFromArray(4, 1, cv.CV_32FC2, corners.flat());
        const dstCorners = new cv.Mat();
        
        // Transform corners using homography
        cv.perspectiveTransform(srcCorners, dstCorners, homography);
        
        const transformedCorners = dstCorners.data32F;
        
        // Find bounding box of transformed corners
        let minX = refWidth, minY = refHeight;
        let maxX = 0, maxY = 0;
        
        for (let i = 0; i < transformedCorners.length; i += 2) {
            const x = transformedCorners[i];
            const y = transformedCorners[i + 1];
            minX = Math.min(minX, x);
            minY = Math.min(minY, y);
            maxX = Math.max(maxX, x);
            maxY = Math.max(maxY, y);
        }
        
        srcCorners.delete();
        dstCorners.delete();
        
        // Clamp to valid image bounds
        minX = Math.max(0, Math.floor(minX));
        minY = Math.max(0, Math.floor(minY));
        maxX = Math.min(refWidth, Math.ceil(maxX));
        maxY = Math.min(refHeight, Math.ceil(maxY));
        
        const bounds = {
            x: minX,
            y: minY,
            width: maxX - minX,
            height: maxY - minY
        };
        
        console.log(`[Crop] Homography bounds: ${bounds.width}x${bounds.height} at (${bounds.x}, ${bounds.y})`);
        
        return bounds;
    }
        const canvas = document.createElement('canvas');
        canvas.width = imageElement.width;
        canvas.height = imageElement.height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(imageElement, 0, 0);
        
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const data = imageData.data;
        
        const width = canvas.width;
        const height = canvas.height;
        
        // Helper function to check if pixel is "content" 
        // Look for pixels that are NOT black/near-black
        const isContent = (index) => {
            const r = data[index];
            const g = data[index + 1];
            const b = data[index + 2];
            const a = data[index + 3];
            
            // Skip transparent pixels
            if (a < 200) return false;
            
            // Check if pixel is significantly different from black
            // A pure black border will have R=G=B=0 (or very close)
            // Real content will have variation
            const brightness = (r + g + b) / 3;
            const variation = Math.abs(r - g) + Math.abs(g - b) + Math.abs(r - b);
            
            // Pixel is content if it's bright enough OR has color variation
            return brightness > 30 || variation > 20;
        };
        
        // Scan from edges inward to find content bounds
        let minY = 0, maxY = height - 1;
        let minX = 0, maxX = width - 1;
        
        // Top edge: scan downward
        for (let y = 0; y < height; y++) {
            let rowHasContent = false;
            for (let x = 0; x < width; x++) {
                if (isContent((y * width + x) * 4)) {
                    rowHasContent = true;
                    break;
                }
            }
            if (rowHasContent) {
                minY = y;
                break;
            }
        }
        
        // Bottom edge: scan upward
        for (let y = height - 1; y >= 0; y--) {
            let rowHasContent = false;
            for (let x = 0; x < width; x++) {
                if (isContent((y * width + x) * 4)) {
                    rowHasContent = true;
                    break;
                }
            }
            if (rowHasContent) {
                maxY = y;
                break;
            }
        }
        
        // Left edge: scan rightward
        for (let x = 0; x < width; x++) {
            let colHasContent = false;
            for (let y = 0; y < height; y++) {
                if (isContent((y * width + x) * 4)) {
                    colHasContent = true;
                    break;
                }
            }
            if (colHasContent) {
                minX = x;
                break;
            }
        }
        
        // Right edge: scan leftward
        for (let x = width - 1; x >= 0; x--) {
            let colHasContent = false;
            for (let y = 0; y < height; y++) {
                if (isContent((y * width + x) * 4)) {
                    colHasContent = true;
                    break;
                }
            }
            if (colHasContent) {
                maxX = x;
                break;
            }
        }
        
        if (minX >= maxX || minY >= maxY) {
            console.log('[Crop] No content bounds found, keeping original');
            return null;
        }
        
        // Add small margin and ensure bounds are valid
        const margin = 5;
        minX = Math.max(0, minX - margin);
        minY = Math.max(0, minY - margin);
        maxX = Math.min(width - 1, maxX + margin);
        maxY = Math.min(height - 1, maxY + margin);
        
        const bounds = {
            x: minX,
            y: minY,
            width: maxX - minX,
            height: maxY - minY
        };
        
        console.log(`[Crop] Image bounds: ${bounds.width}x${bounds.height} at (${bounds.x}, ${bounds.y}), canvas was ${width}x${height}`);
        
        return bounds;
    }

    /**
     * Crop image to specified bounds
     */
    cropImage(imageElement, bounds) {
        return new Promise((resolve) => {
            const canvas = document.createElement('canvas');
            canvas.width = bounds.width;
            canvas.height = bounds.height;
            const ctx = canvas.getContext('2d');
            
            ctx.drawImage(
                imageElement,
                bounds.x, bounds.y, bounds.width, bounds.height,
                0, 0, bounds.width, bounds.height
            );
            
            const croppedImage = new Image();
            croppedImage.onload = () => resolve(croppedImage);
            croppedImage.src = canvas.toDataURL();
        });
    }

    /**
     * Batch align multiple images to a reference
     * Returns array of aligned images
     */
    async alignMultiple(referenceElement, targetElements, progressCallback = null) {
        const aligned = [referenceElement];

        for (let i = 0; i < targetElements.length; i++) {
            try {
                const alignedImage = await this.alignImage(referenceElement, targetElements[i]);
                aligned.push(alignedImage);

                if (progressCallback) {
                    progressCallback(i + 1, targetElements.length);
                }
            } catch (error) {
                console.error(`Failed to align image ${i}:`, error);
                // User will be asked what to do about this failure in app.js
                aligned.push(null);
            }
        }

        return aligned;
    }
}

// Export for use in app.js
window.ImageAligner = ImageAligner;
