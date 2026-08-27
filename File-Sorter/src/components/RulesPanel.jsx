import React from 'react';

const RULE_BADGES = [
  { label: 'File Category', tag: '[type]', desc: 'e.g. Images, Audio, Documents' },
  { label: 'File Ext', tag: '[ext]', desc: 'e.g. png, mp3' },
  { label: 'Comfy UI Model', tag: '[comfy_model]', desc: 'Diffusion checkpoint name' },
  { label: 'Created Year', tag: '[year]', desc: 'Birth year' },
  { label: 'Created Month', tag: '[month]', desc: 'Birth month (01-12)' },
  { label: 'Created Day', tag: '[day]', desc: 'Birth day (01-31)' },
  { label: 'Photo Taken Year', tag: '[taken_year]', desc: 'EXIF Date Taken Year' },
  { label: 'Photo Taken Month', tag: '[taken_month]', desc: 'EXIF Date Taken Month' },
  { label: 'Audio Artist', tag: '[artist]', desc: 'ID3 Artist name' },
  { label: 'Audio Album', tag: '[album]', desc: 'ID3 Album name' },
  { label: 'Audio Year', tag: '[audio_year]', desc: 'ID3 release year' },
  { label: 'PDF Author', tag: '[pdf_author]', desc: 'PDF Metadata Author' }
];

const PRESETS_TEMPLATES = [
  { name: 'ComfyUI Generated Art', pattern: 'ComfyUI/[comfy_model]/[year]-[month]' },
  { name: 'Photos organized by Camera & Date', pattern: 'Photos/[camera_model]/[taken_year]/[taken_month]' },
  { name: 'Music Library (Artist / Album)', pattern: 'Music/[artist]/[album]' },
  { name: 'Documents by Author & Year', pattern: 'Documents/[pdf_author]/[year]' },
  { name: 'General File-Type Sorting', pattern: '[type]/[ext]' },
  { name: 'Simple Date Archive (Year/Month)', pattern: 'Archive/[year]/[month]' }
];

export default function RulesPanel({ pattern, setPattern }) {
  const handleBadgeClick = (tag) => {
    // Append tag to pattern (checking slash placement)
    if (!pattern) {
      setPattern(tag);
    } else if (pattern.endsWith('/')) {
      setPattern(pattern + tag);
    } else {
      setPattern(pattern + '/' + tag);
    }
  };

  const handleSelectTemplate = (e) => {
    const val = e.target.value;
    if (val) {
      setPattern(val);
      e.target.value = ''; // Reset select
    }
  };

  return (
    <div className="config-card glass-panel">
      <h3 style={{ fontSize: '1.2rem', marginBottom: '0.25rem' }}>Sorting Rules</h3>
      <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>
        Build a folder path pattern. Use placeholders to sort dynamically.
      </p>

      <div className="input-group" style={{ marginTop: '0.5rem' }}>
        <label className="input-label">Select Template</label>
        <div className="select-wrapper">
          <select onChange={handleSelectTemplate}>
            <option value="">-- Choose a standard template --</option>
            {PRESETS_TEMPLATES.map((tmpl, idx) => (
              <option key={idx} value={tmpl.pattern}>
                {tmpl.name} ({tmpl.pattern})
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="input-group">
        <label className="input-label">Folder Structure Pattern</label>
        <input
          type="text"
          className="input-field"
          placeholder="e.g. [type]/[year]/[month]"
          value={pattern}
          onChange={(e) => setPattern(e.target.value)}
        />
        <div style={{ fontSize: '0.75rem', color: 'var(--text-dim)', marginTop: '0.2rem' }}>
          Use slashes <code>/</code> to define subfolders.
        </div>
      </div>

      <div className="input-group">
        <label className="input-label">Click placeholders to inject:</label>
        <div className="badge-group">
          {RULE_BADGES.map((badge, idx) => (
            <button
              key={idx}
              type="button"
              className="rule-badge"
              title={badge.desc}
              onClick={() => handleBadgeClick(badge.tag)}
            >
              {badge.tag}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
