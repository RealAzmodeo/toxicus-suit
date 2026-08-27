import express from 'express';
import cors from 'cors';
import fs from 'fs';
import path from 'path';
import zlib from 'zlib';
import exifr from 'exifr';
import * as musicMetadata from 'music-metadata';
import pdfParse from 'pdf-parse';
import { fileURLToPath } from 'url';
import net from 'net';
import { exec } from 'child_process';

const app = express();
const PORT = 3003; // Shifted to 3003 to avoid collisions

// App Data Paths
const HISTORY_FILE = 'C:\\Users\\Germán\\.gemini\\antigravity\\sorter-history.json';
const PRESETS_FILE = 'C:\\Users\\Germán\\.gemini\\antigravity\\sorter-presets.json';

app.use(cors());
app.use(express.json({ limit: '10mb' }));

// Helper: Ensure JSON file operations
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

// Launcher Helpers
const checkPortActive = (port) => {
  return new Promise((resolve) => {
    const socket = new net.Socket();
    socket.setTimeout(800);
    socket.on('connect', () => {
      socket.destroy();
      resolve(true);
    });
    socket.on('timeout', () => {
      socket.destroy();
      resolve(false);
    });
    socket.on('error', () => {
      socket.destroy();
      resolve(false);
    });
    socket.connect(port, '127.0.0.1');
  });
};

// ComfyUI PNG prompt chunk parser
function extractComfyModelFromPng(filePath) {
  let fd;
  try {
    fd = fs.openSync(filePath, 'r');
    const sig = Buffer.alloc(8);
    fs.readSync(fd, sig, 0, 8, 0);
    if (sig.toString('hex') !== '89504e470d0a1a0a') {
      return null;
    }

    let offset = 8;
    const fileStats = fs.fstatSync(fd);
    
    while (offset < fileStats.size) {
      const headerBuf = Buffer.alloc(8);
      const readBytes = fs.readSync(fd, headerBuf, 0, 8, offset);
      if (readBytes < 8) break;

      const chunkLength = headerBuf.readUInt32BE(0);
      const chunkType = headerBuf.toString('ascii', 4, 8);

      if (chunkType === 'IEND') break;
      if (chunkType === 'IDAT') break; // Stop reading image pixel data to save CPU/Memory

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
            // iTXt
            const compressionFlag = dataBuf[keywordEnd + 1];
            const compressionMethod = dataBuf[keywordEnd + 2];
            
            let langEnd = keywordEnd + 3;
            while (langEnd < dataBuf.length && dataBuf[langEnd] !== 0) {
              langEnd++;
            }
            
            let transEnd = langEnd + 1;
            while (transEnd < dataBuf.length && dataBuf[transEnd] !== 0) {
              transEnd++;
            }

            const textStart = transEnd + 1;
            const textBuffer = dataBuf.subarray(textStart);

            if (compressionFlag === 1) {
              try {
                text = zlib.inflateSync(textBuffer).toString('utf8');
              } catch (err) {
                console.error('Failed to decompress Comfy prompt iTXt chunk:', err);
              }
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
            } catch (e) {
              // Parse fail
            }
          }
        }
      }

      offset += 8 + chunkLength + 4;
    }
  } catch (err) {
    console.error('Error parsing ComfyUI PNG metadata:', err);
  } finally {
    if (fd !== undefined) {
      try {
        fs.closeSync(fd);
      } catch (e) {}
    }
  }
  return null;
}

// Categorize extensions
const CATEGORIES = {
  Images: ['.jpg', '.jpeg', '.png', '.gif', '.webp', '.svg', '.bmp', '.tiff', '.heic', '.heif'],
  Audio: ['.mp3', '.wav', '.flac', '.ogg', '.m4a', '.wma', '.aac', '.opus'],
  Videos: ['.mp4', '.mkv', '.avi', '.mov', '.wmv', '.flv', '.webm'],
  Documents: ['.pdf', '.docx', '.doc', '.xlsx', '.xls', '.pptx', '.ppt', '.txt', '.csv', '.md', '.epub', '.rtf'],
  Archives: ['.zip', '.rar', '.tar', '.gz', '.7z', '.iso', '.dmg'],
  Code: ['.js', '.jsx', '.ts', '.tsx', '.py', '.html', '.css', '.json', '.cpp', '.c', '.h', '.cs', '.go', '.rs', '.sh', '.bat', '.ps1']
};

