"""
Persistent Local AI Daemon for Instant Inpainting and Watermark Removal
Runs on http://127.0.0.1:5005 with models kept hot in VRAM.
"""

import os
import sys
import json
import time
import cv2
import numpy as np
from PIL import Image, ImageDraw
from http.server import HTTPServer, BaseHTTPRequestHandler

TORCH_CACHE_DIR = "D:/AI_generation/torch_hub"
EASYOCR_CACHE_DIR = "D:/AI_generation/easyocr_hub"
os.makedirs(TORCH_CACHE_DIR, exist_ok=True)
os.makedirs(EASYOCR_CACHE_DIR, exist_ok=True)

LAMA_MODEL_PATH = os.path.join(TORCH_CACHE_DIR, "big-lama.pt")
os.environ["LAMA_MODEL"] = LAMA_MODEL_PATH
os.environ["TORCH_HOME"] = TORCH_CACHE_DIR
os.environ["EASYOCR_MODULE_PATH"] = EASYOCR_CACHE_DIR

import torch
import easyocr
from simple_lama_inpainting import SimpleLama

print(f"[Daemon] Initializing EasyOCR and SimpleLama on GPU (CUDA: {torch.cuda.is_available()})...", flush=True)
reader = easyocr.Reader(['en'], gpu=True, model_storage_directory=EASYOCR_CACHE_DIR, user_network_directory=EASYOCR_CACHE_DIR)
lama = SimpleLama(device="cuda" if torch.cuda.is_available() else "cpu")
print("[Daemon] Models loaded successfully and hot in VRAM!", flush=True)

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

def detect_universal_watermark(image_path, target_keywords="gumzzz", remove_text=True, remove_signatures=True):
    img = Image.open(image_path).convert('RGB')
    W, H = img.size
    img_np = np.array(img)
    bboxes = []

    # 1. High-Accuracy Full-Canvas OCR Text Search
    if remove_text:
        try:
            # Default EasyOCR recognition gives highest accuracy on stylized fonts
            ocr_results = reader.readtext(image_path)
            
            keys = [k.strip().lower() for k in target_keywords.split(",") if k.strip()] if target_keywords else []
            # Default artist patterns
            default_keys = ["gum", "zzz", "umz", "gmz", "94m", "9um", "gut", "gbm", "seet", "mzz", "commission", "@"]
            all_keys = list(set(keys + default_keys))

            for (bbox, text, conf) in ocr_results:
                xs = [p[0] for p in bbox]
                ys = [p[1] for p in bbox]
                x1, y1 = max(0, int(min(xs))), max(0, int(min(ys)))
                x2, y2 = min(W, int(max(xs))), min(H, int(max(ys)))
                bw = x2 - x1
                bh = y2 - y1

                # Discard full-canvas false detections
                if bw > W * 0.85 and bh > H * 0.50:
                    continue

                clean_text = text.lower().replace(" ", "").replace("_", "")
                
                # Check match against target keys or generic valid words
                is_target_match = any(k in clean_text for k in all_keys) or any(k in text.lower() for k in ["@", "gum", "zzz"])
                is_word = (len(clean_text) >= 4 and conf > 0.40)

                if is_target_match or is_word:
                    # Generously expand horizontally to guarantee covering '@', '_', and drop-shadows
                    pad_left = int(max(30, bw * 0.45))
                    pad_right = int(max(20, bw * 0.25))
                    pad_y = int(max(15, bh * 0.35))
                    
                    x1_exp = max(0, x1 - pad_left)
                    x2_exp = min(W, x2 + pad_right)
                    y1_exp = max(0, y1 - pad_y)
                    y2_exp = min(H, y2 + pad_y)
                    
                    bboxes.append({
                        "type": "text",
                        "text": text,
                        "confidence": float(conf),
                        "box": [int(x1_exp), int(y1_exp), int(x2_exp), int(y2_exp)]
                    })
        except Exception as e:
            print(f"[Warning] OCR error on {image_path}: {e}", file=sys.stderr)

    # 2. Corner Signatures / Logos Detection (Both Bottom-Right AND Bottom-Left)
    if remove_signatures:
        try:
            # Check bottom corners
            corner_zones = [
                # Bottom-Left zone
                (int(0.65 * H), H, 0, int(0.48 * W)),
                # Bottom-Right zone
                (int(0.65 * H), H, int(0.60 * W), W)
            ]

            edge_color = img_np[5, 5]

            for (zy1, zy2, zx1, zx2) in corner_zones:
                crop = img_np[zy1:zy2, zx1:zx2]
                diff = np.abs(crop.astype(np.int16) - edge_color.astype(np.int16))
                stroke_mask = np.sum(diff, axis=2) > 40
                
                num_labels, labels, stats, centroids = cv2.connectedComponentsWithStats(stroke_mask.astype(np.uint8))
                
                for i in range(1, num_labels):
                    x, y, w, h, area = stats[i]
                    gx1 = zx1 + int(x)
                    gy1 = zy1 + int(y)
                    gx2 = gx1 + int(w)
                    gy2 = gy1 + int(h)
                    
                    # Isolated small signature/logo (area 20 to 4500 px, width < 140, height < 180)
                    if 25 < int(area) < 4500 and int(w) < 140 and int(h) < 180:
                        # Ensure it doesn't overlap already added text boxes
                        pad = 12
                        box = [int(max(0, gx1 - pad)), int(max(0, gy1 - pad)), int(min(W, gx2 + pad)), int(min(H, gy2 + pad))]
                        bboxes.append({
                            "type": "signature",
                            "confidence": 0.95,
                            "box": box
                        })
        except Exception as e:
            print(f"[Warning] Corner signature error: {e}", file=sys.stderr)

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

