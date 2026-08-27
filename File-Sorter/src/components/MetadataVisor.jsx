import React, { useState } from 'react';

// TreeNode Component for rendering folder branches recursively
function TreeNode({ node, onSelectFolder, selectedFolderName }) {
  const [isOpen, setIsOpen] = useState(true);
  const hasChildren = Object.keys(node.children).length > 0;
  const isSelected = selectedFolderName === node.name;

  return (
    <div style={{ marginLeft: '1rem', marginTop: '0.25rem', fontFamily: 'monospace' }}>
      <div 
        style={{ 
          display: 'flex', 
          alignItems: 'center', 
          gap: '0.5rem', 
          cursor: 'pointer',
          padding: '0.2rem 0.4rem',
          borderRadius: '4px',
          background: isSelected ? 'var(--accent-light)' : 'transparent',
          border: isSelected ? '1px solid rgba(59, 130, 246, 0.2)' : '1px solid transparent',
          transition: 'all 0.2s ease',
          userSelect: 'none'
        }}
        onClick={(e) => {
          e.stopPropagation();
          onSelectFolder(node);
          if (hasChildren) setIsOpen(!isOpen);
        }}
      >
        <span style={{ fontSize: '0.8rem', color: 'var(--text-dim)' }}>
          {hasChildren ? (isOpen ? '▼' : '▶') : '•'}
        </span>
        <span style={{ fontSize: '1rem' }}>
          {hasChildren ? '📂' : '📁'}
        </span>
        <span style={{ color: 'var(--text-main)', fontWeight: hasChildren ? 600 : 400 }}>
          {node.name}
        </span>
        <span style={{ 
          fontSize: '0.75rem', 
          background: 'rgba(255,255,255,0.05)', 
          padding: '0.1rem 0.4rem', 
          borderRadius: '10px',
          color: 'var(--accent)'
        }}>
          {node.fileCount} file{node.fileCount !== 1 ? 's' : ''}
        </span>
      </div>

      {hasChildren && isOpen && (
        <div style={{ 
          borderLeft: '1px dashed rgba(255,255,255,0.1)', 
          marginLeft: '0.5rem',
          paddingLeft: '0.5rem'
        }}>
          {Object.values(node.children).map((child, idx) => (
            <TreeNode 
              key={idx} 
              node={child} 
              onSelectFolder={onSelectFolder} 
              selectedFolderName={selectedFolderName}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export default function MetadataVisor({ files, pattern, targetDir }) {
  const [selectedNode, setSelectedNode] = useState(null);

  // Evaluate path relative to target base folder
  const evaluateRelativePath = (file) => {
    if (!pattern) return '';

    let evalPath = pattern;
    const getTakenDate = (dateStr) => (dateStr ? new Date(dateStr) : null);
    const taken = getTakenDate(file.metadata.dateTaken);
    const created = new Date(file.birthtime);

    const takenYear = taken ? taken.getFullYear() : created.getFullYear();
    const takenMonth = taken ? String(taken.getMonth() + 1).padStart(2, '0') : String(created.getMonth() + 1).padStart(2, '0');
    const takenDay = taken ? String(taken.getDate()).padStart(2, '0') : String(created.getDate()).padStart(2, '0');

    const createdYear = created.getFullYear();
    const createdMonth = String(created.getMonth() + 1).padStart(2, '0');
    const createdDay = String(created.getDate()).padStart(2, '0');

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

    evalPath = evalPath.replace(/\/+/g, '/');
    if (evalPath.startsWith('/')) evalPath = evalPath.substring(1);
    if (evalPath.endsWith('/')) evalPath = evalPath.substring(0, evalPath.length - 1);

    return evalPath;
  };

  // Build the hierarchical tree structure
  const buildTree = () => {
    const root = { name: targetDir ? targetDir.replace(/\\/g, '/').split('/').pop() || 'Sorted Base' : 'Sorted Base', children: {}, fileCount: 0, files: [] };
    let folderCount = 0;
    let maxDepth = 0;

    files.forEach((file) => {
      const relative = evaluateRelativePath(file);
      const parts = relative.split('/').filter(Boolean);
      
      let current = root;
      current.fileCount++;
      current.files.push(file);

      if (parts.length > maxDepth) {
        maxDepth = parts.length;
      }

      parts.forEach((part, idx) => {
        if (!current.children[part]) {
          current.children[part] = { name: part, children: {}, fileCount: 0, files: [], depth: idx + 1 };
          folderCount++;
        }
        current = current.children[part];
        current.fileCount++;
        current.files.push(file);
      });
    });

    return { root, folderCount, maxDepth };
  };

  if (files.length === 0) {
    return (
      <div className="config-card glass-panel" style={{ padding: '1.5rem' }}>
        <h3 style={{ fontSize: '1.1rem', marginBottom: '0.5rem' }}>Metadata Folder Tree</h3>
        <p style={{ color: 'var(--text-dim)', fontSize: '0.85rem' }}>
          Visual folder branching structure will render here once you scan directories.
        </p>
      </div>
    );
  }

  const { root, folderCount, maxDepth } = buildTree();

  const handleSelectFolder = (node) => {
    setSelectedNode(node);
  };

  return (
    <div className="config-card glass-panel" style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      <div>
        <h3 style={{ fontSize: '1.1rem', marginBottom: '0.25rem' }}>Folder Structure Depth</h3>
        <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>
          Interactive visualization of the output folder tree.
        </p>
      </div>

      <div style={{ 
        display: 'grid', 
        gridTemplateColumns: '1fr 1fr', 
        gap: '0.5rem', 
        fontSize: '0.8rem',
        background: 'rgba(0,0,0,0.15)',
        padding: '0.5rem',
        borderRadius: '6px',
        border: '1px solid var(--border-color)'
      }}>
        <div><strong>Subfolders to Create:</strong> <span style={{ color: 'var(--accent)' }}>{folderCount}</span></div>
        <div><strong>Maximum Folder Depth:</strong> <span style={{ color: 'var(--accent)' }}>{maxDepth} levels</span></div>
      </div>

      <div style={{ 
        maxHeight: '220px', 
        overflowY: 'auto', 
        border: '1px solid var(--border-color)',
        padding: '0.5rem',
        borderRadius: '8px',
        background: 'rgba(0,0,0,0.2)'
      }}>
        <TreeNode 
          node={root} 
          onSelectFolder={handleSelectFolder} 
          selectedFolderName={selectedNode ? selectedNode.name : null}
        />
      </div>

      {selectedNode && (
        <div style={{ 
          background: 'rgba(0,0,0,0.25)', 
          border: '1px dashed var(--border-color)',
          borderRadius: '8px',
          padding: '0.75rem',
          fontSize: '0.8rem'
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.25rem' }}>
            <strong>Folder Content: {selectedNode.name}</strong>
            <span style={{ color: 'var(--accent)' }}>{selectedNode.files.length} files</span>
          </div>
          <div style={{ maxHeight: '100px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '0.25rem', fontFamily: 'monospace' }}>
            {selectedNode.files.map((f, idx) => (
              <div key={idx} style={{ textOverflow: 'ellipsis', overflow: 'hidden', whiteSpace: 'nowrap' }}>
                📁 {f.fileName}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
