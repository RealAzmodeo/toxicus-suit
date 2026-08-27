# Manual Maestro de Arquitectura e Interoperabilidad: Ecosistema Toxicus

Bienvenido al **Estandar Oficial de Arquitectura, Diseno e Interoperabilidad de Toxicus Suite**. Este documento es la **Guia Unica de Verdad** para el desarrollo, diseno, desacoplamiento y expansion de todas las aplicaciones que componen la familia Toxicus.

Cualquier aplicacion existente o de nueva creacion dentro del ecosistema Toxicus **debe cumplir al 100%** con las reglas, tokens de diseno, contratos de datos y protocolos descritos en este manual.

---

## Indice General
1. [Filosofia del Ecosistema y Principios Rectores](#1-filosofia-del-ecosistema-y-principios-rectores)
2. [Arquitectura General y Mapa de Aplicaciones](#2-arquitectura-general-y-mapa-de-aplicaciones)
3. [Sistema de Diseno: Dark Vintage Laboratory (UI Bible)](#3-sistema-de-diseno-dark-vintage-laboratory-ui-bible)
4. [Protocolo de Interoperabilidad y Flujo Continuo (Seamless Pipeline)](#4-protocolo-de-interoperabilidad-y-flujo-continuo-seamless-pipeline)
5. [Motor Toxicus Brain y Wiki de Conocimiento Local](#5-motor-toxicus-brain-y-wiki-de-conocimiento-local)
6. [Libro de Historial Global Reversible (Audit & Undo)](#6-libro-de-historial-global-reversible-audit--undo)
7. [Resiliencia de Archivos en Windows (Safe Windows FS)](#7-resiliencia-de-archivos-en-windows-safe-windows-fs)
8. [Contratos de Datos y Esquemas JSON](#8-contratos-de-datos-y-esquemas-json)
9. [Plantilla Boilerplate para Crear una Nueva App Toxicus](#9-plantilla-boilerplate-para-crear-una-nueva-app-toxicus)

---

## 1. Filosofia del Ecosistema y Principios Rectores

### 1.1 De Monolito Sobrecargado a Ecosistema Federado
El ecosistema Toxicus abandona el modelo de "aplicacion gigante todo en uno" y adopta el modelo de **herramientas modulares de alta precision**:
- Cada aplicacion tiene una **unica responsabilidad bien delimitada**.
- Las aplicaciones no cargan dependencias que no necesitan (por ejemplo, el renombrador no carga el motor de PDF ni Puppeteer).
- Si una herramienta compleja (como el navegador o la IA) se detiene, las demas herramientas continuan funcionando con total normalidad.
- Los archivos viajan de una aplicacion a otra mediante el **Pase de Testigo (Handoff Protocol)** y la **Cadena de Acciones (Pipeline Actions)** con un solo clic.

### 1.2 Las 10 Reglas de Oro de Toxicus
1. **Identidad Visual Innegociable:** Todas las interfaces usan la paleta *Dark Vintage Laboratory* (`#11130E` / `#181B14`) con acento *Toxic Arsenic* (`#7FA028`).
2. **Cero Emojis:** Prohibido estrictamente el uso de caracteres emoji. La iconografia es 100% vectorial con la biblioteca **Lucide SVG**.
3. **Cero Dialogos Nativos:** Prohibido el uso de `alert()`, `prompt()` o `confirm()`. Se utilizan exclusivamente modales oscuros con desenfoque de fondo (*Dark Overlay Modals*).
4. **Toxic Arsenic Plano:** El color `#7FA028` se usa plano y nitido. Se prohiben halos fluorescentes difusos o resplandores excesivos. El texto sobre verde arsenico es siempre oscuro (`#0E1206`) y en negrita.
5. **Alineacion Horizontal de Chips y Badges:** Todos los chips de estado, variables, categorias y tipos se alinean en una sola linea horizontal (`align-items: center; gap: 4px;`).
6. **Secciones Plegables con Resumen Dinamico:** Toda seccion colapsable incluye resumen monospaciado de parametros cuando se encuentra cerrada.
7. **Pase de Testigo y Cadena Fluida:** Toda aplicacion debe implementar recepcion automatica de archivos (`ToxicusHandoffReceiver`) y botonera de acciones posteriores (`ToxicusPipelineActions`).
8. **Historial Reversible Obligatorio:** Toda operacion que modifique o cree archivos en disco debe registrarse en el libro contable unificado (`toxicus-suite-history.json`) para permitir su reversion (*Undo*).
9. **Resiliencia ante Bloqueos en Windows:** Toda operacion de sistema de archivos debe manejar codigos de error `EBUSY`, `EPERM` y `EACCES` mediante reintentos exponenciales y respaldo atomico.
10. **Persistencia Total del Estado:** Las aplicaciones deben recordar la ultima carpeta abierta, los ajustes seleccionados y el estado de la sesion de forma local.

---

## 2. Arquitectura General y Mapa de Aplicaciones

El ecosistema se organiza en un **Monorepo Modular**:
- `packages/toxicus-core`: Capa compartida (tokens de color, estilos CSS maestros, componentes React, utilidades de Windows FS, gestor de historial y motor Brain).
- `apps/`: Directorio que aloja cada una de las aplicaciones independientes.

```mermaid
graph TD
    Hub["[Icon: HardDrive] Toxicus Hub (Puerto 3000)<br/>Centro de Mando, Explorador, Brain Wiki & Historial"]
    
    FileOps["[Icon: Edit3] Toxicus FileOps (Puerto 3001)<br/>Batch Namer + Smart Sorter"]
    Pixel["[Icon: Zap] Toxicus Pixel (Puerto 3002)<br/>Size Reducer, 9-Slice & POT Texturas"]
    CleanAI["[Icon: Eraser] Toxicus Clean AI (Puerto 3005)<br/>Watermark Eraser + Inpainting IA"]
    PDFStudio["[Icon: FileSignature] Toxicus PDF Studio (Puerto 3003)<br/>Visor, Editor de Paginas & Firmas"]
    Harvester["[Icon: Globe] Toxicus Harvester (Puerto 3004)<br/>Extractor Universal Web con Login"]

    Hub --> FileOps
    Hub --> Pixel
    Hub --> CleanAI
    Hub --> PDFStudio
    Hub --> Harvester

    subgraph Core ["[Package] packages/toxicus-core (Capa Compartida)"]
        Tokens["[Tokens] Diseno & CSS Lab"]
        UIComponents["[UI Kit] Componentes Canonicos"]
        HistoryManager["[Ledger] Gestor de Historial & Undo"]
        BrainManager["[Brain] Indexador & Wiki Database"]
        FsUtils["[FS Engine] Safe Windows FS"]
        HandoffProtocol["[Protocol] Pase de Testigo & Pipeline"]
    end

    FileOps --- Core
    Pixel --- Core
    CleanAI --- Core
    PDFStudio --- Core
    Harvester --- Core
```

### Tabla de Aplicaciones Oficiales
| Aplicacion | Directorio | Puerto UI | Backend / Motor | Proposito Principal |
| :--- | :--- | :--- | :--- | :--- |
| **Toxicus Hub** | `apps/hub` | `3000` | Node.js Express (`:3010`) | Centro de mando, explorador de archivos, Brain Wiki y auditoria global. |
| **Toxicus FileOps** | `apps/fileops` | `3001` | Node.js Express (`:3011`) | Renombrador masivo con tokens dinamicos y clasificador por metadatos/IA. |
| **Toxicus Pixel** | `apps/pixel` | `3002` | Node.js + Sharp Workers (`:3012`) | Compresor de imagenes multihilo, editor 9-Slice y texturas POT. |
| **Toxicus PDF Studio** | `apps/pdf-studio` | `3003` | Node.js + PDF-Lib (`:3013`) | Visor, editor de paginas, formularios AcroForms y firmas digitales. |
| **Toxicus Harvester** | `apps/harvester` | `3004` | Node.js + Puppeteer (`:3014`) | Extractor web universal con login, multi-formato y resumenes de articulos. |
| **Toxicus Clean AI** | `apps/clean-ai` | `3005` | Node.js (`:3015`) + Python Daemon (`:5005`) | Limpiador inteligente de marcas de agua y firmas con IA aislada. |

---

## 3. Sistema de Diseno: Dark Vintage Laboratory (UI Bible)

Este sistema de diseno es exactamente identico al utilizado en **ComfyUI Toxicus Toolkit**.

### 3.1 Tokens Maestros de Color

```css
:root {
  /* Elevaciones de Superficie (Dark Vintage Laboratory) */
  --tox-bg-canvas: #11130E;        /* Fondo principal de aplicacion */
  --tox-surface-1: #181B14;        /* Tarjetas, paneles principales y barras */
  --tox-surface-2: #22261C;        /* Secciones secundarias y filas */
  --tox-surface-3: #2E3326;        /* Bordes sutiles y divisores */
  --tox-input-bg: #141C10;         /* Fondo de cajas de texto e inputs */
  --tox-input-border: #2E3A24;     /* Borde base de inputs */

  /* Acentos de Toxicus */
  --tox-accent: #7FA028;           /* Toxic Arsenic (Acento principal plano) */
  --tox-accent-hover: #8EB32D;     /* Toxic Arsenic Hover */
  --tox-accent-contrast: #0E1206;  /* Texto oscuro sobre acento verde */
  --tox-accent-soft: #2E3A14;      /* Fondo tenue verde para badges */

  /* Paleta Complementaria de Laboratorio */
  --tox-verdigris: #4B7D7E;        /* Azul Cobre / Datos & Metadatos */
  --tox-amber: #C66B27;            /* Ambar Vintage / Alertas & Audio */
  --tox-rust: #B84335;             /* Oxido / Errores & Conflictos */

  /* Tipografia y Textos */
  --tox-text-primary: #FAF6ED;     /* Titulos y texto principal */
  --tox-text-body: #D6CEBE;        /* Texto de lectura */
  --tox-text-muted: #787D6B;       /* Etiquetas, fechas y texto secundario */
}
```

### 3.2 Iconografia Oficial (Lucide SVG)
La suite utiliza exclusivamente iconos SVG de **Lucide React**. Queda terminantemente prohibido el uso de emojis en cualquier componente, boton, titulo o mensaje de estado.

| Concepto | Icono Lucide Oficial | Codigo JSX |
| :--- | :--- | :--- |
| **Explorador & Hub** | `HardDrive` | `<HardDrive className="w-4 h-4 text-[#7FA028]" />` |
| **Renombrar** | `Edit3` | `<Edit3 className="w-4 h-4 text-[#7FA028]" />` |
| **Organizar / Carpetas** | `FolderTree` | `<FolderTree className="w-4 h-4 text-[#7FA028]" />` |
| **Optimizar / Pixel** | `Zap` | `<Zap className="w-4 h-4 text-[#7FA028]" />` |
| **Limpieza IA** | `Eraser` | `<Eraser className="w-4 h-4 text-[#7FA028]" />` |
| **PDF & Firmas** | `FileSignature` | `<FileSignature className="w-4 h-4 text-[#7FA028]" />` |
| **Web & Extractor** | `Globe` | `<Globe className="w-4 h-4 text-[#7FA028]" />` |
| **Brain & Wiki** | `Brain` | `<Brain className="w-4 h-4 text-[#7FA028]" />` |
| **Camara EXIF** | `Camera` | `<Camera className="w-4 h-4 text-[#4B7D7E]" />` |
| **Audio ID3** | `Music` | `<Music className="w-4 h-4 text-[#C66B27]" />` |
| **Modelo ComfyUI** | `Bot` | `<Bot className="w-4 h-4 text-[#D99B26]" />` |

---

## 4. Protocolo de Interoperabilidad y Flujo Continuo (Seamless Pipeline)

### 4.1 La Cinta Transportadora de Toxicus
Cualquier accion finalizada en una herramienta debe permitir continuar el procesamiento en otra herramienta con 1 solo clic.

```mermaid
graph LR
    Harvester["[Icon: Globe] Harvester<br/>Descarga Universal"] -->|"1 Clic: Limpiar IA"| CleanAI["[Icon: Eraser] Clean AI<br/>Elimina Marcas"]
    CleanAI -->|"1 Clic: Optimizar"| Pixel["[Icon: Zap] Pixel<br/>Comprime & POT"]
    Pixel -->|"1 Clic: Renombrar"| FileOps["[Icon: Edit3] FileOps<br/>Organiza & Renombra"]
    FileOps -->|"1 Clic: Indexar"| Brain["[Icon: Brain] Toxicus Brain<br/>Guarda en Wiki"]
```

### 4.2 Componente `ToxicusPipelineActions`
Aparece automaticamente tras completar un lote de trabajo ofreciendo los siguientes pasos recomendados.

```jsx
import ToxicusPipelineActions from '../../../packages/toxicus-core/components/ToxicusPipelineActions';

// Ejemplo de integracion tras completar una operacion:
{isCompleted && (
  <ToxicusPipelineActions
    currentAppId="harvester"
    folderPath={destinationFolder}
    files={downloadedFilesList}
    title="Cadena de Procesamiento Posterior"
    subtitle="Envia los archivos descargados al siguiente paso con 1 clic"
  />
)}
```

### 4.3 Componente `ToxicusHandoffReceiver`
Banner superior que avisa a la aplicacion receptora de la llegada de archivos precargados:

```jsx
import ToxicusHandoffReceiver from '../../../packages/toxicus-core/components/ToxicusHandoffReceiver';

{receivedHandoff && (
  <ToxicusHandoffReceiver
    fileCount={receivedHandoff.count}
    folderPath={receivedHandoff.folder}
    actionLabel="Ejecutar Accion Inmediata"
    onAccept={handleStartProcessing}
    onDismiss={() => setReceivedHandoff(null)}
  />
)}
```

---

## 5. Motor Toxicus Brain y Wiki de Conocimiento Local

El motor **Toxicus Brain** (`packages/toxicus-core/brainManager.js`) almacena articulos, fuentes web, autores, resumenes y notas personales en `toxicus-brain-wiki.json`.

### 5.1 Estructura de un Articulo en Toxicus Brain
```json
{
  "id": "wiki_1787860900_abc12",
  "title": "Tutorial de Arquitectura de Texturas POT",
  "sourceUrl": "https://artstation.com/artwork/example",
  "domain": "artstation.com",
  "author": "Concept Artist",
  "description": "Guia de optimizacion de sprites y potencia de dos.",
  "summary": "Resumen automatico extraido durante el scrapeo...",
  "notes": "## Mis Notas Personales\n- Recordar aplicar 9-slice en botones.",
  "tags": ["Web Scrapes", "Design Assets"],
  "directory": "D:/Proyectos/Descargas/Artstation_Pack",
  "assets": [
    { "filename": "Image_001.png", "type": "image", "path": "D:/..." },
    { "filename": "Doc_01_Manual.pdf", "type": "document", "path": "D:/..." }
  ],
  "createdAt": "2026-08-27T22:30:00.000Z",
  "updatedAt": "2026-08-27T22:35:00.000Z"
}
```

---

## 6. Libro de Historial Global Reversible (Audit & Undo)

Todas las operaciones de renombrado, clasificacion, compresion o descarga registran un asiento en `toxicus-suite-history.json`.

### 6.1 Formato de Registro de Historial
```json
{
  "id": "hist_1787860207664_zagbp",
  "timestamp": "2026-08-27T21:50:07.664Z",
  "appName": "Toxicus FileOps",
  "type": "rename",
  "directory": "D:/Proyectos/Assets",
  "undone": false,
  "operations": [
    {
      "source": "D:/Proyectos/Assets/raw_001.png",
      "target": "D:/Proyectos/Assets/2026-08-27_Sprite_001.png"
    }
  ]
}
```

---

## 7. Resiliencia de Archivos en Windows (Safe Windows FS)

Para evitar bloqueos por parte del indexador de Windows o el Explorador de Archivos (`EBUSY` / `EPERM`), toda operacion de renombrado o movimiento utiliza `safeWindowsRename`:

```javascript
import { safeWindowsRename } from '../../packages/toxicus-core/fsUtils.js';

// Ejecuta hasta 5 reintentos con backoff exponencial y respaldo atomico
await safeWindowsRename(sourcePath, targetPath);
```

---

## 8. Contratos de Datos y Esquemas JSON

### 8.1 Esquema de Escaneo de Archivos (`/api/scan`)
```json
{
  "directory": "D:/Proyectos/Assets",
  "files": [
    {
      "name": "render_01.png",
      "fileName": "render_01.png",
      "baseName": "render_01",
      "ext": ".png",
      "size": 2450192,
      "modified": "2026-08-27T20:15:30.000Z",
      "isImage": true,
      "category": "Images",
      "absolutePath": "D:/Proyectos/Assets/render_01.png",
      "metadata": {
        "dimensions": "1920x1080",
        "cameraMake": "Canon",
        "cameraModel": "EOS R5",
        "comfyModel": "v1-5-pruned-emaonly.safetensors"
      }
    }
  ]
}
```

---

## 9. Plantilla Boilerplate para Crear una Nueva App Toxicus

Para crear una nueva aplicacion compatible con Toxicus en 5 minutos:

1. **Crear directorio:** `apps/nueva-app/`
2. **Crear `package.json`:**
```json
{
  "name": "toxicus-nueva-app",
  "version": "2.0.0",
  "type": "module",
  "scripts": {
    "dev:server": "node server.js",
    "dev:client": "vite --port 3006",
    "dev": "node server.js & vite --port 3006",
    "build": "vite build"
  },
  "dependencies": {
    "cors": "^2.8.5",
    "express": "^4.19.2",
    "lucide-react": "^0.395.0"
  },
  "devDependencies": {
    "@vitejs/plugin-react": "^4.3.1",
    "tailwindcss": "^4.3.3",
    "vite": "^5.3.1"
  }
}
```
3. **Importar estilos maestros en `src/index.css`:**
```css
@import "../../../packages/toxicus-core/toxicus_styles.css";
```
4. **Integrar componentes en `src/App.jsx`:**
```jsx
import React, { useState, useEffect } from 'react';
import { Sparkles } from 'lucide-react';
import ToxicusHandoffBar from '../../../packages/toxicus-core/components/ToxicusHandoffBar';
import ToxicusHandoffReceiver from '../../../packages/toxicus-core/components/ToxicusHandoffReceiver';
import ToxicusPipelineActions from '../../../packages/toxicus-core/components/ToxicusPipelineActions';

export default function App() {
  const [folderPath, setFolderPath] = useState('');
  return (
    <div className="min-h-screen bg-[#11130E] text-[#D6CEBE]">
      {/* Contenido de la aplicacion */}
    </div>
  );
}
```
5. **Crear `run.bat`:**
```bat
@echo off
title Toxicus Nueva App
start cmd /k "node server.js"
start cmd /k "npx vite --port 3006"
timeout /t 2 >nul
start http://localhost:3006
```
