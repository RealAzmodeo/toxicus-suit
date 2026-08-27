import React from 'react';
import { DownloadCloud, ArrowRight, X, Sparkles, CheckCircle2 } from 'lucide-react';
import ToxicusBadge from './ToxicusBadge';

export default function ToxicusHandoffReceiver({
  fileCount = 0,
  folderPath = '',
  onAccept,
  onDismiss,
  actionLabel = "Procesar Archivos Recibidos"
}) {
  if (fileCount === 0) return null;

  return (
    <div className="bg-[#141C10] border-b border-[#7FA028] px-6 py-2.5 shadow-lg animate-in slide-in-from-top-2 duration-200">
      <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-7 h-7 rounded-lg bg-[#22261C] border border-[#7FA028] flex items-center justify-center text-[#7FA028] shrink-0">
            <DownloadCloud className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-[#FAF6ED]">Pase de Testigo Recibido:</span>
              <ToxicusBadge variant="toxic">{fileCount} archivos precargados</ToxicusBadge>
            </div>
            <p className="text-[10px] text-[#787D6B] font-mono truncate max-w-lg">{folderPath}</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {onAccept && (
            <button
              onClick={onAccept}
              className="px-3.5 py-1.5 rounded-xl bg-[#7FA028] text-[#0E1206] font-extrabold text-xs flex items-center gap-1.5 hover:bg-[#8EB32D] transition-all cursor-pointer shadow-md"
            >
              <span>{actionLabel}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}

          {onDismiss && (
            <button
              onClick={onDismiss}
              className="p-1 rounded-lg text-[#787D6B] hover:text-[#FAF6ED] hover:bg-[#22261C] transition-colors cursor-pointer"
              title="Descartar notificación"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
