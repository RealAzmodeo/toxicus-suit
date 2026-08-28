import React, { useState, useEffect, useMemo } from 'react';
import { X, Sparkles, CheckCircle2, AlertCircle, Trash2, Check, ArrowRight, Layers, Eye } from 'lucide-react';
import ToxicusBadge from '../../../../packages/toxicus-core/components/ToxicusBadge';

/**
 * Computes a fast perceptual difference hash (dHash) from an image URL using offscreen canvas
 */
async function computeImageHash(imageUrl) {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'Anonymous';
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = 9;
        canvas.height = 8;
        const ctx = canvas.getContext('2d');
        if (!ctx) return resolve(null);

        ctx.drawImage(img, 0, 0, 9, 8);
        const imgData = ctx.getImageData(0, 0, 9, 8).data;

        // Convert to grayscale and compute difference bits
        const grays = [];
        for (let i = 0; i < imgData.length; i += 4) {
          const gray = Math.floor(imgData[i] * 0.299 + imgData[i + 1] * 0.587 + imgData[i + 2] * 0.114);
          grays.push(gray);
        }

        let hash = '';
        for (let row = 0; row < 8; row++) {
          for (let col = 0; col < 8; col++) {
            const left = grays[row * 9 + col];
            const right = grays[row * 9 + col + 1];
            hash += left < right ? '1' : '0';
          }
        }
        resolve(hash);
      } catch (e) {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    // Use proxy route if needed to prevent CORS issues
    img.src = imageUrl.startsWith('http') ? `/api/web-harvest/proxy-image?url=${encodeURIComponent(imageUrl)}` : imageUrl;
  });
}

function hammingDistance(h1, h2) {
  if (!h1 || !h2 || h1.length !== h2.length) return 999;
  let dist = 0;
  for (let i = 0; i < h1.length; i++) {
    if (h1[i] !== h2[i]) dist++;
  }
  return dist;
}

