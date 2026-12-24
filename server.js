import express from 'express';
import cors from 'cors';
import fs from 'fs';
import path from 'path';
import os from 'os';
import zlib from 'zlib';
import exifr from 'exifr';
import * as musicMetadata from 'music-metadata';
import pdfParse from 'pdf-parse';
import sharp from 'sharp';
import { Worker } from 'worker_threads';
import { fileURLToPath } from 'url';
import { exec } from 'child_process';
import { harvestWebImages, openBrowserSession, downloadBatchImages, findBrowserExecutable, checkSessionStatus, clearSession } from './webHarvester.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = 3000;

// Global App Data History and Preset Paths
const HISTORY_FILE = 'C:\\Users\\Germán\\.gemini\\antigravity\\toxicus-suite-history.json';
const PRESETS_FILE = 'C:\\Users\\Germán\\.gemini\\antigravity\\toxicus-suite-presets.json';

app.use(cors());
app.use(express.json({ limit: '50mb' }));

// Helper JSON File Reader/Writer
const readJsonFile = (filePath) => {
  try {
    if (fs.existsSync(filePath)) {
      const data = fs.readFileSync(filePath, 'utf8');
      return JSON.parse(data || '[]');
    }
  } catch (error) {
    console.error(`Error reading ${filePath}:`, error);
  }
  return [];
};

