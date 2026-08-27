"""
Watermark & Signature Cleaner Engine
100% Local AI-powered Watermark/Text/Signature Detection and LaMa Inpainting
"""

import os
import sys

# Ensure torch hub and easyocr use paths WITHOUT accented characters ('á')
TORCH_CACHE_DIR = "D:/AI_generation/torch_hub"
EASYOCR_CACHE_DIR = "D:/AI_generation/easyocr_hub"
os.makedirs(TORCH_CACHE_DIR, exist_ok=True)
os.makedirs(EASYOCR_CACHE_DIR, exist_ok=True)

LAMA_MODEL_PATH = os.path.join(TORCH_CACHE_DIR, "big-lama.pt")
os.environ["LAMA_MODEL"] = LAMA_MODEL_PATH
os.environ["TORCH_HOME"] = TORCH_CACHE_DIR
os.environ["EASYOCR_MODULE_PATH"] = EASYOCR_CACHE_DIR

import json
import argparse
import time
import cv2
import numpy as np
from PIL import Image, ImageDraw

_reader = None
_lama = None

def to_native(obj):
    if isinstance(obj, (np.integer, np.int32, np.int64, np.intc, np.uint8)):
        return int(obj)
    if isinstance(obj, (np.floating, np.float32, np.float64)):
        return float(obj)
    if isinstance(obj, np.ndarray):
        return obj.tolist()
    if isinstance(obj, dict):
        return {k: to_native(v) for k, v in obj.items()}
    if isinstance(obj, (list, tuple)):
        return [to_native(i) for i in obj]
    return obj

def get_ocr_reader():
    global _reader
    if _reader is None:
        import easyocr
        _reader = easyocr.Reader(['en'], gpu=True, model_storage_directory=EASYOCR_CACHE_DIR, user_network_directory=EASYOCR_CACHE_DIR)
    return _reader

def get_lama():
    global _lama
    if _lama is None:
        import torch
        from simple_lama_inpainting import SimpleLama
        _lama = SimpleLama(device="cuda" if torch.cuda.is_available() else "cpu")
    return _lama

