# Toxicus Hub

> **Centro de Mando Maestro, Explorador de Archivos, Base de Conocimiento (Brain Wiki) y Auditoria Global del Ecosistema Toxicus.**

---

## Puertos de Red
- **Frontend UI:** `http://localhost:3000`
- **Backend Express:** `http://localhost:3010`

---

## Modulos y Caracteristicas

### 1. Lanzador de Aplicaciones (Apps Launcher Grid)
- Tarjetas interactivas para abrir cualquiera de las 5 herramientas especializadas (`FileOps`, `Pixel`, `PDF Studio`, `Harvester`, `Clean AI`).
- Transfiere automaticamente la carpeta de trabajo actual y los archivos seleccionados mediante el protocolo de **Pase de Testigo**.

### 2. Explorador de Archivos (File Explorer)
- Vista en tabla con categorias por color (`Images`, `Documents`, `Audio`, `Code`, `Videos`, `Archives`).
- Iconografia 100% vectorial con Lucide SVG (cero emojis).
- **Visor Profundo de Metadatos:** Inspecciona camara EXIF, modelos ComfyUI de generacion IA, etiquetas de audio ID3, dimensiones y fechas.
- Previsualizacion rapida de imagenes y texto.

### 3. Toxicus Brain & Knowledge Wiki
- Base de conocimiento local estructurada estilo Notion / Obsidian.
- Buscador instantaneo por palabras clave, titulos, autores o nombres de dominio.
- Vista de articulos con resumen extraido de la web y lista de archivos descargados.
- Editor de **Notas Personales en Markdown** para registrar ideas y prompts sobre lo investigado.

### 4. Historial y Auditoria Global (Audit Ledger)
- Visualizacion cronologica de todas las operaciones realizadas en cualquier app de la suite.
- Boton **Deshacer (Undo)** para revertir operaciones de renombrado o clasificacion con 1 clic.

---

## Como Iniciar

```bash
# Desde la raiz del proyecto:
npm run dev:hub

# O ejecutando el script local:
cd apps/hub
run.bat
```
