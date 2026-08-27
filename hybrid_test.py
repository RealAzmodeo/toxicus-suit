"""
Advanced Hybrid Detector: White Island + Anchor Expansion + Corner Signature
"""

import os
import sys
import cv2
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

def detect_perfect_watermark(image_path):
    img = Image.open(image_path).convert('RGB')
    W, H = img.size
    img_np = np.array(img)
    
    bboxes = []

    # 1. OCR Search
    ocr_results = reader.readtext(image_path, text_threshold=0.10, low_text=0.2, link_threshold=0.3)
    
    watermark_center = None
    for (bbox, text, conf) in ocr_results:
        xs = [p[0] for p in bbox]
        ys = [p[1] for p in bbox]
        x1, y1 = max(0, int(min(xs))), max(0, int(min(ys)))
        x2, y2 = min(W, int(max(xs))), min(H, int(max(ys)))
        bw = x2 - x1
        bh = y2 - y1

        # Check if inside central torso (y between 0.45*H and 0.85*H)
        if 0.45 * H < (y1 + y2) / 2 < 0.85 * H and bw < W * 0.45 and bh < H * 0.12:
            clean_text = text.lower().replace(" ", "").replace("_", "").replace("@", "")
            # If text matches gumzzz or letters like g, u, m, z, s, 9
            if any(k in clean_text for k in ["gum", "zzz", "umz", "gmz", "9", "z", "s", "seet"]):
                watermark_center = ((x1 + x2) // 2, (y1 + y2) // 2, bh)
                break

    # 2. White Island Detection in Torso
    # Watermark text is bright white (R,G,B > 220) surrounded by darker character colors
    torso_y1, torso_y2 = int(0.50 * H), int(0.78 * H)
    torso_x1, torso_x2 = int(0.25 * W), int(0.80 * W)
    torso_crop = img_np[torso_y1:torso_y2, torso_x1:torso_x2]
    
    # White pixels mask
    white_mask = (torso_crop[:, :, 0] > 225) & (torso_crop[:, :, 1] > 225) & (torso_crop[:, :, 2] > 225)
    # Find connected components of white pixels that look like text letters (small height 10-40px, width 5-40px)
    num_labels, labels, stats, centroids = cv2.connectedComponentsWithStats(white_mask.astype(np.uint8))
    
    text_clusters = []
    for i in range(1, num_labels):
        x, y, w, h, area = stats[i]
        # Text letter characteristics: area between 15 and 600 px, height between 8 and 35 px
        if 15 < area < 800 and 8 < h < 45 and w < 60:
            # Check that it's surrounded by non-white pixels (island inside character)
            global_x = torso_x1 + x
            global_y = torso_y1 + y
            text_clusters.append((global_x, global_y, w, h))

    # Group clusters on the same horizontal baseline (y within 15px)
    if text_clusters:
        # Sort by y
        text_clusters.sort(key=lambda c: c[1])
        # Find horizontal cluster group with >= 3 letters
        groups = []
        for c in text_clusters:
            matched = False
            for g in groups:
                if abs(g['avg_y'] - c[1]) < 18:
                    g['boxes'].append(c)
                    g['avg_y'] = sum(b[1] for b in g['boxes']) / len(g['boxes'])
                    matched = True
                    break
            if not matched:
                groups.append({'avg_y': c[1], 'boxes': [c]})
        
        # Pick the most prominent horizontal word group
        groups.sort(key=lambda g: len(g['boxes']), reverse=True)
        if groups and len(groups[0]['boxes']) >= 2:
            best_group = groups[0]['boxes']
            min_x = min(b[0] for b in best_group)
            max_x = max(b[0] + b[2] for b in best_group)
            min_y = min(b[1] for b in best_group)
            max_y = max(b[1] + b[3] for b in best_group)
            
            # Expand by 15px padding
            pad_x = 25
            pad_y = 12
            bboxes.append({
                "type": "text",
                "text": "detected_watermark",
                "confidence": 0.98,
                "box": [max(0, min_x - pad_x), max(0, min_y - pad_y), min(W, max_x + pad_x), min(H, max_y + pad_y)]
            })

    # If white island wasn't grouped but OCR found center, use standard watermark dimension
    if not bboxes and watermark_center:
        cx, cy, ch = watermark_center
        # Typical watermark width is ~180px, height ~35px
        w_half = 100
        h_half = 20
        bboxes.append({
            "type": "text",
            "text": "ocr_anchored_watermark",
            "confidence": 0.90,
            "box": [max(0, cx - w_half), max(0, cy - h_half), min(W, cx + w_half), min(H, cy + h_half)]
        })

    # 3. Corner Signature Detection (Bottom-Right: x > 0.70*W, y > 0.70*H)
    br_x1, br_y1 = int(W * 0.70), int(H * 0.70)
    br_crop = img_np[br_y1:H, br_x1:W]
    # Stroke pixels: darker than near-white background
    stroke_mask = (br_crop[:, :, 0] < 225) | (br_crop[:, :, 1] < 225) | (br_crop[:, :, 2] < 225)
    if np.sum(stroke_mask) > 30:
        rows = np.any(stroke_mask, axis=1)
        cols = np.any(stroke_mask, axis=0)
        if np.any(rows) and np.any(cols):
            rmin, rmax = np.where(rows)[0][[0, -1]]
            cmin, cmax = np.where(cols)[0][[0, -1]]
            sig_w = cmax - cmin
            sig_h = rmax - rmin
            # If it's an isolated corner logo (less than 25% of image width/height)
            if sig_w < (W * 0.25) and sig_h < (H * 0.25):
                # Generous padding of 15px around the signature
                sig_x1 = br_x1 + cmin - 15
                sig_y1 = br_y1 + rmin - 15
                sig_x2 = br_x1 + cmax + 15
                sig_y2 = br_y1 + rmax + 15
                bboxes.append({
                    "type": "signature",
                    "confidence": 0.95,
                    "box": [max(0, sig_x1), max(0, sig_y1), min(W, sig_x2), min(H, sig_y2)]
                })

    return bboxes

# Run on all 4 sample images
input_dir = "d:/Proyectos/Antigravity Offline/toxicus-suit/test-watermark-samples/input"
output_dir = "d:/Proyectos/Antigravity Offline/toxicus-suit/test-watermark-samples/output_v3"
os.makedirs(output_dir, exist_ok=True)

files = [os.path.join(input_dir, f) for f in os.listdir(input_dir) if f.endswith('.webp')]
for f in files:
    name = os.path.basename(f)
    img = Image.open(f).convert('RGB')
    W, H = img.size
    boxes = detect_perfect_watermark(f)
    print(f"=== {name} ===")
    print("Boxes:", boxes)
    
    mask = Image.new('L', (W, H), 0)
    draw = ImageDraw.Draw(mask)
    for b in boxes:
        x1, y1, x2, y2 = b['box']
        draw.rectangle([x1, y1, x2, y2], fill=255)
    
    out_img = lama(img, mask)
    out_path = os.path.join(output_dir, name)
    out_img.save(out_path)
    print(f"Saved clean image: {out_path}")