def inpaint_core(image_path, output_path, remove_text=True, remove_signatures=True, text_keywords="gumzzz", padding=0, format_out=None):
    start_t = time.time()
    orig_img = Image.open(image_path)
    img_info = dict(orig_img.info) if hasattr(orig_img, 'info') else {}
    img = orig_img.convert('RGB')
    width, height = img.size

    bboxes = detect_universal_watermark(image_path, target_keywords=text_keywords, remove_text=remove_text, remove_signatures=remove_signatures)

    os.makedirs(os.path.dirname(output_path), exist_ok=True)
    target_format = format_out.lower() if format_out and format_out != 'original' else os.path.splitext(output_path)[1].lower().replace('.', '')

    # Prepare PNG metadata if any exists
    pnginfo = None
    if target_format == 'png' and img_info:
        try:
            from PIL.PngImagePlugin import PngInfo
            pnginfo = PngInfo()
            for k, v in img_info.items():
                if isinstance(v, str):
                    pnginfo.add_text(k, v)
                elif isinstance(v, bytes):
                    pnginfo.add_text(k, v.decode('utf-8', errors='ignore'))
        except Exception:
            pnginfo = None

    # Preserve or export companion .workflow.json
    base_src, _ = os.path.splitext(image_path)
    base_out, _ = os.path.splitext(output_path)
    src_json = f"{base_src}.workflow.json"
    if os.path.exists(src_json):
        try:
            import shutil
            shutil.copyfile(src_json, f"{base_out}.workflow.json")
        except Exception:
            pass
    elif ('workflow' in img_info or 'prompt' in img_info) and target_format != 'png':
        try:
            prompt_val = img_info.get('prompt')
            workflow_val = img_info.get('workflow')
            wf_data = {
                "source_image": os.path.basename(image_path),
                "target_image": os.path.basename(output_path),
                "exported_by": "Toxicus Clean AI",
                "prompt": json.loads(prompt_val) if isinstance(prompt_val, str) and prompt_val.strip().startswith('{') else prompt_val,
                "workflow": json.loads(workflow_val) if isinstance(workflow_val, str) and workflow_val.strip().startswith('{') else workflow_val
            }
            with open(f"{base_out}.workflow.json", 'w', encoding='utf-8') as f:
                json.dump(wf_data, f, indent=2)
        except Exception:
            pass

    if not bboxes:
        if target_format in ('jpg', 'jpeg'):
            img.save(output_path, 'JPEG', quality=95)
        elif target_format == 'webp':
            img.save(output_path, 'WEBP', quality=95, lossless=True)
        else:
            save_kw = {'pnginfo': pnginfo} if pnginfo is not None else {}
            img.save(output_path, 'PNG', **save_kw)
        return {
            "ok": True,
            "detected": 0,
            "output_path": output_path,
            "bboxes": [],
            "duration_ms": int((time.time() - start_t) * 1000)
        }

    mask = create_mask_from_bboxes((width, height), bboxes, padding=padding)
    cleaned_img = lama(img, mask)

    if target_format in ('jpg', 'jpeg'):
        cleaned_img.convert('RGB').save(output_path, 'JPEG', quality=95)
    elif target_format == 'webp':
        cleaned_img.convert('RGB').save(output_path, 'WEBP', quality=95, lossless=True)
    else:
        save_kw = {'pnginfo': pnginfo} if pnginfo is not None else {}
        cleaned_img.save(output_path, 'PNG', **save_kw)

    return {
        "ok": True,
        "detected": len(bboxes),
        "output_path": output_path,
        "bboxes": bboxes,
        "duration_ms": int((time.time() - start_t) * 1000)
    }

class DaemonHandler(BaseHTTPRequestHandler):
    def log_message(self, format, *args):
        pass

    def do_GET(self):
        if self.path == "/health":
            self.send_response(200)
            self.send_header('Content-Type', 'application/json')
            self.end_headers()
            self.wfile.write(json.dumps({"status": "ok", "gpu": torch.cuda.is_available()}).encode('utf-8'))
        else:
            self.send_response(404)
            self.end_headers()

    def do_POST(self):
        content_length = int(self.headers.get('Content-Length', 0))
        post_data = self.rfile.read(content_length)
        
        try:
            req = json.loads(post_data.decode('utf-8'))
            image_path = req.get('image_path')
            output_path = req.get('output_path')
            settings = req.get('settings', {})

            if not image_path or not os.path.exists(image_path):
                self.send_response(400)
                self.send_header('Content-Type', 'application/json')
                self.end_headers()
                self.wfile.write(json.dumps({"ok": False, "error": "Invalid image_path"}).encode('utf-8'))
                return

            res = inpaint_core(
                image_path=image_path,
                output_path=output_path,
                remove_text=settings.get('removeText', True),
                remove_signatures=settings.get('removeSignatures', True),
                text_keywords=settings.get('keywords', 'gumzzz'),
                padding=int(settings.get('padding', 0)),
                format_out=settings.get('format', None)
            )

            self.send_response(200)
            self.send_header('Content-Type', 'application/json')
            self.end_headers()
            self.wfile.write(json.dumps(to_native(res)).encode('utf-8'))

        except Exception as e:
            self.send_response(500)
            self.send_header('Content-Type', 'application/json')
            self.end_headers()
            self.wfile.write(json.dumps({"ok": False, "error": str(e)}).encode('utf-8'))

def run_server(port=5005):
    server = HTTPServer(('127.0.0.1', port), DaemonHandler)
    print(f"[Daemon] Inpainting HTTP Daemon running at http://127.0.0.1:{port}", flush=True)
    server.serve_forever()

if __name__ == '__main__':
    run_server(5005)
