import React from 'react';

/**
 * Segmented Switch Component (Dark Vintage Lab)
 * Strictly follows ComfyUI Toxicus Toolkit rules:
 * - Inactive: #22261C with #787D6B text
 * - Active: Flat Toxic Arsenic (#7FA028) with bold dark text (#0E1206)
 */
export default function ToxicusSegmentedSwitch({ options, activeValue, onChange, className = '' }) {
  return (
    <div className={`inline-flex items-center bg-[#11180E] border border-[#2E3326] p-1 rounded-xl gap-1 ${className}`}>
      {options.map((opt) => {
        const isActive = activeValue === opt.value;
        return (
          <button
            key={opt.value}
            type="button"
            onClick={() => onChange(opt.value)}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              isActive
                ? 'bg-[#7FA028] text-[#0E1206] shadow-sm'
                : 'bg-[#22261C] text-[#787D6B] hover:text-[#FAF6ED] hover:bg-[#2A3022]'
            }`}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}
