import React, { useState, useEffect } from 'react';
import { 
  Zap, Folder, RefreshCw, HardDrive, CheckCircle, CheckCircle2, 
  AlertCircle, Bot, Image as ImageIcon, Split, Grid, Sliders, 
  TrendingDown, Sparkles, Layers, ShieldCheck, Scissors 
} from 'lucide-react';
import ToxicusSlider from '../../../packages/toxicus-core/components/ToxicusSlider';
import ToxicusToggle from '../../../packages/toxicus-core/components/ToxicusToggle';
import ToxicusSegmentedSwitch from '../../../packages/toxicus-core/components/ToxicusSegmentedSwitch';
import ToxicusBadge from '../../../packages/toxicus-core/components/ToxicusBadge';
import ToxicusHandoffBar from '../../../packages/toxicus-core/components/ToxicusHandoffBar';
import ToxicusHandoffReceiver from '../../../packages/toxicus-core/components/ToxicusHandoffReceiver';
import ToxicusPipelineActions from '../../../packages/toxicus-core/components/ToxicusPipelineActions';
import ToxicusErrorBoundary from '../../../packages/toxicus-core/components/ToxicusErrorBoundary';
import ImageCompareModal from './components/ImageCompareModal';
import NineSliceModal from './components/NineSliceModal';
import ImageOverrideModal from './components/ImageOverrideModal';
import ImageSlicerModal from './components/ImageSlicerModal';
import BatchSlicerModal from './components/BatchSlicerModal';

