# Toxicus PDF Studio

> **Taller Integral de Documentos PDF: Visor de Alta Definicion, Editor de Formularios AcroForms, Organizador de Paginas y Panel de Firmas Digitales.**

---

## Puertos de Red
- **Frontend UI:** `http://localhost:3003`
- **Backend Express:** `http://localhost:3013`

---

## Modulos y Capacidades Clave

### 1. Visor y Editor de Paginas (PdfViewerEditor)
- Renderizado de alta precision impulsado por **PDF.js** y **PDF-Lib**.
- Reordenacion, rotacion de paginas (90, 180, 270 grados) y eliminacion de paginas no deseadas.
- Insercion de texto, sellos y anotaciones graficas en el lienzo del documento.

### 2. Formularios Interactivos AcroForms
- Deteccion y relleno nativo de campos de texto, casillas de verificacion (*checkboxes*) y selectores de formularios oficiales.
- Guardado y restauracion de borradores de trabajo.

### 3. Biblioteca y Panel de Firmas Digitales (PdfSignatureModal)
- Dibujo de firmas a mano alzada con suavizado de trazo.
- Subida de firmas transparentes en formato PNG.
- Almacenamiento local de firmas frecuentes para estampacion con un solo clic.

### 4. Centro de Herramientas y Conversion (PdfToolsHub)
- **Fusionar PDFs:** Combina multiples documentos en un unico archivo consolidado.
- **Dividir PDF:** Separa documentos por rangos de paginas.
- **Conversion:** Convierte imagenes a PDF y extrae paginas a formatos graficos de alta resolucion.

---

## Como Iniciar

```bash
# Desde la raiz del proyecto:
npm run dev:pdf

# O ejecutando el script local:
cd apps/pdf-studio
run.bat
```
