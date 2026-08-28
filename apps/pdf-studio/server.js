import express from 'express';
import cors from 'cors';
import fs from 'fs';
import path from 'path';
import { exec } from 'child_process';
import { scanDirectorySafe } from '../../packages/toxicus-core/fsUtils.js';
import { addHistoryRecord, getHistory, undoHistoryRecord } from '../../packages/toxicus-core/historyManager.js';

const app = express();
const PORT = 3013; // Backend port for PDF Studio

app.use(cors());
app.use(express.json({ limit: '50mb' }));

// Stream local PDF file
app.get('/api/pdf/stream', (req, res) => {
  const filePath = req.query.path;
  if (!filePath) return res.status(400).send('Path parameter is required');
  const resolvedPath = path.resolve(filePath);
  if (!fs.existsSync(resolvedPath)) return res.status(404).send('PDF file not found');
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Accept-Ranges', 'bytes');
  res.sendFile(resolvedPath);
});

// Save edited/signed/converted PDF
app.post('/api/pdf/save', async (req, res) => {
  try {
    const target = req.body.targetPath || req.body.filePath;
    const base64 = req.body.base64Data || req.body.pdfBase64;
    const operationType = req.body.operationType || 'pdf_edit';
    const metadata = req.body.metadata || {};

    if (!target || !base64) {
      return res.status(400).json({ error: 'targetPath and base64Data required' });
    }

    const resolvedTarget = path.resolve(target);
    const targetDir = path.dirname(resolvedTarget);
    if (!fs.existsSync(targetDir)) fs.mkdirSync(targetDir, { recursive: true });

    const cleanBase64 = base64.replace(/^data:application\/pdf;base64,/, '');
    const buffer = Buffer.from(cleanBase64, 'base64');
    await fs.promises.writeFile(resolvedTarget, buffer);
    const stat = await fs.promises.stat(resolvedTarget);

    addHistoryRecord({
      appName: 'Toxicus PDF Studio',
      type: operationType,
      directory: targetDir.replace(/\\/g, '/'),
      targetFile: resolvedTarget.replace(/\\/g, '/'),
      size: stat.size,
      metadata
    });

    res.json({
      success: true,
      savedPath: resolvedTarget.replace(/\\/g, '/'),
      size: stat.size
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Pick Folder
app.get('/api/pick-folder', (req, res) => {
  const psScript = `
    Add-Type -AssemblyName System.Windows.Forms
    $dialog = New-Object System.Windows.Forms.FolderBrowserDialog
    $dialog.Description = "Selecciona una carpeta para Toxicus PDF Studio"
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
  console.log(`[Toxicus PDF Studio] Backend running at http://localhost:${PORT}`);
});
