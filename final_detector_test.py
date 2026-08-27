"""
Refined Watermark & Signature Cleaner Engine with Connected Component Isolation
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

    # -------------------------------------------------------------
    # 1. OCR Text Search for Watermark
    # -------------------------------------------------------------
    ocr_results = reader.readtext(image_path, text_threshold=0.10, low_text=0.2, link_threshold=0.3)
    watermark_center = None
    
    for (bbox, text, conf) in ocr_results:
        xs = [p[0] for p in bbox]
        ys = [p[1] for p in bbox]
        x1, y1 = max(0, int(min(xs))), max(0, int(min(ys)))
        x2, y2 = min(W, int(max(xs))), min(H, int(max(ys)))
        bw = x2 - x1
        bh = y2 - y1

        # Check if inside central torso (y between 0.40*H and 0.85*H)
        if 0.40 * H < (y1 + y2) / 2 < 0.85 * H and bw < W * 0.45 and bh < H * 0.12:
            clean_text = text.lower().replace(" ", "").replace("_", "").replace("@", "")
            if any(k in clean_text for k in ["gum", "zzz", "umz", "gmz", "9", "z", "s", "seet", "mzz"]):
                watermark_center = ((x1 + x2) // 2, (y1 + y2) // 2, bw, bh)
                break

    # -------------------------------------------------------------
    # 2. White Island Detection in Torso Area
    # -------------------------------------------------------------
    torso_y1, torso_y2 = int(0.48 * H), int(0.80 * H)
    torso_x1, torso_x2 = int(0.20 * W), int(0.80 * W)
    torso_crop = img_np[torso_y1:torso_y2, torso_x1:torso_x2]
    
    # Text is pure bright white (RGB > 225)
    white_mask = (torso_crop[:, :, 0] > 225) & (torso_crop[:, :, 1] > 225) & (torso_crop[:, :, 2] > 225)
    num_labels, labels, stats, centroids = cv2.connectedComponentsWithStats(white_mask.astype(np.uint8))
    
    text_clusters = []
    for i in range(1, num_labels):
        x, y, w, h, area = stats[i]
        # Single letters / glyphs in watermark
        if 10 < area < 900 and 6 < h < 45 and w < 65:
            text_clusters.append((torso_x1 + x, torso_y1 + y, w, h))

    found_white_group = False
    if text_clusters:
        text_clusters.sort(key=lambda c: c[1])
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
        
        groups.sort(key=lambda g: len(g['boxes']), reverse=True)
        if groups and len(groups[0]['boxes']) >= 2:
            best_group = groups[0]['boxes']
            min_x = min(b[0] for b in best_group)
            max_x = max(b[0] + b[2] for b in best_group)
            min_y = min(b[1] for b in best_group)
            max_y = max(b[1] + b[3] for b in best_group)
            
            # Ensure width covers the full `@_gumzzz` (~180px)
            box_w = max_x - min_x
            if box_w < 160:
                center_x = (min_x + max_x) // 2
                min_x = max(0, center_x - 90)
                max_x = min(W, center_x + 90)
                
            pad_x = 15
            pad_y = 10
            bboxes.append({
                "type": "text",
                "text": "watermark_text",
                "confidence": 0.98,
                "box": [max(0, min_x - pad_x), max(0, min_y - pad_y), min(W, max_x + pad_x), min(H, max_y + pad_y)]
            })
            found_white_group = True

    if not found_white_group and watermark_center:
        cx, cy, bw, bh = watermark_center
        w_half = max(90, (bw + 20) // 2)
        h_half = max(18, (bh + 15) // 2)
        bboxes.append({
            "type": "text",
            "text": "watermark_text_anchor",
            "confidence": 0.90,
            "box": [max(0, cx - w_half), max(0, cy - h_half), min(W, cx + w_half), min(H, cy + h_half)]
        })

    # -------------------------------------------------------------
    # 3. Isolated Signature / Glyph Detection in Corners (Bottom-Right)
    # -------------------------------------------------------------
    br_y1 = int(0.60 * H)
    br_x1 = int(0.65 * W)
    br_crop = img_np[br_y1:H, br_x1:W]
    
    # Dark strokes against near-white background
    stroke_mask = (br_crop[:, :, 0] < 225) | (br_crop[:, :, 1] < 225) | (br_crop[:, :, 2] < 225)
    num_sig_labels, sig_labels, sig_stats, sig_centroids = cv2.connectedComponentsWithStats(stroke_mask.astype(np.uint8))
    
    # We look for isolated small components (signatures) that are:
    # 1. Near the right or bottom edge (x > 0.78 * W or y > 0.78 * H)
    # 2. Area between 30 and 4000 pixels (not the huge character body)
    for i in range(1, num_sig_labels):
        x, y, w, h, area = sig_stats[i]
        global_x1 = br_x1 + x
        global_y1 = br_y1 + y
        global_x2 = global_x1 + w
        global_y2 = global_y1 + h
        
        # Must be in the bottom-right quadrant zone
        if global_x2 > 0.68 * W and global_y2 > 0.70 * H:
            # Check size: signatures are small and isolated (width < 140, height < 180)
            if 25 < area < 4000 and w < 140 and h < 180:
                pad = 12
                bboxes.append({
                    "type": "signature",
                    "confidence": 0.95,
                    "box": [max(0, global_x1 - pad), max(0, global_y1 - pad), min(W, global_x2 + pad), min(H, global_y2 + pad)]
                })

    return bboxes

# Process the 4 samples
input_dir = "d:/Proyectos/Antigravity Offline/toxicus-suit/test-watermark-samples/input"
output_dir = "d:/Proyectos/Antigravity Offline/toxicus-suit/test-watermark-samples/output_v4"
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
    print(f"Saved: {out_path}")
