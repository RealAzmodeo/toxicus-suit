import express from 'express';
import cors from 'cors';
import fs from 'fs';
import path from 'path';
import exifr from 'exifr';
import * as musicMetadata from 'music-metadata';
import pdfParse from 'pdf-parse';
import { exec } from 'child_process';
import { safeWindowsRename, CATEGORIES, getCategory } from '../../packages/toxicus-core/fsUtils.js';
import { addHistoryRecord, getHistory, undoHistoryRecord } from '../../packages/toxicus-core/historyManager.js';

const app = express();
const PORT = 3011; // Backend port for FileOps

app.use(cors());
app.use(express.json({ limit: '50mb' }));

// Helper: Extract ComfyUI / SD AI checkpoint model
function extractComfyModelFromImage(filePath, extLower) {
  try {
    // 1. Check for companion .workflow.json
    const companionJson = filePath.replace(/\.[^.]+$/, '.workflow.json');
    if (fs.existsSync(companionJson)) {
      try {
        const jsonContent = JSON.parse(fs.readFileSync(companionJson, 'utf8'));
        const prompt = jsonContent.prompt || jsonContent;
        for (const k of Object.keys(prompt)) {
          const n = prompt[k];
          if (n?.inputs?.ckpt_name) return path.parse(n.inputs.ckpt_name).name;
          if (n?.inputs?.model_name) return path.parse(n.inputs.model_name).name;
          if (n?.inputs?.unet_name) return path.parse(n.inputs.unet_name).name;
        }
      } catch (e) {}
    }

    // 2. If PNG, parse tEXt chunks
    if (extLower === '.png') {
      const fd = fs.openSync(filePath, 'r');
      const header = Buffer.alloc(8);
      fs.readSync(fd, header, 0, 8, 0);
      if (header.toString('hex') !== '89504e470d0a1a0a') {
        fs.closeSync(fd);
        return null;
      }

      const stat = fs.fstatSync(fd);
      const maxRead = Math.min(stat.size, 1024 * 1024);
      const chunkBuf = Buffer.alloc(maxRead);
      fs.readSync(fd, chunkBuf, 0, maxRead, 0);
      fs.closeSync(fd);

      let pos = 8;
      while (pos + 12 <= maxRead) {
        const len = chunkBuf.readUInt32BE(pos);
        const type = chunkBuf.toString('ascii', pos + 4, pos + 8);
        if (pos + 12 + len > maxRead) break;

        if (type === 'tEXt') {
          const data = chunkBuf.subarray(pos + 8, pos + 8 + len);
          let nullIdx = 0;
          while (nullIdx < data.length && data[nullIdx] !== 0) nullIdx++;
          const keyword = data.toString('ascii', 0, nullIdx);
          const val = data.toString('utf8', nullIdx + 1);

          if (keyword === 'prompt') {
            try {
              const parsed = JSON.parse(val);
              for (const k of Object.keys(parsed)) {
                const n = parsed[k];
                if (n?.inputs?.ckpt_name) return path.parse(n.inputs.ckpt_name).name;
                if (n?.inputs?.model_name) return path.parse(n.inputs.model_name).name;
                if (n?.inputs?.unet_name) return path.parse(n.inputs.unet_name).name;
              }
            } catch (e) {}
          }

          if (keyword === 'parameters') {
            const match = val.match(/Model:\s*([^,\n]+)/);
            if (match && match[1]) return match[1].trim();
          }
        }

        if (type === 'IEND') break;
        pos += 12 + len;
      }
    }
  } catch (err) {}
  return null;
}

// Helper: Extract rich metadata
async function extractMetadata(filePath, ext) {
  const metadata = {
    cameraMake: null,
    cameraModel: null,
    artist: null,
    album: null,
    audioTitle: null,
    comfyModel: 'Not-Comfy'
  };

  const extLower = ext.toLowerCase();

  // EXIF & AI Checkpoint
  if (CATEGORIES.Images.includes(extLower)) {
    try {
      const exif = await exifr.parse(filePath);
      if (exif) {
        if (exif.Make) metadata.cameraMake = exif.Make.trim();
        if (exif.Model) metadata.cameraModel = exif.Model.trim();
      }
    } catch (e) {}

    const aiModel = extractComfyModelFromImage(filePath, extLower);
    if (aiModel) metadata.comfyModel = aiModel;
  }

  // Audio
  if (CATEGORIES.Audio.includes(extLower)) {
    try {
      const audio = await musicMetadata.parseFile(filePath);
      if (audio?.common) {
        if (audio.common.artist) metadata.artist = audio.common.artist.trim();
        if (audio.common.album) metadata.album = audio.common.album.trim();
        if (audio.common.title) metadata.audioTitle = audio.common.title.trim();
      }
    } catch (e) {}
  }

  return metadata;
}

