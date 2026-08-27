import React, { useState, useEffect } from 'react';

export default function HistoryPanel() {
  const [history, setHistory] = useState([]);
  const [expandedId, setExpandedId] = useState(null);
  const [loadingId, setLoadingId] = useState(null);

  const fetchHistory = async () => {
    try {
      const res = await fetch('/api/history');
      const data = await res.json();
      setHistory(data);
    } catch (err) {
      console.error('Failed to fetch history:', err);
    }
  };

  useEffect(() => {
    fetchHistory();
  }, []);

  const handleUndo = async (id) => {
    if (!window.confirm('Are you sure you want to UNDO this operation? This will move files back or delete copies.')) {
      return;
    }
    setLoadingId(id);
    try {
      const res = await fetch('/api/history/undo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ historyId: id })
      });
      const result = await res.json();
      if (result.success) {
        alert(`Undo completed! Reverted ${result.undoneCount} file actions.`);
        fetchHistory();
      } else {
        alert(`Undo failed: ${result.error}`);
      }
    } catch (err) {
      alert(`Undo failed: ${err.message}`);
    } finally {
      setLoadingId(null);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Remove this record from history log? (Files will NOT be modified)')) {
      return;
    }
    try {
      const res = await fetch(`/api/history/${id}`, { method: 'DELETE' });
      const data = await res.json();
      if (data.success) {
        fetchHistory();
      }
    } catch (err) {
      console.error('Failed to delete history record:', err);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      <div className="view-header">
        <h2 className="view-title">History & Undo Logs</h2>
        <p className="view-subtitle">Review previous sorting sessions and revert modifications.</p>
      </div>

      <div className="history-list">
        {history.length === 0 ? (
          <div className="glass-panel empty-state">
            <div className="empty-icon">⏳</div>
            <h3>No Sorting History</h3>
            <p>Runs you perform will be saved here so you can preview details or trigger a roll-back.</p>
          </div>
        ) : (
          history.map((record) => (
            <div key={record.id} className="glass-panel history-card" style={{ display: 'flex', flexDirection: 'column' }}>
              <div className="history-header">
                <div>
                  <span style={{ fontWeight: 700, fontSize: '1.1rem', marginRight: '1rem' }}>
                    Session: {new Date(record.date).toLocaleString()}
                  </span>
                  <span className="type-badge" style={{
                    background: record.mode === 'copy' ? 'var(--accent-light)' : 'rgba(239,68,68,0.12)',
                    color: record.mode === 'copy' ? '#60a5fa' : '#f87171'
                  }}>
                    {record.mode.toUpperCase()} MODE
                  </span>
                </div>
                
                <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                  {record.undone && (
                    <span className="alert-undone">Undone</span>
                  )}
                  
                  {!record.undone && (
                    <button
                      className="btn btn-danger"
                      style={{ padding: '0.4rem 0.8rem', fontSize: '0.8rem' }}
                      onClick={() => handleUndo(record.id)}
                      disabled={loadingId !== null}
                    >
                      {loadingId === record.id ? 'Undoing...' : 'Undo'}
                    </button>
                  )}
                  
                  <button
                    className="btn btn-secondary"
                    style={{ padding: '0.4rem 0.8rem', fontSize: '0.8rem' }}
                    onClick={() => handleDelete(record.id)}
                  >
                    Clear Log
                  </button>
                  
                  <button
                    className="btn btn-secondary"
                    style={{ padding: '0.4rem 0.8rem', fontSize: '0.8rem' }}
                    onClick={() => setExpandedId(expandedId === record.id ? null : record.id)}
                  >
                    {expandedId === record.id ? 'Collapse' : 'Expand'}
                  </button>
                </div>
              </div>

              <div className="history-details">
                <div>
                  <strong>Source Path:</strong> <span style={{ fontFamily: 'monospace' }}>{record.sourceDir}</span>
                </div>
                <div>
                  <strong>Destination Path:</strong> <span style={{ fontFamily: 'monospace' }}>{record.targetDir}</span>
                </div>
                <div>
                  <strong>Conflict Rule:</strong> <span>{record.conflictResolution}</span>
                </div>
                <div>
                  <strong>Files Processed:</strong> <span>{record.operations.length}</span>
                </div>
              </div>

              {expandedId === record.id && (
                <div className="history-ops-preview">
                  <div style={{ fontWeight: 600, fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '0.5rem', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.2rem' }}>
                    File Actions Log
                  </div>
                  {record.operations.map((op, idx) => (
                    <div key={idx} className="history-op-row">
                      <div style={{ flex: 1, textOverflow: 'ellipsis', overflow: 'hidden', whiteSpace: 'nowrap' }} title={op.source}>
                        {op.source.split('/').pop()}
                      </div>
                      <div style={{ color: 'var(--text-dim)' }}>➔</div>
                      <div style={{ flex: 1.5, textOverflow: 'ellipsis', overflow: 'hidden', whiteSpace: 'nowrap', color: 'var(--success)' }} title={op.target}>
                        {op.target.replace(record.targetDir, '')}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