const writeJsonFile = (filePath, content) => {
  try {
    const dir = path.dirname(filePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(filePath, JSON.stringify(content, null, 2), 'utf8');
  } catch (error) {
    console.error(`Error writing ${filePath}:`, error);
  }
};

// ComfyUI PNG metadata chunk extractor
function extractComfyModelFromPng(filePath) {
  let fd;
  try {
    fd = fs.openSync(filePath, 'r');
    const sig = Buffer.alloc(8);
    fs.readSync(fd, sig, 0, 8, 0);
    if (sig.toString('hex') !== '89504e470d0a1a0a') return null;

    let offset = 8;
    const fileStats = fs.fstatSync(fd);
    
    while (offset < fileStats.size) {
      const headerBuf = Buffer.alloc(8);
      const readBytes = fs.readSync(fd, headerBuf, 0, 8, offset);
      if (readBytes < 8) break;

      const chunkLength = headerBuf.readUInt32BE(0);
      const chunkType = headerBuf.toString('ascii', 4, 8);

      if (chunkType === 'IEND' || chunkType === 'IDAT') break;

      if (chunkType === 'tEXt' || chunkType === 'iTXt') {
        const dataBuf = Buffer.alloc(chunkLength);
        fs.readSync(fd, dataBuf, 0, chunkLength, offset + 8);

        let keywordEnd = 0;
        while (keywordEnd < dataBuf.length && dataBuf[keywordEnd] !== 0) {
          keywordEnd++;
        }

        const keyword = dataBuf.toString('ascii', 0, keywordEnd);
        if (keyword === 'prompt') {
          let text = '';
          if (chunkType === 'tEXt') {
            text = dataBuf.toString('utf8', keywordEnd + 1);
          } else {
            const compressionFlag = dataBuf[keywordEnd + 1];
            let langEnd = keywordEnd + 3;
            while (langEnd < dataBuf.length && dataBuf[langEnd] !== 0) langEnd++;
            let transEnd = langEnd + 1;
            while (transEnd < dataBuf.length && dataBuf[transEnd] !== 0) transEnd++;

            const textBuffer = dataBuf.subarray(transEnd + 1);
            if (compressionFlag === 1) {
              try { text = zlib.inflateSync(textBuffer).toString('utf8'); } catch (err) {}
            } else {
              text = textBuffer.toString('utf8');
            }
          }

          if (text) {
            try {
              const promptJson = JSON.parse(text);
              for (const key in promptJson) {
                const node = promptJson[key];
                if (node.inputs && node.inputs.ckpt_name) {
                  const ckpt = node.inputs.ckpt_name;
                  const ext = path.extname(ckpt);
                  return ext ? ckpt.slice(0, -ext.length) : ckpt;
                }
              }
            } catch (e) {}
          }
        }
      }
      offset += 8 + chunkLength + 4;
    }
  } catch (err) {
  } finally {
    if (fd !== undefined) {
      try { fs.closeSync(fd); } catch (e) {}
    }
  }
  return null;
}

// Categorization Maps
const CATEGORIES = {
  Images: ['.jpg', '.jpeg', '.png', '.gif', '.webp', '.svg', '.bmp', '.tiff', '.heic', '.avif'],
  Audio: ['.mp3', '.wav', '.flac', '.ogg', '.m4a', '.wma', '.aac', '.opus'],
  Videos: ['.mp4', '.mkv', '.avi', '.mov', '.wmv', '.flv', '.webm'],
  Documents: ['.pdf', '.docx', '.doc', '.xlsx', '.xls', '.pptx', '.ppt', '.txt', '.csv', '.md', '.epub', '.rtf'],
  Archives: ['.zip', '.rar', '.tar', '.gz', '.7z', '.iso', '.dmg'],
  Code: ['.js', '.jsx', '.ts', '.tsx', '.py', '.html', '.css', '.json', '.cpp', '.c', '.h', '.cs', '.go', '.rs', '.sh', '.bat', '.ps1']
};

const getCategory = (ext) => {
  const extLower = ext.toLowerCase();
  for (const [cat, extList] of Object.entries(CATEGORIES)) {
    if (extList.includes(extLower)) return cat;
  }
  return 'Other';
};

// Safe Metadata Extraction
async function extractMetadata(filePath, ext) {
  const metadata = {
    comfyModel: 'Not-Comfy',
    dateTaken: null,
    cameraMake: null,
    cameraModel: null,
    dimensions: null,
    artist: null,
    album: null,
    genre: null,
    audioYear: null,
    audioTitle: null,
    pdfAuthor: null,
    pdfCreator: null,
    pdfTitle: null
  };

  const extLower = ext.toLowerCase();

  // ComfyUI
  if (extLower === '.png') {
    const model = extractComfyModelFromPng(filePath);
    if (model) metadata.comfyModel = model;
  }

  // EXIF & Image Dimensions
  if (CATEGORIES.Images.includes(extLower)) {
    try {
      if (extLower !== '.svg') {
        const sharpMeta = await sharp(filePath).metadata();
        if (sharpMeta.width && sharpMeta.height) {
          metadata.dimensions = `${sharpMeta.width}x${sharpMeta.height}`;
        }
      }
      const exif = await exifr.parse(filePath);
      if (exif) {
        if (exif.DateTimeOriginal) metadata.dateTaken = new Date(exif.DateTimeOriginal).toISOString();
        else if (exif.CreateDate) metadata.dateTaken = new Date(exif.CreateDate).toISOString();
        if (exif.Make) metadata.cameraMake = exif.Make.trim();
        if (exif.Model) metadata.cameraModel = exif.Model.trim();
      }
    } catch (e) {}
  }

  // Audio Tags
  if (CATEGORIES.Audio.includes(extLower)) {
    try {
      const audio = await musicMetadata.parseFile(filePath);
      if (audio && audio.common) {
        if (audio.common.artist) metadata.artist = audio.common.artist.trim();
        if (audio.common.album) metadata.album = audio.common.album.trim();
        if (audio.common.genre && audio.common.genre.length > 0) metadata.genre = audio.common.genre[0].trim();
        if (audio.common.year) metadata.audioYear = String(audio.common.year);
        if (audio.common.title) metadata.audioTitle = audio.common.title.trim();
      }
    } catch (e) {}
  }

  // PDF
  if (extLower === '.pdf') {
    try {
      const pdfBuf = fs.readFileSync(filePath);
      const pdfData = await pdfParse(pdfBuf);
      if (pdfData && pdfData.info) {
        if (pdfData.info.Author) metadata.pdfAuthor = pdfData.info.Author.trim();
        if (pdfData.info.Creator) metadata.pdfCreator = pdfData.info.Creator.trim();
        if (pdfData.info.Title) metadata.pdfTitle = pdfData.info.Title.trim();
      }
    } catch (e) {}
  }

  return metadata;
}

// Recursive Directory Scan
async function scanDirectory(dir, rootDir, isRecursive, fileList = []) {
  let entries = [];
  try {
    entries = await fs.promises.readdir(dir, { withFileTypes: true });
  } catch (err) {
    return fileList;
  }

  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);

    if (entry.isDirectory()) {
      if (isRecursive && !entry.name.startsWith('.') && entry.name !== '.originals' && entry.name !== 'compressed') {
        await scanDirectory(fullPath, rootDir, isRecursive, fileList);
      }
    } else {
      const ext = path.extname(entry.name);
      try {
        const stats = await fs.promises.stat(fullPath);
        const relativePath = path.relative(rootDir, fullPath).replace(/\\/g, '/');
        const category = getCategory(ext);
        const metadata = await extractMetadata(fullPath, ext);

        fileList.push({
          name: relativePath,
          fileName: entry.name,
          baseName: path.parse(entry.name).name,
          ext: ext.toLowerCase(),
          size: stats.size,
          modified: stats.mtime.toISOString(),
          birthtime: stats.birthtime.toISOString(),
          category: category,
          absolutePath: fullPath.replace(/\\/g, '/'),
          isImage: CATEGORIES.Images.includes(ext.toLowerCase()),
          metadata: metadata
        });
      } catch (e) {}
    }
  }
  return fileList;
}

