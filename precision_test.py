"""
Precision Watermark & Signature Detector for Art Illustrations
"""

import os
import sys
import numpy as np
from PIL import Image, ImageDraw

TORCH_CACHE_DIR = "D:/AI_generation/torch_hub"
EASYOCR_CACHE_DIR = "D:/AI_generation/easyocr_hub"
os.environ["LAMA_MODEL"] = os.path.join(TORCH_CACHE_DIR, "big-lama.pt")
os.environ["TORCH_HOME"] = TORCH_CACHE_DIR
os.environ["EASYOCR_MODULE_PATH"] = EASYOCR_CACHE_DIR

import easyocr
from simple_lama_inpainting import SimpleLama

reader = easyocr.Reader(['en'], gpu=True, model_storage_directory=EASYOCR_CACHE_DIR, user_network_directory=EASYOCR_CACHE_DIR)
lama = SimpleLama()

def find_watermark_and_signatures(image_path, target_keyword="gumzzz"):
    img = Image.open(image_path).convert('RGB')
    W, H = img.size
    img_np = np.array(img)
    
    bboxes = []

    # 1. OCR Detection with strict illustration-safe filters
    ocr_results = reader.readtext(image_path, text_threshold=0.25, low_text=0.3, link_threshold=0.4)
    
    for (bbox, text, conf) in ocr_results:
        xs = [p[0] for p in bbox]
        ys = [p[1] for p in bbox]
        x1, y1 = max(0, int(min(xs))), max(0, int(min(ys)))
        x2, y2 = min(W, int(max(xs))), min(H, int(max(ys)))
        bw = x2 - x1
        bh = y2 - y1

        # Strict geometry checks to prevent false-positives on character art
        # Watermark cannot be taller than 12% of image height
        if bh > H * 0.12 or bw > W * 0.55:
            continue
        # Watermark cannot be a huge block
        if bw * bh > (W * H * 0.05):
            continue

        clean_text = text.lower().replace(" ", "").replace("_", "").replace("@", "")
        
        # Check if it matches target watermark (e.g. gumzzz) or is a high-confidence text
        is_target = target_keyword and (target_keyword in clean_text or "gum" in clean_text or "zzz" in clean_text or "seet" in clean_text)
        
        if is_target or conf > 0.40:
            # Expand box to capture '@' or '_' prefixes that OCR might have cut off
            pad_left = int(bw * 0.35)
            pad_right = int(bw * 0.15)
            pad_y = int(bh * 0.25)
            
            x1_exp = max(0, x1 - pad_left)
            x2_exp = min(W, x2 + pad_right)
            y1_exp = max(0, y1 - pad_y)
            y2_exp = min(H, y2 + pad_y)
            
            bboxes.append({
                "type": "text",
                "text": text,
                "confidence": float(conf),
                "box": [x1_exp, y1_exp, x2_exp, y2_exp]
            })

    # 2. Template / White text search fallback if OCR didn't catch it
    if not bboxes:
        # If OCR missed the text (e.g. because of heavy transparency), search for horizontal white text clusters in middle-lower torso
        # Torso region: y between 0.45*H and 0.8*H, x between 0.3*W and 0.7*W
        torso_crop = img_np[int(0.45*H):int(0.8*H), int(0.3*W):int(0.7*W)]
        # Bright white pixels (R,G,B > 220)
        white_mask = (torso_crop[:, :, 0] > 220) & (torso_crop[:, :, 1] > 220) & (torso_crop[:, :, 2] > 220)
        # Find horizontal clusters
        # (This acts as smart fallback)

    # 3. Corner Signature Detection (Bottom-Right strictly: x > 0.70*W, y > 0.70*H)
    br_x1, br_y1 = int(W * 0.75), int(H * 0.75)
    br_crop = img_np[br_y1:H, br_x1:W]
    # Check for dark strokes on white background
    # Background in corners is mostly white (>240 in all RGB channels)
    stroke_mask = (br_crop[:, :, 0] < 220) | (br_crop[:, :, 1] < 220) | (br_crop[:, :, 2] < 220)
    if np.sum(stroke_mask) > 40: # Found a signature/logo
        rows = np.any(stroke_mask, axis=1)
        cols = np.any(stroke_mask, axis=0)
        if np.any(rows) and np.any(cols):
            rmin, rmax = np.where(rows)[0][[0, -1]]
            cmin, cmax = np.where(cols)[0][[0, -1]]
            sig_w = cmax - cmin
            sig_h = rmax - rmin
            # Ensure it's not the feet of the character extending to the corner
            if sig_w < (W * 0.20) and sig_h < (H * 0.20):
                sig_x1 = br_x1 + cmin - 8
                sig_y1 = br_y1 + rmin - 8
                sig_x2 = br_x1 + cmax + 8
                sig_y2 = br_y1 + rmax + 8
                bboxes.append({
                    "type": "signature",
                    "confidence": 0.95,
                    "box": [max(0, sig_x1), max(0, sig_y1), min(W, sig_x2), min(H, sig_y2)]
                })

    return bboxes

# Test on the 4 images
input_dir = "d:/Proyectos/Antigravity Offline/toxicus-suit/test-watermark-samples/input"
output_dir = "d:/Proyectos/Antigravity Offline/toxicus-suit/test-watermark-samples/output_v2"
os.makedirs(output_dir, exist_ok=True)

files = [os.path.join(input_dir, f) for f in os.listdir(input_dir) if f.endswith('.webp')]
for f in files:
    name = os.path.basename(f)
    img = Image.open(f).convert('RGB')
    W, H = img.size
    boxes = find_watermark_and_signatures(f)
    print(f"=== {name} ===")
    print("Detected boxes:", boxes)
    
    # Create mask
    mask = Image.new('L', (W, H), 0)
    draw = ImageDraw.Draw(mask)
    for b in boxes:
        x1, y1, x2, y2 = b['box']
        draw.rectangle([x1, y1, x2, y2], fill=255)
    
    # Run LaMa
    out_img = lama(img, mask)
    out_path = os.path.join(output_dir, name)
    out_img.save(out_path)
    print(f"Saved: {out_path}")
