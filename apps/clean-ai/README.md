# Toxicus Clean AI

> **Limpiador Inteligente de Marcas de Agua, Firmas y Tipografia Superpuesta con Motor de Inpainting de Inteligencia Artificial Aislado.**

---

## Puertos de Red
- **Frontend UI:** `http://localhost:3005`
- **Backend Express:** `http://localhost:3015`
- **Demonio Python IA:** `http://localhost:5005`

---

## Modulos y Capacidades Clave

### 1. Motor de Inpainting IA Aislado
- El servidor Express gestiona automaticamente el arranque en segundo plano del proceso demonio de Python (`watermark_daemon.py`) en el puerto `5005`.
- Aplica algoritmos de segmentacion y reconstruccion neuronal (LaMa Inpainting) para rellenar el fondo de forma natural donde habia marcas o texto.

### 2. Deteccion Multicapa
- **Eliminacion de Texto:** Detecta tipografia superpuesta, marcas de agua con palabras clave y URLs.
- **Eliminacion de Firmas:** Detecta trazos de firmas artisticas, logos transparentes y sellos circulares.
- **Margen de Seguridad (Padding):** Ajuste dinamico de 0 a 20 px para asegurar que los bordes de la marca queden completamente cubiertos.

### 3. Comparador Interactivo Antes / Despues
- Visualizador con aguja deslizable en tiempo real para evaluar el resultado de la reconstruccion antes de procesar lotes enteros.

### 4. Procesamiento por Lotes y Flujo en Cadena
- Procesa carpetas enteras guardando los resultados limpios en una subcarpeta configurable (ej. `/Limpias_Sin_Marcas`).
- Integra la barra `ToxicusPipelineActions` para enviar el lote limpio a **Toxicus Pixel** (para optimizar tamano) o **Toxicus FileOps** (para renombrar).

---

## Como Iniciar

```bash
# Desde la raiz del proyecto:
npm run dev:clean-ai

# O ejecutando el script local:
cd apps/clean-ai
run.bat
```
