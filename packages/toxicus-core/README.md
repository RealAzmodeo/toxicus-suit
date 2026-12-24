# toxicus-core

> **Capa compartida de diseno, utilidades de sistema de archivos, ledger de historial y motor de conocimiento para el ecosistema Toxicus Suite.**

---

## Modulos Disponibles

### 1. Tokens de Diseno (`toxicus_tokens.js`)
Exporta la paleta de colores oficial *Dark Vintage Laboratory*, elevaciones y el registro de puertos de las aplicaciones:

```javascript
import { TOXICUS_COLORS, APPS_REGISTRY } from './toxicus_tokens.js';

console.log(TOXICUS_COLORS.accent); // #7FA028 (Toxic Arsenic)
console.log(TOXICUS_COLORS.bgCanvas); // #11130E
```

### 2. Estilos Maestros (`toxicus_styles.css`)
Hoja de estilos CSS que define las variables globales, tipografia monospaciada y clases canónicas de Toxicus:

```css
@import "../../../packages/toxicus-core/toxicus_styles.css";
```

### 3. Componentes React Canonicos (`components/`)
- `ToxicusSegmentedSwitch.jsx`: Selector de pestanas o modos de alta precision.
- `ToxicusSlider.jsx`: Control deslizante con barra de progreso y lectura numerica.
- `ToxicusToggle.jsx`: Interruptor de palanca para opciones booleanas.
- `ToxicusBadge.jsx`: Etiquetas de estado (`toxic`, `verdigris`, `amber`, `danger`, `muted`).
- `ToxicusModal.jsx`: Ventana modal oscura con desenfoque de fondo.
- `ToxicusHandoffBar.jsx`: Botonera de pase de testigo para enviar archivos a otra app.
- `ToxicusHandoffReceiver.jsx`: Banner de notificacion para recibir archivos precargados.
- `ToxicusPipelineActions.jsx`: Barra de siguientes pasos para flujo continuo en cadena.

### 4. Utilidades de Sistema de Archivos (`fsUtils.js`)
- `safeWindowsRename(source, target)`: Renombrado seguro con reintentos para evitar bloqueos por `EBUSY` / `EPERM` en Windows.
- `scanDirectorySafe(dir)`: Escaneo recursivo y extraccion de metadatos (dimensiones, camara EXIF, ID3 de audio, ComfyUI).

### 5. Gestor de Historial Reversible (`historyManager.js`)
- `addHistoryRecord(record)`: Anade una operacion al libro contable unificado `toxicus-suite-history.json`.
- `getHistory()`: Devuelve todos los registros cronologicos.
- `undoHistoryRecord(id)`: Revierte operaciones de renombrado o clasificacion restaurando los nombres y ubicaciones originales.

### 6. Motor Toxicus Brain (`brainManager.js`)
- `indexArticleToBrain(article)`: Guarda articulos web, resumenes, metadatos y listas de archivos en `toxicus-brain-wiki.json`.
- `saveBrainNotes(id, notes)`: Guarda notas personales en formato Markdown asociadas a cada tema.
- `searchBrain(query)`: Buscador en tiempo real por palabras clave, titulos, autores o dominios.
