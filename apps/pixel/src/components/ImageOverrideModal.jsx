import React, { useState, useEffect } from 'react';
import { X, Sliders, Check, Sparkles } from 'lucide-react';
import ToxicusSlider from '../../../../packages/toxicus-core/components/ToxicusSlider';
import ToxicusToggle from '../../../../packages/toxicus-core/components/ToxicusToggle';
import ToxicusSegmentedSwitch from '../../../../packages/toxicus-core/components/ToxicusSegmentedSwitch';

export default function ImageOverrideModal({
  isOpen,
  onClose,
  file,
  currentOverride = {},
  onSave
}) {
  const [override, setOverride] = useState({
    enabled: true,
    quality: 80,
    format: 'original',
    compressionType: 'lossy',
    enableResize: false,
    width: 1920,
    height: 1080,
    fit: 'inside',
    anchor: 'center',
    ...currentOverride
  });

  useEffect(() => {
    if (currentOverride) setOverride({ enabled: true, ...currentOverride });
  }, [currentOverride]);

  if (!isOpen || !file) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-black/80 backdrop-blur-md animate-in fade-in duration-200" onClick={onClose} />

      <div className="relative w-full max-w-lg bg-[#181B14] border border-[#2E3326] rounded-3xl shadow-2xl overflow-hidden z-10 flex flex-col">
        {/* Header */}
        <div className="px-6 py-4 bg-[#141C10] border-b border-[#2E3326] flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-[#22261C] border border-[#2E3326] text-[#7FA028]">
              <Sliders className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-extrabold text-[#FAF6ED]">Ajuste Individual (Override)</h3>
              <p className="text-[11px] text-[#787D6B] font-mono truncate max-w-xs">{file.fileName || file.name}</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg text-[#787D6B] hover:text-[#FAF6ED] hover:bg-[#22261C] cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-4 max-h-[75vh] overflow-y-auto">
          {/* Quality Slider */}
          <ToxicusSlider
            label="Calidad Específica"
            value={override.quality}
            min={10}
            max={100}
            step={1}
            unit="%"
            onChange={(val) => setOverride({ ...override, quality: val })}
          />

          {/* Format */}
          <div>
            <label className="text-[11px] font-mono text-[#787D6B] uppercase font-bold block mb-2">Formato Específico</label>
            <ToxicusSegmentedSwitch
              options={[
                { label: 'Original', value: 'original' },
                { label: 'WebP', value: 'webp' },
                { label: 'JPEG', value: 'jpeg' },
                { label: 'PNG', value: 'png' },
                { label: 'AVIF', value: 'avif' }
              ]}
              activeValue={override.format}
              onChange={(val) => setOverride({ ...override, format: val })}
              className="w-full flex justify-between"
            />
          </div>

          {/* Custom Resize */}
          <div className="pt-3 border-t border-[#2E3326] space-y-3">
            <ToxicusToggle
              label="Redimensionar esta imagen"
              description="Aplica un tamaño o recorte personalizado solo a este archivo"
              enabled={override.enableResize}
              onChange={(val) => setOverride({ ...override, enableResize: val })}
            />

            {override.enableResize && (
              <div className="grid grid-cols-2 gap-3 pt-2">
                <div>
                  <span className="text-[10px] font-mono text-[#787D6B] uppercase font-bold block mb-1">Ancho (px)</span>
                  <input
                    type="number"
                    value={override.width}
                    onChange={(e) => setOverride({ ...override, width: parseInt(e.target.value) || 0 })}
                    className="w-full bg-[#141C10] border border-[#2E3A24] text-[#FAF6ED] text-xs font-mono rounded-xl px-3 py-2"
                  />
                </div>
                <div>
                  <span className="text-[10px] font-mono text-[#787D6B] uppercase font-bold block mb-1">Alto (px)</span>
                  <input
                    type="number"
                    value={override.height}
                    onChange={(e) => setOverride({ ...override, height: parseInt(e.target.value) || 0 })}
                    className="w-full bg-[#141C10] border border-[#2E3A24] text-[#FAF6ED] text-xs font-mono rounded-xl px-3 py-2"
                  />
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-[#141C10] border-t border-[#2E3326] flex items-center justify-end gap-3">
          <button
            onClick={() => {
              if (onSave) onSave(null); // Clear override
              onClose();
            }}
            className="px-4 py-2 rounded-xl text-xs text-[#787D6B] hover:text-[#FAF6ED] cursor-pointer"
          >
            Restablecer a Global
          </button>
          <button
            onClick={() => {
              if (onSave) onSave(override);
              onClose();
            }}
            className="px-5 py-2.5 rounded-xl bg-[#7FA028] text-[#0E1206] font-extrabold text-xs flex items-center gap-2 hover:bg-[#8EB32D] cursor-pointer shadow-md"
          >
            <Check className="w-4 h-4" />
            <span>Guardar Ajuste Individual</span>
          </button>
        </div>
      </div>
    </div>
  );
}
