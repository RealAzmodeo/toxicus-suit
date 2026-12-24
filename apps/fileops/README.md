# Toxicus FileOps

> **Herramienta de Renombrado Masivo de Alta Precision y Clasificador Inteligente por Metadatos e Inteligencia Artificial.**

---

## Puertos de Red
- **Frontend UI:** `http://localhost:3001`
- **Backend Express:** `http://localhost:3011`

---

## Modulos Principales

### 1. Renombrador Masivo (Batch Namer PRO)
- **Tokens de Inyeccion Dinamica:**
  - `+{date}`: Inserta la fecha de captura de la camara o modificacion (`YYYY-MM-DD`).
  - `+{camera}`: Inserta el fabricante y modelo de la camara fotografica.
  - `+{model}`: Inserta el nombre del Checkpoint de IA (ComfyUI / Stable Diffusion).
  - `+{artist}`: Inserta el nombre del artista musical (etiquetas ID3).
  - `+{dim}`: Inserta las dimensiones de la imagen (`1920x1080`).
- **Transformacion de Letra (Casing):**
  - Soporte para `camelCase`, `snake_case`, `kebab-case`, `Title Case`, `lowercase` y `UPPERCASE`.
- **Busqueda y Reemplazo Avanzado:**
  - Modo estandar de texto o modo **Expresiones Regulares (Regex)** con deteccion automatica de colisiones de nombre.
- **Numeracion Secuencial:**
  - Relleno configurable de ceros a la izquierda (`001`, `002`...).

### 2. Clasificador Inteligente (Smart Sorter PRO)
- Organiza y mueve/copia archivos automaticamente segun diferentes criterios:
  - **Por Modelo ComfyUI:** Agrupa en carpetas segun el Checkpoint utilizado en la generacion IA.
  - **Por Camara EXIF:** Agrupa por fabricante y modelo de camara.
  - **Por Musica ID3:** Agrupa en subcarpetas `Artista/Album`.
  - **Por Fecha:** Agrupa en carpetas estructuradas `Fechas/YYYY/MM`.
  - **Por Categoria / Extension:** Agrupa por tipo de archivo (`Images`, `Documents`, `Audio`...).

### 3. Integracion en Cadena (Pipeline)
- Al completar un lote de renombrado o clasificacion, muestra la barra `ToxicusPipelineActions` para enviar los archivos directamente a **Toxicus Pixel** (para comprimir) o **Toxicus Clean AI** (para limpiar marcas).

---

## Como Iniciar

```bash
# Desde la raiz del proyecto:
npm run dev:fileops

# O ejecutando el script local:
cd apps/fileops
run.bat
```
