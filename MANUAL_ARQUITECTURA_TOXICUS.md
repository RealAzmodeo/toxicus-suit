# Manual Maestro de Arquitectura e Interoperabilidad: Ecosistema Toxicus

Bienvenido al **Estándar Oficial de Arquitectura, Diseño e Interoperabilidad de Toxicus Suite**. Este documento es la **Guía Única de Verdad** para el desarrollo, diseño, desacoplamiento y expansión de todas las aplicaciones que componen la familia Toxicus.

Cualquier aplicación existente o de nueva creación dentro del ecosistema Toxicus **debe cumplir al 100%** con las reglas, tokens de diseño, contratos de datos y protocolos descritos en este manual.

---

## 🧭 Índice General
1. [Filosofía del Ecosistema y Principios Rectores](#1-filosofía-del-ecosistema-y-principios-rectores)
2. [Arquitectura General y Mapa de Aplicaciones](#2-arquitectura-general-y-mapa-de-aplicaciones)
3. [Sistema de Diseño: Dark Vintage Laboratory (UI Bible)](#3-sistema-de-diseño-dark-vintage-laboratory-ui-bible)
4. [Protocolo de Interoperabilidad (Pase de Testigo)](#4-protocolo-de-interoperabilidad-pase-de-testigo)
5. [Libro de Historial Global Reversible (Audit & Undo)](#5-libro-de-historial-global-reversible-audit--undo)
6. [Resiliencia de Archivos en Windows (Safe Windows FS)](#6-resiliencia-de-archivos-en-windows-safe-windows-fs)
7. [Contratos de Datos y Esquemas JSON](#7-contratos-de-datos-y-esquemas-json)
8. [Plantilla Boilerplate para Crear una Nueva App Toxicus](#8-plantilla-boilerplate-para-crear-una-nueva-app-toxicus)

---

## 1. Filosofía del Ecosistema y Principios Rectores

### 1.1 De Monolito Sobrecargado a Ecosistema Federado
El ecosistema Toxicus abandona el modelo de "aplicación gigante todo en uno" y adopta el modelo de **herramientas modulares de alta precisión**:
- Cada aplicación tiene una **única responsabilidad bien delimitada**.
- Las aplicaciones no cargan dependencias que no necesitan (por ejemplo, el renombrador no carga el motor de PDF ni Puppeteer).
- Si una herramienta compleja (como el navegador o la IA) se detiene, las demás herramientas continúan funcionando con total normalidad.

### 1.2 Las 10 Reglas de Oro de Toxicus
1. **Identidad Visual Innegociable:** Todas las interfaces usan la paleta *Dark Vintage Laboratory* (`#11130E` / `#181B14`) con acento *Toxic Arsenic* (`#7FA028`).
2. **Cero Emojis:** Prohibido el uso de caracteres emoji. La iconografía es 100% vectorial con la biblioteca **Lucide SVG**.
3. **Cero Diálogos Nativos:** Prohibido el uso de `alert()`, `prompt()` o `confirm()`. Se utilizan exclusivamente modales oscuros con desenfoque de fondo (*Dark Overlay Modals*).
4. **Toxic Arsenic Plano:** El color `#7FA028` se usa plano y nítido. Se prohíben halos fluorescentes difusos o resplandores excesivos. El texto sobre verde arsénico es siempre oscuro (`#0E1206`) y en negrita.
5. **Alineación Horizontal de Chips y Badges:** Todos los chips de estado, variables, categorías y tipos se alinean en una sola línea horizontal (`align-items: center; gap: 4px;`).
6. **Secciones Plegables con Resumen Dinámico:** Toda sección colapsable incluye resumen monospaciado de parámetros cuando se encuentra cerrada.
7. **Pase de Testigo Fluido:** Toda aplicación debe ser capaz de recibir y enviar carpetas y listas de archivos hacia otras apps mediante URL o argumentos de inicio.
8. **Historial Reversible Obligatorio:** Toda operación que modifique o cree archivos en disco debe registrarse en el libro contable unificado (`toxicus-suite-history.json`) para permitir su reversión (*Undo*).
9. **Resiliencia ante Bloqueos en Windows:** Toda operación de sistema de archivos debe manejar códigos de error `EBUSY`, `EPERM` y `EACCES` mediante reintentos exponenciales y respaldo atómico.
10. **Persistencia Total del Estado:** Las aplicaciones deben recordar la última carpeta abierta, los ajustes seleccionados y el tema de color en `localStorage` o configuración local.

---

## 2. Arquitectura General y Mapa de Aplicaciones

El ecosistema se organiza en un **Monorepo Modular**:
- `packages/toxicus-core`: Capa compartida (tokens de color, estilos CSS maestros, componentes React, utilidades de Windows FS y gestor de historial).
- `apps/`: Directorio que aloja cada una de las aplicaciones independientes.

```mermaid
graph TD
    Hub["🧭 Toxicus Hub (Puerto 3000)<br/>Panel de Mando, Explorador & Historial Global"]
    
    FileOps["📁 Toxicus FileOps (Puerto 3001)<br/>Batch Namer + Smart Sorter"]
    Pixel["⚡ Toxicus Pixel (Puerto 3002)<br/>Size Reducer & Compresor Multihilo"]
    CleanAI["✨ Toxicus Clean AI (Puerto 3005)<br/>Watermark Eraser + Inpainting IA"]
    PDFStudio["📄 Toxicus PDF Studio (Puerto 3003)<br/>Visor, Editor de Páginas & Firmas"]
    Harvester["🌐 Toxicus Harvester (Puerto 3004)<br/>Extractor y Descargador Web"]

    Hub --> FileOps
    Hub --> Pixel
    Hub --> CleanAI
    Hub --> PDFStudio
    Hub --> Harvester

    subgraph Core ["📦 packages/toxicus-core (Capa Compartida)"]
        Tokens["🎨 Tokens de Diseño & CSS"]
        UIComponents["🧩 UI Kit Canónico"]
        HistoryManager["📜 Gestor de Historial & Undo"]
        FsUtils["🛡️ Safe Windows FS (EBUSY Safe)"]
        HandoffProtocol["🔄 Protocolo de Pase de Testigo"]
    end

    FileOps --- Core
    Pixel --- Core
    CleanAI --- Core
    PDFStudio --- Core
    Harvester --- Core
```

### Tabla de Aplicaciones Oficiales
| Aplicación | Directorio | Puerto UI | Backend / Motor | Propósito Principal |
| :--- | :--- | :--- | :--- | :--- |
| **Toxicus Hub** | `apps/hub` | `3000` | Node.js Express | Centro de mando, explorador, historial global y lanzador. |
| **Toxicus FileOps** | `apps/fileops` | `3001` | Node.js Express | Renombrador masivo y clasificador inteligente de archivos. |
| **Toxicus Pixel** | `apps/pixel` | `3002` | Node.js + Sharp + Workers | Compresor de imágenes multihilo y optimizador gráfico. |
| **Toxicus PDF Studio** | `apps/pdf-studio` | `3003` | Node.js + PDF-Lib + PDF.js | Visor, editor de páginas, conversión y panel de firmas. |
| **Toxicus Harvester** | `apps/harvester` | `3004` | Node.js + Puppeteer | Extractor automatizado de contenido web e Instagram. |
| **Toxicus Clean AI** | `apps/clean-ai` | `3005` | Node.js + Python Daemon (`5005`) | Limpiador inteligente de marcas de agua con IA. |

---

## 3. Sistema de Diseño: Dark Vintage Laboratory (UI Bible)

Este sistema de diseño es exactamente idéntico al utilizado en **ComfyUI Toxicus Toolkit**.

### 3.1 Tokens Maestros de Color

```css
:root {
  /* Elevaciones de Superficie (Dark Vintage Laboratory) */
  --canvas-bg: #11130E;               /* Fondo principal de pantalla / canvas */
  --node-bg-primary: #181B14;         /* Fondo de ventanas y paneles base */
  --node-bg-surface: #22261C;         /* Tarjetas de módulos y filas */
  --node-bg-sunken: #11180E;          /* Pozos hundidos y zonas de preview */
  --input-bg: #141C10;                /* Fondo verde laboratorio de inputs */
  --input-border: #2E3A24;           /* Borde olivo sutil de inputs */
  --node-border-default: #2E3326;     /* Líneas divisorias y bordes de 1px */
  --node-border-focused: #7FA028;     /* Borde enfocado / activo */

  /* Acento Maestro Primario */
  --toxic-accent: #7FA028;            /* Verde Arsénico Primario */
  --toxic-accent-hover: #8EB32D;      /* Estado hover de acento */
  --toxic-dark-text: #0E1206;         /* Texto oscuro de máximo contraste sobre verde */

  /* Acentos de Datos y Badges */
  --accent-verdigris: #4B7D7E;        /* Cardenillo / Boticario (Imágenes / Enlaces) */
  --accent-amber: #C66B27;            /* Ámbar Oxidado (Modelos / Advertencias) */
  --accent-red: #B84335;              /* Rojo Oxidado (Errores / Destructivo) */
  --accent-ochre: #D99B26;            /* Ocre Cálido (Texto / Prompt) */

  /* Tipografía */
  --text-heading: #FAF6ED;            /* Marfil Nítido (Títulos principales) */
  --text-body: #D6CEBE;               /* Crema Vintage (Texto normal) */
  --text-muted: #787D6B;              /* Gris Pizarra Olivo (Textos secundarios) */
  --text-code: #A6C758;               /* Monospaciado (Rutas, tamaños, códigos) */
}
```

### 3.2 Componentes Canónicos del UI Kit
1. **Botón Primario (`.toxic-btn-primary`):**
   - Fondo: `#7FA028` (Toxic Arsenic).
   - Texto: `#0E1206` (Oscuro, `font-weight: 800`).
   - Sin halos de luz ni sombras difusas.
2. **Interruptor de Modos / Píldora (`.toxic-segment-switch`):**
   - Pista contenedora: `#181B14` con borde `1px solid #2E3326`.
   - Opción inactiva: `#22261C` con texto `#787D6B`.
   - Opción activa: `#7FA028` con texto `#0E1206` y `font-weight: 800`.
3. **Control Deslizante con Riel y Badge (`.toxic-track-slider`):**
   - Fila 1: Etiqueta en `#787D6B` en mayúsculas pequeñas.
   - Fila 2: Riel con relleno `#7FA028` y caja numérica monospaciada en el extremo derecho. Al hacer clic se abre el modal numérico; al arrastrar ajusta el valor en vivo.
4. **Badges de Categoría y Metadatos:**
   - `[VAR]`: Fondo `#2E3A14`, Borde `#7FA028`, Texto `#C2E26E`.
   - `[NODE]`: Fondo `#1A2F30`, Borde `#4B7D7E`, Texto `#7EC2C4`.
   - `[DANGER]`: Fondo `#381614`, Borde `#B84335`, Texto `#F28D80`.
   - `[WARNING]`: Fondo `#382313`, Borde `#C66B27`, Texto `#F0A162`.

---

## 4. Protocolo de Interoperabilidad (Pase de Testigo)

Las aplicaciones de Toxicus nunca están aisladas: cooperan pasándose el contexto de trabajo con un clic.

### 4.1 Protocolo de Entrada por URL / Argumentos
Cualquier app de Toxicus acepta parámetros estándar al iniciarse o al recibir una petición web:
```text
http://localhost:[PUERTO]/?folder=[RUTA_ABSOLUTA]&files=[LISTA_SEPARADA_POR_COMAS]&action=[ACCION_OPCIONAL]
```

**Ejemplo real:**
- Desde el **Hub**, el usuario selecciona 3 imágenes y hace clic en *"Enviar a Toxicus Pixel"*:
  `http://localhost:3002/?folder=D:/Fotos/Proyectos&files=render_01.png,render_02.png&action=compress`
- **Toxicus Pixel** arranca o navega a esa URL, fija automáticamente la carpeta `D:/Fotos/Proyectos`, marca los dos archivos indicados y preconfigura el panel de compresión.

### 4.2 Menú de Handoff Unificado (Componente `ToxicusHandoffBar`)
Todas las aplicaciones incluyen en su barra de herramientas el menú desplegable *"Abrir en otra herramienta Toxicus..."*:
- 📁 Abrir en **Toxicus FileOps** (para renombrar o mover).
- ⚡ Abrir en **Toxicus Pixel** (para comprimir o redimensionar).
- ✨ Abrir en **Toxicus Clean AI** (para quitar marcas de agua).
- 📄 Abrir en **Toxicus PDF Studio** (si contiene documentos PDF).
- 🌐 Abrir en **Toxicus Harvester** (para descargar recursos asociados).

---

## 5. Libro de Historial Global Reversible (Audit & Undo)

Toda modificación en el disco duro se registra de forma obligatoria en el archivo único:
`C:\Users\Germán\.gemini\antigravity\toxicus-suite-history.json`

### 5.1 Estructura Estándar de un Registro de Historial
```json
{
  "id": "rename_1740685000_a8f9d",
  "appName": "Toxicus FileOps",
  "type": "rename",
  "timestamp": "2026-08-27T21:50:00.000Z",
  "directory": "D:/Fotos/Vacaciones",
  "operations": [
    {
      "source": "D:/Fotos/Vacaciones/IMG_001.JPG",
      "target": "D:/Fotos/Vacaciones/Playa_001.JPG",
      "oldName": "IMG_001.JPG",
      "newName": "Playa_001.JPG"
    }
  ],
  "settings": { "prefix": "Playa_", "padding": 3 },
  "undone": false
}
```

### 5.2 Tipos de Operaciones Soportadas para Deshacer (Undo)
- **`rename`:** Vuelve a colocar los nombres originales en orden inverso (mediante puente temporal `.tmp` para evitar colisiones).
- **`compress`:** Si se guardó en subcarpeta `compressed/`, elimina los comprimidos; si fue sobreescritura con backup, restaura desde `.originals/`.
- **`sort`:** Devuelve los archivos movidos a sus carpetas de origen.
- **`watermark_cleaner`:** Elimina las imágenes limpiadas generadas en la subcarpeta `Limpias_Sin_Marcas/`.
- **`pdf_edit`:** Restaura la versión previa del PDF si existe respaldo.

---

## 6. Resiliencia de Archivos en Windows (Safe Windows FS)

En sistemas Windows, los archivos pueden quedar temporalmente bloqueados por indexadores de búsqueda, antivirus o el explorador (`EBUSY`, `EPERM`, `EACCES`).

Todas las aplicaciones deben utilizar la función canónica `safeWindowsRename` o `safeWindowsMove` del paquete compartido `toxicus-core`:

```javascript
// toxicus-core/fsUtils.js
export async function safeWindowsRename(src, dest, maxRetries = 5, delayMs = 150) {
  const destDir = path.dirname(dest);
  if (!fs.existsSync(destDir)) {
    fs.mkdirSync(destDir, { recursive: true });
  }

  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      await fs.promises.rename(src, dest);
      return true;
    } catch (err) {
      if ((err.code === 'EBUSY' || err.code === 'EPERM' || err.code === 'EACCES') && attempt < maxRetries) {
        await new Promise(r => setTimeout(r, delayMs * attempt));
        continue;
      }
      // Respaldo atómico: Copiar + Eliminar
      try {
        await fs.promises.copyFile(src, dest);
        await new Promise(r => setTimeout(r, 100));
        await fs.promises.unlink(src).catch(() => {});
        return true;
      } catch (copyErr) {
        if (attempt === maxRetries) throw err;
        await new Promise(r => setTimeout(r, delayMs * attempt));
      }
    }
  }
  return false;
}
```

---

## 7. Contratos de Datos y Esquemas JSON

### 7.1 Esquema de Escaneo de Archivos (`/api/scan`)
```json
{
  "directory": "D:/Proyectos/Fotos",
  "files": [
    {
      "name": "subcarpeta/imagen.png",
      "fileName": "imagen.png",
      "baseName": "imagen",
      "ext": ".png",
      "size": 2458900,
      "modified": "2026-08-27T18:20:00.000Z",
      "category": "Images",
      "absolutePath": "D:/Proyectos/Fotos/subcarpeta/imagen.png",
      "isImage": true,
      "metadata": {
        "dimensions": "1920x1080",
        "cameraMake": "Sony",
        "cameraModel": "ILCE-7M4",
        "comfyModel": "sd_xl_base_1.0"
      }
    }
  ]
}
```

---

## 8. Plantilla Boilerplate para Crear una Nueva App Toxicus

Cuando vayas a crear una nueva aplicación (ejemplo: `Toxicus AudioLab` o `Toxicus MetadataFixer`), sigue estos **4 pasos exactos**:

### Paso 1: Crear la estructura de carpetas
```text
apps/toxicus-nueva-app/
├── package.json
├── vite.config.js
├── server.js
├── run.bat
├── index.html
└── src/
    ├── main.jsx
    ├── App.jsx
    └── index.css
```

### Paso 2: Configurar `package.json`
```json
{
  "name": "toxicus-nueva-app",
  "version": "1.0.0",
  "type": "module",
  "description": "Nueva Herramienta Toxicus Ecosistema",
  "scripts": {
    "dev:server": "node server.js",
    "dev:client": "vite",
    "dev": "node server.js & vite",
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

### Paso 3: Configurar el Header Estándar de Laboratorio en `App.jsx`
```jsx
import React, { useState, useEffect } from 'react';
import { HardDrive, Sparkles, Folder, ArrowRight } from 'lucide-react';

export default function App() {
  const [folderPath, setFolderPath] = useState('');
  
  // 1. Escuchar parámetros de URL para Handoff (Pase de Testigo)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const initialFolder = params.get('folder');
    if (initialFolder) {
      setFolderPath(initialFolder);
    }
  }, []);

  return (
    <div className="min-h-screen bg-[#11130E] text-[#D6CEBE] flex flex-col font-sans">
      {/* Header Canónico Toxicus Dark Lab */}
      <header className="sticky top-0 z-40 bg-[#181B14] border-b border-[#2E3326] px-6 py-4">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[#22261C] border border-[#2E3326] flex items-center justify-center">
              <Sparkles className="w-5 h-5 text-[#7FA028]" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="font-extrabold text-lg text-[#FAF6ED] tracking-tight">Toxicus Nueva App</h1>
                <span className="px-2 py-0.5 rounded-full bg-[#2E3A14] border border-[#7FA028] text-[#7FA028] font-mono text-[9px] font-bold uppercase">
                  ECOSYSTEM v2.0
                </span>
              </div>
              <span className="text-[11px] text-[#787D6B] font-mono uppercase tracking-wider">
                Módulo Especializado Toxicus
              </span>
            </div>
          </div>
          {/* Selector de Carpeta */}
          <div className="flex items-center gap-2">
            <input 
              type="text" 
              value={folderPath} 
              onChange={(e) => setFolderPath(e.target.value)}
              className="bg-[#141C10] border border-[#2E3A24] text-[#FAF6ED] px-3 py-2 rounded-xl text-xs font-mono w-96 focus:outline-none focus:border-[#7FA028]"
              placeholder="Ruta de la carpeta de trabajo..."
            />
          </div>
        </div>
      </header>

      {/* Contenido Principal del Módulo */}
      <main className="max-w-7xl mx-auto w-full p-6 flex-1">
        <div className="bg-[#181B14] border border-[#2E3326] rounded-2xl p-6 shadow-xl">
          <h2 className="text-[#FAF6ED] font-bold text-base mb-2">Área de Trabajo</h2>
          <p className="text-xs text-[#787D6B]">Controles específicos de la nueva aplicación...</p>
        </div>
      </main>
    </div>
  );
}
```

### Paso 4: Crear el archivo de inicio `run.bat`
```bat
@echo off
title Toxicus Nueva App
echo ========================================================
echo   Iniciando Toxicus Nueva App - Dark Vintage Lab
echo ========================================================
start cmd /k "node server.js"
start cmd /k "npx vite --port [PUERTO_ASIGNADO]"
start http://localhost:[PUERTO_ASIGNADO]
```

---

## 9. Conclusión y Compromiso de Calidad

Siguiendo este manual garantizamos:
1. **Velocidad extrema:** Cada app carga en menos de 1 segundo sin consumir memoria innecesaria.
2. **Coherencia total:** La misma experiencia de usuario, mismos colores y mismos atajos en todo el ecosistema.
3. **Cero pérdida de datos:** Seguridad total en disco con historial reversible y protección ante archivos bloqueados en Windows.
4. **Crecimiento escalable:** Cualquier nueva idea se convierte en una app lista para producción en minutos.
