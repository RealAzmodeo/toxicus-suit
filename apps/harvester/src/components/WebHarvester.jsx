import React, { useState, useEffect, useMemo, useRef } from 'react';
import { 
  Globe, Search, Download, CheckSquare, Square, Filter, 
  ExternalLink, Eye, RefreshCw, Folder, Sparkles, Check, 
  X, AlertCircle, Layers, Image as ImageIcon, FileText, 
  Sliders, ShieldCheck, Key, Lock, ArrowRight, CheckCircle2,
  ChevronLeft, ChevronRight, HardDrive, Laptop, Grid, Info,
  ListOrdered, Zap, Loader2, Pause, Play, ChevronDown, ChevronUp, Trash2, Plus,
  Terminal, RotateCcw
} from 'lucide-react';
import ToxicusPipelineActions from '../../../../packages/toxicus-core/components/ToxicusPipelineActions';
import DuplicateReviewModal from './DuplicateReviewModal';

export default function WebHarvester({ defaultFolderPath, onScanFolderRequested, showToast }) {
  // Direct Multi-URL Input State
  const [urlInput, setUrlInput] = useState('');
  const [scanMode, setScanMode] = useState('fast'); // 'fast' | 'headed'
  const [scrollDepth, setScrollDepth] = useState(5); // 1 to 15
  const [minDimensionFilter, setMinDimensionFilter] = useState(0);
  const [deepCrawlPosts, setDeepCrawlPosts] = useState(true);
  const [maxPostsToCrawl, setMaxPostsToCrawl] = useState(0); // 0 = all 350+

  // Reactive Queue State for Dashboard Account Sections
  // Each item: { id, url, handle, status: 'pending'|'scanning'|'completed'|'error', images: [], totalCount: 0, isExpanded: true, error: null }
  const [queue, setQueue] = useState([]);
  const [isQueueProcessing, setIsQueueProcessing] = useState(false);
  const [currentScanningProgress, setCurrentScanningProgress] = useState(0);

  // Live Audit and Error Logs State
  const [logs, setLogs] = useState([]);
  const [isLogOpen, setIsLogOpen] = useState(false);

  // Clean Session State
  const [hasActiveSession, setHasActiveSession] = useState(false);
  const [isOpeningBrowser, setIsOpeningBrowser] = useState(false);

  // Filter & Selection State
  const [selectedIds, setSelectedIds] = useState(new Set());
  const [activeCategory, setActiveCategory] = useState('All');
  const [resolutionFilter, setResolutionFilter] = useState('All');
  const [formatFilter, setFormatFilter] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [lightboxImg, setLightboxImg] = useState(null);

  // Download Options State
  const [downloadFolder, setDownloadFolder] = useState(defaultFolderPath || 'D:\\Google Drive\\Data Sets');
  const [organizeByCategory, setOrganizeByCategory] = useState(false);
  const [namingPattern, setNamingPattern] = useState('original'); // 'original' | 'numbered' | 'site_prefix'
  const [customPrefix, setCustomPrefix] = useState('Web_');
  const [isDownloading, setIsDownloading] = useState(false);
  const [downloadProgress, setDownloadProgress] = useState({ current: 0, total: 0, completed: false });

  // Duplicate Modal State (supports per-section or global duplicate cleaning)
  const [duplicateModalConfig, setDuplicateModalConfig] = useState({ isOpen: false, images: [], sectionHandle: null });

  const isProcessingRef = useRef(false);

  const addLog = (msg, type = 'info') => {
    const time = new Date().toLocaleTimeString();
    setLogs(prev => [{ time, msg, type, id: `log_${Date.now()}_${Math.random().toString(36).substr(2, 4)}` }, ...prev.slice(0, 100)]);
  };

  // Check login status on mount
  const checkStatus = () => {
    fetch('/api/web-harvest/session-status')
      .then(res => res.json())
      .then(data => {
        if (data && data.hasCookies) {
          setHasActiveSession(true);
        } else {
          setHasActiveSession(false);
        }
      })
      .catch(() => {});
  };

  useEffect(() => {
    checkStatus();
  }, []);

  // Update download folder if defaultFolderPath changes
  useEffect(() => {
    if (defaultFolderPath && !downloadFolder) {
      setDownloadFolder(defaultFolderPath);
    }
  }, [defaultFolderPath]);

  // Open Windows folder picker dialog
  const handlePickFolder = async () => {
    try {
      const res = await fetch('/api/pick-folder');
      const data = await res.json();
      if (data && data.path) {
        setDownloadFolder(data.path);
        addLog(`Carpeta de destino configurada: ${data.path}`, 'info');
      }
    } catch (e) {}
  };

  // Launch interactive browser login window
  const handleOpenLoginModal = async () => {
    setIsOpeningBrowser(true);
    addLog('Abriendo ventana para conectar cuenta de Instagram...', 'info');
    try {
      const target = 'https://www.instagram.com/accounts/login/';
      const res = await fetch('/api/web-harvest/open-browser-session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: target })
      });
      const data = await res.json();
      if (res.ok) {
        if (showToast) showToast('Ventana de inicio de sesión abierta. Ingresa con tu cuenta.', 'info');
        setTimeout(checkStatus, 4000);
      } else {
        if (showToast) showToast(data.error || 'No se pudo abrir el navegador.', 'error');
        addLog(`Error al conectar Instagram: ${data.error}`, 'error');
      }
    } catch (err) {
      if (showToast) showToast(`Error al abrir navegador: ${err.message}`, 'error');
      addLog(`Error de conexión: ${err.message}`, 'error');
    } finally {
      setIsOpeningBrowser(false);
    }
  };

  // Clear session / Reset login
  const handleClearSession = async () => {
    try {
      const res = await fetch('/api/web-harvest/clear-session', { method: 'POST' });
      const data = await res.json();
      if (res.ok && data.success) {
        setHasActiveSession(false);
        addLog('Sesión de Instagram cerrada con éxito.', 'info');
        if (showToast) showToast('Sesión cerrada. Puedes iniciar con otra cuenta.', 'info');
      }
    } catch (e) {}
  };

  // Extract clean account handle helper
  const getHandleFromUrl = (rawUrl) => {
    let clean = (rawUrl || '').trim();
    if (clean.startsWith('@')) return clean.replace(/^@+/, '');

    const igMatch = clean.match(/instagram\.com\/([a-zA-Z0-9_.-]+)/i);
    if (igMatch && !['p', 'reel', 'tv', 'stories', 'explore', 'accounts'].includes(igMatch[1])) {
      return igMatch[1];
    }

    const behanceMatch = clean.match(/behance\.net\/gallery\/(\d+)(?:\/([a-zA-Z0-9_-]+))?/i);
    if (behanceMatch) {
      return `behance_${behanceMatch[2] || behanceMatch[1]}`;
    }

    const behanceUserMatch = clean.match(/behance\.net\/([a-zA-Z0-9_.-]+)/i);
    if (behanceUserMatch && !['search', 'galleries', 'live', 'joblist'].includes(behanceUserMatch[1])) {
      return `behance_${behanceUserMatch[1]}`;
    }

    const artstationMatch = clean.match(/artstation\.com\/(?:artwork\/)?([a-zA-Z0-9_.-]+)/i);
    if (artstationMatch) {
      return `artstation_${artstationMatch[1]}`;
    }

    try {
      if (!/^https?:\/\//i.test(clean)) clean = 'https://' + clean;
      const u = new URL(clean);
      return u.hostname.replace(/^www\./, '').replace(/\.[a-z]+$/i, '');
    } catch (e) {
      return clean.replace(/[^a-zA-Z0-9_.-]/g, '_');
    }
  };

  // Add 1 or multiple URLs to queue dynamically
  const handleAddUrlsToQueue = (e) => {
    if (e) e.preventDefault();
    if (!urlInput.trim()) return;

    const lines = urlInput
      .split(/[\n, ]+/)
      .map(l => l.trim())
      .filter(l => l.length >= 2);

    if (lines.length === 0) {
      if (showToast) showToast('Ingresa una URL o usuario válido.', 'error');
      return;
    }

    const newSections = lines.map((u, i) => {
      let finalUrl = u;
      let handle = getHandleFromUrl(u);

      if (finalUrl.startsWith('@') || (!finalUrl.includes('.') && !finalUrl.includes('/'))) {
        finalUrl = `https://www.instagram.com/${handle}/`;
      } else if (!/^https?:\/\//i.test(finalUrl)) {
        if (finalUrl.startsWith('instagram.com') || finalUrl.startsWith('behance.net') || finalUrl.startsWith('artstation.com')) {
          finalUrl = 'https://www.' + finalUrl;
        } else {
          finalUrl = 'https://' + finalUrl;
        }
      }

      return {
        id: `acc_${Date.now()}_${i}_${Math.random().toString(36).substr(2, 6)}`,
        url: finalUrl,
        handle: handle || getHandleFromUrl(finalUrl),
        status: 'pending', // 'pending' | 'scanning' | 'completed' | 'error'
        images: [],
        totalCount: 0,
        isExpanded: true,
        error: null
      };
    });

    setQueue(prev => [...prev, ...newSections]);
    setUrlInput('');
    addLog(`Se agregaron ${newSections.length} perfiles a la cola de cosecha.`, 'info');
    if (showToast) showToast(`Se agregaron ${newSections.length} perfiles a la lista de cosecha.`, 'info');
  };

  // Retry an errored account section
  const handleRetrySection = (id) => {
    setQueue(prev => prev.map(q => q.id === id ? { ...q, status: 'pending', error: null } : q));
    addLog('Reintentando cuenta...', 'info');
  };

  // Background Reactive Queue Processor
  useEffect(() => {
    const processNextInQueue = async () => {
      if (isProcessingRef.current) return;

      const nextItem = queue.find(item => item.status === 'pending');
      if (!nextItem) {
        setIsQueueProcessing(false);
        return;
      }

      isProcessingRef.current = true;
      setIsQueueProcessing(true);
      setCurrentScanningProgress(15);

      const targetItem = nextItem;
      // Mark as scanning strictly by item ID
      setQueue(prev => prev.map(q => q.id === targetItem.id ? { ...q, status: 'scanning', error: null } : q));
      addLog(`Iniciando cosecha de @${targetItem.handle}...`, 'info');

      try {
        setCurrentScanningProgress(40);
        const res = await fetch('/api/web-harvest/scan', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            url: targetItem.url,
            mode: scanMode,
            scrollCount: scrollDepth,
            scrollDelay: 750,
            minWidth: minDimensionFilter,
            minHeight: minDimensionFilter,
            deepCrawlPosts,
            maxPostsToCrawl: Number(maxPostsToCrawl)
          })
        });

        setCurrentScanningProgress(85);
        const data = await res.json();
        if (res.ok && data.success) {
          const imagesDiscovered = data.images || [];
          const handle = data.accountHandle || targetItem.handle;

          // Update item to completed strictly by ID and attach images
          setQueue(prev => prev.map(q => q.id === targetItem.id ? {
            ...q,
            handle,
            status: 'completed',
            images: imagesDiscovered,
            totalCount: imagesDiscovered.length
          } : q));

          // Auto pre-select discovered images with globally unique IDs
          setSelectedIds(prev => {
            const next = new Set(prev);
            imagesDiscovered.forEach(img => next.add(img.id));
            return next;
          });

          addLog(`¡@${handle} finalizado con éxito! (${imagesDiscovered.length} ilustraciones cargadas al Dashboard).`, 'success');
          if (showToast) {
            showToast(`¡@${handle}: ${imagesDiscovered.length} ilustraciones cargadas al Dashboard!`, 'info');
          }
        } else {
          throw new Error(data.error || 'Error al escanear la página web.');
        }
      } catch (err) {
        setQueue(prev => prev.map(q => q.id === targetItem.id ? {
          ...q,
          status: 'error',
          error: err.message
        } : q));
        addLog(`Error en @${targetItem.handle}: ${err.message}`, 'error');
        if (showToast) showToast(`Error en @${targetItem.handle}: ${err.message}`, 'error');
      } finally {
        setCurrentScanningProgress(100);
        isProcessingRef.current = false;
        // Trigger next item check
        setTimeout(() => {
          setIsQueueProcessing(prev => !prev);
        }, 600);
      }
    };

    processNextInQueue();
  }, [queue, isQueueProcessing, scanMode, scrollDepth, minDimensionFilter, deepCrawlPosts, maxPostsToCrawl]);

  // Section Accordion controls
  const toggleSectionExpand = (id) => {
    setQueue(prev => prev.map(q => q.id === id ? { ...q, isExpanded: !q.isExpanded } : q));
  };

  const handleRemoveSection = (id) => {
    const target = queue.find(q => q.id === id);
    if (target && target.images) {
      setSelectedIds(prev => {
        const next = new Set(prev);
        target.images.forEach(img => next.delete(img.id));
        return next;
      });
    }
    setQueue(prev => prev.filter(q => q.id !== id));
    addLog(`Sección @${target?.handle || 'cuenta'} eliminada del Dashboard.`, 'info');
  };

  const handleClearAllDashboard = () => {
    setQueue([]);
    setSelectedIds(new Set());
    addLog('Dashboard vaciado por el usuario.', 'info');
  };

  // Section-specific selection controls
  const handleSelectAllSection = (id) => {
    const target = queue.find(q => q.id === id);
    if (!target || !target.images) return;
    setSelectedIds(prev => {
      const next = new Set(prev);
      target.images.forEach(img => next.add(img.id));
      return next;
    });
  };

  const handleDeselectAllSection = (id) => {
    const target = queue.find(q => q.id === id);
    if (!target || !target.images) return;
    setSelectedIds(prev => {
      const next = new Set(prev);
      target.images.forEach(img => next.delete(img.id));
      return next;
    });
  };

  // Section-specific Duplicate Cleaner Trigger
  const handleCleanDuplicatesForSection = (section) => {
    if (!section || !section.images || section.images.length === 0) return;
    setDuplicateModalConfig({
      isOpen: true,
      images: section.images,
      sectionHandle: section.handle
    });
  };

  // Global Duplicate Cleaner Trigger across all loaded sections
  const handleCleanDuplicatesGlobal = () => {
    if (allImages.length === 0) return;
    setDuplicateModalConfig({
      isOpen: true,
      images: allImages,
      sectionHandle: null
    });
  };

  // Toggle individual image selection
  const handleToggleSelect = (id) => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  // Flattened list of all loaded images across all queue sections
  const allImages = useMemo(() => {
    const list = [];
    queue.forEach(item => {
      if (item.images && Array.isArray(item.images)) {
        list.push(...item.images);
      }
    });
    return list;
  }, [queue]);

  const handleSelectAllGlobal = () => {
    const next = new Set();
    allImages.forEach(img => next.add(img.id));
    setSelectedIds(next);
  };

  const handleDeselectAllGlobal = () => {
    setSelectedIds(new Set());
  };

  const handleSelectOnlyHighRes = () => {
    const next = new Set();
    allImages.forEach(img => {
      if (['4K UHD', '2K QHD', '1080p FHD', '720p HD', 'Standard HD'].includes(img.resolutionTag) || img.width >= 800) {
        next.add(img.id);
      }
    });
    setSelectedIds(next);
    if (showToast) showToast(`Seleccionadas ${next.size} imágenes en Alta Calidad (HD+)`, 'info');
  };

  // Filter helper for an image
  const matchesFilters = (img) => {
    if (!img) return false;
    if (activeCategory !== 'All' && img.category !== activeCategory) return false;
    if (formatFilter !== 'All' && img.format !== formatFilter) return false;

    if (resolutionFilter === '4K' && !['4K UHD', '2K QHD'].includes(img.resolutionTag)) return false;
    if (resolutionFilter === 'FHD+' && !['4K UHD', '2K QHD', '1080p FHD'].includes(img.resolutionTag)) return false;
    if (resolutionFilter === 'HD+' && !['4K UHD', '2K QHD', '1080p FHD', '720p HD'].includes(img.resolutionTag)) return false;
    if (resolutionFilter === 'Low' && img.resolutionTag !== 'Low-Res / Icon') return false;

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchName = img.filename && img.filename.toLowerCase().includes(q);
      const matchAlt = img.alt && img.alt.toLowerCase().includes(q);
      const matchUrl = img.url && img.url.toLowerCase().includes(q);
      if (!matchName && !matchAlt && !matchUrl) return false;
    }
    return true;
  };

  // Final Master Download Action: Saves each image into its respective account subfolder
  const handleDownloadSelected = async () => {
    if (selectedIds.size === 0) {
      if (showToast) showToast('Selecciona al menos una imagen para descargar.', 'error');
      return;
    }
    if (!downloadFolder) {
      if (showToast) showToast('Especifica la carpeta de destino.', 'error');
      return;
    }

    const imagesToDownload = allImages.filter(img => selectedIds.has(img.id));
    setIsDownloading(true);
    setDownloadProgress({ current: 0, total: imagesToDownload.length, completed: false });
    addLog(`Iniciando descarga a disco de ${imagesToDownload.length} imágenes en ${downloadFolder}...`, 'info');

    try {
      const res = await fetch('/api/web-harvest/download-batch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          targetDirectory: downloadFolder,
          images: imagesToDownload,
          options: {
            organizeByCategory,
            namingPattern,
            prefix: customPrefix
          }
        })
      });

      const data = await res.json();
      if (res.ok && data.success) {
        setDownloadProgress({
          current: data.downloadedCount,
          total: data.total,
          completed: true
        });
        addLog(`¡Descarga completada con éxito! ${data.downloadedCount} archivos guardados en sus subcarpetas.`, 'success');
        if (showToast) {
          showToast(`¡Descarga completada! Se guardaron ${data.downloadedCount} imágenes en sus subcarpetas correspondientes.`, 'info');
        }
      } else {
        if (showToast) showToast(data.error || 'Error durante la descarga masiva.', 'error');
        addLog(`Error en descarga masiva: ${data.error}`, 'error');
      }
    } catch (err) {
      if (showToast) showToast(`Error al procesar descarga: ${err.message}`, 'error');
      addLog(`Error al descargar archivos: ${err.message}`, 'error');
    } finally {
      setIsDownloading(false);
    }
  };

  const categories = [
    { id: 'All', label: 'Todas', count: allImages.length },
    { id: 'Illustrations', label: 'Arte Digital / Ilustraciones', count: allImages.filter(i => i.category === 'Illustrations').length },
    { id: 'Photos', label: 'Fotos / HD', count: allImages.filter(i => i.category === 'Photos').length },
    { id: 'Banners', label: 'Banners', count: allImages.filter(i => i.category === 'Banners').length },
    { id: 'Avatars', label: 'Avatares', count: allImages.filter(i => i.category === 'Avatars').length },
    { id: 'Icons', label: 'Iconos & SVG', count: allImages.filter(i => i.category === 'Icons').length }
  ];

  const activeQueueCount = queue.length;
  const completedSections = queue.filter(q => q.status === 'completed');
  const scanningSection = queue.find(q => q.status === 'scanning');
  const globalProgress = activeQueueCount > 0 ? Math.round((completedSections.length / activeQueueCount) * 100) : 0;

  return (
    <div className="space-y-6">
      {/* Top Header & Dynamic URL Entry Bar */}
      <div className="bg-[#181B14] p-6 rounded-2xl border border-[#2E3326] shadow-xl relative overflow-hidden">
        <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4 mb-6">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#22261C] border border-[#2E3326] flex items-center justify-center">
              <Globe className="w-5 h-5 text-[var(--node-accent)]" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold text-[#FAF6ED] tracking-tight">Web Image Harvester</h2>
                <span className="px-2 py-0.5 rounded-full bg-[#2E3A14] border border-[#7FA028] text-[var(--node-accent)] font-mono text-[9px] font-bold uppercase">
                  2K / 1440p ORIGINAL
                </span>
              </div>
              <p className="text-xs text-[#787D6B]">
                Pega uno o varios enlaces para cosechar y revisar todas las ilustraciones directamente en tu Dashboard.
              </p>
            </div>
          </div>

          {/* Session Status & Quick Clear Action */}
          <div className="flex items-center gap-2">
            {hasActiveSession ? (
              <div className="flex items-center gap-2">
                <span className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#2E3A14] border border-[#7FA028] text-[var(--node-accent)] text-xs font-semibold shadow-sm">
                  <CheckCircle2 className="w-3.5 h-3.5 text-[var(--node-accent)]" />
                  <span>Sesión Activa</span>
                </span>
                <button
                  type="button"
                  onClick={handleClearSession}
                  className="px-3 py-2 rounded-xl bg-[#141C10] border border-[#2E3A24] text-[#787D6B] hover:text-[#FAF6ED] hover:border-[#4B5E32] text-xs font-semibold transition cursor-pointer"
                  title="Cerrar la sesión actual para ingresar con otra cuenta"
                >
                  Cambiar Cuenta
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={handleOpenLoginModal}
                disabled={isOpeningBrowser}
                title="Abre la ventana interactiva del navegador para iniciar sesión en cualquier plataforma"
                className="px-4 py-2 rounded-xl bg-[var(--node-accent)] text-[var(--node-accent-contrast)] font-bold text-xs flex items-center gap-2 transition hover:opacity-90 active:scale-95 shadow-md disabled:opacity-50 cursor-pointer"
              >
                <Key className="w-3.5 h-3.5" />
                <span>{isOpeningBrowser ? 'Abriendo login...' : 'Conectar Cuentas'}</span>
              </button>
            )}
          </div>
        </div>

        {/* Dynamic URL Input & Add Button (Allows adding URLs at any moment) */}
        <form onSubmit={handleAddUrlsToQueue} className="space-y-4">
          <div className="flex flex-col md:flex-row items-stretch gap-3">
            <div className="relative flex-1">
              <Globe className="absolute left-3.5 top-3.5 w-4 h-4 text-[#787D6B]" />
              <textarea
                placeholder="Pega 1 o varias URLs de Behance, Instagram, ArtStation o webs (separadas por salto de línea)...&#10;https://www.behance.net/gallery/118663901/Cyberpunk-2077&#10;https://instagram.com/thesketchgoblin&#10;https://www.artstation.com/artwork/..."
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                rows={2}
                className="w-full pl-10 pr-10 py-2.5 rounded-xl bg-[#141C10] border border-[#2E3A24] text-[#FAF6ED] text-xs font-mono placeholder:text-[#555A4B] focus:outline-none focus:border-[var(--node-accent)] transition shadow-inner resize-none"
              />
              {urlInput && (
                <button
                  type="button"
                  onClick={() => setUrlInput('')}
                  className="absolute right-3 top-3 p-1 rounded-md text-[#787D6B] hover:text-[#FAF6ED] hover:bg-[#22261C] transition cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <button
              type="submit"
              disabled={!urlInput.trim()}
              className="w-full md:w-auto px-6 py-2.5 rounded-xl bg-[var(--node-accent)] text-[var(--node-accent-contrast)] font-bold text-xs flex items-center justify-center gap-2 transition hover:opacity-90 active:scale-95 disabled:opacity-50 shrink-0 shadow-md cursor-pointer"
            >
              <Plus className="w-4 h-4 stroke-[3]" />
              <span>{scanningSection ? 'Agregar a la Cola Activa' : 'Cosechar al Dashboard'}</span>
            </button>
          </div>

          {/* Harvest Extraction Settings Row */}
          <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-[#22261C] text-xs">
            <div className="flex flex-wrap items-center gap-6">
              {/* Scan Mode Toggle */}
              <div className="flex items-center gap-2">
                <span className="text-[#787D6B] font-mono text-[11px]">Modo:</span>
                <div className="flex items-center bg-[#141C10] p-1 rounded-lg border border-[#2E3A24]">
                  <button
                    type="button"
                    onClick={() => setScanMode('fast')}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition flex items-center gap-1.5 cursor-pointer ${
                      scanMode === 'fast'
                        ? 'bg-[var(--node-accent)] text-[var(--node-accent-contrast)] shadow-sm'
                        : 'text-[#787D6B] hover:text-[#FAF6ED]'
                    }`}
                  >
                    <Zap className="w-3 h-3" />
                    <span>Automático</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setScanMode('headed')}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition flex items-center gap-1.5 cursor-pointer ${
                      scanMode === 'headed'
                        ? 'bg-[var(--node-accent)] text-[var(--node-accent-contrast)] shadow-sm'
                        : 'text-[#787D6B] hover:text-[#FAF6ED]'
                    }`}
                    title="Muestra la ventana del navegador en tiempo real mientras extrae las imágenes"
                  >
                    <Eye className="w-3 h-3" />
                    <span>Visible</span>
                  </button>
                </div>
              </div>

              {/* Instagram Scope Selector */}
              <div className="flex items-center gap-2">
                <span className="text-[#787D6B] font-mono text-[11px]">Límite por perfil:</span>
                <select
                  value={maxPostsToCrawl}
                  onChange={(e) => setMaxPostsToCrawl(Number(e.target.value))}
                  className="px-2.5 py-1 rounded-lg bg-[#141C10] border border-[#2E3A24] text-[#FAF6ED] text-[11px] font-mono focus:outline-none focus:border-[var(--node-accent)]"
                >
                  <option value={0}>Todo el perfil (350+ publicaciones)</option>
                  <option value={100}>100 Publicaciones</option>
                  <option value={50}>50 Publicaciones</option>
                  <option value={25}>25 Publicaciones</option>
                </select>
              </div>

              {/* Minimum Dimension Filter */}
              <div className="flex items-center gap-2">
                <span className="text-[#787D6B] font-mono text-[11px]">Tamaño mínimo:</span>
                <select
                  value={minDimensionFilter}
                  onChange={(e) => setMinDimensionFilter(Number(e.target.value))}
                  className="px-2.5 py-1 rounded-lg bg-[#141C10] border border-[#2E3A24] text-[#FAF6ED] text-[11px] font-mono focus:outline-none focus:border-[var(--node-accent)]"
                >
                  <option value={0}>Todas las dimensiones</option>
                  <option value={400}>Mínimo 400px (Sin Iconos)</option>
                  <option value={800}>Mínimo 800px (HD)</option>
                  <option value={1200}>Mínimo 1200px (Full HD+)</option>
                  <option value={1920}>Mínimo 1920px (2K / 4K)</option>
                </select>
              </div>
            </div>

            {/* Clear All Dashboard Button */}
            {activeQueueCount > 0 && (
              <button
                type="button"
                onClick={handleClearAllDashboard}
                className="text-xs font-mono text-[#E56B5D] hover:underline flex items-center gap-1 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Vaciar Dashboard ({activeQueueCount} cuentas)</span>
              </button>
            )}
          </div>
        </form>
      </div>

      {/* Dual Progress Monitor Banner & Real-time Console */}
      {activeQueueCount > 0 && (
        <div className="bg-[#181B14] p-4 sm:p-5 rounded-2xl border-2 border-[#7FA028] shadow-2xl space-y-4 animate-in fade-in duration-300">
          
          {/* Header Row of Monitor */}
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-[#22261C] border border-[#364528] flex items-center justify-center text-[#7FA028]">
                {scanningSection ? (
                  <Loader2 className="w-5 h-5 text-[#7FA028] animate-spin" />
                ) : (
                  <CheckCircle2 className="w-5 h-5 text-[#7FA028]" />
                )}
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-extrabold uppercase text-[#FAF6ED] font-mono tracking-wider">
                    {scanningSection ? 'Cosecha de Lote en Curso' : 'Cosecha de Lote Finalizada'}
                  </span>
                  <span className="px-2 py-0.5 rounded bg-[#2E3A14] text-[#7FA028] text-[10px] font-mono font-bold">
                    {completedSections.length} de {activeQueueCount} cuentas procesadas
                  </span>
                </div>
                <p className="text-xs text-[#A6AD98] font-mono">
                  {scanningSection
                    ? `Procesando @${scanningSection.handle}: Extrayendo publicaciones en 1440p/2K...`
                    : `Todas las cuentas completadas. Total: ${allImages.length} imágenes cargadas.`}
                </p>
              </div>
            </div>

            {/* Toggle Log Console Button */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setIsLogOpen(prev => !prev)}
                className={`px-3 py-1.5 rounded-xl border text-xs font-mono font-bold flex items-center gap-1.5 transition cursor-pointer ${
                  isLogOpen
                    ? 'bg-[#7FA028] text-[#0E1206] border-[#7FA028]'
                    : 'bg-[#22261C] text-[#FAF6ED] border-[#364528] hover:border-[#7FA028]'
                }`}
              >
                <Terminal className="w-3.5 h-3.5" />
                <span>Registro de Eventos ({logs.length})</span>
                {isLogOpen ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
              </button>
            </div>
          </div>

          {/* Dual Progress Bars */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-[#22261C]">
            
            {/* Barra 1: Perfil Individual en Curso */}
            <div className="space-y-1.5">
              <div className="flex justify-between text-[11px] font-mono text-[#787D6B]">
                <span className="flex items-center gap-1.5">
                  <span className="text-[#FAF6ED] font-bold">1. Perfil Actual:</span>
                  <span className="text-[#7FA028]">@{scanningSection ? scanningSection.handle : 'Listo'}</span>
                </span>
                <span className="text-[#7FA028] font-bold">
                  {scanningSection ? `${currentScanningProgress}%` : '100%'}
                </span>
              </div>
              <div className="h-2 rounded-full bg-[#141C10] overflow-hidden border border-[#2E3326]">
                <div
                  className="h-full bg-[#7FA028] transition-all duration-300 rounded-full"
                  style={{ width: scanningSection ? `${currentScanningProgress}%` : '100%' }}
                />
              </div>
            </div>

            {/* Barra 2: Progreso Global de la Cola */}
            <div className="space-y-1.5">
              <div className="flex justify-between text-[11px] font-mono text-[#787D6B]">
                <span className="flex items-center gap-1.5">
                  <span className="text-[#FAF6ED] font-bold">2. Lote Global:</span>
                  <span>{completedSections.length} de {activeQueueCount} cuentas</span>
                </span>
                <span className="text-[#FAF6ED] font-bold">
                  {globalProgress}% ({allImages.length} fotos)
                </span>
              </div>
              <div className="h-2 rounded-full bg-[#141C10] overflow-hidden border border-[#364528]">
                <div
                  className="h-full bg-gradient-to-r from-[#5B781E] to-[#7FA028] transition-all duration-300 rounded-full"
                  style={{ width: `${globalProgress}%` }}
                />
              </div>
            </div>
          </div>

          {/* Real-Time Collapsible Audit & Error Log Console */}
          {isLogOpen && (
            <div className="bg-[#0D120B] border border-[#2E3326] rounded-2xl p-4 space-y-2 animate-in fade-in duration-200">
              <div className="flex items-center justify-between text-[11px] font-mono text-[#787D6B] uppercase tracking-wider pb-2 border-b border-[#1E2516]">
                <div className="flex items-center gap-2">
                  <Terminal className="w-3.5 h-3.5 text-[#7FA028]" />
                  <span>Consola de Auditoría &amp; Registro de Errores</span>
                </div>
                <button
                  type="button"
                  onClick={() => setLogs([])}
                  className="hover:text-[#FAF6ED] cursor-pointer"
                >
                  Limpiar logs
                </button>
              </div>

              <div className="font-mono text-[11px] space-y-1 max-h-40 overflow-y-auto pr-2">
                {logs.length === 0 ? (
                  <div className="text-[#555A4B] py-2 text-center">No hay registros aún.</div>
                ) : (
                  logs.map((log) => (
                    <div
                      key={log.id}
                      className={`flex items-start gap-2 leading-relaxed ${
                        log.type === 'error'
                          ? 'text-[#E56B5D]'
                          : log.type === 'success'
                          ? 'text-[#7FA028] font-bold'
                          : 'text-[#A6AD98]'
                      }`}
                    >
                      <span className="text-[#555A4B] shrink-0">[{log.time}]</span>
                      <span>{log.msg}</span>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Main Results Gallery with Account Headers */}
      {activeQueueCount > 0 ? (
        <div className="space-y-6 animate-in fade-in duration-300">
          
          {/* Global Filter Bar (Active when images are loaded) */}
          {allImages.length > 0 && (
            <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4 bg-[#181B14] p-4 rounded-2xl border border-[#2E3326] shadow-md">
              {/* Category Tabs */}
              <div className="flex flex-wrap items-center gap-1.5 w-full lg:w-auto">
                {categories.map((cat) => {
                  const isActive = activeCategory === cat.id;
                  return (
                    <button
                      key={cat.id}
                      onClick={() => setActiveCategory(cat.id)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition flex items-center gap-2 shrink-0 cursor-pointer ${
                        isActive
                          ? 'bg-[var(--node-accent)] text-[var(--node-accent-contrast)] font-bold shadow-sm'
                          : 'bg-[#141C10] text-[#787D6B] hover:text-[#FAF6ED] border border-[#2E3A24]'
                      }`}
                    >
                      <span>{cat.label}</span>
                      <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-mono ${
                        isActive ? 'bg-black/20 text-[var(--node-accent-contrast)]' : 'bg-[#22261C] text-[#FAF6ED]'
                      }`}>
                        {cat.count}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Quick Global Bulk Actions */}
              <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto justify-end">
                <button
                  type="button"
                  onClick={handleSelectAllGlobal}
                  className="px-2.5 py-1.5 rounded-lg bg-[#22261C] border border-[#2E3326] text-[#FAF6ED] hover:border-[var(--node-accent)] text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer"
                >
                  <CheckSquare className="w-3.5 h-3.5 text-[var(--node-accent)]" />
                  <span>Seleccionar Todo ({allImages.length})</span>
                </button>
                <button
                  type="button"
                  onClick={handleSelectOnlyHighRes}
                  className="px-2.5 py-1.5 rounded-lg bg-[#22261C] border border-[#2E3326] text-[#FAF6ED] hover:border-[var(--node-accent)] text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer"
                  title="Selecciona solo fotos y gráficos con resolución HD o superior"
                >
                  <Sparkles className="w-3.5 h-3.5 text-[#F0D062]" />
                  <span>Solo HD / 2K</span>
                </button>
                <button
                  type="button"
                  onClick={handleCleanDuplicatesGlobal}
                  className="px-2.5 py-1.5 rounded-lg bg-[#1F2718] border border-[#364528] text-[#FAF6ED] hover:border-[#7FA028] text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer"
                  title="Detecta fotos idénticas en todas las secciones y desmarca las copias manteniendo la versión de máxima calidad"
                >
                  <Sparkles className="w-3.5 h-3.5 text-[#7FA028]" />
                  <span>Limpiar Duplicados Global</span>
                </button>
                <button
                  type="button"
                  onClick={handleDeselectAllGlobal}
                  className="px-2.5 py-1.5 rounded-lg bg-[#22261C] border border-[#2E3326] text-[#787D6B] hover:text-[#FAF6ED] text-xs font-semibold transition cursor-pointer"
                >
                  <span>Limpiar Selección</span>
                </button>
              </div>
            </div>
          )}

          {/* Secondary Search & Filter Strip */}
          {allImages.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-4 text-xs font-mono">
              <div className="relative w-full md:w-72">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[#787D6B]" />
                <input
                  type="text"
                  placeholder="Buscar por nombre, alt o URL..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-9 pr-4 py-2 rounded-xl bg-[#141C10] border border-[#2E3A24] text-[#FAF6ED] text-xs font-mono focus:outline-none focus:border-[var(--node-accent)]"
                />
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <div className="flex items-center gap-1.5">
                  <span className="text-[#787D6B]">Resolución:</span>
                  <select
                    value={resolutionFilter}
                    onChange={(e) => setResolutionFilter(e.target.value)}
                    className="px-2.5 py-1.5 rounded-xl bg-[#181B14] border border-[#2E3326] text-[#FAF6ED] text-xs font-mono focus:outline-none focus:border-[var(--node-accent)]"
                  >
                    <option value="All">Todas las calidades</option>
                    <option value="4K">4K UHD &amp; 2K (1440p)</option>
                    <option value="FHD+">Full HD 1080p o más</option>
                    <option value="HD+">HD 720p o más</option>
                    <option value="Low">Solo Miniaturas</option>
                  </select>
                </div>

                <div className="flex items-center gap-1.5">
                  <span className="text-[#787D6B]">Formato:</span>
                  <select
                    value={formatFilter}
                    onChange={(e) => setFormatFilter(e.target.value)}
                    className="px-2.5 py-1.5 rounded-xl bg-[#181B14] border border-[#2E3326] text-[#FAF6ED] text-xs font-mono focus:outline-none focus:border-[var(--node-accent)]"
                  >
                    <option value="All">Todos los formatos</option>
                    <option value="JPG">JPG / JPEG</option>
                    <option value="PNG">PNG</option>
                    <option value="WEBP">WEBP</option>
                    <option value="SVG">SVG</option>
                    <option value="GIF">GIF</option>
                    <option value="AVIF">AVIF</option>
                  </select>
                </div>

                <span className="text-[#787D6B] px-2 py-1 bg-[#141C10] rounded-lg border border-[#2E3A24]">
                  Selección: <strong className="text-[#FAF6ED]">{selectedIds.size}</strong> de {allImages.length}
                </span>
              </div>
            </div>
          )}

          {/* List of Account Headers & Collapsible Photo Sections */}
          <div className="space-y-6">
            {queue.map((section) => {
              const filteredSectionImgs = (section.images || []).filter(matchesFilters);
              const selectedInSection = (section.images || []).filter(img => selectedIds.has(img.id)).length;
              const isExpanded = section.isExpanded !== false;
              const isCompleted = section.status === 'completed';
              const isScanning = section.status === 'scanning';
              const isPending = section.status === 'pending';
              const isError = section.status === 'error';

              return (
                <div
                  key={section.id}
                  className="bg-[#181B14] border border-[#2E3326] rounded-2xl overflow-hidden shadow-lg transition-all"
                >
                  {/* Account Header */}
                  <div className="p-4 bg-[#141C10] border-b border-[#2E3326] flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => toggleSectionExpand(section.id)}
                        className="p-1 rounded-lg text-[#787D6B] hover:text-[#FAF6ED] hover:bg-[#22261C] transition cursor-pointer"
                        title={isExpanded ? 'Colapsar sección' : 'Desplegar sección'}
                      >
                        {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                      </button>

                      <div className="flex items-center gap-2">
                        <div className="w-7 h-7 rounded-lg bg-[#22261C] border border-[#364528] flex items-center justify-center text-[#7FA028]">
                          {isScanning ? (
                            <Loader2 className="w-3.5 h-3.5 text-[#7FA028] animate-spin" />
                          ) : (
                            <ImageIcon className="w-3.5 h-3.5" />
                          )}
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <h3 className="text-sm font-bold text-[#FAF6ED]">@{section.handle}</h3>
                            <a
                              href={section.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-[#787D6B] hover:text-[#7FA028] transition"
                              title="Ver página original"
                            >
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          </div>
                        </div>
                      </div>

                      {/* Status Badges */}
                      <div className="flex items-center gap-2">
                        {isCompleted && (
                          <>
                            <span className="px-2 py-0.5 rounded-full bg-[#1F2718] border border-[#364528] text-[#7FA028] text-[10px] font-mono font-bold">
                              {section.images.length} fotos cargadas
                            </span>
                            <span className="px-2 py-0.5 rounded-full bg-[#22261C] border border-[#2E3326] text-[#FAF6ED] text-[10px] font-mono">
                              {selectedInSection} seleccionadas
                            </span>
                          </>
                        )}
                        {isScanning && (
                          <span className="px-2 py-0.5 rounded-full bg-[#2E3A14] text-[#7FA028] text-[10px] font-mono font-bold animate-pulse">
                            Cosechando en vivo...
                          </span>
                        )}
                        {isPending && (
                          <span className="px-2 py-0.5 rounded-full bg-[#22261C] text-[#787D6B] text-[10px] font-mono">
                            En espera
                          </span>
                        )}
                        {isError && (
                          <span className="px-2 py-0.5 rounded-full bg-[#E56B5D]/20 text-[#E56B5D] text-[10px] font-mono font-bold">
                            Error al conectar
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Section Action Controls */}
                    <div className="flex items-center gap-2">
                      {isCompleted && (
                        <>
                          <button
                            type="button"
                            onClick={() => handleCleanDuplicatesForSection(section)}
                            className="px-2.5 py-1 rounded-lg bg-[#1F2718] border border-[#364528] text-[#FAF6ED] hover:border-[#7FA028] text-[11px] font-mono transition cursor-pointer flex items-center gap-1"
                            title="Limpiar imágenes repetidas únicamente dentro de esta cuenta"
                          >
                            <Sparkles className="w-3 h-3 text-[#7FA028]" />
                            <span>Limpiar Duplicados</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleSelectAllSection(section.id)}
                            className="px-2.5 py-1 rounded-lg bg-[#22261C] border border-[#2E3326] text-[#FAF6ED] hover:border-[#7FA028] text-[11px] font-mono transition cursor-pointer"
                          >
                            Seleccionar todo
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeselectAllSection(section.id)}
                            className="px-2.5 py-1 rounded-lg bg-[#22261C] border border-[#2E3326] text-[#787D6B] hover:text-[#FAF6ED] text-[11px] font-mono transition cursor-pointer"
                          >
                            Limpiar
                          </button>
                        </>
                      )}

                      {isError && (
                        <button
                          type="button"
                          onClick={() => handleRetrySection(section.id)}
                          className="px-2.5 py-1 rounded-lg bg-[#22261C] border border-[#364528] text-[#7FA028] hover:border-[#7FA028] text-[11px] font-mono transition cursor-pointer flex items-center gap-1"
                          title="Reintentar escaneo de esta cuenta"
                        >
                          <RotateCcw className="w-3 h-3" />
                          <span>Reintentar</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => handleRemoveSection(section.id)}
                        className="p-1.5 rounded-lg text-[#787D6B] hover:text-[#E56B5D] hover:bg-[#22261C] transition cursor-pointer"
                        title="Quitar esta sección del Dashboard"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Section Content / Photo Grid */}
                  {isExpanded && (
                    <div className="p-4">
                      {isScanning ? (
                        <div className="py-12 text-center space-y-3">
                          <Loader2 className="w-8 h-8 text-[#7FA028] animate-spin mx-auto" />
                          <p className="text-xs font-mono text-[#FAF6ED]">Descubriendo publicaciones y carruseles en resolución 1440p/2K...</p>
                        </div>
                      ) : isPending ? (
                        <div className="py-8 text-center text-xs font-mono text-[#787D6B]">
                          En cola de espera. Se iniciará automáticamente tras la cuenta anterior.
                        </div>
                      ) : isError ? (
                        <div className="py-8 text-center text-xs font-mono text-[#E56B5D] space-y-2">
                          <div>No se pudo completar la extracción: {section.error}</div>
                          <button
                            type="button"
                            onClick={() => handleRetrySection(section.id)}
                            className="px-3 py-1.5 rounded-lg bg-[#22261C] border border-[#364528] text-[#7FA028] hover:border-[#7FA028] text-xs font-mono transition cursor-pointer inline-flex items-center gap-1.5"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>Reintentar @{section.handle}</span>
                          </button>
                        </div>
                      ) : filteredSectionImgs.length === 0 ? (
                        <div className="py-8 text-center text-xs font-mono text-[#787D6B]">
                          No hay imágenes en esta sección que coincidan con los filtros aplicados.
                        </div>
                      ) : (
                        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3.5">
                          {filteredSectionImgs.map((img) => {
                            const isSelected = selectedIds.has(img.id);
                            return (
                              <div
                                key={img.id}
                                className={`group relative bg-[#141C10] rounded-2xl border transition-all duration-200 overflow-hidden flex flex-col ${
                                  isSelected 
                                    ? 'border-[var(--node-accent)] ring-1 ring-[var(--node-accent)] shadow-lg shadow-[var(--node-accent)]/10' 
                                    : 'border-[#2E3A24] hover:border-[#4B5E32]'
                                }`}
                              >
                                {/* Thumbnail Container */}
                                <div 
                                  onClick={() => handleToggleSelect(img.id)}
                                  className="relative aspect-square w-full bg-[#0D120B] cursor-pointer overflow-hidden flex items-center justify-center p-2"
                                >
                                  <img
                                    src={`/api/web-harvest/proxy-image?url=${encodeURIComponent(img.url)}`}
                                    alt={img.alt || img.filename}
                                    loading="lazy"
                                    referrerPolicy="no-referrer"
                                    onError={(e) => { e.target.src = img.url; }}
                                    className="max-h-full max-w-full object-contain group-hover:scale-105 transition-transform duration-300"
                                  />

                                  {/* Selection Checkbox Overlay */}
                                  <div className="absolute top-2 left-2 z-10">
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        handleToggleSelect(img.id);
                                      }}
                                      className={`w-6 h-6 rounded-lg flex items-center justify-center transition shadow-md cursor-pointer ${
                                        isSelected 
                                          ? 'bg-[var(--node-accent)] text-[var(--node-accent-contrast)]' 
                                          : 'bg-black/60 backdrop-blur-sm text-white/40 hover:text-white border border-white/20'
                                      }`}
                                    >
                                      <Check className={`w-3.5 h-3.5 ${isSelected ? 'stroke-[3]' : 'opacity-0'}`} />
                                    </button>
                                  </div>

                                  {/* Top Right Format & Resolution Badge */}
                                  <div className="absolute top-2 right-2 flex flex-col items-end gap-1 z-10">
                                    <span className="px-1.5 py-0.5 rounded text-[9px] font-mono font-bold bg-black/75 backdrop-blur-md text-[#FAF6ED] border border-white/10 uppercase">
                                      {img.format}
                                    </span>
                                  </div>

                                  {/* Quick Zoom Inspector Button */}
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setLightboxImg(img);
                                    }}
                                    className="absolute bottom-2 right-2 p-1.5 rounded-lg bg-black/70 backdrop-blur-md text-white/80 hover:text-white hover:bg-[var(--node-accent)] hover:text-[#0E1206] transition opacity-0 group-hover:opacity-100 z-10 cursor-pointer"
                                    title="Inspeccionar a resolución completa"
                                  >
                                    <Eye className="w-3.5 h-3.5" />
                                  </button>
                                </div>

                                {/* Metadata Footer */}
                                <div className="p-2.5 flex flex-col gap-1 bg-[#181B14] border-t border-[#22261C]">
                                  <div className="flex items-center justify-between text-[10px] font-mono text-[#787D6B]">
                                    <span className="text-[#FAF6ED] font-bold">{img.dimensions}</span>
                                    <span className="text-[var(--node-accent)]">{img.resolutionTag}</span>
                                  </div>
                                  <div className="text-[11px] text-[#FAF6ED] truncate font-medium" title={img.alt || img.filename}>
                                    {img.alt || img.filename}
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Master Bottom Download Action Bar */}
          {allImages.length > 0 && (
            <div className="sticky bottom-4 z-40 bg-[#181B14]/95 backdrop-blur-md p-5 rounded-2xl border-2 border-[var(--node-accent)] shadow-2xl space-y-4">
              <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4">
                
                {/* Left Summary & Account Subfolder Badges */}
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <Download className="w-5 h-5 text-[var(--node-accent)]" />
                    <span className="text-sm font-bold text-[#FAF6ED]">
                      Descargar {selectedIds.size} de {allImages.length} imágenes seleccionadas
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-[#787D6B]">
                    <span>Organizado en subcarpetas:</span>
                    {completedSections.map((sec) => (
                      <span key={sec.id} className="px-2 py-0.5 rounded bg-[#141C10] border border-[#364528] text-[#7FA028] text-[11px] font-bold">
                        @{sec.handle}/
                      </span>
                    ))}
                  </div>
                </div>

                {/* Destination Folder Selector */}
                <div className="flex items-center gap-2 w-full lg:w-auto">
                  <div className="relative flex-1 lg:w-96">
                    <Folder className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#787D6B]" />
                    <input
                      type="text"
                      value={downloadFolder}
                      onChange={(e) => setDownloadFolder(e.target.value)}
                      placeholder="Carpeta de destino (ej: D:\Google Drive\Data Sets)"
                      className="w-full pl-9 pr-3 py-2 rounded-xl bg-[#141C10] border border-[#2E3A24] text-[#FAF6ED] text-xs font-mono focus:outline-none focus:border-[var(--node-accent)]"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handlePickFolder}
                    className="px-3 py-2 rounded-xl bg-[#22261C] border border-[#2E3326] text-[#FAF6ED] hover:text-[var(--node-accent)] hover:border-[var(--node-accent)] text-xs font-semibold flex items-center gap-1.5 transition shrink-0 cursor-pointer"
                  >
                    <Folder className="w-3.5 h-3.5 text-[var(--node-accent)]" />
                    <span>Examinar...</span>
                  </button>
                </div>
              </div>

              {/* Main Download Button */}
              <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-[#2E3326]">
                <div className="text-xs font-mono text-[#787D6B] flex items-center gap-2">
                  <span>Cada imagen se guardará en su subcarpeta dedicada correspondiente.</span>
                </div>

                <button
                  type="button"
                  onClick={handleDownloadSelected}
                  disabled={isDownloading || selectedIds.size === 0}
                  className="w-full sm:w-auto px-8 py-3 rounded-xl bg-[var(--node-accent)] text-[var(--node-accent-contrast)] font-extrabold text-sm flex items-center justify-center gap-2 transition hover:opacity-90 active:scale-95 disabled:opacity-50 shadow-xl cursor-pointer"
                >
                  <Download className={`w-4 h-4 ${isDownloading ? 'animate-bounce' : ''}`} />
                  <span>{isDownloading ? 'Descargando en sus subcarpetas...' : `Descargar ${selectedIds.size} Imágenes en sus Subcarpetas`}</span>
                </button>
              </div>

              {/* Real-time Progress Bar */}
              {isDownloading && (
                <div className="space-y-1.5 pt-2 border-t border-[#2E3326]">
                  <div className="flex items-center justify-between text-xs font-mono text-[#787D6B]">
                    <span>Descargando y organizando archivos en disco...</span>
                    <span className="text-[var(--node-accent)] font-bold">
                      {downloadProgress.current} / {downloadProgress.total}
                    </span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-[#141C10] overflow-hidden border border-[#2E3326]">
                    <div 
                      className="h-full bg-[var(--node-accent)] transition-all duration-300 rounded-full"
                      style={{ width: `${(downloadProgress.current / Math.max(1, downloadProgress.total)) * 100}%` }}
                    />
                  </div>
                </div>
              )}

              {/* Completed Success Message */}
              {downloadProgress.completed && (
                <div className="space-y-3 pt-2">
                  <div className="p-3.5 rounded-xl bg-[#2E3A14] border border-[#7FA028] flex items-center justify-between gap-4 text-[#FAF6ED]">
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="w-5 h-5 text-[#7FA028] shrink-0" />
                      <span className="text-xs font-semibold">
                        ¡Descarga exitosa! Se guardaron {downloadProgress.current} archivos organizados en {downloadFolder}
                      </span>
                    </div>
                    {onScanFolderRequested && (
                      <button
                        type="button"
                        onClick={() => onScanFolderRequested(downloadFolder)}
                        className="px-3 py-1.5 rounded-lg bg-[#141C10] border border-[#7FA028] text-[#7FA028] hover:bg-[#7FA028] hover:text-[#0E1206] text-xs font-bold transition shrink-0 cursor-pointer"
                      >
                        Ver en File Hub
                      </button>
                    )}
                  </div>

                  <ToxicusPipelineActions
                    currentAppId="harvester"
                    folderPath={downloadFolder}
                    files={allImages.filter(img => selectedIds.has(img.id)).map(i => i.filename || i.name || 'Image.jpg')}
                    title="Cadena de Procesamiento Posterior"
                    subtitle="¿Qué deseas hacer ahora con los archivos descargados?"
                  />
                </div>
              )}
            </div>
          )}
        </div>
      ) : (
        /* Empty Dashboard Helper State */
        <div className="bg-[#181B14] p-12 rounded-2xl border border-[#2E3326] text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-[#22261C] border border-[#364528] flex items-center justify-center mx-auto text-[#7FA028]">
            <Globe className="w-6 h-6" />
          </div>
          <h3 className="text-sm font-bold text-[#FAF6ED]">Dashboard Listo para Cosechar</h3>
          <p className="text-xs text-[#787D6B] font-mono max-w-md mx-auto">
            Pega una o varias URLs de Behance, Instagram o webs arriba para cargar sus publicaciones y proyectos en sub-secciones independientes y revisarlas antes de guardar.
          </p>
        </div>
      )}

      {/* Lightbox Modal (Full-Screen Image Inspector) */}
      {lightboxImg && (
        <div className="fixed inset-0 z-50 bg-black/90 backdrop-blur-md flex items-center justify-center p-4 sm:p-8 animate-in fade-in duration-200">
          <div className="relative max-w-5xl w-full max-h-[90vh] bg-[#181B14] rounded-3xl border border-[#2E3326] shadow-2xl flex flex-col overflow-hidden">
            {/* Modal Header */}
            <div className="p-4 bg-[#141C10] border-b border-[#2E3326] flex items-center justify-between gap-4">
              <div className="flex items-center gap-2 overflow-hidden">
                <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold uppercase border bg-[#1F2718] border-[#364528] text-[#7FA028]">
                  @{lightboxImg.accountHandle || 'Web'}
                </span>
                <span className="text-xs font-mono text-[#FAF6ED] truncate">
                  {lightboxImg.filename}
                </span>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => handleToggleSelect(lightboxImg.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer ${
                    selectedIds.has(lightboxImg.id)
                      ? 'bg-[var(--node-accent)] text-[var(--node-accent-contrast)]'
                      : 'bg-[#22261C] text-[#FAF6ED] border border-[#2E3326]'
                  }`}
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>{selectedIds.has(lightboxImg.id) ? 'Seleccionada' : 'Seleccionar'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setLightboxImg(null)}
                  className="p-1.5 rounded-xl bg-[#22261C] text-[#787D6B] hover:text-[#FAF6ED] transition cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Modal Image Viewport */}
            <div className="relative flex-1 min-h-[300px] max-h-[65vh] bg-[#0D120B] p-4 flex items-center justify-center overflow-hidden">
              <img
                src={`/api/web-harvest/proxy-image?url=${encodeURIComponent(lightboxImg.url)}`}
                alt={lightboxImg.alt || lightboxImg.filename}
                referrerPolicy="no-referrer"
                onError={(e) => { e.target.src = lightboxImg.url; }}
                className="max-h-full max-w-full object-contain rounded-lg shadow-xl"
              />
            </div>

            {/* Modal Details Footer */}
            <div className="p-4 bg-[#141C10] border-t border-[#2E3326] flex flex-wrap items-center justify-between gap-4 text-xs font-mono text-[#787D6B]">
              <div className="flex flex-wrap items-center gap-4">
                <span>Dimensiones: <strong className="text-[#FAF6ED]">{lightboxImg.dimensions}</strong></span>
                <span>Formato: <strong className="text-[#FAF6ED]">{lightboxImg.format}</strong></span>
                <span>Proporción: <strong className="text-[#FAF6ED]">{lightboxImg.aspectRatio}</strong></span>
                <span>Calidad: <strong className="text-[var(--node-accent)]">{lightboxImg.resolutionTag}</strong></span>
              </div>

              <a
                href={lightboxImg.url}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[var(--node-accent)] hover:underline flex items-center gap-1"
              >
                <span>Ver URL original</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          </div>
        </div>
      )}

      {/* Visual Duplicate Review Modal (Section-specific or Global) */}
      <DuplicateReviewModal
        isOpen={duplicateModalConfig.isOpen}
        onClose={() => setDuplicateModalConfig({ isOpen: false, images: [], sectionHandle: null })}
        images={duplicateModalConfig.images}
        selectedIds={selectedIds}
        onApplySelection={(newSelected) => {
          setSelectedIds(newSelected);
          if (showToast) showToast('Selección actualizada sin duplicados.', 'info');
        }}
      />
    </div>
  );
}
