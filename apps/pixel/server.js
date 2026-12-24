import express from 'express';
import cors from 'cors';
import fs from 'fs';
import path from 'path';
import os from 'os';
import { Worker } from 'worker_threads';
import { fileURLToPath } from 'url';
import { exec } from 'child_process';
import sharp from 'sharp';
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

// Slice Image (Vertical and/or Horizontal Slices with Sharp)
app.post('/api/slice', async (req, res) => {
  const { filePath, columns = 1, rows = 1, baseName, particularNames = {}, outputDirectory, format, targetIndex } = req.body;
  if (!filePath) return res.status(400).json({ error: 'filePath is required' });

  const resolvedFilePath = path.resolve(filePath);
  if (!fs.existsSync(resolvedFilePath)) {
    return res.status(404).json({ error: 'Source image not found' });
  }

  try {
    const meta = await sharp(resolvedFilePath).metadata();
    const imgWidth = meta.width;
    const imgHeight = meta.height;

    const cols = Math.max(1, parseInt(columns) || 1);
    const numRows = Math.max(1, parseInt(rows) || 1);
    const sliceWidth = imgWidth / cols;
    const sliceHeight = imgHeight / numRows;

    const parsedPath = path.parse(resolvedFilePath);
    const destDir = outputDirectory 
      ? path.resolve(outputDirectory) 
      : path.join(parsedPath.dir, 'slices');

    if (!fs.existsSync(destDir)) {
      fs.mkdirSync(destDir, { recursive: true });
    }

    const defaultBase = (baseName && baseName.trim()) 
      ? baseName.trim().replace(/[\\/:*?"<>|]/g, '_') 
      : parsedPath.name;

    const results = [];
    const operations = [];
    let index = 1;

    for (let r = 0; r < numRows; r++) {
      for (let c = 0; c < cols; c++) {
        const isTarget = targetIndex ? parseInt(targetIndex) === index : true;
        
        if (isTarget) {
          const left = Math.round(c * sliceWidth);
          const top = Math.round(r * sliceHeight);
          const width = Math.min(Math.round(sliceWidth), imgWidth - left);
          const height = Math.min(Math.round(sliceHeight), imgHeight - top);

          const custom = particularNames && particularNames[index];
          let pieceName = '';
          if (custom && custom.trim().length > 0) {
            const sanitizedCustom = custom.trim().replace(/[\\/:*?"<>|]/g, '_');
            pieceName = `${defaultBase}_${sanitizedCustom}`;
          } else {
            const pad = String(index).padStart(2, '0');
            pieceName = `${defaultBase}_${pad}`;
          }

          let ext = parsedPath.ext || '.png';
          if (format === 'png') ext = '.png';
          else if (format === 'webp') ext = '.webp';
          else if (format === 'jpeg' || format === 'jpg') ext = '.jpg';

          const outFileName = `${pieceName}${ext}`;
          const destPath = path.join(destDir, outFileName);

          let pipeline = sharp(resolvedFilePath).extract({ left, top, width, height });
          if (ext === '.png') {
            pipeline = pipeline.png();
          } else if (ext === '.webp') {
            pipeline = pipeline.webp({ quality: 95 });
          } else if (ext === '.jpg' || ext === '.jpeg') {
            pipeline = pipeline.jpeg({ quality: 95 });
          }

          await pipeline.toFile(destPath);

          const resRecord = {
            index,
            row: r + 1,
            column: c + 1,
            fileName: outFileName,
            filePath: destPath,
            width,
            height,
            size: fs.statSync(destPath).size,
            success: true
          };

          results.push(resRecord);
          operations.push({
            originalPath: resolvedFilePath,
            compressedPath: destPath,
            originalName: parsedPath.base,
            compressedName: outFileName
          });
        }

        index++;
      }
    }

    if (operations.length > 0) {
      addHistoryRecord({
        appName: 'Toxicus Pixel',
        type: 'slice',
        directory: destDir.replace(/\\/g, '/'),
        operations,
        settings: { columns: cols, rows: numRows, baseName: defaultBase }
      });
    }

    res.json({
      success: true,
      count: results.length,
      outputDir: destDir,
      slices: results
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Slice Batch Images (Process multiple images with grid in batch)
app.post('/api/slice-batch', async (req, res) => {
  const { directory, files, columns = 1, rows = 1, namingMode = 'original', customPrefix = '', format, outputDirectory } = req.body;
  if (!files || !Array.isArray(files) || files.length === 0) {
    return res.status(400).json({ error: 'files array is required and must not be empty' });
  }

  const resolvedBaseDir = directory ? path.resolve(directory) : process.cwd();
  const destDir = outputDirectory 
    ? path.resolve(outputDirectory) 
    : path.join(resolvedBaseDir, 'slices');

  if (!fs.existsSync(destDir)) {
    fs.mkdirSync(destDir, { recursive: true });
  }

  const cols = Math.max(1, parseInt(columns) || 1);
  const numRows = Math.max(1, parseInt(rows) || 1);

  const allSlices = [];
  const operations = [];
  const fileSummaries = [];

  try {
    for (const fileItem of files) {
      const srcPath = path.isAbsolute(fileItem) ? fileItem : path.join(resolvedBaseDir, fileItem);
      if (!fs.existsSync(srcPath)) continue;

      const parsedPath = path.parse(srcPath);
      const meta = await sharp(srcPath).metadata();
      const imgWidth = meta.width;
      const imgHeight = meta.height;

      const sliceWidth = imgWidth / cols;
      const sliceHeight = imgHeight / numRows;

      let fileBase = parsedPath.name;
      if (namingMode === 'custom' && customPrefix && customPrefix.trim().length > 0) {
        const sanitized = customPrefix.trim().replace(/[\\/:*?"<>|]/g, '_');
        fileBase = `${sanitized}_${parsedPath.name}`;
      }

      let ext = parsedPath.ext || '.png';
      if (format === 'png') ext = '.png';
      else if (format === 'webp') ext = '.webp';
      else if (format === 'jpeg' || format === 'jpg') ext = '.jpg';

      let index = 1;
      const fileSlices = [];

      for (let r = 0; r < numRows; r++) {
        for (let c = 0; c < cols; c++) {
          const left = Math.round(c * sliceWidth);
          const top = Math.round(r * sliceHeight);
          const width = Math.min(Math.round(sliceWidth), imgWidth - left);
          const height = Math.min(Math.round(sliceHeight), imgHeight - top);

          const pad = String(index).padStart(2, '0');
          const outFileName = `${fileBase}_${pad}${ext}`;
          const destPath = path.join(destDir, outFileName);

          let pipeline = sharp(srcPath).extract({ left, top, width, height });
          if (ext === '.png') pipeline = pipeline.png();
          else if (ext === '.webp') pipeline = pipeline.webp({ quality: 95 });
          else if (ext === '.jpg' || ext === '.jpeg') pipeline = pipeline.jpeg({ quality: 95 });

          await pipeline.toFile(destPath);

          const sliceRecord = {
            sourceFile: parsedPath.base,
            index,
            row: r + 1,
            column: c + 1,
            fileName: outFileName,
            filePath: destPath,
            width,
            height,
            size: fs.statSync(destPath).size
          };

          fileSlices.push(sliceRecord);
          allSlices.push(sliceRecord);
          operations.push({
            originalPath: srcPath,
            compressedPath: destPath,
            originalName: parsedPath.base,
            compressedName: outFileName
          });

          index++;
        }
      }

      fileSummaries.push({
        sourceFile: parsedPath.base,
        slicesCreated: fileSlices.length,
        width: imgWidth,
        height: imgHeight
      });
    }

    if (operations.length > 0) {
      addHistoryRecord({
        appName: 'Toxicus Pixel',
        type: 'slice-batch',
        directory: destDir.replace(/\\/g, '/'),
        operations,
        settings: { columns: cols, rows: numRows, namingMode, totalFiles: files.length, totalSlices: allSlices.length }
      });
    }

    res.json({
      success: true,
      processedFiles: fileSummaries.length,
      totalSlices: allSlices.length,
      outputDir: destDir,
      fileSummaries,
      slices: allSlices
    });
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
