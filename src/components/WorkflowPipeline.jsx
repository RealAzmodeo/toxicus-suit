import React, { useState } from 'react';
import { 
  Play, CheckCircle2, Zap, Edit3, FolderTree, RefreshCw, Sparkles, Bot, Layers, Sliders, FileText
} from 'lucide-react';

export default function WorkflowPipeline({ 
  files, currentDir, selectedFiles, pipelineSettings, onUpdatePipelineSettings, onRefresh 
}) {
  const targetFiles = selectedFiles.size > 0 
    ? files.filter(f => selectedFiles.has(f.name))
    : files;

  const {
    enableCompress = true,
    enableRename = true,
    enableSort = true,
    compressSettings = {},
    renameSettings = {},
    sortSettings = {}
  } = pipelineSettings;

  const updatePipeline = (key, value) => {
    onUpdatePipelineSettings({ ...pipelineSettings, [key]: value });
  };

  const updateCompress = (key, value) => {
    onUpdatePipelineSettings({
      ...pipelineSettings,
      compressSettings: { ...compressSettings, [key]: value }
    });
  };

  const updateRename = (key, value) => {
    onUpdatePipelineSettings({
      ...pipelineSettings,
      renameSettings: { ...renameSettings, [key]: value }
    });
  };

  const updateSort = (key, value) => {
    onUpdatePipelineSettings({
      ...pipelineSettings,
      sortSettings: { ...sortSettings, [key]: value }
    });
  };

  const [isRunning, setIsRunning] = useState(false);
  const [currentStep, setCurrentStep] = useState(null);
  const [workflowLog, setWorkflowLog] = useState([]);

  const handleRunWorkflow = async () => {
    if (targetFiles.length === 0) return;
    setIsRunning(true);
    setWorkflowLog([]);

    const logs = [];

    try {
      // Step 1: Compress Images
      if (enableCompress) {
        setCurrentStep('compress');
        logs.push({ step: 'Compresión', status: 'running', msg: 'Comprimiendo imágenes y preservando metadatos...' });
        setWorkflowLog([...logs]);

        const imageFiles = targetFiles.filter(f => f.isImage);
        if (imageFiles.length > 0) {
          const res = await fetch('/api/compress', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              directory: currentDir,
              files: imageFiles.map(f => f.name),
              settings: {
                quality: compressSettings.quality || 80,
                format: compressSettings.format || 'webp',
                compressionType: 'lossy',
                metadataMode: compressSettings.metadataMode || 'strip_gps',
                preserveComfyMetadata: compressSettings.preserveComfyMetadata ?? true,
                saveLocation: compressSettings.saveLocation || 'inPlace',
                backupOriginals: true
              }
            })
          });
          const data = await res.json();
          if (data.success) {
            logs[logs.length - 1] = { step: 'Compresión', status: 'done', msg: `¡Optimización completada! (${data.results.percentSaved}% ahorrado)` };
          } else {
            logs[logs.length - 1] = { step: 'Compresión', status: 'error', msg: `Error: ${data.error}` };
          }
        } else {
          logs[logs.length - 1] = { step: 'Compresión', status: 'skipped', msg: 'Sin imágenes en lote (Omitido)' };
        }
        setWorkflowLog([...logs]);
      }

      // Step 2: Batch Rename
      if (enableRename) {
        setCurrentStep('rename');
        logs.push({ step: 'Renombrado', status: 'running', msg: 'Aplicando prefijos y secuencias numéricas...' });
        setWorkflowLog([...logs]);

        const renames = targetFiles.map((file, idx) => {
          const numStr = String((renameSettings.numberStart || 1) + idx).padStart(renameSettings.numberPadding || 3, '0');
          const finalName = `${renameSettings.prefix || 'Clean_'}${file.baseName}_${numStr}${renameSettings.suffix || ''}${file.ext}`;
          return { oldName: file.name, newName: finalName };
        });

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
          logs[logs.length - 1] = { step: 'Renombrado', status: 'done', msg: `¡${data.renamedCount} archivos renombrados correlativamente!` };
        } else {
          logs[logs.length - 1] = { step: 'Renombrado', status: 'error', msg: `Error: ${data.error}` };
        }
        setWorkflowLog([...logs]);
      }

      // Step 3: Smart Sort
      if (enableSort) {
        setCurrentStep('sort');
        logs.push({ step: 'Clasificación', status: 'running', msg: 'Moviendo a subcarpetas categorizadas...' });
        setWorkflowLog([...logs]);

        const res = await fetch('/api/sort-smart', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            directory: currentDir,
            files: targetFiles.map(f => f.name),
            ruleType: sortSettings.ruleType || 'category',
            mode: sortSettings.mode || 'move',
            conflictResolution: 'rename',
            customTargetSubfolder: 'Pipeline_Output'
          })
        });
        const data = await res.json();
        if (data.success) {
          logs[logs.length - 1] = { step: 'Clasificación', status: 'done', msg: `¡${data.sortedCount} archivos organizados en carpetas inteligentes!` };
        } else {
          logs[logs.length - 1] = { step: 'Clasificación', status: 'error', msg: `Error: ${data.error}` };
        }
        setWorkflowLog([...logs]);
      }

      onRefresh();
    } catch (err) {
      logs.push({ step: 'Error', status: 'error', msg: err.message });
      setWorkflowLog([...logs]);
    } finally {
      setIsRunning(false);
      setCurrentStep(null);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* Configuration Column */}
      <div className="lg:col-span-6 space-y-6">
        <div className="bg-[#181B14] p-6 rounded-3xl space-y-6 border border-[#2E3326]">
          <div className="flex items-center justify-between border-b border-[#2E3326] pb-3">
            <h2 className="font-display font-bold text-sm text-[#FAF6ED] uppercase tracking-wider flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[var(--node-accent)]" />
              <span>Flujo de Pipeline Unificado</span>
            </h2>
            <span className="text-[10px] font-mono text-[var(--node-accent)] bg-[#2E3A14] border border-[#7FA028] px-2 py-0.5 rounded-full font-bold">
              3 FASES
            </span>
          </div>

          {/* Phase 1: Compress Stage */}
          <div className={`p-4 rounded-2xl border transition-all ${
            enableCompress ? 'bg-[#141C10] border-[#2E3A24]' : 'bg-[#181B14] border-[#2E3326] opacity-40'
          }`}>
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                <Zap className="w-4 h-4 text-[var(--node-accent)]" />
                <span className="text-xs font-bold text-[#FAF6ED] font-mono">Fase 1: Reducción de Tamaño</span>
              </div>
              <input 
                type="checkbox"
                checked={enableCompress}
                onChange={(e) => updatePipeline('enableCompress', e.target.checked)}
                className="w-4 h-4 rounded border-[#2E3A24] bg-[#181B14] accent-[var(--node-accent)]"
              />
            </div>
            {enableCompress && (
              <div className="grid grid-cols-2 gap-3 pt-2 text-xs font-mono">
                <div>
                  <span className="text-[10px] text-[#787D6B] block">Calidad: {compressSettings.quality || 80}%</span>
                  <input 
                    type="range" 
                    min="20" 
                    max="100" 
                    value={compressSettings.quality || 80}
                    onChange={(e) => updateCompress('quality', parseInt(e.target.value))}
                    className="w-full accent-[var(--node-accent)] mt-1"
                  />
                </div>
                <div>
                  <span className="text-[10px] text-[#787D6B] block">Formato:</span>
                  <select 
                    value={compressSettings.format || 'webp'}
                    onChange={(e) => updateCompress('format', e.target.value)}
                    className="w-full px-2 py-1 rounded-lg bg-[#181B14] border border-[#2E3A24] text-xs text-[#FAF6ED] mt-1"
                  >
                    <option value="webp">WebP</option>
                    <option value="jpeg">JPEG</option>
                    <option value="original">Original</option>
                  </select>
                </div>
              </div>
            )}
          </div>

          {/* Phase 2: Rename Stage */}
          <div className={`p-4 rounded-2xl border transition-all ${
            enableRename ? 'bg-[#141C10] border-[#2E3A24]' : 'bg-[#181B14] border-[#2E3326] opacity-40'
          }`}>
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                <Edit3 className="w-4 h-4 text-[var(--node-accent)]" />
                <span className="text-xs font-bold text-[#FAF6ED] font-mono">Fase 2: Renombrado Correlativo</span>
              </div>
              <input 
                type="checkbox"
                checked={enableRename}
                onChange={(e) => updatePipeline('enableRename', e.target.checked)}
                className="w-4 h-4 rounded border-[#2E3A24] bg-[#181B14] accent-[var(--node-accent)]"
              />
            </div>
            {enableRename && (
              <div className="grid grid-cols-2 gap-3 pt-2 text-xs font-mono">
                <div>
                  <span className="text-[10px] text-[#787D6B] block">Prefijo</span>
                  <input 
                    type="text" 
                    value={renameSettings.prefix || 'Clean_'}
                    onChange={(e) => updateRename('prefix', e.target.value)}
                    className="w-full px-2 py-1 rounded-lg bg-[#181B14] border border-[#2E3A24] text-xs text-[#FAF6ED] mt-1 font-mono"
                  />
                </div>
                <div>
                  <span className="text-[10px] text-[#787D6B] block">Dígitos de secuencia</span>
                  <input 
                    type="number" 
                    min="1" 
                    max="5"
                    value={renameSettings.numberPadding || 3}
                    onChange={(e) => updateRename('numberPadding', parseInt(e.target.value) || 3)}
                    className="w-full px-2 py-1 rounded-lg bg-[#181B14] border border-[#2E3A24] text-xs text-[#FAF6ED] mt-1 font-mono"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Phase 3: Sort Stage */}
          <div className={`p-4 rounded-2xl border transition-all ${
            enableSort ? 'bg-[#141C10] border-[#2E3A24]' : 'bg-[#181B14] border-[#2E3326] opacity-40'
          }`}>
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                <FolderTree className="w-4 h-4 text-[var(--node-accent)]" />
                <span className="text-xs font-bold text-[#FAF6ED] font-mono">Fase 3: Clasificación Inteligente</span>
              </div>
              <input 
                type="checkbox"
                checked={enableSort}
                onChange={(e) => updatePipeline('enableSort', e.target.checked)}
                className="w-4 h-4 rounded border-[#2E3A24] bg-[#181B14] accent-[var(--node-accent)]"
              />
            </div>
            {enableSort && (
              <div className="pt-2 text-xs font-mono">
                <span className="text-[10px] text-[#787D6B] block">Regla:</span>
                <select 
                  value={sortSettings.ruleType || 'category'}
                  onChange={(e) => updateSort('ruleType', e.target.value)}
                  className="w-full px-2 py-1 rounded-lg bg-[#181B14] border border-[#2E3A24] text-xs text-[#FAF6ED] mt-1"
                >
                  <option value="category">Por Categoría (Imágenes, Docs, Audio)</option>
                  <option value="extension">Por Extensión</option>
                  <option value="comfy">Por Modelo ComfyUI / IA</option>
                </select>
              </div>
            )}
          </div>

          {/* Launch Pipeline Button */}
          <button
            onClick={handleRunWorkflow}
            disabled={isRunning || targetFiles.length === 0}
            className="w-full py-3.5 rounded-2xl bg-[var(--node-accent)] text-[var(--node-accent-contrast)] font-extrabold text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-md transition-all hover:opacity-90 active:scale-95 disabled:opacity-40"
          >
            <Play className={`w-4 h-4 ${isRunning ? 'animate-spin' : ''}`} />
            <span>{isRunning ? 'Ejecutando Pipeline...' : `Ejecutar Pipeline Completo (${targetFiles.length} Archivos)`}</span>
          </button>
        </div>
      </div>

      {/* Pipeline Live Monitor Right Column */}
      <div className="lg:col-span-6 space-y-6">
        <div className="bg-[#181B14] p-6 rounded-3xl border border-[#2E3326] space-y-4">
          <div className="flex items-center justify-between border-b border-[#2E3326] pb-3">
            <h3 className="text-xs font-bold text-[#FAF6ED] font-mono uppercase tracking-wider">
              Monitor de Ejecución en Tiempo Real
            </h3>
            <span className="text-[10px] font-mono text-[#787D6B]">
              {targetFiles.length} elementos seleccionados
            </span>
          </div>

          {workflowLog.length === 0 && !isRunning ? (
            <div className="p-12 text-center text-[#787D6B] space-y-2 border border-dashed border-[#2E3326] rounded-2xl bg-[#141C10]">
              <Sparkles className="w-8 h-8 mx-auto opacity-30 text-[var(--node-accent)]" />
              <p className="text-xs font-medium text-[#FAF6ED]">Pipeline listo para ejecutar</p>
              <p className="text-[11px]">Pulsa "Ejecutar Pipeline Completo" para procesar todas las fases en 1 solo clic.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {workflowLog.map((log, idx) => (
                <div 
                  key={idx} 
                  className={`p-4 rounded-2xl border text-xs font-mono flex items-center justify-between ${
                    log.status === 'done' ? 'bg-[#141C10] border-[#2E3A24] text-[#FAF6ED]' :
                    log.status === 'running' ? 'bg-[#22261C] border-[var(--node-accent)] text-[var(--node-accent)]' :
                    log.status === 'error' ? 'bg-[#381614] border-[#B84335] text-[#F28D80]' :
                    'bg-[#181B14] border-[#2E3326] text-[#787D6B]'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <span className="font-bold uppercase tracking-wider text-[var(--node-accent)]">[{log.step}]</span>
                    <span>{log.msg}</span>
                  </div>
                  {log.status === 'done' && <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />}
                  {log.status === 'running' && <RefreshCw className="w-4 h-4 animate-spin text-[var(--node-accent)] shrink-0" />}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
