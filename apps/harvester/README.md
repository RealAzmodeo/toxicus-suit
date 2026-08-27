# Toxicus Harvester

> **Extractor Web Universal y Automatizador de Descargas Multi-Activo con Inicio de Sesion Persistente para Cualquier Plataforma.**

---

## Puertos de Red
- **Frontend UI:** `http://localhost:3004`
- **Backend Express & Puppeteer:** `http://localhost:3014`

---

## Modulos y Capacidades Clave

### 1. Extractor Web Universal con Inicio de Sesion
- Compatible con cualquier sitio web o plataforma: **Instagram, Pinterest, ArtStation, Behance, Twitter/X, Dribbble, portales privados, intranets o blogs**.
- **Gestor Universal de Sesiones:** El boton *"Abrir Navegador para Iniciar Sesion"* abre una instancia interactiva de Chrome/Brave/Edge donde el usuario se loguea; las cookies y la sesion quedan guardadas de forma permanente por dominio en `toxicus-browser-session`.

### 2. Extraccion Multi-Activo
- **Imagenes:** JPG, PNG, WebP, GIF, SVG, AVIF (incluyendo imagenes de fondo CSS, galerias y etiquetas `picture`).
- **Documentos:** Enlaces a archivos PDF, DOCX, XLSX, TXT, EPUB.
- **Medios:** Enlaces directos a videos (MP4, WebM) y audios (MP3, WAV).
- **Articulos y Texto Estructurado:** Extrae titulo de pagina, autor, descripcion OpenGraph y resumen del cuerpo del articulo.

### 3. Descarga Masiva y Generacion de Resumenes
- Organiza automaticamente los archivos descargados en subcarpetas `/Images` y `/Documents`.
- Genera automaticamente un archivo `README_ARTICLE.md` y `article_metadata.json` con los metadatos de la fuente.

### 4. Indexacion Automatica en Toxicus Brain
- Cada extraccion se registra automaticamente en la base de datos de la Wiki local (`toxicus-brain-wiki.json`) para su consulta en el Centro de Mando.

### 5. Flujo en Cadena (Pipeline)
- Al completar la descarga, se presenta la barra `ToxicusPipelineActions` para enviar los archivos directamente a **Clean AI** (quitar marcas), **Pixel** (comprimir) o **FileOps** (renombrar).

---

## Como Iniciar

```bash
# Desde la raiz del proyecto:
npm run dev:harvester

# O ejecutando el script local:
cd apps/harvester
run.bat
```
