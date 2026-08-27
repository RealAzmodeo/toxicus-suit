import React, { useState } from 'react';
import { 
  Zap, RefreshCw, CheckCircle2, AlertCircle, Bot
} from 'lucide-react';

export default function SizeReducer({ files, currentDir, selectedFiles, settings, onUpdateSettings, onRefresh }) {
  // Image files only
  const imageFiles = files.filter(f => f.isImage);
  const targetFiles = selectedFiles.size > 0 
    ? imageFiles.filter(f => selectedFiles.has(f.name))
    : imageFiles;

  // Destructure persistent settings
  const {
    quality,
    format,
    compressionType,
    metadataMode,
    preserveComfyMetadata,
    saveLocation,
    backupOriginals,
    enableResize,
    resizeWidth,
    resizeHeight,
    resizeFit
  } = settings;

  const updateSetting = (key, value) => {
    onUpdateSettings({ ...settings, [key]: value });
  };

  // Processing state
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [results, setResults] = useState(null);

  const formatSize = (bytes) => {
    if (!bytes) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const handleCompress = async () => {
    if (targetFiles.length === 0) return;
    setIsProcessing(true);
    setProgress(10);
    setResults(null);

    const payload = {
      directory: currentDir,
      files: targetFiles.map(f => f.name),
      settings: {
        quality,
        format,
        compressionType,
        metadataMode,
        preserveComfyMetadata,
        saveLocation,
        backupOriginals,
        resize: enableResize ? {
          enabled: true,
          width: resizeWidth,
          height: resizeHeight,
          fit: resizeFit
        } : { enabled: false }
      }
    };

    try {
      setProgress(40);
      const res = await fetch('/api/compress', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      setProgress(100);

      if (data.success) {
        setResults(data.results);
        onRefresh();
      } else {
        alert(`Error en compresión: ${data.error}`);
      }
    } catch (err) {
      alert(`Error de red: ${err.message}`);
    } finally {
      setIsProcessing(false);
    }
  };

  const totalOriginalSize = targetFiles.reduce((acc, f) => acc + f.size, 0);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* Left Column: Settings Panel */}
      <div className="lg:col-span-5 space-y-6">
        <div className="bg-[#181B14] p-6 rounded-3xl space-y-6 border border-[#2E3326]">
          <div className="flex items-center justify-between">
            <h2 className="font-display font-bold text-sm text-[#FAF6ED] uppercase tracking-wider flex items-center gap-2">
              <Zap className="w-4 h-4 text-[var(--node-accent)]" />
              <span>Ajustes de Optimización</span>
            </h2>
            <span className="text-[10px] font-mono text-[var(--node-accent)] bg-[#2E3A14] border border-[#7FA028] px-2 py-0.5 rounded-full font-bold">
              {compressionType.toUpperCase()}
            </span>
          </div>

          {/* Quality Slider */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs font-mono">
              <span className="text-[#787D6B]">CALIDAD OBJETIVO:</span>
              <span className="font-bold text-[var(--node-accent)]">{quality}%</span>
            </div>
            <input 
              type="range" 
              min="10" 
              max="100" 
              value={quality}
              onChange={(e) => updateSetting('quality', parseInt(e.target.value))}
              className="w-full accent-[var(--node-accent)]"
            />
            <div className="flex justify-between text-[10px] text-[#787D6B] font-mono">
              <span>Máximo Ahorro (10%)</span>
              <span>Visualmente Sin Pérdida (80%)</span>
              <span>Máxima Nitidez (100%)</span>
            </div>
          </div>

          {/* Format Selector */}
          <div className="space-y-2">
            <label className="text-xs font-mono text-[#787D6B]">FORMATO DE SALIDA:</label>
            <div className="grid grid-cols-4 gap-2">
              {['original', 'webp', 'jpeg', 'png'].map((fmt) => (
                <button
                  key={fmt}
                  onClick={() => updateSetting('format', fmt)}
                  className={`py-2 text-xs font-mono uppercase font-bold rounded-xl border transition-all ${
                    format === fmt 
                      ? 'bg-[var(--node-accent)] text-[var(--node-accent-contrast)] border-[var(--node-accent)]' 
                      : 'bg-[#141C10] text-[#787D6B] border-[#2E3A24] hover:text-[#FAF6ED]'
                  }`}
                >
                  {fmt}
                </button>
              ))}
            </div>
          </div>

          {/* ComfyUI / AI Metadata Preservation */}
          <div className="p-4 rounded-2xl bg-[#141C10] border border-[#2E3A24] space-y-3">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-2">
                <Bot className="w-4 h-4 text-[var(--node-accent)]" />
                <span className="text-xs font-bold text-[#FAF6ED]">Preservar Metadatos ComfyUI / IA</span>
              </div>
              <input 
                type="checkbox"
                checked={preserveComfyMetadata}
                onChange={(e) => updateSetting('preserveComfyMetadata', e.target.checked)}
                className="w-4 h-4 rounded border-[#2E3A24] bg-[#181B14] accent-[var(--node-accent)]"
              />
            </div>
            <p className="text-[11px] text-[#787D6B]">
              Protege intactos los flujos de trabajo (*workflows*), prompts y semillas generadas en ComfyUI.
            </p>
          </div>

          {/* Resize Options */}
          <div className="space-y-3 pt-2 border-t border-[#2E3326]">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-[#FAF6ED] flex items-center gap-2">
                <span>Redimensionar Resolución</span>
              </label>
              <input 
                type="checkbox"
                checked={enableResize}
                onChange={(e) => updateSetting('enableResize', e.target.checked)}
                className="w-4 h-4 rounded border-[#2E3A24] bg-[#181B14] accent-[var(--node-accent)]"
              />
            </div>

            {enableResize && (
              <div className="grid grid-cols-2 gap-3 pt-2">
                <div>
                  <span className="text-[10px] text-[#787D6B] font-mono block mb-1">Ancho Máx (px)</span>
                  <input 
                    type="number" 
                    value={resizeWidth}
                    onChange={(e) => updateSetting('resizeWidth', parseInt(e.target.value) || 0)}
                    className="w-full px-3 py-1.5 rounded-xl bg-[#141C10] border border-[#2E3A24] text-xs text-[#FAF6ED] font-mono"
                  />
                </div>
                <div>
                  <span className="text-[10px] text-[#787D6B] font-mono block mb-1">Alto Máx (px)</span>
                  <input 
                    type="number" 
                    value={resizeHeight}
                    onChange={(e) => updateSetting('resizeHeight', parseInt(e.target.value) || 0)}
                    className="w-full px-3 py-1.5 rounded-xl bg-[#141C10] border border-[#2E3A24] text-xs text-[#FAF6ED] font-mono"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Execute CTA Button */}
          <button
            onClick={handleCompress}
            disabled={isProcessing || targetFiles.length === 0}
            className="w-full py-3 rounded-2xl bg-[var(--node-accent)] text-[var(--node-accent-contrast)] font-extrabold text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-md transition-all hover:opacity-90 active:scale-95 disabled:opacity-40"
          >
            <Zap className={`w-4 h-4 ${isProcessing ? 'animate-spin' : ''}`} />
            <span>{isProcessing ? 'Optimizando Imágenes...' : `Optimizar ${targetFiles.length} Imágenes`}</span>
          </button>
        </div>
      </div>

      {/* Right Column: Target Files & Results */}
      <div className="lg:col-span-7 space-y-6">
        {/* Results Summary Box */}
        {results && (
          <div className="bg-[#141C10] p-5 rounded-3xl border border-[var(--node-accent)] space-y-3 animate-in fade-in duration-200">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-[var(--node-accent)]">
                <CheckCircle2 className="w-5 h-5" />
                <h3 className="font-display font-bold text-sm text-[#FAF6ED]">Optimización Completada con Éxito</h3>
              </div>
              <span className="px-2.5 py-0.5 rounded-full bg-[#2E3A14] text-[var(--node-accent)] font-mono text-xs font-bold border border-[#7FA028]">
                -{results.percentSaved}%
              </span>
            </div>
            <div className="grid grid-cols-3 gap-3 text-xs font-mono">
              <div className="bg-[#181B14] p-3 rounded-2xl border border-[#2E3326]">
                <span className="text-[10px] text-[#787D6B] block">Antes</span>
                <span className="font-bold text-[#FAF6ED]">{formatSize(results.totalOriginal)}</span>
              </div>
              <div className="bg-[#181B14] p-3 rounded-2xl border border-[#2E3326]">
                <span className="text-[10px] text-[#787D6B] block">Después</span>
                <span className="font-bold text-[var(--node-accent)]">{formatSize(results.totalOptimized)}</span>
              </div>
              <div className="bg-[#181B14] p-3 rounded-2xl border border-[#2E3326]">
                <span className="text-[10px] text-[#787D6B] block">Espacio Liberado</span>
                <span className="font-bold text-emerald-400">{formatSize(results.bytesSaved)}</span>
              </div>
            </div>
          </div>
        )}

        {/* Target Files List */}
        <div className="bg-[#181B14] p-5 rounded-3xl border border-[#2E3326] space-y-4">
          <div className="flex items-center justify-between border-b border-[#2E3326] pb-3">
            <div className="text-xs font-bold text-[#FAF6ED] font-mono uppercase tracking-wider">
              Archivos en Cola ({targetFiles.length})
            </div>
            <span className="text-xs font-mono text-[#787D6B]">
              Total actual: <strong className="text-[#FAF6ED]">{formatSize(totalOriginalSize)}</strong>
            </span>
          </div>

          <div className="space-y-2 max-h-[480px] overflow-y-auto pr-1">
            {targetFiles.map((f, idx) => (
              <div key={idx} className="flex items-center justify-between p-3 rounded-2xl bg-[#141C10] border border-[#2E3A24]">
                <div className="flex items-center gap-3 truncate">
                  <span className="w-6 h-6 rounded-lg bg-[#22261C] text-[#787D6B] font-mono text-[10px] flex items-center justify-center font-bold">
                    {idx + 1}
                  </span>
                  <span className="text-xs font-mono text-[#FAF6ED] truncate">{f.name}</span>
                </div>
                <span className="text-xs font-mono text-[#787D6B]">{formatSize(f.size)}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
