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
 * Clean unique media key from Instagram CDN url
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
 * Upgrade Instagram thumbnail URL to full-resolution uncropped version
 */
export function upgradeThumbnailToFullRes(url) {
  if (!url) return '';
  let clean = url;
  clean = clean.replace(/\/s\d+x\d+\//g, '/');
  clean = clean.replace(/\/c\d+\.\d+\.\d+\.\d+\//g, '/');
  clean = clean.replace(/\/p\d+x\d+\//g, '/');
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
  while (clicks < 20) {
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
 * Universal Scraper with Continuous Instagram GraphQL & Feed Stream (350+ Posts & Carousels in 3026px/1440p/2K)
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

  const addDiscoveredImage = (item) => {
    if (!item || !item.url) return;
    let cleanUrl = upgradeThumbnailToFullRes(item.url.trim());
    if (cleanUrl.length < 5 || cleanUrl.startsWith('javascript:') || cleanUrl.startsWith('data:image/gif;base64,R0lG')) return;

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

    let accountHandle = '';
    const igMatch = targetUrl.match(/instagram\.com\/([a-zA-Z0-9_.-]+)/i);
    if (igMatch && !['p', 'reel', 'tv', 'stories', 'explore', 'accounts'].includes(igMatch[1])) {
      accountHandle = igMatch[1];
    } else {
      try {
        const u = new URL(targetUrl);
        accountHandle = u.hostname.replace(/^www\./, '').replace(/\.[a-z]+$/i, '');
      } catch (e) {
        accountHandle = 'web_harvest';
      }
    }

    // -------------------------------------------------------------
    // INSTAGRAM STREAM INTERCEPTOR (Extracts 1440p/3026px from GraphQL/Feed)
    // -------------------------------------------------------------
    if (isInstagramProfile || isInstagramPost) {
      page.on('response', async (res) => {
        const u = res.url();
        if (u.includes('/graphql/query') || u.includes('/api/v1/feed') || u.includes('web_profile_info')) {
          try {
            const json = await res.json();

            const extractNodes = (obj) => {
              if (!obj || typeof obj !== 'object') return;

              // Single post display_url
              if (obj.display_url) {
                addDiscoveredImage({
                  url: obj.display_url,
                  width: obj.dimensions ? obj.dimensions.width : 1440,
                  height: obj.dimensions ? obj.dimensions.height : 1440,
                  alt: obj.accessibility_caption || obj.edge_media_to_caption?.edges?.[0]?.node?.text || '',
                  isPostMedia: true
                });
              }

              // Image version candidates
              if (obj.image_versions2?.candidates?.[0]?.url) {
                const cand = obj.image_versions2.candidates[0];
                addDiscoveredImage({
                  url: cand.url,
                  width: cand.width || 1440,
                  height: cand.height || 1440,
                  alt: obj.caption?.text || '',
                  isPostMedia: true
                });
              }

              // Carousel multi-slides
              if (obj.carousel_media && Array.isArray(obj.carousel_media)) {
                obj.carousel_media.forEach((slide, sIdx) => {
                  if (slide.image_versions2?.candidates?.[0]?.url) {
                    const c = slide.image_versions2.candidates[0];
                    addDiscoveredImage({
                      url: c.url,
                      width: c.width || 1440,
                      height: c.height || 1440,
                      alt: slide.accessibility_caption || obj.caption?.text || `Slide ${sIdx + 1}`,
                      isPostMedia: true
                    });
                  } else if (slide.display_url) {
                    addDiscoveredImage({
                      url: slide.display_url,
                      width: slide.dimensions?.width || 1440,
                      height: slide.dimensions?.height || 1440,
                      alt: slide.accessibility_caption || `Slide ${sIdx + 1}`,
                      isPostMedia: true
                    });
                  }
                });
              }

              // Sidecar children (GraphQL)
              if (obj.edge_sidecar_to_children?.edges && Array.isArray(obj.edge_sidecar_to_children.edges)) {
                obj.edge_sidecar_to_children.edges.forEach((edge, sIdx) => {
                  if (edge.node?.display_url) {
                    addDiscoveredImage({
                      url: edge.node.display_url,
                      width: edge.node.dimensions?.width || 1440,
                      height: edge.node.dimensions?.height || 1440,
                      alt: edge.node.accessibility_caption || `Slide ${sIdx + 1}`,
                      isPostMedia: true
                    });
                  }
                });
              }

              for (const k of Object.keys(obj)) {
                if (typeof obj[k] === 'object') extractNodes(obj[k]);
              }
            };

            extractNodes(json);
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
      const targetLimit = maxPostsToCrawl === 0 ? 500 : maxPostsToCrawl;
      console.log(`[Toxicus Harvester] Starting High-Speed Stream Crawl on ${targetUrl}... Target: ${maxPostsToCrawl === 0 ? 'ALL (350+)' : maxPostsToCrawl} posts`);
      
      // Wait for grid to render initial posts
      await page.waitForSelector('a[href*="/p/"], a[href*="/reel/"], article, main', { timeout: 15000 }).catch(() => {});
      await new Promise(r => setTimeout(r, 1200));

      // Extract initial DOM images from first page view
      const initialGridImgs = await page.evaluate(() => {
        const results = [];
        document.querySelectorAll('article img, main img, div._aagv img, img[style*="object-fit"]').forEach(img => {
          const src = img.currentSrc || img.src;
          if (src && !src.includes('150x150') && !src.includes('profile_pic') && !src.includes('s206x206')) {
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
          }
        });
        return results;
      });

      initialGridImgs.forEach(item => addDiscoveredImage(item));

      // Continuous stream scrolling to trigger all GraphQL feed batches
      let scrollIterations = 0;
      let consecutiveNoNew = 0;
      const maxScrolls = Math.max(25, Math.ceil(targetLimit / 6) + 10);

      while (scrollIterations < maxScrolls && consecutiveNoNew < 10 && allDiscoveredImages.length < targetLimit) {
        const prevCount = allDiscoveredImages.length;

        // Dismiss cookie/login dialogs if any
        await page.evaluate(() => {
          document.querySelectorAll('div[role="dialog"] button, svg[aria-label="Cerrar"], svg[aria-label="Close"], button._a9--').forEach(b => {
            try { b.click(); } catch (e) {}
          });
          window.scrollTo(0, document.body.scrollHeight || document.documentElement.scrollHeight);
        });

        await page.mouse.wheel({ deltaY: 2500 }).catch(() => {});
        await new Promise(r => setTimeout(r, 1100));

        if (allDiscoveredImages.length === prevCount) {
          consecutiveNoNew++;
          if (consecutiveNoNew >= 3) {
            await page.keyboard.press('PageDown').catch(() => {});
            await page.keyboard.press('End').catch(() => {});
          }
        } else {
          consecutiveNoNew = 0;
        }

        scrollIterations++;
      }

      console.log(`[Toxicus Harvester] Completed profile stream crawl! Total master illustrations captured: ${allDiscoveredImages.length}`);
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

        // 1. Picture element sources (WebP, AVIF, PNG, JPG)
        document.querySelectorAll('picture').forEach((pic) => {
          pic.querySelectorAll('source[srcset]').forEach(s => {
            const srcset = s.getAttribute('srcset') || '';
            const type = (s.getAttribute('type') || '').toLowerCase();
            const firstUrl = srcset.split(',')[0].trim().split(/\s+/)[0];
            const resolved = cleanUrl(firstUrl);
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

    // Classify and normalize final results
    const results = [];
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
        id: `img_${idCounter++}`,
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

      const response = await fetch(item.url, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
          'Referer': item.url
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
