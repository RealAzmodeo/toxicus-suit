import express from 'express';
import cors from 'cors';
import fs from 'fs';
import path from 'path';
import os from 'os';
import { Worker } from 'worker_threads';
import { fileURLToPath } from 'url';
import { exec } from 'child_process';
import { scanDirectorySafe } from '../../packages/toxicus-core/fsUtils.js';
import { addHistoryRecord, getHistory, undoHistoryRecord } from '../../packages/toxicus-core/historyManager.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = 3012; // Backend port for Pixel

app.use(cors());
app.use(express.json({ limit: '50mb' }));

const runCompressWorker = (workerData) => {
  return new Promise((resolve) => {
    const workerPath = path.join(__dirname, 'worker.js');
    const worker = new Worker(workerPath, { workerData });

    worker.on('message', (msg) => resolve(msg));
    worker.on('error', (err) => resolve({ success: false, error: err.message, name: workerData.relativeName }));
    worker.on('exit', (code) => {
      if (code !== 0) resolve({ success: false, error: `Worker exited with code ${code}`, name: workerData.relativeName });
    });
  });
};

// Stream Preview
app.get('/api/view-image', (req, res) => {
  const filePath = req.query.path;
  if (!filePath) return res.status(400).send('Path is required');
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
    $dialog.Description = "Selecciona una carpeta para Toxicus Pixel"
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
  if (!rawPath) return res.status(400).json({ error: 'Path is required' });

  const resolved = path.resolve(rawPath);
  try {
    if (!fs.existsSync(resolved)) return res.status(404).json({ error: 'Folder not found' });
    const files = await scanDirectorySafe(resolved, resolved, req.query.recursive !== 'false');
    res.json({ directory: resolved, files });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Compress Images with Worker Pool
app.post('/api/compress', async (req, res) => {
  const { directory, files, settings } = req.body;
  if (!directory || !files || !Array.isArray(files) || !settings) {
    return res.status(400).json({ error: 'directory, files, and settings required' });
  }

  const resolvedDir = path.resolve(directory);
  const results = [];
  const operations = [];

  try {
    const outputDir = settings.saveLocation === 'newFolder' ? path.join(resolvedDir, 'compressed') : resolvedDir;
    const backupDir = settings.saveLocation === 'overwrite' && settings.backupOriginals ? path.join(resolvedDir, '.originals') : null;
    const maxConcurrency = Math.max(1, Math.min(settings.concurrency || os.cpus().length, os.cpus().length * 2));

    const queue = [...files];
    const activePromises = [];

    const processNext = async () => {
      if (queue.length === 0) return;
      const relativeName = queue.shift();
      const workerRes = await runCompressWorker({
        relativeName,
        resolvedDir,
        outputDir,
        backupDir,
        settings
      });

      if (workerRes.success && workerRes.result) {
        results.push(workerRes.result);
        if (workerRes.result.operationRecord) operations.push(workerRes.result.operationRecord);
      } else {
        results.push({ name: relativeName, success: false, error: workerRes.error || 'Compression error' });
      }

      if (queue.length > 0) await processNext();
    };

    const poolSize = Math.min(maxConcurrency, files.length);
    for (let i = 0; i < poolSize; i++) activePromises.push(processNext());
    await Promise.all(activePromises);

    if (operations.length > 0) {
      addHistoryRecord({
        appName: 'Toxicus Pixel',
        type: 'compress',
        directory: resolvedDir.replace(/\\/g, '/'),
        operations,
        settings
      });
    }

    res.json({ success: true, results });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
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
  console.log(`[Toxicus Pixel] Backend running at http://localhost:${PORT}`);
});