export default function App() {
  const [folderPath, setFolderPath] = useState('');
  const [isScanning, setIsScanning] = useState(false);
  const [scannedData, setScannedData] = useState({ directory: '', files: [] });
  const [selectedFiles, setSelectedFiles] = useState(new Set());
  const [toastNotification, setToastNotification] = useState(null);
  const [receivedHandoff, setReceivedHandoff] = useState(null);

  // Profile presets
  const [activeProfile, setActiveProfile] = useState('balanced'); // 'balanced' | 'extreme' | 'lossless' | 'sprites'

  // Compression settings
  const [quality, setQuality] = useState(80);
  const [format, setFormat] = useState('webp');
  const [compressionType, setCompressionType] = useState('lossy');
  const [metadataMode, setMetadataMode] = useState('strip_gps');
  const [preserveComfyMetadata, setPreserveComfyMetadata] = useState(true);
  const [skipAlreadyOptimized, setSkipAlreadyOptimized] = useState(true);
  const [saveLocation, setSaveLocation] = useState('newFolder');
  const [backupOriginals, setBackupOriginals] = useState(false);
  const [enableResize, setEnableResize] = useState(false);
  const [resizeWidth, setResizeWidth] = useState(1920);
  const [resizeHeight, setResizeHeight] = useState(1080);
  const [resizeFit, setResizeFit] = useState('inside');
  const [enforcePOT, setEnforcePOT] = useState(false);

  // Per-file overrides & 9-slice borders
  const [perFileOverrides, setPerFileOverrides] = useState({});
  const [nineSliceBorders, setNineSliceBorders] = useState({});

  // Modals state
  const [compareModalData, setCompareModalData] = useState(null);
  const [nineSliceModalData, setNineSliceModalData] = useState(null);
  const [overrideModalData, setOverrideModalData] = useState(null);
  const [slicerModalData, setSlicerModalData] = useState(null);
  const [isBatchSlicerOpen, setIsBatchSlicerOpen] = useState(false);

  // Processing state
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [results, setResults] = useState(null);

  const showToast = (message, type = 'info') => {
    setToastNotification({ message, type });
    setTimeout(() => setToastNotification(null), 4000);
  };

  // URL Handoff Listener
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const initialFolder = params.get('folder') || 'd:/Proyectos/Antigravity Offline/toxicus-suit/test-watermark-samples';
    const filesParam = params.get('files');
    setFolderPath(initialFolder);
    handleScan(initialFolder, filesParam ? filesParam.split(',') : []);
  }, []);

  // Handle Preset Profiles
  const applyProfile = (prof) => {
    setActiveProfile(prof);
    if (prof === 'balanced') {
      setQuality(80);
      setFormat('webp');
      setCompressionType('lossy');
      setEnforcePOT(false);
    } else if (prof === 'extreme') {
      setQuality(60);
      setFormat('webp');
      setCompressionType('lossy');
      setEnforcePOT(false);
    } else if (prof === 'lossless') {
      setQuality(100);
      setFormat('png');
      setCompressionType('lossless');
      setEnforcePOT(false);
    } else if (prof === 'sprites') {
      setQuality(90);
      setFormat('png');
      setCompressionType('lossless');
      setEnforcePOT(true);
    }
  };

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

  const handleScan = async (overridePath, preselect = []) => {
    const target = (overridePath !== undefined ? overridePath : folderPath).trim();
    if (!target) return;

    setIsScanning(true);
    try {
      const res = await fetch(`/api/scan?path=${encodeURIComponent(target)}`);
      const data = await res.json();
      if (res.ok && data.files) {
        setScannedData(data);
        if (preselect.length > 0) {
          setSelectedFiles(new Set(preselect));
        } else {
          setSelectedFiles(new Set());
        }
        showToast(`Se escanearon ${data.files.filter(f => f.isImage).length} imágenes`);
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
  const targetFiles = selectedFiles.size > 0
    ? imageFiles.filter(f => selectedFiles.has(f.name || f.fileName))
    : imageFiles;

  const formatSize = (bytes) => {
    if (!bytes) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const totalOriginalSize = targetFiles.reduce((acc, f) => acc + (f.size || 0), 0);
  const totalCompressedSize = results
    ? results.filter(r => r.success).reduce((acc, r) => acc + (r.compressedSize || 0), 0)
    : 0;
  const totalSavedBytes = results
    ? results.filter(r => r.success).reduce((acc, r) => acc + (r.savedBytes || 0), 0)
    : 0;
  const overallSavedPercent = totalOriginalSize > 0 && totalSavedBytes > 0
    ? Math.round((totalSavedBytes / totalOriginalSize) * 100)
    : 0;

  const handleCompress = async () => {
    if (targetFiles.length === 0) return;
    setIsProcessing(true);
    setProgress(20);
    setResults(null);

    const payload = {
      directory: folderPath,
      files: targetFiles.map(f => f.name || f.fileName),
      settings: {
        quality,
        format,
        compressionType,
        metadataMode,
        preserveComfyMetadata,
        skipAlreadyOptimized,
        saveLocation,
        backupOriginals,
        enableResize,
        resizeWidth,
        resizeHeight,
        resizeFit,
        enforcePOT,
        perFileOverrides
      }
    };

    try {
      setProgress(50);
      const res = await fetch('/api/compress', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      setProgress(100);

      if (res.ok && data.success) {
        setResults(data.results);
        const skippedCount = data.results.filter(r => r.skipped).length;
        const optimizedCount = data.results.filter(r => r.success && !r.skipped).length;
        if (skippedCount > 0) {
          showToast(`Se optimizaron ${optimizedCount} imagenes (${skippedCount} ya estaban optimizadas)`);
        } else {
          showToast(`Se optimizaron ${optimizedCount} imagenes con exito`);
        }
        handleScan();
      } else {
        showToast(data.error || 'Error en compresión', 'error');
      }
    } catch (err) {
      showToast(`Error de red: ${err.message}`, 'error');
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#11130E] text-[#D6CEBE]">
      {/* Toast Banner */}
      {toastNotification && (
        <div className="fixed bottom-6 right-6 z-50 p-4 rounded-2xl bg-[#181B14] border border-[#7FA028] shadow-2xl flex items-center gap-3 text-[#FAF6ED] animate-in fade-in duration-200">
          <CheckCircle className="w-5 h-5 text-[#7FA028] shrink-0" />
          <span className="text-xs font-semibold">{toastNotification.message}</span>
        </div>
      )}

      {/* Received Handoff Notification */}
      {receivedHandoff && (
        <ToxicusHandoffReceiver
          fileCount={receivedHandoff.count}
          folderPath={receivedHandoff.folder}
          actionLabel="Iniciar Compresión"
          onAccept={handleCompress}
          onDismiss={() => setReceivedHandoff(null)}
        />
      )}

      {/* Header */}
      <header className="sticky top-0 z-40 bg-[#181B14] border-b border-[#2E3326] px-6 py-4">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[#22261C] border border-[#2E3326] flex items-center justify-center">
              <Zap className="w-5 h-5 text-[#7FA028]" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="font-extrabold text-lg leading-none tracking-tight text-[#FAF6ED]">Toxicus Pixel</h1>
                <span className="px-2 py-0.5 rounded-full bg-[#2E3A14] border border-[#7FA028] text-[#7FA028] font-mono text-[9px] font-bold uppercase">
                  v2.0 PRO
                </span>
              </div>
              <span className="text-[11px] text-[#787D6B] font-mono tracking-wider uppercase">
                Size Reducer, 9-Slice &amp; Texture Optimizer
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
                placeholder="Ruta de imágenes..."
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
              currentAppId="pixel"
              currentFolder={folderPath}
              selectedFiles={Array.from(selectedFiles)}
            />
          </div>
        </div>
      </header>

      {/* Analytics & Savings Banner & Pipeline Actions (If processed) */}
      {results && results.length > 0 && (
        <div className="bg-[#141C10] border-b border-[#2E3326] px-6 py-4 space-y-3">
          <div className="max-w-7xl mx-auto flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2">
                <TrendingDown className="w-4 h-4 text-[#7FA028]" />
                <span className="text-xs font-bold text-[#FAF6ED]">Ahorro Total:</span>
                <span className="text-xs font-mono font-bold text-[#7FA028]">{formatSize(totalSavedBytes)}</span>
                <ToxicusBadge variant="toxic">-{overallSavedPercent}% Reducción</ToxicusBadge>
              </div>
              <div className="hidden sm:flex items-center gap-2 text-xs font-mono text-[#787D6B]">
                <span>Original: {formatSize(totalOriginalSize)}</span>
                <span>→</span>
                <span>Optimizado: {formatSize(totalCompressedSize)}</span>
              </div>
            </div>
            <span className="text-[11px] font-mono text-[#787D6B]">
              {results.filter(r => r.success).length} de {results.length} procesadas
            </span>
          </div>

          <div className="max-w-7xl mx-auto">
            <ToxicusPipelineActions
              currentAppId="pixel"
              folderPath={saveLocation === 'newFolder' ? `${folderPath}/compressed` : folderPath}
              files={results.filter(r => r.success).map(r => r.outName || r.name)}
              title="¡Optimización Completada!"
              subtitle="Envía las imágenes optimizadas al siguiente paso"
            />
          </div>
        </div>
      )}

      {/* Main Workspace */}
      <ToxicusErrorBoundary appName="Toxicus Pixel">
        <main className="max-w-7xl mx-auto w-full p-6 flex-1 grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Controls & Profiles (5 cols) */}
        <div className="lg:col-span-5 space-y-4 bg-[#181B14] border border-[#2E3326] p-5 rounded-2xl shadow-xl h-fit">
          <div className="flex items-center justify-between pb-3 border-b border-[#2E3326]">
            <div className="flex items-center gap-2">
              <Zap className="w-4 h-4 text-[#7FA028]" />
              <h2 className="text-sm font-extrabold text-[#FAF6ED] uppercase tracking-wide">Perfil de Optimización</h2>
            </div>
            <ToxicusBadge variant="toxic">{activeProfile.toUpperCase()}</ToxicusBadge>
          </div>

          {/* Profile Switcher */}
          <div className="grid grid-cols-2 gap-2">
            {[
              { id: 'balanced', label: 'Equilibrado (WebP 80%)' },
              { id: 'extreme', label: 'Ultra Reducción (WebP 60%)' },
              { id: 'lossless', label: 'Sin Pérdida (PNG/AVIF)' },
              { id: 'sprites', label: 'Sprites & POT (Juegos)' }
            ].map(p => (
              <button
                key={p.id}
                onClick={() => applyProfile(p.id)}
                className={`p-2.5 rounded-xl border text-xs text-left transition-all cursor-pointer ${
                  activeProfile === p.id
                    ? 'border-[#7FA028] bg-[#22261C] text-[#FAF6ED] font-bold'
                    : 'border-[#2E3326] bg-[#141C10] text-[#787D6B] hover:border-[#364528]'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          {/* Quality Slider */}
          <ToxicusSlider
            label="Calidad Objetivo"
            value={quality}
            min={10}
            max={100}
            step={1}
            unit="%"
            onChange={setQuality}
          />

          {/* Format */}
          <div>
            <label className="text-[11px] font-mono text-[#787D6B] uppercase font-bold block mb-2">Formato de Salida</label>
            <ToxicusSegmentedSwitch
              options={[
                { label: 'Original', value: 'original' },
                { label: 'WebP', value: 'webp' },
                { label: 'JPEG', value: 'jpeg' },
                { label: 'PNG', value: 'png' },
                { label: 'AVIF', value: 'avif' }
              ]}
              activeValue={format}
              onChange={setFormat}
              className="w-full flex justify-between"
            />
          </div>

          {/* Toggles */}
          <div className="space-y-3 pt-2 border-t border-[#2E3326]">
            <ToxicusToggle
              label="Preservar Metadatos ComfyUI"
              description="Conserva prompts, workflow y modelos IA en archivos PNG"
              enabled={preserveComfyMetadata}
              onChange={setPreserveComfyMetadata}
            />

            {preserveComfyMetadata && (format === 'webp' || format === 'jpeg' || format === 'avif') && (
              <div className="p-3 rounded-xl bg-[#221A0F] border border-[#D99B26]/60 text-xs text-[#FAF6ED] space-y-1">
                <div className="flex items-center gap-2 font-bold text-[#D99B26]">
                  <AlertCircle className="w-4 h-4 text-[#D99B26] shrink-0" />
                  <span>ADVERTENCIA: Perdida de Flujo en {format.toUpperCase()}</span>
                </div>
                <p className="text-[11px] text-[#C4C0B5] leading-relaxed">
                  El formato {format.toUpperCase()} no admite recetas internas de ComfyUI. Si deseas conservar el flujo dentro del propio archivo para arrastrarlo al lienzo, selecciona el formato PNG (el cual comprime al porcentaje elegido manteniendo la receta intacta en su interior).
                </p>
              </div>
            )}

            <ToxicusToggle
              label="Omitir Archivos Ya Optimizados"
              description="Detecta si el archivo ya fue comprimido con estos ajustes y lo salta para no degradarlo"
              enabled={skipAlreadyOptimized}
              onChange={setSkipAlreadyOptimized}
            />

            <ToxicusToggle
              label="Eliminar Coordenadas GPS"
              description="Limpia la ubicación geográfica de metadatos EXIF"
              enabled={metadataMode === 'strip_gps'}
              onChange={(val) => setMetadataMode(val ? 'strip_gps' : 'all')}
            />

            <ToxicusToggle
              label="Forzar Power of Two (2^n POT)"
              description="Ajusta el lienzo a potencia de dos para motores de videojuegos"
              enabled={enforcePOT}
              onChange={setEnforcePOT}
            />
          </div>

          {/* Save Location */}
          <div className="pt-2 border-t border-[#2E3326] space-y-2">
            <label className="text-[11px] font-mono text-[#787D6B] uppercase font-bold block mb-1">Destino de Guardado</label>
            <ToxicusSegmentedSwitch
              options={[
                { label: 'Carpeta "compressed/"', value: 'newFolder' },
                { label: 'Sobrescribir Originales', value: 'overwrite' }
              ]}
              activeValue={saveLocation}
              onChange={setSaveLocation}
              className="w-full flex justify-between"
            />

            {saveLocation === 'overwrite' && (
              <ToxicusToggle
                label="Crear Copia de Seguridad (.originals)"
                description="Guarda una copia de cada archivo antes de sobrescribirlo (desactivado por defecto)"
                enabled={backupOriginals}
                onChange={setBackupOriginals}
              />
            )}
          </div>

          {/* Compress CTA */}
          <button
            type="button"
            onClick={handleCompress}
            disabled={isProcessing || targetFiles.length === 0}
            className="w-full mt-4 py-3 rounded-xl bg-[#7FA028] text-[#0E1206] font-extrabold text-xs uppercase tracking-wider flex items-center justify-center gap-2 hover:bg-[#8EB32D] transition-all disabled:opacity-50 cursor-pointer shadow-lg"
          >
            {isProcessing ? (
              <>
                <RefreshCw className="w-4 h-4 animate-spin" />
                <span>Optimizando ({progress}%)...</span>
              </>
            ) : (
              <>
                <Zap className="w-4 h-4" />
                <span>Optimizar {targetFiles.length} Imágenes</span>
              </>
            )}
          </button>
        </div>

        {/* Right Column: Files & Live Results (7 cols) */}
        <div className="lg:col-span-7 bg-[#181B14] border border-[#2E3326] p-5 rounded-2xl shadow-xl flex flex-col">
          <div className="flex items-center justify-between pb-3 border-b border-[#2E3326] mb-3">
            <div className="flex items-center gap-2">
              <ImageIcon className="w-4 h-4 text-[#7FA028]" />
              <h3 className="text-sm font-extrabold text-[#FAF6ED] uppercase tracking-wide">
                Imágenes ({targetFiles.length})
              </h3>
            </div>

            {targetFiles.length > 0 && (
              <button
                type="button"
                onClick={() => setIsBatchSlicerOpen(true)}
                className="px-3 py-1.5 rounded-xl bg-[#1F2718] border border-[#364528] text-[#A6C758] hover:border-[#7FA028] text-xs font-mono font-bold flex items-center gap-1.5 cursor-pointer transition-all shadow-sm"
                title="Seccionar todas las imágenes del lote en partes iguales"
              >
                <Scissors className="w-3.5 h-3.5 text-[#7FA028]" />
                <span>Seccionar en Lote ({targetFiles.length})</span>
              </button>
            )}
          </div>

          <div className="flex-1 overflow-y-auto max-h-[560px] space-y-2 pr-1">
            {targetFiles.length === 0 ? (
              <div className="p-12 text-center text-[#787D6B] font-mono text-xs">
                No hay imágenes para procesar en la carpeta actual.
              </div>
            ) : (
              targetFiles.map((file, idx) => {
                const resItem = results?.find(r => r.name === (file.name || file.fileName));
                const hasOverride = !!perFileOverrides[file.name || file.fileName];
                const hasNineSlice = !!nineSliceBorders[file.name || file.fileName];

                return (
                  <div
                    key={idx}
                    className="p-3 bg-[#22261C] border border-[#2E3326] rounded-xl flex items-center justify-between text-xs font-mono"
                  >
                    <div className="flex items-center gap-3 truncate max-w-[50%]">
                      <div className="w-8 h-8 rounded-lg bg-[#141C10] border border-[#2E3A24] flex items-center justify-center shrink-0">
                        <ImageIcon className="w-4 h-4 text-[#4B7D7E]" />
                      </div>
                      <div className="truncate">
                        <div className="text-[#FAF6ED] font-bold truncate flex items-center gap-1.5">
                          <span>{file.fileName || file.name}</span>
                          {hasOverride && <span className="w-2 h-2 rounded-full bg-[#7FA028]" title="Ajuste individual activo" />}
                          {hasNineSlice && <span className="w-2 h-2 rounded-full bg-[#C66B27]" title="Bordes 9-Slice guardados" />}
                        </div>
                        <div className="text-[10px] text-[#787D6B]">{formatSize(file.size)}</div>
                      </div>
                    </div>

                    {/* Action buttons */}
                    <div className="flex items-center gap-2">
                      {resItem?.success && (
                        <button
                          onClick={() => setCompareModalData({
                            originalPath: file.absolutePath,
                            compressedPath: resItem.outputPath,
                            originalSize: resItem.originalSize,
                            compressedSize: resItem.compressedSize,
                            fileName: file.fileName || file.name
                          })}
                          className="px-2 py-1 rounded-lg bg-[#1F2718] border border-[#364528] text-[#7FA028] hover:border-[#7FA028] text-[10px] font-bold flex items-center gap-1 cursor-pointer"
                          title="Comparar Antes/Después"
                        >
                          <Split className="w-3 h-3" />
                          <span>Comparar</span>
                        </button>
                      )}

                      {/* Slicer button */}
                      <button
                        onClick={() => setSlicerModalData({
                          filePath: file.absolutePath,
                          fileName: file.fileName || file.name
                        })}
                        className="p-1.5 rounded-lg bg-[#141C10] border border-[#2E3A24] text-[#787D6B] hover:text-[#FAF6ED] hover:border-[#7FA028] cursor-pointer"
                        title="Seccionar Imagen en Partes Iguales (Slicer)"
                      >
                        <Scissors className="w-3.5 h-3.5" />
                      </button>

                      {/* 9-Slice button */}
                      <button
                        onClick={() => setNineSliceModalData({
                          filePath: file.absolutePath,
                          fileName: file.fileName || file.name,
                          initialBorders: nineSliceBorders[file.name || file.fileName]
                        })}
                        className="p-1.5 rounded-lg bg-[#141C10] border border-[#2E3A24] text-[#787D6B] hover:text-[#FAF6ED] hover:border-[#7FA028] cursor-pointer"
                        title="Editar Bordes 9-Slice"
                      >
                        <Grid className="w-3.5 h-3.5" />
                      </button>

                      {/* Override button */}
                      <button
                        onClick={() => setOverrideModalData({
                          file,
                          currentOverride: perFileOverrides[file.name || file.fileName]
                        })}
                        className="p-1.5 rounded-lg bg-[#141C10] border border-[#2E3A24] text-[#787D6B] hover:text-[#FAF6ED] hover:border-[#7FA028] cursor-pointer"
                        title="Ajuste Individual (Override)"
                      >
                        <Sliders className="w-3.5 h-3.5" />
                      </button>

                      {resItem ? (
                        resItem.success ? (
                          <div className="flex items-center gap-1.5">
                            <span className="text-[10px] font-bold text-[#A6C758]">
                              -{Math.round((resItem.savedBytes / resItem.originalSize) * 100)}%
                            </span>
                            <CheckCircle2 className="w-4 h-4 text-[#7FA028]" />
                          </div>
                        ) : (
                          <span className="text-[10px] text-[#F28D80]">Error</span>
                        )
                      ) : (
                        <ToxicusBadge variant="muted">Listo</ToxicusBadge>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </main>
      </ToxicusErrorBoundary>

      {/* Modals */}
      {compareModalData && (
        <ImageCompareModal
          isOpen={true}
          onClose={() => setCompareModalData(null)}
          {...compareModalData}
        />
      )}

      {nineSliceModalData && (
        <NineSliceModal
          isOpen={true}
          onClose={() => setNineSliceModalData(null)}
          filePath={nineSliceModalData.filePath}
          fileName={nineSliceModalData.fileName}
          initialBorders={nineSliceModalData.initialBorders}
          onSave={(borders) => {
            setNineSliceBorders(prev => ({
              ...prev,
              [nineSliceModalData.fileName]: borders
            }));
            showToast('Bordes 9-Slice guardados para esta sesión');
          }}
        />
      )}

      {overrideModalData && (
        <ImageOverrideModal
          isOpen={true}
          onClose={() => setOverrideModalData(null)}
          file={overrideModalData.file}
          currentOverride={overrideModalData.currentOverride}
          onSave={(ovr) => {
            const fName = overrideModalData.file.name || overrideModalData.file.fileName;
            if (ovr) {
              setPerFileOverrides(prev => ({ ...prev, [fName]: ovr }));
              showToast(`Ajuste individual guardado para ${fName}`);
            } else {
              setPerFileOverrides(prev => {
                const next = { ...prev };
                delete next[fName];
                return next;
              });
              showToast(`Ajuste restablecido a global para ${fName}`);
            }
          }}
        />
      )}

      {slicerModalData && (
        <ImageSlicerModal
          isOpen={true}
          onClose={() => setSlicerModalData(null)}
          filePath={slicerModalData.filePath}
          fileName={slicerModalData.fileName}
          onSuccess={() => {
            showToast('Secciones generadas y guardadas correctamente');
          }}
        />
      )}

      {isBatchSlicerOpen && (
        <BatchSlicerModal
          isOpen={isBatchSlicerOpen}
          onClose={() => setIsBatchSlicerOpen(false)}
          directory={folderPath}
          files={targetFiles}
          onSuccess={(data) => {
            showToast(`Lote completado: ${data.totalSlices} piezas generadas con exito`, 'success');
          }}
        />
      )}
    </div>
  );
}
