import express from 'express';
import cors from 'cors';
import fs from 'fs';
import path from 'path';
import os from 'os';
import { fileURLToPath } from 'url';
import { exec, spawn } from 'child_process';
import { scanDirectorySafe } from '../../packages/toxicus-core/fsUtils.js';
import { getHistory, undoHistoryRecord, readJsonFile, writeJsonFile, HISTORY_FILE, PRESETS_FILE } from '../../packages/toxicus-core/historyManager.js';
import { readBrainData, indexArticleToBrain, saveBrainNotes, deleteBrainArticle, searchBrain } from '../../packages/toxicus-core/brainManager.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '../../');

const app = express();
const PORT = 3010; // Backend port for Hub

app.use(cors());
app.use(express.json({ limit: '50mb' }));

// Active process tracker for spawned apps
const appProcesses = {};

const APPS_META = {
  fileops: { name: 'Toxicus FileOps', dir: 'apps/fileops', port: 3001, backendPort: 3011 },
  pixel: { name: 'Toxicus Pixel', dir: 'apps/pixel', port: 3002, backendPort: 3012 },
  pdf: { name: 'Toxicus PDF Studio', dir: 'apps/pdf-studio', port: 3003, backendPort: 3013 },
  harvester: { name: 'Toxicus Harvester', dir: 'apps/harvester', port: 3004, backendPort: 3014 },
  'clean-ai': { name: 'Toxicus Clean AI', dir: 'apps/clean-ai', port: 3005, backendPort: 3015 }
};

// Stream Local File Preview
app.get('/api/view-image', (req, res) => {
  const filePath = req.query.path;
  if (!filePath) return res.status(400).send('Path is required');
  const resolved = path.resolve(filePath);
  if (!fs.existsSync(resolved)) return res.status(404).send('Not found');
  res.setHeader('Cache-Control', 'public, max-age=3600');
  res.sendFile(resolved);
});

// Text Preview
app.get('/api/preview-text', async (req, res) => {
  const filePath = req.query.path;
  if (!filePath) return res.status(400).json({ error: 'Path is required' });
  const resolved = path.resolve(filePath);
  try {
    if (!fs.existsSync(resolved)) return res.status(404).json({ error: 'Not found' });
    const buffer = Buffer.alloc(5120);
    const fd = await fs.promises.open(resolved, 'r');
    const { bytesRead } = await fd.read(buffer, 0, 5120, 0);
    await fd.close();
    res.json({ text: buffer.toString('utf8', 0, bytesRead), bytesRead });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Pick Folder
app.get('/api/pick-folder', (req, res) => {
  const psScript = `
    Add-Type -AssemblyName System.Windows.Forms
    $dialog = New-Object System.Windows.Forms.FolderBrowserDialog
    $dialog.Description = "Selecciona una carpeta para Toxicus Hub"
    $dialog.ShowNewFolderButton = $true
    if ($dialog.ShowDialog() -eq [System.Windows.Forms.DialogResult]::OK) {
      Write-Output $dialog.SelectedPath
    }
  `;
  exec(`powershell.exe -NoProfile -Command "${psScript.replace(/\r?\n\s*/g, ' ')}"`, (err, stdout) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ path: (stdout || '').trim() || null });
  });
});

