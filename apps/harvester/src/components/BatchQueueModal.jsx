import React, { useState, useEffect, useRef } from 'react';
import { X, ListOrdered, Play, Pause, Plus, Trash2, Folder, CheckCircle2, Loader2, Download, RefreshCw, AlertCircle, ArrowRight, Minimize2 } from 'lucide-react';
import ToxicusBadge from '../../../../packages/toxicus-core/components/ToxicusBadge';

export default function BatchQueueModal({
  isOpen,
  onClose,
  defaultTargetDirectory = '',
  onSelectDirectory,
  onBatchStateChange,
  onAccountHarvested
}) {
  const [urlsInput, setUrlsInput] = useState('');
  const [queue, setQueue] = useState([]);
  const [isRunning, setIsRunning] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [currentIndex, setCurrentIndex] = useState(-1);
  const [currentStep, setCurrentStep] = useState(''); // 'scanning', 'downloading', 'done'
  const [currentProgress, setCurrentProgress] = useState(0);
  const [currentCount, setCurrentCount] = useState(0);
  const [currentTotal, setCurrentTotal] = useState(0);
  const [targetDir, setTargetDir] = useState(defaultTargetDirectory || 'D:\\Google Drive\\Data Sets');
  const [maxPosts, setMaxPosts] = useState(350);
  const [useAccountSubfolders, setUseAccountSubfolders] = useState(true);
  const [autoDownload, setAutoDownload] = useState(false);
  const [logs, setLogs] = useState([]);

  const isRunningRef = useRef(false);
  const isPausedRef = useRef(false);

  // Sync state to parent dashboard for top banner monitor
  useEffect(() => {
    if (onBatchStateChange) {
      const completedCount = queue.filter(q => q.status === 'completed').length;
      const totalImagesDownloaded = queue.reduce((acc, q) => acc + (q.downloadedCount || 0), 0);
      const globalProgress = queue.length > 0 ? Math.round((completedCount / queue.length) * 100) : 0;

      onBatchStateChange({
        isRunning,
        isPaused,
        currentIndex,
        currentHandle: (currentIndex >= 0 && queue[currentIndex]) ? queue[currentIndex].handle : '',
        currentStep,
        currentProgress,
        currentCount,
        currentTotal,
        queueLength: queue.length,
        completedCount,
        totalImagesDownloaded,
        globalProgress,
        onPauseToggle: handlePauseToggle,
        onStop: handleStop
      });
    }
  }, [isRunning, isPaused, currentIndex, currentStep, currentProgress, currentCount, currentTotal, queue]);

  const addLog = (msg) => {
    const time = new Date().toLocaleTimeString();
    setLogs(prev => [`[${time}] ${msg}`, ...prev.slice(0, 50)]);
  };

  const handleAddUrls = () => {
    const lines = urlsInput.split('\n').map(l => l.trim()).filter(l => l.length > 3 && l.startsWith('http'));
    if (lines.length === 0) return;

    const newItems = lines.map((u, i) => {
      let handle = '';
      const igMatch = u.match(/instagram\.com\/([a-zA-Z0-9_.-]+)/i);
      if (igMatch && !['p', 'reel', 'tv'].includes(igMatch[1])) {
        handle = `@${igMatch[1]}`;
      } else {
        try { handle = new URL(u).hostname.replace('www.', ''); } catch (e) { handle = 'web_site'; }
      }

      return {
        id: `queue_${Date.now()}_${i}_${Math.random().toString(36).substr(2, 4)}`,
        url: u,
        handle,
        status: 'pending', // 'pending', 'scanning', 'downloading', 'completed', 'error'
        downloadedCount: 0,
        totalImages: 0,
        error: null
      };
    });

    setQueue(prev => [...prev, ...newItems]);
    setUrlsInput('');
    addLog(`Se agregaron ${newItems.length} perfiles a la cola de trabajo.`);
  };

  const handleRemoveItem = (id) => {
    if (isRunning) return;
    setQueue(prev => prev.filter(q => q.id !== id));
  };

  const handleClearQueue = () => {
    if (isRunning) return;
    setQueue([]);
    setLogs([]);
  };

  const startBatchExecution = async () => {
    if (queue.length === 0) return;

    isRunningRef.current = true;
    isPausedRef.current = false;
    setIsRunning(true);
    setIsPaused(false);
    addLog(`Iniciando procesamiento secuencial de ${queue.length} perfiles...`);

    for (let i = 0; i < queue.length; i++) {
      if (!isRunningRef.current) break;

      while (isPausedRef.current) {
        await new Promise(r => setTimeout(r, 600));
        if (!isRunningRef.current) break;
      }

      const item = queue[i];
      if (item.status === 'completed') continue;

      setCurrentIndex(i);
      setCurrentStep('scanning');
      setCurrentProgress(20);
      setCurrentCount(0);
      setCurrentTotal(0);

      // Update item status in UI
      setQueue(prev => prev.map((q, idx) => idx === i ? { ...q, status: 'scanning', error: null } : q));
      addLog(`[${i + 1}/${queue.length}] Escaneando ${item.handle} (${item.url})...`);

      try {
        // 1. Scan Profile
        const scanRes = await fetch('/api/web-harvest/scan', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            url: item.url,
            mode: 'fast',
            deepCrawlPosts: true,
            maxPostsToCrawl: maxPosts,
            scrollCount: 5
          })
        });

        const imagesDiscovered = scanData.images || [];
        setCurrentTotal(imagesDiscovered.length);
        setCurrentProgress(80);
        addLog(`[${i + 1}/${queue.length}] ¡${imagesDiscovered.length} ilustraciones maestras descubiertas para ${item.handle}! Cargando al Dashboard...`);

        // Emit to Dashboard multi-account gallery
        if (onAccountHarvested) {
          onAccountHarvested({
            handle: scanData.accountHandle || item.handle.replace('@', ''),
            url: item.url,
            images: imagesDiscovered,
            totalCount: imagesDiscovered.length
          });
        }

        // If Auto-Download is enabled, download directly
        if (autoDownload) {
          setCurrentStep('downloading');
          const downloadRes = await fetch('/api/web-harvest/download-batch', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              targetDirectory: targetDir,
              images: imagesDiscovered,
              options: {
                accountFolder: useAccountSubfolders ? (scanData.accountHandle || item.handle.replace('@', '')) : '',
                organizeByCategory: false,
                namingPattern: 'original'
              }
            })
          });

          const downloadData = await downloadRes.json();
          if (downloadData.success) {
            setCurrentCount(downloadData.downloadedCount);
            addLog(`[${i + 1}/${queue.length}] Guardadas ${downloadData.downloadedCount} fotos en ${downloadData.targetDirectory}`);
          }
        }

        setCurrentProgress(100);
        setQueue(prev => prev.map((q, idx) => idx === i ? {
          ...q,
          status: 'completed',
          downloadedCount: imagesDiscovered.length,
          totalImages: imagesDiscovered.length
        } : q));

      } catch (err) {
        addLog(`[${i + 1}/${queue.length}] Error en ${item.handle}: ${err.message}`);
        setQueue(prev => prev.map((q, idx) => idx === i ? {
          ...q,
          status: 'error',
          error: err.message
        } : q));
      }

      await new Promise(r => setTimeout(r, 1200));
    }

    isRunningRef.current = false;
    setIsRunning(false);
    setCurrentStep('done');
    addLog('¡Lote completo finalizado!');
  };

  const handlePauseToggle = () => {
    const nextPaused = !isPausedRef.current;
    isPausedRef.current = nextPaused;
    setIsPaused(nextPaused);
    addLog(nextPaused ? 'Pausando lote...' : 'Reanudando procesamiento...');
  };

  const handleStop = () => {
    isRunningRef.current = false;
    isPausedRef.current = false;
    setIsRunning(false);
    setIsPaused(false);
    addLog('Procesamiento de cola detenido por el usuario.');
  };

  if (!isOpen) return null;

  const completedCount = queue.filter(q => q.status === 'completed').length;
  const totalImagesDownloaded = queue.reduce((acc, q) => acc + (q.downloadedCount || 0), 0);
  const globalProgress = queue.length > 0 ? Math.round((completedCount / queue.length) * 100) : 0;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0A0D08]/85 backdrop-blur-md animate-in fade-in duration-200">
      <div className="w-full max-w-5xl max-h-[92vh] bg-[#181B14] border border-[#2E3326] rounded-3xl shadow-2xl flex flex-col overflow-hidden">
        
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#2E3326] bg-[#141C10]">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-[#22261C] border border-[#364528] flex items-center justify-center text-[#7FA028]">
              <ListOrdered className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-extrabold text-[#FAF6ED] uppercase tracking-wide">
                Cola de Cosecha Multi-URL (Batch Runner)
              </h2>
              <p className="text-[11px] text-[#787D6B] font-mono">
                Rastreo y descarga secuencial ordenada para múltiples perfiles y páginas
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {isRunning && (
              <button
                type="button"
                onClick={onClose}
                className="px-3 py-1.5 rounded-xl bg-[#22261C] border border-[#364528] text-xs font-semibold text-[#FAF6ED] hover:border-[#7FA028] flex items-center gap-1.5 transition cursor-pointer"
                title="Minimizar para ver el progreso directamente en el Dashboard"
              >
                <Minimize2 className="w-3.5 h-3.5 text-[#7FA028]" />
                <span>Ver en Dashboard</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-[#787D6B] hover:text-[#FAF6ED] hover:bg-[#22261C] transition-all cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Modal Body */}
        <div className="p-6 overflow-y-auto flex-1 space-y-6">
          
          {/* Dual Progress Monitor (Visible when running or completed) */}
          {queue.length > 0 && (
            <div className="bg-[#141C10] border border-[#2E3326] rounded-2xl p-4 space-y-4 shadow-inner">
              
              {/* Barra 1: Progreso del Perfil Actual */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs font-mono">
                  <div className="flex items-center gap-2 text-[#FAF6ED]">
                    {isRunning ? (
                      <Loader2 className="w-3.5 h-3.5 text-[#7FA028] animate-spin" />
                    ) : (
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#7FA028]" />
                    )}
                    <span>
                      {currentIndex >= 0 && queue[currentIndex]
                        ? `Perfil en curso [${currentIndex + 1}/${queue.length}]: ${queue[currentIndex].handle}`
                        : 'Listo para iniciar'}
                    </span>
                  </div>
                  <span className="text-[#7FA028] font-bold">
                    {currentStep === 'downloading' ? `Descargando (${currentTotal} imágenes)` : currentStep === 'scanning' ? 'Escaneando posts...' : currentStep === 'done' ? 'Finalizado' : 'En espera'}
                  </span>
                </div>
                <div className="w-full h-2 bg-[#181B14] rounded-full overflow-hidden border border-[#2E3326]">
                  <div
                    className="h-full bg-[#7FA028] transition-all duration-300"
                    style={{ width: `${currentProgress}%` }}
                  />
                </div>
              </div>

              {/* Barra 2: Progreso Global de la Cola */}
              <div className="space-y-1.5 pt-2 border-t border-[#22261C]">
                <div className="flex items-center justify-between text-xs font-mono">
                  <div className="flex items-center gap-2 text-[#787D6B]">
                    <Download className="w-3.5 h-3.5 text-[#FAF6ED]" />
                    <span>Progreso Total: <strong className="text-[#FAF6ED]">{completedCount}</strong> de {queue.length} perfiles finalizados</span>
                  </div>
                  <span className="text-[#FAF6ED] font-bold">{globalProgress}% ({totalImagesDownloaded} imágenes guardadas)</span>
                </div>
                <div className="w-full h-2.5 bg-[#181B14] rounded-full overflow-hidden border border-[#364528]">
                  <div
                    className="h-full bg-gradient-to-r from-[#5B781E] to-[#7FA028] transition-all duration-300"
                    style={{ width: `${globalProgress}%` }}
                  />
                </div>
              </div>
            </div>
          )}

          {/* Input & Config Section */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            
            {/* Input Links */}
            <div className="md:col-span-2 space-y-2">
              <label className="text-[11px] font-mono uppercase tracking-wider text-[#787D6B] block">
                Pegar URLs (Una por línea)
              </label>
              <textarea
                value={urlsInput}
                onChange={(e) => setUrlsInput(e.target.value)}
                placeholder="https://www.instagram.com/kaneartt/&#10;https://www.instagram.com/_mostly_ghostly_/&#10;https://www.instagram.com/leacksam/"
                rows={4}
                disabled={isRunning}
                className="w-full bg-[#141C10] border border-[#2E3326] rounded-xl px-3.5 py-2.5 text-xs font-mono text-[#FAF6ED] placeholder-[#4E5442] focus:outline-none focus:border-[#7FA028] resize-none"
              />
              <button
                type="button"
                onClick={handleAddUrls}
                disabled={isRunning || !urlsInput.trim()}
                className="w-full py-2 bg-[#22261C] hover:bg-[#2A3023] border border-[#364528] rounded-xl text-xs font-bold text-[#FAF6ED] flex items-center justify-center gap-2 cursor-pointer transition-all disabled:opacity-40"
              >
                <Plus className="w-3.5 h-3.5 text-[#7FA028]" />
                <span>Agregar URLs a la Cola</span>
              </button>
            </div>

            {/* Config & Directory */}
            <div className="space-y-3 bg-[#141C10] border border-[#2E3326] rounded-2xl p-4 flex flex-col justify-between">
              <div className="space-y-3">
                <div>
                  <label className="text-[10px] font-mono uppercase tracking-wider text-[#787D6B] block mb-1">
                    Carpeta Base
                  </label>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      value={targetDir}
                      onChange={(e) => setTargetDir(e.target.value)}
                      disabled={isRunning}
                      className="flex-1 bg-[#181B14] border border-[#2E3326] rounded-lg px-2.5 py-1.5 text-[11px] font-mono text-[#FAF6ED]"
                    />
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    id="subfolderCheck"
                    checked={useAccountSubfolders}
                    onChange={(e) => setUseAccountSubfolders(e.target.checked)}
                    disabled={isRunning}
                    className="w-4 h-4 rounded border-[#364528] bg-[#181B14] text-[#7FA028] focus:ring-0 cursor-pointer accent-[#7FA028]"
                  />
                  <label htmlFor="subfolderCheck" className="text-xs font-mono text-[#FAF6ED] cursor-pointer">
                    Crear subcarpeta de cuenta (<strong className="text-[#7FA028]">@cuenta/</strong>)
                  </label>
                </div>
              </div>

              <div className="pt-2 border-t border-[#22261C] flex items-center justify-between text-[11px] font-mono text-[#787D6B]">
                <span>Límite por perfil:</span>
                <span className="text-[#FAF6ED] font-bold">{maxPosts >= 350 ? 'Todo el perfil (350+)' : `${maxPosts} posts`}</span>
              </div>
            </div>
          </div>

          {/* Queue List Table */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs font-mono text-[#787D6B]">
              <span>Perfiles en Cola ({queue.length})</span>
              {queue.length > 0 && !isRunning && (
                <button
                  type="button"
                  onClick={handleClearQueue}
                  className="text-[#E56B5D] hover:underline cursor-pointer flex items-center gap-1"
                >
                  <Trash2 className="w-3 h-3" />
                  <span>Vaciar Cola</span>
                </button>
              )}
            </div>

            {queue.length === 0 ? (
              <div className="py-10 text-center border border-dashed border-[#2E3326] rounded-2xl">
                <p className="text-xs font-mono text-[#787D6B]">No hay URLs en la cola. Pega algunos enlaces arriba para comenzar.</p>
              </div>
            ) : (
              <div className="bg-[#141C10] border border-[#2E3326] rounded-2xl overflow-hidden divide-y divide-[#22261C] max-h-56 overflow-y-auto">
                {queue.map((item, idx) => (
                  <div key={item.id} className="px-4 py-3 flex items-center justify-between gap-3 text-xs font-mono">
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <span className="text-[#787D6B] w-5">#{idx + 1}</span>
                      <div className="min-w-0">
                        <div className="text-[#FAF6ED] font-bold truncate flex items-center gap-2">
                          <span>{item.handle}</span>
                          {item.status === 'completed' && <ToxicusBadge variant="toxic">Completado ({item.downloadedCount})</ToxicusBadge>}
                          {item.status === 'downloading' && <ToxicusBadge variant="cyan">Descargando...</ToxicusBadge>}
                          {item.status === 'scanning' && <ToxicusBadge variant="yellow">Escaneando...</ToxicusBadge>}
                          {item.status === 'error' && <ToxicusBadge variant="danger">Error</ToxicusBadge>}
                        </div>
                        <div className="text-[11px] text-[#787D6B] truncate">{item.url}</div>
                      </div>
                    </div>

                    {!isRunning && (
                      <button
                        type="button"
                        onClick={() => handleRemoveItem(item.id)}
                        className="p-1 text-[#787D6B] hover:text-[#E56B5D] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Console Audit Log */}
          {logs.length > 0 && (
            <div className="bg-[#0E1206] border border-[#2E3326] rounded-2xl p-3 space-y-1.5">
              <div className="text-[10px] font-mono text-[#787D6B] uppercase tracking-wider">
                Registro de Eventos en Tiempo Real
              </div>
              <div className="font-mono text-[11px] text-[#A6AD98] space-y-1 max-h-28 overflow-y-auto">
                {logs.map((log, lIdx) => (
                  <div key={lIdx} className={log.includes('¡Finalizado') || log.includes('¡Lote') ? 'text-[#7FA028] font-bold' : log.includes('Error') ? 'text-[#E56B5D]' : ''}>
                    {log}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer Controls */}
        <div className="p-4 border-t border-[#2E3326] bg-[#141C10] flex items-center justify-between">
          <div className="text-xs font-mono text-[#787D6B]">
            {queue.length > 0 && <span>Total: {queue.length} perfiles en cola</span>}
          </div>

          <div className="flex items-center gap-3">
            {isRunning ? (
              <>
                <button
                  type="button"
                  onClick={handlePauseToggle}
                  className="px-4 py-2 rounded-xl bg-[#22261C] border border-[#364528] text-xs font-bold text-[#FAF6ED] hover:bg-[#2E3326] transition-all cursor-pointer flex items-center gap-2"
                >
                  {isPaused ? <Play className="w-3.5 h-3.5 text-[#7FA028]" /> : <Pause className="w-3.5 h-3.5 text-[#FFB020]" />}
                  <span>{isPaused ? 'Reanudar Lote' : 'Pausar'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleStop}
                  className="px-4 py-2 rounded-xl bg-[#E56B5D]/20 border border-[#E56B5D]/40 text-[#E56B5D] text-xs font-bold hover:bg-[#E56B5D]/30 transition-all cursor-pointer flex items-center gap-2"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>Detener Lote</span>
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 rounded-xl bg-[#181B14] border border-[#2E3326] text-xs font-bold text-[#787D6B] hover:text-[#FAF6ED] transition-all cursor-pointer"
                >
                  Cerrar
                </button>
                <button
                  type="button"
                  onClick={startBatchExecution}
                  disabled={queue.length === 0}
                  className="px-5 py-2.5 rounded-xl bg-[#7FA028] hover:bg-[#8EB32D] text-[#0E1206] text-xs font-extrabold transition-all cursor-pointer flex items-center gap-2 shadow-lg disabled:opacity-40"
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>Cosechar y Cargar al Dashboard</span>
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
