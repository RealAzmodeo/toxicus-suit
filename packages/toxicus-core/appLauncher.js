import path from 'path';
import { spawn } from 'child_process';
import http from 'http';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '../..');

export const APPS_CONFIG = {
  hub: { id: 'hub', dir: 'apps/hub', uiPort: 3000, apiPort: 3010, name: 'Toxicus Hub' },
  fileops: { id: 'fileops', dir: 'apps/fileops', uiPort: 3001, apiPort: 3011, name: 'Toxicus FileOps' },
  pixel: { id: 'pixel', dir: 'apps/pixel', uiPort: 3002, apiPort: 3012, name: 'Toxicus Pixel' },
  pdf: { id: 'pdf', dir: 'apps/pdf-studio', uiPort: 3003, apiPort: 3013, name: 'Toxicus PDF Studio' },
  harvester: { id: 'harvester', dir: 'apps/harvester', uiPort: 3004, apiPort: 3014, name: 'Toxicus Harvester' },
  'clean-ai': { id: 'clean-ai', dir: 'apps/clean-ai', uiPort: 3005, apiPort: 3015, name: 'Toxicus Clean AI' }
};

// Check if a port is actively responding to HTTP requests
export function isPortActive(port) {
  return new Promise((resolve) => {
    const req = http.get(`http://127.0.0.1:${port}/`, { timeout: 600 }, (res) => {
      resolve(true);
    });
    req.on('error', () => resolve(false));
    req.on('timeout', () => {
      req.destroy();
      resolve(false);
    });
  });
}

// Ensure target app is launched and responding
export async function ensureAppRunning(appIdentifier) {
  let app = null;
  if (typeof appIdentifier === 'string') {
    app = APPS_CONFIG[appIdentifier.toLowerCase()] || Object.values(APPS_CONFIG).find(a => a.id === appIdentifier.toLowerCase());
  } else if (typeof appIdentifier === 'number') {
    app = Object.values(APPS_CONFIG).find(a => a.uiPort === appIdentifier || a.apiPort === appIdentifier);
  }

  if (!app) {
    throw new Error(`Aplicación desconocida: ${appIdentifier}`);
  }

  const active = await isPortActive(app.uiPort);
  if (active) {
    return { success: true, alreadyRunning: true, app };
  }

  // Spawn target app process in background
  const appDir = path.resolve(ROOT_DIR, app.dir);
  const cmd = `npx concurrently -n "API,UI" -c "green,cyan" "node server.js" "npx vite --port ${app.uiPort}"`;
  
  const child = spawn(cmd, {
    cwd: appDir,
    shell: true,
    detached: true,
    stdio: 'ignore'
  });
  child.unref();

  // Poll until app responds (max 4 seconds)
  const startTime = Date.now();
  while (Date.now() - startTime < 4000) {
    await new Promise(r => setTimeout(r, 400));
    const nowActive = await isPortActive(app.uiPort);
    if (nowActive) {
      return { success: true, newlyLaunched: true, app };
    }
  }

  return { success: true, launching: true, app };
}