// Scan Directory
app.get('/api/scan', async (req, res) => {
  let rawPath = req.query.path || req.query.dir || '';
  if (typeof rawPath === 'string') rawPath = rawPath.trim().replace(/^["']|["']$/g, '');
  if (!rawPath) return res.status(400).json({ error: 'Path required' });

  const resolved = path.resolve(rawPath);
  try {
    if (!fs.existsSync(resolved)) return res.status(404).json({ error: 'Folder not found' });
    const files = await scanDirectorySafe(resolved, resolved, req.query.recursive !== 'false');
    res.json({ directory: resolved, files });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Process Management & Live Status for Apps
app.get('/api/apps/status', async (req, res) => {
  const statusMap = {};

  for (const [id, meta] of Object.entries(APPS_META)) {
    let isOnline = false;
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 1200);
      let pingRes = null;
      try {
        pingRes = await fetch(`http://localhost:${meta.backendPort}/api/history`, { signal: controller.signal });
      } catch (e1) {
        try {
          pingRes = await fetch(`http://localhost:${meta.backendPort}/api/web-harvest/session-status`, { signal: controller.signal });
        } catch (e2) {}
      }
      clearTimeout(timeoutId);
      if (pingRes && (pingRes.ok || pingRes.status < 500)) isOnline = true;
    } catch (e) {
      isOnline = false;
    }

    statusMap[id] = {
      ...meta,
      online: isOnline || !!appProcesses[id]
    };
  }

  res.json(statusMap);
});

// Launch / Start an App process from Hub
app.post('/api/apps/start/:id', (req, res) => {
  const id = req.params.id;
  const meta = APPS_META[id];
  if (!meta) return res.status(404).json({ error: 'App not found' });

  const appDir = path.resolve(ROOT_DIR, meta.dir);
  const batPath = path.join(appDir, 'run.bat');

  try {
    if (fs.existsSync(batPath)) {
      exec(`cmd.exe /c start "" "${batPath}"`, { cwd: appDir }, (err) => {
        if (err) console.error(`[Toxicus Hub] Error launching ${meta.name}:`, err.message);
      });
    } else {
      const serverProc = spawn('node', ['server.js'], { cwd: appDir, shell: true, detached: true, stdio: 'ignore' });
      serverProc.on('error', (err) => console.error(`[Toxicus Hub] Node error on ${meta.name}:`, err));
      serverProc.unref();

      const viteProc = spawn('npx', ['vite', '--port', String(meta.port)], { cwd: appDir, shell: true, detached: true, stdio: 'ignore' });
      viteProc.on('error', (err) => console.error(`[Toxicus Hub] Vite error on ${meta.name}:`, err));
      viteProc.unref();
    }
    appProcesses[id] = true;
    res.json({ success: true, message: `${meta.name} iniciando en puerto ${meta.port}` });
  } catch (err) {
    console.error(`[Toxicus Hub] Error starting ${id}:`, err);
    res.status(500).json({ error: err.message });
  }
});

// History & Undo APIs
app.get('/api/history', (req, res) => res.json(getHistory()));

app.post('/api/history/undo', async (req, res) => {
  try {
    const result = await undoHistoryRecord(req.body.historyId);
    res.json({ success: true, result });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/history/:id', (req, res) => {
  const history = readJsonFile(HISTORY_FILE);
  const filtered = history.filter(h => h.id !== req.params.id);
  writeJsonFile(HISTORY_FILE, filtered);
  res.json({ success: true });
});

// Toxicus Brain & Wiki APIs
app.get('/api/brain/articles', (req, res) => {
  const query = req.query.q;
  if (query) {
    res.json(searchBrain(query));
  } else {
    res.json(readBrainData());
  }
});

app.post('/api/brain/index', (req, res) => {
  try {
    const entry = indexArticleToBrain(req.body);
    res.json({ success: true, entry });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/brain/notes', (req, res) => {
  const { id, notes } = req.body;
  if (!id) return res.status(400).json({ error: 'Article ID required' });
  const result = saveBrainNotes(id, notes);
  res.json(result);
});

app.delete('/api/brain/articles/:id', (req, res) => {
  const result = deleteBrainArticle(req.params.id);
  res.json(result);
});

// Presets APIs
app.get('/api/presets', (req, res) => res.json(readJsonFile(PRESETS_FILE)));
app.post('/api/presets', (req, res) => {
  const { preset } = req.body;
  if (!preset || !preset.name) return res.status(400).json({ error: 'Preset name required' });
  const presets = readJsonFile(PRESETS_FILE);
  const idx = presets.findIndex(p => p.id === preset.id);
  if (idx !== -1) presets[idx] = preset;
  else presets.push(preset);
  writeJsonFile(PRESETS_FILE, presets);
  res.json({ success: true, presets });
});

app.get('/api/system-info', (req, res) => {
  res.json({
    cpuCores: os.cpus().length,
    freeMem: Math.round(os.freemem() / 1024 / 1024 / 1024),
    totalMem: Math.round(os.totalmem() / 1024 / 1024 / 1024),
    platform: os.platform(),
    hostname: os.hostname()
  });
});

import { ensureAppRunning } from '../../packages/toxicus-core/appLauncher.js';

// Launch other apps dynamically
app.post('/api/launch-app', async (req, res) => {
  try {
    const { appId, port } = req.body;
    const result = await ensureAppRunning(appId || port);
    res.json({ success: true, ...result });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.listen(PORT, () => {
  console.log(`[Toxicus Hub] Master Backend running at http://localhost:${PORT}`);
});
