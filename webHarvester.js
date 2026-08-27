import puppeteer from 'puppeteer-core';
import fs from 'fs';
import path from 'path';
import os from 'os';
import { URL } from 'url';
import { execSync } from 'child_process';

// Default session directory for persistent logins (Instagram, Patreon, etc.)
const BROWSER_SESSION_DIR = path.join(os.homedir(), '.gemini', 'antigravity', 'toxicus-browser-session');

// Singleton tracker for active interactive browser window
let activeBrowserSession = null;

/**
 * Remove stale Chrome singleton lock files from session folder
 */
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

/**
 * Check if the browser session currently has saved cookies
 */
export function checkSessionStatus() {
  const cookiePath = path.join(BROWSER_SESSION_DIR, 'Default', 'Network', 'Cookies');
  const hasCookies = fs.existsSync(cookiePath);
  return {
    hasCookies,
    sessionDir: BROWSER_SESSION_DIR
  };
}

/**
 * Clear the browser session directory (Logout / Reset)
 */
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

/**
 * Locate Chrome, Brave, or Edge executable on Windows
 */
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

/**
 * Open a clean, direct interactive browser window for the user to log into Instagram
 */
export async function openBrowserSession(targetUrl = 'https://www.instagram.com/accounts/login/') {
  // If an interactive session is already open and alive, bring it to front!
  if (activeBrowserSession && activeBrowserSession.isConnected()) {
    try {
      const pages = await activeBrowserSession.pages();
      const page = pages.length > 0 ? pages[0] : await activeBrowserSession.newPage();
      if (targetUrl) {
        await page.goto(targetUrl, { waitUntil: 'domcontentloaded' }).catch(() => {});
      }
      await page.bringToFront().catch(() => {});
      return { success: true, message: 'Ventana de inicio de sesión traída al frente.' };
    } catch (e) {
      activeBrowserSession = null;
    }
  }

  // Clean any stale locks before launching
  cleanupSessionLocks();

  const browserPath = findBrowserExecutable();
  if (!browserPath) {
    throw new Error('No se encontró Google Chrome ni navegadores compatibles en el sistema.');
  }

  if (!fs.existsSync(BROWSER_SESSION_DIR)) {
    fs.mkdirSync(BROWSER_SESSION_DIR, { recursive: true });
  }

  try {
    const browser = await puppeteer.launch({
      executablePath: browserPath,
      headless: false,
      defaultViewport: null,
      userDataDir: BROWSER_SESSION_DIR,
      args: [
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--disable-blink-features=AutomationControlled',
        '--start-maximized',
        '--app=' + (targetUrl || 'https://www.instagram.com/accounts/login/')
      ]
    });

    activeBrowserSession = browser;
    browser.on('disconnected', () => {
      activeBrowserSession = null;
    });

    return { success: true, message: 'Ventana de inicio de sesión abierta. Ingresa con tu cuenta de Instagram.' };
  } catch (err) {
    if (err.message && err.message.includes('already running')) {
      cleanupSessionLocks();
      return { success: true, message: 'La ventana de inicio de sesión ya está abierta en tu barra de tareas.' };
    }
    throw err;
  }
}

/**
 * Clean & normalize filename
 */
