import React, { useMemo } from 'react';
import { 
  FolderTree, ArrowRight, RefreshCw, CheckCircle2, Copy, Move
} from 'lucide-react';

export default function SmartSorter({ files, currentDir, selectedFiles, settings, onUpdateSettings, onRefresh }) {
  const targetFiles = selectedFiles.size > 0 
    ? files.filter(f => selectedFiles.has(f.name))
    : files;

  // Destructure persistent settings
  const {
    ruleType = 'category',
    mode = 'move',
    conflictResolution = 'rename',
    customTargetSubfolder = 'Organized'
  } = settings;

  const updateSetting = (key, value) => {
    onUpdateSettings({ ...settings, [key]: value });
  };

  const [isSorting, setIsSorting] = React.useState(false);
  const [resultMsg, setResultMsg] = React.useState(null);

  // Compute live sorting destinations
  const sortingPreview = useMemo(() => {
    return targetFiles.map(file => {
      let subDir = 'Other';

      if (ruleType === 'category') {
        subDir = file.category || 'Other';
      } else if (ruleType === 'extension') {
        subDir = file.ext ? file.ext.replace('.', '').toUpperCase() : 'NO_EXT';
      } else if (ruleType === 'camera') {
        if (file.metadata.cameraMake && file.metadata.cameraMake !== 'Unknown Make') {
          subDir = `Camera/${file.metadata.cameraMake}`;
          if (file.metadata.cameraModel && file.metadata.cameraModel !== 'Unknown Model') {
            subDir += `/${file.metadata.cameraModel}`;
          }
        } else {
          subDir = 'Non-Camera';
        }
      } else if (ruleType === 'music') {
        if (file.metadata.artist && file.metadata.artist !== 'Unknown Artist') {
          subDir = `Music/${file.metadata.artist}`;
          if (file.metadata.album && file.metadata.album !== 'Unknown Album') {
            subDir += `/${file.metadata.album}`;
          }
        } else {
          subDir = 'Audio-Unsorted';
        }
      } else if (ruleType === 'comfy') {
        if (file.metadata.comfyModel && file.metadata.comfyModel !== 'Not-Comfy') {
          subDir = `ComfyUI/${file.metadata.comfyModel}`;
        } else {
          subDir = 'Standard-Images';
        }
      }

      return {
        file: file.name,
        targetSubDir: `${customTargetSubfolder}/${subDir}`
      };
    });
  }, [targetFiles, ruleType, customTargetSubfolder]);

  // Group by destination folder
  const groupedDestinations = useMemo(() => {
    const map = {};
    sortingPreview.forEach(item => {
      if (!map[item.targetSubDir]) map[item.targetSubDir] = [];
      map[item.targetSubDir].push(item.file);
    });
    return map;
  }, [sortingPreview]);

  const handleApplySort = async () => {
    if (targetFiles.length === 0) return;
    setIsSorting(true);
    setResultMsg(null);

    try {
      const res = await fetch('/api/sort-smart', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          directory: currentDir,
          files: targetFiles.map(f => f.name),
          ruleType,
          mode,
          conflictResolution,
          customTargetSubfolder
        })
      });
      const data = await res.json();
      if (data.success) {
        setResultMsg(`¡Se organizaron ${data.sortedCount} archivos con éxito!`);
        onRefresh();
      } else {
        alert(`Error al organizar: ${data.error}`);
      }
    } catch (err) {
      alert(`Error de red: ${err.message}`);
    } finally {
      setIsSorting(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* Settings Column */}
      <div className="lg:col-span-5 space-y-6">
        <div className="bg-[#181B14] p-6 rounded-3xl space-y-5 border border-[#2E3326]">
          <div className="flex items-center justify-between border-b border-[#2E3326] pb-3">
            <h2 className="font-display font-bold text-sm text-[#FAF6ED] uppercase tracking-wider flex items-center gap-2">
              <FolderTree className="w-4 h-4 text-[var(--node-accent)]" />
              <span>Reglas de Clasificación</span>
            </h2>
            <span className="text-[10px] font-mono text-[#787D6B]">
              {targetFiles.length} archivos
            </span>
          </div>

          {/* Classification Logic Rule */}
          <div className="space-y-2">
            <label className="text-xs font-mono font-medium text-[#787D6B]">CRITERIO DE CLASIFICACIÓN:</label>
            <div className="space-y-2">
              {[
                { id: 'category', label: 'Por Categoría General', desc: 'Imágenes, Documentos, Audio, Vídeos' },
                { id: 'extension', label: 'Por Extensión de Archivo', desc: 'PNG, JPG, PDF, TXT, MP3' },
                { id: 'camera', label: 'Por Metadatos EXIF Cámara', desc: 'Marca / Modelo de cámara' },
                { id: 'music', label: 'Por Artista y Álbum', desc: 'Metadatos ID3 de música' },
                { id: 'comfy', label: 'Por Modelo ComfyUI / IA', desc: 'Checkpoint / Modelo generativo' }
              ].map(r => (
                <button
                  key={r.id}
                  onClick={() => updateSetting('ruleType', r.id)}
                  className={`w-full p-3 rounded-2xl border text-left transition-all ${
                    ruleType === r.id 
                      ? 'border-[var(--node-accent)] bg-[#22261C] ring-1 ring-[var(--node-accent)]' 
                      : 'border-[#2E3326] bg-[#141C10] hover:border-[#364528]'
                  }`}
                >
                  <div className="text-xs font-bold text-[#FAF6ED]">{r.label}</div>
                  <div className="text-[10px] text-[#787D6B] mt-0.5">{r.desc}</div>
                </button>
              ))}
            </div>
          </div>

          {/* Target Root Folder */}
          <div className="space-y-1">
            <label className="text-xs font-mono font-medium text-[#787D6B]">CARPETA CONTENEDORA DESTINO:</label>
            <input 
              type="text" 
              value={customTargetSubfolder}
              onChange={(e) => updateSetting('customTargetSubfolder', e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-[#141C10] border border-[#2E3A24] text-xs text-[#FAF6ED] font-mono focus:outline-none focus:border-[var(--node-accent)]"
            />
          </div>

          {/* Mode Switch (Move vs Copy) */}
          <div className="space-y-1">
            <label className="text-xs font-mono font-medium text-[#787D6B]">ACCIÓN:</label>
            <div className="flex gap-2">
              <button
                onClick={() => updateSetting('mode', 'move')}
                className={`flex-1 py-2 px-3 rounded-xl text-xs font-bold border transition-all flex items-center justify-center gap-1.5 ${
                  mode === 'move' ? 'border-[var(--node-accent)] bg-[var(--node-accent)] text-[var(--node-accent-contrast)]' : 'border-[#2E3326] bg-[#141C10] text-[#787D6B]'
                }`}
              >
                <Move className="w-3.5 h-3.5" />
                <span>Mover Archivos</span>
              </button>
              <button
                onClick={() => updateSetting('mode', 'copy')}
                className={`flex-1 py-2 px-3 rounded-xl text-xs font-bold border transition-all flex items-center justify-center gap-1.5 ${
                  mode === 'copy' ? 'border-[var(--node-accent)] bg-[var(--node-accent)] text-[var(--node-accent-contrast)]' : 'border-[#2E3326] bg-[#141C10] text-[#787D6B]'
                }`}
              >
                <Copy className="w-3.5 h-3.5" />
                <span>Copiar Archivos</span>
              </button>
            </div>
          </div>

          {/* Execute CTA */}
          <button
            onClick={handleApplySort}
            disabled={isSorting || targetFiles.length === 0}
            className="w-full py-3 rounded-2xl bg-[var(--node-accent)] text-[var(--node-accent-contrast)] font-extrabold text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-md transition-all hover:opacity-90 active:scale-95 disabled:opacity-40"
          >
            <FolderTree className={`w-4 h-4 ${isSorting ? 'animate-spin' : ''}`} />
            <span>{isSorting ? 'Organizando...' : `Organizar ${targetFiles.length} Archivos`}</span>
          </button>
        </div>
      </div>

      {/* Preview Right Column */}
      <div className="lg:col-span-7 space-y-6">
        {resultMsg && (
          <div className="bg-[#141C10] p-4 rounded-2xl border border-[var(--node-accent)] flex items-center gap-2 text-[var(--node-accent)] animate-in fade-in duration-200">
            <CheckCircle2 className="w-5 h-5" />
            <span className="text-xs font-semibold text-[#FAF6ED]">{resultMsg}</span>
          </div>
        )}

        <div className="bg-[#181B14] p-5 rounded-3xl border border-[#2E3326] space-y-4">
          <div className="flex items-center justify-between border-b border-[#2E3326] pb-3">
            <div className="text-xs font-bold text-[#FAF6ED] font-mono uppercase tracking-wider">
              Estructura de Carpetas Generada ({Object.keys(groupedDestinations).length})
            </div>
            <span className="text-xs font-mono text-[#787D6B]">
              Total: <strong className="text-[var(--node-accent)]">{targetFiles.length}</strong>
            </span>
          </div>

          <div className="space-y-3 max-h-[500px] overflow-y-auto pr-1">
            {Object.entries(groupedDestinations).map(([folder, fList], idx) => (
              <div key={idx} className="p-4 rounded-2xl bg-[#141C10] border border-[#2E3A24] space-y-2">
                <div className="flex items-center justify-between font-mono text-xs text-[var(--node-accent)] font-bold">
                  <span className="truncate">📁 {folder}</span>
                  <span className="text-[10px] text-[#787D6B] font-normal">{fList.length} archivos</span>
                </div>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {fList.slice(0, 8).map((fn, fIdx) => (
                    <span key={fIdx} className="px-2 py-0.5 rounded-md bg-[#181B14] text-[#D6CEBE] text-[10px] font-mono border border-[#2E3326] truncate max-w-xs">
                      {fn}
                    </span>
                  ))}
                  {fList.length > 8 && (
                    <span className="px-2 py-0.5 rounded-md bg-[#22261C] text-[#787D6B] text-[10px] font-mono">
                      +{fList.length - 8} más
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