def detect_watermark_bboxes(image_path, remove_text=True, remove_signatures=True, text_keywords="gumzzz"):
    """
    Advanced hybrid detector: OCR text + White Island text cluster + Corner Signatures/Logos.
    """
    img = Image.open(image_path).convert('RGB')
    W, H = img.size
    img_np = np.array(img)
    
    bboxes = []

    # 1. OCR text detection for watermarks
    watermark_center = None
    if remove_text:
        try:
            reader = get_ocr_reader()
            ocr_results = reader.readtext(image_path, text_threshold=0.10, low_text=0.2, link_threshold=0.3)
            
            keys = [k.strip().lower() for k in text_keywords.split(",") if k.strip()] if text_keywords else []
            if not keys:
                keys = ["gum", "zzz", "umz", "gmz", "9", "z", "s", "seet", "mzz", "watermark", "art"]
            
            for (bbox, text, conf) in ocr_results:
                xs = [p[0] for p in bbox]
                ys = [p[1] for p in bbox]
                x1, y1 = max(0, int(min(xs))), max(0, int(min(ys)))
                x2, y2 = min(W, int(max(xs))), min(H, int(max(ys)))
                bw = x2 - x1
                bh = y2 - y1

                # Restrict to middle/torso region (y between 0.35*H and 0.88*H)
                if 0.35 * H < (y1 + y2) / 2 < 0.88 * H and bw < W * 0.50 and bh < H * 0.14:
                    clean_text = text.lower().replace(" ", "").replace("_", "").replace("@", "")
                    if any(k in clean_text for k in keys):
                        watermark_center = ((x1 + x2) // 2, (y1 + y2) // 2, bw, bh)
                        break
        except Exception as e:
            print(f"[Warning] OCR failed: {e}", file=sys.stderr)

        # 2. White Island Detection in central torso
        try:
            torso_y1, torso_y2 = int(0.45 * H), int(0.82 * H)
            torso_x1, torso_x2 = int(0.18 * W), int(0.82 * W)
            torso_crop = img_np[torso_y1:torso_y2, torso_x1:torso_x2]
            
            white_mask = (torso_crop[:, :, 0] > 225) & (torso_crop[:, :, 1] > 225) & (torso_crop[:, :, 2] > 225)
            num_labels, labels, stats, centroids = cv2.connectedComponentsWithStats(white_mask.astype(np.uint8))
            
            text_clusters = []
            for i in range(1, num_labels):
                x, y, w, h, area = stats[i]
                if 10 < area < 1000 and 6 < h < 50 and w < 70:
                    text_clusters.append((torso_x1 + int(x), torso_y1 + int(y), int(w), int(h)))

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
                    
                    box_w = max_x - min_x
                    if box_w < 160:
                        center_x = (min_x + max_x) // 2
                        min_x = max(0, center_x - 90)
                        max_x = min(W, center_x + 90)
                        
                    pad_x = 16
                    pad_y = 12
                    bboxes.append({
                        "type": "text",
                        "text": "watermark_text",
                        "confidence": 0.98,
                        "box": [int(max(0, min_x - pad_x)), int(max(0, min_y - pad_y)), int(min(W, max_x + pad_x)), int(min(H, max_y + pad_y))]
                    })
                    found_white_group = True

            if not found_white_group and watermark_center:
                cx, cy, bw, bh = watermark_center
                w_half = max(95, (bw + 25) // 2)
                h_half = max(20, (bh + 15) // 2)
                bboxes.append({
                    "type": "text",
                    "text": "watermark_text_anchor",
                    "confidence": 0.90,
                    "box": [int(max(0, cx - w_half)), int(max(0, cy - h_half)), int(min(W, cx + w_half)), int(min(H, cy + h_half))]
                })
        except Exception as e:
            print(f"[Warning] White island detection failed: {e}", file=sys.stderr)

    # 3. Corner Signature Detection (Bottom-Right quadrant)
    if remove_signatures:
        try:
            br_y1 = int(0.60 * H)
            br_x1 = int(0.65 * W)
            br_crop = img_np[br_y1:H, br_x1:W]
            
            stroke_mask = (br_crop[:, :, 0] < 225) | (br_crop[:, :, 1] < 225) | (br_crop[:, :, 2] < 225)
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
                            "box": [int(max(0, global_x1 - pad)), int(max(0, global_y1 - pad)), int(min(W, global_x2 + pad)), int(min(H, global_y2 + pad))]
                        })
        except Exception as e:
            print(f"[Warning] Corner signature detection failed: {e}", file=sys.stderr)

    return bboxes

def create_mask_from_bboxes(size, bboxes, padding=0):
    width, height = size
    mask = Image.new('L', (width, height), 0)
    draw = ImageDraw.Draw(mask)

    for item in bboxes:
        box = item['box'] if isinstance(item, dict) else item
        x1, y1, x2, y2 = box
        if padding > 0:
            x1 = max(0, x1 - padding)
            y1 = max(0, y1 - padding)
            x2 = min(width, x2 + padding)
            y2 = min(height, y2 + padding)
        draw.rectangle([x1, y1, x2, y2], fill=255)

    return mask

def process_single_image(image_path, output_path, remove_text=True, remove_signatures=True, text_keywords="gumzzz", padding=0, format_out=None):
    start_t = time.time()
    img = Image.open(image_path).convert('RGB')
    width, height = img.size

    bboxes = detect_watermark_bboxes(image_path, remove_text=remove_text, remove_signatures=remove_signatures, text_keywords=text_keywords)

    if not bboxes:
        os.makedirs(os.path.dirname(output_path), exist_ok=True)
        img.save(output_path)
        return {
            "ok": True,
            "detected": 0,
            "output_path": output_path,
            "bboxes": [],
            "duration_ms": int((time.time() - start_t) * 1000)
        }

    mask = create_mask_from_bboxes((width, height), bboxes, padding=padding)
    lama = get_lama()
    
    cleaned_img = lama(img, mask)

    os.makedirs(os.path.dirname(output_path), exist_ok=True)
    
    target_format = format_out.lower() if format_out else os.path.splitext(output_path)[1].lower().replace('.', '')
    if target_format in ('jpg', 'jpeg'):
        cleaned_img.convert('RGB').save(output_path, 'JPEG', quality=95)
    elif target_format == 'webp':
        cleaned_img.convert('RGB').save(output_path, 'WEBP', quality=95, lossless=True)
    else:
        cleaned_img.save(output_path, 'PNG')

    return {
        "ok": True,
        "detected": len(bboxes),
        "output_path": output_path,
        "bboxes": bboxes,
        "duration_ms": int((time.time() - start_t) * 1000)
    }

def main():
    parser = argparse.ArgumentParser(description="Watermark & Signature Cleaner CLI")
    parser.add_argument("--image", type=str, help="Path to single input image")
    parser.add_argument("--output", type=str, help="Path to output image or directory")
    parser.add_argument("--folder", type=str, help="Folder to batch process")
    parser.add_argument("--files", nargs="*", help="List of file paths to process")
    parser.add_argument("--remove-text", action="store_true", default=True, help="Detect and remove text watermarks")
    parser.add_argument("--remove-signatures", action="store_true", default=True, help="Detect and remove corner signatures")
    parser.add_argument("--keywords", type=str, default="gumzzz", help="Target watermark keywords")
    parser.add_argument("--padding", type=int, default=0, help="Additional pixel padding")
    parser.add_argument("--format", type=str, default=None, help="Output format: png, webp, jpeg")
    parser.add_argument("--json", action="store_true", help="Output JSON result to stdout")
    
    args = parser.parse_args()

    if args.image and args.output:
        result = process_single_image(
            args.image, 
            args.output, 
            remove_text=args.remove_text, 
            remove_signatures=args.remove_signatures,
            text_keywords=args.keywords,
            padding=args.padding,
            format_out=args.format
        )
        if args.json:
            print(json.dumps(to_native(result)))
        else:
            print(f"Done: {result}")
            
    elif (args.folder or args.files) and args.output:
        if args.files:
            files = args.files
        else:
            supported_exts = ('.png', '.jpg', '.jpeg', '.webp', '.bmp')
            files = [os.path.join(args.folder, f) for f in os.listdir(args.folder) if os.path.splitext(f)[1].lower() in supported_exts]
        
        results = []
        for idx, file_path in enumerate(files):
            filename = os.path.basename(file_path)
            if args.format:
                base_name = os.path.splitext(filename)[0]
                out_filename = f"{base_name}.{args.format}"
            else:
                out_filename = filename
            out_file = os.path.join(args.output, out_filename)
            res = process_single_image(
                file_path, 
                out_file, 
                remove_text=args.remove_text, 
                remove_signatures=args.remove_signatures,
                text_keywords=args.keywords,
                padding=args.padding,
                format_out=args.format
            )
            res["filename"] = filename
            results.append(res)
            
        if args.json:
            print(json.dumps(to_native({"ok": True, "total": len(files), "results": results})))
        else:
            print(f"Batch completed! Processed {len(files)} images.")

if __name__ == '__main__':
    main()
