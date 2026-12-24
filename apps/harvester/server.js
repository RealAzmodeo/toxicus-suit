import express from 'express';
import cors from 'cors';
import fs from 'fs';
import path from 'path';
import { exec } from 'child_process';
import { harvestWebImages, openBrowserSession, downloadBatchImages, checkSessionStatus, clearSession } from './webHarvester.js';
import { scanDirectorySafe } from '../../packages/toxicus-core/fsUtils.js';
import { addHistoryRecord, getHistory, undoHistoryRecord } from '../../packages/toxicus-core/historyManager.js';
import { indexArticleToBrain } from '../../packages/toxicus-core/brainManager.js';

const app = express();
const PORT = 3014; // Backend port for Harvester

app.use(cors());
app.use(express.json({ limit: '50mb' }));

// Pick Folder
app.get('/api/pick-folder', (req, res) => {
  const psScript = `
    Add-Type -AssemblyName System.Windows.Forms
    $dialog = New-Object System.Windows.Forms.FolderBrowserDialog
    $dialog.Description = "Selecciona una carpeta para guardar las descargas de Toxicus Harvester"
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

// Session Status
app.get('/api/web-harvest/session-status', (req, res) => {
  try {
    res.json(checkSessionStatus());
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Clear Session
app.post('/api/web-harvest/clear-session', (req, res) => {
  try {
    res.json(clearSession());
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Scan Any Web URL
app.post('/api/web-harvest/scan', async (req, res) => {
  const { url, mode, scrollCount, scrollDelay, minWidth, minHeight, deepCrawlPosts, maxPostsToCrawl } = req.body;
  if (!url) return res.status(400).json({ error: 'URL is required' });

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
    res.status(500).json({ error: err.message });
  }
});

// Open Browser Session (Login assistance for ANY URL)
app.post('/api/web-harvest/open-browser-session', async (req, res) => {
  const { url } = req.body;
  try {
    const result = await openBrowserSession(url || 'https://www.google.com');
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Proxy Image to bypass CORS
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
        'Referer': reqReferer,
        'Accept': 'image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8'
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

// Download Batch Images, Documents & Media + Auto-Index to Brain
app.post('/api/web-harvest/download-batch', async (req, res) => {
  const { targetDirectory, images, documents, media, article, options } = req.body;
  if (!targetDirectory) {
    return res.status(400).json({ error: 'targetDirectory is required' });
  }

  try {
    const downloadResult = await downloadBatchImages({
      targetDirectory,
      images: images || [],
      documents: documents || [],
      media: media || [],
      article: article || null,
      options: options || {}
    });

    if (downloadResult.downloadedCount > 0) {
      // 1. Add to Reversible History
      addHistoryRecord({
        appName: 'Toxicus Harvester',
        type: 'web_harvest',
        directory: downloadResult.targetDirectory,
        downloadedCount: downloadResult.downloadedCount,
        operations: downloadResult.results.filter(r => r.success).map(r => ({
          source: r.url || 'Web Asset',
          target: r.path,
          filename: r.filename
        }))
      });

      // 2. Index to Toxicus Brain Wiki
      if (article) {
        indexArticleToBrain({
          title: article.title || 'Web Harvest Article',
          sourceUrl: options?.sourceUrl || '',
          directory: downloadResult.targetDirectory,
          author: article.author || 'Web',
          description: article.description || '',
          summary: article.summary || '',
          assets: downloadResult.results.filter(r => r.success).map(r => ({
            filename: r.filename,
            path: r.path,
            type: r.type,
            url: r.url
          }))
        });
      }
    }

    res.json(downloadResult);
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
  console.log(`[Toxicus Harvester] Universal Backend running at http://localhost:${PORT}`);
});
