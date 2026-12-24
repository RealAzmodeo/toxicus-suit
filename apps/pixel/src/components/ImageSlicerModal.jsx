import React, { useState, useRef, useEffect } from 'react';
import { X, Scissors, Check, Folder, RefreshCw, Download, Layers, Grid } from 'lucide-react';
import ToxicusBadge from '../../../../packages/toxicus-core/components/ToxicusBadge';

export default function ImageSlicerModal({
  isOpen,
  onClose,
  filePath,
  fileName,
  onSuccess
}) {
  const [columns, setColumns] = useState(3);
  const [rows, setRows] = useState(1);
  const [baseName, setBaseName] = useState('');
  const [particularNames, setParticularNames] = useState({});
  const [format, setFormat] = useState('png');

  const [imageSize, setImageSize] = useState({ width: 0, height: 0 });
  const [slices, setSlices] = useState([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [feedbackMsg, setFeedbackMsg] = useState(null);

  const imgRef = useRef(null);

  // Initialize when modal opens or file changes
  useEffect(() => {
    if (fileName) {
      const parsedBase = fileName.substring(0, fileName.lastIndexOf('.')) || fileName;
      setBaseName(parsedBase);
      setParticularNames({});
      setColumns(3);
      setRows(1);
      setFeedbackMsg(null);
    }
  }, [fileName, isOpen]);

  const onImageLoad = (e) => {
    const img = e.currentTarget;
    const w = img.naturalWidth;
    const h = img.naturalHeight;
    setImageSize({ width: w, height: h });
    generateSlicesPreview(img, w, h, columns, rows);
  };

  // Re-render slice previews when columns, rows, or format changes
  useEffect(() => {
    if (imgRef.current && imgRef.current.complete && imageSize.width > 0) {
      generateSlicesPreview(imgRef.current, imageSize.width, imageSize.height, columns, rows);
    }
  }, [columns, rows, imageSize]);

  const generateSlicesPreview = (img, imgW, imgH, cols, rws) => {
    const newSlices = [];
    const sliceW = imgW / cols;
    const sliceH = imgH / rws;
    let idx = 1;

    for (let r = 0; r < rws; r++) {
      for (let c = 0; c < cols; c++) {
        const sx = Math.floor(c * sliceW);
        const sy = Math.floor(r * sliceH);
        const sw = Math.floor(sliceW);
        const sh = Math.floor(sliceH);

        const canvas = document.createElement('canvas');
        canvas.width = sw;
        canvas.height = sh;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);

        newSlices.push({
          index: idx,
          row: r + 1,
          col: c + 1,
          width: sw,
          height: sh,
          dataUrl: canvas.toDataURL('image/png')
        });

        idx++;
      }
    }

    setSlices(newSlices);
  };

  const getFinalFileName = (sliceIndex) => {
    const bName = (baseName && baseName.trim()) ? baseName.trim() : 'seccion';
    const custom = particularNames[sliceIndex];
    const ext = format === 'jpeg' ? '.jpg' : format === 'webp' ? '.webp' : '.png';

    if (custom && custom.trim().length > 0) {
      const sanitized = custom.trim().replace(/[\\/:*?"<>|]/g, '_');
      return `${bName}_${sanitized}${ext}`;
    }
    const pad = String(sliceIndex).padStart(2, '0');
    return `${bName}_${pad}${ext}`;
  };

  const handleParticularNameChange = (index, value) => {
    setParticularNames(prev => ({
      ...prev,
      [index]: value
    }));
  };

  // Save single slice via backend
  const handleSaveSingle = async (sliceIndex) => {
    setIsProcessing(true);
    setFeedbackMsg(null);
    try {
      const res = await fetch('/api/slice', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          filePath,
          columns,
          rows,
          baseName,
          particularNames,
          format,
          targetIndex: sliceIndex
        })
      });

      const data = await res.json();
      if (data.success && data.slices?.length > 0) {
        setFeedbackMsg({
          type: 'success',
          text: `Seccion guardada: ${data.slices[0].fileName}`
        });
        if (onSuccess) onSuccess();
      } else {
        setFeedbackMsg({ type: 'error', text: data.error || 'Error al guardar seccion' });
      }
    } catch (err) {
      setFeedbackMsg({ type: 'error', text: err.message });
    } finally {
      setIsProcessing(false);
    }
  };

  // Save all slices via backend
  const handleSaveAll = async () => {
    setIsProcessing(true);
    setFeedbackMsg(null);
    try {
      const res = await fetch('/api/slice', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          filePath,
          columns,
          rows,
          baseName,
          particularNames,
          format
        })
      });

      const data = await res.json();
      if (data.success) {
        setFeedbackMsg({
          type: 'success',
          text: `Se han guardado ${data.count} secciones en: ${data.outputDir}`
        });
        if (onSuccess) onSuccess();
      } else {
        setFeedbackMsg({ type: 'error', text: data.error || 'Error al procesar el seccionado' });
      }
    } catch (err) {
      setFeedbackMsg({ type: 'error', text: err.message });
    } finally {
      setIsProcessing(false);
    }
  };

  if (!isOpen) return null;

  const totalPieces = columns * rows;
  const sliceWEst = imageSize.width > 0 ? Math.round(imageSize.width / columns) : 0;
  const sliceHEst = imageSize.height > 0 ? Math.round(imageSize.height / rows) : 0;
  const imgUrl = `/api/view-image?path=${encodeURIComponent(filePath)}`;

  return (
    <div className="fixed inset-0 z-50 bg-[#0E1206]/85 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-[#181B14] border border-[#2E3326] w-full max-w-6xl max-h-[92vh] rounded-2xl flex flex-col shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        
        {/* Header */}
        <div className="px-6 py-4 border-b border-[#2E3326] flex items-center justify-between bg-[#141710]">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-[#1F2718] border border-[#364528] text-[#7FA028]">
              <Scissors className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-extrabold text-[#FAF6ED] text-base tracking-wide uppercase font-mono">
                  Seccionador de Imagenes
                </h3>
                <ToxicusBadge variant="arsenic">Sharp Precision</ToxicusBadge>
              </div>
              <p className="text-xs text-[#787D6B] font-mono mt-0.5 truncate max-w-md">
                {fileName} ({imageSize.width} x {imageSize.height} px)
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

        {/* Modal Body: Left Controls & Center/Right Layout */}
        <div className="flex-1 flex overflow-hidden">
          
          {/* Controls Column (w-80) */}
          <div className="w-80 border-r border-[#2E3326] bg-[#141710] p-5 flex flex-col gap-4 overflow-y-auto">
            
            {/* Quick presets */}
            <div className="space-y-2">
              <label className="text-xs font-bold text-[#7FA028] uppercase font-mono tracking-wider">
                Preajustes de Cuadricula
              </label>
              <div className="grid grid-cols-3 gap-1.5 text-[11px] font-mono font-bold">
                <button
                  type="button"
                  onClick={() => { setColumns(3); setRows(1); }}
                  className={`p-2 rounded-lg border text-center transition-all cursor-pointer ${
                    columns === 3 && rows === 1
                      ? 'bg-[#1F2718] border-[#7FA028] text-[#FAF6ED]'
                      : 'bg-[#181B14] border-[#2E3326] text-[#787D6B] hover:border-[#364528]'
                  }`}
                >
                  1 x 3 (Vert)
                </button>
                <button
                  type="button"
                  onClick={() => { setColumns(3); setRows(3); }}
                  className={`p-2 rounded-lg border text-center transition-all cursor-pointer ${
                    columns === 3 && rows === 3
                      ? 'bg-[#1F2718] border-[#7FA028] text-[#FAF6ED]'
                      : 'bg-[#181B14] border-[#2E3326] text-[#787D6B] hover:border-[#364528]'
                  }`}
                >
                  3 x 3 (Grid)
                </button>
                <button
                  type="button"
                  onClick={() => { setColumns(2); setRows(2); }}
                  className={`p-2 rounded-lg border text-center transition-all cursor-pointer ${
                    columns === 2 && rows === 2
                      ? 'bg-[#1F2718] border-[#7FA028] text-[#FAF6ED]'
                      : 'bg-[#181B14] border-[#2E3326] text-[#787D6B] hover:border-[#364528]'
                  }`}
                >
                  2 x 2 (Cuad)
                </button>
              </div>
            </div>

            {/* Stepper Columns */}
            <div className="bg-[#181B14] border border-[#2E3326] p-3 rounded-xl space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="text-[#FAF6ED] font-bold">Columnas (Cortes Vert.)</span>
                <span className="font-mono text-[#7FA028] font-extrabold text-sm">{columns}</span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setColumns(Math.max(1, columns - 1))}
                  className="w-7 h-7 rounded bg-[#22261C] border border-[#2E3326] hover:border-[#7FA028] text-sm font-bold flex items-center justify-center cursor-pointer text-[#FAF6ED]"
                >
                  -
                </button>
                <input
                  type="range"
                  min="1"
                  max="10"
                  value={columns}
                  onChange={(e) => setColumns(parseInt(e.target.value) || 1)}
                  className="flex-1 accent-[#7FA028]"
                />
                <button
                  type="button"
                  onClick={() => setColumns(Math.min(10, columns + 1))}
                  className="w-7 h-7 rounded bg-[#22261C] border border-[#2E3326] hover:border-[#7FA028] text-sm font-bold flex items-center justify-center cursor-pointer text-[#FAF6ED]"
                >
                  +
                </button>
              </div>
              <p className="text-[10px] text-[#787D6B] font-mono">Partes iguales a lo ancho.</p>
            </div>

            {/* Stepper Rows */}
            <div className="bg-[#181B14] border border-[#2E3326] p-3 rounded-xl space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="text-[#FAF6ED] font-bold">Filas (Cortes Horiz.)</span>
                <span className="font-mono text-[#7FA028] font-extrabold text-sm">{rows}</span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setRows(Math.max(1, rows - 1))}
                  className="w-7 h-7 rounded bg-[#22261C] border border-[#2E3326] hover:border-[#7FA028] text-sm font-bold flex items-center justify-center cursor-pointer text-[#FAF6ED]"
                >
                  -
                </button>
                <input
                  type="range"
                  min="1"
                  max="10"
                  value={rows}
                  onChange={(e) => setRows(parseInt(e.target.value) || 1)}
                  className="flex-1 accent-[#7FA028]"
                />
                <button
                  type="button"
                  onClick={() => setRows(Math.min(10, rows + 1))}
                  className="w-7 h-7 rounded bg-[#22261C] border border-[#2E3326] hover:border-[#7FA028] text-sm font-bold flex items-center justify-center cursor-pointer text-[#FAF6ED]"
                >
                  +
                </button>
              </div>
              <p className="text-[10px] text-[#787D6B] font-mono">Partes iguales a lo alto.</p>
            </div>

            {/* Base Naming */}
            <div className="space-y-1.5">
              <label className="text-xs text-[#FAF6ED] font-bold block">
                Nombre General (Prefijo Base)
              </label>
              <input
                type="text"
                value={baseName}
                onChange={(e) => setBaseName(e.target.value)}
                placeholder="Ej: zorro, carta_dorso"
                className="w-full bg-[#181B14] border border-[#2E3326] focus:border-[#7FA028] rounded-lg px-3 py-2 text-xs font-mono text-[#FAF6ED] outline-none"
              />
              <p className="text-[10px] text-[#787D6B] font-mono">
                Identificador comun que llevaran todas las piezas.
              </p>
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
                    className={`py-1.5 rounded-lg border text-center uppercase font-bold transition-all cursor-pointer ${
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

            {/* Feedback message */}
            {feedbackMsg && (
              <div
                className={`p-2.5 rounded-lg text-xs font-mono border ${
                  feedbackMsg.type === 'success'
                    ? 'bg-[#1F2718] border-[#364528] text-[#A6C758]'
                    : 'bg-[#2A1715] border-[#522926] text-[#F28D80]'
                }`}
              >
                {feedbackMsg.text}
              </div>
            )}

            {/* Bottom Global Save Button */}
            <div className="mt-auto pt-2">
              <button
                type="button"
                onClick={handleSaveAll}
                disabled={isProcessing}
                className="w-full py-3 rounded-xl bg-[#7FA028] hover:bg-[#8EB32D] text-[#0E1206] font-extrabold text-xs uppercase tracking-wider transition-all cursor-pointer flex items-center justify-center gap-2 shadow-lg disabled:opacity-50"
              >
                {isProcessing ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>Guardando...</span>
                  </>
                ) : (
                  <>
                    <Download className="w-4 h-4" />
                    <span>Guardar Todo en Disco ({totalPieces})</span>
                  </>
                )}
              </button>
            </div>

          </div>

          {/* Center Main View (Image Canvas + Slices Drawer) */}
          <div className="flex-1 flex flex-col bg-[#0d0f0b] overflow-hidden">
            
            {/* Top Info Bar */}
            <div className="h-9 border-b border-[#2E3326] bg-[#141710] px-4 flex items-center justify-between text-xs font-mono text-[#787D6B]">
              <div className="flex items-center gap-3">
                <span className="text-[#FAF6ED] font-bold">{imageSize.width} x {imageSize.height} px</span>
                <span className="text-[#2E3326]">|</span>
                <span>Pieza estimada: ~{sliceWEst} x {sliceHEst} px</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-[#7FA028]"></span>
                <span className="text-[#FAF6ED] font-bold">{totalPieces} Secciones ({columns} cols x {rows} filas)</span>
              </div>
            </div>

            {/* Center Canvas with Grid Overlay */}
            <div className="flex-1 p-5 flex items-center justify-center overflow-auto custom-scrollbar relative">
              <div className="relative shadow-2xl rounded-lg overflow-hidden border border-[#2E3326] bg-[#181B14] max-w-full max-h-full">
                
                <img
                  ref={imgRef}
                  src={imgUrl}
                  onLoad={onImageLoad}
                  className="max-w-full max-h-[46vh] object-contain block select-none pointer-events-none"
                  alt={fileName}
                />

                {/* Grid Overlay Lines */}
                <div className="absolute inset-0 pointer-events-none">
                  {/* Vertical lines */}
                  {Array.from({ length: columns - 1 }).map((_, i) => (
                    <div
                      key={`v-${i}`}
                      className="absolute top-0 bottom-0 border-r-2 border-dashed border-[#7FA028] shadow-sm"
                      style={{ left: `${((i + 1) / columns) * 100}%` }}
                    />
                  ))}

                  {/* Horizontal lines */}
                  {Array.from({ length: rows - 1 }).map((_, i) => (
                    <div
                      key={`h-${i}`}
                      className="absolute left-0 right-0 border-b-2 border-dashed border-[#7FA028] shadow-sm"
                      style={{ top: `${((i + 1) / rows) * 100}%` }}
                    />
                  ))}

                  {/* Cell number tags */}
                  {slices.map((slice) => (
                    <div
                      key={`badge-${slice.index}`}
                      className="absolute text-[9px] font-mono font-bold bg-[#141710]/85 text-[#A6C758] border border-[#364528] rounded px-1 py-0.5"
                      style={{
                        left: `calc(${((slice.col - 1) / columns) * 100}% + 6px)`,
                        top: `calc(${((slice.row - 1) / rows) * 100}% + 6px)`
                      }}
                    >
                      [#{slice.index}]
                    </div>
                  ))}
                </div>

              </div>
            </div>

            {/* Bottom Drawer: Pieces Gallery */}
            <div className="h-60 border-t border-[#2E3326] bg-[#141710] flex flex-col shrink-0">
              <div className="h-8 px-4 border-b border-[#2E3326] flex items-center justify-between text-xs">
                <div className="flex items-center gap-2">
                  <span className="font-extrabold text-[#FAF6ED] uppercase tracking-wider font-mono text-[11px]">
                    Secciones Individuales
                  </span>
                  <span className="px-1.5 py-0.5 rounded text-[10px] font-mono bg-[#1F2718] text-[#7FA028] border border-[#364528]">
                    {slices.length} Piezas
                  </span>
                </div>
                <span className="text-[11px] text-[#787D6B] font-mono">
                  Asigna un nombre particular a cada pieza o guardala individualmente
                </span>
              </div>

              {/* Scrollable pieces list */}
              <div className="flex-1 p-3 flex gap-3 overflow-x-auto custom-scrollbar items-center">
                {slices.map((slice) => {
                  const finalName = getFinalFileName(slice.index);
                  const currentCustom = particularNames[slice.index] || '';

                  return (
                    <div
                      key={slice.index}
                      className="w-52 h-44 bg-[#181B14] border border-[#2E3326] rounded-xl p-2.5 flex flex-col justify-between shrink-0 shadow-md hover:border-[#364528] transition-all"
                    >
                      <div className="flex items-center justify-between pb-1 border-b border-[#22261C]">
                        <span className="text-[10px] font-mono font-bold text-[#7FA028]">
                          Pieza #{slice.index}
                        </span>
                        <span className="text-[9px] font-mono text-[#787D6B]">
                          {slice.width}x{slice.height}px
                        </span>
                      </div>

                      <div className="flex-1 flex items-center justify-center my-1 bg-[#0d0f0b] rounded-lg p-1 overflow-hidden border border-[#22261C]">
                        <img
                          src={slice.dataUrl}
                          className="max-h-16 max-w-full object-contain"
                          alt={`Pieza ${slice.index}`}
                        />
                      </div>

                      <div className="space-y-1">
                        <input
                          type="text"
                          placeholder="Nombre particular (opc.)"
                          value={currentCustom}
                          onChange={(e) => handleParticularNameChange(slice.index, e.target.value)}
                          className="w-full bg-[#11130E] border border-[#2E3326] focus:border-[#7FA028] rounded px-2 py-0.5 text-[10px] font-mono text-[#FAF6ED] outline-none"
                        />
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-[9px] font-mono text-[#A6C758] truncate" title={finalName}>
                            {finalName}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleSaveSingle(slice.index)}
                            disabled={isProcessing}
                            className="px-2 py-0.5 rounded bg-[#1F2718] border border-[#364528] text-[#7FA028] hover:border-[#7FA028] text-[9px] font-mono font-bold cursor-pointer shrink-0 disabled:opacity-50"
                          >
                            Guardar
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

            </div>

          </div>

        </div>

      </div>
    </div>
  );
}
