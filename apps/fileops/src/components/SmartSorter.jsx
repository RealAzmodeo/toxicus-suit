import React, { useState, useMemo } from 'react';
import { FolderTree, ArrowRight, RefreshCw, CheckCircle2, Copy, Move, Folder, Info, Calendar, Bot, Camera, Music } from 'lucide-react';
import ToxicusSegmentedSwitch from '../../../../packages/toxicus-core/components/ToxicusSegmentedSwitch';
import ToxicusBadge from '../../../../packages/toxicus-core/components/ToxicusBadge';

export default function SmartSorter({ files, directory, onSuccess, showToast, onInspectFile }) {
  const [ruleType, setRuleType] = useState('category');
  const [mode, setMode] = useState('move');
  const [conflictResolution, setConflictResolution] = useState('rename');
  const [customTargetSubfolder, setCustomTargetSubfolder] = useState('Organized');
  const [isSorting, setIsSorting] = useState(false);

  const sortingPreview = useMemo(() => {
    return files.map(file => {
      let subDir = 'Other';
      const meta = file.metadata || {};

      if (ruleType === 'category') {
        subDir = file.category || 'Other';
      } else if (ruleType === 'extension') {
        subDir = file.ext ? file.ext.replace('.', '').toUpperCase() : 'NO_EXT';
      } else if (ruleType === 'date') {
        const d = meta.dateTaken ? new Date(meta.dateTaken) : new Date(file.modified || Date.now());
        const yr = d.getFullYear();
        const mo = String(d.getMonth() + 1).padStart(2, '0');
        subDir = `Fechas/${yr}/${mo}`;
      } else if (ruleType === 'camera') {
        if (meta.cameraMake && meta.cameraMake !== 'Unknown Make') {
          subDir = `Camera/${meta.cameraMake}`;
          if (meta.cameraModel && meta.cameraModel !== 'Unknown Model') {
            subDir += `/${meta.cameraModel}`;
          }
        } else {
          subDir = 'Non-Camera';
        }
      } else if (ruleType === 'comfy') {
        if (meta.comfyModel && meta.comfyModel !== 'Not-Comfy') {
          subDir = `ComfyUI/${meta.comfyModel}`;
        } else {
          subDir = 'Standard-Images';
        }
      } else if (ruleType === 'music') {
        if (meta.artist && meta.artist !== 'Unknown Artist') {
          subDir = `Music/${meta.artist}`;
          if (meta.album && meta.album !== 'Unknown Album') {
            subDir += `/${meta.album}`;
          }
        } else {
          subDir = 'Audio-Unsorted';
        }
      }

      return {
        file,
        fileName: file.fileName || file.name,
        targetSubDir: `${customTargetSubfolder}/${subDir}`
      };
    });
  }, [files, ruleType, customTargetSubfolder]);

  const groupedDestinations = useMemo(() => {
    const map = {};
    sortingPreview.forEach(item => {
      if (!map[item.targetSubDir]) map[item.targetSubDir] = [];
      map[item.targetSubDir].push(item);
    });
    return map;
  }, [sortingPreview]);

  const handleApplySort = async () => {
    if (files.length === 0) return;
    setIsSorting(true);

    try {
      const res = await fetch('/api/sort', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          directory,
          files: files.map(f => f.name || f.fileName),
          ruleType,
          mode,
          conflictResolution,
          customTargetSubfolder
        })
      });

      const data = await res.json();
      if (res.ok && data.success) {
        showToast(`¡Se clasificaron ${data.sortedCount} archivos con éxito!`);
        if (onSuccess) onSuccess();
      } else {
        showToast(data.error || 'Error al clasificar archivos.', 'error');
      }
    } catch (err) {
      showToast(`Error: ${err.message}`, 'error');
    } finally {
      setIsSorting(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      {/* Left Column: Rules & Settings */}
      <div className="space-y-4 bg-[#181B14] border border-[#2E3326] p-5 rounded-2xl shadow-xl h-fit">
        <div className="flex items-center gap-2 pb-3 border-b border-[#2E3326]">
          <FolderTree className="w-4 h-4 text-[#7FA028]" />
          <h2 className="text-sm font-extrabold text-[#FAF6ED] uppercase tracking-wide">Criterios de Clasificación PRO</h2>
        </div>

        {/* Rule Type Selector */}
        <div>
          <label className="text-[11px] font-mono text-[#787D6B] uppercase font-bold block mb-2">Clasificar Por</label>
          <div className="grid grid-cols-2 gap-2">
            {[
              { id: 'category', label: 'Categoría', icon: Folder },
              { id: 'extension', label: 'Extensión', icon: FolderTree },
              { id: 'date', label: 'Fecha (Año/Mes)', icon: Calendar },
              { id: 'camera', label: 'Cámara EXIF', icon: Camera },
              { id: 'comfy', label: 'Modelo ComfyUI', icon: Bot },
              { id: 'music', label: 'Música ID3', icon: Music }
            ].map(r => (
              <button
                key={r.id}
                type="button"
                onClick={() => setRuleType(r.id)}
                className={`p-2.5 rounded-xl border text-xs font-bold text-left flex items-center gap-2 transition-all cursor-pointer ${
                  ruleType === r.id
                    ? 'border-[#7FA028] bg-[#22261C] text-[#FAF6ED]'
                    : 'border-[#2E3326] bg-[#141C10] text-[#787D6B] hover:border-[#364528]'
                }`}
              >
                <r.icon className={`w-3.5 h-3.5 ${ruleType === r.id ? 'text-[#7FA028]' : 'text-[#787D6B]'}`} />
                <span>{r.label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Mode */}
        <div>
          <label className="text-[11px] font-mono text-[#787D6B] uppercase font-bold block mb-2">Modo de Operación</label>
          <ToxicusSegmentedSwitch
            options={[
              { label: 'Mover Archivos', value: 'move' },
              { label: 'Copiar Archivos', value: 'copy' }
            ]}
            activeValue={mode}
            onChange={setMode}
            className="w-full flex justify-between"
          />
        </div>

        {/* Target Subfolder */}
        <div>
          <label className="text-[11px] font-mono text-[#787D6B] uppercase font-bold block mb-1">Carpeta Destino</label>
          <input
            type="text"
            value={customTargetSubfolder}
            onChange={(e) => setCustomTargetSubfolder(e.target.value)}
            className="w-full bg-[#141C10] border border-[#2E3A24] text-[#FAF6ED] text-xs font-mono rounded-xl px-3 py-2 focus:outline-none focus:border-[#7FA028]"
            placeholder="Nombre de subcarpeta..."
          />
        </div>

        {/* Apply Button */}
        <button
          type="button"
          onClick={handleApplySort}
          disabled={isSorting || files.length === 0}
          className="w-full mt-4 py-3 rounded-xl bg-[#7FA028] text-[#0E1206] font-extrabold text-xs uppercase tracking-wider flex items-center justify-center gap-2 hover:bg-[#8EB32D] transition-all disabled:opacity-50 cursor-pointer shadow-lg"
        >
          {isSorting ? (
            <>
              <RefreshCw className="w-4 h-4 animate-spin" />
              <span>Organizando...</span>
            </>
          ) : (
            <>
              <CheckCircle2 className="w-4 h-4" />
              <span>Ejecutar Clasificación ({files.length} archivos)</span>
            </>
          )}
        </button>
      </div>

      {/* Right Column: Grouped Preview */}
      <div className="lg:col-span-2 bg-[#181B14] border border-[#2E3326] p-5 rounded-2xl shadow-xl flex flex-col">
        <div className="flex items-center justify-between pb-3 border-b border-[#2E3326] mb-3">
          <div className="flex items-center gap-2">
            <Folder className="w-4 h-4 text-[#7FA028]" />
            <h3 className="text-sm font-extrabold text-[#FAF6ED] uppercase tracking-wide">
              Destinos Agrupados ({Object.keys(groupedDestinations).length} carpetas)
            </h3>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto max-h-[560px] space-y-3 pr-1">
          {Object.keys(groupedDestinations).length === 0 ? (
            <div className="p-12 text-center text-[#787D6B] font-mono text-xs">
              No hay archivos para clasificar.
            </div>
          ) : (
            Object.entries(groupedDestinations).map(([destFolder, items], idx) => (
              <div key={idx} className="p-3 bg-[#22261C] border border-[#2E3326] rounded-xl space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <FolderTree className="w-3.5 h-3.5 text-[#7FA028]" />
                    <span className="font-mono text-xs font-bold text-[#FAF6ED]">{destFolder}</span>
                  </div>
                  <ToxicusBadge variant="toxic">{items.length} archivos</ToxicusBadge>
                </div>
                <div className="pl-5 space-y-1">
                  {items.slice(0, 5).map((it, fIdx) => (
                    <div key={fIdx} className="text-[11px] font-mono text-[#787D6B] flex items-center justify-between">
                      <span className="truncate max-w-[80%]">• {it.fileName}</span>
                      {onInspectFile && (
                        <button
                          onClick={() => onInspectFile(it.file)}
                          className="text-[10px] text-[#787D6B] hover:text-[#7FA028] underline cursor-pointer"
                        >
                          info
                        </button>
                      )}
                    </div>
                  ))}
                  {items.length > 5 && (
                    <div className="text-[10px] font-mono text-[#A6C758]">
                      + {items.length - 5} archivos más...
                    </div>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
