import React, { useState, useRef, useEffect } from 'react';
import { Eraser, Sparkles, CheckCircle2, CheckCircle, AlertCircle, Eye, RefreshCw, Folder, Layers, ShieldCheck, Loader2 } from 'lucide-react';
import ToxicusToggle from '../../../packages/toxicus-core/components/ToxicusToggle';
import ToxicusSlider from '../../../packages/toxicus-core/components/ToxicusSlider';
import ToxicusSegmentedSwitch from '../../../packages/toxicus-core/components/ToxicusSegmentedSwitch';
import ToxicusBadge from '../../../packages/toxicus-core/components/ToxicusBadge';
import ToxicusHandoffBar from '../../../packages/toxicus-core/components/ToxicusHandoffBar';

export default function App() {
  const [folderPath, setFolderPath] = useState('');
  const [isScanning, setIsScanning] = useState(false);
  const [scannedData, setScannedData] = useState({ directory: '', files: [] });
  const [selectedFiles, setSelectedFiles] = useState(new Set());
  const [toastNotification, setToastNotification] = useState(null);

  // Cleaner settings
  const [removeText, setRemoveText] = useState(true);
  const [removeSignatures, setRemoveSignatures] = useState(true);
  const [keywords, setKeywords] = useState('gumzzz');
  const [padding, setPadding] = useState(0);
  const [format, setFormat] = useState('original');
  const [subfolderName, setSubfolderName] = useState('Limpias_Sin_Marcas');

  // Preview & Processing state
  const [isProcessing, setIsProcessing] = useState(false);
  const [currentProgress, setCurrentProgress] = useState(null);
  const [processedMap, setProcessedMap] = useState({});
  const [previewData, setPreviewData] = useState(null);
  const [isPreviewLoading, setIsPreviewLoading] = useState(false);
  const [selectedPreviewFile, setSelectedPreviewFile] = useState(null);

  // Before/After Compare Slider
  const [sliderPosition, setSliderPosition] = useState(50);
  const [isDragging, setIsDragging] = useState(false);
  const containerRef = useRef(null);

  const showToast = (message, type = 'info') => {
    setToastNotification({ message, type });
    setTimeout(() => setToastNotification(null), 4000);
  };

  const handleSliderMove = (clientX) => {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const x = clientX - rect.left;
    const percentage = Math.max(0, Math.min(100, (x / rect.width) * 100));
    setSliderPosition(percentage);
  };

  useEffect(() => {
    const handleGlobalMouseMove = (e) => {
      if (isDragging) handleSliderMove(e.clientX);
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

  // URL Handoff Listener
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const initialFolder = params.get('folder') || 'd:/Proyectos/Antigravity Offline/toxicus-suit/test-watermark-samples';
    setFolderPath(initialFolder);
    handleScan(initialFolder);
  }, []);

  const handlePickFolder = async () => {
    try {
      const res = await fetch('/api/pick-folder');
      const data = await res.json();
      if (data?.path) {
        setFolderPath(data.path);
        handleScan(data.path);
      }
    } catch (e) {
      console.warn('Folder picker:', e);
    }
  };

  const handleScan = async (overridePath) => {
    const target = (overridePath !== undefined ? overridePath : folderPath).trim();
    if (!target) return;

    setIsScanning(true);
    try {
      const res = await fetch(`/api/scan?path=${encodeURIComponent(target)}`);
      const data = await res.json();
      if (res.ok && data.files) {
        setScannedData(data);
        showToast(`Se detectaron ${data.files.filter(f => f.isImage).length} imágenes`);
      } else {
        showToast(data.error || 'Error al escanear', 'error');
      }
    } catch (err) {
      showToast(`Error: ${err.message}`, 'error');
    } finally {
      setIsScanning(false);
    }
  };

  const imageFiles = (scannedData.files || []).filter(f => f.isImage);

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
          settings: { removeText, removeSignatures, keywords, padding, format }
        })
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setPreviewData(data);
        showToast('Vista previa generada con éxito');
      } else {
        showToast(data.error || 'Error al generar vista previa', 'error');
      }
    } catch (err) {
      showToast(`Error: ${err.message}`, 'error');
    } finally {
      setIsPreviewLoading(false);
    }
  };

  const handleBatchClean = () => {
    if (imageFiles.length === 0) return;
    setIsProcessing(true);
    setCurrentProgress({ index: 0, total: imageFiles.length, filename: 'Iniciando IA...' });
    setProcessedMap({});

    const filesParam = encodeURIComponent(JSON.stringify(imageFiles.map(f => f.fileName || f.name)));
    const settingsParam = encodeURIComponent(JSON.stringify({
      removeText, removeSignatures, keywords, padding, format, subfolderName
    }));

    const eventSource = new EventSource(`/api/watermark/clean-stream?directory=${encodeURIComponent(folderPath)}&filesJson=${filesParam}&settingsJson=${settingsParam}`);

    eventSource.onmessage = (event) => {
      const data = JSON.parse(event.data);
      if (data.type === 'progress') {
        setCurrentProgress({
          index: data.index,
          total: data.total,
          filename: data.item.filename
        });
        setProcessedMap(prev => ({
          ...prev,
          [data.item.filename]: data.item
        }));
      } else if (data.type === 'complete') {
        setIsProcessing(false);
        setCurrentProgress(null);
        showToast(`¡Proceso completado! ${data.cleanedCount} imágenes limpiadas.`);
        eventSource.close();
        handleScan();
      }
    };

    eventSource.onerror = () => {
      setIsProcessing(false);
      showToast('Error en la conexión con el motor de IA', 'error');
      eventSource.close();
    };
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#11130E] text-[#D6CEBE]">
      {toastNotification && (
        <div className="fixed bottom-6 right-6 z-50 p-4 rounded-2xl bg-[#181B14] border border-[#7FA028] shadow-2xl flex items-center gap-3 text-[#FAF6ED] animate-in fade-in duration-200">
          <CheckCircle className="w-5 h-5 text-[#7FA028] shrink-0" />
          <span className="text-xs font-semibold">{toastNotification.message}</span>
        </div>
      )}

      {/* Header */}
      <header className="sticky top-0 z-40 bg-[#181B14] border-b border-[#2E3326] px-6 py-4">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[#22261C] border border-[#2E3326] flex items-center justify-center">
              <Eraser className="w-5 h-5 text-[#7FA028]" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="font-extrabold text-lg leading-none tracking-tight text-[#FAF6ED]">Toxicus Clean AI</h1>
                <span className="px-2 py-0.5 rounded-full bg-[#2E3A14] border border-[#7FA028] text-[#7FA028] font-mono text-[9px] font-bold uppercase">
                  AI v2.0
                </span>
              </div>
              <span className="text-[11px] text-[#787D6B] font-mono tracking-wider uppercase">
                Watermark & Signature Inpainter
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 w-full md:w-[640px]">
            <div className="relative flex-1">
              <input
                type="text"
                value={folderPath}
                onChange={(e) => setFolderPath(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleScan()}
                placeholder="Ruta de imágenes con marcas..."
                className="w-full bg-[#141C10] border border-[#2E3A24] text-[#FAF6ED] text-xs font-mono rounded-xl pl-3 pr-20 py-2 focus:outline-none focus:border-[#7FA028]"
              />
              <button
                type="button"
                onClick={handlePickFolder}
                className="absolute right-1 top-1 bottom-1 px-2.5 bg-[#1F2718] border border-[#364528] rounded-lg text-[10px] font-bold uppercase tracking-wider text-[#FAF6ED] hover:border-[#7FA028] flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Folder className="w-3 h-3 text-[#7FA028]" />
                <span>Explorar</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => handleScan()}
              disabled={isScanning}
              className="p-2 bg-[#22261C] border border-[#2E3326] rounded-xl text-[#787D6B] hover:text-[#FAF6ED] hover:border-[#7FA028] transition-colors cursor-pointer shrink-0 disabled:opacity-50"
            >
              <RefreshCw className={`w-4 h-4 ${isScanning ? 'animate-spin text-[#7FA028]' : ''}`} />
            </button>

            <ToxicusHandoffBar
              currentAppId="clean-ai"
              currentFolder={folderPath}
              selectedFiles={Array.from(selectedFiles)}
            />
          </div>
        </div>
      </header>

      {/* Main Workspace */}
      <main className="max-w-7xl mx-auto w-full p-6 flex-1 grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: AI Settings (4 cols) */}
        <div className="lg:col-span-4 space-y-4 bg-[#181B14] border border-[#2E3326] p-5 rounded-2xl shadow-xl h-fit">
          <div className="flex items-center gap-2 pb-3 border-b border-[#2E3326]">
            <Sparkles className="w-4 h-4 text-[#7FA028]" />
            <h2 className="text-sm font-extrabold text-[#FAF6ED] uppercase tracking-wide">Motor de Limpieza IA</h2>
          </div>

          <div className="space-y-3">
            <ToxicusToggle
              label="Eliminar Texto y Tipografías"
              description="Detecta y remueve textos y logotipos superpuestos"
              enabled={removeText}
              onChange={setRemoveText}
            />

            <ToxicusToggle
              label="Eliminar Firmas de Autor"
              description="Detecta trazos de firmas y marcas de esquinas"
              enabled={removeSignatures}
              onChange={setRemoveSignatures}
            />
          </div>

          <div>
            <label className="text-[11px] font-mono text-[#787D6B] uppercase font-bold block mb-1">Palabras Clave (Keywords)</label>
            <input
              type="text"
              value={keywords}
              onChange={(e) => setKeywords(e.target.value)}
              placeholder="Ej: gumzzz, watermark, copyright..."
              className="w-full bg-[#141C10] border border-[#2E3A24] text-[#FAF6ED] text-xs font-mono rounded-xl px-3 py-2 focus:outline-none focus:border-[#7FA028]"
            />
          </div>

          <ToxicusSlider
            label="Margen de Inpainting (Padding)"
            value={padding}
            min={0}
            max={20}
            step={1}
            unit="px"
            onChange={setPadding}
          />

          <div>
            <label className="text-[11px] font-mono text-[#787D6B] uppercase font-bold block mb-1">Subcarpeta de Salida</label>
            <input
              type="text"
              value={subfolderName}
              onChange={(e) => setSubfolderName(e.target.value)}
              className="w-full bg-[#141C10] border border-[#2E3A24] text-[#FAF6ED] text-xs font-mono rounded-xl px-3 py-2 focus:outline-none focus:border-[#7FA028]"
            />
          </div>

          <button
            type="button"
            onClick={handleBatchClean}
            disabled={isProcessing || imageFiles.length === 0}
            className="w-full mt-4 py-3 rounded-xl bg-[#7FA028] text-[#0E1206] font-extrabold text-xs uppercase tracking-wider flex items-center justify-center gap-2 hover:bg-[#8EB32D] transition-all disabled:opacity-50 cursor-pointer shadow-lg"
          >
            {isProcessing ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Limpiando con IA...</span>
              </>
            ) : (
              <>
                <Eraser className="w-4 h-4" />
                <span>Limpiar {imageFiles.length} Imágenes</span>
              </>
            )}
          </button>
        </div>

        {/* Right Column: Live Compare & File List (8 cols) */}
        <div className="lg:col-span-8 space-y-6">
          {/* Interactive Before/After Visualizer */}
          <div className="bg-[#181B14] border border-[#2E3326] p-5 rounded-2xl shadow-xl space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-[#2E3326]">
              <div className="flex items-center gap-2">
                <Eye className="w-4 h-4 text-[#7FA028]" />
                <h3 className="text-sm font-extrabold text-[#FAF6ED] uppercase tracking-wide">
                  Comparador Visual Antes / Después
                </h3>
              </div>
              {previewData && (
                <ToxicusBadge variant="toxic">
                  {previewData.detected} Marcas Removidas
                </ToxicusBadge>
              )}
            </div>

            {previewData ? (
              <div
                ref={containerRef}
                onMouseDown={() => setIsDragging(true)}
                onTouchMove={(e) => e.touches[0] && handleSliderMove(e.touches[0].clientX)}
                className="relative h-80 rounded-xl overflow-hidden bg-[#11180E] border border-[#2E3326] cursor-ew-resize select-none"
              >
                {/* Cleaned Image (Bottom Layer) */}
                <img
                  src={`/api/view-image?path=${encodeURIComponent(previewData.previewPath)}`}
                  alt="Limpia"
                  className="absolute inset-0 w-full h-full object-contain pointer-events-none"
                />

                {/* Original Image with Clip Path (Top Layer) */}
                <div
                  className="absolute inset-0 overflow-hidden pointer-events-none"
                  style={{ width: `${sliderPosition}%` }}
                >
                  <img
                    src={`/api/view-image?path=${encodeURIComponent(previewData.originalPath)}`}
                    alt="Original"
                    className="absolute inset-0 w-full h-full object-contain pointer-events-none max-w-none"
                    style={{ width: containerRef.current?.clientWidth || '100%' }}
                  />
                </div>

                {/* Vertical Divider Needle */}
                <div
                  className="absolute top-0 bottom-0 w-0.5 bg-[#7FA028] pointer-events-none"
                  style={{ left: `${sliderPosition}%` }}
                >
                  <div className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-6 h-6 rounded-full bg-[#7FA028] text-[#0E1206] flex items-center justify-center shadow-lg text-[10px] font-bold">
                    ↔
                  </div>
                </div>

                <div className="absolute bottom-2 left-2 bg-black/70 px-2 py-1 rounded text-[10px] font-mono text-[#FAF6ED]">
                  ORIGINAL
                </div>
                <div className="absolute bottom-2 right-2 bg-black/70 px-2 py-1 rounded text-[10px] font-mono text-[#7FA028]">
                  LIMPIA (IA)
                </div>
              </div>
            ) : (
              <div className="p-12 text-center text-[#787D6B] font-mono text-xs border border-dashed border-[#2E3326] rounded-xl">
                Selecciona una imagen de la lista inferior y pulsa "Previsualizar" para ver la magia de la IA.
              </div>
            )}
          </div>

          {/* Files List */}
          <div className="bg-[#181B14] border border-[#2E3326] p-5 rounded-2xl shadow-xl space-y-3">
            <h3 className="text-xs font-mono text-[#787D6B] uppercase font-bold">
              Imágenes en la carpeta ({imageFiles.length})
            </h3>
            <div className="max-h-56 overflow-y-auto space-y-2 pr-1">
              {imageFiles.map((file, idx) => {
                const pInfo = processedMap[file.fileName || file.name];
                return (
                  <div
                    key={idx}
                    className="p-2.5 bg-[#22261C] border border-[#2E3326] rounded-xl flex items-center justify-between text-xs font-mono"
                  >
                    <span className="truncate max-w-[60%] text-[#FAF6ED]">{file.fileName || file.name}</span>
                    <div className="flex items-center gap-2">
                      {pInfo?.ok && (
                        <span className="text-[10px] text-[#7FA028] font-bold">
                          ✓ {pInfo.detected} limpiadas
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => handleGeneratePreview(file)}
                        disabled={isPreviewLoading}
                        className="px-2.5 py-1 bg-[#1F2718] border border-[#364528] rounded-lg text-[10px] font-bold text-[#FAF6ED] hover:border-[#7FA028] cursor-pointer"
                      >
                        {selectedPreviewFile === file && isPreviewLoading ? 'Cargando...' : 'Previsualizar'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