const getCategory = (ext) => {
  for (const [cat, extList] of Object.entries(CATEGORIES)) {
    if (extList.includes(ext.toLowerCase())) {
      return cat;
    }
  }
  return 'Other';
};

// Safe Metadata Extraction
async function extractMetadata(filePath, ext) {
  const metadata = {
    comfyModel: 'Not-Comfy',
    dateTaken: null,
    cameraMake: 'Unknown Make',
    cameraModel: 'Unknown Model',
    dimensions: null,
    artist: 'Unknown Artist',
    album: 'Unknown Album',
    genre: 'Unknown Genre',
    audioYear: 'Unknown Year',
    audioTitle: null,
    pdfAuthor: 'Unknown Author',
    pdfCreator: 'Unknown Creator',
    pdfTitle: null
  };

  try {
    const extLower = ext.toLowerCase();

    // 1. Check ComfyUI Image model
    if (extLower === '.png') {
      const model = extractComfyModelFromPng(filePath);
      if (model) {
        metadata.comfyModel = model;
      }
    }

    // 2. EXIF metadata
    if (CATEGORIES.Images.includes(extLower)) {
      try {
        const exif = await exifr.parse(filePath);
        if (exif) {
          if (exif.DateTimeOriginal) {
            metadata.dateTaken = new Date(exif.DateTimeOriginal).toISOString();
          } else if (exif.CreateDate) {
            metadata.dateTaken = new Date(exif.CreateDate).toISOString();
          }
          if (exif.Make) metadata.cameraMake = exif.Make.trim();
          if (exif.Model) metadata.cameraModel = exif.Model.trim();
          if (exif.ExifImageWidth && exif.ExifImageHeight) {
            metadata.dimensions = `${exif.ExifImageWidth}x${exif.ExifImageHeight}`;
          }
        }
      } catch (exifErr) {
        // Suppress exif library exceptions on non-exif images
      }
    }

    // 3. Audio tags
    if (CATEGORIES.Audio.includes(extLower)) {
      try {
        const audio = await musicMetadata.parseFile(filePath);
        if (audio && audio.common) {
          if (audio.common.artist) metadata.artist = audio.common.artist.trim();
          if (audio.common.album) metadata.album = audio.common.album.trim();
          if (audio.common.genre && audio.common.genre.length > 0) {
            metadata.genre = audio.common.genre[0].trim();
          }
          if (audio.common.year) metadata.audioYear = String(audio.common.year);
          if (audio.common.title) metadata.audioTitle = audio.common.title.trim();
        }
      } catch (audioErr) {
        // Suppress audio tag errors
      }
    }

    // 4. PDF metadata
    if (extLower === '.pdf') {
      try {
        const pdfBuf = fs.readFileSync(filePath);
        const pdfData = await pdfParse(pdfBuf);
        if (pdfData && pdfData.info) {
          if (pdfData.info.Author) metadata.pdfAuthor = pdfData.info.Author.trim();
          if (pdfData.info.Creator) metadata.pdfCreator = pdfData.info.Creator.trim();
          if (pdfData.info.Title) metadata.pdfTitle = pdfData.info.Title.trim();
        }
      } catch (pdfErr) {
        // Suppress pdf reader errors
      }
    }
  } catch (err) {
    console.error('Metadata extraction error for ' + filePath, err);
  }

  return metadata;
}

// Recursive Directory Scan
async function scanDirectory(dir, isRecursive, fileList = []) {
  const entries = await fs.promises.readdir(dir, { withFileTypes: true });

  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);

    if (entry.isDirectory()) {
      if (isRecursive && !entry.name.startsWith('.')) {
        await scanDirectory(fullPath, isRecursive, fileList);
      }
    } else {
      const ext = path.extname(entry.name);
      try {
        const stats = await fs.promises.stat(fullPath);
        const category = getCategory(ext);

        const metadata = await extractMetadata(fullPath, ext);

        fileList.push({
          fileName: entry.name,
          baseName: path.parse(entry.name).name,
          ext: ext,
          size: stats.size,
          birthtime: stats.birthtime.toISOString(),
          mtime: stats.mtime.toISOString(),
          category: category,
          absolutePath: fullPath.replace(/\\/g, '/'),
          metadata: metadata
        });
      } catch (e) {
        console.error('Failed parsing stats for ' + fullPath, e);
      }
    }
  }
  return fileList;
}

