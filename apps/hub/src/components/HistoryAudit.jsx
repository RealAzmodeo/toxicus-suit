import React, { useState, useEffect } from 'react';
import { 
  History, RotateCcw, Trash2, Clock, Zap, Edit3, FolderTree, FileSignature
} from 'lucide-react';

export default function HistoryAudit({ onRefresh }) {
  const [historyList, setHistoryList] = useState([]);
  const [loading, setLoading] = useState(false);
  const [undoingId, setUndoingId] = useState(null);

  const fetchHistory = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/history');
      const data = await res.json();
      if (Array.isArray(data)) setHistoryList(data);
    } catch (err) {
      console.error('Failed fetching history:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchHistory();
  }, []);

  const handleUndo = async (recordId) => {
    if (!confirm('¿Estás seguro de deshacer esta operación? Los archivos se restaurarán a su estado anterior.')) return;
    setUndoingId(recordId);
    try {
      const res = await fetch('/api/history/undo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ historyId: recordId })
      });
      const data = await res.json();

      if (data.success) {
        alert('¡Operación revertida con éxito!');
        fetchHistory();
        onRefresh();
      } else {
        alert(`Fallo al deshacer: ${data.error}`);
      }
    } catch (err) {
      alert(`Error de red: ${err.message}`);
    } finally {
      setUndoingId(null);
    }
  };

  const handleDeleteRecord = async (recordId) => {
    try {
      await fetch(`/api/history/${recordId}`, { method: 'DELETE' });
      fetchHistory();
    } catch (err) {}
  };

  const getOpBadge = (op) => {
    switch (op) {
      case 'Compress':
        return { icon: Zap, label: 'Compresión', color: 'bg-[#2E3A14] text-[var(--node-accent)] border-[#7FA028]' };
      case 'Rename':
        return { icon: Edit3, label: 'Renombrado', color: 'bg-[#382A13] text-[#F0D062] border-[#D99B26]' };
      case 'Sort':
        return { icon: FolderTree, label: 'Clasificación', color: 'bg-[#382313] text-[#F0A162] border-[#C66B27]' };
      case 'PDF Edit / Sign':
        return { icon: FileSignature, label: 'Firma / PDF', color: 'bg-[#1A2F30] text-[#7EC2C4] border-[#4B7D7E]' };
      default:
        return { icon: History, label: op, color: 'bg-[#22261C] text-[#787D6B] border-[#2E3326]' };
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-[#181B14] p-6 rounded-3xl border border-[#2E3326] space-y-4">
        <div className="flex items-center justify-between border-b border-[#2E3326] pb-4">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-2xl bg-[#22261C] border border-[#2E3326] text-[var(--node-accent)]">
              <History className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display font-bold text-sm text-[#FAF6ED] uppercase tracking-wider">Historial de Operaciones &amp; Auditoría</h2>
              <p className="text-xs text-[#787D6B]">Registro inmutable de acciones realizadas con capacidad de reversión (*Undo*)</p>
            </div>
          </div>
          <button 
            onClick={fetchHistory} 
            className="px-3 py-1.5 rounded-xl bg-[#141C10] border border-[#2E3A24] text-xs font-mono text-[#D6CEBE] hover:text-[#FAF6ED] transition-colors"
          >
            Actualizar
          </button>
        </div>

        {historyList.length === 0 ? (
          <div className="p-12 text-center text-[#787D6B] space-y-2 border border-dashed border-[#2E3326] rounded-2xl bg-[#141C10]">
            <Clock className="w-8 h-8 mx-auto opacity-30 text-[var(--node-accent)]" />
            <p className="text-xs font-medium text-[#FAF6ED]">No hay operaciones registradas aún</p>
            <p className="text-[11px]">Las acciones de compresión, renombrado, organización o firma aparecerán registradas aquí.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {historyList.map(record => {
              const badge = getOpBadge(record.operation);
              const BadgeIcon = badge.icon;
              return (
                <div key={record.id} className="p-4 rounded-2xl bg-[#141C10] border border-[#2E3A24] flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="flex items-start gap-3">
                    <span className={`px-2.5 py-1 rounded-xl text-xs font-mono font-bold flex items-center gap-1.5 border shrink-0 ${badge.color}`}>
                      <BadgeIcon className="w-3.5 h-3.5" />
                      <span>{badge.label}</span>
                    </span>
                    <div>
                      <div className="text-xs font-mono font-bold text-[#FAF6ED]">{record.details || record.operation}</div>
                      <div className="text-[11px] text-[#787D6B] font-mono mt-0.5">
                        {new Date(record.timestamp).toLocaleString('es-ES')} &bull; Carpeta: <span className="text-[#D6CEBE]">{record.directory}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 self-end md:self-auto">
                    {record.undoAvailable && (
                      <button
                        onClick={() => handleUndo(record.id)}
                        disabled={undoingId === record.id}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#1F2718] border border-[#364528] text-xs font-bold text-[#FAF6ED] hover:border-[var(--node-accent)] transition-all"
                        title="Deshacer y restaurar archivos a su estado previo"
                      >
                        <RotateCcw className={`w-3.5 h-3.5 text-[var(--node-accent)] ${undoingId === record.id ? 'animate-spin' : ''}`} />
                        <span>Deshacer</span>
                      </button>
                    )}
                    <button
                      onClick={() => handleDeleteRecord(record.id)}
                      className="p-1.5 rounded-xl text-[#787D6B] hover:text-rose-400 hover:bg-[#22261C] transition-colors"
                      title="Eliminar del historial"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
