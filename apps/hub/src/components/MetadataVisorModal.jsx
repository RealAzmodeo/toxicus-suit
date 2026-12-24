import React from 'react';
import { X, FileText, Camera, Music, Bot, Layers, Info, Calendar, HardDrive, CheckCircle2 } from 'lucide-react';
import ToxicusBadge from '../../../../packages/toxicus-core/components/ToxicusBadge';

export default function MetadataVisorModal({ isOpen, onClose, file }) {
  if (!isOpen || !file) return null;

  const meta = file.metadata || {};

  const formatSize = (bytes) => {
    if (!bytes) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-black/80 backdrop-blur-md animate-in fade-in duration-200" onClick={onClose} />

      <div className="relative w-full max-w-xl bg-[#181B14] border border-[#2E3326] rounded-3xl shadow-2xl overflow-hidden z-10 flex flex-col max-h-[85vh]">
        {/* Header */}
        <div className="px-6 py-4 bg-[#141C10] border-b border-[#2E3326] flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-[#22261C] border border-[#2E3326] text-[#7FA028]">
              <Info className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-extrabold text-[#FAF6ED]">Visor Profundo de Metadatos</h3>
              <p className="text-[11px] text-[#787D6B] font-mono truncate max-w-sm">{file.fileName || file.name}</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg text-[#787D6B] hover:text-[#FAF6ED] hover:bg-[#22261C] cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-4 overflow-y-auto text-xs font-mono">
          {/* File Basics */}
          <div className="p-4 bg-[#22261C] border border-[#2E3326] rounded-2xl space-y-2">
            <div className="text-[10px] text-[#787D6B] uppercase font-bold tracking-wider flex items-center gap-1.5">
              <HardDrive className="w-3.5 h-3.5 text-[#7FA028]" />
              <span>Información Básica</span>
            </div>
            <div className="grid grid-cols-2 gap-2 text-[#FAF6ED]">
              <div><span className="text-[#787D6B]">Tamaño:</span> {formatSize(file.size)}</div>
              <div><span className="text-[#787D6B]">Categoría:</span> <ToxicusBadge variant="toxic">{file.category}</ToxicusBadge></div>
              <div><span className="text-[#787D6B]">Extensión:</span> {file.ext}</div>
              {meta.dimensions && <div><span className="text-[#787D6B]">Dimensiones:</span> {meta.dimensions}</div>}
              {file.modified && <div className="col-span-2"><span className="text-[#787D6B]">Modificado:</span> {new Date(file.modified).toLocaleString('es-ES')}</div>}
            </div>
          </div>

          {/* EXIF / Camera Info */}
          {(meta.cameraMake || meta.cameraModel || meta.dateTaken) && (
            <div className="p-4 bg-[#22261C] border border-[#2E3326] rounded-2xl space-y-2">
              <div className="text-[10px] text-[#787D6B] uppercase font-bold tracking-wider flex items-center gap-1.5">
                <Camera className="w-3.5 h-3.5 text-[#4B7D7E]" />
                <span>Metadatos Fotográficos (EXIF)</span>
              </div>
              <div className="grid grid-cols-2 gap-2 text-[#FAF6ED]">
                {meta.cameraMake && <div><span className="text-[#787D6B]">Fabricante:</span> {meta.cameraMake}</div>}
                {meta.cameraModel && <div><span className="text-[#787D6B]">Cámara:</span> {meta.cameraModel}</div>}
                {meta.dateTaken && <div className="col-span-2"><span className="text-[#787D6B]">Fecha Captura:</span> {new Date(meta.dateTaken).toLocaleString('es-ES')}</div>}
              </div>
            </div>
          )}

          {/* ComfyUI / AI Generation */}
          {meta.comfyModel && meta.comfyModel !== 'Not-Comfy' && (
            <div className="p-4 bg-[#22261C] border border-[#7FA028] rounded-2xl space-y-2">
              <div className="text-[10px] text-[#7FA028] uppercase font-bold tracking-wider flex items-center gap-1.5">
                <Bot className="w-3.5 h-3.5 text-[#7FA028]" />
                <span>Generación IA (ComfyUI / Stable Diffusion)</span>
              </div>
              <div className="space-y-1 text-[#FAF6ED]">
                <div><span className="text-[#787D6B]">Modelo Checkpoint:</span> <span className="text-[#A6C758] font-bold">{meta.comfyModel}</span></div>
              </div>
            </div>
          )}

          {/* Audio ID3 */}
          {(meta.artist || meta.album || meta.audioTitle) && (
            <div className="p-4 bg-[#22261C] border border-[#2E3326] rounded-2xl space-y-2">
              <div className="text-[10px] text-[#787D6B] uppercase font-bold tracking-wider flex items-center gap-1.5">
                <Music className="w-3.5 h-3.5 text-[#C66B27]" />
                <span>Etiquetas de Audio (ID3)</span>
              </div>
              <div className="grid grid-cols-2 gap-2 text-[#FAF6ED]">
                {meta.audioTitle && <div className="col-span-2"><span className="text-[#787D6B]">Título:</span> {meta.audioTitle}</div>}
                {meta.artist && <div><span className="text-[#787D6B]">Artista:</span> {meta.artist}</div>}
                {meta.album && <div><span className="text-[#787D6B]">Álbum:</span> {meta.album}</div>}
              </div>
            </div>
          )}

          {/* Absolute Path */}
          <div className="p-3 bg-[#141C10] border border-[#2E3A24] rounded-xl text-[11px] text-[#787D6B] break-all">
            <span className="font-bold text-[#D6CEBE]">Ruta Absoluta:</span> {file.absolutePath}
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-[#141C10] border-t border-[#2E3326] flex items-center justify-end">
          <button
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-[#22261C] border border-[#2E3326] text-xs font-bold text-[#FAF6ED] hover:border-[#7FA028] cursor-pointer"
          >
            Cerrar Visor
          </button>
        </div>
      </div>
    </div>
  );
}
