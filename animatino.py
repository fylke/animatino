import os
import cv2
import numpy as np

def align_images(reference_image_path, target_image_path, max_features=2000, keep_percent=0.15):
    # Load images in grayscale for feature matching
    ref_img = cv2.imread(reference_image_path)
    tgt_img = cv2.imread(target_image_path)
    
    if ref_img is None or tgt_img is None:
        print(f"Error loading images: {reference_image_path} or {target_image_path}")
        return None

    ref_gray = cv2.cvtColor(ref_img, cv2.COLOR_BGR2GRAY)
    tgt_gray = cv2.cvtColor(tgt_img, cv2.COLOR_BGR2GRAY)

    # Detect ORB features and compute descriptors
    orb = cv2.ORB_create(max_features)
    keypoints1, descriptors1 = orb.detectAndCompute(tgt_gray, None)
    keypoints2, descriptors2 = orb.detectAndCompute(ref_gray, None)

    # Match features using Hamming distance
    matcher = cv2.DescriptorMatcher_create(cv2.DESCRIPTOR_MATCHER_BRUTEFORCE_HAMMING)
    matches = list(matcher.match(descriptors1, descriptors2, None))

    # Sort matches by score (lower distance is better)
    matches.sort(key=lambda x: x.distance)

    # Keep only the top percentage of best matches
    num_good_matches = int(len(matches) * keep_percent)
    matches = matches[:num_good_matches]

    # Extract location of good matches
    points1 = np.zeros((len(matches), 2), dtype=np.float32)
    points2 = np.zeros((len(matches), 2), dtype=np.float32)

    for i, match in enumerate(matches):
        points1[i, :] = keypoints1[match.queryIdx].pt
        points2[i, :] = keypoints2[match.trainIdx].pt

    # Find Homography matrix
    h, mask = cv2.findHomography(points1, points2, cv2.RANSAC)

    # Use homography to warp the target image to match the reference
    height, width, channels = ref_img.shape
    aligned_img = cv2.warpPerspective(tgt_img, h, (width, height))

    return aligned_img

def batch_align(image_folder, reference_image_name):
    ref_path = os.path.join(image_folder, reference_image_name)
    
    # Supported extensions
    valid_extensions = ('.jpg', '.jpeg', '.png', '.bmp', '.tiff')
    
    # Get all valid images in the directory
    all_files = [f for f in os.listdir(image_folder) if f.lower().endswith(valid_extensions)]
    
    if reference_image_name not in all_files:
        print(f"Reference image '{reference_image_name}' not found in folder.")
        return

    print(f"Using '{reference_image_name}' as the anchor. Aligning {len(all_files) - 1} images...")

    for file_name in all_files:
        # Skip the reference image itself, and skip already aligned images
        if file_name == reference_image_name or '_aligned' in file_name:
            continue
            
        print(f"Aligning {file_name}...")
        target_path = os.path.join(image_folder, file_name)
        
        # Run alignment
        aligned = align_images(ref_path, target_path)
        
        if aligned is not None:
            # Create the new filename with _aligned suffix
            name, ext = os.path.splitext(file_name)
            output_name = f"{name}_aligned{ext}"
            output_path = os.path.join(image_folder, output_name)
            
            # Save the result
            cv2.imwrite(output_path, aligned)
            print(f"Saved: {output_name}")

if __name__ == "__main__":
    # --- CONFIGURATION ---
    # Update this to the folder containing your photos
    FOLDER_PATH = "./my_photos" 
    
    # Pick one image from that folder to act as the "anchor" everything else lines up to
    REFERENCE_IMAGE = "base_photo.jpg" 
    # ---------------------

    batch_align(FOLDER_PATH, REFERENCE_IMAGE)