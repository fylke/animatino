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

            // Warp image to align
            const aligned = this.warpImage(
                tgtMat,
                homography,
                refMat.cols,
                refMat.rows
            );

            // Convert back to image
            const alignedImage = this.matToImage(aligned);
            
            // Wait for image to load before scanning for black fill
            await new Promise((resolve) => {
                if (alignedImage.complete) {
                    resolve();
                } else {
                    alignedImage.onload = resolve;
                }
            });
            
            // Compute content bounds from homography to get initial estimate
            const initialBounds = this.computeContentBoundsFromHomography(
                homography,
                tgtMat.cols,
                tgtMat.rows,
                refMat.cols,
                refMat.rows
            );
            
            // Now scan the actual aligned image to find where black fill ends
            const rotation = this.extractRotationFromHomography(homography);
            const rotationRad = Math.abs(rotation) * (Math.PI / 180);
            const maxDim = Math.max(tgtMat.cols, tgtMat.rows);
            const minMargin = Math.ceil(maxDim * Math.tan(rotationRad) * 0.1);
            const maxMargin = Math.ceil(maxDim * Math.tan(rotationRad) * 1.5);
            
            const contentBounds = this.findContentStartInWarpedImage(
                alignedImage,
                minMargin,
                maxMargin
            );
            
            console.log(`[Crop] Detected corner bounds: ${contentBounds.width}x${contentBounds.height} at (${contentBounds.x}, ${contentBounds.y})`);
            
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
     * Extract rotation angle from homography matrix
     * Returns rotation in degrees
     */
    extractRotationFromHomography(homography) {
        // Get the homography matrix data
        const h = homography.data64F || homography.data32F;
        
        // For a homography matrix:
        // | h00  h01  h02 |
        // | h10  h11  h12 |
        // | h20  h21  h22 |
        
        // Extract the rotation part (approximate for small rotations)
        const h00 = h[0];
        const h01 = h[1];
        const h10 = h[3];
        const h11 = h[4];
        
        // Approximate rotation angle from the affine part
        const angle = Math.atan2(h01, h00) * (180 / Math.PI);
        
        return angle;
    }

    /**
     * Find where actual content starts by scanning corner regions for black triangles
     */
    findContentStartInWarpedImage(imageElement, minMargin, maxMargin) {
        try {
            const canvas = document.createElement('canvas');
            canvas.width = imageElement.width;
            canvas.height = imageElement.height;
            const ctx = canvas.getContext('2d');
            ctx.drawImage(imageElement, 0, 0);
            
            const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
            const data = imageData.data;
            const width = canvas.width;
            const height = canvas.height;
            
            // Helper to check if pixel is "black fill" (nearly pure black)
            const isBlackFill = (index) => {
                const r = data[index];
                const g = data[index + 1];
                const b = data[index + 2];
                const a = data[index + 3];
                // Black fill: pure black (R=G=B<30) and fully opaque
                return a > 250 && r < 30 && g < 30 && b < 30;
            };
            
            // Scan corners diagonally inward to find where black triangles end
            // Top-left corner
            let contentMinX = 0, contentMinY = 0;
            for (let dist = minMargin; dist < maxMargin; dist++) {
                let foundContent = false;
                // Scan along diagonal from top-left
                for (let i = 0; i <= dist; i++) {
                    const x = i;
                    const y = dist - i;
                    if (x < width && y < height) {
                        if (!isBlackFill((y * width + x) * 4)) {
                            foundContent = true;
                            contentMinX = Math.max(contentMinX, Math.max(x, y));
                            contentMinY = Math.max(contentMinY, contentMinX);
                            break;
                        }
                    }
                }
                if (foundContent) break;
            }
            
            // Top-right corner
            let contentMaxX = width;
            for (let dist = minMargin; dist < maxMargin; dist++) {
                let foundContent = false;
                for (let i = 0; i <= dist; i++) {
                    const x = width - 1 - i;
                    const y = dist - i;
                    if (x >= 0 && y < height) {
                        if (!isBlackFill((y * width + x) * 4)) {
                            foundContent = true;
                            contentMaxX = Math.min(contentMaxX, x);
                            break;
                        }
                    }
                }
                if (foundContent) break;
            }
            
            // Bottom-left corner
            for (let dist = minMargin; dist < maxMargin; dist++) {
                let foundContent = false;
                for (let i = 0; i <= dist; i++) {
                    const x = i;
                    const y = height - 1 - (dist - i);
                    if (x < width && y >= 0) {
                        if (!isBlackFill((y * width + x) * 4)) {
                            foundContent = true;
                            contentMinX = Math.max(contentMinX, x);
                            break;
                        }
                    }
                }
                if (foundContent) break;
            }
            
            // Bottom-right corner
            let contentMaxY = height;
            for (let dist = minMargin; dist < maxMargin; dist++) {
                let foundContent = false;
                for (let i = 0; i <= dist; i++) {
                    const x = width - 1 - i;
                    const y = height - 1 - (dist - i);
                    if (x >= 0 && y >= 0) {
                        if (!isBlackFill((y * width + x) * 4)) {
                            foundContent = true;
                            contentMaxX = Math.min(contentMaxX, x);
                            contentMaxY = Math.min(contentMaxY, y);
                            break;
                        }
                    }
                }
                if (foundContent) break;
            }
            
            return {
                x: contentMinX,
                y: contentMinY,
                width: contentMaxX - contentMinX,
                height: contentMaxY - contentMinY
            };
        } catch (error) {
            console.error('[Crop] Error scanning warped image:', error);
            // Return full bounds if scanning fails
            return {
                x: 0,
                y: 0,
                width: imageElement.width,
                height: imageElement.height
            };
        }
    }

    /**
     * Compute content bounds based on homography transformation
     * Uses corner transformation and black fill detection to find valid content area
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
        
        // Find the actual bounds of transformed content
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
        
        // Extract rotation angle to understand the warp severity
        const rotation = this.extractRotationFromHomography(homography);
        console.log(`[Crop] Homography rotation: ${rotation.toFixed(2)}°`);
        
        // Use rotation to estimate the search range for black fill
        const rotationRad = Math.abs(rotation) * (Math.PI / 180);
        const maxDim = Math.max(targetWidth, targetHeight);
        const minMargin = Math.ceil(maxDim * Math.tan(rotationRad) * 0.3);  // Start search here
        const maxMargin = Math.ceil(maxDim * Math.tan(rotationRad) * 1.2);  // Search up to here
        
        console.log(`[Crop] Calculated search range: ${minMargin}px to ${maxMargin}px`);
        
        // Clamp to valid image bounds first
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
