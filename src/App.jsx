import React, { useState, useEffect } from 'react';
import { 
  Folder, RefreshCw, HardDrive, FileText, Image as ImageIcon, Music, Code, Zap, 
  Edit3, FolderTree, Sparkles, History, FileSignature, Settings, ShieldCheck, CheckCircle, Globe, Eraser
} from 'lucide-react';
import FileExplorer from './components/FileExplorer';
import SizeReducer from './components/SizeReducer';
import BatchNamer from './components/BatchNamer';
import SmartSorter from './components/SmartSorter';
import WorkflowPipeline from './components/WorkflowPipeline';
import HistoryAudit from './components/HistoryAudit';
import PdfSuite from './components/PdfSuite';
import WebHarvester from './components/WebHarvester';
import WatermarkEraser from './components/WatermarkEraser';
import ThemeSettingsModal, { applyToxicusTheme, ORIGINAL_ACCENT_COLOR, GLOBAL_SETTINGS_KEY } from './components/ThemeSettingsModal';

export default function App() {
  const [folderPath, setFolderPath] = useState('d:/Proyectos/Antigravity Offline/toxicus-suit/File-Sorter/test-sandbox');
  const [isScanning, setIsScanning] = useState(false);
  const [scannedData, setScannedData] = useState({ directory: '', files: [] });
  const [activeTab, setActiveTab] = useState('explorer');
  const [selectedFiles, setSelectedFiles] = useState(new Set());
  const [activePdfPath, setActivePdfPath] = useState(null);
  const [isThemeModalOpen, setIsThemeModalOpen] = useState(false);
  const [toastNotification, setToastNotification] = useState(null);

  // Initialize theme from localStorage on startup
  useEffect(() => {
    try {
      const stored = localStorage.getItem(GLOBAL_SETTINGS_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (parsed.accentColor) {
          applyToxicusTheme(parsed.accentColor);
        } else {
          applyToxicusTheme(ORIGINAL_ACCENT_COLOR);
        }
      } else {
        applyToxicusTheme(ORIGINAL_ACCENT_COLOR);
      }
    } catch (e) {
      applyToxicusTheme(ORIGINAL_ACCENT_COLOR);
    }
  }, []);

  const showToast = (message, type = 'info') => {
    setToastNotification({ message, type });
    setTimeout(() => {
      setToastNotification(null);
    }, 4000);
  };

  // --- Session-Wide Persistent Tab Settings ---
  const [reducerSettings, setReducerSettings] = useState({
    quality: 80,
    format: 'original',
    compressionType: 'lossy',
    metadataMode: 'strip_gps',
    preserveComfyMetadata: true,
    saveLocation: 'newFolder',
    backupOriginals: true,
    enableResize: false,
    resizeWidth: 1920,
    resizeHeight: 1080,
    resizeFit: 'inside'
  });

  const [namerSettings, setNamerSettings] = useState({
    newBaseName: '',
    prefix: '',
    suffix: '',
    findText: '',
    replaceText: '',
    casing: 'none',
    enableNumbering: false,
    numberStart: 1,
    numberPadding: 3,
    replaceSpaces: 'none'
  });

  const [sorterSettings, setSorterSettings] = useState({
    ruleType: 'category',
    mode: 'move',
    conflictResolution: 'rename',
    customTargetSubfolder: 'Organized'
  });

  const [pipelineSettings, setPipelineSettings] = useState({
    enableCompress: true,
    enableRename: true,
    enableSort: true,
    compressSettings: {
      quality: 80,
      format: 'webp',
      preserveComfyMetadata: true,
      metadataMode: 'strip_gps',
      saveLocation: 'newFolder'
    },
    renameSettings: {
      newBaseName: '',
      prefix: 'Clean_',
      suffix: '',
      casing: 'none',
      enableNumbering: true,
      numberStart: 1,
      numberPadding: 3
    },
    sorterSettings: {
      ruleType: 'category',
      mode: 'move',
      conflictResolution: 'rename'
    }
  });

  const [watermarkSettings, setWatermarkSettings] = useState({
    removeText: true,
    removeSignatures: true,
    keywords: 'gumzzz',
    padding: 0,
    format: 'original',
    subfolderName: 'Limpias_Sin_Marcas'
  });

  const handlePickFolder = async () => {
    try {
      const res = await fetch('/api/pick-folder');
      const data = await res.json();
      if (data && data.path) {
        setFolderPath(data.path);
        handleScan(data.path);
        showToast(`Carpeta seleccionada: ${data.path}`, 'info');
      }
    } catch (e) {
      console.warn('Folder picker notice:', e.message);
    }
  };

  const handleScan = async (overridePath) => {
    let targetDir = overridePath !== undefined ? overridePath : folderPath;
    if (typeof targetDir === 'string') {
      targetDir = targetDir.trim().replace(/^["']|["']$/g, '');
    }
    if (!targetDir) return;

    setIsScanning(true);
    try {
      const res = await fetch(`/api/scan?path=${encodeURIComponent(targetDir)}&dir=${encodeURIComponent(targetDir)}`);
      const data = await res.json();
      if (res.ok && data.files) {
        setScannedData(data);
        setSelectedFiles(new Set());
        if (data.files.length === 0) {
          showToast('La carpeta no contiene archivos.', 'info');
        } else {
          showToast(`¡Se escanearon ${data.files.length} archivos con éxito!`, 'info');
        }
      } else {
        showToast(data.error || 'No se pudo leer la carpeta especificada.', 'info');
        console.warn('Initial scan warning:', data.error);
      }
    } catch (err) {
      showToast(`Error de conexión con el servidor: ${err.message}`, 'info');
      console.warn('Backend connection notice:', err.message);
    } finally {
      setIsScanning(false);
    }
  };

  useEffect(() => {
    handleScan();
  }, []);

  const files = scannedData.files || [];
  const totalSizeBytes = files.reduce((acc, f) => acc + (f.size || 0), 0);

  const formatSize = (bytes) => {
    if (!bytes) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const handleToggleSelectFile = (fileName) => {
    const next = new Set(selectedFiles);
    if (next.has(fileName)) next.delete(fileName);
    else next.add(fileName);
    setSelectedFiles(next);
  };

  const handleToggleSelectAll = (fileNames) => {
    const allSelected = fileNames.every(f => selectedFiles.has(f));
    if (allSelected) {
      const next = new Set(selectedFiles);
      fileNames.forEach(f => next.delete(f));
      setSelectedFiles(next);
    } else {
      const next = new Set(selectedFiles);
      fileNames.forEach(f => next.add(f));
      setSelectedFiles(next);
    }
  };

  const navTabs = [
    { id: 'explorer', label: 'File Hub', icon: Folder, count: files.length },
    { id: 'watermark', label: 'Watermark Eraser', icon: Eraser, count: files.filter(f => f.isImage).length, badge: 'AI' },
    { id: 'harvester', label: 'Web Harvester', icon: Globe, badge: 'SMART' },
    { id: 'pdf', label: 'PDF Studio', icon: FileSignature, count: files.filter(f => f.name.toLowerCase().endsWith('.pdf')).length, badge: 'PRO' },
    { id: 'reducer', label: 'Size Reducer', icon: Zap, count: files.filter(f => f.isImage).length },
    { id: 'namer', label: 'Batch Namer', icon: Edit3, count: files.length },
    { id: 'sorter', label: 'Smart Sorter', icon: FolderTree, count: files.length },
    { id: 'pipeline', label: '1-Click Pipeline', icon: Sparkles, badge: 'AUTO' },
    { id: 'history', label: 'Audit Log', icon: History }
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#11130E] text-[#D6CEBE]">
      {/* Toast Notification Banner */}
      {toastNotification && (
        <div className="fixed bottom-6 right-6 z-50 p-4 rounded-2xl bg-[#181B14] border border-[var(--node-accent)] shadow-2xl flex items-center gap-3 text-[#FAF6ED] animate-in fade-in slide-in-from-bottom-4 duration-200">
          <CheckCircle className="w-5 h-5 text-[var(--node-accent)] shrink-0" />
          <span className="text-xs font-semibold">{toastNotification.message}</span>
        </div>
      )}

      {/* Master Dark Vintage Laboratory Header */}
      <header className="sticky top-0 z-40 bg-[#181B14] border-b border-[#2E3326] px-6 py-4">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-4">
          {/* Logo & Lab Branding */}
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[#22261C] border border-[#2E3326] p-1 flex items-center justify-center shadow-sm">
              <HardDrive className="w-5 h-5 text-[var(--node-accent)]" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="font-display font-extrabold text-lg leading-none tracking-tight text-[#FAF6ED]">Toxicus Suite</h1>
                <span className="px-2 py-0.5 rounded-full bg-[#2E3A14] border border-[#7FA028] text-[var(--node-accent)] font-mono text-[9px] font-bold uppercase tracking-wider">
                  DARK LAB v2.0
                </span>
              </div>
              <span className="text-[11px] text-[#787D6B] font-mono tracking-wider uppercase">Unified File & PDF Studio</span>
            </div>
          </div>

          {/* Directory Scan Bar & Theme Settings Button */}
          <div className="flex items-center gap-2 w-full md:w-[620px]">
            <div className="relative flex-1">
              <button
                type="button"
                onClick={handlePickFolder}
                title="Abrir selector de carpetas de Windows"
                className="absolute left-2.5 top-1/2 -translate-y-1/2 p-1 rounded-lg hover:bg-[#22261C] text-[#787D6B] hover:text-[var(--node-accent)] transition-colors"
              >
                <Folder className="w-4 h-4" />
              </button>
              <input 
                type="text"
                placeholder="Ruta de la carpeta de trabajo..."
                value={folderPath}
                onChange={(e) => setFolderPath(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleScan()}
                className="w-full pl-10 pr-4 py-2 rounded-xl bg-[#141C10] border border-[#2E3A24] text-[#FAF6ED] text-xs font-mono focus:outline-none focus:border-[var(--node-accent)]"
              />
            </div>
            <button
              onClick={handlePickFolder}
              type="button"
              className="px-3 py-2 rounded-xl text-xs font-semibold bg-[#22261C] border border-[#2E3326] text-[#FAF6ED] hover:border-[var(--node-accent)] hover:text-[var(--node-accent)] flex items-center gap-1.5 transition shrink-0"
              title="Abrir explorador para elegir carpeta"
            >
              <Folder className="w-3.5 h-3.5 text-[var(--node-accent)]" />
              <span>Examinar...</span>
            </button>
            <button
              onClick={() => handleScan()}
              disabled={isScanning}
              className="px-4 py-2 rounded-xl text-xs font-bold bg-[var(--node-accent)] text-[var(--node-accent-contrast)] flex items-center gap-1.5 transition shrink-0 disabled:opacity-50 hover:opacity-90 active:scale-95"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isScanning ? 'animate-spin' : ''}`} />
              <span>{isScanning ? 'Escaneando...' : 'Escanear'}</span>
            </button>

            {/* Theme Settings Gear Button */}
            <button
              onClick={() => setIsThemeModalOpen(true)}
              className="p-2 rounded-xl bg-[#22261C] border border-[#2E3326] text-[#787D6B] hover:text-[#FAF6ED] hover:border-[var(--node-accent)] transition-all shrink-0"
              title="Ajustes de Tema y Color"
            >
              <Settings className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Global Stats Counter Bar (Clean Laboratory Finish - Zero Emojis) */}
      <section className="bg-[#11180E] border-b border-[#2E3326] px-6 py-2">
        <div className="max-w-7xl mx-auto flex items-center justify-between text-xs text-[#787D6B] flex-wrap gap-4 font-mono">
          <div className="flex items-center gap-6">
            <span className="flex items-center gap-1.5">
              <strong className="text-[#FAF6ED]">{files.length}</strong> Archivos
            </span>
            <span className="flex items-center gap-1.5">
              <strong className="text-[var(--node-accent)]">{formatSize(totalSizeBytes)}</strong> Total
            </span>
            <span className="flex items-center gap-1.5 text-[#787D6B] truncate max-w-sm">
              Ruta: <span className="text-[#D6CEBE] truncate">{scannedData.directory || folderPath}</span>
            </span>
          </div>

          <div className="flex items-center gap-2">
            <span className="px-2 py-0.5 rounded-md bg-[#1A2F30] text-[#7EC2C4] border border-[#4B7D7E] text-[11px] font-mono flex items-center gap-1">
              <ImageIcon className="w-3 h-3 text-[#4B7D7E]" />
              {files.filter(f => f.isImage).length} Imágenes
            </span>
            <span className="px-2 py-0.5 rounded-md bg-[#2E3A14] text-[#C2E26E] border border-[#7FA028] text-[11px] font-mono flex items-center gap-1">
              <FileText className="w-3 h-3 text-[#7FA028]" />
              {files.filter(f => f.name.toLowerCase().endsWith('.pdf') || f.category === 'Documents').length} Docs
            </span>
            <span className="px-2 py-0.5 rounded-md bg-[#382313] text-[#F0A162] border border-[#C66B27] text-[11px] font-mono flex items-center gap-1">
              <Music className="w-3 h-3 text-[#C66B27]" />
              {files.filter(f => f.category === 'Audio').length} Audio
            </span>
          </div>
        </div>
      </section>

      {/* Main Tab Navigation */}
      <nav className="max-w-7xl w-full mx-auto px-6 pt-5">
        <div className="flex items-center gap-2 overflow-x-auto pb-2 border-b border-[#2E3326]">
          {navTabs.map(tab => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-all shrink-0 ${
                  isActive 
                    ? 'bg-[var(--node-accent)] text-[var(--node-accent-contrast)] font-bold shadow-sm' 
                    : 'text-[#787D6B] hover:text-[#FAF6ED] hover:bg-[#22261C] border border-transparent'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{tab.label}</span>
                {tab.count !== undefined && (
                  <span className={`px-1.5 py-0.5 rounded-full text-[10px] ${isActive ? 'bg-black/20 text-[var(--node-accent-contrast)] font-mono font-bold' : 'bg-[#141C10] text-[#787D6B]'}`}>
                    {tab.count}
                  </span>
                )}
                {tab.badge && (
                  <span className={`px-1.5 py-0.5 rounded text-[9px] font-mono font-bold ${isActive ? 'bg-black/30 text-[var(--node-accent-contrast)]' : 'bg-[#2E3A14] text-[var(--node-accent)] border border-[#7FA028]'}`}>
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </nav>

      {/* Main Content Area */}
      <main className="max-w-7xl w-full mx-auto px-6 py-6 flex-1">
        {activeTab === 'explorer' && (
          <FileExplorer 
            files={files} 
            selectedFiles={selectedFiles}
            onToggleSelectFile={handleToggleSelectFile}
            onToggleSelectAll={handleToggleSelectAll}
            onOpenPdfInStudio={(path) => {
              setActivePdfPath(path);
              setActiveTab('pdf');
            }}
          />
        )}

        {activeTab === 'harvester' && (
          <WebHarvester
            defaultFolderPath={scannedData.directory || folderPath}
            onScanFolderRequested={(targetDir) => {
              setFolderPath(targetDir);
              handleScan(targetDir);
              setActiveTab('explorer');
            }}
            showToast={showToast}
          />
        )}

        {activeTab === 'watermark' && (
          <WatermarkEraser 
            files={files} 
            currentDir={scannedData.directory || folderPath}
            selectedFiles={selectedFiles}
            settings={watermarkSettings}
            onUpdateSettings={setWatermarkSettings}
            onRefresh={() => handleScan()}
          />
        )}

        {activeTab === 'pdf' && (
          <PdfSuite
            files={files}
            initialPdfPath={activePdfPath}
            onReloadFiles={() => handleScan()}
          />
        )}

        {activeTab === 'reducer' && (
          <SizeReducer 
            files={files} 
            currentDir={scannedData.directory || folderPath}
            selectedFiles={selectedFiles}
            settings={reducerSettings}
            onUpdateSettings={setReducerSettings}
            onRefresh={() => handleScan()}
          />
        )}

        {activeTab === 'namer' && (
          <BatchNamer 
            files={files} 
            currentDir={scannedData.directory || folderPath}
            selectedFiles={selectedFiles}
            settings={namerSettings}
            onUpdateSettings={setNamerSettings}
            onRefresh={() => handleScan()}
          />
        )}

        {activeTab === 'sorter' && (
          <SmartSorter 
            files={files} 
            currentDir={scannedData.directory || folderPath}
            selectedFiles={selectedFiles}
            settings={sorterSettings}
            onUpdateSettings={setSorterSettings}
            onRefresh={() => handleScan()}
          />
        )}

        {activeTab === 'pipeline' && (
          <WorkflowPipeline 
            files={files} 
            currentDir={scannedData.directory || folderPath}
            selectedFiles={selectedFiles}
            pipelineSettings={pipelineSettings}
            onUpdatePipelineSettings={setPipelineSettings}
            onRefresh={() => handleScan()}
          />
        )}

        {activeTab === 'history' && (
          <HistoryAudit 
            onRefresh={() => handleScan()}
          />
        )}
      </main>

      {/* Footer */}
      <footer className="border-t border-[#2E3326] bg-[#141C10] px-6 py-4 text-center text-xs text-[#787D6B] font-mono">
        Toxicus Suite &bull; Dark Vintage Laboratory &amp; Toxic Arsenic Design System &bull; 100% Offline
      </footer>

      {/* Theme Settings Modal */}
      <ThemeSettingsModal
        isOpen={isThemeModalOpen}
        onClose={() => setIsThemeModalOpen(false)}
        onNotification={showToast}
      />
    </div>
  );
}
