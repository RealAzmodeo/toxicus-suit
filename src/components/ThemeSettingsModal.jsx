import React, { useState, useEffect } from 'react';
import { Settings, X, RotateCcw, Check, Palette, Sparkles } from 'lucide-react';

export const TOXICUS_PALETTES = [
  { label: "Toxic Arsenic", color: "#7FA028", isOriginal: true, desc: "Laboratorio Oficial Toxicus" },
  { label: "Oxidized Crimson", color: "#B84335", isOriginal: false, desc: "Rojo Óxido Destructivo" },
  { label: "Rusty Amber", color: "#C66B27", isOriginal: false, desc: "Ámbar Envejecido de Modelo" },
  { label: "Warm Ochre", color: "#D99B26", isOriginal: false, desc: "Ocre Cálido de Ajustes" },
  { label: "Apothecary Verdigris", color: "#4B7D7E", isOriginal: false, desc: "Cian Cardenillo de Imagen" },
  { label: "Muted Olive", color: "#748C69", isOriginal: false, desc: "Oliva Atenuado de Texto" },
  { label: "Slate Blue", color: "#5B6673", isOriginal: false, desc: "Azul Pizarra de Máscara" }
];

export const ORIGINAL_ACCENT_COLOR = "#7FA028";
export const GLOBAL_SETTINGS_KEY = "toxicus_toolkit_global_settings";

function channelLuminance(c) {
  const v = c / 255;
  return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
}

export function getRelativeLuminance(hexColor) {
  if (!hexColor || typeof hexColor !== "string") return 0;
  const hex = hexColor.replace("#", "");
  const fullHex = hex.length === 3 ? hex.split("").map(c => c + c).join("") : hex;
  const r = parseInt(fullHex.substring(0, 2), 16) || 0;
  const g = parseInt(fullHex.substring(2, 4), 16) || 0;
  const b = parseInt(fullHex.substring(4, 6), 16) || 0;
  return 0.2126 * channelLuminance(r) + 0.7152 * channelLuminance(g) + 0.0722 * channelLuminance(b);
}

export function getHighContrastTextColor(hexColor) {
  if (!hexColor || typeof hexColor !== "string" || !hexColor.startsWith("#")) return "#0E1206";
  return getRelativeLuminance(hexColor) > 0.183 ? "#0E1206" : "#FAF6ED";
}

