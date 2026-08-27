import requests
import base64
import json

with open('D:/Google Drive/Data Sets/gumzzz/gumzzz_005.webp', 'rb') as f:
    b64 = base64.b64encode(f.read()).decode('utf-8')

prompt = """Detect all watermarks, artist signatures, usernames (like @_gumzzz) and logos in this image.
Return JSON with format:
{"boxes": [{"ymin": int, "xmin": int, "ymax": int, "xmax": int, "label": "watermark"}]}
(coordinates normalized between 0 and 1000)"""

payload = {
    'model': 'huihui_ai/qwen3-vl-abliterated:8b-instruct',
    'prompt': prompt,
    'images': [b64],
    'stream': False,
    'format': 'json'
}

try:
    r = requests.post('http://localhost:11434/api/generate', json=payload, timeout=40)
    print('Ollama status:', r.status_code)
    print('Response:', r.json().get('response'))
except Exception as e:
    print('Ollama error:', e)
