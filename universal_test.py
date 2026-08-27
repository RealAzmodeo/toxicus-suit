"""
Universal Watermark & Signature Detection Engine
Detects text anywhere on the canvas + signatures in corners + inpainting with LaMa
"""

import os
import sys
import time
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

def detect_universal_watermark(image_path, target_keywords="gumzzz", remove_text=True, remove_signatures=True):
    img = Image.open(image_path).convert('RGB')
    W, H = img.size
    img_np = np.array(img)
    
    bboxes = []

    # 1. Full-Canvas OCR Text Search
    if remove_text:
        try:
            # Low thresholds to catch transparent or colored watermarks anywhere
            ocr_results = reader.readtext(image_path, text_threshold=0.15, low_text=0.2, link_threshold=0.3)
            
            keys = [k.strip().lower() for k in target_keywords.split(",") if k.strip()] if target_keywords else []
            if not keys:
                keys = ["gum", "zzz", "umz", "gmz", "9", "z", "s", "seet", "mzz", "watermark", "art", "@"]

            for (bbox, text, conf) in ocr_results:
                xs = [p[0] for p in bbox]
                ys = [p[1] for p in bbox]
                x1, y1 = max(0, int(min(xs))), max(0, int(min(ys)))
                x2, y2 = min(W, int(max(xs))), min(H, int(max(ys)))
                bw = x2 - x1
                bh = y2 - y1

                # Discard huge blocks that are obviously whole character sections
                if bw > W * 0.60 or bh > H * 0.20 or (bw * bh > W * H * 0.08):
                    continue

                clean_text = text.lower().replace(" ", "").replace("_", "").replace("@", "")
                
                # Check if matches target keyword or is strong text
                is_match = any(k in clean_text for k in keys) or any(k in text.lower() for k in ["@", "gum", "zzz"])
                if is_match or conf > 0.45:
                    # Expand horizontally to catch '@', '_', and anti-aliasing
                    pad_left = int(max(15, bw * 0.40))
                    pad_right = int(max(15, bw * 0.20))
                    pad_y = int(max(10, bh * 0.35))
                    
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
        except Exception as e:
            print(f"[Warning] OCR failed on {image_path}: {e}", file=sys.stderr)

    # 2. White-Island Search Fallback in central torso if no text found anywhere
    if not bboxes and remove_text:
        try:
            torso_y1, torso_y2 = int(0.40 * H), int(0.85 * H)
            torso_x1, torso_x2 = int(0.15 * W), int(0.85 * W)
            torso_crop = img_np[torso_y1:torso_y2, torso_x1:torso_x2]
            
            white_mask = (torso_crop[:, :, 0] > 225) & (torso_crop[:, :, 1] > 225) & (torso_crop[:, :, 2] > 225)
            num_labels, labels, stats, centroids = cv2.connectedComponentsWithStats(white_mask.astype(np.uint8))
            
            text_clusters = []
            for i in range(1, num_labels):
                x, y, w, h, area = stats[i]
                if 10 < area < 1000 and 6 < h < 50 and w < 70:
                    text_clusters.append((torso_x1 + int(x), torso_y1 + int(y), int(w), int(h)))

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
                    
                    box_w = max_x - min_x
                    if box_w < 160:
                        center_x = (min_x + max_x) // 2
                        min_x = max(0, center_x - 90)
                        max_x = min(W, center_x + 90)
                        
                    bboxes.append({
                        "type": "text",
                        "text": "white_island_watermark",
                        "confidence": 0.98,
                        "box": [max(0, min_x - 18), max(0, min_y - 12), min(W, max_x + 18), min(H, max_y + 12)]
                    })
        except Exception as e:
            pass

    # 3. Corner Signature Detection (Checks Bottom-Right corner)
    if remove_signatures:
        try:
            br_y1 = int(0.60 * H)
            br_x1 = int(0.65 * W)
            br_crop = img_np[br_y1:H, br_x1:W]
            
            # Non-background strokes
            # If background is uniform (check edge color)
            edge_color = img_np[5, 5]
            diff = np.abs(br_crop.astype(np.int16) - edge_color.astype(np.int16))
            stroke_mask = np.sum(diff, axis=2) > 35
            
            num_sig_labels, sig_labels, sig_stats, sig_centroids = cv2.connectedComponentsWithStats(stroke_mask.astype(np.uint8))
            
            for i in range(1, num_sig_labels):
                x, y, w, h, area = sig_stats[i]
                global_x1 = br_x1 + int(x)
                global_y1 = br_y1 + int(y)
                global_x2 = global_x1 + int(w)
                global_y2 = global_y1 + int(h)
                
                # Bottom-right quadrant zone
                if global_x2 > 0.68 * W and global_y2 > 0.70 * H:
                    if 20 < int(area) < 4500 and int(w) < 140 and int(h) < 180:
                        pad = 12
                        bboxes.append({
                            "type": "signature",
                            "confidence": 0.95,
                            "box": [max(0, global_x1 - pad), max(0, global_y1 - pad), min(W, global_x2 + pad), min(H, global_y2 + pad)]
                        })
        except Exception as e:
            pass

    return bboxes

# Test on the user's actual dataset images (first 6 images)
dataset_dir = "D:/Google Drive/Data Sets/gumzzz"
test_out_dir = "d:/Proyectos/Antigravity Offline/toxicus-suit/test-watermark-samples/dataset_cleaned_test"
os.makedirs(test_out_dir, exist_ok=True)

test_files = [
    "gumzzz_002.webp",
    "gumzzz_003.webp",
    "gumzzz_004.webp",
    "gumzzz_005.webp",
    "gumzzz_006.webp",
    "gumzzz_007.webp"
]

for f in test_files:
    full_p = os.path.join(dataset_dir, f)
    if not os.path.exists(full_p): continue
    
    t0 = time.time()
    img = Image.open(full_p).convert('RGB')
    W, H = img.size
    boxes = detect_universal_watermark(full_p, target_keywords="gumzzz")
    
    mask = Image.new('L', (W, H), 0)
    draw = ImageDraw.Draw(mask)
    for b in boxes:
        x1, y1, x2, y2 = b['box']
        draw.rectangle([x1, y1, x2, y2], fill=255)
    
    out_img = lama(img, mask)
    out_p = os.path.join(test_out_dir, f)
    out_img.save(out_p)
    dt = int((time.time() - t0) * 1000)
    print(f"[Done in {dt}ms] {f} -> {len(boxes)} boxes detected: {boxes}")
