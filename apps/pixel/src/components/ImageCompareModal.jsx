import React, { useState, useRef, useEffect } from 'react';
import { X, ZoomIn, ZoomOut, Maximize2, Split, Eye } from 'lucide-react';
import ToxicusBadge from '../../../../packages/toxicus-core/components/ToxicusBadge';

export default function ImageCompareModal({
  isOpen,
  onClose,
  originalPath,
  compressedPath,
  originalSize,
  compressedSize,
  fileName
}) {
  const [sliderPos, setSliderPos] = useState(50);
  const [isDragging, setIsDragging] = useState(false);
  const [zoom, setZoom] = useState(1);
  const containerRef = useRef(null);

  const formatSize = (bytes) => {
    if (!bytes) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const savedPercent = originalSize && compressedSize
    ? Math.round(((originalSize - compressedSize) / originalSize) * 100)
    : 0;

  const handleMove = (clientX) => {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const x = clientX - rect.left;
    const pct = Math.max(0, Math.min(100, (x / rect.width) * 100));
    setSliderPos(pct);
  };

  useEffect(() => {
    const handleGlobalMouseMove = (e) => {
      if (isDragging) handleMove(e.clientX);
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

  if (!isOpen) return null;

  const origUrl = `/api/view-image?path=${encodeURIComponent(originalPath)}`;
  const compUrl = `/api/view-image?path=${encodeURIComponent(compressedPath)}`;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-black/85 backdrop-blur-md animate-in fade-in duration-200" onClick={onClose} />

      <div className="relative w-full max-w-4xl bg-[#181B14] border border-[#2E3326] rounded-3xl shadow-2xl overflow-hidden z-10 flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="px-6 py-4 bg-[#141C10] border-b border-[#2E3326] flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-[#22261C] border border-[#2E3326] text-[#7FA028]">
              <Split className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-extrabold text-[#FAF6ED]">{fileName || 'Comparador Visual Antes / Después'}</h3>
              <div className="flex items-center gap-2 text-[11px] font-mono mt-0.5">
                <span className="text-[#787D6B]">Original: {formatSize(originalSize)}</span>
                <span className="text-[#787D6B]">→</span>
                <span className="text-[#A6C758] font-bold">Optimizado: {formatSize(compressedSize)}</span>
                <ToxicusBadge variant="toxic">-{savedPercent}%</ToxicusBadge>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setZoom(prev => Math.max(0.5, prev - 0.25))}
              className="p-1.5 rounded-lg bg-[#22261C] border border-[#2E3326] text-[#FAF6ED] hover:border-[#7FA028] text-xs cursor-pointer"
              title="Alejar"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <span className="text-xs font-mono text-[#787D6B] w-12 text-center">{Math.round(zoom * 100)}%</span>
            <button
              onClick={() => setZoom(prev => Math.min(3, prev + 0.25))}
              className="p-1.5 rounded-lg bg-[#22261C] border border-[#2E3326] text-[#FAF6ED] hover:border-[#7FA028] text-xs cursor-pointer"
              title="Acercar"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-[#787D6B] hover:text-[#FAF6ED] hover:bg-[#22261C] transition-colors cursor-pointer ml-2"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Viewport */}
        <div className="p-6 flex-1 overflow-hidden flex items-center justify-center bg-[#11180E]">
          <div
            ref={containerRef}
            onMouseDown={() => setIsDragging(true)}
            onTouchMove={(e) => e.touches[0] && handleMove(e.touches[0].clientX)}
            className="relative w-full h-[450px] rounded-2xl overflow-hidden border border-[#2E3326] bg-[#0E1206] cursor-ew-resize select-none flex items-center justify-center"
          >
            {/* Compressed Image (Bottom Layer) */}
            <div
              className="absolute inset-0 flex items-center justify-center pointer-events-none transition-transform"
              style={{ transform: `scale(${zoom})` }}
            >
              <img
                src={compUrl}
                alt="Optimizado"
                className="max-h-full max-w-full object-contain pointer-events-none"
              />
            </div>

            {/* Original Image (Top Layer, clipped) */}
            <div
              className="absolute inset-0 overflow-hidden pointer-events-none"
              style={{ width: `${sliderPos}%` }}
            >
              <div
                className="absolute inset-0 flex items-center justify-center pointer-events-none transition-transform"
                style={{
                  width: containerRef.current?.clientWidth || '100%',
                  transform: `scale(${zoom})`
                }}
              >
                <img
                  src={origUrl}
                  alt="Original"
                  className="max-h-full max-w-full object-contain pointer-events-none"
                />
              </div>
            </div>

            {/* Split Divider Needle */}
            <div
              className="absolute top-0 bottom-0 w-0.5 bg-[#7FA028] pointer-events-none"
              style={{ left: `${sliderPos}%` }}
            >
              <div className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-7 h-7 rounded-full bg-[#7FA028] text-[#0E1206] flex items-center justify-center shadow-2xl text-[11px] font-bold">
                ↔
              </div>
            </div>

            {/* Badges */}
            <div className="absolute bottom-3 left-3 bg-black/80 px-2.5 py-1 rounded-lg text-[10px] font-mono text-[#FAF6ED] border border-[#2E3326]">
              ORIGINAL ({formatSize(originalSize)})
            </div>
            <div className="absolute bottom-3 right-3 bg-black/80 px-2.5 py-1 rounded-lg text-[10px] font-mono text-[#7FA028] border border-[#7FA028]">
              OPTIMIZADO ({formatSize(compressedSize)})
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