// Recursive scan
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
      if (isRecursive && !entry.name.startsWith('.') && entry.name !== 'Organized' && entry.name !== 'node_modules') {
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

// Native Folder Picker
app.get('/api/pick-folder', (req, res) => {
  const psScript = `
    Add-Type -AssemblyName System.Windows.Forms
    $dialog = New-Object System.Windows.Forms.FolderBrowserDialog
    $dialog.Description = "Selecciona una carpeta para Toxicus FileOps"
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
  if (!rawPath) return res.status(400).json({ error: 'Directory path is required' });

  const resolvedPath = path.resolve(rawPath);
  try {
    if (!fs.existsSync(resolvedPath)) return res.status(404).json({ error: `Carpeta no encontrada: ${resolvedPath}` });
    const files = await scanDirectory(resolvedPath, resolvedPath, req.query.recursive !== 'false');
    res.json({ directory: resolvedPath, files });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Batch Rename with safeWindowsRename
app.post('/api/rename', async (req, res) => {
  const { directory, operations } = req.body;
  if (!directory || !operations || !Array.isArray(operations)) {
    return res.status(400).json({ error: 'directory and operations array required' });
  }

  const resolvedDir = path.resolve(directory);
  const renamed = [];

  try {
    for (const op of operations) {
      if (op.oldName === op.newName) continue;
      const oldPath = path.join(resolvedDir, op.oldName);
      const newPath = path.join(resolvedDir, op.newName);

      await safeWindowsRename(oldPath, newPath);
      renamed.push({
        source: oldPath.replace(/\\/g, '/'),
        target: newPath.replace(/\\/g, '/'),
        oldName: op.oldName,
        newName: op.newName
      });
    }

    if (renamed.length > 0) {
      addHistoryRecord({
        appName: 'Toxicus FileOps',
        type: 'rename',
        directory: resolvedDir.replace(/\\/g, '/'),
        operations: renamed
      });
    }

    res.json({ success: true, renamedCount: renamed.length });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Smart Sorter
app.post('/api/sort', async (req, res) => {
  const { directory, files, ruleType = 'category', mode = 'move', customTargetSubfolder = 'Organized' } = req.body;
  if (!directory || !files || !Array.isArray(files)) {
    return res.status(400).json({ error: 'directory and files array required' });
  }

  const resolvedDir = path.resolve(directory);
  const operations = [];

  try {
    for (const fileItem of files) {
      const fileName = typeof fileItem === 'string' ? fileItem : fileItem.name;
      const fullPath = path.join(resolvedDir, fileName);
      const ext = path.extname(fileName);
      const category = getCategory(ext);

      let subDir = category;
      if (ruleType === 'extension') subDir = ext ? ext.replace('.', '').toUpperCase() : 'NO_EXT';

      const targetPath = path.join(resolvedDir, customTargetSubfolder, subDir, path.basename(fileName));
      const targetDir = path.dirname(targetPath);
      if (!fs.existsSync(targetDir)) fs.mkdirSync(targetDir, { recursive: true });

      if (mode === 'copy') {
        fs.copyFileSync(fullPath, targetPath);
      } else {
        await safeWindowsRename(fullPath, targetPath);
      }

      operations.push({
        source: fullPath.replace(/\\/g, '/'),
        target: targetPath.replace(/\\/g, '/')
      });
    }

    if (operations.length > 0) {
      addHistoryRecord({
        appName: 'Toxicus FileOps',
        type: 'sort',
        directory: resolvedDir.replace(/\\/g, '/'),
        mode,
        operations
      });
    }

    res.json({ success: true, sortedCount: operations.length });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// History Endpoints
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
  console.log(`[Toxicus FileOps] Backend running at http://localhost:${PORT}`);
});