// Endpoint: Scan Directory
app.get('/api/scan', async (req, res) => {
  const { path: dirPath, recursive } = req.query;

  if (!dirPath) {
    return res.status(400).json({ error: 'Directory path is required' });
  }

  const resolvedPath = path.resolve(dirPath);
  try {
    if (!fs.existsSync(resolvedPath)) {
      return res.status(404).json({ error: 'Directory does not exist' });
    }

    const stat = fs.statSync(resolvedPath);
    if (!stat.isDirectory()) {
      return res.status(400).json({ error: 'Path must be a valid directory' });
    }

    const files = await scanDirectory(resolvedPath, recursive === 'true');
    res.json({ files });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Endpoint: Execute Sorter operations
app.post('/api/execute', async (req, res) => {
  const { operations, mode, conflictResolution, sourceDir, targetDir } = req.body;

  if (!operations || !Array.isArray(operations) || !targetDir) {
    return res.status(400).json({ error: 'Operations list and Target directory are required' });
  }

  const historyRecord = {
    id: Date.now().toString(),
    date: new Date().toISOString(),
    sourceDir: sourceDir,
    targetDir: targetDir,
    mode: mode, // 'move' or 'copy'
    conflictResolution: conflictResolution, // 'rename', 'skip', 'overwrite'
    operations: [],
    undone: false
  };

  const results = [];

  for (const op of operations) {
    const { sourcePath, targetPath } = op;
    const resolvedSource = path.resolve(sourcePath);
    let resolvedTarget = path.resolve(targetPath);

    if (!fs.existsSync(resolvedSource)) {
      results.push({ source: sourcePath, status: 'error', error: 'Source file not found' });
      continue;
    }

    try {
      // Conflict Resolution logic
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

      // Create target directory if it doesn't exist
      const targetFolder = path.dirname(resolvedTarget);
      if (!fs.existsSync(targetFolder)) {
        fs.mkdirSync(targetFolder, { recursive: true });
      }

      if (mode === 'copy') {
        fs.copyFileSync(resolvedSource, resolvedTarget);
      } else {
        // Move mode
        fs.renameSync(resolvedSource, resolvedTarget);
      }

      historyRecord.operations.push({
        source: resolvedSource.replace(/\\/g, '/'),
        target: resolvedTarget.replace(/\\/g, '/'),
        originalTarget: path.resolve(targetPath).replace(/\\/g, '/')
      });

      results.push({
        source: sourcePath,
        status: 'success',
        target: resolvedTarget.replace(/\\/g, '/')
      });
    } catch (err) {
      console.error(`Operation failed from ${sourcePath} to ${resolvedTarget}:`, err);
      results.push({ source: sourcePath, status: 'error', error: err.message });
    }
  }

  // Save history log
  if (historyRecord.operations.length > 0) {
    const history = readJsonFile(HISTORY_FILE);
    history.unshift(historyRecord);
    writeJsonFile(HISTORY_FILE, history);
  }

  res.json({ success: true, results });
});

// Endpoint: Undo operations
app.post('/api/history/undo', async (req, res) => {
  const { historyId } = req.body;
  if (!historyId) {
    return res.status(400).json({ error: 'historyId is required' });
  }

  const history = readJsonFile(HISTORY_FILE);
  const recordIndex = history.findIndex(r => r.id === historyId);

  if (recordIndex === -1) {
    return res.status(404).json({ error: 'History record not found' });
  }

  const record = history[recordIndex];
  if (record.undone) {
    return res.status(400).json({ error: 'This execution has already been undone' });
  }

  const undoneOps = [];
  try {
    for (const op of record.operations) {
      const sourcePath = op.source;
      const targetPath = op.target;

      if (fs.existsSync(targetPath)) {
        if (record.mode === 'move') {
          const sourceFolder = path.dirname(sourcePath);
          if (!fs.existsSync(sourceFolder)) {
            fs.mkdirSync(sourceFolder, { recursive: true });
          }
          fs.renameSync(targetPath, sourcePath);
        } else {
          fs.unlinkSync(targetPath);
        }
        undoneOps.push(op);
      }
    }

    record.undone = true;
    history[recordIndex] = record;
    writeJsonFile(HISTORY_FILE, history);

    res.json({ success: true, undoneCount: undoneOps.length });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Endpoint: History API
app.get('/api/history', (req, res) => {
  res.json(readJsonFile(HISTORY_FILE));
});

app.delete('/api/history/:id', (req, res) => {
  const history = readJsonFile(HISTORY_FILE);
  const filtered = history.filter(h => h.id !== req.params.id);
  writeJsonFile(HISTORY_FILE, filtered);
  res.json({ success: true });
});

// Endpoint: Presets API
app.get('/api/presets', (req, res) => {
  res.json(readJsonFile(PRESETS_FILE));
});

app.post('/api/presets', (req, res) => {
  const { preset } = req.body;
  if (!preset || !preset.name || !preset.pattern) {
    return res.status(400).json({ error: 'Preset name and pattern are required' });
  }

  const presets = readJsonFile(PRESETS_FILE);
  const existingIdx = presets.findIndex(p => p.id === preset.id);

  if (existingIdx !== -1) {
    presets[existingIdx] = preset;
  } else {
    presets.push(preset);
  }

  writeJsonFile(PRESETS_FILE, presets);
  res.json({ success: true, presets });
});

app.delete('/api/presets/:id', (req, res) => {
  const presets = readJsonFile(PRESETS_FILE);
  const filtered = presets.filter(p => p.id !== req.params.id);
  writeJsonFile(PRESETS_FILE, filtered);
  res.json({ success: true, presets: filtered });
});

// Launcher Endpoint: Status check
app.get('/api/launcher/status', async (req, res) => {
  const { app: appName } = req.query;
  const port = appName === 'reducer' ? 3001 : appName === 'namer' ? 3002 : null;

  if (!port) {
    return res.status(400).json({ error: 'Invalid app name' });
  }

  const isActive = await checkPortActive(port);
  res.json({ active: isActive });
});

// Launcher Endpoint: Start app in background
app.post('/api/launcher/start', async (req, res) => {
  const { app: appName } = req.body;
  const projectDir = appName === 'reducer' 
    ? 'D:\\Proyectos\\Antigravity Offline\\Size-reducer' 
    : appName === 'namer' 
      ? 'D:\\Proyectos\\Antigravity Offline\\File-namer' 
      : null;

  if (!projectDir) {
    return res.status(400).json({ error: 'Invalid app name' });
  }

  try {
    // Run node server.js directly in background to avoid opening redundant browser tabs
    exec('start /min node server.js', { cwd: projectDir });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Serve frontend assets in production
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const distPath = path.join(__dirname, 'dist');
if (fs.existsSync(distPath)) {
  app.use(express.static(distPath));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api')) {
      return next();
    }
    res.sendFile(path.join(distPath, 'index.html'));
  });
}

app.listen(PORT, async () => {
  console.log(`FileSorter local server running at http://localhost:${PORT}`);
  
  const appsToLaunch = [
    { name: 'reducer', path: 'D:\\Proyectos\\Antigravity Offline\\Size-reducer', port: 3001 },
    { name: 'namer', path: 'D:\\Proyectos\\Antigravity Offline\\File-namer', port: 3002 }
  ];
  
  for (const app of appsToLaunch) {
    try {
      const active = await checkPortActive(app.port);
      if (!active) {
        exec('start /min node server.js', { cwd: app.path });
        console.log(`Auto-launched ${app.name} server on port ${app.port}.`);
      } else {
        console.log(`${app.name} server is already running on port ${app.port}.`);
      }
    } catch (err) {
      console.error(`Error auto-launching ${app.name}:`, err);
    }
  }
});