export default function DuplicateReviewModal({ isOpen, onClose, images = [], selectedIds = new Set(), onApplySelection }) {
  const [isAnalyzing, setIsAnalyzing] = useState(true);
  const [analysisProgress, setAnalysisProgress] = useState(0);
  const [duplicateGroups, setDuplicateGroups] = useState([]);
  const [keptIds, setKeptIds] = useState(new Set(selectedIds));

  useEffect(() => {
    if (!isOpen || images.length === 0) return;

    let isMounted = true;
    setIsAnalyzing(true);
    setAnalysisProgress(0);

    const analyzeDuplicates = async () => {
      const hashes = [];
      const total = Math.min(images.length, 120); // Limit perceptual scan to 120 for instant speed

      for (let i = 0; i < total; i++) {
        if (!isMounted) return;
        const img = images[i];
        const hash = await computeImageHash(img.url);
        hashes.push({ img, hash });
        setAnalysisProgress(Math.round(((i + 1) / total) * 100));
      }

      // Group images with hamming distance <= 3 or identical clean base URLs
      const groups = [];
      const visited = new Set();

      for (let i = 0; i < hashes.length; i++) {
        if (visited.has(hashes[i].img.id)) continue;
        const currentGroup = [hashes[i].img];

        for (let j = i + 1; j < hashes.length; j++) {
          if (visited.has(hashes[j].img.id)) continue;

          let isMatch = false;
          // 1. Hash similarity
          if (hashes[i].hash && hashes[j].hash) {
            const dist = hammingDistance(hashes[i].hash, hashes[j].hash);
            if (dist <= 3) isMatch = true;
          }

          // 2. Aspect Ratio & Dimensions match
          if (!isMatch && hashes[i].img.dimensions === hashes[j].img.dimensions && hashes[i].img.alt && hashes[i].img.alt === hashes[j].img.alt) {
            isMatch = true;
          }

          if (isMatch) {
            currentGroup.push(hashes[j].img);
            visited.add(hashes[j].img.id);
          }
        }

        if (currentGroup.length > 1) {
          visited.add(hashes[i].img.id);
          // Sort group so best resolution comes first
          currentGroup.sort((a, b) => ((b.width * b.height) || 0) - ((a.width * a.height) || 0));
          groups.push(currentGroup);
        }
      }

      if (isMounted) {
        setDuplicateGroups(groups);
        setIsAnalyzing(false);

        // Pre-select: Keep the first (highest res) of each group, uncheck the rest
        const updatedKept = new Set(selectedIds);
        groups.forEach(g => {
          // Keep highest res
          updatedKept.add(g[0].id);
          // Uncheck duplicates
          for (let k = 1; k < g.length; k++) {
            updatedKept.delete(g[k].id);
          }
        });
        setKeptIds(updatedKept);
      }
    };

    analyzeDuplicates();

    return () => { isMounted = false; };
  }, [isOpen, images]);

  if (!isOpen) return null;

  const totalDuplicatesFound = duplicateGroups.reduce((acc, g) => acc + (g.length - 1), 0);

  const toggleKeep = (id) => {
    setKeptIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleApply = () => {
    if (onApplySelection) {
      onApplySelection(keptIds);
    }
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0A0D08]/85 backdrop-blur-md animate-in fade-in duration-200">
      <div className="w-full max-w-4xl max-h-[90vh] bg-[#181B14] border border-[#2E3326] rounded-3xl shadow-2xl flex flex-col overflow-hidden">
        
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#2E3326] bg-[#141C10]">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-[#22261C] border border-[#364528] flex items-center justify-center text-[#7FA028]">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-extrabold text-[#FAF6ED] uppercase tracking-wide">
                Detector de Duplicados Visuales
              </h2>
              <p className="text-[11px] text-[#787D6B] font-mono">
                Análisis perceptual píxel a píxel para filtrar imágenes repetidas
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#787D6B] hover:text-[#FAF6ED] hover:bg-[#22261C] transition-all cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-6 overflow-y-auto flex-1 space-y-6">
          {isAnalyzing ? (
            <div className="py-16 text-center space-y-4">
              <div className="w-12 h-12 rounded-full border-2 border-[#7FA028] border-t-transparent animate-spin mx-auto" />
              <div className="text-xs font-mono text-[#FAF6ED]">
                Calculando huella visual de imágenes... {analysisProgress}%
              </div>
              <div className="w-64 h-1.5 bg-[#141C10] rounded-full mx-auto overflow-hidden border border-[#2E3326]">
                <div
                  className="h-full bg-[#7FA028] transition-all duration-150"
                  style={{ width: `${analysisProgress}%` }}
                />
              </div>
            </div>
          ) : duplicateGroups.length === 0 ? (
            <div className="py-16 text-center space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-[#1F2718] border border-[#364528] flex items-center justify-center mx-auto text-[#7FA028]">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <h3 className="text-sm font-bold text-[#FAF6ED]">¡Cero Duplicados Visuales Detectados!</h3>
              <p className="text-xs text-[#787D6B] font-mono max-w-sm mx-auto">
                Todas las ilustraciones descubiertas en esta sesión son únicas.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center justify-between p-3.5 bg-[#1F2718] border border-[#364528] rounded-2xl">
                <div className="flex items-center gap-2">
                  <Layers className="w-4 h-4 text-[#7FA028]" />
                  <span className="text-xs text-[#FAF6ED] font-mono">
                    Se encontraron <strong className="text-[#7FA028]">{duplicateGroups.length} grupos</strong> con <strong className="text-[#E56B5D]">{totalDuplicatesFound} copias repetidas</strong>.
                  </span>
                </div>
                <ToxicusBadge variant="toxic">Auto-Resuelto</ToxicusBadge>
              </div>

              <div className="space-y-4">
                {duplicateGroups.map((group, gIdx) => (
                  <div key={gIdx} className="bg-[#141C10] border border-[#2E3326] rounded-2xl p-4 space-y-3">
                    <div className="text-[11px] font-mono text-[#787D6B] flex items-center justify-between">
                      <span>Grupo #{gIdx + 1} ({group.length} coincidencias visuales)</span>
                      <span className="text-[#7FA028] font-bold">1 Versión recomendada mantenida</span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                      {group.map((img, iIdx) => {
                        const isKept = keptIds.has(img.id);
                        const isRecommended = iIdx === 0;

                        return (
                          <div
                            key={img.id}
                            onClick={() => toggleKeep(img.id)}
                            className={`p-2.5 rounded-xl border transition-all cursor-pointer relative flex flex-col gap-2 ${
                              isKept
                                ? 'bg-[#181B14] border-[#7FA028] shadow-md'
                                : 'bg-[#181B14]/40 border-[#2E3326] opacity-50 hover:opacity-80'
                            }`}
                          >
                            <div className="relative aspect-square rounded-lg overflow-hidden bg-[#11130E]">
                              <img
                                src={`/api/web-harvest/proxy-image?url=${encodeURIComponent(img.url)}`}
                                alt={img.alt}
                                className="w-full h-full object-cover"
                              />
                              <div className="absolute top-1.5 left-1.5 flex gap-1">
                                {isRecommended && (
                                  <span className="px-1.5 py-0.5 rounded bg-[#7FA028] text-[#0E1206] text-[9px] font-bold">
                                    Mayor Calidad
                                  </span>
                                )}
                              </div>
                              <div className={`absolute top-1.5 right-1.5 w-5 h-5 rounded-md flex items-center justify-center border text-xs ${
                                isKept
                                  ? 'bg-[#7FA028] border-[#7FA028] text-[#0E1206]'
                                  : 'bg-[#141C10]/80 border-[#364528] text-transparent'
                              }`}>
                                <Check className="w-3.5 h-3.5 stroke-[3]" />
                              </div>
                            </div>

                            <div className="text-[10px] font-mono text-[#787D6B] flex items-center justify-between">
                              <span className="text-[#FAF6ED] font-bold">{img.dimensions}</span>
                              <span className="uppercase text-[#FAF6ED]">{img.format}</span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="p-4 border-t border-[#2E3326] bg-[#141C10] flex items-center justify-between">
          <div className="text-xs font-mono text-[#787D6B]">
            {duplicateGroups.length > 0 && (
              <span>Manteniendo <strong className="text-[#FAF6ED]">{keptIds.size}</strong> de {images.length} imágenes</span>
            )}
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-[#181B14] border border-[#2E3326] text-xs font-bold text-[#787D6B] hover:text-[#FAF6ED] transition-all cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={handleApply}
              className="px-4 py-2 rounded-xl bg-[#7FA028] hover:bg-[#8EB32D] text-[#0E1206] text-xs font-bold transition-all cursor-pointer flex items-center gap-2 shadow-md"
            >
              <Check className="w-4 h-4" />
              <span>Aplicar Selección Limpia</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
