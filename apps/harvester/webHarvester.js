import puppeteer from 'puppeteer-core';
import fs from 'fs';
import path from 'path';
import os from 'os';
import { URL } from 'url';
import { execSync } from 'child_process';

// Default session directory for persistent logins (Instagram, Pinterest, ArtStation, Twitter/X, Patreon, etc.)
const BROWSER_SESSION_DIR = path.join(os.homedir(), '.gemini', 'antigravity', 'toxicus-browser-session');

// Singleton tracker for active interactive browser window
let activeBrowserSession = null;

export function cleanupSessionLocks() {
  try {
    const lockFiles = ['SingletonLock', 'SingletonCookie', 'SingletonSocket', 'lockfile'];
    for (const f of lockFiles) {
      const p = path.join(BROWSER_SESSION_DIR, f);
      if (fs.existsSync(p)) {
        try { fs.unlinkSync(p); } catch (e) {}
      }
    }
  } catch (e) {}
}

export function checkSessionStatus() {
  const cookiePath = path.join(BROWSER_SESSION_DIR, 'Default', 'Network', 'Cookies');
  const hasCookies = fs.existsSync(cookiePath);
  return {
    hasCookies,
    sessionDir: BROWSER_SESSION_DIR
  };
}

export async function clearSession() {
  try {
    if (activeBrowserSession && activeBrowserSession.isConnected()) {
      await activeBrowserSession.close().catch(() => {});
      activeBrowserSession = null;
      await new Promise(r => setTimeout(r, 500));
    }

    if (fs.existsSync(BROWSER_SESSION_DIR)) {
      fs.rmSync(BROWSER_SESSION_DIR, { recursive: true, force: true });
    }
    fs.mkdirSync(BROWSER_SESSION_DIR, { recursive: true });
    return { success: true, message: 'Sesión reiniciada con éxito.' };
  } catch (e) {
    return { success: false, error: e.message };
  }
}

export function findBrowserExecutable() {
  const possiblePaths = [
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    path.join(os.homedir(), 'AppData\\Local\\Google\\Chrome\\Application\\chrome.exe'),
    'C:\\Program Files\\BraveSoftware\\Brave-Browser\\Application\\brave.exe',
    path.join(os.homedir(), 'AppData\\Local\\BraveSoftware\\Brave-Browser\\Application\\brave.exe'),
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
    path.join(os.homedir(), 'AppData\\Local\\Microsoft\\Edge\\Application\\msedge.exe'),
  ];

  for (const exePath of possiblePaths) {
    if (fs.existsSync(exePath)) {
      return exePath;
    }
  }
  return null;
}

export async function openBrowserSession(targetUrl = 'https://www.google.com') {
  if (activeBrowserSession && activeBrowserSession.isConnected()) {
    try {
      const pages = await activeBrowserSession.pages();
      const page = pages.length > 0 ? pages[0] : await activeBrowserSession.newPage();
      if (targetUrl) {
        await page.goto(targetUrl, { waitUntil: 'domcontentloaded' }).catch(() => {});
      }
      await page.bringToFront().catch(() => {});
      return { success: true, message: 'Ventana de inicio de sesión activa traída al frente.' };
    } catch (e) {
      activeBrowserSession = null;
    }
  }

  cleanupSessionLocks();
  const executablePath = findBrowserExecutable();
  if (!executablePath) {
    throw new Error('No se encontró Chrome, Brave o Edge instalado en el sistema.');
  }

  fs.mkdirSync(BROWSER_SESSION_DIR, { recursive: true });

  const browser = await puppeteer.launch({
    executablePath,
    headless: false,
    userDataDir: BROWSER_SESSION_DIR,
    defaultViewport: null,
    ignoreDefaultArgs: ['--enable-automation', '--no-sandbox', '--disable-setuid-sandbox'],
    args: [
      '--start-maximized',
      '--disable-blink-features=AutomationControlled',
      '--no-first-run',
      '--no-default-browser-check'
    ]
  });

  activeBrowserSession = browser;

  const pages = await browser.pages();
  const page = pages.length > 0 ? pages[0] : await browser.newPage();

  page.on('close', () => {
    browser.pages().then(p => {
      if (p.length === 0) activeBrowserSession = null;
    }).catch(() => { activeBrowserSession = null; });
  });

  browser.on('disconnected', () => {
    activeBrowserSession = null;
  });

  await page.goto(targetUrl, { waitUntil: 'domcontentloaded' }).catch(() => {});
  return { success: true, message: `Navegador interactivo abierto en ${targetUrl}. Inicia sesión cuando lo desees.` };
}

/**
 * Universal Scraper for Any Webpage (Images, Documents, Media, Article Text)
 */