function sanitizeFileName(name) {
  return name.replace(/[<>:"/\\|?*\x00-\x1F]/g, '_').trim();
}

/**
 * Attempt to upgrade known thumbnail URLs to full-resolution masters
 */
function upgradeThumbnailToFullRes(url) {
  if (!url) return url;
  let upgraded = url;

  // Pinterest: /236x/ or /474x/ -> /originals/
  if (upgraded.includes('pinimg.com')) {
    upgraded = upgraded.replace(/\/(236x|474x|564x|736x)\//, '/originals/');
  }

  // Twitter/X: name=small or name=medium -> name=orig
  if (upgraded.includes('twimg.com')) {
    upgraded = upgraded.replace(/name=(small|medium|900x900)/, 'name=orig');
  }

  // ArtStation: /small/ or /medium/ -> /large/
  if (upgraded.includes('artstation.com')) {
    upgraded = upgraded.replace(/\/(small|medium|smaller_square|medium_square)\//, '/large/');
  }

  return upgraded;
}

/**
 * Determine image classification by dimensions, aspect ratio, format and context
 */
export function classifyImage({ width = 0, height = 0, format = 'JPG', alt = '', url = '', isPostMedia = false }) {
  const w = Number(width) || 0;
  const h = Number(height) || 0;
  const lowerUrl = url.toLowerCase();
  const lowerAlt = alt.toLowerCase();
  const fmt = (format || 'JPG').toUpperCase();

  const isAvatarKeyword = lowerUrl.includes('profile_pic') || lowerUrl.includes('avatar') || lowerUrl.includes('user_thumb') || lowerAlt.includes('perfil') || lowerAlt.includes('profile');
  const isIconKeyword = lowerUrl.includes('icon') || lowerUrl.includes('logo') || lowerUrl.includes('favicon') || lowerUrl.includes('badge') || lowerAlt.includes('icon') || lowerAlt.includes('logo');

  // Category determination
  let category = 'General';

  if (fmt === 'SVG' || (w > 0 && w <= 64 && h > 0 && h <= 64) || isIconKeyword) {
    category = 'Icons';
  } else if (!isPostMedia && ((w > 0 && w <= 200 && h > 0 && h <= 200 && Math.abs(w - h) < 30) || isAvatarKeyword)) {
    category = 'Avatars';
  } else if (w >= 500 && h > 0 && (w / h >= 2.0)) {
    category = 'Banners';
  } else if (fmt === 'PNG' && (lowerUrl.includes('vector') || lowerUrl.includes('illustr') || lowerUrl.includes('art') || lowerUrl.includes('clipart') || lowerUrl.includes('transparent') || lowerUrl.includes('sticker'))) {
    category = 'Illustrations';
  } else if (isPostMedia || w >= 400 || h >= 400 || fmt === 'JPG' || fmt === 'JPEG' || fmt === 'WEBP' || fmt === 'AVIF') {
    category = 'Photos';
  } else if (fmt === 'PNG') {
    category = 'Illustrations';
  }

  // Resolution Tag
  let resolutionTag = 'Standard';
  if (w >= 3840 || h >= 2160) {
    resolutionTag = '4K UHD';
  } else if (w >= 2560 || h >= 1440) {
    resolutionTag = '2K QHD';
  } else if (w >= 1920 || h >= 1080) {
    resolutionTag = '1080p FHD';
  } else if (w >= 1280 || h >= 720) {
    resolutionTag = '720p HD';
  } else if (w >= 600 || h >= 400 || isPostMedia) {
    resolutionTag = 'Standard HD';
  } else {
    resolutionTag = 'Low-Res / Icon';
  }

  // Aspect Ratio
  let aspectRatio = 'Square';
  if (w > 0 && h > 0) {
    const ratio = w / h;
    if (ratio >= 2.0) aspectRatio = 'Ultra-wide';
    else if (ratio >= 1.2) aspectRatio = 'Landscape';
    else if (ratio <= 0.8) aspectRatio = 'Portrait';
    else aspectRatio = 'Square';
  }

  return { category, resolutionTag, aspectRatio };
}

/**
 * Clean unique media key from Instagram CDN url (stripping variable tokens)
 */
export function getInstagramMediaKey(url) {
  if (!url) return '';
  try {
    const clean = url.split('?')[0];
    const match = clean.match(/\/([0-9]+_[0-9]+_[0-9]+_[a-z0-9_]+\.(jpg|jpeg|png|webp|avif))/i) || 
                  clean.match(/\/([^\/?#]+\.(jpg|jpeg|png|webp|avif))/i);
    if (match) return match[1];
    return clean;
  } catch (e) {
    return url;
  }
}

/**
 * Extract isolated master post media and click through carousel slides (excluding recommendations)
 */
async function extractIsolatedPostMedia(page) {
  const slideImages = [];
  const seenSlideKeys = new Set();

  const grabCurrentSlideMedia = async () => {
    const images = await page.evaluate(() => {
      const results = [];
      
      // Find the recommendations heading if present
      const recHeaders = Array.from(document.querySelectorAll('span, h2, h3, div')).filter(el => {
        const t = (el.textContent || '').trim();
        return t.startsWith('Más publicaciones de') || t.startsWith('More posts from');
      });

      const recContainer = recHeaders.length > 0 ? recHeaders[0].closest('div._a606, div.x1n2onr6, div') : null;

      // Select genuine post media only
      const allMediaDivs = document.querySelectorAll('div._aagv img, ul li div._aagv img, img[style*="object-fit"]');
      allMediaDivs.forEach((img) => {
        const src = img.currentSrc || img.src;
        if (!src) return;
        if (src.includes('150x150') || src.includes('profile_pic') || src.includes('s640x640')) return;

        // Skip if inside recommendations section
        if (recContainer && recContainer.contains(img)) return;

        const srcset = img.srcset || img.getAttribute('srcset');
        let bestUrl = src;
        let bestWidth = img.naturalWidth || img.clientWidth || 0;
        let bestHeight = img.naturalHeight || img.clientHeight || 0;

        if (srcset) {
          try {
            const candidates = srcset.split(',').map(s => {
              const seg = s.trim().split(/\s+/);
              return { url: seg[0], w: seg[1] ? parseInt(seg[1]) : 0 };
            });
            candidates.sort((a, b) => b.w - a.w);
            if (candidates[0] && candidates[0].url) {
              bestUrl = candidates[0].url;
              if (candidates[0].w > bestWidth) {
                bestWidth = candidates[0].w;
                bestHeight = candidates[0].w;
              }
            }
          } catch (e) {}
        }

        if (bestWidth < 600 && src.includes('scontent')) {
          bestWidth = 1440;
          bestHeight = 1440;
        }

        results.push({
          url: bestUrl,
          width: bestWidth,
          height: bestHeight,
          alt: img.alt || ''
        });
      });

      return results;
    });

    for (const item of images) {
      const key = getInstagramMediaKey(item.url);
      if (!seenSlideKeys.has(key)) {
        seenSlideKeys.add(key);
        slideImages.push(item);
      }
    }
  };

  // Grab initial slide
  await grabCurrentSlideMedia();

  // Navigate through carousel slides
  let clicks = 0;
  const maxSlides = 20;

  while (clicks < maxSlides) {
    const nextBtn = await page.$(
      'button[aria-label="Next"], button[aria-label="Siguiente"], button[aria-label="Next photo"], button._af3w, div[role="button"][aria-label="Next"], div[role="button"][aria-label="Siguiente"], .slick-next, .swiper-button-next'
    );

    if (nextBtn) {
      try {
        await nextBtn.click();
        await new Promise(r => setTimeout(r, 650));
        await grabCurrentSlideMedia();
        clicks++;
      } catch (e) {
        break;
      }
    } else {
      break;
    }
  }

  return slideImages;
}

/**
 * Harvest all images from a web URL with Full-HD, Carousel and Deep Profile Crawling
 */
export async function harvestWebImages({
  url,
  mode = 'fast', // 'fast' or 'headed'
  scrollCount = 5,
  scrollDelay = 800,
  minWidth = 0,
  minHeight = 0,
  deepCrawlPosts = true,
  maxPostsToCrawl = 50 // 12, 24, 50, 100, 200, or 0 (all 350+)
}) {
  if (!url) throw new Error('La URL es requerida.');

  // If an interactive session window is currently holding the session folder, close it before scraping
  if (activeBrowserSession && activeBrowserSession.isConnected()) {
    await activeBrowserSession.close().catch(() => {});
    activeBrowserSession = null;
    await new Promise(r => setTimeout(r, 600));
  }

  // Clear any residual lockfiles
  cleanupSessionLocks();

  let targetUrl = url.trim();
  if (!/^https?:\/\//i.test(targetUrl)) {
    targetUrl = 'https://' + targetUrl;
  }

  const browserPath = findBrowserExecutable();
  if (!browserPath) {
    throw new Error('No se encontró Google Chrome ni navegadores compatibles en el sistema.');
  }

  if (!fs.existsSync(BROWSER_SESSION_DIR)) {
    fs.mkdirSync(BROWSER_SESSION_DIR, { recursive: true });
  }

  const isHeaded = mode === 'headed';
  const browser = await puppeteer.launch({
    executablePath: browserPath,
    headless: isHeaded ? false : 'new',
    userDataDir: BROWSER_SESSION_DIR,
    defaultViewport: isHeaded ? null : { width: 1920, height: 1080 },
    args: [
      '--no-sandbox',
      '--disable-setuid-sandbox',
      '--disable-blink-features=AutomationControlled',
      '--disable-web-security',
      '--allow-running-insecure-content'
    ]
  });

  const interceptedNetworkImages = new Map();

  try {
    const page = await browser.newPage();
    
    await page.setUserAgent(
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36'
    );

    // Intercept image responses from network
    page.on('response', async (response) => {
      try {
        const req = response.request();
        const resUrl = response.url();
        const contentType = (response.headers()['content-type'] || '').toLowerCase();
        
        if (
          req.resourceType() === 'image' ||
          contentType.startsWith('image/') ||
          /\.(jpg|jpeg|png|webp|avif|gif|svg)(\?.*)?$/i.test(resUrl)
        ) {
          if (!resUrl.startsWith('data:image/gif;base64,R0lGOD') && !resUrl.includes('1x1')) {
            let format = 'JPG';
            if (contentType.includes('png') || resUrl.includes('.png')) format = 'PNG';
            else if (contentType.includes('webp') || resUrl.includes('.webp')) format = 'WEBP';
            else if (contentType.includes('svg') || resUrl.includes('.svg')) format = 'SVG';
            else if (contentType.includes('avif') || resUrl.includes('.avif')) format = 'AVIF';
            else if (contentType.includes('gif') || resUrl.includes('.gif')) format = 'GIF';

            interceptedNetworkImages.set(resUrl, {
              url: resUrl,
              format,
              contentLength: Number(response.headers()['content-length']) || null
            });
          }
        }
      } catch (err) {}
    });

    const isInstagramPost = /\/p\/|\/reel\/|\/tv\//i.test(targetUrl);
    const isInstagramProfile = /instagram\.com\/[^/]+\/?$/i.test(targetUrl) && !isInstagramPost;

    const discoveredPostLinks = new Set();

    // If scraping Instagram profile, also intercept GraphQL / Feed responses for complete post discovery
    if (isInstagramProfile) {
      page.on('response', async (res) => {
        const u = res.url();
        if (u.includes('/graphql/query') || u.includes('/api/v1/feed') || u.includes('web_profile_info')) {
          try {
            const json = await res.json();
            const extractShortcodes = (obj) => {
              if (!obj || typeof obj !== 'object') return;
              if (obj.shortcode) discoveredPostLinks.add(`https://www.instagram.com/p/${obj.shortcode}/`);
              if (obj.code) discoveredPostLinks.add(`https://www.instagram.com/p/${obj.code}/`);
              for (const k of Object.keys(obj)) {
                extractShortcodes(obj[k]);
              }
            };
            extractShortcodes(json);
          } catch (e) {}
        }
      });
    }

    // Navigate to target URL
    await page.goto(targetUrl, {
      waitUntil: 'networkidle2',
      timeout: 30000
    }).catch(async () => {
      await page.goto(targetUrl, { waitUntil: 'domcontentloaded', timeout: 20000 }).catch(() => {});
    });

    const allDiscoveredImages = [];
    const seenMediaKeys = new Set();

    const addDiscoveredImage = (item) => {
      if (!item || !item.url) return;
      let cleanUrl = upgradeThumbnailToFullRes(item.url.trim());
      if (cleanUrl.length < 5 || cleanUrl.startsWith('javascript:') || cleanUrl.startsWith('data:image/gif;base64,R0lG')) return;

      const mediaKey = getInstagramMediaKey(cleanUrl);
      if (seenMediaKeys.has(mediaKey)) return;
      seenMediaKeys.add(mediaKey);

      allDiscoveredImages.push({ ...item, url: cleanUrl });
    };

    // --- CASE 1: INSTAGRAM SINGLE POST / CAROUSEL ---
    if (isInstagramPost) {
      console.log('Harvesting isolated single post / carousel in full 1440p/1080p...');
      const isolatedSlides = await extractIsolatedPostMedia(page);
      isolatedSlides.forEach(slide => {
        addDiscoveredImage({
          url: slide.url,
          alt: slide.alt,
          width: slide.width || 1440,
          height: slide.height || 1440,
          isPostMedia: true,
          sourceType: 'carousel-slide'
        });
      });
    }

    // --- CASE 2: INSTAGRAM PROFILE / FEED (DEEP CRAWLER OF ALL POSTS) ---
    else if (isInstagramProfile && deepCrawlPosts) {
      console.log(`Starting deep crawl of Instagram profile posts (target: ${maxPostsToCrawl === 0 ? 'ALL' : maxPostsToCrawl} posts)...`);
      
      let consecutiveNoNew = 0;
      let scrollIterations = 0;
      const targetLimit = maxPostsToCrawl === 0 ? 400 : maxPostsToCrawl;
      const maxScrollAttempts = Math.max(12, Math.ceil(targetLimit / 5) + 6);

      // Continuous deep scroll to discover all posts on profile
      while (scrollIterations < maxScrollAttempts && consecutiveNoNew < 6 && discoveredPostLinks.size < targetLimit) {
        const found = await page.evaluate(() => {
          // Dismiss login / cookie dialogs if any
          document.querySelectorAll('div[role="dialog"] button, svg[aria-label="Cerrar"], svg[aria-label="Close"], button._a9--').forEach(b => {
            try { b.click(); } catch (e) {}
          });

          const links = [];
          document.querySelectorAll('a[href*="/p/"], a[href*="/reel/"]').forEach(a => {
            links.push(a.href.split('?')[0]);
          });
          window.scrollBy({ top: window.innerHeight * 2, behavior: 'smooth' });
          return links;
        });

        const prevSize = discoveredPostLinks.size;
        found.forEach(l => discoveredPostLinks.add(l));

        if (discoveredPostLinks.size === prevSize) {
          consecutiveNoNew++;
        } else {
          consecutiveNoNew = 0;
        }

        scrollIterations++;
        await new Promise(r => setTimeout(r, 1100));
      }

      console.log(`Discovered ${discoveredPostLinks.size} unique post URLs on profile. Starting concurrent 1440p/1080p extraction...`);
      const postsToProcess = Array.from(discoveredPostLinks).slice(0, targetLimit);

      // Concurrent crawl with worker pool
      const concurrency = Math.min(4, postsToProcess.length);
      const queue = [...postsToProcess];

      const profileWorker = async () => {
        const p = await browser.newPage();
        await p.setUserAgent(
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36'
        );

        while (queue.length > 0) {
          const postUrl = queue.shift();
          try {
            await p.goto(postUrl, { waitUntil: 'domcontentloaded', timeout: 16000 }).catch(() => {});
            await new Promise(r => setTimeout(r, 650));
            const slides = await extractIsolatedPostMedia(p);
            slides.forEach((slide, sIdx) => {
              addDiscoveredImage({
                url: slide.url,
                alt: slide.alt || `Post ${path.basename(postUrl)} - Slide ${sIdx + 1}`,
                width: slide.width || 1440,
                height: slide.height || 1440,
                isPostMedia: true,
                sourceType: 'deep-post-carousel'
              });
            });
          } catch (e) {
            console.warn('Error on post:', postUrl, e.message);
          }
        }
        await p.close().catch(() => {});
      };

      const workers = [];
      for (let i = 0; i < concurrency; i++) workers.push(profileWorker());
      await Promise.all(workers);
    }

    // --- CASE 3: GENERAL WEBPAGE DOM EXTRACTION ---
    else {
      const totalScrolls = Math.max(1, Math.min(Number(scrollCount) || 3, 20));
      for (let i = 0; i < totalScrolls; i++) {
        await page.evaluate(() => {
          window.scrollBy({ top: window.innerHeight * 1.5, behavior: 'smooth' });
        });
        await new Promise(r => setTimeout(r, scrollDelay));
      }

      const domExtracted = await page.evaluate(() => {
        const results = [];
        const seen = new Set();

        const pushItem = (item) => {
          if (!item || !item.url) return;
          const clean = item.url.trim();
          if (clean.length < 5 || clean.startsWith('javascript:') || clean.startsWith('data:image/gif;base64,R0lG')) return;
          if (seen.has(clean)) return;
          seen.add(clean);
          results.push({ ...item, url: clean });
        };

        // All <img> elements
        document.querySelectorAll('img').forEach((img) => {
          const src = img.currentSrc || img.src || img.getAttribute('data-src') || img.getAttribute('data-lazy-src');
          const alt = img.alt || img.title || img.getAttribute('aria-label') || '';
          let width = img.naturalWidth || img.clientWidth || parseInt(img.getAttribute('width')) || 0;
          let height = img.naturalHeight || img.clientHeight || parseInt(img.getAttribute('height')) || 0;

          let bestSrc = src;
          const srcset = img.getAttribute('srcset') || img.srcset;
          if (srcset) {
            try {
              const candidates = srcset.split(',').map(s => {
                const parts = s.trim().split(/\s+/);
                return {
                  url: parts[0],
                  w: parts[1] ? parseInt(parts[1].replace(/[^\d]/g, '')) || 0 : 0
                };
              });
              candidates.sort((a, b) => b.w - a.w);
              if (candidates[0] && candidates[0].url) {
                bestSrc = candidates[0].url;
                if (candidates[0].w > width) {
                  width = candidates[0].w;
                  height = candidates[0].w;
                }
              }
            } catch (e) {}
          }

          if (bestSrc) {
            pushItem({
              url: bestSrc,
              alt,
              width,
              height,
              sourceType: 'img'
            });
          }
        });

        // OpenGraph & Twitter Meta tags
        document.querySelectorAll('meta[property="og:image"], meta[name="twitter:image"], meta[property="twitter:image"]').forEach((meta) => {
          const content = meta.getAttribute('content');
          if (content) {
            pushItem({
              url: content,
              alt: 'OpenGraph High-Res Preview',
              width: 1200,
              height: 630,
              sourceType: 'meta-og'
            });
          }
        });

        return {
          pageTitle: document.title || 'Página Web',
          domImages: results
        };
      });

      domExtracted.domImages.forEach(img => {
        try {
          const absoluteUrl = new URL(img.url, targetUrl).href;
          addDiscoveredImage({ ...img, url: absoluteUrl });
        } catch (e) {}
      });
    }

    const pageTitle = await page.title().catch(() => 'Página Web');

    // Classify and filter final results
    const results = [];
    let idCounter = 1;

    for (const data of allDiscoveredImages) {
      let format = 'JPG';
      const urlLower = data.url.toLowerCase();
      if (urlLower.includes('.png')) format = 'PNG';
      else if (urlLower.includes('.webp')) format = 'WEBP';
      else if (urlLower.includes('.svg')) format = 'SVG';
      else if (urlLower.includes('.avif')) format = 'AVIF';
      else if (urlLower.includes('.gif')) format = 'GIF';

      const classification = classifyImage({
        width: data.width,
        height: data.height,
        format,
        alt: data.alt,
        url: data.url,
        isPostMedia: data.isPostMedia || false
      });

      if (minWidth > 0 && data.width > 0 && data.width < minWidth) continue;
      if (minHeight > 0 && data.height > 0 && data.height < minHeight) continue;

      let filename = 'image';
      try {
        const urlObj = new URL(data.url);
        const base = path.basename(urlObj.pathname);
        if (base && base.length > 2 && !base.includes('=')) {
          filename = base;
        } else if (data.alt) {
          filename = sanitizeFileName(data.alt).slice(0, 40) + `.${format.toLowerCase()}`;
        } else {
          filename = `image_${idCounter}.${format.toLowerCase()}`;
        }
      } catch (e) {
        filename = `image_${idCounter}.${format.toLowerCase()}`;
      }

      results.push({
        id: `img_${Date.now()}_${idCounter++}`,
        url: data.url,
        filename,
        alt: data.alt,
        width: data.width,
        height: data.height,
        dimensions: data.width && data.height ? `${data.width}x${data.height}` : '2K / FHD Original',
        format,
        category: classification.category,
        resolutionTag: classification.resolutionTag,
        aspectRatio: classification.aspectRatio,
        contentLength: data.contentLength
      });
    }

    return {
      success: true,
      url: targetUrl,
      pageTitle,
      totalCount: results.length,
      images: results
    };

  } finally {
    if (!isHeaded) {
      await browser.close().catch(() => {});
    }
  }
}

/**
 * Batch download selected images to a local folder
 */
export async function downloadBatchImages({
  targetDirectory,
  images = [],
  options = {
    organizeByCategory: false,
    namingPattern: 'original', // 'original', 'site_prefix', 'numbered'
    prefix: ''
  }
}) {
  if (!targetDirectory) throw new Error('Carpeta de destino no especificada.');
  if (!images || images.length === 0) throw new Error('No se seleccionaron imágenes para descargar.');

  const resolvedTarget = path.resolve(targetDirectory);
  if (!fs.existsSync(resolvedTarget)) {
    fs.mkdirSync(resolvedTarget, { recursive: true });
  }

  const results = [];
  const concurrency = 6;
  const queue = [...images];

  const downloadOne = async (item, index) => {
    try {
      let destDir = resolvedTarget;
      if (options.organizeByCategory && item.category) {
        destDir = path.join(resolvedTarget, item.category);
        if (!fs.existsSync(destDir)) fs.mkdirSync(destDir, { recursive: true });
      }

      // Format filename according to user options
      const ext = item.format ? `.${item.format.toLowerCase()}` : path.extname(item.filename) || '.jpg';
      let baseName = path.parse(item.filename || `image_${index + 1}`).name;
      baseName = sanitizeFileName(baseName);

      if (options.namingPattern === 'numbered') {
        const pad = String(index + 1).padStart(3, '0');
        baseName = options.prefix ? `${options.prefix}_${pad}` : `Image_${pad}`;
      } else if (options.namingPattern === 'site_prefix' && options.prefix) {
        baseName = `${options.prefix}_${baseName}`;
      }

      let finalName = `${baseName}${ext}`;
      let finalPath = path.join(destDir, finalName);
      
      // Prevent accidental overwrites
      let count = 1;
      while (fs.existsSync(finalPath)) {
        finalName = `${baseName}_(${count})${ext}`;
        finalPath = path.join(destDir, finalName);
        count++;
      }

      // Handle Data URL (Base64)
      if (item.url.startsWith('data:image/')) {
        const base64Data = item.url.replace(/^data:image\/\w+;base64,/, '');
        const buffer = Buffer.from(base64Data, 'base64');
        await fs.promises.writeFile(finalPath, buffer);
        results.push({ id: item.id, success: true, path: finalPath, filename: finalName });
        return;
      }

      // Fetch HTTP/HTTPS Image with proper headers
      const response = await fetch(item.url, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
          'Referer': item.url
        }
      });

      if (!response.ok) {
        throw new Error(`HTTP Error ${response.status}: ${response.statusText}`);
      }

      const arrayBuffer = await response.arrayBuffer();
      const buffer = Buffer.from(arrayBuffer);
      await fs.promises.writeFile(finalPath, buffer);

      results.push({
        id: item.id,
        success: true,
        path: finalPath.replace(/\\/g, '/'),
        filename: finalName,
        size: buffer.length
      });

    } catch (err) {
      results.push({
        id: item.id,
        success: false,
        url: item.url,
        error: err.message
      });
    }
  };

  // Run in concurrency pool
  const workers = [];
  for (let i = 0; i < concurrency; i++) {
    const worker = async () => {
      while (queue.length > 0) {
        const current = queue.shift();
        const index = images.indexOf(current);
        await downloadOne(current, index);
      }
    };
    workers.push(worker());
  }

  await Promise.all(workers);

  const downloadedCount = results.filter(r => r.success).length;
  const failedCount = results.filter(r => !r.success).length;

  return {
    success: true,
    total: images.length,
    downloadedCount,
    failedCount,
    targetDirectory: resolvedTarget.replace(/\\/g, '/'),
    results
  };
}
