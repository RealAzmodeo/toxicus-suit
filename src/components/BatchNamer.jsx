import React, { useMemo } from 'react';
import { 
  Edit3, ArrowRight, RefreshCw, CheckCircle2, AlertTriangle, FileText
} from 'lucide-react';

export default function BatchNamer({ files, currentDir, selectedFiles, settings, onUpdateSettings, onRefresh }) {
  const targetFiles = selectedFiles.size > 0 
    ? files.filter(f => selectedFiles.has(f.name))
    : files;

  // Destructure persistent settings
  const {
    newBaseName = '',
    prefix = '',
    suffix = '',
    findText = '',
    replaceText = '',
    casing = 'none',
    enableNumbering = false,
    numberStart = 1,
    numberPadding = 3,
    replaceSpaces = 'none'
  } = settings;

  const updateSetting = (key, value) => {
    onUpdateSettings({ ...settings, [key]: value });
  };

  const [isRenaming, setIsRenaming] = React.useState(false);
  const [resultMsg, setResultMsg] = React.useState(null);

  // Compute live new names
  const renamingPreview = useMemo(() => {
    const namesSet = new Set();
    const list = [];

    targetFiles.forEach((file, index) => {
      let base = newBaseName.trim() !== '' ? newBaseName.trim() : file.baseName;

      if (findText && newBaseName.trim() === '') {
        base = base.replaceAll(findText, replaceText);
      }

      if (replaceSpaces === 'hyphen') base = base.replaceAll(' ', '-');
      else if (replaceSpaces === 'underscore') base = base.replaceAll(' ', '_');

      if (casing === 'lowercase') base = base.toLowerCase();
      else if (casing === 'uppercase') base = base.toUpperCase();
      else if (casing === 'titlecase') {
        base = base.replace(/\w\S*/g, (txt) => txt.charAt(0).toUpperCase() + txt.substr(1).toLowerCase());
      }

      let numStr = '';
      if (enableNumbering) {
        const numVal = parseInt(numberStart) + index;
        numStr = String(numVal).padStart(parseInt(numberPadding) || 1, '0');
      }

      let finalName = '';
      if (enableNumbering) {
        finalName = `${prefix}${base}_${numStr}${suffix}${file.ext}`;
      } else {
        finalName = `${prefix}${base}${suffix}${file.ext}`;
      }

      const hasConflict = namesSet.has(finalName);
      namesSet.add(finalName);

      list.push({
        original: file.name,
        renamed: finalName,
        isChanged: file.name !== finalName,
        hasConflict
      });
    });

    return list;
  }, [targetFiles, newBaseName, prefix, suffix, findText, replaceText, casing, enableNumbering, numberStart, numberPadding, replaceSpaces]);

  const hasAnyConflicts = renamingPreview.some(item => item.hasConflict);
  const totalChanged = renamingPreview.filter(item => item.isChanged).length;

  const handleApplyRename = async () => {
    if (targetFiles.length === 0 || hasAnyConflicts) return;
    setIsRenaming(true);
    setResultMsg(null);

    const renames = renamingPreview
      .filter(item => item.isChanged)
      .map(item => ({
        oldName: item.original,
        newName: item.renamed
      }));

    if (renames.length === 0) {
      alert('No hay cambios pendientes de renombrado.');
      setIsRenaming(false);
      return;
    }

    try {
      const res = await fetch('/api/rename-batch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          directory: currentDir,
          renames
        })
      });
      const data = await res.json();
      if (data.success) {
        setResultMsg(`¡Se renombraron ${data.renamedCount} archivos con éxito!`);
        onRefresh();
      } else {
        alert(`Error al renombrar: ${data.error}`);
      }
    } catch (err) {
      alert(`Error de red: ${err.message}`);
    } finally {
      setIsRenaming(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* Settings Left Column */}
      <div className="lg:col-span-5 space-y-6">
        <div className="bg-[#181B14] p-6 rounded-3xl space-y-5 border border-[#2E3326]">
          <div className="flex items-center justify-between border-b border-[#2E3326] pb-3">
            <h2 className="font-display font-bold text-sm text-[#FAF6ED] uppercase tracking-wider flex items-center gap-2">
              <Edit3 className="w-4 h-4 text-[var(--node-accent)]" />
              <span>Reglas de Renombrado</span>
            </h2>
            <span className="text-[10px] font-mono text-[#787D6B]">
              {targetFiles.length} en lote
            </span>
          </div>

          {/* New Base Name Override */}
          <div className="space-y-1">
            <label className="text-xs font-mono font-medium text-[#787D6B]">NUEVO NOMBRE BASE (SOBRESCRITURA):</label>
            <input 
              type="text" 
              placeholder="Dejar vacío para conservar nombre original..."
              value={newBaseName}
              onChange={(e) => updateSetting('newBaseName', e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-[#141C10] border border-[#2E3A24] text-xs text-[#FAF6ED] font-mono focus:outline-none focus:border-[var(--node-accent)]"
            />
          </div>

          {/* Prefix & Suffix */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-mono font-medium text-[#787D6B]">PREFIJO:</label>
              <input 
                type="text" 
                placeholder="ej. Toxic_"
                value={prefix}
                onChange={(e) => updateSetting('prefix', e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-[#141C10] border border-[#2E3A24] text-xs text-[#FAF6ED] font-mono"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-mono font-medium text-[#787D6B]">SUFIJO:</label>
              <input 
                type="text" 
                placeholder="ej. _v2"
                value={suffix}
                onChange={(e) => updateSetting('suffix', e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-[#141C10] border border-[#2E3A24] text-xs text-[#FAF6ED] font-mono"
              />
            </div>
          </div>

          {/* Find & Replace */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-mono font-medium text-[#787D6B]">BUSCAR TEXTO:</label>
              <input 
                type="text" 
                placeholder="Texto a sustituir..."
                value={findText}
                onChange={(e) => updateSetting('findText', e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-[#141C10] border border-[#2E3A24] text-xs text-[#FAF6ED] font-mono"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-mono font-medium text-[#787D6B]">REEMPLAZAR POR:</label>
              <input 
                type="text" 
                placeholder="Nuevo texto..."
                value={replaceText}
                onChange={(e) => updateSetting('replaceText', e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-[#141C10] border border-[#2E3A24] text-xs text-[#FAF6ED] font-mono"
              />
            </div>
          </div>

          {/* Numbering Sequencer */}
          <div className="p-4 rounded-2xl bg-[#141C10] border border-[#2E3A24] space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#FAF6ED] font-mono">Secuencia Numérica Correlativa</span>
              <input 
                type="checkbox"
                checked={enableNumbering}
                onChange={(e) => updateSetting('enableNumbering', e.target.checked)}
                className="w-4 h-4 rounded border-[#2E3A24] bg-[#181B14] accent-[var(--node-accent)]"
              />
            </div>

            {enableNumbering && (
              <div className="grid grid-cols-2 gap-3 pt-2">
                <div>
                  <span className="text-[10px] text-[#787D6B] font-mono block mb-1">Inicio</span>
                  <input 
                    type="number" 
                    value={numberStart}
                    onChange={(e) => updateSetting('numberStart', parseInt(e.target.value) || 1)}
                    className="w-full px-3 py-1.5 rounded-xl bg-[#181B14] border border-[#2E3A24] text-xs text-[#FAF6ED] font-mono"
                  />
                </div>
                <div>
                  <span className="text-[10px] text-[#787D6B] font-mono block mb-1">Dígitos de relleno (001)</span>
                  <input 
                    type="number" 
                    min="1" 
                    max="6"
                    value={numberPadding}
                    onChange={(e) => updateSetting('numberPadding', parseInt(e.target.value) || 3)}
                    className="w-full px-3 py-1.5 rounded-xl bg-[#181B14] border border-[#2E3A24] text-xs text-[#FAF6ED] font-mono"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Apply Button */}
          <button
            onClick={handleApplyRename}
            disabled={isRenaming || totalChanged === 0 || hasAnyConflicts}
            className="w-full py-3 rounded-2xl bg-[var(--node-accent)] text-[var(--node-accent-contrast)] font-extrabold text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-md transition-all hover:opacity-90 active:scale-95 disabled:opacity-40"
          >
            <Edit3 className={`w-4 h-4 ${isRenaming ? 'animate-spin' : ''}`} />
            <span>{isRenaming ? 'Renombrando...' : `Aplicar a ${totalChanged} Archivos`}</span>
          </button>
        </div>
      </div>

      {/* Right Column: Live Diff Preview */}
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
              Vista Previa de Renombrado en Vivo
            </div>
            <span className="text-xs font-mono text-[#787D6B]">
              <strong className="text-[var(--node-accent)]">{totalChanged}</strong> modificados
            </span>
          </div>

          <div className="space-y-2 max-h-[500px] overflow-y-auto pr-1">
            {renamingPreview.map((item, idx) => (
              <div 
                key={idx} 
                className={`p-3 rounded-2xl border flex items-center justify-between gap-3 text-xs font-mono ${
                  item.hasConflict 
                    ? 'bg-[#381614] border-[#B84335] text-[#F28D80]' 
                    : item.isChanged 
                    ? 'bg-[#141C10] border-[#2E3A24] text-[#FAF6ED]' 
                    : 'bg-[#181B14] border-[#2E3326] text-[#787D6B]'
                }`}
              >
                <div className="truncate flex-1 text-[#787D6B]">{item.original}</div>
                <ArrowRight className="w-4 h-4 text-[var(--node-accent)] shrink-0" />
                <div className={`truncate flex-1 font-bold ${item.isChanged ? 'text-[var(--node-accent)]' : 'text-[#787D6B]'}`}>
                  {item.renamed}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