export function hexToRgba(hexColor, alpha = 1) {
  if (!hexColor || typeof hexColor !== "string") return `rgba(127, 160, 40, ${alpha})`;
  const hex = hexColor.replace("#", "");
  const fullHex = hex.length === 3 ? hex.split("").map(c => c + c).join("") : hex;
  const r = parseInt(fullHex.substring(0, 2), 16) || 0;
  const g = parseInt(fullHex.substring(2, 4), 16) || 0;
  const b = parseInt(fullHex.substring(4, 6), 16) || 0;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function applyToxicusTheme(accentColor = ORIGINAL_ACCENT_COLOR) {
  if (typeof document === 'undefined') return;
  const accent = accentColor || ORIGINAL_ACCENT_COLOR;
  const darkText = getHighContrastTextColor(accent);
  const badgeBg = hexToRgba(accent, 0.18);
  const root = document.documentElement;

  root.style.setProperty("--toxic-lime", accent);
  root.style.setProperty("--node-accent", accent);
  root.style.setProperty("--node-accent-contrast", darkText);
  root.style.setProperty("--node-accent-ink", accent);
  root.style.setProperty("--control-btn-primary", accent);
  root.style.setProperty("--control-slider-fill", accent);
  root.style.setProperty("--badge-toxic-bg", badgeBg);
  root.style.setProperty("--badge-toxic-border", accent);
  root.style.setProperty("--badge-toxic-text", accent);
}

export default function ThemeSettingsModal({ isOpen, onClose, onNotification }) {
  const [selectedColor, setSelectedColor] = useState(ORIGINAL_ACCENT_COLOR);

  useEffect(() => {
    try {
      const stored = localStorage.getItem(GLOBAL_SETTINGS_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (parsed.accentColor) {
          setSelectedColor(parsed.accentColor);
        }
      }
    } catch (e) {}
  }, [isOpen]);

  if (!isOpen) return null;

  const handleColorChange = (newColor) => {
    setSelectedColor(newColor);
    applyToxicusTheme(newColor);
  };

  const handleSave = () => {
    try {
      localStorage.setItem(GLOBAL_SETTINGS_KEY, JSON.stringify({ accentColor: selectedColor }));
      applyToxicusTheme(selectedColor);
      if (onNotification) onNotification(`Tema visual actualizado a ${selectedColor.toUpperCase()}`, 'success');
      onClose();
    } catch (e) {
      console.error(e);
    }
  };

  const handleReset = () => {
    setSelectedColor(ORIGINAL_ACCENT_COLOR);
    applyToxicusTheme(ORIGINAL_ACCENT_COLOR);
    try {
      localStorage.removeItem(GLOBAL_SETTINGS_KEY);
      if (onNotification) onNotification('Tema restablecido al original Toxic Arsenic (#7FA028)', 'success');
    } catch (e) {}
  };

  const isCurrentDefault = selectedColor.toUpperCase() === ORIGINAL_ACCENT_COLOR.toUpperCase();

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-in fade-in duration-200">
      <div className="relative w-full max-w-lg bg-[#181B14] border border-[#2E3326] rounded-3xl shadow-2xl overflow-hidden flex flex-col">
        {/* Header */}
        <div className="px-6 py-4 bg-[#141C10] border-b border-[#2E3326] flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-[#22261C] border border-[#2E3326] text-[var(--node-accent)]">
              <Palette className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-[#FAF6ED] font-display uppercase tracking-wider">Ajustes de Tema y Color</h3>
              <p className="text-[11px] text-[#787D6B]">Personaliza el color de acento principal de Toxicus Suite</p>
            </div>
          </div>
          <button 
            onClick={onClose}
            className="p-2 rounded-xl text-[#787D6B] hover:text-[#FAF6ED] hover:bg-[#22261C] transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body Content */}
        <div className="p-6 space-y-5 overflow-y-auto max-h-[75vh]">
          {/* Section 1: Color Picker & Custom HEX Input */}
          <div className="space-y-2">
            <label className="block text-xs font-semibold uppercase tracking-wider text-[#787D6B] font-mono">
              Color de Acento Primario
            </label>
            <div className="flex items-center gap-3 bg-[#22261C] border border-[#2E3326] rounded-2xl p-3">
              <input
                type="color"
                value={selectedColor}
                onChange={(e) => handleColorChange(e.target.value)}
                className="w-10 h-10 rounded-xl cursor-pointer bg-transparent border-0 p-0"
              />
              <input
                type="text"
                value={selectedColor.toUpperCase()}
                onChange={(e) => handleColorChange(e.target.value)}
                maxLength={7}
                placeholder="#7FA028"
                className="flex-1 px-3 py-2 rounded-xl bg-[#141C10] border border-[#2E3A24] text-[#FAF6ED] font-mono text-xs font-bold uppercase focus:outline-none focus:border-[var(--node-accent)]"
              />
              <div 
                className="w-8 h-8 rounded-xl border border-[#2E3326] shadow-sm flex items-center justify-center font-bold text-xs"
                style={{ backgroundColor: selectedColor, color: getHighContrastTextColor(selectedColor) }}
              >
                ✓
              </div>
            </div>
          </div>

          {/* Section 2: Official Swatches */}
          <div className="space-y-2">
            <label className="block text-xs font-semibold uppercase tracking-wider text-[#787D6B] font-mono">
              Paletas Oficiales Toxicus (7)
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {TOXICUS_PALETTES.map((swatch) => {
                const isSelected = selectedColor.toLowerCase() === swatch.color.toLowerCase();
                return (
                  <button
                    key={swatch.color}
                    onClick={() => handleColorChange(swatch.color)}
                    className={`p-3 rounded-2xl border text-left flex items-center justify-between transition-all ${
                      isSelected
                        ? 'bg-[#22261C] border-[var(--node-accent)] ring-1 ring-[var(--node-accent)]'
                        : 'bg-[#181B14] border-[#2E3326] hover:bg-[#22261C] hover:border-[#364528]'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <span 
                        className="w-5 h-5 rounded-full border border-black/30 shrink-0" 
                        style={{ backgroundColor: swatch.color }}
                      />
                      <div>
                        <div className="text-xs font-bold text-[#FAF6ED]">
                          {swatch.label} {swatch.isOriginal ? '(Default)' : ''}
                        </div>
                        <div className="text-[10px] text-[#787D6B]">{swatch.desc}</div>
                      </div>
                    </div>
                    {isSelected && (
                      <Check className="w-4 h-4 text-[var(--node-accent)] shrink-0" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Live Preview Card */}
          <div className="p-4 rounded-2xl bg-[#11180E] border border-[#2E3A24] space-y-2">
            <div className="text-[10px] font-mono uppercase tracking-wider text-[#787D6B]">Vista Previa de Elementos Activos:</div>
            <div className="flex flex-wrap items-center gap-2">
              <button 
                className="px-4 py-1.5 rounded-xl font-bold text-xs shadow-sm transition-all"
                style={{ backgroundColor: selectedColor, color: getHighContrastTextColor(selectedColor) }}
              >
                Botón Principal
              </button>
              <span 
                className="px-3 py-1 rounded-full text-xs font-mono font-semibold"
                style={{ backgroundColor: hexToRgba(selectedColor, 0.18), border: `1px solid ${selectedColor}`, color: selectedColor }}
              >
                [TAG ACTIVO]
              </span>
              <button className="px-3 py-1.5 rounded-xl bg-[#1F2718] border border-[#364528] text-[#FAF6ED] text-xs font-medium">
                Botón Secundario
              </button>
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-6 py-4 bg-[#141C10] border-t border-[#2E3326] flex items-center justify-between">
          <button
            onClick={handleReset}
            disabled={isCurrentDefault}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium text-[#787D6B] hover:text-[#FAF6ED] hover:bg-[#22261C] disabled:opacity-30 transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Restablecer a Original</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-medium text-[#787D6B] hover:text-[#FAF6ED] hover:bg-[#22261C] transition-colors"
            >
              Cancelar
            </button>
            <button
              onClick={handleSave}
              className="flex items-center gap-2 px-5 py-2 rounded-xl font-bold text-xs shadow-md transition-all hover:scale-105 active:scale-95"
              style={{ backgroundColor: selectedColor, color: getHighContrastTextColor(selectedColor) }}
            >
              <Check className="w-4 h-4" />
              <span>Guardar Color</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
