import React, { useState, useRef, useEffect } from 'react';
import { X, Grid, Check, RotateCcw, Sparkles, Layers } from 'lucide-react';
import ToxicusBadge from '../../../../packages/toxicus-core/components/ToxicusBadge';

export default function NineSliceModal({
  isOpen,
  onClose,
  filePath,
  fileName,
  initialBorders = { top: 10, right: 10, bottom: 10, left: 10 },
  onSave
}) {
  const [borders, setBorders] = useState(initialBorders);
  const [imageSize, setImageSize] = useState({ width: 0, height: 0 });
  const [displaySize, setDisplaySize] = useState({ width: 0, height: 0 });
  const containerRef = useRef(null);
  const imgRef = useRef(null);
  const draggingRef = useRef(null);

  useEffect(() => {
    if (initialBorders) setBorders(initialBorders);
  }, [initialBorders]);

  const onImageLoad = (e) => {
    const img = e.currentTarget;
    setImageSize({ width: img.naturalWidth, height: img.naturalHeight });
    setDisplaySize({ width: img.width, height: img.height });
  };

  const getScale = () => {
    if (imageSize.width === 0) return 1;
    return displaySize.width / imageSize.width;
  };

  const handleMouseDown = (side, e) => {
    e.preventDefault();
    e.stopPropagation();
    draggingRef.current = side;
  };

  const handleMouseMove = (e) => {
    if (!draggingRef.current || !containerRef.current || !imgRef.current) return;
    const rect = imgRef.current.getBoundingClientRect();
    const scale = getScale();

    const relX = Math.max(0, Math.min(e.clientX - rect.left, rect.width));
    const relY = Math.max(0, Math.min(e.clientY - rect.top, rect.height));

    const texX = Math.round(relX / scale);
    const texY = Math.round(relY / scale);
    const texW = imageSize.width;
    const texH = imageSize.height;

    setBorders(prev => {
      const next = { ...prev };
      if (draggingRef.current === 'left') {
        next.left = Math.max(0, Math.min(texX, texW - prev.right));
      } else if (draggingRef.current === 'right') {
        next.right = Math.max(0, Math.min(texW - texX, texW - prev.left));
      } else if (draggingRef.current === 'top') {
        next.top = Math.max(0, Math.min(texY, texH - prev.bottom));
      } else if (draggingRef.current === 'bottom') {
        next.bottom = Math.max(0, Math.min(texH - texY, texH - prev.top));
      }
      return next;
    });
  };

  const handleMouseUp = () => {
    draggingRef.current = null;
  };

  useEffect(() => {
    window.addEventListener('mouseup', handleMouseUp);
    return () => window.removeEventListener('mouseup', handleMouseUp);
  }, []);

  if (!isOpen) return null;

  const imgUrl = `/api/view-image?path=${encodeURIComponent(filePath)}`;
  const scale = getScale();

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-black/85 backdrop-blur-md animate-in fade-in duration-200" onClick={onClose} />

      <div className="relative w-full max-w-3xl bg-[#181B14] border border-[#2E3326] rounded-3xl shadow-2xl overflow-hidden z-10 flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="px-6 py-4 bg-[#141C10] border-b border-[#2E3326] flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-[#22261C] border border-[#2E3326] text-[#7FA028]">
              <Grid className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-extrabold text-[#FAF6ED]">Editor 9-Slice (Bordes de Sprites)</h3>
              <p className="text-[11px] text-[#787D6B] font-mono">
                {fileName} ({imageSize.width}x{imageSize.height}px)
              </p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg text-[#787D6B] hover:text-[#FAF6ED] hover:bg-[#22261C] cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Visual Canvas */}
        <div
          ref={containerRef}
          onMouseMove={handleMouseMove}
          className="p-6 bg-[#11180E] flex-1 flex items-center justify-center relative select-none overflow-hidden"
        >
          <div className="relative inline-block border border-[#2E3326] rounded-xl overflow-hidden bg-[#141C10] shadow-inner">
            <img
              ref={imgRef}
              src={imgUrl}
              alt={fileName}
              onLoad={onImageLoad}
              className="max-h-[340px] max-w-full object-contain block pointer-events-none"
            />

            {/* Draggable Guide Lines */}
            {imageSize.width > 0 && (
              <>
                {/* Left Line */}
                <div
                  onMouseDown={(e) => handleMouseDown('left', e)}
                  style={{ left: `${borders.left * scale}px` }}
                  className="absolute top-0 bottom-0 w-1.5 -ml-0.5 bg-[#7FA028] hover:bg-[#A6C758] cursor-ew-resize z-20"
                />
                {/* Right Line */}
                <div
                  onMouseDown={(e) => handleMouseDown('right', e)}
                  style={{ right: `${borders.right * scale}px` }}
                  className="absolute top-0 bottom-0 w-1.5 -mr-0.5 bg-[#7FA028] hover:bg-[#A6C758] cursor-ew-resize z-20"
                />
                {/* Top Line */}
                <div
                  onMouseDown={(e) => handleMouseDown('top', e)}
                  style={{ top: `${borders.top * scale}px` }}
                  className="absolute left-0 right-0 h-1.5 -mt-0.5 bg-[#7FA028] hover:bg-[#A6C758] cursor-ns-resize z-20"
                />
                {/* Bottom Line */}
                <div
                  onMouseDown={(e) => handleMouseDown('bottom', e)}
                  style={{ bottom: `${borders.bottom * scale}px` }}
                  className="absolute left-0 right-0 h-1.5 -mb-0.5 bg-[#7FA028] hover:bg-[#A6C758] cursor-ns-resize z-20"
                />
              </>
            )}
          </div>
        </div>

        {/* Controls Footer */}
        <div className="px-6 py-4 bg-[#141C10] border-t border-[#2E3326] flex items-center justify-between gap-4">
          <div className="grid grid-cols-4 gap-2 text-xs font-mono">
            <div>
              <span className="text-[#787D6B] block text-[10px]">TOP</span>
              <input
                type="number"
                value={borders.top}
                onChange={(e) => setBorders({ ...borders, top: Math.max(0, parseInt(e.target.value) || 0) })}
                className="w-16 bg-[#181B14] border border-[#2E3A24] text-[#FAF6ED] px-2 py-1 rounded-lg text-center"
              />
            </div>
            <div>
              <span className="text-[#787D6B] block text-[10px]">RIGHT</span>
              <input
                type="number"
                value={borders.right}
                onChange={(e) => setBorders({ ...borders, right: Math.max(0, parseInt(e.target.value) || 0) })}
                className="w-16 bg-[#181B14] border border-[#2E3A24] text-[#FAF6ED] px-2 py-1 rounded-lg text-center"
              />
            </div>
            <div>
              <span className="text-[#787D6B] block text-[10px]">BOTTOM</span>
              <input
                type="number"
                value={borders.bottom}
                onChange={(e) => setBorders({ ...borders, bottom: Math.max(0, parseInt(e.target.value) || 0) })}
                className="w-16 bg-[#181B14] border border-[#2E3A24] text-[#FAF6ED] px-2 py-1 rounded-lg text-center"
              />
            </div>
            <div>
              <span className="text-[#787D6B] block text-[10px]">LEFT</span>
              <input
                type="number"
                value={borders.left}
                onChange={(e) => setBorders({ ...borders, left: Math.max(0, parseInt(e.target.value) || 0) })}
                className="w-16 bg-[#181B14] border border-[#2E3A24] text-[#FAF6ED] px-2 py-1 rounded-lg text-center"
              />
            </div>
          </div>

          <button
            onClick={() => {
              if (onSave) onSave(borders);
              onClose();
            }}
            className="px-6 py-2.5 rounded-xl bg-[#7FA028] text-[#0E1206] font-extrabold text-xs flex items-center gap-2 hover:bg-[#8EB32D] cursor-pointer shadow-lg"
          >
            <Check className="w-4 h-4" />
            <span>Guardar Bordes 9-Slice</span>
          </button>
        </div>
      </div>
    </div>
  );
}
