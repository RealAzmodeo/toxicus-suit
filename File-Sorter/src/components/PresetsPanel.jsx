import React, { useState, useEffect } from 'react';

export default function PresetsPanel({ currentPattern, onLoadPattern, setActiveTab }) {
  const [presets, setPresets] = useState([]);
  const [newPresetName, setNewPresetName] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const fetchPresets = async () => {
    try {
      const res = await fetch('/api/presets');
      const data = await res.json();
      setPresets(data);
    } catch (err) {
      console.error('Failed to fetch presets:', err);
    }
  };

  useEffect(() => {
    fetchPresets();
  }, []);

  const handleSavePreset = async (e) => {
    e.preventDefault();
    if (!newPresetName.trim()) return;
    if (!currentPattern.trim()) {
      alert('Cannot save preset: Current sorting pattern is empty!');
      return;
    }

    setIsSaving(true);
    const newPreset = {
      id: Date.now().toString(),
      name: newPresetName.trim(),
      pattern: currentPattern
    };

    try {
      const res = await fetch('/api/presets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ preset: newPreset })
      });
      const data = await res.json();
      if (data.success) {
        setPresets(data.presets);
        setNewPresetName('');
      }
    } catch (err) {
      console.error('Failed to save preset:', err);
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Are you sure you want to delete this preset?')) {
      return;
    }
    try {
      const res = await fetch(`/api/presets/${id}`, { method: 'DELETE' });
      const data = await res.json();
      if (data.success) {
        setPresets(data.presets);
      }
    } catch (err) {
      console.error('Failed to delete preset:', err);
    }
  };

  const handleLoad = (pattern) => {
    onLoadPattern(pattern);
    setActiveTab('sorter'); // redirect back to Sorter tab
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      <div className="view-header">
        <h2 className="view-title">Preset Rules</h2>
        <p className="view-subtitle">Save custom structures for different media types and apply them instantly.</p>
      </div>

      <div className="glass-panel" style={{ padding: '1.5rem' }}>
        <h3 style={{ fontSize: '1.1rem', marginBottom: '0.75rem' }}>Create New Preset</h3>
        <form onSubmit={handleSavePreset} className="form-control-row">
          <input
            type="text"
            className="input-field"
            placeholder="Preset Name (e.g. ComfyUI Renders, FLAC Music Library)"
            value={newPresetName}
            onChange={(e) => setNewPresetName(e.target.value)}
            disabled={isSaving}
          />
          <div style={{ minWidth: '200px', display: 'flex', gap: '0.5rem' }}>
            <span style={{ fontSize: '0.8rem', color: 'var(--text-dim)', alignSelf: 'center', wordBreak: 'break-all' }}>
              Pattern: <code>{currentPattern || '(none)'}</code>
            </span>
          </div>
          <button type="submit" className="btn btn-primary" disabled={isSaving || !currentPattern}>
            {isSaving ? 'Saving...' : 'Save Current Pattern'}
          </button>
        </form>
      </div>

      <div className="presets-grid">
        {presets.length === 0 ? (
          <div className="glass-panel empty-state" style={{ gridColumn: '1 / -1' }}>
            <div className="empty-icon">⭐</div>
            <h3>No Custom Presets</h3>
            <p>Define a pattern in the Sorter panel, then save it here to build shortcuts.</p>
          </div>
        ) : (
          presets.map((preset) => (
            <div key={preset.id} className="glass-panel preset-card">
              <div>
                <div className="preset-title">{preset.name}</div>
                <div style={{ marginTop: '0.75rem' }}>
                  <div className="preset-pattern">{preset.pattern}</div>
                </div>
              </div>

              <div style={{ display: 'flex', gap: '0.5rem', marginTop: '1rem' }}>
                <button
                  className="btn btn-primary"
                  style={{ flexGrow: 1, padding: '0.5rem' }}
                  onClick={() => handleLoad(preset.pattern)}
                >
                  Load Pattern
                </button>
                <button
                  className="btn btn-secondary"
                  style={{ padding: '0.5rem 1rem' }}
                  onClick={() => handleDelete(preset.id)}
                >
                  Delete
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
