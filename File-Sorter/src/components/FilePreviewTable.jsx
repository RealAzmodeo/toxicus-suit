import React, { useState } from 'react';

const formatSize = (bytes) => {
  if (bytes === 0) return '0 Bytes';
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
};

export default function FilePreviewTable({ files, pattern, targetDir }) {
  const [activeCategory, setActiveCategory] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedMetaFile, setSelectedMetaFile] = useState(null);

  // Evaluate the path for each file based on pattern
  const evaluatePath = (file) => {
    if (!pattern) return file.fileName;

    let evalPath = pattern;

    // Helper to format Date Taken or fallback
    const getTakenDate = (dateStr) => {
      if (!dateStr) return null;
      return new Date(dateStr);
    };

    const taken = getTakenDate(file.metadata.dateTaken);
    const created = new Date(file.birthtime);

    const takenYear = taken ? taken.getFullYear() : created.getFullYear();
    const takenMonth = taken ? String(taken.getMonth() + 1).padStart(2, '0') : String(created.getMonth() + 1).padStart(2, '0');
    const takenDay = taken ? String(taken.getDate()).padStart(2, '0') : String(created.getDate()).padStart(2, '0');

    const createdYear = created.getFullYear();
    const createdMonth = String(created.getMonth() + 1).padStart(2, '0');
    const createdDay = String(created.getDate()).padStart(2, '0');

    // Replace placeholders
    evalPath = evalPath
      .replace(/\[type\]/g, file.category)
      .replace(/\[ext\]/g, file.ext.replace('.', '').toLowerCase())
      .replace(/\[ext_upper\]/g, file.ext.replace('.', '').toUpperCase())
      .replace(/\[comfy_model\]/g, file.metadata.comfyModel || 'Not-Comfy')
      .replace(/\[year\]/g, String(createdYear))
      .replace(/\[month\]/g, String(createdMonth))
      .replace(/\[day\]/g, String(createdDay))
      .replace(/\[taken_year\]/g, String(takenYear))
      .replace(/\[taken_month\]/g, String(takenMonth))
      .replace(/\[taken_day\]/g, String(takenDay))
      .replace(/\[camera_make\]/g, file.metadata.cameraMake || 'Unknown Make')
      .replace(/\[camera_model\]/g, file.metadata.cameraModel || 'Unknown Model')
      .replace(/\[artist\]/g, file.metadata.artist || 'Unknown Artist')
      .replace(/\[album\]/g, file.metadata.album || 'Unknown Album')
      .replace(/\[genre\]/g, file.metadata.genre || 'Unknown Genre')
      .replace(/\[audio_year\]/g, file.metadata.audioYear || 'Unknown Year')
      .replace(/\[pdf_author\]/g, file.metadata.pdfAuthor || 'Unknown Author')
      .replace(/\[pdf_creator\]/g, file.metadata.pdfCreator || 'Unknown Creator');

    // Clean up double slashes, trailing/leading slashes
    evalPath = evalPath.replace(/\/+/g, '/');
    if (evalPath.startsWith('/')) evalPath = evalPath.substring(1);
    if (evalPath.endsWith('/')) evalPath = evalPath.substring(0, evalPath.length - 1);

    // Join with target folder
    const targetFolder = targetDir ? targetDir.replace(/\\/g, '/') : '';
    const delimiter = targetFolder && !targetFolder.endsWith('/') ? '/' : '';
    
    return `${targetFolder}${delimiter}${evalPath}/${file.fileName}`;
  };

  const categories = ['All', 'Images', 'Audio', 'Videos', 'Documents', 'Archives', 'Code', 'Other'];

  // Filter & search files
  const filteredFiles = files.filter((file) => {
    const matchesCategory = activeCategory === 'All' || file.category === activeCategory;
    const q = searchQuery.toLowerCase();
    const matchesSearch =
      file.fileName.toLowerCase().includes(q) ||
      file.absolutePath.toLowerCase().includes(q) ||
      (file.metadata.comfyModel && file.metadata.comfyModel.toLowerCase().includes(q)) ||
      (file.metadata.artist && file.metadata.artist.toLowerCase().includes(q)) ||
      (file.metadata.cameraModel && file.metadata.cameraModel.toLowerCase().includes(q));

    return matchesCategory && matchesSearch;
  });

  return (
    <div className="preview-card glass-panel" style={{ flexGrow: 1 }}>
      <div className="preview-header">
        <ul className="filter-bar">
          {categories.map((cat) => (
            <li
              key={cat}
              className={`filter-tab ${activeCategory === cat ? 'active' : ''}`}
              onClick={() => setActiveCategory(cat)}
            >
              {cat}
            </li>
          ))}
        </ul>

        <div className="search-wrapper">
          <span className="search-icon">🔍</span>
          <input
            type="text"
            className="input-field"
            placeholder="Search files..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            style={{ paddingLeft: '2.25rem' }}
          />
        </div>
      </div>

      <div className="table-container">
        {filteredFiles.length === 0 ? (
          <div className="empty-state">
            <div className="empty-icon">📂</div>
            <h3>No Files Found</h3>
            <p>Please enter a directory, toggle recursion, and scan to load files.</p>
          </div>
        ) : (
          <table className="preview-table">
            <thead>
              <tr>
                <th>File Name</th>
                <th>Category</th>
                <th>Size</th>
                <th>Metadata</th>
                <th>Target Sort Destination</th>
              </tr>
            </thead>
            <tbody>
              {filteredFiles.map((file, idx) => {
                const targetPath = evaluatePath(file);
                return (
                  <tr key={idx}>
                    <td title={file.absolutePath}>{file.fileName}</td>
                    <td>
                      <span className={`type-badge type-${file.category}`}>
                        {file.category}
                      </span>
                    </td>
                    <td>{formatSize(file.size)}</td>
                    <td>
                      <span
                        className="meta-trigger"
                        onClick={() => setSelectedMetaFile(file)}
                      >
                        Inspect Tags
                      </span>
                    </td>
                    <td title={targetPath} style={{ color: 'var(--success)' }}>
                      {targetPath}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      <div style={{ marginTop: '0.75rem', fontSize: '0.8rem', color: 'var(--text-dim)' }}>
        Showing {filteredFiles.length} of {files.length} loaded files.
      </div>

      {/* Metadata Inspector Modal */}
      {selectedMetaFile && (
        <div className="modal-overlay" onClick={() => setSelectedMetaFile(null)}>
          <div className="modal-content glass-panel" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="modal-title">Metadata Inspector</h3>
              <p style={{ color: 'var(--text-muted)', fontSize: '0.8rem', marginTop: '0.2rem' }}>
                {selectedMetaFile.fileName}
              </p>
            </div>

            <div className="meta-grid" style={{ maxHeight: '350px', overflowY: 'auto' }}>
              <div className="meta-key">File Size</div>
              <div className="meta-value">{formatSize(selectedMetaFile.size)}</div>

              <div className="meta-key">Category</div>
              <div className="meta-value">{selectedMetaFile.category}</div>

              <div className="meta-key">Birthtime</div>
              <div className="meta-value">{new Date(selectedMetaFile.birthtime).toLocaleString()}</div>

              <div className="meta-key">Modified</div>
              <div className="meta-value">{new Date(selectedMetaFile.mtime).toLocaleString()}</div>

              {selectedMetaFile.category === 'Images' && (
                <>
                  <div className="meta-key">Comfy Model</div>
                  <div className="meta-value" style={{ color: '#fbbf24', fontWeight: 600 }}>
                    {selectedMetaFile.metadata.comfyModel}
                  </div>
                  <div className="meta-key">Date Taken (EXIF)</div>
                  <div className="meta-value">
                    {selectedMetaFile.metadata.dateTaken
                      ? new Date(selectedMetaFile.metadata.dateTaken).toLocaleString()
                      : 'None'}
                  </div>
                  <div className="meta-key">Camera Make</div>
                  <div className="meta-value">{selectedMetaFile.metadata.cameraMake}</div>
                  <div className="meta-key">Camera Model</div>
                  <div className="meta-value">{selectedMetaFile.metadata.cameraModel}</div>
                  <div className="meta-key">Dimensions</div>
                  <div className="meta-value">{selectedMetaFile.metadata.dimensions || 'Unknown'}</div>
                </>
              )}

              {selectedMetaFile.category === 'Audio' && (
                <>
                  <div className="meta-key">Track Title</div>
                  <div className="meta-value">{selectedMetaFile.metadata.audioTitle || 'Unknown'}</div>
                  <div className="meta-key">Artist</div>
                  <div className="meta-value">{selectedMetaFile.metadata.artist}</div>
                  <div className="meta-key">Album</div>
                  <div className="meta-value">{selectedMetaFile.metadata.album}</div>
                  <div className="meta-key">Genre</div>
                  <div className="meta-value">{selectedMetaFile.metadata.genre}</div>
                  <div className="meta-key">Year</div>
                  <div className="meta-value">{selectedMetaFile.metadata.audioYear}</div>
                </>
              )}

              {selectedMetaFile.category === 'Documents' && selectedMetaFile.ext.toLowerCase() === '.pdf' && (
                <>
                  <div className="meta-key">Doc Title</div>
                  <div className="meta-value">{selectedMetaFile.metadata.pdfTitle || 'Unknown'}</div>
                  <div className="meta-key">Author</div>
                  <div className="meta-value">{selectedMetaFile.metadata.pdfAuthor}</div>
                  <div className="meta-key">Creator</div>
                  <div className="meta-value">{selectedMetaFile.metadata.pdfCreator}</div>
                </>
              )}
            </div>

            <button
              className="btn btn-secondary"
              onClick={() => setSelectedMetaFile(null)}
              style={{ width: '100%' }}
            >
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
