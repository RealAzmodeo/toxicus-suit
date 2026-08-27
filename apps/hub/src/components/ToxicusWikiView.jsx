import React, { useState, useEffect } from 'react';
import { 
  Brain, Search, BookOpen, ExternalLink, Calendar, User, 
  Trash2, Save, FileText, Image as ImageIcon, Sparkles, 
  Tag, DownloadCloud, ArrowRight, Zap, Eraser, Edit3 
} from 'lucide-react';
import ToxicusBadge from '../../../../packages/toxicus-core/components/ToxicusBadge';

export default function ToxicusWikiView({ onLaunchApp }) {
  const [articles, setArticles] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedArticle, setSelectedArticle] = useState(null);
  const [activeTag, setActiveTag] = useState('All');
  const [notesDraft, setNotesDraft] = useState('');
  const [isSavingNotes, setIsSavingNotes] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  const fetchArticles = async () => {
    setIsLoading(true);
    try {
      const res = await fetch('/api/brain/articles');
      const data = await res.json();
      const list = Array.isArray(data) ? data : (data.articles || []);
      setArticles(list);
      if (list.length > 0 && !selectedArticle) {
        setSelectedArticle(list[0]);
        setNotesDraft(list[0].notes || '');
      }
    } catch (err) {
      console.warn('Error fetching Brain articles:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchArticles();
  }, []);

  const handleSelectArticle = (art) => {
    setSelectedArticle(art);
    setNotesDraft(art.notes || '');
  };

  const handleSaveNotes = async () => {
    if (!selectedArticle) return;
    setIsSavingNotes(true);
    try {
      const res = await fetch('/api/brain/notes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: selectedArticle.id, notes: notesDraft })
      });
      if (res.ok) {
        setSelectedArticle(prev => ({ ...prev, notes: notesDraft }));
        fetchArticles();
      }
    } catch (err) {
      console.error('Error saving notes:', err);
    } finally {
      setIsSavingNotes(false);
    }
  };

  const handleDeleteArticle = async (id) => {
    if (!id) return;
    try {
      await fetch(`/api/brain/articles/${id}`, { method: 'DELETE' });
      setSelectedArticle(null);
      fetchArticles();
    } catch (err) {
      console.error('Error deleting article:', err);
    }
  };

  const filteredArticles = articles.filter(a => {
    const q = searchQuery.toLowerCase();
    const matchesSearch = !q || (a.title && a.title.toLowerCase().includes(q)) ||
                          (a.summary && a.summary.toLowerCase().includes(q)) ||
                          (a.domain && a.domain.toLowerCase().includes(q));
    const matchesTag = activeTag === 'All' || (a.tags && a.tags.includes(activeTag));
    return matchesSearch && matchesTag;
  });

  return (
    <div className="space-y-4">
      {/* Header Banner */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 pb-4 border-b border-[#2E3326]">
        <div>
          <h2 className="text-base font-extrabold text-[#FAF6ED] tracking-tight flex items-center gap-2">
            <Brain className="w-5 h-5 text-[#7FA028]" />
            <span>Toxicus Brain &amp; Knowledge Wiki</span>
          </h2>
          <p className="text-xs text-[#787D6B]">
            Base de conocimiento e índice inteligente de páginas web y activos scrapeados
          </p>
        </div>

        {/* Search Input */}
        <div className="relative w-full md:w-80">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#787D6B]" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Buscar en el conocimiento indexado..."
            className="w-full bg-[#141C10] border border-[#2E3A24] text-[#FAF6ED] text-xs font-mono rounded-xl pl-10 pr-4 py-2 focus:outline-none focus:border-[#7FA028]"
          />
        </div>
      </div>

      {/* Main Workspace: Left List + Right Reader & Notes */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 min-h-[600px]">
        {/* Left Column: Topics List (4 cols) */}
        <div className="lg:col-span-4 bg-[#141C10] border border-[#2E3326] rounded-2xl p-4 flex flex-col space-y-3">
          <div className="flex items-center justify-between text-xs font-mono text-[#787D6B] pb-2 border-b border-[#2E3326]">
            <span>{filteredArticles.length} Artículos Indexados</span>
          </div>

          <div className="flex-1 overflow-y-auto space-y-2 max-h-[580px] pr-1">
            {filteredArticles.length === 0 ? (
              <div className="p-8 text-center text-[#787D6B] font-mono text-xs">
                No hay temas indexados aún. Usa Toxicus Harvester para scrapear contenido y se guardará aquí automáticamente.
              </div>
            ) : (
              filteredArticles.map((art) => {
                const isSelected = selectedArticle?.id === art.id;
                return (
                  <div
                    key={art.id}
                    onClick={() => handleSelectArticle(art)}
                    className={`p-3.5 rounded-xl border transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-[#22261C] border-[#7FA028] shadow-md'
                        : 'bg-[#181B14] border-[#2E3326] hover:border-[#364528]'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-[10px] font-mono font-bold text-[#7FA028] uppercase truncate max-w-[140px]">
                        {art.domain || 'Web'}
                      </span>
                      <span className="text-[9px] font-mono text-[#787D6B]">
                        {new Date(art.createdAt).toLocaleDateString('es-ES')}
                      </span>
                    </div>
                    <h4 className="text-xs font-bold text-[#FAF6ED] line-clamp-2 leading-tight">
                      {art.title || 'Sin Título'}
                    </h4>
                    <div className="flex items-center gap-2 mt-2 text-[10px] font-mono text-[#787D6B]">
                      <span>{art.assets?.length || 0} archivos</span>
                      {art.notes && <span className="text-[#A6C758]">• Con notas</span>}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Right Column: Article Details, Markdown Notes & Pipeline Trigger (8 cols) */}
        <div className="lg:col-span-8 bg-[#181B14] border border-[#2E3326] rounded-2xl p-6 flex flex-col justify-between shadow-xl">
          {selectedArticle ? (
            <div className="space-y-5">
              {/* Article Header */}
              <div className="pb-4 border-b border-[#2E3326] flex items-start justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2 mb-1.5">
                    <ToxicusBadge variant="toxic">{selectedArticle.domain}</ToxicusBadge>
                    {selectedArticle.author && (
                      <span className="text-xs font-mono text-[#787D6B] flex items-center gap-1">
                        <User className="w-3 h-3 text-[#7FA028]" />
                        <span>{selectedArticle.author}</span>
                      </span>
                    )}
                  </div>
                  <h3 className="text-base font-extrabold text-[#FAF6ED] tracking-tight">
                    {selectedArticle.title}
                  </h3>
                  {selectedArticle.sourceUrl && (
                    <a
                      href={selectedArticle.sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs font-mono text-[#7FA028] hover:underline flex items-center gap-1 mt-1 truncate max-w-xl"
                    >
                      <ExternalLink className="w-3 h-3" />
                      <span>{selectedArticle.sourceUrl}</span>
                    </a>
                  )}
                </div>

                <button
                  onClick={() => handleDeleteArticle(selectedArticle.id)}
                  className="p-2 rounded-xl text-[#787D6B] hover:text-[#F28D80] hover:bg-[#22261C] transition-colors cursor-pointer"
                  title="Eliminar de la Wiki"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>

              {/* Scraped Summary */}
              {selectedArticle.summary && (
                <div className="p-4 bg-[#141C10] border border-[#2E3A24] rounded-2xl space-y-2">
                  <div className="text-[10px] font-mono uppercase font-bold text-[#787D6B] flex items-center gap-1">
                    <BookOpen className="w-3 h-3 text-[#7FA028]" />
                    <span>Contenido Extraído</span>
                  </div>
                  <p className="text-xs text-[#D6CEBE] leading-relaxed whitespace-pre-line max-h-40 overflow-y-auto pr-2 font-serif">
                    {selectedArticle.summary}
                  </p>
                </div>
              )}

              {/* Downloaded Assets Pipeline Bar */}
              {selectedArticle.assets && selectedArticle.assets.length > 0 && (
                <div className="p-4 bg-[#22261C] border border-[#2E3326] rounded-2xl space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="text-xs font-bold text-[#FAF6ED] flex items-center gap-2">
                      <DownloadCloud className="w-4 h-4 text-[#7FA028]" />
                      <span>Archivos Descargados ({selectedArticle.assets.length})</span>
                    </div>
                    <span className="text-[10px] font-mono text-[#787D6B]">
                      Carpeta: {selectedArticle.directory}
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-2 pt-1">
                    <button
                      onClick={() => {
                        const fileNames = selectedArticle.assets.map(a => a.filename).join(',');
                        window.open(`http://localhost:3005/?folder=${encodeURIComponent(selectedArticle.directory)}&files=${encodeURIComponent(fileNames)}`, '_blank');
                      }}
                      className="px-3 py-1.5 rounded-xl bg-[#1F2718] border border-[#364528] text-[#FAF6ED] hover:border-[#7FA028] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                    >
                      <Eraser className="w-3.5 h-3.5 text-[#7FA028]" />
                      <span>Limpiar con IA</span>
                    </button>
                    <button
                      onClick={() => {
                        const fileNames = selectedArticle.assets.map(a => a.filename).join(',');
                        window.open(`http://localhost:3002/?folder=${encodeURIComponent(selectedArticle.directory)}&files=${encodeURIComponent(fileNames)}`, '_blank');
                      }}
                      className="px-3 py-1.5 rounded-xl bg-[#1F2718] border border-[#364528] text-[#FAF6ED] hover:border-[#7FA028] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                    >
                      <Zap className="w-3.5 h-3.5 text-[#7FA028]" />
                      <span>Comprimir (Pixel)</span>
                    </button>
                    <button
                      onClick={() => {
                        const fileNames = selectedArticle.assets.map(a => a.filename).join(',');
                        window.open(`http://localhost:3001/?folder=${encodeURIComponent(selectedArticle.directory)}&files=${encodeURIComponent(fileNames)}`, '_blank');
                      }}
                      className="px-3 py-1.5 rounded-xl bg-[#1F2718] border border-[#364528] text-[#FAF6ED] hover:border-[#7FA028] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5 text-[#7FA028]" />
                      <span>Renombrar (FileOps)</span>
                    </button>
                  </div>
                </div>
              )}

              {/* User Markdown Notes Editor */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-[#FAF6ED] flex items-center gap-1.5">
                    <FileText className="w-3.5 h-3.5 text-[#7FA028]" />
                    <span>Notas Personales de la Wiki (Markdown)</span>
                  </label>
                  <button
                    onClick={handleSaveNotes}
                    disabled={isSavingNotes}
                    className="px-3 py-1 rounded-xl bg-[#7FA028] text-[#0E1206] font-bold text-xs flex items-center gap-1 hover:bg-[#8EB32D] cursor-pointer shadow-md disabled:opacity-50"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>{isSavingNotes ? 'Guardando...' : 'Guardar Notas'}</span>
                  </button>
                </div>
                <textarea
                  value={notesDraft}
                  onChange={(e) => setNotesDraft(e.target.value)}
                  placeholder="Escribe tus notas, ideas o prompts sobre este tema en formato Markdown..."
                  rows={6}
                  className="w-full bg-[#141C10] border border-[#2E3A24] text-[#FAF6ED] text-xs font-mono rounded-xl p-3 focus:outline-none focus:border-[#7FA028]"
                />
              </div>
            </div>
          ) : (
            <div className="h-full flex items-center justify-center p-12 text-[#787D6B] font-mono text-xs">
              Selecciona un artículo en el panel izquierdo para leer o editar notas.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
