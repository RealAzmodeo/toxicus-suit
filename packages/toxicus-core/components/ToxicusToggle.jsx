import React from 'react';

/**
 * Toxicus Toggle Switch (Dark Vintage Lab)
 * - Enabled: #7FA028 with dark handle
 * - Disabled: #1F2718 with olive border
 */
export default function ToxicusToggle({ enabled, onChange, label, description }) {
  return (
    <label className="flex items-center justify-between cursor-pointer group select-none gap-4">
      {(label || description) && (
        <div className="flex flex-col">
          {label && <span className="text-xs font-bold text-[#FAF6ED] group-hover:text-[#7FA028] transition-colors">{label}</span>}
          {description && <span className="text-[11px] text-[#787D6B]">{description}</span>}
        </div>
      )}
      <button
        type="button"
        role="switch"
        aria-checked={enabled}
        onClick={() => onChange(!enabled)}
        className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
          enabled ? 'bg-[#7FA028]' : 'bg-[#1F2718] border-[#364528]'
        }`}
      >
        <span
          className={`pointer-events-none inline-block h-5 w-5 transform rounded-full shadow-lg ring-0 transition duration-200 ease-in-out ${
            enabled ? 'translate-x-5 bg-[#0E1206]' : 'translate-x-0 bg-[#787D6B]'
          }`}
        />
      </button>
    </label>
  );
}