export async function harvestWebImages(options) {
  const {
    url,
    mode = 'fast',
    scrollCount = 5,
    scrollDelay = 800,
    minWidth = 0,
    minHeight = 0,
    deepCrawlPosts = true,
    maxPostsToCrawl = 50,
    assetTypes = ['images', 'documents', 'media', 'text']
  } = options;

  if (!url) throw new Error('URL es obligatoria');

  const executablePath = findBrowserExecutable();
  if (!executablePath) throw new Error('No se encontró navegador compatible (Chrome/Brave/Edge).');

  if (activeBrowserSession && activeBrowserSession.isConnected()) {
    try {
      await activeBrowserSession.close().catch(() => {});
    } catch (e) {}
    activeBrowserSession = null;
    await new Promise(r => setTimeout(r, 600));
  }

  cleanupSessionLocks();

  const isHeadless = mode === 'fast';
  const browser = await puppeteer.launch({
    executablePath,
    headless: isHeadless ? 'new' : false,
    userDataDir: BROWSER_SESSION_DIR,
    defaultViewport: { width: 1440, height: 900 },
    ignoreDefaultArgs: ['--enable-automation', '--no-sandbox'],
    args: [
      '--disable-blink-features=AutomationControlled',
      '--disable-web-security',
      '--disable-features=IsolateOrigins,site-per-process'
    ]
  });

  try {
    const page = await browser.newPage();
    await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36');

    await page.goto(url, { waitUntil: 'networkidle2', timeout: 45000 }).catch(async () => {
      await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 });
    });

    // Auto-scroll to load dynamic lazy content
    for (let i = 0; i < scrollCount; i++) {
      await page.evaluate(() => window.scrollBy(0, window.innerHeight * 1.5));
      await new Promise(r => setTimeout(r, scrollDelay));
    }

    // Universal DOM Asset & Article Extractor
    const extractedData = await page.evaluate((minW, minH) => {
      const imagesMap = new Map();
      const documentsList = [];
      const mediaList = [];

      const cleanUrl = (u) => {
        if (!u) return null;
        try {
          return new URL(u, window.location.href).href;
        } catch (e) {
          return null;
        }
      };

      // 1. Extract Images
      const allImgs = Array.from(document.querySelectorAll('img, picture source, [style*="background-image"], a[href]'));
      allImgs.forEach((el, idx) => {
        let src = el.currentSrc || el.src || el.getAttribute('data-src') || el.getAttribute('data-lazy-src');

        // Check CSS background-image
        if (!src && el.style && el.style.backgroundImage) {
          const match = el.style.backgroundImage.match(/url\(["']?(.*?)["']?\)/);
          if (match && match[1]) src = match[1];
        }

        // Check link direct image
        if (!src && el.tagName === 'A' && el.href) {
          if (/\.(jpe?g|png|webp|gif|svg|avif)(\?.*)?$/i.test(el.href)) {
            src = el.href;
          }
        }

        const resolved = cleanUrl(src);
        if (resolved && !resolved.startsWith('data:image/svg+xml') && !imagesMap.has(resolved)) {
          const w = el.naturalWidth || el.offsetWidth || 0;
          const h = el.naturalHeight || el.offsetHeight || 0;
          if (w >= minW && h >= minH) {
            imagesMap.set(resolved, {
              id: `img_${imagesMap.size + 1}`,
              url: resolved,
              width: w,
              height: h,
              alt: el.alt || el.title || `Asset ${imagesMap.size + 1}`,
              type: 'image'
            });
          }
        }
      });

      // 2. Extract Documents (PDFs, Docs, Sheets)
      const allLinks = Array.from(document.querySelectorAll('a[href]'));
      allLinks.forEach((a, idx) => {
        const h = cleanUrl(a.href);
        if (h && /\.(pdf|docx?|xlsx?|pptx?|txt|epub|csv)(\?.*)?$/i.test(h)) {
          if (!documentsList.some(d => d.url === h)) {
            documentsList.push({
              id: `doc_${documentsList.length + 1}`,
              url: h,
              title: (a.innerText || a.title || path.basename(h.split('?')[0])).trim(),
              type: 'document'
            });
          }
        }
      });

      // 3. Extract Video & Audio Media
      const allMedia = Array.from(document.querySelectorAll('video, audio, source, a[href]'));
      allMedia.forEach((m) => {
        let src = m.src || m.currentSrc;
        if (!src && m.tagName === 'A' && m.href) {
          if (/\.(mp4|webm|mov|mkv|mp3|wav|ogg|flac)(\?.*)?$/i.test(m.href)) {
            src = m.href;
          }
        }
        const resolved = cleanUrl(src);
        if (resolved && !mediaList.some(med => med.url === resolved)) {
          mediaList.push({
            id: `media_${mediaList.length + 1}`,
            url: resolved,
            type: resolved.match(/\.(mp3|wav|ogg|flac)/i) ? 'audio' : 'video'
          });
        }
      });

      // 4. Extract Structured Article & Page Metadata
      const pageTitle = document.title || '';
      const metaDesc = document.querySelector('meta[name="description"]')?.content ||
                       document.querySelector('meta[property="og:description"]')?.content || '';
      const metaAuthor = document.querySelector('meta[name="author"]')?.content ||
                         document.querySelector('meta[property="article:author"]')?.content || '';
      const ogImage = document.querySelector('meta[property="og:image"]')?.content || '';

      // Collect main headings & text
      const headings = Array.from(document.querySelectorAll('h1, h2, h3')).map(h => h.innerText.trim()).filter(Boolean);
      const paragraphs = Array.from(document.querySelectorAll('p, article')).map(p => p.innerText.trim()).filter(t => t.length > 30).slice(0, 10);

      return {
        images: Array.from(imagesMap.values()),
        documents: documentsList,
        media: mediaList,
        article: {
          title: pageTitle,
          description: metaDesc,
          author: metaAuthor,
          coverImage: ogImage,
          headings,
          summary: paragraphs.join('\n\n')
        }
      };
    }, minWidth, minHeight);

    return {
      success: true,
      url,
      host: new URL(url).hostname,
      totalImages: extractedData.images.length,
      totalDocuments: extractedData.documents.length,
      totalMedia: extractedData.media.length,
      images: extractedData.images,
      documents: extractedData.documents,
      media: extractedData.media,
      article: extractedData.article
    };
  } finally {
    await browser.close().catch(() => {});
  }
}

/**
 * Categorized Batch Downloader with Automatic Summary File Generation
 */
export async function downloadBatchImages(params) {
  const { targetDirectory, images = [], documents = [], media = [], article = null, options = {} } = params;
  if (!targetDirectory) throw new Error('Carpeta de destino obligatoria');

  fs.mkdirSync(targetDirectory, { recursive: true });

  const organizeByCategory = options.organizeByCategory !== false;
  const results = [];
  let downloadedCount = 0;

  // 1. Download Images
  const imgDir = organizeByCategory ? path.join(targetDirectory, 'Images') : targetDirectory;
  if (images.length > 0) fs.mkdirSync(imgDir, { recursive: true });

  for (let i = 0; i < images.length; i++) {
    const item = images[i];
    try {
      const response = await fetch(item.url, {
        headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36' }
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);

      const buffer = Buffer.from(await response.arrayBuffer());
      const extMatch = item.url.match(/\.(jpg|jpeg|png|webp|gif|svg|avif)/i);
      const ext = extMatch ? extMatch[0].toLowerCase() : '.jpg';
      const cleanName = `Image_${String(i + 1).padStart(3, '0')}${ext}`;
      const destPath = path.join(imgDir, cleanName);

      fs.writeFileSync(destPath, buffer);
      downloadedCount++;
      results.push({ url: item.url, success: true, path: destPath, filename: cleanName, type: 'image' });
    } catch (e) {
      results.push({ url: item.url, success: false, error: e.message, type: 'image' });
    }
  }

  // 2. Download Documents
  const docDir = organizeByCategory ? path.join(targetDirectory, 'Documents') : targetDirectory;
  if (documents.length > 0) fs.mkdirSync(docDir, { recursive: true });

  for (let i = 0; i < documents.length; i++) {
    const doc = documents[i];
    try {
      const response = await fetch(doc.url);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const buffer = Buffer.from(await response.arrayBuffer());
      const ext = path.extname(doc.url.split('?')[0]) || '.pdf';
      const cleanName = `Doc_${String(i + 1).padStart(2, '0')}_${(doc.title || 'file').replace(/[^a-zA-Z0-9_-]/g, '_')}${ext}`;
      const destPath = path.join(docDir, cleanName);

      fs.writeFileSync(destPath, buffer);
      downloadedCount++;
      results.push({ url: doc.url, success: true, path: destPath, filename: cleanName, type: 'document' });
    } catch (e) {
      results.push({ url: doc.url, success: false, error: e.message, type: 'document' });
    }
  }

  // 3. Save Structured Article & Toxicus Brain Metadata
  if (article && article.title) {
    const brainMeta = {
      title: article.title,
      description: article.description,
      author: article.author,
      sourceUrl: options.sourceUrl || '',
      dateScraped: new Date().toISOString(),
      downloadedAssets: results.filter(r => r.success).map(r => ({
        filename: r.filename,
        path: r.path,
        type: r.type,
        url: r.url
      })),
      summary: article.summary
    };

    const metaPath = path.join(targetDirectory, 'article_metadata.json');
    fs.writeFileSync(metaPath, JSON.stringify(brainMeta, null, 2), 'utf8');

    // Also write clean Markdown file for human reading
    const mdContent = `# ${article.title}\n\n` +
      `> **Fuente:** ${options.sourceUrl || 'Web'}\n` +
      `> **Autor:** ${article.author || 'Desconocido'}\n` +
      `> **Fecha de Extracción:** ${new Date().toLocaleString('es-ES')}\n\n` +
      `## Resumen del Contenido\n\n${article.summary || 'Sin texto extraído.'}\n\n` +
      `## Archivos Descargados (${results.filter(r => r.success).length})\n\n` +
      results.filter(r => r.success).map(r => `- [${r.filename}](${r.filename}) (${r.type})`).join('\n');

    fs.writeFileSync(path.join(targetDirectory, 'README_ARTICLE.md'), mdContent, 'utf8');
  }

  return {
    success: true,
    targetDirectory,
    downloadedCount,
    results
  };
}
