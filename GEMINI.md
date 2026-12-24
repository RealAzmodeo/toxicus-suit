# Protocolo Operativo Local: Generacion y Edicion Visual con ComfyUI

Este documento establece las directrices tecnicas obligatorias para la creacion, edicion y aislamiento de imagenes en este entorno.

## 1. Motor Exclusivo y Hardware
* **Instancia Local de ComfyUI:** `D:\AI_generation\ComfyUI-Easy-Install-2\ComfyUI-Easy-Install\ComfyUI`
* **Puerto de Servicio:** `http://127.0.0.1:8188`
* **Aceleracion Hardware:** NVIDIA GeForce RTX 4090 (24 GB VRAM)
* **Consumo de Tokens de API Externa:** 0 tokens. Queda estrictamente prohibido invocar APIs externas de generacion de imagenes cuando se requiera crear o manipular contenido visual.

## 2. Modelos y Suites Estandarizadas

### A. Creacion Text-to-Image / Reference-to-Image (Krea 2 Turbo)
* **Diffusion / UNet:** `krea2_turbo_fp8_scaled.safetensors`
* **Text Encoder / CLIP:** `qwen3vl_4b_fp8_scaled.safetensors` (tipo: `krea2`)
* **VAE:** `qwen_image_vae.safetensors`
* **Acondicionamiento:** `ToxicusReferenceStudioKrea2Node` (gestiona prompts y referencias visuales de consistencia directa al encoder VLM).
* **Gestor de LoRAs:** `ToxicusAbsoluteLoraLoader` intercalado entre el modelo/CLIP y el acondicionador.
  * **Configuracion Inicial:** `loras_absolute_data: "[]"` y `absolute_strength: 1.0` (modo bypass/neutro, 0 LoRAs por defecto).
  * **Activacion futura:** Permite inyectar listas de LoRAs desde `models/loras/` sin reconstruir el grafo.
* **Muestreador:** KSampler con 4 a 8 pasos, CFG 1.0 - 1.5, sampler Euler / simple.
* **Formato de Salida:** WebP (o PNG) para maximizar rendimiento de lectura/escritura en disco.

### B. Edicion Image-to-Image / Inpainting (Qwen Image 2.1 Edit)
* **Diffusion / UNet:** `qwen_image_2.1_int8_convrot.safetensors` (arquitectura 64 canales)
* **Text Encoder / CLIP:** `qwen3vl_8b_int8_convrot.safetensors` (tipo: `qwen_image`)
* **VAE:** `qwen_image_2.1_vae_bf16.safetensors`
* **Nodo de Acondicionamiento:** `TextEncodeQwenImage21` (resolucion nativa 0, CFG 1.0, 25 pasos Euler/simple).
* **Prompt Enhancer (Opcional):** `qwen3.5_9b_qwen_image_2.1_pe_i2i.int8_convrot.safetensors`
* **Modo Operativo:** Recibe imagen origen y prompt de instruccion de edicion.

### C. Remocion y Aislamiento de Fondos (BiRefNet / RMBG)
* **Modelos:** `BiRefNet_HR-Matting.safetensors` / `birefnet.safetensors` en `models/background_removal/`
* **Nodo:** `BiRefNetRMBG` o `ToxicusBgRemovalNode`
* **Salida:** Canal alfa transparente (RGBA) exportado preferentemente en WebP sin perdida o PNG con mascara alfa integrada.

### D. Inspeccion y Vision Multimodal Local (Qwen-VL)
* **Modelos:** `Qwen3VL-4B-Instruct-Q8_0.gguf` / `Qwen3VL-4B-Instruct-Q4_K_M.gguf` en `models/LLM/GGUF/Qwen/Qwen3-VL-4B-Instruct-GGUF/`
* **Nodo:** `AILab_QwenVL_GGUF` de la suite `ComfyUI-QwenVL`
* **Salida de Texto:** `SaveText` en formato `.txt`
* **Objetivo:** Inspeccionar imagenes locales, verificar layouts de UI, leer texto y responder dudas sobre capturas consumiendo 0 tokens de API externa. Se inyecta la consulta especifica en `custom_prompt`.

## 3. Politica Estricta de Cola No Bloqueante
ComfyUI procesa las peticiones de forma secuencial:
1. **Inspeccion previa:** Antes de encolar un trabajo, consultar el estado de la cola en `GET /queue`.
2. **Notificacion al usuario:** Si `queue_running` o `queue_pending` contienen elementos (el usuario esta usando activamente ComfyUI), notificar de forma inmediata indicando la posicion en cola asignada.
3. **No interrupcion:** Queda terminantemente prohibido llamar al endpoint `/interrupt` o cancelar tareas existentes en la cola.
4. **No paralelismo forzado:** Los trabajos deben esperar su turno de ejecucion respetando el orden natural de la cola.

## 4. Herramientas, MCP y Ecosistema Local
* **Herramientas MCP Nativas (`comfyui`):**
  - `comfy_generate_image`: Creacion Krea 2 Turbo en GPU (0 tokens).
  - `comfy_edit_image`: Edicion Qwen 2.1 guiada por prompt (0 tokens).
  - `comfy_remove_background`: Recorte BiRefNet con canal alfa RGBA (0 tokens).
  - `comfy_vision_inspect`: Inspeccion local con Qwen-VL GGUF (0 tokens).
  - `comfy_free_memory`: Liberacion y purga de VRAM bajo demanda (`POST /free`).
* **Cache Inteligente de Vision:** Almacenamiento local en `tools/.cache/vision_cache.json` (SHA-256 de imagen + prompt) para respuestas instantaneas en 0 ms.
* **Puente Directo a Godot 4.7:** Parametro `--godot-project <nombre>` para volcar assets directamente en `res://assets/sprites/` o subcarpetas del motor.
* **Galeria Local y Wireframes:** Servida en `http://127.0.0.1:8120/gallery/view` y endpoint `/api/gallery/recent` para inspeccion inmediata en navegador.
* **Director CLI:** `tools/comfy_director.py` para ejecucion directa por terminal.
