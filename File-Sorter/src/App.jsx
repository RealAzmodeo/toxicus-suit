import React, { useState, useEffect } from 'react';
import RulesPanel from './components/RulesPanel';
import FilePreviewTable from './components/FilePreviewTable';
import HistoryPanel from './components/HistoryPanel';
import PresetsPanel from './components/PresetsPanel';
import MetadataVisor from './components/MetadataVisor';

export default function App() {
  const [activeTab, setActiveTab] = useState('sorter');

  // Directory Scanner Configuration
  const [sourceDir, setSourceDir] = useState('');
  const [targetDir, setTargetDir] = useState('');
  const [recursive, setRecursive] = useState(true);

  // Sorting Pattern Config
  const [pattern, setPattern] = useState('[type]/[year]/[month]');
  const [mode, setMode] = useState('copy'); // 'copy' or 'move'
  const [conflictResolution, setConflictResolution] = useState('rename'); // 'rename' | 'skip' | 'overwrite'

  // Application Data States
  const [files, setFiles] = useState([]);
  const [isScanning, setIsScanning] = useState(false);
  
  // Execution Progression States
  const [isExecuting, setIsExecuting] = useState(false);
  const [execProgress, setExecProgress] = useState({ current: 0, total: 0, currentFile: '', logs: [] });

  // Embedded Apps Status
  const [namerStatus, setNamerStatus] = useState('offline'); // 'online' | 'offline' | 'loading'
  const [reducerStatus, setReducerStatus] = useState('offline'); // 'online' | 'offline' | 'loading'

  // Load defaults from local storage if available
  useEffect(() => {
    const savedSource = localStorage.getItem('fs_sourceDir');
    const savedTarget = localStorage.getItem('fs_targetDir');
    const savedPattern = localStorage.getItem('fs_pattern');
    const savedMode = localStorage.getItem('fs_mode');
    const savedConflict = localStorage.getItem('fs_conflict');

    if (savedSource) setSourceDir(savedSource);
    if (savedTarget) setTargetDir(savedTarget);
    if (savedPattern) setPattern(savedPattern);
    if (savedMode) setMode(savedMode);
    if (savedConflict) setConflictResolution(savedConflict);

    // Initial check of local suite apps
    checkAppStatus('reducer');
    checkAppStatus('namer');
  }, []);

  const checkAppStatus = async (appName) => {
    try {
      const res = await fetch(`/api/launcher/status?app=${appName}`);
      const data = await res.json();
      if (appName === 'reducer') {
        setReducerStatus(data.active ? 'online' : 'offline');
      } else {
        setNamerStatus(data.active ? 'online' : 'offline');
      }
      return data.active;
    } catch (e) {
      if (appName === 'reducer') setReducerStatus('offline');
      else setNamerStatus('offline');
      return false;
    }
  };

  const handleStartApp = async (appName) => {
    if (appName === 'reducer') setReducerStatus('loading');
    else setNamerStatus('loading');

    try {
      const res = await fetch('/api/launcher/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ app: appName })
      });
      const data = await res.json();
      
      if (data.success) {
        // Poll status
        let attempts = 0;
        const interval = setInterval(async () => {
          const active = await checkAppStatus(appName);
          attempts++;
          if (active || attempts >= 10) {
            clearInterval(interval);
            if (!active) {
              alert(`Launcher Timeout: Could not start ${appName === 'reducer' ? 'Size Reducer' : 'File Namer'} Studio automatically.`);
              if (appName === 'reducer') setReducerStatus('offline');
              else setNamerStatus('offline');
            }
          }
        }, 1500);
      } else {
        alert(`Start request failed: ${data.error}`);
        if (appName === 'reducer') setReducerStatus('offline');
        else setNamerStatus('offline');
      }
    } catch (err) {
      alert(`Connection failed: ${err.message}`);
      if (appName === 'reducer') setReducerStatus('offline');
      else setNamerStatus('offline');
    }
  };

  // Save changes to local storage
  const persistState = (key, value) => {
    localStorage.setItem(key, value);
  };

  const handleScan = async () => {
    if (!sourceDir.trim()) {
      alert('Please specify a source directory path first.');
      return;
    }

    setIsScanning(true);
    setFiles([]);
    try {
      const res = await fetch(`/api/scan?path=${encodeURIComponent(sourceDir)}&recursive=${recursive}`);
      const data = await res.json();
      if (res.ok) {
        setFiles(data.files);
        persistState('fs_sourceDir', sourceDir);
      } else {
        alert(`Scan failed: ${data.error}`);
      }
    } catch (err) {
      alert(`Connection failed: ${err.message}`);
    } finally {
      setIsScanning(false);
    }
  };

  // Internal helper to evaluate file destination exactly
  const evaluateTarget = (file) => {
    if (!pattern) return file.fileName;
    let evalPath = pattern;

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

    const targetFolder = targetDir ? targetDir.replace(/\\/g, '/') : '';
    const delimiter = targetFolder && !targetFolder.endsWith('/') ? '/' : '';
    
    return `${targetFolder}${delimiter}${evalPath}/${file.fileName}`;
  };

  const handleExecute = async () => {
    if (!targetDir.trim()) {
      alert('Please specify a target directory path first.');
      return;
    }
    if (files.length === 0) {
      alert('No files loaded to sort. Please scan first.');
      return;
    }

    persistState('fs_targetDir', targetDir);
    persistState('fs_pattern', pattern);
    persistState('fs_mode', mode);
    persistState('fs_conflict', conflictResolution);

    setIsExecuting(true);
    setExecProgress({ current: 0, total: files.length, currentFile: '', logs: [] });

    const operations = files.map((file) => ({
      sourcePath: file.absolutePath,
      targetPath: evaluateTarget(file)
    }));

    try {
      const res = await fetch('/api/execute', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          operations,
          mode,
          conflictResolution,
          sourceDir,
          targetDir
        })
      });
      const data = await res.json();
      
      if (res.ok && data.success) {
        const logItems = [];
        data.results.forEach((resItem) => {
          if (resItem.status === 'success') {
            logItems.push(`[SUCCESS] Sorter -> ${resItem.target.split('/').pop()}`);
          } else if (resItem.status === 'skipped') {
            logItems.push(`[SKIPPED] Duplicate file -> ${resItem.source.split('/').pop()}`);
          } else {
            logItems.push(`[ERROR] Fail -> ${resItem.error}`);
          }
        });
        setExecProgress({
          current: files.length,
          total: files.length,
          currentFile: 'Complete!',
          logs: logItems
        });
      } else {
        alert(`Execution failed: ${data.error}`);
        setIsExecuting(false);
      }
    } catch (err) {
      alert(`Connection failed during execution: ${err.message}`);
      setIsExecuting(false);
    }
  };

  // Helper render for App embedding status screen
  const renderAppIframe = (appName, status, port) => {
    if (status === 'loading') {
      return (
        <div className="glass-panel empty-state" style={{ height: 'calc(100vh - 100px)' }}>
          <div className="empty-icon" style={{ animation: 'spin 2s linear infinite' }}>⏳</div>
          <h3>Launching App Studio...</h3>
          <p>Starting local services. Just a moment.</p>
          <style>{`
            @keyframes spin { 100% { transform:rotate(360deg); } }
          `}</style>
        </div>
      );
    }

    if (status === 'offline') {
      return (
        <div className="glass-panel empty-state" style={{ height: 'calc(100vh - 100px)', padding: '4rem' }}>
          <div className="empty-icon">{appName === 'reducer' ? '🗜️' : '✏️'}</div>
          <h3>{appName === 'reducer' ? 'Size Reducer Studio' : 'File Namer Studio'} is Offline</h3>
          <p style={{ maxWidth: '400px', marginBottom: '1.5rem' }}>
            The backend server for this application is not active. Click the launch button below to start it in the background.
          </p>
          <button className="btn btn-primary" onClick={() => handleStartApp(appName)}>
            Launch Studio App
          </button>
        </div>
      );
    }

    // Embed using localhost port with scanned path as parameter
    const url = `http://localhost:${port}/?path=${encodeURIComponent(sourceDir || '')}`;
    return (
      <iframe 
        src={url}
        style={{ 
          width: '100%', 
          height: 'calc(100vh - 100px)', 
          border: 'none', 
          borderRadius: 'var(--radius-lg)',
          background: 'rgba(0,0,0,0.1)'
        }}
        title={appName}
      />
    );
  };

  return (
    <div className="app-layout">
      {/* Sidebar Navigation */}
      <div className="sidebar">
        <div className="brand-section">
          <span className="brand-logo">🗂️</span>
          <span className="brand-name">FileSorter Studio</span>
        </div>

        <ul className="nav-menu">
          <li
            className={`nav-item ${activeTab === 'sorter' ? 'active' : ''}`}
            onClick={() => setActiveTab('sorter')}
          >
            <span>📁</span> Sorter Dashboard
          </li>
          <li
            className={`nav-item ${activeTab === 'presets' ? 'active' : ''}`}
            onClick={() => setActiveTab('presets')}
          >
            <span>⭐</span> Presets Manager
          </li>
          <li
            className={`nav-item ${activeTab === 'history' ? 'active' : ''}`}
            onClick={() => setActiveTab('history')}
          >
            <span>⏳</span> History & Undo
          </li>
          
          <div style={{ borderTop: '1px dashed var(--border-color)', margin: '1rem 0' }}></div>
          <div style={{ paddingLeft: '1.2rem', fontSize: '0.75rem', fontWeight: 'bold', color: 'var(--text-dim)', letterSpacing: '0.05em', textTransform: 'uppercase', marginBottom: '0.5rem' }}>
            Suite Apps
          </div>

          <li
            className={`nav-item ${activeTab === 'reducer' ? 'active' : ''}`}
            onClick={() => {
              setActiveTab('reducer');
              checkAppStatus('reducer');
            }}
          >
            <span>🗜️</span> Size Reducer
          </li>
          <li
            className={`nav-item ${activeTab === 'namer' ? 'active' : ''}`}
            onClick={() => {
              setActiveTab('namer');
              checkAppStatus('namer');
            }}
          >
            <span>✏️</span> File Namer
          </li>
          
          <div style={{ borderTop: '1px dashed var(--border-color)', margin: '1rem 0' }}></div>

          <li
            className={`nav-item ${activeTab === 'settings' ? 'active' : ''}`}
            onClick={() => setActiveTab('settings')}
          >
            <span>⚙️</span> Preferences
          </li>
        </ul>

        <div className="sidebar-footer">
          <span>Antigravity Suite v1.0 • Offline</span>
        </div>
      </div>

      {/* Main Viewport Container */}
      <div className="main-content">
        {activeTab === 'sorter' && (
          <>
            <div className="view-header">
              <h2 className="view-title">Smart File Organizer</h2>
              <p className="view-subtitle">Read rich metadata, configure patterns, and distribute files instantly.</p>
            </div>

            {/* Folder Selection Dashboard */}
            <div className="glass-panel" style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div className="form-control-row">
                <div className="input-group" style={{ flex: 1.5 }}>
                  <label className="input-label">Source Folder (Files to Scan)</label>
                  <input
                    type="text"
                    className="input-field"
                    placeholder="e.g. D:\Downloads or D:\Unsorted_Images"
                    value={sourceDir}
                    onChange={(e) => setSourceDir(e.target.value)}
                  />
                </div>
                <div className="input-group" style={{ flex: 1.5 }}>
                  <label className="input-label">Target Folder (Sort Location)</label>
                  <input
                    type="text"
                    className="input-field"
                    placeholder="e.g. D:\Sorted_Archive"
                    value={targetDir}
                    onChange={(e) => setTargetDir(e.target.value)}
                  />
                </div>
              </div>

              <div className="form-control-row" style={{ justifyContent: 'space-between', borderTop: '1px solid var(--border-color)', paddingTop: '1rem' }}>
                <div style={{ display: 'flex', gap: '2rem' }}>
                  <label className="checkbox-row">
                    <input
                      type="checkbox"
                      checked={recursive}
                      onChange={(e) => setRecursive(e.target.checked)}
                    />
                    <span style={{ fontSize: '0.9rem' }}>Scan Recursively</span>
                  </label>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                    <span className="input-label" style={{ marginBottom: 0 }}>Operation:</span>
                    <label className="checkbox-row">
                      <input
                        type="radio"
                        name="op_mode"
                        checked={mode === 'copy'}
                        onChange={() => setMode('copy')}
                        style={{ accentColor: 'var(--accent)', cursor: 'pointer' }}
                      />
                      <span style={{ fontSize: '0.9rem' }}>Copy Files (Safe)</span>
                    </label>
                    <label className="checkbox-row">
                      <input
                        type="radio"
                        name="op_mode"
                        checked={mode === 'move'}
                        onChange={() => setMode('move')}
                        style={{ accentColor: 'var(--accent)', cursor: 'pointer' }}
                      />
                      <span style={{ fontSize: '0.9rem' }}>Move Files (Cleanup)</span>
                    </label>
                  </div>
                </div>

                <div style={{ display: 'flex', gap: '0.75rem' }}>
                  <button
                    className="btn btn-secondary"
                    onClick={handleScan}
                    disabled={isScanning}
                  >
                    {isScanning ? 'Scanning...' : 'Scan Directory'}
                  </button>
                  <button
                    className="btn btn-primary"
                    onClick={handleExecute}
                    disabled={files.length === 0 || !targetDir.trim()}
                  >
                    Execute Sorting ({files.length} files)
                  </button>
                </div>
              </div>

              {/* Quick Flow Integration Bar */}
              {files.length > 0 && (
                <div style={{ 
                  display: 'flex', 
                  alignItems: 'center', 
                  gap: '1rem', 
                  fontSize: '0.85rem', 
                  background: 'rgba(59,130,246,0.06)',
                  padding: '0.5rem 1rem',
                  borderRadius: 'var(--radius-sm)',
                  border: '1px dashed rgba(59,130,246,0.15)',
                  marginTop: '0.5rem'
                }}>
                  <strong style={{ color: 'var(--accent)' }}>💡 Quick Workflow:</strong>
                  <span>Scanned {files.length} files in this path. What would you like to do?</span>
                  <div style={{ display: 'flex', gap: '1rem' }}>
                    <span 
                      style={{ color: 'var(--accent)', textDecoration: 'underline', cursor: 'pointer' }}
                      onClick={() => {
                        setActiveTab('reducer');
                        checkAppStatus('reducer');
                      }}
                    >
                      🗜️ Compress file sizes
                    </span>
                    <span 
                      style={{ color: 'var(--accent)', textDecoration: 'underline', cursor: 'pointer' }}
                      onClick={() => {
                        setActiveTab('namer');
                        checkAppStatus('namer');
                      }}
                    >
                      ✏️ Batch rename files
                    </span>
                  </div>
                </div>
              )}
            </div>

            {/* Sorter Engine, Depth Visor and Preview Grid */}
            <div className="sorter-grid">
              <div className="config-sidebar">
                <RulesPanel pattern={pattern} setPattern={setPattern} />
                <MetadataVisor files={files} pattern={pattern} targetDir={targetDir} />
              </div>
              <FilePreviewTable files={files} pattern={pattern} targetDir={targetDir} />
            </div>
          </>
        )}

        {activeTab === 'presets' && (
          <PresetsPanel
            currentPattern={pattern}
            onLoadPattern={setPattern}
            setActiveTab={setActiveTab}
          />
        )}

        {activeTab === 'history' && <HistoryPanel />}

        {activeTab === 'reducer' && renderAppIframe('reducer', reducerStatus, 3001)}
        {activeTab === 'namer' && renderAppIframe('namer', namerStatus, 3002)}

        {activeTab === 'settings' && (
          <>
            <div className="view-header">
              <h2 className="view-title">Sorting Preferences</h2>
              <p className="view-subtitle">Customize application settings and duplicate handling.</p>
            </div>

            <div className="glass-panel" style={{ padding: '2rem', display: 'flex', flexDirection: 'column', gap: '1.5rem', maxWidth: '700px' }}>
              <div className="settings-section">
                <label className="input-label">Conflict Resolution (Duplicate Files)</label>
                <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginBottom: '0.5rem' }}>
                  Define what the sorter should do if a file with the same name already exists in the destination.
                </p>
                <div className="select-wrapper">
                  <select
                    value={conflictResolution}
                    onChange={(e) => {
                      setConflictResolution(e.target.value);
                      persistState('fs_conflict', e.target.value);
                    }}
                  >
                    <option value="rename">Rename (Auto-append numbers e.g. "image (1).png")</option>
                    <option value="skip">Skip (Leave original files and do not write)</option>
                    <option value="overwrite">Overwrite (Replace destination files)</option>
                  </select>
                </div>
              </div>

              <div className="settings-section" style={{ borderTop: '1px solid var(--border-color)', paddingTop: '1.5rem' }}>
                <label className="input-label">Category Grouping Rules</label>
                <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginBottom: '0.75rem' }}>
                  File extensions are mapped dynamically:
                </p>
                <div style={{ display: 'grid', gridTemplateColumns: '120px 1fr', gap: '0.5rem', fontSize: '0.85rem' }}>
                  <strong style={{ color: 'var(--accent)' }}>Images:</strong> <span style={{ color: 'var(--text-muted)' }}>jpg, jpeg, png, gif, webp, svg, bmp, tiff, heic</span>
                  <strong style={{ color: 'var(--accent)' }}>Audio:</strong> <span style={{ color: 'var(--text-muted)' }}>mp3, wav, flac, ogg, m4a, wma, aac, opus</span>
                  <strong style={{ color: 'var(--accent)' }}>Videos:</strong> <span style={{ color: 'var(--text-muted)' }}>mp4, mkv, avi, mov, wmv, flv, webm</span>
                  <strong style={{ color: 'var(--accent)' }}>Documents:</strong> <span style={{ color: 'var(--text-muted)' }}>pdf, docx, doc, xlsx, xls, pptx, ppt, txt, csv, md, epub</span>
                  <strong style={{ color: 'var(--accent)' }}>Archives:</strong> <span style={{ color: 'var(--text-muted)' }}>zip, rar, tar, gz, 7z, iso, dmg</span>
                </div>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Execution Overlay Modal */}
      {isExecuting && (
        <div className="modal-overlay">
          <div className="modal-content glass-panel progress-content">
            <h3 style={{ fontSize: '1.4rem' }}>Sorting Execution</h3>
            
            <div className="progress-bar-bg">
              <div
                className="progress-bar-fill"
                style={{
                  width: `${(execProgress.current / (execProgress.total || 1)) * 100}%`
                }}
              />
            </div>

            <p style={{ fontWeight: 600, margin: '0.5rem 0' }}>
              Processed: {execProgress.current} / {execProgress.total} Files
            </p>

            <div className="progress-log">
              {execProgress.logs.map((log, idx) => (
                <div key={idx} style={{
                  color: log.includes('SUCCESS') ? 'var(--success)' : log.includes('SKIPPED') ? 'var(--warning)' : '#ef4444'
                }}>
                  {log}
                </div>
              ))}
            </div>

            {execProgress.current === execProgress.total && (
              <button
                className="btn btn-primary"
                onClick={() => {
                  setIsExecuting(false);
                  setFiles([]);
                }}
                style={{ marginTop: '1.5rem', width: '100%' }}
              >
                Done
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
