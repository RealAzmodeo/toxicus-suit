import React, { useState, useEffect } from 'react';
import { 
  Globe, Search, Download, CheckSquare, Square, Filter, 
  ExternalLink, Eye, RefreshCw, Folder, Sparkles, Check, 
  X, AlertCircle, Layers, Image as ImageIcon, FileText, 
  Sliders, ShieldCheck, Key, Lock, ArrowRight, CheckCircle2,
  ChevronLeft, ChevronRight, HardDrive, Laptop, Grid, Info
} from 'lucide-react';
import ToxicusPipelineActions from '../../../../packages/toxicus-core/components/ToxicusPipelineActions';

export default function WebHarvester({ defaultFolderPath, onScanFolderRequested, showToast }) {
  // Navigation & Scan State
  const [url, setUrl] = useState('');
  const [isScanning, setIsScanning] = useState(false);
  const [scanMode, setScanMode] = useState('fast'); // 'fast' | 'headed'
  const [scrollDepth, setScrollDepth] = useState(5); // 1 to 15
  const [minDimensionFilter, setMinDimensionFilter] = useState(0);
  const [deepCrawlPosts, setDeepCrawlPosts] = useState(true);
  const [maxPostsToCrawl, setMaxPostsToCrawl] = useState(50); // 12, 24, 50, 100, 200, 0 (all)
  const [scanResult, setScanResult] = useState(null);

  // Clean Session State
  const [hasActiveSession, setHasActiveSession] = useState(false);
  const [isOpeningBrowser, setIsOpeningBrowser] = useState(false);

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

  // Filter & Selection State
  const [selectedIds, setSelectedIds] = useState(new Set());
  const [activeCategory, setActiveCategory] = useState('All');
  const [resolutionFilter, setResolutionFilter] = useState('All');
  const [formatFilter, setFormatFilter] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [lightboxIndex, setLightboxIndex] = useState(null);

  // Download Options State
  const [downloadFolder, setDownloadFolder] = useState(defaultFolderPath || 'd:/Proyectos/Antigravity Offline/toxicus-suit/File-Sorter/test-sandbox');
  const [organizeByCategory, setOrganizeByCategory] = useState(true);
  const [namingPattern, setNamingPattern] = useState('original'); // 'original' | 'numbered' | 'site_prefix'
  const [customPrefix, setCustomPrefix] = useState('Web_');
  const [isDownloading, setIsDownloading] = useState(false);
  const [downloadProgress, setDownloadProgress] = useState({ current: 0, total: 0, completed: false });

  const isInstagramProfileUrl = url.toLowerCase().includes('instagram.com/') && 
    !url.toLowerCase().includes('/p/') && 
    !url.toLowerCase().includes('/reel/') && 
    !url.toLowerCase().includes('/tv/');

  const isInstagramPostUrl = url.toLowerCase().includes('/p/') || url.toLowerCase().includes('/reel/');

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
        if (showToast) showToast(`Carpeta de destino: ${data.path}`, 'info');
      }
    } catch (e) {
      console.warn('Picker notice:', e);
    }
  };

  // Launch clean interactive login window
  const handleOpenLoginModal = async () => {
    setIsOpeningBrowser(true);
    try {
      const target = url.trim() || 'https://www.instagram.com/accounts/login/';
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
      }
    } catch (err) {
      if (showToast) showToast(`Error al abrir navegador: ${err.message}`, 'error');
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
        if (showToast) showToast('Sesión cerrada. Puedes iniciar con otra cuenta.', 'info');
      }
    } catch (e) {}
  };

  // Perform web harvesting scan
  const handleStartScan = async (e) => {
    if (e) e.preventDefault();
    if (!url.trim()) {
      if (showToast) showToast('Ingresa una URL válida para escanear.', 'error');
      return;
    }

    setIsScanning(true);
    setScanResult(null);
    setSelectedIds(new Set());
    setDownloadProgress({ current: 0, total: 0, completed: false });

    try {
      const res = await fetch('/api/web-harvest/scan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          url: url.trim(),
          mode: scanMode,
          scrollCount: scrollDepth,
          scrollDelay: 750,
          minWidth: minDimensionFilter,
          minHeight: minDimensionFilter,
          deepCrawlPosts,
          maxPostsToCrawl: Number(maxPostsToCrawl)
        })
      });

      const data = await res.json();
      if (res.ok && data.success) {
        setScanResult(data);
        // By default select all high-res photos / illustrations
        const preselected = new Set();
        data.images.forEach(img => {
          if (['Photos', 'Illustrations', 'Banners'].includes(img.category)) {
            preselected.add(img.id);
          }
        });
        setSelectedIds(preselected.size > 0 ? preselected : new Set(data.images.map(i => i.id)));
        
        if (showToast) {
          showToast(`¡Se extrajeron ${data.images.length} imágenes en alta resolución con éxito!`, 'info');
        }
      } else {
        if (showToast) showToast(data.error || 'Error al escanear la página web.', 'error');
      }
    } catch (err) {
      if (showToast) showToast(`Error de conexión: ${err.message}`, 'error');
    } finally {
      setIsScanning(false);
    }
  };

  // Selection handlers
  const handleToggleSelect = (id) => {
    const next = new Set(selectedIds);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelectedIds(next);
  };

  const handleSelectAllFiltered = (filteredList) => {
    const next = new Set(selectedIds);
    filteredList.forEach(img => next.add(img.id));
    setSelectedIds(next);
  };

  const handleDeselectAllFiltered = (filteredList) => {
    const next = new Set(selectedIds);
    filteredList.forEach(img => next.delete(img.id));
    setSelectedIds(next);
  };

  const handleSelectOnlyHighRes = (allImages) => {
    const next = new Set();
    allImages.forEach(img => {
      if (['4K UHD', '2K QHD', '1080p FHD', '720p HD', 'Standard HD'].includes(img.resolutionTag) || img.width >= 800) {
        next.add(img.id);
      }
    });
    setSelectedIds(next);
    if (showToast) showToast(`Seleccionadas ${next.size} imágenes en Alta Calidad (HD+)`, 'info');
  };

  const handleSelectOnlyPhotos = (allImages) => {
    const next = new Set();
    allImages.forEach(img => {
      if (img.category === 'Photos') next.add(img.id);
    });
    setSelectedIds(next);
    if (showToast) showToast(`Seleccionadas ${next.size} Fotografías`, 'info');
  };

  const handleInvertSelection = (filteredList) => {
    const next = new Set(selectedIds);
    filteredList.forEach(img => {
      if (next.has(img.id)) next.delete(img.id);
      else next.add(img.id);
    });
    setSelectedIds(next);
  };

  // Batch download selected images
  const handleDownloadSelected = async () => {
    if (!scanResult || selectedIds.size === 0) {
      if (showToast) showToast('Selecciona al menos una imagen para descargar.', 'error');
      return;
    }
    if (!downloadFolder) {
      if (showToast) showToast('Especifica la carpeta de destino.', 'error');
      return;
    }

    const imagesToDownload = scanResult.images.filter(img => selectedIds.has(img.id));
    setIsDownloading(true);
    setDownloadProgress({ current: 0, total: imagesToDownload.length, completed: false });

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
        if (showToast) {
          showToast(`¡Descarga completada! Se guardaron ${data.downloadedCount} imágenes en ${data.targetDirectory}`, 'info');
        }
      } else {
        if (showToast) showToast(data.error || 'Error durante la descarga masiva.', 'error');
      }
    } catch (err) {
      if (showToast) showToast(`Error al procesar descarga: ${err.message}`, 'error');
    } finally {
      setIsDownloading(false);
    }
  };

  // Filter images list
  const allImages = scanResult?.images || [];
  const filteredImages = allImages.filter(img => {
    if (!img) return false;
    const cat = img.category || 'Photos';
    const fmt = img.format || 'JPG';
    const resTag = img.resolutionTag || 'Standard HD';

    const matchesCategory = activeCategory === 'All' || cat === activeCategory;
    const matchesFormat = formatFilter === 'All' || fmt.toUpperCase() === formatFilter.toUpperCase();
    
    let matchesResolution = true;
    if (resolutionFilter === '4K') matchesResolution = resTag.includes('4K');
    else if (resolutionFilter === 'FHD+') matchesResolution = ['4K UHD', '2K QHD', '1080p FHD'].some(t => resTag.includes(t));
    else if (resolutionFilter === 'HD+') matchesResolution = ['4K UHD', '2K QHD', '1080p FHD', '720p HD', 'Standard HD'].some(t => resTag.includes(t));
    else if (resolutionFilter === 'Low') matchesResolution = resTag.includes('Low-Res');

    const matchesSearch = !searchQuery.trim() || 
      (img.alt && img.alt.toLowerCase().includes(searchQuery.toLowerCase())) ||
      (img.filename && img.filename.toLowerCase().includes(searchQuery.toLowerCase())) ||
      (img.url && img.url.toLowerCase().includes(searchQuery.toLowerCase()));

    return matchesCategory && matchesFormat && matchesResolution && matchesSearch;
  });

  const categories = [
    { id: 'All', label: 'Todas', count: allImages.length },
    { id: 'Photos', label: 'Fotos / HD', count: allImages.filter(i => (i.category || 'Photos') === 'Photos').length },
    { id: 'Illustrations', label: 'Arte Digital', count: allImages.filter(i => i.category === 'Illustrations').length },
    { id: 'Banners', label: 'Banners', count: allImages.filter(i => i.category === 'Banners').length },
    { id: 'Avatars', label: 'Avatares', count: allImages.filter(i => i.category === 'Avatars').length },
    { id: 'Icons', label: 'Iconos & SVG', count: allImages.filter(i => i.category === 'Icons').length }
  ];

  const getCategoryColor = (cat = 'Photos') => {
    switch (cat) {
      case 'Photos': return 'bg-[#1A2F30] border-[#4B7D7E] text-[#7EC2C4]';
      case 'Illustrations': return 'bg-[#382A13] border-[#D99B26] text-[#F0D062]';
      case 'Banners': return 'bg-[#2E3A14] border-[#7FA028] text-[#C2E26E]';
      case 'Avatars': return 'bg-[#382313] border-[#C66B27] text-[#F0A162]';
      case 'Icons': return 'bg-[#2A1B30] border-[#8E4B9E] text-[#D896E8]';
      default: return 'bg-[#22261C] border-[#2E3326] text-[#787D6B]';
    }
  };

  const getResolutionColor = (resTag = '') => {
    if (!resTag) return 'bg-[#1A2016] text-[#787D6B] border border-[#2E3326]';
    if (resTag.includes('4K') || resTag.includes('2K')) return 'bg-[#382A13] text-[#F0D062] border border-[#D99B26]';
    if (resTag.includes('1080p') || resTag.includes('720p') || resTag.includes('Standard HD')) return 'bg-[#2E3A14] text-[#C2E26E] border border-[#7FA028]';
    return 'bg-[#1A2016] text-[#787D6B] border border-[#2E3326]';
  };

  const currentLightboxImg = lightboxIndex !== null && filteredImages[lightboxIndex] ? filteredImages[lightboxIndex] : null;

  return (
    <div className="space-y-6">
      {/* Top Header & URL Input Panel */}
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
                Extrae el historial completo de ilustraciones y carruseles en resolución original (1440p/2K) de cualquier cuenta o web.
              </p>
            </div>
          </div>

          {/* Direct Clean Instagram Login Button & Session Status */}
          <div className="flex items-center gap-2">
            {hasActiveSession ? (
              <div className="flex items-center gap-2">
                <span className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#2E3A14] border border-[#7FA028] text-[var(--node-accent)] text-xs font-semibold shadow-sm">
                  <CheckCircle2 className="w-3.5 h-3.5 text-[var(--node-accent)]" />
                  <span>Sesión Activa de Instagram</span>
                </span>
                <button
                  type="button"
                  onClick={handleClearSession}
                  className="px-3 py-2 rounded-xl bg-[#141C10] border border-[#2E3A24] text-[#787D6B] hover:text-[#FAF6ED] hover:border-[#4B5E32] text-xs font-semibold transition"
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
                title="Abre directamente la página de inicio de sesión de Instagram para ingresar con tu cuenta"
                className="px-4 py-2 rounded-xl bg-[var(--node-accent)] text-[var(--node-accent-contrast)] font-bold text-xs flex items-center gap-2 transition hover:opacity-90 active:scale-95 shadow-md disabled:opacity-50"
              >
                <Key className="w-3.5 h-3.5" />
                <span>{isOpeningBrowser ? 'Abriendo login...' : '🔐 Iniciar Sesión en Instagram'}</span>
              </button>
            )}
          </div>
        </div>

        {/* URL Input & Controls Bar */}
        <form onSubmit={handleStartScan} className="space-y-4">
          <div className="flex flex-col md:flex-row items-center gap-3">
            <div className="relative flex-1 w-full">
              <Globe className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#787D6B]" />
              <input
                type="text"
                placeholder="https://instagram.com/samdrawson, https://instagram.com/p/CODE/?img_index=1, etc..."
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                className="w-full pl-10 pr-24 py-3 rounded-xl bg-[#141C10] border border-[#2E3A24] text-[#FAF6ED] text-xs font-mono placeholder:text-[#555A4B] focus:outline-none focus:border-[var(--node-accent)] transition shadow-inner"
              />
              {url && (
                <button
                  type="button"
                  onClick={() => setUrl('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded-md text-[#787D6B] hover:text-[#FAF6ED] hover:bg-[#22261C] transition"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <button
              type="submit"
              disabled={isScanning || !url.trim()}
              className="w-full md:w-auto px-6 py-3 rounded-xl bg-[var(--node-accent)] text-[var(--node-accent-contrast)] font-bold text-xs flex items-center justify-center gap-2 transition hover:opacity-90 active:scale-95 disabled:opacity-50 shrink-0 shadow-md"
            >
              <RefreshCw className={`w-4 h-4 ${isScanning ? 'animate-spin' : ''}`} />
              <span>{isScanning ? 'Extrayendo Ilustraciones 2K...' : 'Escanear Web'}</span>
            </button>
          </div>

          {/* Smart URL Helper / Instagram Profile Banner */}
          {isInstagramProfileUrl && (
            <div className="p-3.5 rounded-2xl bg-[#1B2217] border border-[#3E4A28] flex flex-col gap-2 text-xs">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-[#FAF6ED]">
                  <Layers className="w-4 h-4 text-[var(--node-accent)] shrink-0" />
                  <span>
                    <strong>Perfil de Instagram Detectado:</strong> Rastreo de publicaciones completas en 1440p / 2K
                  </span>
                </div>

                {/* Scope selector */}
                <div className="flex items-center gap-3">
                  <label className="flex items-center gap-2 cursor-pointer select-none text-[#FAF6ED]">
                    <input
                      type="checkbox"
                      checked={deepCrawlPosts}
                      onChange={(e) => setDeepCrawlPosts(e.target.checked)}
                      className="rounded border-[#2E3A24] text-[var(--node-accent)] focus:ring-0 bg-[#141C10]"
                    />
                    <span className="font-semibold text-xs">Cosecha Profunda (Posts &amp; Carruseles)</span>
                  </label>

                  {deepCrawlPosts && (
                    <select
                      value={maxPostsToCrawl}
                      onChange={(e) => setMaxPostsToCrawl(Number(e.target.value))}
                      className="px-3 py-1 rounded-xl bg-[#141C10] border border-[#2E3A24] text-[#FAF6ED] text-[11px] font-mono focus:outline-none focus:border-[var(--node-accent)]"
                    >
                      <option value={25}>25 Publicaciones</option>
                      <option value={50}>50 Publicaciones</option>
                      <option value={100}>100 Publicaciones</option>
                      <option value={200}>200 Publicaciones</option>
                      <option value={0}>Todo el perfil completo (350+ publicaciones)</option>
                    </select>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2 text-[11px] text-[#A6AD98] bg-[#141C10] p-2 rounded-xl border border-[#22261C]">
                {hasActiveSession ? (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5 text-[var(--node-accent)] shrink-0" />
                    <span>
                      <strong>Sesión Conectada:</strong> Desbloqueo total activo para extraer publicaciones ilimitadas en 1440p/2K sin bloqueos de Instagram.
                    </span>
                  </>
                ) : (
                  <>
                    <Info className="w-3.5 h-3.5 text-[var(--node-accent)] shrink-0" />
                    <span>
                      <strong>Tip:</strong> Para extraer más de 12 publicaciones sin restricciones de Instagram, pulsa <strong>"🔐 Iniciar Sesión en Instagram"</strong> arriba.
                    </span>
                  </>
                )}
              </div>
            </div>
          )}

          {isInstagramPostUrl && (
            <div className="p-2.5 rounded-xl bg-[#1A2F30] border border-[#4B7D7E] text-[#7EC2C4] text-xs flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[var(--node-accent)] shrink-0" />
              <span>
                <strong>Post / Carrusel Detectado:</strong> Extracción aislada de todas las fotos en su resolución original de 1440p / 1080p sin recomendaciones.
              </span>
            </div>
          )}

          {/* Extraction Settings Row */}
          <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-[#22261C] text-xs">
            <div className="flex flex-wrap items-center gap-6">
              {/* Scan Mode Toggle */}
              <div className="flex items-center gap-2">
                <span className="text-[#787D6B] font-mono text-[11px]">Modo:</span>
                <div className="flex items-center bg-[#141C10] p-1 rounded-lg border border-[#2E3A24]">
                  <button
                    type="button"
                    onClick={() => setScanMode('fast')}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition ${
                      scanMode === 'fast'
                        ? 'bg-[var(--node-accent)] text-[var(--node-accent-contrast)] shadow-sm'
                        : 'text-[#787D6B] hover:text-[#FAF6ED]'
                    }`}
                  >
                    ⚡ Automático
                  </button>
                  <button
                    type="button"
                    onClick={() => setScanMode('headed')}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition ${
                      scanMode === 'headed'
                        ? 'bg-[var(--node-accent)] text-[var(--node-accent-contrast)] shadow-sm'
                        : 'text-[#787D6B] hover:text-[#FAF6ED]'
                    }`}
                    title="Muestra la ventana del navegador en tiempo real mientras extrae las imágenes"
                  >
                    👁️ Visible
                  </button>
                </div>
              </div>

              {/* Scroll Depth Selector */}
              <div className="flex items-center gap-2">
                <span className="text-[#787D6B] font-mono text-[11px]">Auto-Scroll:</span>
                <select
                  value={scrollDepth}
                  onChange={(e) => setScrollDepth(Number(e.target.value))}
                  className="px-3 py-1 rounded-lg bg-[#141C10] border border-[#2E3A24] text-[#FAF6ED] text-[11px] font-mono focus:outline-none focus:border-[var(--node-accent)]"
                >
                  <option value={1}>Rápido (1 página)</option>
                  <option value={3}>Estándar (3 páginas)</option>
                  <option value={8}>Profundo (8 páginas)</option>
                  <option value={15}>Máximo (15 páginas / Feed)</option>
                </select>
              </div>

              {/* Min Dimension Filter */}
              <div className="flex items-center gap-2">
                <span className="text-[#787D6B] font-mono text-[11px]">Filtrar por tamaño:</span>
                <select
                  value={minDimensionFilter}
                  onChange={(e) => setMinDimensionFilter(Number(e.target.value))}
                  className="px-3 py-1 rounded-lg bg-[#141C10] border border-[#2E3A24] text-[#FAF6ED] text-[11px] font-mono focus:outline-none focus:border-[var(--node-accent)]"
                >
                  <option value={0}>Todas las dimensiones</option>
                  <option value={100}>Ignorar miniaturas &lt; 100px</option>
                  <option value={400}>Solo medianas y grandes (&gt; 400px)</option>
                  <option value={800}>Solo Alta Calidad (&gt; 800px)</option>
                </select>
              </div>
            </div>

            {scanResult && (
              <div className="text-[11px] font-mono text-[var(--node-accent)] flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" />
                <span>{scanResult.totalCount} imágenes en alta calidad descubiertas</span>
              </div>
            )}
          </div>
        </form>
      </div>

      {/* Main Content Area when Scan Results are Available */}
      {scanResult && (
        <div className="space-y-6">
          {/* Quick Selection & Categorization Bar */}
          <div className="bg-[#181B14] p-4 rounded-2xl border border-[#2E3326] flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4">
            {/* Category Filter Pills */}
            <div className="flex items-center gap-1.5 overflow-x-auto w-full lg:w-auto pb-2 lg:pb-0">
              {categories.map(cat => {
                const isActive = activeCategory === cat.id;
                return (
                  <button
                    key={cat.id}
                    onClick={() => setActiveCategory(cat.id)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition flex items-center gap-2 shrink-0 ${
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

            {/* Quick Bulk Action Buttons */}
            <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto justify-end">
              <button
                type="button"
                onClick={() => handleSelectAllFiltered(filteredImages)}
                className="px-2.5 py-1.5 rounded-lg bg-[#22261C] border border-[#2E3326] text-[#FAF6ED] hover:border-[var(--node-accent)] text-xs font-semibold flex items-center gap-1.5 transition"
              >
                <CheckSquare className="w-3.5 h-3.5 text-[var(--node-accent)]" />
                <span>Seleccionar Todo ({filteredImages.length})</span>
              </button>
              <button
                type="button"
                onClick={() => handleSelectOnlyHighRes(allImages)}
                className="px-2.5 py-1.5 rounded-lg bg-[#22261C] border border-[#2E3326] text-[#FAF6ED] hover:border-[var(--node-accent)] text-xs font-semibold flex items-center gap-1.5 transition"
                title="Selecciona solo fotos y gráficos con resolución HD o superior"
              >
                <Sparkles className="w-3.5 h-3.5 text-[#F0D062]" />
                <span>Solo HD / 2K</span>
              </button>
              <button
                type="button"
                onClick={() => handleSelectOnlyPhotos(allImages)}
                className="px-2.5 py-1.5 rounded-lg bg-[#22261C] border border-[#2E3326] text-[#FAF6ED] hover:border-[var(--node-accent)] text-xs font-semibold flex items-center gap-1.5 transition"
              >
                <ImageIcon className="w-3.5 h-3.5 text-[#7EC2C4]" />
                <span>Solo Ilustraciones</span>
              </button>
              <button
                type="button"
                onClick={() => handleDeselectAllFiltered(filteredImages)}
                className="px-2.5 py-1.5 rounded-lg bg-[#22261C] border border-[#2E3326] text-[#787D6B] hover:text-[#FAF6ED] text-xs font-semibold transition"
              >
                <span>Limpiar</span>
              </button>
            </div>
          </div>

          {/* Secondary Filter & Search Strip */}
          <div className="flex flex-wrap items-center justify-between gap-4 text-xs font-mono">
            {/* Search Input */}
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

            {/* Quality and Format dropdowns */}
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
                Mostrando <strong className="text-[#FAF6ED]">{filteredImages.length}</strong> de {allImages.length}
              </span>
            </div>
          </div>

          {/* Responsive Image Gallery Grid */}
          {filteredImages.length === 0 ? (
            <div className="bg-[#181B14] p-12 rounded-2xl border border-[#2E3326] text-center space-y-3">
              <Filter className="w-8 h-8 text-[#787D6B] mx-auto" />
              <h3 className="text-sm font-bold text-[#FAF6ED]">No hay imágenes que coincidan con los filtros</h3>
              <p className="text-xs text-[#787D6B]">Prueba cambiando la categoría, formato o término de búsqueda.</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
              {filteredImages.map((img, idx) => {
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
                        onError={(e) => {
                          e.target.src = img.url;
                        }}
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
                          className={`w-6 h-6 rounded-lg flex items-center justify-center transition shadow-md ${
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

                      {/* Hover Action Strip (Zoom Lightbox) */}
                      <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2 pointer-events-none">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setLightboxIndex(idx);
                          }}
                          title="Ver en pantalla completa"
                          className="pointer-events-auto p-2 rounded-xl bg-black/80 text-white hover:text-[var(--node-accent)] hover:scale-110 transition shadow-lg"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    {/* Metadata Footer */}
                    <div className="p-3 bg-[#181B14] border-t border-[#22261C] flex flex-col gap-1.5 flex-1 justify-between">
                      <div>
                        <div className="flex items-center justify-between gap-1 mb-1">
                          <span className={`px-1.5 py-0.5 rounded text-[9px] font-mono font-bold uppercase border ${getCategoryColor(img.category)}`}>
                            {img.category}
                          </span>
                          <span className={`px-1.5 py-0.5 rounded text-[9px] font-mono ${getResolutionColor(img.resolutionTag)}`}>
                            {img.dimensions}
                          </span>
                        </div>
                        <p className="text-[11px] text-[#FAF6ED] font-mono truncate" title={img.filename}>
                          {img.filename}
                        </p>
                        {img.alt && (
                          <p className="text-[10px] text-[#787D6B] truncate italic" title={img.alt}>
                            "{img.alt}"
                          </p>
                        )}
                      </div>

                      <div className="pt-2 border-t border-[#22261C] flex items-center justify-between text-[10px] font-mono text-[#787D6B]">
                        <span>{img.aspectRatio}</span>
                        <a
                          href={img.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          title="Abrir URL original de la imagen"
                          className="hover:text-[var(--node-accent)] flex items-center gap-0.5"
                        >
                          <span>Link</span>
                          <ExternalLink className="w-2.5 h-2.5" />
                        </a>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Sticky Bottom Bulk Download Drawer */}
          <div className="sticky bottom-4 z-30 bg-[#181B14] p-5 rounded-2xl border-2 border-[var(--node-accent)] shadow-2xl space-y-4 animate-in fade-in slide-in-from-bottom-3 duration-200">
            <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#22261C] border border-[#2E3326] flex items-center justify-center shrink-0">
                  <Download className="w-5 h-5 text-[var(--node-accent)]" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-bold text-[#FAF6ED]">
                      Descargar <span className="text-[var(--node-accent)]">{selectedIds.size}</span> de {allImages.length} imágenes seleccionadas
                    </h3>
                  </div>
                  <span className="text-xs text-[#787D6B] font-mono">
                    Destino: {downloadFolder || 'Selecciona una carpeta'}
                  </span>
                </div>
              </div>

              {/* Destination Folder Selector */}
              <div className="flex items-center gap-2 w-full lg:w-96">
                <input
                  type="text"
                  value={downloadFolder}
                  onChange={(e) => setDownloadFolder(e.target.value)}
                  placeholder="Ruta de la carpeta de guardado..."
                  className="flex-1 px-3 py-2 rounded-xl bg-[#141C10] border border-[#2E3A24] text-[#FAF6ED] text-xs font-mono focus:outline-none focus:border-[var(--node-accent)]"
                />
                <button
                  type="button"
                  onClick={handlePickFolder}
                  className="px-3 py-2 rounded-xl bg-[#22261C] border border-[#2E3326] text-[#FAF6ED] hover:text-[var(--node-accent)] hover:border-[var(--node-accent)] text-xs font-semibold flex items-center gap-1.5 transition shrink-0"
                >
                  <Folder className="w-3.5 h-3.5 text-[var(--node-accent)]" />
                  <span>Examinar...</span>
                </button>
              </div>
            </div>

            {/* Advanced Download Options Strip */}
            <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-[#2E3326] text-xs">
              <div className="flex flex-wrap items-center gap-6">
                {/* Organize by Category Subfolders Checkbox */}
                <label className="flex items-center gap-2 cursor-pointer select-none text-[#FAF6ED]">
                  <input
                    type="checkbox"
                    checked={organizeByCategory}
                    onChange={(e) => setOrganizeByCategory(e.target.checked)}
                    className="rounded border-[#2E3A24] text-[var(--node-accent)] focus:ring-0 bg-[#141C10]"
                  />
                  <span className="font-semibold text-xs">Organizar en subcarpetas por tipo</span>
                  <span className="text-[10px] text-[#787D6B] font-mono">(Fotos/, Arte/, Banners/, etc.)</span>
                </label>

                {/* File Naming Pattern */}
                <div className="flex items-center gap-2">
                  <span className="text-[#787D6B] font-mono text-[11px]">Nombrado:</span>
                  <select
                    value={namingPattern}
                    onChange={(e) => setNamingPattern(e.target.value)}
                    className="px-2.5 py-1 rounded-lg bg-[#141C10] border border-[#2E3A24] text-[#FAF6ED] text-[11px] font-mono focus:outline-none focus:border-[var(--node-accent)]"
                  >
                    <option value="original">Nombre original de la web</option>
                    <option value="numbered">Numeración secuencial (001, 002...)</option>
                    <option value="site_prefix">Prefijo personalizado + Original</option>
                  </select>
                </div>

                {namingPattern !== 'original' && (
                  <input
                    type="text"
                    value={customPrefix}
                    onChange={(e) => setCustomPrefix(e.target.value)}
                    placeholder="Prefijo (ej: Web_)"
                    className="w-28 px-2 py-1 rounded-lg bg-[#141C10] border border-[#2E3A24] text-[#FAF6ED] text-[11px] font-mono focus:outline-none focus:border-[var(--node-accent)]"
                  />
                )}
              </div>

              {/* Main Download Button */}
              <button
                type="button"
                onClick={handleDownloadSelected}
                disabled={isDownloading || selectedIds.size === 0}
                className="w-full sm:w-auto px-6 py-2.5 rounded-xl bg-[var(--node-accent)] text-[var(--node-accent-contrast)] font-bold text-xs flex items-center justify-center gap-2 transition hover:opacity-90 active:scale-95 disabled:opacity-50 shadow-md"
              >
                <Download className={`w-4 h-4 ${isDownloading ? 'animate-bounce' : ''}`} />
                <span>{isDownloading ? 'Descargando en lote...' : `Descargar ${selectedIds.size} Imágenes`}</span>
              </button>
            </div>

            {/* Real-time Progress Bar */}
            {isDownloading && (
              <div className="space-y-1.5 pt-2 border-t border-[#2E3326]">
                <div className="flex items-center justify-between text-xs font-mono text-[#787D6B]">
                  <span>Descargando archivos concurrentemente...</span>
                  <span className="text-[var(--node-accent)] font-bold">
                    {downloadProgress.current} / {downloadProgress.total}
                  </span>
                </div>
                <div className="w-full h-2 rounded-full bg-[#141C10] overflow-hidden">
                  <div 
                    className="h-full bg-[var(--node-accent)] transition-all duration-300 rounded-full"
                    style={{ width: `${(downloadProgress.current / Math.max(1, downloadProgress.total)) * 100}%` }}
                  />
                </div>
              </div>
            )}

            {/* Completed Success Message with Quick Explorer Link */}
            {/* Completed Success Message & Pipeline Actions Bar */}
            {downloadProgress.completed && (
              <div className="space-y-3 pt-2">
                <div className="p-3 rounded-xl bg-[#2E3A14] border border-[#7FA028] flex items-center justify-between gap-4 text-[#FAF6ED]">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-5 h-5 text-[#7FA028] shrink-0" />
                    <span className="text-xs font-semibold">
                      ¡Descarga exitosa! Se guardaron {downloadProgress.current} archivos en {downloadFolder}
                    </span>
                  </div>
                  {onScanFolderRequested && (
                    <button
                      type="button"
                      onClick={() => onScanFolderRequested(downloadFolder)}
                      className="px-3 py-1.5 rounded-lg bg-[#141C10] border border-[#7FA028] text-[#7FA028] hover:bg-[#7FA028] hover:text-[#0E1206] text-xs font-bold transition shrink-0"
                    >
                      Ver en File Hub
                    </button>
                  )}
                </div>

                <ToxicusPipelineActions
                  currentAppId="harvester"
                  folderPath={downloadFolder}
                  files={scanResult?.images?.filter(img => selectedIds.has(img.id)).map(i => i.filename || i.name || 'Image.jpg') || []}
                  title="Cadena de Procesamiento Posterior"
                  subtitle="¿Qué deseas hacer ahora con los archivos descargados?"
                />
              </div>
            )}
          </div>
        </div>
      )}

      {/* Lightbox Modal (Full-Screen Image Inspector) */}
      {currentLightboxImg && (
        <div className="fixed inset-0 z-50 bg-black/90 backdrop-blur-md flex items-center justify-center p-4 sm:p-8 animate-in fade-in duration-200">
          <div className="relative max-w-5xl w-full max-h-[90vh] bg-[#181B14] rounded-3xl border border-[#2E3326] shadow-2xl flex flex-col overflow-hidden">
            {/* Modal Header */}
            <div className="p-4 bg-[#141C10] border-b border-[#2E3326] flex items-center justify-between gap-4">
              <div className="flex items-center gap-2 overflow-hidden">
                <span className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold uppercase border ${getCategoryColor(currentLightboxImg.category)}`}>
                  {currentLightboxImg.category}
                </span>
                <span className="text-xs font-mono text-[#FAF6ED] truncate">
                  {currentLightboxImg.filename}
                </span>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => handleToggleSelect(currentLightboxImg.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition ${
                    selectedIds.has(currentLightboxImg.id)
                      ? 'bg-[var(--node-accent)] text-[var(--node-accent-contrast)]'
                      : 'bg-[#22261C] text-[#FAF6ED] border border-[#2E3326]'
                  }`}
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>{selectedIds.has(currentLightboxImg.id) ? 'Seleccionada' : 'Seleccionar'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setLightboxIndex(null)}
                  className="p-1.5 rounded-xl bg-[#22261C] text-[#787D6B] hover:text-[#FAF6ED] transition"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Modal Image Viewport */}
            <div className="relative flex-1 min-h-[300px] max-h-[65vh] bg-[#0D120B] p-4 flex items-center justify-center overflow-hidden">
              <img
                src={`/api/web-harvest/proxy-image?url=${encodeURIComponent(currentLightboxImg.url)}`}
                alt={currentLightboxImg.alt || currentLightboxImg.filename}
                onError={(e) => { e.target.src = currentLightboxImg.url; }}
                className="max-h-full max-w-full object-contain rounded-lg shadow-xl"
              />

              {/* Prev / Next Navigation Arrows */}
              {lightboxIndex > 0 && (
                <button
                  type="button"
                  onClick={() => setLightboxIndex(lightboxIndex - 1)}
                  className="absolute left-4 top-1/2 -translate-y-1/2 p-2.5 rounded-2xl bg-black/60 text-white hover:text-[var(--node-accent)] hover:bg-black/90 transition shadow-lg"
                >
                  <ChevronLeft className="w-6 h-6" />
                </button>
              )}
              {lightboxIndex < filteredImages.length - 1 && (
                <button
                  type="button"
                  onClick={() => setLightboxIndex(lightboxIndex + 1)}
                  className="absolute right-4 top-1/2 -translate-y-1/2 p-2.5 rounded-2xl bg-black/60 text-white hover:text-[var(--node-accent)] hover:bg-black/90 transition shadow-lg"
                >
                  <ChevronRight className="w-6 h-6" />
                </button>
              )}
            </div>

            {/* Modal Details Footer */}
            <div className="p-4 bg-[#141C10] border-t border-[#2E3326] flex flex-wrap items-center justify-between gap-4 text-xs font-mono text-[#787D6B]">
              <div className="flex flex-wrap items-center gap-4">
                <span>Dimensiones: <strong className="text-[#FAF6ED]">{currentLightboxImg.dimensions}</strong></span>
                <span>Formato: <strong className="text-[#FAF6ED]">{currentLightboxImg.format}</strong></span>
                <span>Proporción: <strong className="text-[#FAF6ED]">{currentLightboxImg.aspectRatio}</strong></span>
                <span>Calidad: <strong className="text-[var(--node-accent)]">{currentLightboxImg.resolutionTag}</strong></span>
              </div>

              <a
                href={currentLightboxImg.url}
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
    </div>
  );
}
