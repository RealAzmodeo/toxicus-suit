/**
 * Toxicus Design Tokens (Dark Vintage Laboratory & Toxic Arsenic)
 * Single Source of Truth for all Toxicus Ecosystem Applications
 */

export const TOXICUS_TOKENS = {
  // Surface Elevations
  CANVAS_BG: '#11130E',
  SURFACE_DIM: '#181B14',
  SURFACE: '#22261C',
  SURFACE_CONTAINER: '#11180E',
  SURFACE_INPUT: '#141C10',
  SURFACE_INPUT_BORDER: '#2E3A24',
  SURFACE_CONTAINER_HIGH: '#1F2718',
  SURFACE_CONTAINER_HIGHEST: '#2E3326',
  SURFACE_BRIGHT: '#364528',

  // Master Toxic Accent
  TOXIC_ACCENT: '#7FA028',
  TOXIC_ACCENT_HOVER: '#8EB32D',
  TOXIC_DARK_TEXT: '#0E1206',

  // Semantic Accents
  ACCENT_VERDIGRIS: '#4B7D7E', // Images / Proxies
  ACCENT_AMBER: '#C66B27',     // Models / Warnings
  ACCENT_RED: '#B84335',       // Destructive / Errors
  ACCENT_OCHRE: '#D99B26',     // Prompt / Text
  ACCENT_MINT: '#A6C758',      // Code / Numbers / Telemetry

  // Typography
  TEXT_PRIMARY: '#FAF6ED',     // High contrast headings
  TEXT_CREAM: '#D6CEBE',       // Body labels
  TEXT_MUTED: '#787D6B',       // Muted slate
  TEXT_CODE: '#A6C758',        // Monospace code
  OUTLINE_STROKE: '#2E3326'
};

export const APPS_REGISTRY = [
  { id: 'hub', name: 'Toxicus Hub', port: 3000, desc: 'Centro de Mando, Explorador & Historial' },
  { id: 'fileops', name: 'Toxicus FileOps', port: 3001, desc: 'Renombrador y Clasificador Inteligente' },
  { id: 'pixel', name: 'Toxicus Pixel', port: 3002, desc: 'Compresor y Optimizador de Imágenes' },
  { id: 'pdf', name: 'Toxicus PDF Studio', port: 3003, desc: 'Visor, Editor y Firmas de PDF' },
  { id: 'harvester', name: 'Toxicus Harvester', port: 3004, desc: 'Extractor Web & Redes Sociales' },
  { id: 'clean-ai', name: 'Toxicus Clean AI', port: 3005, daemonPort: 5005, desc: 'Limpiador de Marcas de Agua con IA' }
];
