import React, { useState, useRef, useEffect } from 'react';
import { 
  Eraser, Sparkles, CheckCircle2, AlertCircle, Eye, Sliders, 
  Layers, FolderCheck, ArrowRight, RefreshCw, Image as ImageIcon, ShieldCheck, Loader2
} from 'lucide-react';

export default function WatermarkEraser({ files, currentDir, selectedFiles, settings, onUpdateSettings, onRefresh }) {
  const imageFiles = files.filter(f => f.isImage);
  const targetFiles = selectedFiles.size > 0 
    ? imageFiles.filter(f => selectedFiles.has(f.name))
    : imageFiles;

  // Settings
  const {
    removeText = true,
    removeSignatures = true,
    keywords = 'gumzzz',
    padding = 0,
    format = 'original',
    subfolderName = 'Limpias_Sin_Marcas'
  } = settings || {};

  const updateSetting = (key, value) => {
    onUpdateSettings({ ...(settings || {}), [key]: value });
  };

  // State
  const [isProcessing, setIsProcessing] = useState(false);
  const [currentProgress, setCurrentProgress] = useState(null); // { index, total, filename, durationMs }
  const [processedMap, setProcessedMap] = useState({}); // { [filename]: { ok, detected, durationMs } }
  const [batchSummary, setBatchSummary] = useState(null);
  
  // Preview state
  const [previewData, setPreviewData] = useState(null);
  const [isPreviewLoading, setIsPreviewLoading] = useState(false);
  const [selectedPreviewFile, setSelectedPreviewFile] = useState(null);

  // Smooth Slider Drag State
  const [sliderPosition, setSliderPosition] = useState(50);
  const [isDragging, setIsDragging] = useState(false);
  const containerRef = useRef(null);

  const handleSliderMove = (clientX) => {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const x = clientX - rect.left;
    const percentage = Math.max(0, Math.min(100, (x / rect.width) * 100));
    setSliderPosition(percentage);
  };

  const handleMouseDown = (e) => {
    setIsDragging(true);
    handleSliderMove(e.clientX);
  };

  const handleTouchMove = (e) => {
    if (e.touches && e.touches[0]) {
      handleSliderMove(e.touches[0].clientX);
    }
  };

  useEffect(() => {
    const handleGlobalMouseMove = (e) => {
      if (isDragging) {
        handleSliderMove(e.clientX);
      }
    };
    const handleGlobalMouseUp = () => {
      if (isDragging) setIsDragging(false);
    };

    window.addEventListener('mousemove', handleGlobalMouseMove);
    window.addEventListener('mouseup', handleGlobalMouseUp);
    return () => {
      window.removeEventListener('mousemove', handleGlobalMouseMove);
      window.removeEventListener('mouseup', handleGlobalMouseUp);
    };
  }, [isDragging]);

  // Run single preview (Instant with daemon)
  const handleGeneratePreview = async (file) => {
    setSelectedPreviewFile(file);
    setIsPreviewLoading(true);
    setPreviewData(null);
    try {
      const res = await fetch('/api/watermark/preview', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          filePath: file.absolutePath,
          settings: {
            removeText,
            removeSignatures,
            keywords,
            padding,
            format
          }
        })
      });
      const data = await res.json();
      if (data.success) {
        setPreviewData(data);
      } else {
        alert('Error en previsualización: ' + (data.error || 'Desconocido'));
      }
    } catch (err) {
      alert('Error de conexión: ' + err.message);
    } finally {
      setIsPreviewLoading(false);
    }
  };

  // Run Live Streaming Batch Clean (Real-time SSE)
  const handleBatchClean = async () => {
    if (targetFiles.length === 0) return;
    setIsProcessing(true);
    setCurrentProgress({ index: 0, total: targetFiles.length, filename: 'Iniciando IA...' });
    setProcessedMap({});
    setBatchSummary(null);

    const filesJson = JSON.stringify(targetFiles.map(f => f.fileName || f.name));
    const settingsJson = JSON.stringify({
      removeText,
      removeSignatures,
      keywords,
      padding,
      format,
      subfolderName
    });

    const sseUrl = `/api/watermark/clean-stream?directory=${encodeURIComponent(currentDir)}&filesJson=${encodeURIComponent(filesJson)}&settingsJson=${encodeURIComponent(settingsJson)}`;
    const eventSource = new EventSource(sseUrl);

    eventSource.onmessage = (event) => {
      try {
        const payload = JSON.parse(event.data);
        if (payload.type === 'progress') {
          const item = payload.item;
          setCurrentProgress({
            index: payload.index,
            total: payload.total,
            filename: item.filename,
            durationMs: item.durationMs,
            detected: item.detected
          });
          setProcessedMap(prev => ({
            ...prev,
            [item.filename]: { ok: item.ok, detected: item.detected, durationMs: item.durationMs }
          }));
        } else if (payload.type === 'complete') {
          setBatchSummary(payload);
          setIsProcessing(false);
          eventSource.close();
          onRefresh();
        }
      } catch (e) {
        console.error('SSE parse error:', e);
      }
    };

    eventSource.onerror = (err) => {
      console.error('SSE connection error:', err);
      eventSource.close();
      setIsProcessing(false);
    };
  };

  const progressPercent = currentProgress && currentProgress.total > 0
    ? Math.round((currentProgress.index / currentProgress.total) * 100)
    : 0;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* Settings Column */}
      <div className="lg:col-span-5 space-y-6">
        <div className="bg-[#181B14] p-6 rounded-3xl space-y-6 border border-[#2E3326]">
          <div className="flex items-center gap-3">
            <div className="p-3 bg-[var(--color-primary-dark,#2E3B1B)] rounded-2xl text-[var(--color-accent,#84CC16)]">
              <Eraser className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-white tracking-wide">Watermark & Signature Eraser</h2>
              <p className="text-xs text-neutral-400">IA LaMa VRAM Residente • Detección Universal</p>
            </div>
          </div>

          <div className="space-y-4">
            {/* Remove text */}
            <label className="flex items-center justify-between p-4 bg-[#22271D] rounded-2xl border border-[#333A26] cursor-pointer hover:border-[var(--color-accent,#84CC16)] transition-all">
              <div className="space-y-0.5">
                <span className="text-sm font-semibold text-white">Eliminar Textos y Marcas de Agua</span>
                <p className="text-xs text-neutral-400">Busca en todo el lienzo (centro, esquinas, bordes)</p>
              </div>
              <input 
                type="checkbox" 
                checked={removeText} 
                onChange={(e) => updateSetting('removeText', e.target.checked)}
                className="w-5 h-5 accent-[var(--color-accent,#84CC16)] rounded"
              />
            </label>

            {/* Keyword filter */}
            {removeText && (
              <div className="space-y-1.5 px-1">
                <label className="text-xs font-semibold text-neutral-300">Palabras Clave / Texto Objetivo</label>
                <input 
                  type="text" 
                  value={keywords} 
                  onChange={(e) => updateSetting('keywords', e.target.value)}
                  placeholder="ej. gumzzz, @_gumzzz"
                  className="w-full bg-[#22271D] border border-[#333A26] rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-[var(--color-accent,#84CC16)]"
                />
                <p className="text-[11px] text-neutral-400">Separadas por coma. Dejar en blanco para auto-detectar cualquier texto.</p>
              </div>
            )}

            {/* Remove signatures */}
            <label className="flex items-center justify-between p-4 bg-[#22271D] rounded-2xl border border-[#333A26] cursor-pointer hover:border-[var(--color-accent,#84CC16)] transition-all">
              <div className="space-y-0.5">
                <span className="text-sm font-semibold text-white">Eliminar Firmas y Logos en Esquinas</span>
                <p className="text-xs text-neutral-400">Limpia runas, iniciales y glifos en los márgenes</p>
              </div>
              <input 
                type="checkbox" 
                checked={removeSignatures} 
                onChange={(e) => updateSetting('removeSignatures', e.target.checked)}
                className="w-5 h-5 accent-[var(--color-accent,#84CC16)] rounded"
              />
            </label>

            {/* Padding slider */}
            <div className="p-4 bg-[#22271D] rounded-2xl border border-[#333A26] space-y-2">
              <div className="flex justify-between items-center text-xs font-semibold text-neutral-300">
                <span>Margen Extra de Borrado (Padding)</span>
                <span className="text-[var(--color-accent,#84CC16)]">{padding} px</span>
              </div>
              <input 
                type="range" 
                min="0" 
                max="25" 
                value={padding} 
                onChange={(e) => updateSetting('padding', parseInt(e.target.value) || 0)}
                className="w-full accent-[var(--color-accent,#84CC16)]"
              />
              <p className="text-[11px] text-neutral-400">Amplía la zona restaurada para no dejar bordes ni halos.</p>
            </div>

            {/* Output format & subfolder */}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-neutral-300">Formato de Salida</label>
                <select 
                  value={format} 
                  onChange={(e) => updateSetting('format', e.target.value)}
                  className="w-full bg-[#22271D] border border-[#333A26] rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-[var(--color-accent,#84CC16)]"
                >
                  <option value="original">Original</option>
                  <option value="png">PNG (Sin Pérdida)</option>
                  <option value="webp">WEBP (Optimizado)</option>
                  <option value="jpg">JPEG (Alta Calidad)</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-neutral-300">Subcarpeta Destino</label>
                <input 
                  type="text" 
                  value={subfolderName} 
                  onChange={(e) => updateSetting('subfolderName', e.target.value)}
                  className="w-full bg-[#22271D] border border-[#333A26] rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-[var(--color-accent,#84CC16)]"
                />
              </div>
            </div>
          </div>

          {/* Action Button */}
          <button
            onClick={handleBatchClean}
            disabled={isProcessing || targetFiles.length === 0}
            className="w-full py-4 bg-[var(--color-accent,#84CC16)] hover:brightness-110 text-neutral-950 font-bold rounded-2xl flex items-center justify-center gap-2 shadow-lg shadow-[var(--color-accent,#84CC16)]/20 transition-all disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
          >
            {isProcessing ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin" />
                <span>Limpiando en Vivo ({progressPercent}%)...</span>
              </>
            ) : (
              <>
                <Sparkles className="w-5 h-5" />
                <span>Limpiar {targetFiles.length} Imágenes con IA</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Main Column: Live Progress, Comparison & Files */}
      <div className="lg:col-span-7 space-y-6">
        {/* Live Batch Progress Banner */}
        {isProcessing && currentProgress && (
          <div className="bg-[#181B14] p-5 rounded-3xl border border-[var(--color-accent,#84CC16)]/50 space-y-3 shadow-xl">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <Loader2 className="w-5 h-5 text-[var(--color-accent,#84CC16)] animate-spin" />
                <div>
                  <h4 className="text-sm font-bold text-white">
                    Limpiando imagen {currentProgress.index} de {currentProgress.total} ({progressPercent}%)
                  </h4>
                  <p className="text-xs text-neutral-400 font-mono">
                    {currentProgress.filename} {currentProgress.durationMs ? `• ${currentProgress.durationMs}ms` : ''}
                  </p>
                </div>
              </div>
              <span className="text-xs font-bold text-[var(--color-accent,#84CC16)]">
                {currentProgress.total - currentProgress.index} restantes
              </span>
            </div>

            {/* Real-time Progress Bar */}
            <div className="w-full bg-[#22271D] h-3 rounded-full overflow-hidden border border-[#333A26]">
              <div 
                className="h-full bg-[var(--color-accent,#84CC16)] transition-all duration-150 ease-out"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          </div>
        )}

        {/* Batch Completed Summary */}
        {batchSummary && (
          <div className="bg-[#22271D] p-5 rounded-3xl border border-[var(--color-accent,#84CC16)]/40 flex items-center justify-between shadow-xl">
            <div className="flex items-center gap-3">
              <CheckCircle2 className="w-6 h-6 text-[var(--color-accent,#84CC16)] shrink-0" />
              <div>
                <p className="text-sm font-bold text-white">¡Lote completado con éxito!</p>
                <p className="text-xs text-neutral-400">
                  {batchSummary.cleanedCount} de {batchSummary.total} imágenes restauradas en <span className="text-[var(--color-accent,#84CC16)] font-mono">{batchSummary.outputDirectory}</span>
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Interactive Before / After Split Slider */}
        {previewData && (
          <div className="bg-[#181B14] p-6 rounded-3xl border border-[#2E3326] space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Eye className="w-5 h-5 text-[var(--color-accent,#84CC16)]" />
                <h3 className="font-bold text-white text-base">Comparación Antes / Después</h3>
              </div>
              <span className="text-xs px-2.5 py-1 bg-[#22271D] border border-[#333A26] rounded-full text-neutral-300">
                {previewData.durationMs} ms • {previewData.detected} zonas limpiadas
              </span>
            </div>

            {/* Smooth Mouse/Touch Drag Container */}
            <div 
              ref={containerRef}
              onMouseDown={handleMouseDown}
              onTouchMove={handleTouchMove}
              className="relative w-full h-96 bg-[#11130E] rounded-2xl overflow-hidden select-none border border-[#2E3326] cursor-ew-resize flex items-center justify-center"
            >
              {/* After (Cleaned) Image (Bottom Layer) */}
              <img 
                src={`/api/view-image?path=${encodeURIComponent(previewData.previewPath)}&t=${Date.now()}`}
                alt="Después"
                className="absolute inset-0 w-full h-full object-contain pointer-events-none"
              />

              {/* Before (Original) Image (Top Layer clipped) */}
              <div 
                className="absolute inset-0 w-full h-full pointer-events-none"
                style={{ clipPath: `inset(0 ${100 - sliderPosition}% 0 0)` }}
              >
                <img 
                  src={`/api/view-image?path=${encodeURIComponent(previewData.originalPath)}`}
                  alt="Antes"
                  className="w-full h-full object-contain pointer-events-none"
                />
              </div>

              {/* Slider Divider Line */}
              <div 
                className="absolute top-0 bottom-0 w-0.5 bg-white shadow-[0_0_12px_rgba(0,0,0,0.8)] pointer-events-none flex items-center justify-center z-20"
                style={{ left: `${sliderPosition}%` }}
              >
                <div className="w-8 h-8 bg-white text-neutral-950 rounded-full flex items-center justify-center shadow-2xl text-xs font-black border-2 border-neutral-900">
                  ↔
                </div>
              </div>

              {/* Badges */}
              <span className="absolute bottom-3 left-3 bg-neutral-950/80 text-white text-xs px-3 py-1 rounded-xl backdrop-blur-md pointer-events-none border border-neutral-800 z-10">
                Original (Antes)
              </span>
              <span className="absolute bottom-3 right-3 bg-[var(--color-accent,#84CC16)] text-neutral-950 text-xs font-bold px-3 py-1 rounded-xl backdrop-blur-md pointer-events-none shadow-lg z-10">
                Limpio con IA (Después)
              </span>
            </div>
            <p className="text-center text-[11px] text-neutral-400">
              💡 Arrastra el divisor hacia la izquierda o derecha para comparar el antes y después.
            </p>
          </div>
        )}

        {/* Images List with Real-time Status Badges */}
        <div className="bg-[#181B14] p-6 rounded-3xl border border-[#2E3326] space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ImageIcon className="w-5 h-5 text-neutral-400" />
              <h3 className="font-bold text-white text-sm">
                Imágenes ({targetFiles.length})
              </h3>
            </div>
            <span className="text-xs text-neutral-400">Haz clic en 👁️ Previsualizar para ver en tiempo real</span>
          </div>

          <div className="max-h-[360px] overflow-y-auto space-y-2 pr-1 custom-scrollbar">
            {targetFiles.length === 0 ? (
              <div className="p-8 text-center text-neutral-500 text-sm">
                No hay imágenes en la carpeta actual o seleccionadas.
              </div>
            ) : (
              targetFiles.map((file, idx) => {
                const fname = file.fileName || file.name;
                const status = processedMap[fname];
                const isCurrent = isProcessing && currentProgress?.filename === fname;

                return (
                  <div 
                    key={idx}
                    className={`flex items-center justify-between p-3 rounded-2xl border transition-all ${
                      isCurrent 
                        ? 'bg-[var(--color-primary-dark,#2E3B1B)] border-[var(--color-accent,#84CC16)]'
                        : status?.ok 
                          ? 'bg-[#1E2519] border-[#3B4828]'
                          : 'bg-[#22271D] hover:bg-[#2A3124] border-[#333A26]'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <img 
                        src={`/api/view-image?path=${encodeURIComponent(file.absolutePath)}`}
                        alt={fname}
                        className="w-10 h-10 object-cover rounded-xl bg-neutral-900 border border-[#333A26]"
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <p className="text-sm font-medium text-white truncate">{fname}</p>
                          {status?.ok && (
                            <span className="px-2 py-0.5 rounded-full bg-[#2E3A14] text-[var(--color-accent,#84CC16)] text-[10px] font-bold">
                              ✓ Limpia ({status.durationMs}ms)
                            </span>
                          )}
                          {isCurrent && (
                            <span className="px-2 py-0.5 rounded-full bg-[var(--color-accent,#84CC16)] text-neutral-950 text-[10px] font-bold animate-pulse">
                              Procesando...
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-neutral-400">{(file.size / 1024).toFixed(1)} KB</p>
                      </div>
                    </div>

                    <button
                      onClick={() => handleGeneratePreview(file)}
                      disabled={isPreviewLoading || isProcessing}
                      className="px-3 py-1.5 bg-[#181B14] hover:bg-[var(--color-accent,#84CC16)] hover:text-neutral-950 text-neutral-300 text-xs font-semibold rounded-xl border border-[#333A26] transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-50 shrink-0"
                    >
                      {isPreviewLoading && selectedPreviewFile?.name === file.name ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-[var(--color-accent,#84CC16)]" />
                      ) : (
                        <Eye className="w-3.5 h-3.5" />
                      )}
                      <span>Previsualizar</span>
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
