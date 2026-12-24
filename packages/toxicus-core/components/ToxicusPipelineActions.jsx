import React from 'react';
import { 
  ArrowRight, Sparkles, Zap, Eraser, Edit3, FileSignature, 
  Brain, CheckCircle2, HardDrive, ExternalLink 
} from 'lucide-react';
import ToxicusBadge from './ToxicusBadge';

export default function ToxicusPipelineActions({
  currentAppId,
  folderPath,
  files = [],
  title = "Paso Siguiente en la Cadena",
  subtitle = "Envía los archivos procesados a la siguiente estación con 1 clic"
}) {
  if (!files || files.length === 0) return null;

  const handleLaunch = async (targetPort, targetAppId, extraParams = '') => {
    const fileList = files.map(f => typeof f === 'string' ? f : (f.fileName || f.name)).filter(Boolean);
    const filesParam = fileList.length > 0 ? `&files=${encodeURIComponent(fileList.join(','))}` : '';
    const folderParam = folderPath ? `folder=${encodeURIComponent(folderPath)}` : '';
    const url = `http://localhost:${targetPort}/?${folderParam}${filesParam}${extraParams}`;

    try {
      await fetch('/api/launch-app', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ appId: targetAppId, port: targetPort })
      });
    } catch (e) {}

    window.open(url, '_blank');
  };

  const hasPdfs = files.some(f => {
    const name = typeof f === 'string' ? f : (f.fileName || f.name || '');
    return name.toLowerCase().endsWith('.pdf');
  });

  return (
    <div className="p-4 bg-[#141C10] border border-[#7FA028]/60 rounded-2xl shadow-xl flex flex-col md:flex-row items-center justify-between gap-4 animate-in fade-in slide-in-from-bottom-2 duration-300">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-[#22261C] border border-[#7FA028] flex items-center justify-center text-[#7FA028] shrink-0">
          <CheckCircle2 className="w-5 h-5" />
        </div>
        <div>
          <div className="flex items-center gap-2">
            <h4 className="text-xs font-extrabold text-[#FAF6ED] uppercase tracking-wider">{title}</h4>
            <ToxicusBadge variant="toxic">{files.length} archivos listos</ToxicusBadge>
          </div>
          <p className="text-[11px] text-[#787D6B] font-mono mt-0.5">{subtitle}</p>
        </div>
      </div>

      {/* Action Buttons */}
      <div className="flex flex-wrap items-center gap-2">
        {currentAppId !== 'clean-ai' && (
          <button
            onClick={() => handleLaunch(3005, 'clean-ai')}
            className="px-3 py-2 rounded-xl bg-[#22261C] border border-[#2E3326] hover:border-[#7FA028] text-[#FAF6ED] text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer group hover:scale-[1.02]"
            title="Quitar marcas de agua y firmas con IA"
          >
            <Eraser className="w-3.5 h-3.5 text-[#7FA028] group-hover:rotate-12 transition-transform" />
            <span>Limpiar con IA</span>
            <ArrowRight className="w-3 h-3 text-[#787D6B] group-hover:translate-x-0.5" />
          </button>
        )}

        {currentAppId !== 'pixel' && (
          <button
            onClick={() => handleLaunch(3002, 'pixel')}
            className="px-3 py-2 rounded-xl bg-[#22261C] border border-[#2E3326] hover:border-[#7FA028] text-[#FAF6ED] text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer group hover:scale-[1.02]"
            title="Optimizar y comprimir imágenes"
          >
            <Zap className="w-3.5 h-3.5 text-[#7FA028] group-hover:scale-110 transition-transform" />
            <span>Optimizar Peso</span>
            <ArrowRight className="w-3 h-3 text-[#787D6B] group-hover:translate-x-0.5" />
          </button>
        )}

        {currentAppId !== 'fileops' && (
          <button
            onClick={() => handleLaunch(3001, 'fileops')}
            className="px-3 py-2 rounded-xl bg-[#22261C] border border-[#2E3326] hover:border-[#7FA028] text-[#FAF6ED] text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer group hover:scale-[1.02]"
            title="Renombrar en lote o clasificar por metadatos"
          >
            <Edit3 className="w-3.5 h-3.5 text-[#7FA028] group-hover:translate-x-0.5 transition-transform" />
            <span>Renombrar &amp; Organizar</span>
            <ArrowRight className="w-3 h-3 text-[#787D6B] group-hover:translate-x-0.5" />
          </button>
        )}

        {hasPdfs && currentAppId !== 'pdf' && (
          <button
            onClick={() => handleLaunch(3003, 'pdf')}
            className="px-3 py-2 rounded-xl bg-[#22261C] border border-[#2E3326] hover:border-[#7FA028] text-[#FAF6ED] text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer group hover:scale-[1.02]"
            title="Abrir en PDF Studio"
          >
            <FileSignature className="w-3.5 h-3.5 text-[#C66B27]" />
            <span>PDF Studio</span>
            <ArrowRight className="w-3 h-3 text-[#787D6B]" />
          </button>
        )}

        <button
          onClick={() => handleLaunch(3000, 'hub', '&tab=brain')}
          className="px-3 py-2 rounded-xl bg-[#1F2718] border border-[#7FA028] text-[#FAF6ED] text-xs font-extrabold flex items-center gap-1.5 transition-all cursor-pointer group hover:bg-[#2E3A14]"
          title="Indexar en el Cerebro / Wiki de Conocimiento"
        >
          <Brain className="w-3.5 h-3.5 text-[#7FA028] animate-pulse" />
          <span>Indexar en Brain</span>
          <ArrowRight className="w-3 h-3 text-[#7FA028]" />
        </button>
      </div>
    </div>
  );
}
