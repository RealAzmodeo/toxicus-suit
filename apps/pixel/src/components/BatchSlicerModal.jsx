import React, { useState, useEffect, useRef } from 'react';
import { X, Scissors, Layers, Check, RefreshCw, Folder, CheckCircle2, AlertCircle } from 'lucide-react';
import ToxicusBadge from '../../../../packages/toxicus-core/components/ToxicusBadge';

export default function BatchSlicerModal({
  isOpen,
  onClose,
  directory,
  files = [], // array of file objects { name, fileName, absolutePath, size }
  onSuccess
}) {
  const [selectedFileNames, setSelectedFileNames] = useState(new Set());
  const [columns, setColumns] = useState(3);
  const [rows, setRows] = useState(1);
  const [namingMode, setNamingMode] = useState('original'); // 'original' | 'custom'
  const [customPrefix, setCustomPrefix] = useState('');
  const [format, setFormat] = useState('png');

  // Preview state
  const [previewFile, setPreviewFile] = useState(null);
  const [previewDimensions, setPreviewDimensions] = useState({ width: 0, height: 0 });

  // Processing state
  const [isProcessing, setIsProcessing] = useState(false);
  const [progressText, setProgressText] = useState('Listo para iniciar');
  const [executionResults, setExecutionResults] = useState(null);
  const [errorMessage, setErrorMessage] = useState(null);

  // Initialize selected files and preview on open
  useEffect(() => {
    if (files.length > 0) {
      const names = files.map(f => f.name || f.fileName);
      setSelectedFileNames(new Set(names));
      setPreviewFile(files[0]);
      setExecutionResults(null);
      setErrorMessage(null);
      setProgressText('Listo para iniciar');
    }
  }, [files, isOpen]);

  const toggleFile = (fName) => {
    setSelectedFileNames(prev => {
      const next = new Set(prev);
      if (next.has(fName)) next.delete(fName);
      else next.add(fName);
      return next;
    });
  };

  const onPreviewImageLoad = (e) => {
    const img = e.currentTarget;
    setPreviewDimensions({ width: img.naturalWidth, height: img.naturalHeight });
  };

  const handleExecuteBatch = async () => {
    const targetList = files.filter(f => selectedFileNames.has(f.name || f.fileName));
    if (targetList.length === 0) {
      setErrorMessage('Debes seleccionar al menos una imagen');
      return;
    }

    setIsProcessing(true);
    setErrorMessage(null);
    setProgressText(`Procesando lote de ${targetList.length} imagenes con Sharp...`);

    try {
      const res = await fetch('/api/slice-batch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          directory,
          files: targetList.map(f => f.absolutePath || f.name || f.fileName),
          columns,
          rows,
          namingMode,
          customPrefix,
          format
        })
      });

      const data = await res.json();
      if (res.ok && data.success) {
        setExecutionResults(data);
        setProgressText(`Completado: ${data.totalSlices} piezas generadas a partir de ${data.processedFiles} imagenes`);
        if (onSuccess) onSuccess(data);
      } else {
        setErrorMessage(data.error || 'Error al procesar el seccionado por lote');
      }
    } catch (err) {
      setErrorMessage(`Error de conexion: ${err.message}`);
    } finally {
      setIsProcessing(false);
    }
  };

  if (!isOpen) return null;

  const activeCount = selectedFileNames.size;
  const piecesPerImage = columns * rows;
  const totalEstimatedPieces = activeCount * piecesPerImage;
  const previewUrl = previewFile ? `/api/view-image?path=${encodeURIComponent(previewFile.absolutePath)}` : null;

  return (
    <div className="fixed inset-0 z-50 bg-[#0E1206]/85 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-[#181B14] border border-[#2E3326] w-full max-w-6xl max-h-[92vh] rounded-2xl flex flex-col shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        
        {/* Header */}
        <div className="px-6 py-4 border-b border-[#2E3326] flex items-center justify-between bg-[#141710]">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-[#1F2718] border border-[#364528] text-[#7FA028]">
              <Layers className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-extrabold text-[#FAF6ED] text-base tracking-wide uppercase font-mono">
                  Seccionador por Lote (Batch Slicer)
                </h3>
                <ToxicusBadge variant="arsenic">Sharp Multihilo</ToxicusBadge>
              </div>
              <p className="text-xs text-[#787D6B] font-mono mt-0.5">
                Corta multiples imagenes simultaneamente con la misma regla de cuadricula
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={onClose}
              className="p-1.5 text-[#787D6B] hover:text-[#FAF6ED] hover:bg-[#22261C] rounded-lg transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Modal Layout */}
        <div className="flex-1 flex overflow-hidden">
          
          {/* Left Setup Sidebar */}
          <div className="w-88 border-r border-[#2E3326] bg-[#141710] p-5 flex flex-col gap-4 overflow-y-auto custom-scrollbar shrink-0">
            
            {/* 1. Selected Files Checklist */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between border-b border-[#2E3326] pb-1.5">
                <span className="text-xs font-bold text-[#7FA028] uppercase font-mono tracking-wider">
                  Imagenes en el Lote
                </span>
                <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-[#1F2718] border border-[#364528] text-[#A6C758]">
                  {activeCount} de {files.length}
                </span>
              </div>

              <div className="bg-[#181B14] border border-[#2E3326] rounded-xl p-2 max-h-36 overflow-y-auto custom-scrollbar space-y-1 font-mono text-xs">
                {files.map((file, idx) => {
                  const fName = file.name || file.fileName;
                  const isChecked = selectedFileNames.has(fName);
                  const isCurrentPreview = previewFile && (previewFile.name || previewFile.fileName) === fName;

                  return (
                    <div
                      key={idx}
                      className={`flex items-center justify-between p-1.5 rounded transition-colors ${
                        isCurrentPreview ? 'bg-[#1F2718] border border-[#364528]' : 'hover:bg-[#22261C]'
                      }`}
                    >
                      <label className="flex items-center gap-2 cursor-pointer truncate flex-1">
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => toggleFile(fName)}
                          className="accent-[#7FA028] w-4 h-4 cursor-pointer"
                        />
                        <span className={`truncate text-xs ${isChecked ? 'text-[#FAF6ED] font-bold' : 'text-[#787D6B]'}`}>
                          {fName}
                        </span>
                      </label>
                      <button
                        type="button"
                        onClick={() => setPreviewFile(file)}
                        className="text-[9px] px-1.5 py-0.5 rounded text-[#7FA028] hover:bg-[#2E3A24] cursor-pointer ml-1"
                      >
                        Ver
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* 2. Grid Configuration for Batch */}
            <div className="bg-[#181B14] border border-[#2E3326] p-3 rounded-xl space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-[#FAF6ED]">Cuadricula para el Lote</span>
                <span className="font-mono text-[#7FA028] font-bold text-xs">
                  {columns} cols x {rows} filas ({piecesPerImage} pcs/img)
                </span>
              </div>

              <div className="grid grid-cols-3 gap-1.5 text-[10px] font-mono font-bold">
                <button
                  type="button"
                  onClick={() => { setColumns(3); setRows(1); }}
                  className={`p-1.5 rounded-lg border text-center transition-all cursor-pointer ${
                    columns === 3 && rows === 1
                      ? 'bg-[#1F2718] border-[#7FA028] text-[#FAF6ED]'
                      : 'bg-[#141710] border-[#2E3326] text-[#787D6B] hover:border-[#364528]'
                  }`}
                >
                  1 x 3 (Vert)
                </button>
                <button
                  type="button"
                  onClick={() => { setColumns(3); setRows(3); }}
                  className={`p-1.5 rounded-lg border text-center transition-all cursor-pointer ${
                    columns === 3 && rows === 3
                      ? 'bg-[#1F2718] border-[#7FA028] text-[#FAF6ED]'
                      : 'bg-[#141710] border-[#2E3326] text-[#787D6B] hover:border-[#364528]'
                  }`}
                >
                  3 x 3 (Grid)
                </button>
                <button
                  type="button"
                  onClick={() => { setColumns(2); setRows(2); }}
                  className={`p-1.5 rounded-lg border text-center transition-all cursor-pointer ${
                    columns === 2 && rows === 2
                      ? 'bg-[#1F2718] border-[#7FA028] text-[#FAF6ED]'
                      : 'bg-[#141710] border-[#2E3326] text-[#787D6B] hover:border-[#364528]'
                  }`}
                >
                  2 x 2 (Cuad)
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs font-mono">
                <div className="space-y-1">
                  <span className="text-[#787D6B] text-[10px]">Columnas:</span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setColumns(Math.max(1, columns - 1))}
                      className="w-6 h-6 rounded bg-[#22261C] border border-[#2E3326] hover:border-[#7FA028] font-bold text-center text-[#FAF6ED] cursor-pointer"
                    >
                      -
                    </button>
                    <span className="w-8 text-center text-[#FAF6ED] font-bold">{columns}</span>
                    <button
                      type="button"
                      onClick={() => setColumns(Math.min(10, columns + 1))}
                      className="w-6 h-6 rounded bg-[#22261C] border border-[#2E3326] hover:border-[#7FA028] font-bold text-center text-[#FAF6ED] cursor-pointer"
                    >
                      +
                    </button>
                  </div>
                </div>

                <div className="space-y-1">
                  <span className="text-[#787D6B] text-[10px]">Filas:</span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setRows(Math.max(1, rows - 1))}
                      className="w-6 h-6 rounded bg-[#22261C] border border-[#2E3326] hover:border-[#7FA028] font-bold text-center text-[#FAF6ED] cursor-pointer"
                    >
                      -
                    </button>
                    <span className="w-8 text-center text-[#FAF6ED] font-bold">{rows}</span>
                    <button
                      type="button"
                      onClick={() => setRows(Math.min(10, rows + 1))}
                      className="w-6 h-6 rounded bg-[#22261C] border border-[#2E3326] hover:border-[#7FA028] font-bold text-center text-[#FAF6ED] cursor-pointer"
                    >
                      +
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* 3. Naming Rule for Batch */}
            <div className="space-y-2">
              <label className="text-xs text-[#FAF6ED] font-bold block">
                Regla de Nombres por Lote
              </label>

              <div className="space-y-2 text-xs font-mono">
                <label className="flex items-start gap-2 p-2.5 bg-[#181B14] border border-[#2E3326] rounded-xl cursor-pointer">
                  <input
                    type="radio"
                    name="batchNaming"
                    checked={namingMode === 'original'}
                    onChange={() => setNamingMode('original')}
                    className="accent-[#7FA028] mt-0.5 cursor-pointer"
                  />
                  <div>
                    <div className="text-[#FAF6ED] font-bold">Nombre de cada archivo original</div>
                    <div className="text-[10px] text-[#A6C758] mt-0.5">
                      Ej: [archivo]_01.png, [archivo]_02.png
                    </div>
                  </div>
                </label>

                <label className="flex items-start gap-2 p-2.5 bg-[#181B14] border border-[#2E3326] rounded-xl cursor-pointer">
                  <input
                    type="radio"
                    name="batchNaming"
                    checked={namingMode === 'custom'}
                    onChange={() => setNamingMode('custom')}
                    className="accent-[#7FA028] mt-0.5 cursor-pointer"
                  />
                  <div className="flex-1">
                    <div className="text-[#FAF6ED] font-bold">Prefijo comun personalizado</div>
                    <input
                      type="text"
                      disabled={namingMode !== 'custom'}
                      value={customPrefix}
                      onChange={(e) => setCustomPrefix(e.target.value)}
                      placeholder="Ej: serie_cartas"
                      className="mt-1 w-full bg-[#11130E] border border-[#2E3326] focus:border-[#7FA028] rounded px-2 py-1 text-[10px] text-[#FAF6ED] outline-none disabled:opacity-40"
                    />
                  </div>
                </label>
              </div>
            </div>

            {/* Format selection */}
            <div className="space-y-1.5">
              <label className="text-xs text-[#FAF6ED] font-bold block">
                Formato de Salida
              </label>
              <div className="grid grid-cols-3 gap-1 text-[11px] font-mono">
                {['png', 'webp', 'jpeg'].map((fmt) => (
                  <button
                    key={fmt}
                    type="button"
                    onClick={() => setFormat(fmt)}
                    className={`py-1 rounded-lg border text-center uppercase font-bold transition-all cursor-pointer ${
                      format === fmt
                        ? 'bg-[#1F2718] border-[#7FA028] text-[#7FA028]'
                        : 'bg-[#181B14] border-[#2E3326] text-[#787D6B] hover:border-[#364528]'
                    }`}
                  >
                    {fmt}
                  </button>
                ))}
              </div>
            </div>

            {/* Destination folder */}
            <div className="space-y-1 text-xs font-mono">
              <span className="text-[#FAF6ED] font-bold block">Destino</span>
              <div className="bg-[#181B14] border border-[#2E3326] p-2 rounded-lg text-[10px] text-[#A6C758] flex items-center gap-1.5 truncate">
                <Folder className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">Subcarpeta /slices/ dentro de la carpeta actual</span>
              </div>
            </div>

            {/* Error banner */}
            {errorMessage && (
              <div className="p-2.5 rounded-lg bg-[#2A1715] border border-[#522926] text-[#F28D80] text-xs font-mono flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{errorMessage}</span>
              </div>
            )}

            {/* Big Action Button */}
            <div className="mt-auto pt-2">
              <button
                type="button"
                onClick={handleExecuteBatch}
                disabled={isProcessing || activeCount === 0}
                className="w-full py-3.5 rounded-xl bg-[#7FA028] hover:bg-[#8EB32D] text-[#0E1206] font-extrabold text-xs uppercase tracking-wider transition-all cursor-pointer flex items-center justify-center gap-2 shadow-xl disabled:opacity-50"
              >
                {isProcessing ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>Seccionando Lote...</span>
                  </>
                ) : (
                  <>
                    <Scissors className="w-4 h-4" />
                    <span>Seccionar Lote ({activeCount} Img {'->'} {totalEstimatedPieces} Pcs)</span>
                  </>
                )}
              </button>
            </div>

          </div>

          {/* Right Preview Canvas & Results Log */}
          <div className="flex-1 flex flex-col bg-[#0d0f0b] overflow-hidden">
            
            {/* Top Bar with Preview Switcher */}
            <div className="h-10 border-b border-[#2E3326] bg-[#141710] px-4 flex items-center justify-between text-xs font-mono">
              <div className="flex items-center gap-2">
                <span className="text-[#787D6B]">Muestra en pantalla:</span>
                <span className="text-[#FAF6ED] font-bold">
                  {previewFile ? (previewFile.name || previewFile.fileName) : 'Ninguna'}
                </span>
                {previewDimensions.width > 0 && (
                  <span className="text-[10px] text-[#A6C758]">
                    ({previewDimensions.width} x {previewDimensions.height} px)
                  </span>
                )}
              </div>
              <div className="text-[11px] text-[#787D6B]">
                Corte por imagen: <span className="text-[#7FA028] font-bold">{columns} cols x {rows} filas</span>
              </div>
            </div>

            {/* Center Canvas */}
            <div className="flex-1 p-5 flex items-center justify-center overflow-auto custom-scrollbar relative">
              {previewUrl ? (
                <div className="relative shadow-2xl rounded-lg overflow-hidden border border-[#2E3326] bg-[#181B14] max-w-full max-h-full">
                  <img
                    src={previewUrl}
                    onLoad={onPreviewImageLoad}
                    className="max-w-full max-h-[46vh] object-contain block select-none pointer-events-none"
                    alt="Preview"
                  />

                  {/* Dynamic grid overlay */}
                  <div className="absolute inset-0 pointer-events-none">
                    {Array.from({ length: columns - 1 }).map((_, i) => (
                      <div
                        key={`v-${i}`}
                        className="absolute top-0 bottom-0 border-r-2 border-dashed border-[#7FA028] shadow-sm"
                        style={{ left: `${((i + 1) / columns) * 100}%` }}
                      />
                    ))}
                    {Array.from({ length: rows - 1 }).map((_, i) => (
                      <div
                        key={`h-${i}`}
                        className="absolute left-0 right-0 border-b-2 border-dashed border-[#7FA028] shadow-sm"
                        style={{ top: `${((i + 1) / rows) * 100}%` }}
                      />
                    ))}
                  </div>
                </div>
              ) : (
                <div className="text-[#787D6B] font-mono text-xs">
                  Selecciona una imagen para previsualizar los cortes
                </div>
              )}
            </div>

            {/* Bottom Drawer: Execution Log & Results */}
            <div className="h-56 border-t border-[#2E3326] bg-[#141710] flex flex-col shrink-0">
              <div className="h-8 px-4 border-b border-[#2E3326] flex items-center justify-between text-xs font-mono">
                <span className="font-extrabold text-[#FAF6ED] uppercase tracking-wider text-[11px]">
                  Progreso y Resultados del Lote
                </span>
                <span className="text-[10px] text-[#A6C758] font-bold">{progressText}</span>
              </div>

              <div className="flex-1 p-3 overflow-y-auto custom-scrollbar font-mono text-xs space-y-1.5">
                {executionResults ? (
                  executionResults.fileSummaries?.map((item, idx) => (
                    <div
                      key={idx}
                      className="p-2.5 rounded-lg bg-[#1F2718] border border-[#364528] flex items-center justify-between"
                    >
                      <div className="flex items-center gap-2">
                        <CheckCircle2 className="w-4 h-4 text-[#7FA028]" />
                        <span className="text-[#FAF6ED] font-bold">{item.sourceFile}</span>
                        <span className="text-[10px] text-[#A6C758]">
                          {'->'} Generadas {item.slicesCreated} piezas en /slices/
                        </span>
                      </div>
                      <span className="text-[10px] text-[#7FA028] font-bold">100% OK</span>
                    </div>
                  ))
                ) : (
                  <div className="p-6 text-center text-[#787D6B] text-xs">
                    Pulsa &quot;Seccionar Lote&quot; para iniciar el corte simultaneo de todas las imagenes seleccionadas.
                  </div>
                )}
              </div>
            </div>

          </div>

        </div>

      </div>
    </div>
  );
}
