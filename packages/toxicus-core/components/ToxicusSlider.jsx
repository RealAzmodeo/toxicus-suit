import React from 'react';

/**
 * Toxicus Slim/Track Slider with Side Badge (Dark Vintage Lab)
 * Strictly follows ComfyUI Toxicus Toolkit rules:
 * - Row 1: Label in #787D6B uppercase
 * - Row 2: Track rail filled with flat #7FA028 Toxic Arsenic + Side Badge with monospace numeric display
 */
export default function ToxicusSlider({
  label,
  value,
  min = 0,
  max = 100,
  step = 1,
  unit = '',
  onChange,
  className = ''
}) {
  const percentage = Math.max(0, Math.min(100, ((value - min) / (max - min)) * 100));

  return (
    <div className={`space-y-1.5 ${className}`}>
      {label && (
        <div className="flex justify-between items-center text-[11px] font-mono text-[#787D6B] uppercase tracking-wider font-bold">
          <span>{label}</span>
        </div>
      )}
      <div className="flex items-center gap-3">
        <div className="relative flex-1 h-6 bg-[#141C10] border border-[#2E3A24] rounded-lg overflow-hidden flex items-center px-1">
          {/* Fill Track */}
          <div
            className="absolute top-0 left-0 bottom-0 bg-[#7FA028] opacity-35 pointer-events-none transition-all duration-75"
            style={{ width: `${percentage}%` }}
          />
          {/* Native Range Input for accessibility & smooth drag */}
          <input
            type="range"
            min={min}
            max={max}
            step={step}
            value={value}
            onChange={(e) => onChange(Number(e.target.value))}
            className="w-full relative z-10 opacity-0 cursor-ew-resize h-full"
          />
          {/* Track handle indicator */}
          <div
            className="absolute top-1 bottom-1 w-2 bg-[#FAF6ED] rounded-sm pointer-events-none shadow-md transition-all duration-75"
            style={{ left: `calc(${percentage}% - 4px)` }}
          />
        </div>

        {/* Side Badge Monospace Box */}
        <div className="h-6 min-w-[54px] bg-[#1F2718] border border-[#364528] rounded-lg flex items-center justify-center px-2 shrink-0">
          <span className="font-mono text-xs font-bold text-[#A6C758]">
            {value}{unit}
          </span>
        </div>
      </div>
    </div>
  );
}