// Stream Local File Preview
app.get('/api/view-image', (req, res) => {
  const filePath = req.query.path;
  if (!filePath) return res.status(400).send('Path parameter is required');
  const resolvedPath = path.resolve(filePath);
  if (!fs.existsSync(resolvedPath)) return res.status(404).send('File not found');
  res.setHeader('Cache-Control', 'public, max-age=3600');
  res.sendFile(resolvedPath);
});

app.get('/api/preview-text', async (req, res) => {
  const filePath = req.query.path;
  if (!filePath) return res.status(400).json({ error: 'Path is required' });
  const resolvedPath = path.resolve(filePath);
  try {
    if (!fs.existsSync(resolvedPath)) return res.status(404).json({ error: 'File not found' });
    const buffer = Buffer.alloc(5120);
    const fd = await fs.promises.open(resolvedPath, 'r');
    const { bytesRead } = await fd.read(buffer, 0, 5120, 0);
    await fd.close();
    res.json({ text: buffer.toString('utf8', 0, bytesRead), bytesRead });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// PDF Suite APIs: Stream local PDF binary file
app.get('/api/pdf/stream', (req, res) => {
  const filePath = req.query.path;
  if (!filePath) return res.status(400).send('Path parameter is required');
  const resolvedPath = path.resolve(filePath);
  if (!fs.existsSync(resolvedPath)) return res.status(404).send('PDF file not found');
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Accept-Ranges', 'bytes');
  res.sendFile(resolvedPath);
});

// PDF Suite APIs: Save edited/signed/converted PDF directly to disk
app.post('/api/pdf/save', async (req, res) => {
  try {
    const target = req.body.targetPath || req.body.filePath;
    const base64 = req.body.base64Data || req.body.pdfBase64;
    const operationType = req.body.operationType || req.body.reason || 'pdf_edit';
    const metadata = req.body.metadata || {};

    if (!target || !base64) {
      return res.status(400).json({ error: 'targetPath and base64Data are required' });
    }

    const resolvedTarget = path.resolve(target);
    const targetDir = path.dirname(resolvedTarget);
    if (!fs.existsSync(targetDir)) {
      fs.mkdirSync(targetDir, { recursive: true });
    }

    // Clean base64 header if present
    const cleanBase64 = base64.replace(/^data:application\/pdf;base64,/, '');
    const buffer = Buffer.from(cleanBase64, 'base64');

    // Write file to disk
    await fs.promises.writeFile(resolvedTarget, buffer);
    const stat = await fs.promises.stat(resolvedTarget);

    // Record in history
    const historyRecord = {
      id: `pdf_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      type: operationType,
      timestamp: new Date().toISOString(),
      directory: targetDir,
      targetFile: resolvedTarget.replace(/\\/g, '/'),
      size: stat.size,
      metadata,
      undone: false
    };

    const history = readJsonFile(HISTORY_FILE);
    history.unshift(historyRecord);
    writeJsonFile(HISTORY_FILE, history);

    res.json({
      success: true,
      savedPath: resolvedTarget.replace(/\\/g, '/'),
      size: stat.size,
      historyId: historyRecord.id,
      historyEntry: { operation: operationType }
    });
  } catch (err) {
    console.error('Error saving PDF:', err);
    res.status(500).json({ error: err.message });
  }
});

// Endpoint: Open Native Windows Folder Picker Dialog
app.get('/api/pick-folder', (req, res) => {
  const psScript = `
    Add-Type -AssemblyName System.Windows.Forms
    $dialog = New-Object System.Windows.Forms.FolderBrowserDialog
    $dialog.Description = "Selecciona una carpeta para Toxicus Suite"
    $dialog.ShowNewFolderButton = $true
    if ($dialog.ShowDialog() -eq [System.Windows.Forms.DialogResult]::OK) {
      Write-Output $dialog.SelectedPath
    }
  `;
  exec(`powershell.exe -NoProfile -Command "${psScript.replace(/\r?\n\s*/g, ' ')}"`, (err, stdout, stderr) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    const selected = (stdout || '').trim();
    res.json({ path: selected || null });
  });
});

// Endpoint: Unified Scan Directory
app.get('/api/scan', async (req, res) => {
  let rawPath = req.query.path || req.query.dir || req.query.dirPath || '';
  if (typeof rawPath === 'string') {
    rawPath = rawPath.trim().replace(/^["']|["']$/g, '');
  }
  if (!rawPath) return res.status(400).json({ error: 'Directory path is required' });

  const resolvedPath = path.resolve(rawPath);
  try {
    if (!fs.existsSync(resolvedPath)) {
      return res.status(404).json({ error: `La carpeta no existe: ${resolvedPath}` });
    }
    const stat = fs.statSync(resolvedPath);
    if (!stat.isDirectory()) {
      return res.status(400).json({ error: 'La ruta debe ser una carpeta válida' });
    }

    const recursive = req.query.recursive !== 'false';
    const files = await scanDirectory(resolvedPath, resolvedPath, recursive);
    res.json({ directory: resolvedPath, files });
  } catch (err) {
    console.error('Scan error:', err);
    res.status(500).json({ error: err.message });
  }
});

// Helper for Worker execution
const runCompressWorker = (workerData) => {
  return new Promise((resolve) => {
    const workerPath = path.join(path.dirname(fileURLToPath(import.meta.url)), 'worker.js');
    const worker = new Worker(workerPath, { workerData });

    worker.on('message', (msg) => resolve(msg));
    worker.on('error', (err) => resolve({ success: false, error: err.message, name: workerData.relativeName }));
    worker.on('exit', (code) => {
      if (code !== 0) resolve({ success: false, error: `Worker exited with code ${code}`, name: workerData.relativeName });
    });
  });
};

// Endpoint: Compress Images
app.post('/api/compress', async (req, res) => {
  const { directory, files, settings } = req.body;
  if (!directory || !files || !Array.isArray(files) || !settings) {
    return res.status(400).json({ error: 'directory, files array, and settings are required' });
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
      const historyRecord = {
        id: `compress_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
        type: 'compress',
        timestamp: new Date().toISOString(),
        directory: resolvedDir,
        operations,
        settings,
        undone: false
      };
      const history = readJsonFile(HISTORY_FILE);
      history.unshift(historyRecord);
      writeJsonFile(HISTORY_FILE, history);
    }

    res.json({ success: true, results });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

/**
 * Safe rename with automatic retry and copy fallback for Windows locked resources (EBUSY / EPERM)
 */
async function safeWindowsRename(src, dest, maxRetries = 5, delayMs = 150) {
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
      // If rename fails after retries, attempt atomic copy + unlink fallback
      try {
        await fs.promises.copyFile(src, dest);
        try {
          await fs.promises.unlink(src);
        } catch (unlinkErr) {
          await new Promise(r => setTimeout(r, 200));
          await fs.promises.unlink(src).catch(() => {});
        }
        return true;
      } catch (copyErr) {
        if (attempt === maxRetries) throw err;
        await new Promise(r => setTimeout(r, delayMs * attempt));
      }
    }
  }
  return false;
}

// Helper & Endpoint: Batch Rename Files (/api/rename & /api/rename-batch)
const handleBatchRename = async (req, res) => {
  const directory = req.body.directory;
  const operations = req.body.operations || req.body.renames;
  if (!directory || !operations || !Array.isArray(operations)) {
    return res.status(400).json({ error: 'directory and operations/renames array are required' });
  }

  const resolvedDir = path.resolve(directory);

  try {
    const errors = [];
    const newNamesSet = new Set();

    for (const op of operations) {
      if (newNamesSet.has(op.newName)) errors.push(`Duplicate target name in batch: ${op.newName}`);
      newNamesSet.add(op.newName);
    }

    for (const op of operations) {
      const oldPath = path.join(resolvedDir, op.oldName);
      const newPath = path.join(resolvedDir, op.newName);

      if (!fs.existsSync(oldPath)) errors.push(`File not found: ${op.oldName}`);
      if (fs.existsSync(newPath) && op.oldName !== op.newName) {
        const isBeingRenamedAway = operations.some(o => o.oldName === op.newName);
        if (!isBeingRenamedAway) errors.push(`Target filename already exists: ${op.newName}`);
      }
    }

    if (errors.length > 0) return res.status(400).json({ error: 'Validation failed', details: errors });

    const renamed = [];
    
    // Check if any operation has cross-name collision (swap)
    const hasCollisions = operations.some(op => 
      op.oldName !== op.newName && operations.some(other => other.newName === op.oldName)
    );

    if (hasCollisions) {
      // Two-phase rename for circular collisions with Windows-safe helper
      for (const op of operations) {
        if (op.oldName === op.newName) continue;
        const oldPath = path.join(resolvedDir, op.oldName);
        const tempName = `${op.oldName}.tmp-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
        const tempPath = path.join(resolvedDir, tempName);
        const newPath = path.join(resolvedDir, op.newName);

        await safeWindowsRename(oldPath, tempPath);
        renamed.push({ tempPath, newPath, oldName: op.oldName, newName: op.newName });
      }

      for (const item of renamed) {
        await safeWindowsRename(item.tempPath, item.newPath);
      }
    } else {
      // Direct fast rename with Windows lock retry
      for (const op of operations) {
        if (op.oldName === op.newName) continue;
        const oldPath = path.join(resolvedDir, op.oldName);
        const newPath = path.join(resolvedDir, op.newName);

        await safeWindowsRename(oldPath, newPath);
        renamed.push({ oldName: op.oldName, newName: op.newName });
      }
    }

    const historyRecord = {
      id: `rename_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      type: 'rename',
      timestamp: new Date().toISOString(),
      directory: resolvedDir,
      operations: operations.filter(op => op.oldName !== op.newName),
      undone: false
    };

    if (historyRecord.operations.length > 0) {
      const history = readJsonFile(HISTORY_FILE);
      history.unshift(historyRecord);
      writeJsonFile(HISTORY_FILE, history);
    }

    res.json({ success: true, renamedCount: renamed.length, historyRecord });
  } catch (error) {
    console.error('Batch rename error:', error);
    res.status(500).json({ error: error.message });
  }
};

app.post('/api/rename', handleBatchRename);
app.post('/api/rename-batch', handleBatchRename);

// Helper & Endpoint: Smart Sorter Execution (/api/sort & /api/sort-smart)
const handleSmartSort = async (req, res) => {
  const { directory, files, ruleType = 'category', mode = 'move', conflictResolution = 'rename', customTargetSubfolder = 'Organized', operations: precalcOps, sourceDir, targetDir } = req.body;

  const targetDirectory = directory || sourceDir;
  if (!targetDirectory) {
    return res.status(400).json({ error: 'Directory is required' });
  }
  const resolvedDir = path.resolve(targetDirectory);

  let finalOperations = [];

  if (Array.isArray(precalcOps) && precalcOps.length > 0) {
    finalOperations = precalcOps;
  } else if (Array.isArray(files) && files.length > 0) {
    // Dynamically calculate destinations for each file based on ruleType
    for (const fileItem of files) {
      const fileName = typeof fileItem === 'string' ? fileItem : fileItem.name;
      const fullPath = path.join(resolvedDir, fileName);
      const ext = path.extname(fileName);
      const category = getCategory(ext);

      let subDir = 'Other';
      if (ruleType === 'category') {
        subDir = category;
      } else if (ruleType === 'extension') {
        subDir = ext ? ext.replace('.', '').toUpperCase() : 'NO_EXT';
      } else if (ruleType === 'camera') {
        const meta = await extractMetadata(fullPath, ext);
        if (meta.cameraMake && meta.cameraMake !== 'Unknown Make') {
          subDir = `Camera/${meta.cameraMake}`;
          if (meta.cameraModel && meta.cameraModel !== 'Unknown Model') {
            subDir += `/${meta.cameraModel}`;
          }
        } else {
          subDir = 'Non-Camera';
        }
      } else if (ruleType === 'music') {
        const meta = await extractMetadata(fullPath, ext);
        if (meta.artist && meta.artist !== 'Unknown Artist') {
          subDir = `Music/${meta.artist}`;
          if (meta.album && meta.album !== 'Unknown Album') {
            subDir += `/${meta.album}`;
          }
        } else {
          subDir = 'Audio-Unsorted';
        }
      } else if (ruleType === 'comfy') {
        const meta = await extractMetadata(fullPath, ext);
        if (meta.comfyModel && meta.comfyModel !== 'Not-Comfy') {
          subDir = `ComfyUI/${meta.comfyModel}`;
        } else {
          subDir = 'Standard-Images';
        }
      }

      const targetPath = path.join(resolvedDir, customTargetSubfolder, subDir, path.basename(fileName));
      finalOperations.push({
        sourcePath: fullPath,
        targetPath: targetPath
      });
    }
  } else {
    return res.status(400).json({ error: 'files list or operations array is required' });
  }

  const historyRecord = {
    id: `sort_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
    type: 'sort',
    timestamp: new Date().toISOString(),
    sourceDir: resolvedDir,
    targetDir: targetDir ? path.resolve(targetDir) : path.join(resolvedDir, customTargetSubfolder),
    mode: mode || 'move',
    conflictResolution: conflictResolution || 'rename',
    operations: [],
    undone: false
  };

  const results = [];

  for (const op of finalOperations) {
    const { sourcePath, targetPath } = op;
    const resolvedSource = path.resolve(sourcePath);
    let resolvedTarget = path.resolve(targetPath);

    if (!fs.existsSync(resolvedSource)) {
      results.push({ source: sourcePath, status: 'error', error: 'Source file not found' });
      continue;
    }

    try {
      if (fs.existsSync(resolvedTarget)) {
        if (conflictResolution === 'skip') {
          results.push({ source: sourcePath, status: 'skipped', target: targetPath });
          continue;
        } else if (conflictResolution === 'rename') {
          const parsed = path.parse(resolvedTarget);
          let counter = 1;
          let newTarget = path.join(parsed.dir, `${parsed.name} (${counter})${parsed.ext}`);
          while (fs.existsSync(newTarget)) {
            counter++;
            newTarget = path.join(parsed.dir, `${parsed.name} (${counter})${parsed.ext}`);
          }
          resolvedTarget = newTarget;
        }
      }

      const targetFolder = path.dirname(resolvedTarget);
      if (!fs.existsSync(targetFolder)) fs.mkdirSync(targetFolder, { recursive: true });

      if (mode === 'copy') {
        fs.copyFileSync(resolvedSource, resolvedTarget);
      } else {
        fs.renameSync(resolvedSource, resolvedTarget);
      }

      historyRecord.operations.push({
        source: resolvedSource.replace(/\\/g, '/'),
        target: resolvedTarget.replace(/\\/g, '/')
      });

      results.push({ source: sourcePath, status: 'success', target: resolvedTarget.replace(/\\/g, '/') });
    } catch (err) {
      results.push({ source: sourcePath, status: 'error', error: err.message });
    }
  }

  if (historyRecord.operations.length > 0) {
    const history = readJsonFile(HISTORY_FILE);
    history.unshift(historyRecord);
    writeJsonFile(HISTORY_FILE, history);
  }

  const successfulCount = results.filter(r => r.status === 'success').length;
  res.json({ success: true, sortedCount: successfulCount, results });
};

app.post('/api/sort', handleSmartSort);
app.post('/api/sort-smart', handleSmartSort);

// History & Undo APIs
app.get('/api/history', (req, res) => {
  res.json(readJsonFile(HISTORY_FILE));
});

app.post('/api/history/undo', async (req, res) => {
  const { historyId } = req.body;
  if (!historyId) return res.status(400).json({ error: 'historyId is required' });

  const history = readJsonFile(HISTORY_FILE);
  const recordIndex = history.findIndex(r => r.id === historyId);
  if (recordIndex === -1) return res.status(404).json({ error: 'Record not found' });

  const record = history[recordIndex];
  if (record.undone) return res.status(400).json({ error: 'This operation has already been undone' });

  try {
    if (record.type === 'rename') {
      const resolvedDir = path.resolve(record.directory);
      for (const op of record.operations) {
        const currentPath = path.join(resolvedDir, op.newName);
        const tempName = `${op.newName}.tmp-undo-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
        const tempPath = path.join(resolvedDir, tempName);
        const originalPath = path.join(resolvedDir, op.oldName);

        if (fs.existsSync(currentPath)) {
          await fs.promises.rename(currentPath, tempPath);
          await fs.promises.rename(tempPath, originalPath);
        }
      }
    } else if (record.type === 'compress') {
      const resolvedDir = path.resolve(record.directory);
      for (const op of record.operations) {
        if (record.settings.saveLocation === 'newFolder') {
          if (fs.existsSync(op.compressedPath)) await fs.promises.unlink(op.compressedPath);
        } else {
          const backupPath = path.join(resolvedDir, '.originals', op.originalName);
          if (fs.existsSync(backupPath)) {
            if (op.originalPath !== op.compressedPath && fs.existsSync(op.compressedPath)) {
              await fs.promises.unlink(op.compressedPath);
            }
            await fs.promises.copyFile(backupPath, op.originalPath);
          }
        }
      }
    } else if (record.type === 'sort') {
      for (const op of record.operations) {
        if (fs.existsSync(op.target)) {
          if (record.mode === 'move') {
            fs.mkdirSync(path.dirname(op.source), { recursive: true });
            fs.renameSync(op.target, op.source);
          } else {
            fs.unlinkSync(op.target);
          }
        }
      }
    }

    record.undone = true;
    history[recordIndex] = record;
    writeJsonFile(HISTORY_FILE, history);

    res.json({ success: true });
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

// Presets APIs
app.get('/api/presets', (req, res) => {
  res.json(readJsonFile(PRESETS_FILE));
});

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

app.delete('/api/presets/:id', (req, res) => {
  const presets = readJsonFile(PRESETS_FILE);
  const filtered = presets.filter(p => p.id !== req.params.id);
  writeJsonFile(PRESETS_FILE, filtered);
  res.json({ success: true, presets: filtered });
});

// Web Harvester APIs
app.get('/api/web-harvest/session-status', (req, res) => {
  try {
    res.json(checkSessionStatus());
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/web-harvest/clear-session', (req, res) => {
  try {
    res.json(clearSession());
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/web-harvest/scan', async (req, res) => {
  const { url, mode, scrollCount, scrollDelay, minWidth, minHeight, deepCrawlPosts, maxPostsToCrawl } = req.body;
  if (!url) return res.status(400).json({ error: 'La URL es requerida' });

  try {
    const result = await harvestWebImages({
      url,
      mode: mode || 'fast',
      scrollCount: scrollCount || 5,
      scrollDelay: scrollDelay || 800,
      minWidth: Number(minWidth) || 0,
      minHeight: Number(minHeight) || 0,
      deepCrawlPosts: Boolean(deepCrawlPosts),
      maxPostsToCrawl: Number(maxPostsToCrawl) !== undefined ? Number(maxPostsToCrawl) : 50
    });
    res.json(result);
  } catch (err) {
    console.error('Web harvest scan error:', err);
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/web-harvest/open-browser-session', async (req, res) => {
  const { url } = req.body;
  try {
    const result = await openBrowserSession(url || 'https://www.instagram.com/accounts/login/');
    res.json(result);
  } catch (err) {
    console.error('Open browser session error:', err);
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/web-harvest/proxy-image', async (req, res) => {
  const imgUrl = req.query.url;
  if (!imgUrl) return res.status(400).send('URL is required');

  try {
    const isInstagram = imgUrl.includes('cdninstagram.com') || imgUrl.includes('fbcdn.net');
    let reqReferer = 'https://www.instagram.com/';
    try {
      if (imgUrl.includes('behance.net')) {
        reqReferer = 'https://www.behance.net/';
      } else if (imgUrl.includes('artstation.com')) {
        reqReferer = 'https://www.artstation.com/';
      } else if (imgUrl.includes('pinimg.com')) {
        reqReferer = 'https://www.pinterest.com/';
      } else if (imgUrl.includes('twimg.com')) {
        reqReferer = 'https://twitter.com/';
      } else if (!isInstagram && imgUrl.startsWith('http')) {
        reqReferer = new URL(imgUrl).origin + '/';
      }
    } catch (e) {}

    const response = await fetch(imgUrl, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
        'Referer': reqReferer
      }
    });
    if (!response.ok) return res.status(response.status).send('Failed to fetch image');

    const contentType = response.headers.get('content-type') || 'image/jpeg';
    res.setHeader('Content-Type', contentType);
    res.setHeader('Cache-Control', 'public, max-age=86400');
    const buffer = await response.arrayBuffer();
    res.send(Buffer.from(buffer));
  } catch (err) {
    res.status(500).send(err.message);
  }
});

app.post('/api/web-harvest/download-batch', async (req, res) => {
  const { targetDirectory, images, options } = req.body;
  if (!targetDirectory || !images || !Array.isArray(images) || images.length === 0) {
    return res.status(400).json({ error: 'targetDirectory and non-empty images array are required' });
  }

  try {
    const downloadResult = await downloadBatchImages({
      targetDirectory,
      images,
      options: options || {}
    });

    // Record in history audit log
    if (downloadResult.downloadedCount > 0) {
      const historyRecord = {
        id: `harvest_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
        type: 'web_harvest',
        timestamp: new Date().toISOString(),
        directory: downloadResult.targetDirectory,
        downloadedCount: downloadResult.downloadedCount,
        failedCount: downloadResult.failedCount,
        operations: downloadResult.results.filter(r => r.success).map(r => ({
          source: r.url || 'Web Asset',
          target: r.path,
          filename: r.filename,
          size: r.size || 0
        })),
        undone: false
      };

      const history = readJsonFile(HISTORY_FILE);
      history.unshift(historyRecord);
      writeJsonFile(HISTORY_FILE, history);
    }

    res.json(downloadResult);
  } catch (err) {
    console.error('Batch download error:', err);
    res.status(500).json({ error: err.message });
  }
});

// Watermark & Signature Cleaner Endpoints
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

  // Spawn daemon in background
  if (!daemonProcess) {
    const daemonScript = path.join(__dirname, 'watermark_daemon.py');
    console.log('[Server] Launching Watermark Inpainting Daemon in background...');
    daemonProcess = exec(`"${PYTHON_PATH}" "${daemonScript}"`, { maxBuffer: 1024 * 1024 * 10 });
    daemonProcess.on('exit', () => { daemonProcess = null; });
  }

  // Poll for health up to 5 seconds
  for (let i = 0; i < 15; i++) {
    await new Promise(r => setTimeout(r, 400));
    try {
      const res = await fetch(`${DAEMON_URL}/health`, { signal: AbortSignal.timeout(1000) });
      if (res.ok) {
        console.log('[Server] Watermark Daemon connected & ready!');
        return true;
      }
    } catch (e) {}
  }
  return false;
}

// Auto-start daemon on boot
ensureWatermarkDaemon().catch(e => console.warn('Daemon auto-start notice:', e.message));

app.post('/api/watermark/preview', async (req, res) => {
  const { filePath, settings = {} } = req.body;
  if (!filePath || !fs.existsSync(filePath)) {
    return res.status(400).json({ error: 'Valid filePath is required' });
  }

  await ensureWatermarkDaemon();

  const previewDir = path.join(__dirname, '.preview_cache');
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
      bboxes: result.bboxes || [],
      durationMs: result.duration_ms || 0
    });
  } catch (err) {
    console.error('Preview error:', err);
    res.status(500).json({ error: err.message });
  }
});

// Real-time Live Batch Streaming with SSE
app.get('/api/watermark/clean-stream', async (req, res) => {
  const { directory, filesJson, settingsJson } = req.query;
  if (!directory || !filesJson) {
    return res.status(400).send('directory and filesJson required');
  }

  let files = [];
  let settings = {};
  try {
    files = JSON.parse(filesJson);
    settings = settingsJson ? JSON.parse(settingsJson) : {};
  } catch (e) {
    return res.status(400).send('Invalid JSON parameters');
  }

  await ensureWatermarkDaemon();

  const subfolder = settings.subfolderName || 'Limpias_Sin_Marcas';
  const outDir = path.join(directory, subfolder);
  if (!fs.existsSync(outDir)) fs.mkdirSync(outDir, { recursive: true });

  // Set up SSE headers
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
        durationMs: dResult.duration_ms || 0,
        outputPath: targetPath.replace(/\\/g, '/')
      };
      results.push(itemResult);

      // Send real-time SSE event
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

  // Record into History Audit Log
  const cleanedCount = results.filter(r => r.ok).length;
  if (cleanedCount > 0) {
    const historyRecord = {
      id: `watermark_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      type: 'watermark_cleaner',
      timestamp: new Date().toISOString(),
      directory: outDir.replace(/\\/g, '/'),
      cleanedCount: cleanedCount,
      operations: results.filter(r => r.ok).map(r => ({
        source: path.join(directory, r.filename).replace(/\\/g, '/'),
        target: r.outputPath,
        filename: r.filename,
        detected: r.detected
      })),
      undone: false
    };
    const history = readJsonFile(HISTORY_FILE);
    history.unshift(historyRecord);
    writeJsonFile(HISTORY_FILE, history);
  }

  // Send complete event
  res.write(`data: ${JSON.stringify({ type: 'complete', total: files.length, cleanedCount: cleanedCount, outputDirectory: outDir.replace(/\\/g, '/'), results })}\n\n`);
  res.end();
});

app.get('/api/system-info', (req, res) => {
  res.json({ cpuCores: os.cpus().length });
});

// Serve Vite frontend build if present
const distPath = path.join(__dirname, 'dist');
if (fs.existsSync(distPath)) {
  app.use(express.static(distPath));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api')) return next();
    res.sendFile(path.join(distPath, 'index.html'));
  });
}

app.listen(PORT, () => {
  console.log(`Toxicus Suite local server running at http://localhost:${PORT}`);
});
