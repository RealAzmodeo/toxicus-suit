import React, { useState } from 'react';
import { 
  Search, Filter, FileText, Image as ImageIcon, Music, Video, 
  Archive, Code, Info, Eye, FileSignature, Check, Camera, Bot
} from 'lucide-react';

export default function FileExplorer({ 
  files, 
  selectedFiles, 
  onToggleSelectAll, 
  onToggleSelectFile,
  onOpenPdfInStudio
}) {
  const [search, setSearch] = useState('');
  const [activeCategory, setActiveCategory] = useState('All');
  const [previewFile, setPreviewFile] = useState(null);
  const [textPreviewContent, setTextPreviewContent] = useState('');

  const formatSize = (bytes) => {
    if (!bytes) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const categories = [
    { name: 'All', icon: Filter },
    { name: 'Images', icon: ImageIcon },
    { name: 'Documents', icon: FileText },
    { name: 'Audio', icon: Music },
    { name: 'Videos', icon: Video },
    { name: 'Code', icon: Code },
    { name: 'Archives', icon: Archive }
  ];

  const filteredFiles = files.filter(file => {
    const matchesSearch = (file.fileName || file.name || '').toLowerCase().includes(search.toLowerCase());
    const matchesCategory = activeCategory === 'All' || file.category === activeCategory;
    return matchesSearch && matchesCategory;
  });

  const handlePreview = async (file) => {
    setPreviewFile(file);
    setTextPreviewContent('');
    if (!file.isImage && ['Documents', 'Code'].includes(file.category)) {
      try {
        const res = await fetch(`/api/preview-text?path=${encodeURIComponent(file.absolutePath)}`);
        const data = await res.json();
        if (data.text) setTextPreviewContent(data.text);
      } catch (err) {
        setTextPreviewContent('No se pudo previsualizar el contenido del archivo.');
      }
    }
  };

  const isAllSelected = filteredFiles.length > 0 && filteredFiles.every(f => selectedFiles.has(f.name));

  const getCategoryBadgeClass = (category) => {
    switch (category) {
      case 'Images':
        return 'bg-[#1A2F30] border-[#4B7D7E] text-[#7EC2C4]';
      case 'Documents':
        return 'bg-[#2E3A14] border-[#7FA028] text-[#C2E26E]';
      case 'Audio':
        return 'bg-[#382313] border-[#C66B27] text-[#F0A162]';
      case 'Code':
        return 'bg-[#382A13] border-[#D99B26] text-[#F0D062]';
      case 'Videos':
        return 'bg-[#381614] border-[#B84335] text-[#F28D80]';
      default:
        return 'bg-[#22261C] border-[#2E3326] text-[#787D6B]';
    }
  };

  return (
    <div className="space-y-6">
      {/* Search & Category Filter Bar */}
      <div className="bg-[#181B14] p-4 rounded-2xl flex flex-col md:flex-row items-center justify-between gap-4 border border-[#2E3326]">
        {/* Search Input */}
        <div className="relative w-full md:w-80">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#787D6B]" />
          <input 
            type="text"
            placeholder="Filtrar archivos escaneados..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-10 pr-4 py-2 rounded-xl bg-[#141C10] border border-[#2E3A24] text-[#FAF6ED] text-xs font-mono focus:outline-none focus:border-[var(--node-accent)]"
          />
        </div>

        {/* Category Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto w-full md:w-auto pb-2 md:pb-0">
          {categories.map(cat => {
            const Icon = cat.icon;
            const count = cat.name === 'All' ? files.length : files.filter(f => f.category === cat.name).length;
            const isActive = activeCategory === cat.name;
            return (
              <button
                key={cat.name}
                onClick={() => setActiveCategory(cat.name)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-all ${
                  isActive 
                    ? 'bg-[var(--node-accent)] text-[var(--node-accent-contrast)] font-bold shadow-sm' 
                    : 'bg-[#141C10] text-[#787D6B] hover:text-[#FAF6ED] hover:bg-[#22261C] border border-[#2E3326]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{cat.name}</span>
                <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-mono ${isActive ? 'bg-black/20 text-[var(--node-accent-contrast)] font-bold' : 'bg-[#181B14] text-[#787D6B]'}`}>
                  {count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Files Table Container */}
      <div className="bg-[#181B14] rounded-2xl border border-[#2E3326] overflow-hidden">
        {/* Table Toolbar */}
        <div className="p-4 bg-[#141C10] border-b border-[#2E3326] flex items-center justify-between">
          <div className="flex items-center gap-3">
            <input 
              type="checkbox"
              checked={isAllSelected}
              onChange={() => onToggleSelectAll(filteredFiles.map(f => f.name))}
              className="w-4 h-4 rounded border-[#2E3A24] bg-[#141C10] accent-[var(--node-accent)] cursor-pointer"
            />
            <span className="text-xs font-semibold uppercase tracking-wider text-[#787D6B] font-mono">
              Mostrando {filteredFiles.length} de {files.length} Archivos
            </span>
          </div>
          <span className="text-xs text-[#787D6B] font-mono">
            {selectedFiles.size} seleccionados
          </span>
        </div>

        {filteredFiles.length === 0 ? (
          <div className="p-12 text-center text-[#787D6B] space-y-2">
            <Info className="w-8 h-8 mx-auto opacity-40 text-[var(--node-accent)]" />
            <p className="text-xs font-medium text-[#D6CEBE]">No se encontraron archivos que coincidan con el filtro actual.</p>
          </div>
        ) : (
          <div className="overflow-x-auto max-h-[550px]">
            <table className="w-full text-left text-sm">
              <thead className="sticky top-0 bg-[#141C10] text-[#787D6B] text-xs font-semibold border-b border-[#2E3326] font-mono uppercase tracking-wider">
                <tr>
                  <th className="py-3 px-4 w-10"></th>
                  <th className="py-3 px-4">Nombre del Archivo</th>
                  <th className="py-3 px-4">Categoría</th>
                  <th className="py-3 px-4">Tamaño</th>
                  <th className="py-3 px-4">Metadatos Clave</th>
                  <th className="py-3 px-4 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#2E3326]">
                {filteredFiles.map((file) => {
                  const isSelected = selectedFiles.has(file.name);
                  const isPdf = file.name.toLowerCase().endsWith('.pdf');
                  return (
                    <tr 
                      key={file.name} 
                      className={`hover:bg-[#22261C] transition-colors ${isSelected ? 'bg-[#2E3A14]/30' : ''}`}
                    >
                      <td className="py-3 px-4">
                        <input 
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => onToggleSelectFile(file.name)}
                          className="w-4 h-4 rounded border-[#2E3A24] bg-[#141C10] accent-[var(--node-accent)] cursor-pointer"
                        />
                      </td>
                      <td className="py-3 px-4 font-medium text-[#FAF6ED]">
                        <div className="flex items-center gap-2">
                          {file.isImage ? <ImageIcon className="w-4 h-4 text-[#4B7D7E] shrink-0" /> :
                           file.category === 'Audio' ? <Music className="w-4 h-4 text-[#C66B27] shrink-0" /> :
                           isPdf ? <FileSignature className="w-4 h-4 text-[var(--node-accent)] shrink-0" /> :
                           file.category === 'Documents' ? <FileText className="w-4 h-4 text-[#7FA028] shrink-0" /> :
                           file.category === 'Code' ? <Code className="w-4 h-4 text-[#D99B26] shrink-0" /> :
                           <FileText className="w-4 h-4 text-[#787D6B] shrink-0" />}
                          <span className="truncate max-w-xs font-mono text-xs text-[#FAF6ED]">{file.name}</span>
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <span className={`px-2 py-0.5 rounded-md text-[10px] font-mono font-bold uppercase border ${getCategoryBadgeClass(file.category)}`}>
                          {file.category}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-[#787D6B] font-mono text-xs">
                        {formatSize(file.size)}
                      </td>
                      <td className="py-3 px-4 text-xs text-[#787D6B]">
                        {file.metadata.dimensions && <span className="mr-2 text-[#4B7D7E] font-mono">{file.metadata.dimensions}</span>}
                        {file.metadata.cameraMake && file.metadata.cameraMake !== 'Unknown Make' && (
                          <span className="mr-2 text-[#7FA028] inline-flex items-center gap-1">
                            <Camera className="w-3 h-3" />
                            <span>{file.metadata.cameraMake}</span>
                          </span>
                        )}
                        {file.metadata.artist && file.metadata.artist !== 'Unknown Artist' && (
                          <span className="mr-2 text-[#C66B27] inline-flex items-center gap-1">
                            <Music className="w-3 h-3" />
                            <span>{file.metadata.artist}</span>
                          </span>
                        )}
                        {file.metadata.comfyModel && file.metadata.comfyModel !== 'Not-Comfy' && (
                          <span className="mr-2 text-[#D99B26] font-mono inline-flex items-center gap-1">
                            <Bot className="w-3 h-3" />
                            <span>{file.metadata.comfyModel}</span>
                          </span>
                        )}
                        {!file.metadata.dimensions && !file.metadata.cameraMake && !file.metadata.artist && !file.metadata.comfyModel && (
                          <span className="text-[#364528]">-</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          {isPdf && onOpenPdfInStudio && (
                            <button
                              onClick={() => onOpenPdfInStudio(file.absolutePath)}
                              className="px-2.5 py-1 rounded-lg text-xs bg-[var(--node-accent)] text-[var(--node-accent-contrast)] font-bold flex items-center gap-1 transition hover:opacity-90 active:scale-95"
                              title="Abrir en PDF Studio para firmar o rellenar"
                            >
                              <FileSignature className="w-3.5 h-3.5" />
                              <span>PDF Studio</span>
                            </button>
                          )}
                          <button
                            onClick={() => handlePreview(file)}
                            className="px-2.5 py-1 rounded-lg text-xs bg-[#1F2718] border border-[#364528] text-[#FAF6ED] hover:border-[var(--node-accent)] flex items-center gap-1 transition"
                          >
                            <Eye className="w-3.5 h-3.5 text-[#787D6B]" />
                            <span>Inspeccionar</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* File Inspection Modal (Dark Vintage Lab Style) */}
      {previewFile && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-in fade-in duration-200">
          <div className="bg-[#181B14] w-full max-w-3xl rounded-3xl overflow-hidden border border-[#2E3326] shadow-2xl flex flex-col max-h-[85vh]">
            <div className="px-6 py-4 bg-[#141C10] border-b border-[#2E3326] flex items-center justify-between">
              <div className="flex items-center gap-2 truncate">
                <Info className="w-5 h-5 text-[var(--node-accent)] shrink-0" />
                <h3 className="font-display font-semibold text-[#FAF6ED] text-sm truncate max-w-lg">{previewFile.name}</h3>
              </div>
              <div className="flex items-center gap-2">
                {previewFile.name.toLowerCase().endsWith('.pdf') && onOpenPdfInStudio && (
                  <button
                    onClick={() => {
                      const p = previewFile.absolutePath;
                      setPreviewFile(null);
                      onOpenPdfInStudio(p);
                    }}
                    className="px-3 py-1 rounded-xl text-xs bg-[var(--node-accent)] text-[var(--node-accent-contrast)] font-bold flex items-center gap-1"
                  >
                    <FileSignature className="w-3.5 h-3.5" />
                    <span>Abrir en PDF Studio</span>
                  </button>
                )}
                <button 
                  onClick={() => setPreviewFile(null)}
                  className="px-3 py-1 rounded-xl text-xs bg-[#22261C] text-[#787D6B] hover:text-[#FAF6ED] transition-colors"
                >
                  Cerrar
                </button>
              </div>
            </div>

            <div className="p-6 overflow-y-auto space-y-6">
              {/* Media Preview Viewport */}
              {previewFile.isImage ? (
                <div className="bg-[#11180E] rounded-2xl p-4 flex items-center justify-center min-h-[250px] border border-[#2E3A24]">
                  <img 
                    src={`/api/view-image?path=${encodeURIComponent(previewFile.absolutePath)}`}
                    alt={previewFile.name}
                    className="max-h-[350px] rounded object-contain shadow-lg"
                  />
                </div>
              ) : textPreviewContent ? (
                <div className="bg-[#11180E] rounded-2xl p-4 font-mono text-xs text-[#D6CEBE] max-h-[250px] overflow-y-auto border border-[#2E3A24] whitespace-pre-wrap leading-relaxed">
                  {textPreviewContent}
                </div>
              ) : null}

              {/* Attributes Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                <div className="bg-[#22261C] p-3 rounded-2xl border border-[#2E3326]">
                  <span className="text-[10px] font-semibold text-[#787D6B] uppercase block mb-1 font-mono">Tamaño de Archivo</span>
                  <span className="text-sm font-mono text-[var(--node-accent)] font-bold">{formatSize(previewFile.size)}</span>
                </div>
                <div className="bg-[#22261C] p-3 rounded-2xl border border-[#2E3326]">
                  <span className="text-[10px] font-semibold text-[#787D6B] uppercase block mb-1 font-mono">Extensión</span>
                  <span className="text-sm font-mono text-[#FAF6ED] font-bold">{previewFile.ext}</span>
                </div>
                <div className="bg-[#22261C] p-3 rounded-2xl border border-[#2E3326]">
                  <span className="text-[10px] font-semibold text-[#787D6B] uppercase block mb-1 font-mono">Categoría</span>
                  <span className="text-sm font-medium text-[#FAF6ED]">{previewFile.category}</span>
                </div>
              </div>

              {/* Advanced Metadata Breakdown */}
              <div className="space-y-2">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-[#787D6B] font-mono">Etiquetas de Metadatos</h4>
                <div className="bg-[#22261C] p-4 rounded-2xl border border-[#2E3326] space-y-2 text-xs">
                  {Object.entries(previewFile.metadata).map(([key, val]) => {
                    if (!val || val === 'Not-Comfy' || val === 'Unknown Make' || val === 'Unknown Artist') return null;
                    return (
                      <div key={key} className="flex items-center justify-between border-b border-[#2E3326] pb-1.5">
                        <span className="text-[#787D6B] capitalize">{key.replace(/([A-Z])/g, ' $1')}</span>
                        <span className="font-mono text-[#FAF6ED]">{String(val)}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
