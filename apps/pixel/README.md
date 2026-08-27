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

---

## Como Iniciar

```bash
# Desde la raiz del proyecto:
npm run dev:pixel

# O ejecutando el script local:
cd apps/pixel
run.bat
```
