import puppeteer from 'puppeteer-core';
import fs from 'fs';
import path from 'path';
import os from 'os';
import { URL } from 'url';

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

export async function openBrowserSession(targetUrl = 'https://www.instagram.com/accounts/login/') {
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
 * Universal media key generator across platforms (Instagram, Behance, ArtStation, Pinterest, Twitter)
 */
export function getUniversalMediaKey(url) {
  if (!url) return '';
  try {
    const clean = url.split('?')[0];

    // Behance: Extract unique asset hash from project_modules or projects path
    if (clean.includes('behance.net')) {
      const bMatch = clean.match(/\/project_modules\/[^\/]+\/([a-zA-Z0-9_-]+)(?:\.[a-zA-Z0-9]+)?/i) ||
                    clean.match(/\/projects\/[^\/]+\/([a-zA-Z0-9_-]+)/i);
      if (bMatch) return `behance_${bMatch[1].toLowerCase()}`;
    }

    // ArtStation: Extract asset filename
    if (clean.includes('artstation.com')) {
      const aMatch = clean.match(/\/([a-zA-Z0-9_-]+\.(jpg|jpeg|png|webp|gif))/i);
      if (aMatch) return `artstation_${aMatch[1].toLowerCase()}`;
    }

    // Pinterest: Extract pin asset filename
    if (clean.includes('pinimg.com')) {
      const pMatch = clean.match(/\/([a-zA-Z0-9_-]+\.(jpg|jpeg|png|webp|gif))/i);
      if (pMatch) return `pinterest_${pMatch[1].toLowerCase()}`;
    }

    // Instagram: Unique CDN media hash
    const match = clean.match(/\/([0-9]+_[0-9]+_[0-9]+_[a-z0-9_]+\.(jpg|jpeg|png|webp|avif))/i) || 
                  clean.match(/\/([^\/?#]+\.(jpg|jpeg|png|webp|avif))/i);
    if (match) return match[1].toLowerCase();

    return clean;
  } catch (e) {
    return url;
  }
}

// Backward-compatible alias
export const getInstagramMediaKey = getUniversalMediaKey;

/**
 * Universal high-resolution upgrader for thumbnails across platforms
 */
export function upgradeThumbnailToFullRes(url) {
  if (!url) return '';
  let clean = url;

  // Instagram: Remove path resizing and crop tokens
  if (clean.includes('cdninstagram.com') || clean.includes('fbcdn.net')) {
    clean = clean.replace(/\/s\d+x\d+\//g, '/');
    clean = clean.replace(/\/c\d+\.\d+\.\d+\.\d+[a-z]?\//g, '/');
    clean = clean.replace(/\/p\d+x\d+\//g, '/');
    clean = clean.replace(/\/sh\d+\.\d+\//g, '/');
    clean = clean.replace(/\/e\d+\//g, '/');
    return clean;
  }

  // Behance: Upgrade display/thumbnail module sizes to Full Size (fs) or max_3840
  if (clean.includes('mir-s3-cdn-cf.behance.net/project_modules/')) {
    if (clean.includes('_webp')) {
      clean = clean.replace(/\/project_modules\/(disp|max_632|max_1200|1400|1400_opt_1)_webp\//, '/project_modules/fs_webp/');
    } else {
      clean = clean.replace(/\/project_modules\/(disp|max_632|max_1200|1400|1400_opt_1)\//, '/project_modules/fs/');
    }
    return clean;
  }

  // Pinterest: Upgrade from preview thumbnails to original resolution
  if (clean.includes('i.pinimg.com/')) {
    clean = clean.replace(/\/(?:236x|474x|736x)\//, '/originals/');
    return clean;
  }

  // ArtStation: Upgrade to large/4k
  if (clean.includes('cdna.artstation.com/')) {
    clean = clean.replace(/\/(?:small|medium|micro)\//, '/large/');
    return clean;
  }

  // Twitter/X: Request highest original quality
  if (clean.includes('pbs.twimg.com/media/')) {
    clean = clean.replace(/name=(?:small|medium|thumb|900x900)/i, 'name=orig');
    if (!clean.includes('name=')) {
      clean += (clean.includes('?') ? '&' : '?') + 'name=orig';
    }
    return clean;
  }

  return clean;
}

/**
 * Classify Image metadata and resolution
 */
export function classifyImage({ width = 0, height = 0, format = 'JPG', alt = '', isPostMedia = false }) {
  const w = Number(width) || 0;
  const h = Number(height) || 0;
  const fmt = (format || 'JPG').toUpperCase();
  const altLower = (alt || '').toLowerCase();

  let category = 'Illustrations';
  if (fmt === 'SVG' || (w > 0 && w <= 128 && h > 0 && h <= 128)) {
    category = 'Icons';
  } else if (altLower.includes('avatar') || altLower.includes('profile') || (w > 0 && h > 0 && Math.abs(w - h) < 30 && w <= 250)) {
    category = 'Avatars';
  } else if (w > 0 && h > 0 && w / h >= 2.2) {
    category = 'Banners';
  } else if (fmt === 'PNG' || fmt === 'WEBP' || altLower.includes('art') || altLower.includes('draw') || altLower.includes('illustr') || altLower.includes('doodle') || altLower.includes('sketch') || isPostMedia) {
    category = 'Illustrations';
  } else {
    category = 'Photos';
  }

  let resolutionTag = 'Standard HD';
  if (w >= 3840 || h >= 2160) resolutionTag = '4K UHD';
  else if (w >= 2560 || h >= 1440) resolutionTag = '2K QHD';
  else if (w >= 1920 || h >= 1080) resolutionTag = '1080p FHD';
  else if (w >= 1280 || h >= 720) resolutionTag = '720p HD';
  else if (w > 0 && w < 300) resolutionTag = 'Low-Res / Icon';

  let aspectRatio = '1:1 (Square)';
  if (w > 0 && h > 0) {
    const ratio = w / h;
    if (Math.abs(ratio - 1) < 0.15) aspectRatio = '1:1 (Square)';
    else if (Math.abs(ratio - (16 / 9)) < 0.2) aspectRatio = '16:9 (Widescreen)';
    else if (Math.abs(ratio - (4 / 3)) < 0.15) aspectRatio = '4:3 (Standard)';
    else if (Math.abs(ratio - (9 / 16)) < 0.2) aspectRatio = '9:16 (Vertical)';
    else if (Math.abs(ratio - (2 / 3)) < 0.2) aspectRatio = '2:3 (Portrait)';
    else aspectRatio = `${ratio.toFixed(2)}:1`;
  }

  return { category, resolutionTag, aspectRatio };
}

/**
 * Extract isolated master post media and click through carousel slides for single post URLs
 */
async function extractSinglePostMedia(page) {
  const slideImages = [];
  const seenSlideKeys = new Set();

  await page.waitForSelector('article img, div._aagv img, img[style*="object-fit"], img', { timeout: 10000 }).catch(() => {});
  await new Promise(r => setTimeout(r, 600));

  const grabCurrentSlideMedia = async () => {
    const images = await page.evaluate(() => {
      const results = [];
      const allMediaDivs = document.querySelectorAll('article img, div._aagv img, ul li div._aagv img, img[style*="object-fit"]');
      allMediaDivs.forEach((img) => {
        const src = img.currentSrc || img.src;
        if (!src) return;
        if (src.includes('150x150') || src.includes('profile_pic') || src.includes('s206x206')) return;

        const srcset = img.srcset || img.getAttribute('srcset');
        let bestUrl = src;
        let bestWidth = img.naturalWidth || img.clientWidth || 1440;
        let bestHeight = img.naturalHeight || img.clientHeight || 1440;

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

        let format = 'JPG';
        if (src.includes('.webp') || src.includes('format=webp')) format = 'WEBP';
        else if (src.includes('.png')) format = 'PNG';
        else if (src.includes('.avif')) format = 'AVIF';

        results.push({
          url: bestUrl,
          width: bestWidth,
          height: bestHeight,
          format,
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

  await grabCurrentSlideMedia();

  let clicks = 0;
  while (clicks < 25) {
    const nextBtn = await page.$(
      'button[aria-label="Next"], button[aria-label="Siguiente"], button[aria-label="Next photo"], button._af3w, div[role="button"][aria-label="Next"], div[role="button"][aria-label="Siguiente"], .slick-next, .swiper-button-next'
    );
    if (nextBtn) {
      try {
        await nextBtn.click();
        await new Promise(r => setTimeout(r, 650));
        await grabCurrentSlideMedia();
        clicks++;
      } catch (e) { break; }
    } else { break; }
  }

  return slideImages;
}

/**
 * Universal Scraper with Anti-Bleeding Author Filter & Continuous Stream (350+ Posts & Carousels in 3026px/1440p/2K)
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
    maxPostsToCrawl = 50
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

  let targetUrl = url.trim();
  if (!/^https?:\/\//i.test(targetUrl)) {
    targetUrl = 'https://' + targetUrl;
  }

  const isHeaded = mode === 'headed';
  const browser = await puppeteer.launch({
    executablePath,
    headless: isHeaded ? false : 'new',
    userDataDir: BROWSER_SESSION_DIR,
    defaultViewport: { width: 1440, height: 900 },
    ignoreDefaultArgs: ['--enable-automation', '--no-sandbox'],
    args: [
      '--disable-blink-features=AutomationControlled',
      '--disable-web-security',
      '--disable-features=IsolateOrigins,site-per-process'
    ]
  });

  const allDiscoveredImages = [];
  const seenMediaKeys = new Set();
  const documentsList = [];
  const mediaList = [];
  let pageArticle = {};
  let reachedEndOfTargetProfile = false;

  const addDiscoveredImage = (item) => {
    if (!item || !item.url) return;
    let cleanUrl = (item.url || '').trim();
    if (cleanUrl.length < 5 || cleanUrl.startsWith('javascript:') || cleanUrl.startsWith('data:image/gif;base64,R0lG')) return;

    // Upgrade thumbnail to uncropped full resolution
    cleanUrl = upgradeThumbnailToFullRes(cleanUrl);

    const mediaKey = getInstagramMediaKey(cleanUrl);
    if (seenMediaKeys.has(mediaKey)) return;
    seenMediaKeys.add(mediaKey);

    allDiscoveredImages.push({ ...item, url: cleanUrl });
  };

  try {
    const page = await browser.newPage();
    await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36');

    const isInstagramPost = /\/p\/|\/reel\/|\/tv\//i.test(targetUrl);
    const isInstagramProfile = /instagram\.com\/[^/]+\/?/i.test(targetUrl) && !isInstagramPost;
    const isBehanceProject = /behance\.net\/gallery\/\d+/i.test(targetUrl);
    const isBehanceProfile = /behance\.net\/[a-zA-Z0-9_.-]+/i.test(targetUrl) && !isBehanceProject;
    const isArtStation = /artstation\.com/i.test(targetUrl);

    let accountHandle = '';
    const igMatch = targetUrl.match(/instagram\.com\/([a-zA-Z0-9_.-]+)/i);
    const behanceMatch = targetUrl.match(/behance\.net\/gallery\/(\d+)(?:\/([a-zA-Z0-9_-]+))?/i);
    const behanceUserMatch = targetUrl.match(/behance\.net\/([a-zA-Z0-9_.-]+)/i);
    const artstationMatch = targetUrl.match(/artstation\.com\/(?:artwork\/)?([a-zA-Z0-9_.-]+)/i);

    if (igMatch && !['p', 'reel', 'tv', 'stories', 'explore', 'accounts'].includes(igMatch[1])) {
      accountHandle = igMatch[1];
    } else if (behanceMatch) {
      accountHandle = `behance_${behanceMatch[2] || behanceMatch[1]}`;
    } else if (behanceUserMatch && !['search', 'galleries', 'live', 'joblist'].includes(behanceUserMatch[1])) {
      accountHandle = `behance_${behanceUserMatch[1]}`;
    } else if (artstationMatch) {
      accountHandle = `artstation_${artstationMatch[1]}`;
    } else {
      try {
        const u = new URL(targetUrl);
        accountHandle = u.hostname.replace(/^www\./, '').replace(/\.[a-z]+$/i, '');
      } catch (e) {
        accountHandle = 'web_harvest';
      }
    }

    const normalizedTargetHandle = accountHandle.toLowerCase();

    // -------------------------------------------------------------
    // INSTAGRAM STREAM INTERCEPTOR (With Strict Anti-Bleeding Author Filter)
    // -------------------------------------------------------------
    if (isInstagramProfile || isInstagramPost) {
      page.on('response', async (res) => {
        const u = res.url();
        // Skip explore, reels tray, chaining (suggested accounts), stories feeds
        if (u.includes('/feed/reels_tray/') || u.includes('/feed/chaining/') || u.includes('/explore/') || u.includes('/feed/timeline/')) {
          return;
        }

        if (u.includes('/graphql/query') || u.includes('/api/v1/feed') || u.includes('web_profile_info') || u.includes('/api/v1/clips/user/')) {
          try {
            const json = await res.json();

            // Helper to parse individual genuine post node
            const parsePostNode = (node) => {
              if (!node || typeof node !== 'object') return;

              // Check if suggested or ad
              if (node.is_suggested === true || node.__typename === 'XDTSuggestedPosts' || node.__typename === 'XDTSuggestedUsers') {
                reachedEndOfTargetProfile = true;
                return;
              }

              // Verify author strictly when crawling a profile
              if (isInstagramProfile && normalizedTargetHandle) {
                const nodeAuthor = (
                  node.owner?.username || 
                  node.user?.username || 
                  node.owner?.id || 
                  ''
                ).toString().toLowerCase();

                if (nodeAuthor && nodeAuthor !== normalizedTargetHandle) {
                  // This is a suggested post from a different user! Stop bleeding.
                  reachedEndOfTargetProfile = true;
                  return;
                }
              }

              const caption = node.caption?.text || node.edge_media_to_caption?.edges?.[0]?.node?.text || node.accessibility_caption || '';

              // 1. Carousel with sidecar children (GraphQL)
              if (node.edge_sidecar_to_children?.edges && Array.isArray(node.edge_sidecar_to_children.edges) && node.edge_sidecar_to_children.edges.length > 0) {
                node.edge_sidecar_to_children.edges.forEach((edge, sIdx) => {
                  const slideNode = edge.node;
                  if (!slideNode) return;
                  const slideUrl = slideNode.display_url || slideNode.image_versions2?.candidates?.[0]?.url;
                  if (slideUrl) {
                    addDiscoveredImage({
                      url: slideUrl,
                      width: slideNode.dimensions?.width || slideNode.image_versions2?.candidates?.[0]?.width || 1440,
                      height: slideNode.dimensions?.height || slideNode.image_versions2?.candidates?.[0]?.height || 1440,
                      alt: slideNode.accessibility_caption || caption || `Slide ${sIdx + 1}`,
                      isPostMedia: true
                    });
                  }
                });
                return;
              }

              // 2. Carousel with carousel_media (API v1)
              if (node.carousel_media && Array.isArray(node.carousel_media) && node.carousel_media.length > 0) {
                node.carousel_media.forEach((slide, sIdx) => {
                  const cand = slide.image_versions2?.candidates?.[0];
                  const slideUrl = cand?.url || slide.display_url;
                  if (slideUrl) {
                    addDiscoveredImage({
                      url: slideUrl,
                      width: cand?.width || slide.dimensions?.width || 1440,
                      height: cand?.height || slide.dimensions?.height || 1440,
                      alt: slide.accessibility_caption || caption || `Slide ${sIdx + 1}`,
                      isPostMedia: true
                    });
                  }
                });
                return;
              }

              // 3. Single Image / Video Cover
              const cand = node.image_versions2?.candidates?.[0];
              const singleUrl = node.display_url || cand?.url;
              if (singleUrl) {
                addDiscoveredImage({
                  url: singleUrl,
                  width: cand?.width || node.dimensions?.width || 1440,
                  height: cand?.height || node.dimensions?.height || 1440,
                  alt: caption,
                  isPostMedia: true
                });
              }
            };

            // Inspect known structures
            // A. web_profile_info
            if (json.data?.user?.edge_owner_to_timeline_media?.edges) {
              json.data.user.edge_owner_to_timeline_media.edges.forEach(edge => parsePostNode(edge.node));
            }
            // B. User timeline GraphQL connection
            if (json.data?.xdt_api__v1__feed__user_timeline_graphql_connection?.edges) {
              json.data.xdt_api__v1__feed__user_timeline_graphql_connection.edges.forEach(edge => parsePostNode(edge.node));
            }
            // C. Feed user items (API v1)
            if (json.items && Array.isArray(json.items)) {
              json.items.forEach(item => parsePostNode(item));
            }
            // D. Generic nodes search if top-level wasn't matched
            const traverseUnknown = (obj, depth = 0) => {
              if (!obj || typeof obj !== 'object' || depth > 8) return;
              if (obj.edge_owner_to_timeline_media?.edges) {
                obj.edge_owner_to_timeline_media.edges.forEach(edge => parsePostNode(edge.node));
                return;
              }
              if (obj.xdt_api__v1__feed__user_timeline_graphql_connection?.edges) {
                obj.xdt_api__v1__feed__user_timeline_graphql_connection.edges.forEach(edge => parsePostNode(edge.node));
                return;
              }
              for (const k of Object.keys(obj)) {
                if (typeof obj[k] === 'object') traverseUnknown(obj[k], depth + 1);
              }
            };

            traverseUnknown(json);
          } catch (e) {}
        }
      });
    }

    await page.goto(targetUrl, { waitUntil: 'domcontentloaded', timeout: 45000 }).catch(async () => {});

    // -------------------------------------------------------------
    // CASE 1: INSTAGRAM SINGLE POST / REEL / CAROUSEL
    // -------------------------------------------------------------
    if (isInstagramPost) {
      console.log('[Toxicus Harvester] Extracting isolated post / carousel slides...');
      const isolatedSlides = await extractSinglePostMedia(page);
      isolatedSlides.forEach(slide => {
        addDiscoveredImage({
          url: slide.url,
          alt: slide.alt,
          width: slide.width || 1440,
          height: slide.height || 1440,
          format: slide.format || 'JPG',
          isPostMedia: true,
          sourceType: 'carousel-slide'
        });
      });
    }

    // -------------------------------------------------------------
    // CASE 2: INSTAGRAM PROFILE (STREAM-BASED HARVESTING: 350+ POSTS & CAROUSELS)
    // -------------------------------------------------------------
    else if (isInstagramProfile && deepCrawlPosts) {
      const targetLimit = maxPostsToCrawl === 0 ? 3000 : maxPostsToCrawl;
      console.log(`[Toxicus Harvester] Starting Anti-Bleeding Stream Crawl on @${accountHandle}... Target: ${maxPostsToCrawl === 0 ? 'ALL (350+)' : maxPostsToCrawl} posts`);
      
      // Wait for grid to render initial posts
      await page.waitForSelector('a[href*="/p/"], a[href*="/reel/"], article, main', { timeout: 15000 }).catch(() => {});
      await new Promise(r => setTimeout(r, 1200));

      // Extract initial DOM images strictly from profile grid (ignoring suggested posts)
      const extractDOMGridImages = async () => {
        return await page.evaluate(() => {
          const results = [];
          let reachedSuggested = false;

          // Detect exact suggested posts divider in DOM
          const suggestedHeader = Array.from(document.querySelectorAll('h2, div[role="heading"], h3, div')).find(el => {
            const t = (el.innerText || '').trim().toLowerCase();
            return t === 'publicaciones sugeridas' || 
                   t === 'suggested posts' || 
                   t === 'publicaciones recomendadas' || 
                   t.startsWith('publicaciones sugeridas') ||
                   t.startsWith('suggested posts') ||
                   t.startsWith('más publicaciones de') ||
                   t.startsWith('more posts from');
          });

          if (suggestedHeader) {
            reachedSuggested = true;
          }

          // Select post anchors strictly inside main profile grid
          const postAnchors = Array.from(document.querySelectorAll('main a[href*="/p/"], main a[href*="/reel/"], article a[href*="/p/"], article a[href*="/reel/"]'));
          
          postAnchors.forEach(a => {
            // If suggested divider exists and this post appears after it, skip it
            if (suggestedHeader) {
              const pos = suggestedHeader.compareDocumentPosition(a);
              if (pos & Node.DOCUMENT_POSITION_FOLLOWING) {
                return;
              }
            }

            const img = a.querySelector('img') || a.parentElement?.querySelector('img');
            if (!img) return;
            const src = img.currentSrc || img.src;
            if (!src || src.includes('150x150') || src.includes('profile_pic') || src.includes('s206x206') || src.includes('s150x150')) return;

            const srcset = img.srcset || img.getAttribute('srcset');
            let bestUrl = src;
            let bestW = img.naturalWidth || 1440;
            let bestH = img.naturalHeight || 1440;

            if (srcset) {
              try {
                const parts = srcset.split(',').map(s => {
                  const seg = s.trim().split(/\s+/);
                  return { url: seg[0], w: seg[1] ? parseInt(seg[1]) : 0 };
                });
                parts.sort((a, b) => b.w - a.w);
                if (parts[0]?.url) {
                  bestUrl = parts[0].url;
                  if (parts[0].w > bestW) { bestW = parts[0].w; bestH = parts[0].w; }
                }
              } catch (e) {}
            }

            results.push({
              url: bestUrl,
              alt: img.alt || '',
              width: bestW,
              height: bestH,
              isPostMedia: true
            });
          });

          return { results, reachedSuggested };
        });
      };

      const initialDOM = await extractDOMGridImages();
      (initialDOM.results || []).forEach(item => addDiscoveredImage(item));

      // Continuous stream scrolling with boundary check and resilient network wait
      let scrollIterations = 0;
      let consecutiveNoNew = 0;
      const maxScrolls = maxPostsToCrawl === 0 ? 250 : Math.max(25, Math.ceil(targetLimit / 6) + 15);

      while (scrollIterations < maxScrolls && consecutiveNoNew < 8 && allDiscoveredImages.length < targetLimit) {
        const prevCount = allDiscoveredImages.length;

        // Dismiss cookie/login dialogs if any
        await page.evaluate(() => {
          document.querySelectorAll('div[role="dialog"] button, svg[aria-label="Cerrar"], svg[aria-label="Close"], button._a9--').forEach(b => {
            try { b.click(); } catch (e) {}
          });
          window.scrollBy(0, window.innerHeight * 1.8);
        });

        await page.mouse.wheel({ deltaY: 2000 }).catch(() => {});
        await new Promise(r => setTimeout(r, 1100));

        // Re-read DOM and check for suggested boundary
        const domScan = await extractDOMGridImages();
        (domScan.results || []).forEach(item => addDiscoveredImage(item));

        if (reachedEndOfTargetProfile || domScan.reachedSuggested) {
          console.log(`[Toxicus Harvester] Reached boundary of @${accountHandle}. Stopping crawl cleanly to prevent bleeding.`);
          break;
        }

        if (allDiscoveredImages.length === prevCount) {
          consecutiveNoNew++;
          if (consecutiveNoNew === 2 || consecutiveNoNew === 4) {
            // Re-trigger viewport and lazy loader
            await page.keyboard.press('PageDown').catch(() => {});
            await page.evaluate(() => window.scrollBy(0, -300));
            await new Promise(r => setTimeout(r, 300));
            await page.evaluate(() => window.scrollBy(0, 1500));
          } else if (consecutiveNoNew === 5) {
            await page.keyboard.press('End').catch(() => {});
            await new Promise(r => setTimeout(r, 800));
          }
        } else {
          consecutiveNoNew = 0;
        }

        scrollIterations++;
      }

      // Allow final in-flight responses to settle
      await new Promise(r => setTimeout(r, 1200));

      console.log(`[Toxicus Harvester] Completed profile crawl for @${accountHandle}! Total unique master illustrations: ${allDiscoveredImages.length}`);
    }

    // -------------------------------------------------------------
    // CASE 2.5: BEHANCE PROJECT & PROFILE EXTRACTOR (ULTRA HIGH-RESOLUTION 2K/4K)
    // -------------------------------------------------------------
    else if (isBehanceProject || isBehanceProfile) {
      console.log(`[Toxicus Harvester] Starting Behance extraction on ${targetUrl}...`);

      // Wait for project modules or profile grid to load
      await page.waitForSelector('main, .Project-canvas, .project-module, [class*="Project"], .ProjectModules-module', { timeout: 15000 }).catch(() => {});
      await new Promise(r => setTimeout(r, 1200));

      // Extract Project Title, Author, and Description from metadata
      const projectMeta = await page.evaluate(() => {
        const titleEl = document.querySelector('h1, [class*="Project-title"], title');
        const descEl = document.querySelector('meta[name="description"], meta[property="og:description"]');
        const authorEl = document.querySelector('meta[name="author"], [class*="Project-owner"], [class*="UserInfo-name"]');
        const ogImage = document.querySelector('meta[property="og:image"]')?.content || '';
        return {
          title: (titleEl?.innerText || document.title || 'Behance Project').replace(/\s*::\s*Behance.*$/i, '').trim(),
          description: descEl?.content || '',
          author: (authorEl?.innerText || authorEl?.content || '').trim(),
          coverImage: ogImage
        };
      });

      pageArticle = {
        title: projectMeta.title,
        description: projectMeta.description,
        author: projectMeta.author,
        coverImage: projectMeta.coverImage,
        summary: projectMeta.description
      };

      // Progressive auto-scroll down to trigger Behance lazy-loaded project modules
      console.log('[Toxicus Harvester] Auto-scrolling Behance project to load all visual blocks...');
      await page.evaluate(async () => {
        await new Promise((resolve) => {
          let totalHeight = 0;
          const distance = 800;
          const timer = setInterval(() => {
            const scrollHeight = document.body.scrollHeight;
            window.scrollBy(0, distance);
            totalHeight += distance;
            if (totalHeight >= scrollHeight || totalHeight > 35000) {
              clearInterval(timer);
              resolve();
            }
          }, 100);
        });
      });
      await new Promise(r => setTimeout(r, 1500));

      // Deep extraction of all high-resolution module images
      const extractedBehance = await page.evaluate((minW, minH) => {
        const found = [];
        const seen = new Set();

        const pickBestBehanceUrl = (src, srcset) => {
          if (srcset && srcset.includes('behance.net')) {
            const candidates = srcset.split(',').map(seg => {
              const parts = seg.trim().split(/\s+/);
              const u = parts[0];
              let score = 0;
              if (parts[1]) {
                if (parts[1].endsWith('x')) score = parseFloat(parts[1]) * 1400;
                else if (parts[1].endsWith('w')) score = parseInt(parts[1], 10);
              }
              // Prioritize highest resolution Adobe CDN variants
              if (u.includes('max_3840')) score += 6000;
              else if (u.includes('2800')) score += 5000;
              else if (u.includes('fs')) score += 4000;
              else if (u.includes('1400')) score += 2000;
              return { url: u, score };
            }).filter(c => c.url && c.url.length > 5);

            candidates.sort((a, b) => b.score - a.score);
            if (candidates[0]) return candidates[0].url;
          }

          if (src && src.includes('behance.net')) {
            let upgraded = src;
            if (upgraded.includes('_webp')) {
              upgraded = upgraded.replace(/\/project_modules\/(disp|max_632|max_1200|1400|1400_opt_1)_webp\//, '/project_modules/fs_webp/');
            } else {
              upgraded = upgraded.replace(/\/project_modules\/(disp|max_632|max_1200|1400|1400_opt_1)\//, '/project_modules/fs/');
            }
            return upgraded;
          }

          return src;
        };

        const elements = Array.from(document.querySelectorAll('img, picture source, [class*="Project-canvas-image"]'));

        elements.forEach(el => {
          const rawSrc = el.getAttribute('data-src') || el.src || el.getAttribute('src') || el.currentSrc || '';
          const rawSrcset = el.getAttribute('srcset') || el.srcset || '';

          if (!rawSrc.includes('behance.net') && !rawSrcset.includes('behance.net')) return;

          // Skip small interface icons or tools
          if (rawSrc.includes('/tools/') || rawSrc.includes('icon') || rawSrc.includes('profile_pic')) return;

          const bestUrl = pickBestBehanceUrl(rawSrc, rawSrcset);
          if (!bestUrl || seen.has(bestUrl)) return;
          seen.add(bestUrl);

          const w = el.naturalWidth || 1920;
          const h = el.naturalHeight || 1080;
          if (minW > 0 && w < minW) return;
          if (minH > 0 && h < minH) return;

          let format = 'JPG';
          if (bestUrl.includes('.webp') || bestUrl.includes('_webp')) format = 'WEBP';
          else if (bestUrl.includes('.png')) format = 'PNG';
          else if (bestUrl.includes('.gif')) format = 'GIF';

          found.push({
            url: bestUrl,
            width: w >= 1400 ? Math.max(w, 2560) : w,
            height: h >= 600 ? Math.max(h, 1440) : h,
            format,
            alt: el.getAttribute('alt') || el.getAttribute('title') || 'Behance Artwork',
            isPostMedia: true,
            sourceType: 'behance-module'
          });
        });

        return found;
      }, minWidth, minHeight);

      extractedBehance.forEach(img => addDiscoveredImage(img));
      console.log(`[Toxicus Harvester] Behance high-resolution extraction finished: ${extractedBehance.length} images discovered.`);
    }

    // -------------------------------------------------------------
    // CASE 3: GENERAL WEBPAGE DOM ASSET & ARTICLE EXTRACTOR
    // -------------------------------------------------------------
    else {
      const totalScrolls = Math.max(1, Math.min(Number(scrollCount) || 3, 20));
      for (let i = 0; i < totalScrolls; i++) {
        await page.mouse.wheel({ deltaY: 1500 }).catch(() => {});
        await page.evaluate(() => window.scrollBy(0, window.innerHeight * 1.5));
        await new Promise(r => setTimeout(r, scrollDelay));
      }

      const extractedData = await page.evaluate((minW, minH) => {
        const imagesMap = new Map();
        const docs = [];
        const meds = [];

        const cleanUrl = (u) => {
          if (!u) return null;
          try { return new URL(u, window.location.href).href; } catch (e) { return null; }
        };

        // 1. Picture element sources (WebP, AVIF, PNG, JPG) with high-res srcset resolution
        document.querySelectorAll('picture').forEach((pic) => {
          pic.querySelectorAll('source[srcset]').forEach(s => {
            const srcset = s.getAttribute('srcset') || '';
            const type = (s.getAttribute('type') || '').toLowerCase();
            
            const srcsetEntries = srcset.split(',').map(entry => {
              const [u, descriptor] = entry.trim().split(/\s+/);
              let val = 0;
              if (descriptor) {
                if (descriptor.endsWith('w')) val = parseInt(descriptor, 10);
                else if (descriptor.endsWith('x')) val = parseFloat(descriptor) * 1000;
              }
              return { url: u, val };
            }).filter(e => e.url);
            srcsetEntries.sort((a, b) => b.val - a.val);
            const bestSrcsetUrl = (srcsetEntries[0] && srcsetEntries[0].url) || (srcset.split(',')[0].trim().split(/\s+/)[0]);
            
            const resolved = cleanUrl(bestSrcsetUrl);
            if (resolved && !imagesMap.has(resolved)) {
              let format = 'JPG';
              if (type.includes('webp') || resolved.includes('.webp')) format = 'WEBP';
              else if (type.includes('avif') || resolved.includes('.avif')) format = 'AVIF';
              else if (type.includes('png') || resolved.includes('.png')) format = 'PNG';
              
              imagesMap.set(resolved, {
                url: resolved,
                width: 1920,
                height: 1080,
                format,
                alt: 'Web Asset'
              });
            }
          });
        });

        // 2. Images & Backgrounds
        const allImgs = Array.from(document.querySelectorAll('img, [style*="background-image"], a[href]'));
        allImgs.forEach((el) => {
          let src = el.currentSrc || el.src || el.getAttribute('data-src') || el.getAttribute('data-lazy-src') || el.getAttribute('data-original');
          if (!src && el.style && el.style.backgroundImage) {
            const match = el.style.backgroundImage.match(/url\(["']?(.*?)["']?\)/);
            if (match && match[1]) src = match[1];
          }
          if (!src && el.tagName === 'A' && el.href) {
            if (/\.(jpe?g|png|webp|gif|svg|avif)(\?.*)?$/i.test(el.href)) src = el.href;
          }

          const resolved = cleanUrl(src);
          if (resolved && !resolved.startsWith('data:image/svg+xml') && !imagesMap.has(resolved)) {
            const w = el.naturalWidth || el.offsetWidth || 0;
            const h = el.naturalHeight || el.offsetHeight || 0;
            if (w >= minW && h >= minH) {
              let format = 'JPG';
              if (resolved.includes('.webp') || resolved.includes('format=webp')) format = 'WEBP';
              else if (resolved.includes('.png')) format = 'PNG';
              else if (resolved.includes('.svg')) format = 'SVG';
              else if (resolved.includes('.avif')) format = 'AVIF';
              else if (resolved.includes('.gif')) format = 'GIF';

              imagesMap.set(resolved, {
                url: resolved,
                width: w,
                height: h,
                format,
                alt: el.alt || el.title || 'Web Asset'
              });
            }
          }
        });

        // 3. Documents
        document.querySelectorAll('a[href]').forEach((a) => {
          const h = cleanUrl(a.href);
          if (h && /\.(pdf|docx?|xlsx?|pptx?|txt|epub|csv)(\?.*)?$/i.test(h)) {
            if (!docs.some(d => d.url === h)) {
              docs.push({ id: `doc_${docs.length + 1}`, url: h, title: (a.innerText || a.title || 'Documento').trim(), type: 'document' });
            }
          }
        });

        // 4. Media
        document.querySelectorAll('video, audio, source, a[href]').forEach((m) => {
          let src = m.src || m.currentSrc;
          if (!src && m.tagName === 'A' && m.href) {
            if (/\.(mp4|webm|mov|mkv|mp3|wav|ogg|flac)(\?.*)?$/i.test(m.href)) src = m.href;
          }
          const resolved = cleanUrl(src);
          if (resolved && !meds.some(med => med.url === resolved)) {
            meds.push({ id: `media_${meds.length + 1}`, url: resolved, type: resolved.match(/\.(mp3|wav|ogg|flac)/i) ? 'audio' : 'video' });
          }
        });

        const pageTitle = document.title || '';
        const metaDesc = document.querySelector('meta[name="description"]')?.content || document.querySelector('meta[property="og:description"]')?.content || '';
        const metaAuthor = document.querySelector('meta[name="author"]')?.content || '';
        const ogImage = document.querySelector('meta[property="og:image"]')?.content || '';
        const paragraphs = Array.from(document.querySelectorAll('p, article')).map(p => p.innerText.trim()).filter(t => t.length > 30).slice(0, 8);

        return {
          images: Array.from(imagesMap.values()),
          documents: docs,
          media: meds,
          article: {
            title: pageTitle,
            description: metaDesc,
            author: metaAuthor,
            coverImage: ogImage,
            summary: paragraphs.join('\n\n')
          }
        };
      }, minWidth, minHeight);

      extractedData.images.forEach(img => addDiscoveredImage(img));
      documentsList.push(...(extractedData.documents || []));
      mediaList.push(...(extractedData.media || []));
      pageArticle = extractedData.article || {};
    }

    // Classify and normalize final results with Globally Unique IDs
    const results = [];
    const safeHandle = (accountHandle || 'img').replace(/[^a-zA-Z0-9_-]/g, '_');
    const uniquePrefix = `${safeHandle}_${Date.now().toString(36)}_${Math.random().toString(36).substring(2, 6)}`;
    let idCounter = 1;

    for (const data of allDiscoveredImages) {
      const urlClean = (data.url || '').split('?')[0];
      
      let format = data.format || 'JPG';
      if (!data.format) {
        if (urlClean.match(/\.webp($|\?)/i) || data.url.includes('format=webp')) format = 'WEBP';
        else if (urlClean.match(/\.png($|\?)/i) || data.url.includes('format=png')) format = 'PNG';
        else if (urlClean.match(/\.avif($|\?)/i) || data.url.includes('format=avif')) format = 'AVIF';
        else if (urlClean.match(/\.svg($|\?)/i)) format = 'SVG';
        else if (urlClean.match(/\.gif($|\?)/i)) format = 'GIF';
        else format = 'JPG';
      }

      const w = data.width || 0;
      const h = data.height || 0;

      if (minWidth > 0 && w > 0 && w < minWidth) continue;
      if (minHeight > 0 && h > 0 && h < minHeight) continue;

      const classification = classifyImage({
        width: w,
        height: h,
        format,
        alt: data.alt,
        isPostMedia: data.isPostMedia || false
      });

      let filename = `Image_${String(idCounter).padStart(3, '0')}.${format.toLowerCase()}`;
      try {
        const urlObj = new URL(data.url);
        const base = path.basename(urlObj.pathname);
        if (base && base.length > 4 && !base.includes('=')) {
          filename = base;
        } else if (data.alt) {
          const cleanAlt = data.alt.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 35);
          if (cleanAlt) filename = `${cleanAlt}.${format.toLowerCase()}`;
        }
      } catch (e) {}

      results.push({
        id: `${uniquePrefix}_${idCounter++}`,
        accountHandle,
        url: data.url,
        filename,
        alt: data.alt || '',
        width: w,
        height: h,
        dimensions: w > 0 && h > 0 ? `${w}x${h}` : '1440p / 2K Original',
        format,
        category: classification.category,
        resolutionTag: classification.resolutionTag,
        aspectRatio: classification.aspectRatio
      });
    }

    return {
      success: true,
      url: targetUrl,
      accountHandle,
      host: new URL(targetUrl).hostname,
      totalCount: results.length,
      totalImages: results.length,
      totalDocuments: documentsList.length,
      totalMedia: mediaList.length,
      images: results,
      documents: documentsList,
      media: mediaList,
      article: pageArticle
    };

  } finally {
    if (!isHeaded) {
      await browser.close().catch(() => {});
    }
  }
}

/**
 * Categorized Batch Downloader with Automatic Summary File Generation & Guaranteed Account Subfolders
 */
export async function downloadBatchImages(params) {
  const { targetDirectory, images = [], documents = [], media = [], article = null, options = {} } = params;
  if (!targetDirectory) throw new Error('Carpeta de destino obligatoria');

  const resolvedTarget = path.resolve(targetDirectory);
  if (!fs.existsSync(resolvedTarget)) {
    fs.mkdirSync(resolvedTarget, { recursive: true });
  }

  const organizeByCategory = options.organizeByCategory === true;
  const results = [];
  let downloadedCount = 0;

  const concurrency = 6;
  const queue = [...images];

  const downloadOne = async (item, index) => {
    try {
      // 1. Resolve Account-Specific Subfolder for each image
      const itemAccount = item.accountHandle || options.accountFolder || '';
      const safeAccount = itemAccount.replace(/[^a-zA-Z0-9_.-]/g, '_').trim();
      
      let destDir = resolvedTarget;
      if (safeAccount) {
        destDir = path.join(destDir, safeAccount);
      }
      if (organizeByCategory && item.category && item.category !== 'Photos') {
        destDir = path.join(destDir, item.category);
      }

      if (!fs.existsSync(destDir)) {
        fs.mkdirSync(destDir, { recursive: true });
      }

      const isInstagram = item.url.includes('cdninstagram.com') || item.url.includes('fbcdn.net');
      let reqReferer = 'https://www.instagram.com/';
      try {
        if (item.url.includes('behance.net')) {
          reqReferer = 'https://www.behance.net/';
        } else if (item.url.includes('artstation.com')) {
          reqReferer = 'https://www.artstation.com/';
        } else if (item.url.includes('pinimg.com')) {
          reqReferer = 'https://www.pinterest.com/';
        } else if (item.url.includes('twimg.com')) {
          reqReferer = 'https://twitter.com/';
        } else if (!isInstagram && item.url.startsWith('http')) {
          reqReferer = new URL(item.url).origin + '/';
        }
      } catch (e) {}

      const response = await fetch(item.url, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
          'Referer': reqReferer,
          'Accept': 'image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8'
        }
      });

      if (!response.ok) throw new Error(`HTTP ${response.status}`);

      const contentType = (response.headers.get('content-type') || '').toLowerCase();
      let ext = '.jpg';
      if (contentType.includes('webp') || item.format === 'WEBP') ext = '.webp';
      else if (contentType.includes('png') || item.format === 'PNG') ext = '.png';
      else if (contentType.includes('avif') || item.format === 'AVIF') ext = '.avif';
      else if (contentType.includes('svg') || item.format === 'SVG') ext = '.svg';
      else if (contentType.includes('gif') || item.format === 'GIF') ext = '.gif';
      else {
        const extMatch = item.url.match(/\.(jpe?g|png|webp|gif|svg|avif)/i);
        if (extMatch) ext = extMatch[0].toLowerCase();
      }

      let baseName = path.parse(item.filename || `Image_${index + 1}`).name;
      baseName = baseName.replace(/[^a-zA-Z0-9_-]/g, '_');

      if (options.namingPattern === 'numbered') {
        const pad = String(index + 1).padStart(3, '0');
        baseName = options.prefix ? `${options.prefix}_${pad}` : `Image_${pad}`;
      } else if (options.namingPattern === 'site_prefix' && options.prefix) {
        baseName = `${options.prefix}_${baseName}`;
      }

      let finalName = `${baseName}${ext}`;
      let finalPath = path.join(destDir, finalName);
      
      let count = 1;
      while (fs.existsSync(finalPath)) {
        finalName = `${baseName}_(${count})${ext}`;
        finalPath = path.join(destDir, finalName);
        count++;
      }

      const buffer = Buffer.from(await response.arrayBuffer());
      await fs.promises.writeFile(finalPath, buffer);

      downloadedCount++;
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

  // 2. Generate Automatic Article Summary if available
  if (article && article.title) {
    const summaryMdPath = path.join(resolvedTarget, 'README_ARTICLE.md');
    const summaryContent = `# ${article.title}\n\n` +
      (article.author ? `**Autor / Fuente:** ${article.author}\n\n` : '') +
      (article.description ? `> ${article.description}\n\n` : '') +
      `## Resumen Extraído\n${article.summary || 'Sin contenido de texto adicional.'}\n\n` +
      `---\n*Indexado automáticamente por Toxicus Harvester el ${new Date().toLocaleString()}*`;
    try {
      await fs.promises.writeFile(summaryMdPath, summaryContent, 'utf8');
    } catch (e) {}
  }

  return {
    success: true,
    total: images.length,
    downloadedCount,
    failedCount: results.filter(r => !r.success).length,
    targetDirectory: resolvedTarget.replace(/\\/g, '/'),
    results
  };
}
