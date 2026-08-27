import React, { useState, useMemo } from 'react';
import { Edit3, ArrowRight, RefreshCw, CheckCircle2, AlertTriangle, FileText, Sparkles, Tag, Code } from 'lucide-react';
import ToxicusSlider from '../../../../packages/toxicus-core/components/ToxicusSlider';
import ToxicusToggle from '../../../../packages/toxicus-core/components/ToxicusToggle';
import ToxicusBadge from '../../../../packages/toxicus-core/components/ToxicusBadge';

export default function BatchNamer({ files, directory, onSuccess, showToast, onInspectFile }) {
  const [settings, setSettings] = useState({
    newBaseName: '',
    prefix: '',
    suffix: '',
    findText: '',
    replaceText: '',
    useRegex: false,
    casing: 'none',
    enableNumbering: false,
    numberStart: 1,
    numberPadding: 3,
    replaceSpaces: 'none'
  });

  const [isRenaming, setIsRenaming] = useState(false);

  const updateSetting = (key, value) => {
    setSettings(prev => ({ ...prev, [key]: value }));
  };

  const insertToken = (targetField, token) => {
    setSettings(prev => ({
      ...prev,
      [targetField]: `${prev[targetField] || ''}${token}`
    }));
  };

  const resolveTokens = (pattern, file, index) => {
    if (!pattern || !file) return '';
    const meta = file.metadata || {};
    let res = pattern;

    // {date} -> YYYY-MM-DD
    let dateStr = new Date().toISOString().split('T')[0];
    try {
      const raw = meta.dateTaken || file.modified;
      if (raw) {
        const d = new Date(raw);
        if (!isNaN(d.getTime())) dateStr = d.toISOString().split('T')[0];
      }
    } catch (e) {}
    res = res.replaceAll('{date}', dateStr);

    // {camera}
    const cameraStr = meta.cameraModel || meta.cameraMake || 'Cam';
    res = res.replaceAll('{camera}', cameraStr.replace(/\s+/g, '_'));

    // {artist}
    const artistStr = meta.artist || 'Artist';
    res = res.replaceAll('{artist}', artistStr.replace(/\s+/g, '_'));

    // {model} (ComfyUI)
    const modelStr = meta.comfyModel && meta.comfyModel !== 'Not-Comfy' ? meta.comfyModel : 'Model';
    res = res.replaceAll('{model}', modelStr.replace(/\s+/g, '_'));

    // {dim}
    const dimStr = meta.dimensions || '0x0';
    res = res.replaceAll('{dim}', dimStr);

    return res;
  };

  const toCamelCase = (str) => {
    return str.replace(/(?:^\w|[A-Z]|\b\w|\s+)/g, (match, index) => {
      if (+match === 0) return '';
      return index === 0 ? match.toLowerCase() : match.toUpperCase();
    }).replace(/[^a-zA-Z0-9]/g, '');
  };

  const toSnakeCase = (str) => {
    return str.replace(/\s+/g, '_').toLowerCase();
  };

  const toKebabCase = (str) => {
    return str.replace(/\s+/g, '-').toLowerCase();
  };

  const renamingPreview = useMemo(() => {
    const namesSet = new Set();
    const list = [];

    files.forEach((file, index) => {
      let base = settings.newBaseName.trim() !== '' 
        ? resolveTokens(settings.newBaseName.trim(), file, index) 
        : file.baseName;

      // Find & Replace (Plain or Regex)
      if (settings.findText && settings.newBaseName.trim() === '') {
        if (settings.useRegex) {
          try {
            const rx = new RegExp(settings.findText, 'g');
            base = base.replace(rx, settings.replaceText);
          } catch (e) {}
        } else {
          base = base.replaceAll(settings.findText, settings.replaceText);
        }
      }

      if (settings.replaceSpaces === 'hyphen') base = base.replaceAll(' ', '-');
      else if (settings.replaceSpaces === 'underscore') base = base.replaceAll(' ', '_');

      // Casing
      if (settings.casing === 'lowercase') base = base.toLowerCase();
      else if (settings.casing === 'uppercase') base = base.toUpperCase();
      else if (settings.casing === 'titlecase') {
        base = base.replace(/\w\S*/g, (txt) => txt.charAt(0).toUpperCase() + txt.substr(1).toLowerCase());
      } else if (settings.casing === 'camelcase') {
        base = toCamelCase(base);
      } else if (settings.casing === 'snakecase') {
        base = toSnakeCase(base);
      } else if (settings.casing === 'kebabcase') {
        base = toKebabCase(base);
      }

      const resolvedPrefix = resolveTokens(settings.prefix, file, index);
      const resolvedSuffix = resolveTokens(settings.suffix, file, index);

      let numStr = '';
      if (settings.enableNumbering) {
        const numVal = parseInt(settings.numberStart) + index;
        numStr = String(numVal).padStart(parseInt(settings.numberPadding) || 1, '0');
      }

      let finalName = '';
      if (settings.enableNumbering) {
        finalName = `${resolvedPrefix}${base}_${numStr}${resolvedSuffix}${file.ext}`;
      } else {
        finalName = `${resolvedPrefix}${base}${resolvedSuffix}${file.ext}`;
      }

      const hasConflict = namesSet.has(finalName);
      namesSet.add(finalName);

      list.push({
        file,
        original: file.fileName || file.name,
        renamed: finalName,
        isChanged: (file.fileName || file.name) !== finalName,
        hasConflict
      });
    });

    return list;
  }, [files, settings]);

  const hasAnyConflicts = renamingPreview.some(item => item.hasConflict);
  const totalChanged = renamingPreview.filter(item => item.isChanged).length;

  const handleApplyRename = async () => {
    if (files.length === 0 || hasAnyConflicts) return;
    setIsRenaming(true);

    const renames = renamingPreview
      .filter(item => item.isChanged)
      .map(item => ({
        oldName: item.original,
        newName: item.renamed
      }));

    if (renames.length === 0) {
      showToast('No hay cambios pendientes de renombrado.', 'info');
      setIsRenaming(false);
      return;
    }

    try {
      const res = await fetch('/api/rename', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ directory, operations: renames })
      });

      const data = await res.json();
      if (res.ok && data.success) {
        showToast(`¡Se renombraron ${data.renamedCount} archivos con éxito!`);
        if (onSuccess) onSuccess();
      } else {
        showToast(data.error || 'Error al renombrar archivos.', 'error');
      }
    } catch (err) {
      showToast(`Error: ${err.message}`, 'error');
    } finally {
      setIsRenaming(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      {/* Left Column: Rule Controls */}
      <div className="space-y-4 bg-[#181B14] border border-[#2E3326] p-5 rounded-2xl shadow-xl h-fit">
        <div className="flex items-center gap-2 pb-3 border-b border-[#2E3326]">
          <Edit3 className="w-4 h-4 text-[#7FA028]" />
          <h2 className="text-sm font-extrabold text-[#FAF6ED] uppercase tracking-wide">Reglas de Renombrado PRO</h2>
        </div>

        {/* Base Name & Variable Tokens */}
        <div>
          <label className="text-[11px] font-mono text-[#787D6B] uppercase font-bold block mb-1">Nombre Base</label>
          <input
            type="text"
            value={settings.newBaseName}
            onChange={(e) => updateSetting('newBaseName', e.target.value)}
            placeholder="Dejar vacío para conservar nombre..."
            className="w-full bg-[#141C10] border border-[#2E3A24] text-[#FAF6ED] text-xs font-mono rounded-xl px-3 py-2 focus:outline-none focus:border-[#7FA028]"
          />
          {/* Quick Tokens */}
          <div className="flex flex-wrap gap-1 mt-1.5">
            {[
              { token: '{date}', label: 'Fecha' },
              { token: '{camera}', label: 'Cámara' },
              { token: '{model}', label: 'Modelo IA' },
              { token: '{artist}', label: 'Artista' },
              { token: '{dim}', label: 'Tamaño' }
            ].map(t => (
              <button
                key={t.token}
                type="button"
                onClick={() => insertToken('newBaseName', t.token)}
                className="px-1.5 py-0.5 rounded bg-[#22261C] border border-[#2E3326] text-[10px] font-mono text-[#7FA028] hover:border-[#7FA028] cursor-pointer"
              >
                +{t.token}
              </button>
            ))}
          </div>
        </div>

        {/* Prefix & Suffix */}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-[11px] font-mono text-[#787D6B] uppercase font-bold block mb-1">Prefijo</label>
            <input
              type="text"
              value={settings.prefix}
              onChange={(e) => updateSetting('prefix', e.target.value)}
              placeholder="Ej: {date}_"
              className="w-full bg-[#141C10] border border-[#2E3A24] text-[#FAF6ED] text-xs font-mono rounded-xl px-3 py-2"
            />
          </div>
          <div>
            <label className="text-[11px] font-mono text-[#787D6B] uppercase font-bold block mb-1">Sufijo</label>
            <input
              type="text"
              value={settings.suffix}
              onChange={(e) => updateSetting('suffix', e.target.value)}
              placeholder="Ej: _{model}"
              className="w-full bg-[#141C10] border border-[#2E3A24] text-[#FAF6ED] text-xs font-mono rounded-xl px-3 py-2"
            />
          </div>
        </div>

        {/* Find & Replace with Regex */}
        <div className="pt-2 border-t border-[#2E3326] space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-mono text-[#787D6B] uppercase font-bold">Buscar y Reemplazar</span>
            <label className="flex items-center gap-1.5 text-[10px] font-mono text-[#FAF6ED] cursor-pointer">
              <input
                type="checkbox"
                checked={settings.useRegex}
                onChange={(e) => updateSetting('useRegex', e.target.checked)}
                className="rounded accent-[#7FA028] w-3.5 h-3.5"
              />
              <span>Usar Regex</span>
            </label>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <input
              type="text"
              value={settings.findText}
              onChange={(e) => updateSetting('findText', e.target.value)}
              placeholder={settings.useRegex ? 'Ej: \\d+' : 'Buscar texto...'}
              className="w-full bg-[#141C10] border border-[#2E3A24] text-[#FAF6ED] text-xs font-mono rounded-xl px-3 py-2"
            />
            <input
              type="text"
              value={settings.replaceText}
              onChange={(e) => updateSetting('replaceText', e.target.value)}
              placeholder="Reemplazo..."
              className="w-full bg-[#141C10] border border-[#2E3A24] text-[#FAF6ED] text-xs font-mono rounded-xl px-3 py-2"
            />
          </div>
        </div>

        {/* Casing Options */}
        <div>
          <label className="text-[11px] font-mono text-[#787D6B] uppercase font-bold block mb-1">Formato de Letra (Casing)</label>
          <select
            value={settings.casing}
            onChange={(e) => updateSetting('casing', e.target.value)}
            className="w-full bg-[#141C10] border border-[#2E3A24] text-[#FAF6ED] text-xs font-mono rounded-xl px-3 py-2"
          >
            <option value="none">Sin cambio (Original)</option>
            <option value="lowercase">minúsculas (lowercase)</option>
            <option value="uppercase">MAYÚSCULAS (UPPERCASE)</option>
            <option value="titlecase">Título (Title Case)</option>
            <option value="camelcase">camelCase</option>
            <option value="snakecase">snake_case</option>
            <option value="kebabcase">kebab-case</option>
          </select>
        </div>

        {/* Numbering */}
        <div className="pt-2 border-t border-[#2E3326]">
          <ToxicusToggle
            label="Numeración Secuencial"
            description="Añade índice automático con ceros a la izquierda"
            enabled={settings.enableNumbering}
            onChange={(val) => updateSetting('enableNumbering', val)}
          />

          {settings.enableNumbering && (
            <div className="grid grid-cols-2 gap-3 mt-3">
              <div>
                <label className="text-[11px] font-mono text-[#787D6B] uppercase font-bold block mb-1">Iniciar en</label>
                <input
                  type="number"
                  value={settings.numberStart}
                  onChange={(e) => updateSetting('numberStart', parseInt(e.target.value) || 1)}
                  className="w-full bg-[#141C10] border border-[#2E3A24] text-[#FAF6ED] text-xs font-mono rounded-xl px-3 py-2"
                />
              </div>
              <div>
                <label className="text-[11px] font-mono text-[#787D6B] uppercase font-bold block mb-1">Dígitos</label>
                <input
                  type="number"
                  min="1"
                  max="6"
                  value={settings.numberPadding}
                  onChange={(e) => updateSetting('numberPadding', parseInt(e.target.value) || 1)}
                  className="w-full bg-[#141C10] border border-[#2E3A24] text-[#FAF6ED] text-xs font-mono rounded-xl px-3 py-2"
                />
              </div>
            </div>
          )}
        </div>

        {/* Action Button */}
        <button
          type="button"
          onClick={handleApplyRename}
          disabled={isRenaming || totalChanged === 0 || hasAnyConflicts}
          className="w-full mt-4 py-3 rounded-xl bg-[#7FA028] text-[#0E1206] font-extrabold text-xs uppercase tracking-wider flex items-center justify-center gap-2 hover:bg-[#8EB32D] transition-all disabled:opacity-50 cursor-pointer shadow-lg"
        >
          {isRenaming ? (
            <>
              <RefreshCw className="w-4 h-4 animate-spin" />
              <span>Procesando...</span>
            </>
          ) : (
            <>
              <CheckCircle2 className="w-4 h-4" />
              <span>Aplicar Renombrado ({totalChanged} archivos)</span>
            </>
          )}
        </button>
      </div>

      {/* Right Column: Live Table */}
      <div className="lg:col-span-2 bg-[#181B14] border border-[#2E3326] p-5 rounded-2xl shadow-xl flex flex-col">
        <div className="flex items-center justify-between pb-3 border-b border-[#2E3326] mb-3">
          <div className="flex items-center gap-2">
            <FileText className="w-4 h-4 text-[#7FA028]" />
            <h3 className="text-sm font-extrabold text-[#FAF6ED] uppercase tracking-wide">
              Vista Previa en Vivo ({renamingPreview.length})
            </h3>
          </div>
          {hasAnyConflicts && (
            <ToxicusBadge variant="danger">
              <AlertTriangle className="w-3 h-3" />
              <span>Colisión detectada</span>
            </ToxicusBadge>
          )}
        </div>

        <div className="flex-1 overflow-y-auto max-h-[560px] space-y-1.5 pr-1">
          {renamingPreview.length === 0 ? (
            <div className="p-12 text-center text-[#787D6B] font-mono text-xs">
              No hay archivos en la carpeta para renombrar.
            </div>
          ) : (
            renamingPreview.map((item, idx) => (
              <div
                key={idx}
                className={`p-2.5 rounded-xl border flex items-center justify-between text-xs font-mono transition-colors ${
                  item.hasConflict
                    ? 'bg-[#381614] border-[#B84335] text-[#F28D80]'
                    : item.isChanged
                    ? 'bg-[#22261C] border-[#2E3326] hover:border-[#7FA028]'
                    : 'bg-[#141C10] border-transparent opacity-60'
                }`}
              >
                <div className="flex items-center gap-2 truncate max-w-[42%]">
                  <span className="text-[#D6CEBE] truncate">{item.original}</span>
                  {onInspectFile && (
                    <button
                      onClick={() => onInspectFile(item.file)}
                      className="text-[10px] text-[#787D6B] hover:text-[#7FA028] underline cursor-pointer shrink-0"
                    >
                      info
                    </button>
                  )}
                </div>
                <ArrowRight className="w-3.5 h-3.5 text-[#7FA028] shrink-0" />
                <span className={`truncate max-w-[48%] font-bold ${item.isChanged ? 'text-[#C2E26E]' : 'text-[#787D6B]'}`}>
                  {item.renamed}
                </span>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
