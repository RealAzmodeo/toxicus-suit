# Toxicus Pixel

> **Optimizador Grafico Multihilo, Compresor de Imagenes con Sharp, Editor 9-Slice y Generador de Texturas Power of Two (POT).**

---

## Puertos de Red
- **Frontend UI:** `http://localhost:3002`
- **Backend Express & Workers:** `http://localhost:3012`

---

## Modulos y Capacidades Clave

### 1. Optimizacion Multihilo de Alto Rendimiento
- Utiliza **Sharp** y el modulo nativo de **Worker Threads de Node.js** para comprimir lotes masivos de imagenes aprovechando todos los nucleos de la CPU.
- Formatos de salida: **WebP, AVIF, JPEG, PNG**.
- **Preservacion de Metadatos ComfyUI:** Conserva intactos los chunks de prompt, modelo y workflow embebidos en archivos PNG generados con Stable Diffusion / ComfyUI.
- **Limpieza de Coordenadas GPS:** Elimina datos de ubicacion geografica de los metadatos EXIF para privacidad.

### 2. Comparador Visual Antes / Despues (ImageCompareModal)
- Divisor deslizable interactivo en tiempo real para examinar la fidelidad visual de la imagen optimizada frente a la original.
- Control de zoom del 50% al 300%.
- Calculo exacto del porcentaje de ahorro y tamano final en disco.

### 3. Editor Visual 9-Slice (NineSliceModal)
- Lienzo grafico interactivo con guias arrastrables para definir bordes `Top`, `Right`, `Bottom` y `Left`.
- Disenado para la creacion de sprites, botones y marcos escalables para motores de videojuegos (Unity, Godot, WebGL).

### 4. Texturas Power of Two (2^n POT)
- Ajusta y agrega padding transparente automaticamente a potencias de dos (256, 512, 1024, 2048...) para optimizacion en tarjetas graficas y videojuegos.

### 5. Ajustes Individuales por Imagen (ImageOverrideModal)
- Permite modificar calidad, formato, dimensiones o recorte de una imagen en particular sin alterar el perfil global del lote.

### 6. Seccionador de Imagenes en Partes Iguales (ImageSlicerModal)
- Division matematica de imagenes tanto vertical (columnas) como horizontalmente (filas).
- Previsualizacion grafica en tiempo real con cuadricula sobrepuesta y renderizado en lienzo interactivo.
- Gestion flexible de nombres: nombre general comun (prefijo base) y nombres particulares opcionales por pieza.
- Guardado individual o masivo en disco con resolucion completa a traves del motor Sharp y soporte de formatos PNG, WebP y JPEG.

### 7. Seccionador por Lote (Batch Slicer) (BatchSlicerModal)
- Procesamiento en paralelo de multiples imagenes seleccionadas aplicando la misma regla de cuadricula en un solo clic.
- Regla de nomenclatura inteligente por lote: conserva el nombre original de cada archivo como prefijo ([archivo]_01.png, [archivo]_02.png) o permite un prefijo comun.
- Selector de imagen de muestra para validar visualmente los cortes antes de procesar el lote completo.
- Exportacion directa de todas las piezas a la subcarpeta /slices/ con registro en el historial reversible.

---

## Como Iniciar

```bash
# Desde la raiz del proyecto:
npm run dev:pixel

# O ejecutando el script local:
cd apps/pixel
run.bat
```
