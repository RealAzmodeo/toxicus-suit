import express from 'express';
import cors from 'cors';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { exec } from 'child_process';
import { scanDirectorySafe } from '../../packages/toxicus-core/fsUtils.js';
import { addHistoryRecord, getHistory, undoHistoryRecord } from '../../packages/toxicus-core/historyManager.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = 3015; // Backend port for Clean AI

app.use(cors());
app.use(express.json({ limit: '50mb' }));

const PYTHON_PATH = fs.existsSync('D:\\AI_generation\\ComfyUI-Easy-Install-2\\ComfyUI-Easy-Install\\python_embeded\\python.exe')
  ? 'D:\\AI_generation\\ComfyUI-Easy-Install-2\\ComfyUI-Easy-Install\\python_embeded\\python.exe'
  : 'python';
const DAEMON_URL = 'http://127.0.0.1:5005';
let daemonProcess = null;

async function ensureWatermarkDaemon() {
  try {
    const res = await fetch(`${DAEMON_URL}/health`, { signal: AbortSignal.timeout(1500) });
    if (res.ok) return true;
  } catch (e) {}

  if (!daemonProcess) {
    const daemonScript = path.join(__dirname, '../../watermark_daemon.py');
    console.log('[Toxicus Clean AI] Launching Inpainting Daemon in background...');
    daemonProcess = exec(`"${PYTHON_PATH}" "${daemonScript}"`, { maxBuffer: 1024 * 1024 * 10 });
    daemonProcess.on('exit', () => { daemonProcess = null; });
  }

  for (let i = 0; i < 15; i++) {
    await new Promise(r => setTimeout(r, 400));
    try {
      const res = await fetch(`${DAEMON_URL}/health`, { signal: AbortSignal.timeout(1000) });
      if (res.ok) {
        console.log('[Toxicus Clean AI] Daemon connected and ready!');
        return true;
      }
    } catch (e) {}
  }
  return false;
}

ensureWatermarkDaemon().catch(e => console.warn('Daemon start notice:', e.message));

// View local image
app.get('/api/view-image', (req, res) => {
  const filePath = req.query.path;
  if (!filePath) return res.status(400).send('Path required');
  const resolved = path.resolve(filePath);
  if (!fs.existsSync(resolved)) return res.status(404).send('Not found');
  res.setHeader('Cache-Control', 'public, max-age=3600');
  res.sendFile(resolved);
});

// Pick Folder
app.get('/api/pick-folder', (req, res) => {
  const psScript = `
    Add-Type -AssemblyName System.Windows.Forms
    $dialog = New-Object System.Windows.Forms.FolderBrowserDialog
    $dialog.Description = "Selecciona una carpeta para Toxicus Clean AI"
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

// Preview Single Clean
app.post('/api/watermark/preview', async (req, res) => {
  const { filePath, settings = {} } = req.body;
  if (!filePath || !fs.existsSync(filePath)) {
    return res.status(400).json({ error: 'Valid filePath required' });
  }

  await ensureWatermarkDaemon();

  const previewDir = path.join(__dirname, '../../.preview_cache');
  if (!fs.existsSync(previewDir)) fs.mkdirSync(previewDir, { recursive: true });

  const ext = path.extname(filePath);
  const previewOut = path.join(previewDir, `preview_${Date.now()}${ext}`);

  try {
    const daemonRes = await fetch(DAEMON_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        image_path: filePath,
        output_path: previewOut,
        settings: settings
      }),
      signal: AbortSignal.timeout(15000)
    });

    const result = await daemonRes.json();
    if (!daemonRes.ok || !result.ok) {
      return res.status(500).json({ error: result.error || 'Daemon inpaint error' });
    }

    res.json({
      success: true,
      previewPath: previewOut.replace(/\\/g, '/'),
      originalPath: filePath.replace(/\\/g, '/'),
      detected: result.detected || 0,
      bboxes: result.bboxes || []
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Real-time Batch Clean SSE
app.get('/api/watermark/clean-stream', async (req, res) => {
  const { directory, filesJson, settingsJson } = req.query;
  if (!directory || !filesJson) return res.status(400).send('Parameters required');

  let files = [];
  let settings = {};
  try {
    files = JSON.parse(filesJson);
    settings = settingsJson ? JSON.parse(settingsJson) : {};
  } catch (e) {
    return res.status(400).send('Invalid JSON');
  }

  await ensureWatermarkDaemon();

  const subfolder = settings.subfolderName || 'Limpias_Sin_Marcas';
  const outDir = path.join(directory, subfolder);
  if (!fs.existsSync(outDir)) fs.mkdirSync(outDir, { recursive: true });

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders();

  const results = [];

  for (let i = 0; i < files.length; i++) {
    const filename = files[i];
    const sourcePath = path.join(directory, filename);
    let targetFilename = filename;
    if (settings.format && settings.format !== 'original') {
      const base = path.parse(filename).name;
      targetFilename = `${base}.${settings.format}`;
    }
    const targetPath = path.join(outDir, targetFilename);

    try {
      const daemonRes = await fetch(DAEMON_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          image_path: sourcePath,
          output_path: targetPath,
          settings: settings
        }),
        signal: AbortSignal.timeout(30000)
      });

      const dResult = await daemonRes.json();
      const itemResult = {
        index: i + 1,
        total: files.length,
        filename: filename,
        targetFilename: targetFilename,
        ok: dResult.ok,
        detected: dResult.detected || 0,
        outputPath: targetPath.replace(/\\/g, '/')
      };
      results.push(itemResult);
      res.write(`data: ${JSON.stringify({ type: 'progress', item: itemResult, index: i + 1, total: files.length })}\n\n`);
    } catch (err) {
      const failItem = {
        index: i + 1,
        total: files.length,
        filename: filename,
        ok: false,
        error: err.message
      };
      results.push(failItem);
      res.write(`data: ${JSON.stringify({ type: 'progress', item: failItem, index: i + 1, total: files.length })}\n\n`);
    }
  }

  const cleanedCount = results.filter(r => r.ok).length;
  if (cleanedCount > 0) {
    addHistoryRecord({
      appName: 'Toxicus Clean AI',
      type: 'watermark_cleaner',
      directory: outDir.replace(/\\/g, '/'),
      cleanedCount,
      operations: results.filter(r => r.ok).map(r => ({
        source: path.join(directory, r.filename).replace(/\\/g, '/'),
        target: r.outputPath
      }))
    });
  }

  res.write(`data: ${JSON.stringify({ type: 'complete', total: files.length, cleanedCount, results })}\n\n`);
  res.end();
});

// History & Undo
app.get('/api/history', (req, res) => res.json(getHistory()));
app.post('/api/history/undo', async (req, res) => {
  try {
    const result = await undoHistoryRecord(req.body.historyId);
    res.json({ success: true, result });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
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
  console.log(`[Toxicus Clean AI] Backend running at http://localhost:${PORT}`);
});
