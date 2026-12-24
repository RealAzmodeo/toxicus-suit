# Toxicus Suite

> **Ecosistema Modular de Herramientas de Alto Rendimiento para Gestion de Archivos, Optimizacion Grafica, Automatizacion Web y Base de Conocimiento Local.**
> Disenado bajo el estandar visual y arquitectonico **Dark Vintage Laboratory** de **ComfyUI Toxicus Toolkit**.

---

## Indice
1. [Vision General](#vision-general)
2. [Ecosistema de Aplicaciones](#ecosistema-de-aplicaciones)
3. [Flujo Continuo en Cadena (Seamless Pipeline)](#flujo-continuo-en-cadena-seamless-pipeline)
4. [Inicio Rapido](#inicio-rapido)
5. [Estructura del Proyecto](#estructura-del-proyecto)
6. [Reglas de Diseno y Estandares](#reglas-de-diseno-y-estandares)
7. [Documentacion y Manuales](#documentacion-y-manuales)

---

## Vision General

Toxicus Suite es un conjunto de herramientas de escritorio independientes, ligeras e interoperables entre si. Sustituye las aplicaciones monolíticas pesadas por una **cadena de montaje modular** donde cada programa realiza una tarea especifica a maxima velocidad y permite transferir lotes de archivos con un solo clic.

---

## Ecosistema de Aplicaciones

| Aplicacion | Directorio | Puerto UI | Backend | Descripcion |
| :--- | :--- | :--- | :--- | :--- |
| **Toxicus Hub** | `apps/hub` | `http://localhost:3000` | Puerto `3010` | Centro de mando maestro, explorador de archivos, Wiki de conocimiento (Toxicus Brain) y auditoria global de historial. |
| **Toxicus FileOps** | `apps/fileops` | `http://localhost:3001` | Puerto `3011` | Renombrador masivo por lotes con tokens dinamicos (`{date}`, `{camera}`, `{model}`, `{artist}`), Regex y clasificador inteligente de archivos. |
| **Toxicus Pixel** | `apps/pixel` | `http://localhost:3002` | Puerto `3012` | Optimizador y compresor de imagenes multihilo con Sharp, comparador antes/despues, editor visual 9-Slice y texturas Power of Two (POT). |
| **Toxicus PDF Studio** | `apps/pdf-studio` | `http://localhost:3003` | Puerto `3013` | Visor integral de documentos PDF, organizador de paginas, editor de formularios AcroForms interactivos y panel de firmas digitales. |
| **Toxicus Harvester** | `apps/harvester` | `http://localhost:3004` | Puerto `3014` | Extractor web universal con inicio de sesion persistente para cualquier sitio web, descarga multi-activo y generacion de resumenes de articulos. |
| **Toxicus Clean AI** | `apps/clean-ai` | `http://localhost:3005` | Puerto `3015` / `5005` | Limpiador inteligente de marcas de agua, firmas y texto con motor de IA inpainting aislado. |

---

## Flujo Continuo en Cadena (Seamless Pipeline)

Las herramientas estan conectadas entre si para formar una cadena de procesamiento automatizada sin necesidad de guardar y buscar archivos manualmente:

```mermaid
graph LR
    Harvester["[Icon: Globe] Harvester<br/>Descarga Web Universal"]
    CleanAI["[Icon: Eraser] Clean AI<br/>Limpia Marcas con IA"]
    Pixel["[Icon: Zap] Pixel<br/>Comprime & Texturas POT"]
    FileOps["[Icon: Edit3] FileOps<br/>Renombra & Clasifica"]
    Brain["[Icon: Brain] Toxicus Brain<br/>Indexa en Wiki Local"]

    Harvester -->|"1 Clic: Limpiar con IA"| CleanAI
    Harvester -->|"1 Clic: Indexar en Brain"| Brain
    CleanAI -->|"1 Clic: Optimizar Peso"| Pixel
    Pixel -->|"1 Clic: Renombrar & Ordenar"| FileOps
    FileOps -->|"1 Clic: Ver en Hub"| Brain
```

---

## Inicio Rapido

### Opcion 1: Lanzador Maestro Interactivo (Recomendado)
Haz doble clic en `run-all.bat` en la raiz del proyecto para seleccionar si deseas arrancar **todo el ecosistema** o **una aplicacion especifica**.

### Opcion 2: Comandos NPM
Para iniciar cualquier aplicacion desde la terminal:

```bash
# Iniciar Centro de Mando (Hub)
npm run dev:hub

# Iniciar Renombrador & Clasificador (FileOps)
npm run dev:fileops

# Iniciar Compresor & Optimizador (Pixel)
npm run dev:pixel

# Iniciar Taller de PDF (PDF Studio)
npm run dev:pdf

# Iniciar Extractor Web Universal (Harvester)
npm run dev:harvester

# Iniciar Limpiador de Marcas con IA (Clean AI)
npm run dev:clean-ai
```

---

## Estructura del Proyecto

```text
toxicus-suit/
├── apps/
│   ├── hub/            # Centro de Mando, Explorador, Brain Wiki e Historial
│   ├── fileops/        # Batch Namer con Tokens & Smart Sorter
│   ├── pixel/          # Compresor Multihilo Sharp, 9-Slice & POT
│   ├── pdf-studio/     # Visor PDF, AcroForms & Firmas Digitales
│   ├── harvester/      # Extractor Universal Web & Multi-Activo
│   └── clean-ai/       # Limpiador de Marcas de Agua con Inpainting IA
├── packages/
│   └── toxicus-core/   # Tokens de diseno, CSS maestro, UI Kit y utilidades FS
├── MANUAL_ARQUITECTURA_TOXICUS.md # Guia maestra oficial de arquitectura
├── README.md           # Este documento
├── run-all.bat         # Script interactivo de arranque general
└── package.json        # Configuracion general del monorepo
```

---

## Reglas de Diseno y Estandares

El proyecto sigue estrictamente las directrices de **ComfyUI Toxicus Toolkit**:
- **Paleta Dark Vintage Laboratory:** Fondo de lienzo `#11130E`, tarjetas `#181B14`, inputs `#141C10` y acento verde arsenico `#7FA028`.
- **Cero Emojis:** Toda la iconografia se implementa con vectores **Lucide SVG**.
- **Cero Dialogos Nativos:** Los avisos se realizan mediante modales oscuros con desenfoque de fondo.
- **Historial Reversible:** Toda modificacion en disco se registra para permitir la funcion **Deshacer (Undo)**.

---

## Documentacion y Manuales

- [Manual Maestro de Arquitectura (MANUAL_ARQUITECTURA_TOXICUS.md)](MANUAL_ARQUITECTURA_TOXICUS.md)
- [Documentacion de toxicus-core](packages/toxicus-core/README.md)
- [Manual de Toxicus Hub](apps/hub/README.md)
- [Manual de Toxicus FileOps](apps/fileops/README.md)
- [Manual de Toxicus Pixel](apps/pixel/README.md)
- [Manual de Toxicus PDF Studio](apps/pdf-studio/README.md)
- [Manual de Toxicus Harvester](apps/harvester/README.md)
- [Manual de Toxicus Clean AI](apps/clean-ai/README.md)
