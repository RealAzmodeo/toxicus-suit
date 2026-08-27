import React, { useState, useEffect } from 'react';
import { 
  HardDrive, Folder, RefreshCw, Grid, Layers, History, 
  CheckCircle, Sparkles, Cpu, Activity, Info, Brain
} from 'lucide-react';
import ToxicusSegmentedSwitch from '../../../packages/toxicus-core/components/ToxicusSegmentedSwitch';
import ToxicusBadge from '../../../packages/toxicus-core/components/ToxicusBadge';
import ToxicusErrorBoundary from '../../../packages/toxicus-core/components/ToxicusErrorBoundary';
import AppsLauncherGrid from './components/AppsLauncherGrid';
import FileExplorer from './components/FileExplorer';
import HistoryAudit from './components/HistoryAudit';
import ToxicusWikiView from './components/ToxicusWikiView';
import MetadataVisorModal from './components/MetadataVisorModal';

export default function App() {
  const [folderPath, setFolderPath] = useState('d:/Proyectos/Antigravity Offline/toxicus-suit/test-watermark-samples');
  const [isScanning, setIsScanning] = useState(false);
  const [scannedData, setScannedData] = useState({ directory: '', files: [] });
  const [selectedFiles, setSelectedFiles] = useState(new Set());
  const [activeTab, setActiveTab] = useState('apps'); // 'apps' | 'explorer' | 'brain' | 'history'
  const [systemInfo, setSystemInfo] = useState(null);
  const [toastNotification, setToastNotification] = useState(null);
  const [inspectingFile, setInspectingFile] = useState(null);

  const showToast = (message, type = 'info') => {
    setToastNotification({ message, type });
    setTimeout(() => setToastNotification(null), 4000);
  };

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const tabParam = params.get('tab');
    if (tabParam && ['apps', 'explorer', 'brain', 'history'].includes(tabParam)) {
      setActiveTab(tabParam);
    }
    const folderParam = params.get('folder');
    if (folderParam) {
      setFolderPath(folderParam);
      handleScan(folderParam);
    } else {
      handleScan(folderPath);
    }

    fetch('/api/system-info')
      .then(res => res.json())
      .then(data => setSystemInfo(data))
      .catch(() => {});
  }, []);

  const handlePickFolder = async () => {
    try {
      const res = await fetch('/api/pick-folder');
      const data = await res.json();
      if (data?.path) {
        setFolderPath(data.path);
        handleScan(data.path);
      }
    } catch (e) {
      console.warn('Folder picker:', e);
    }
  };

  const handleScan = async (overridePath) => {
    const target = (overridePath !== undefined ? overridePath : folderPath).trim();
    if (!target) return;

    setIsScanning(true);
    try {
      const res = await fetch(`/api/scan?path=${encodeURIComponent(target)}`);
      const data = await res.json();
      if (res.ok && data.files) {
        setScannedData(data);
        setSelectedFiles(new Set());
        showToast(`Se escanearon ${data.files.length} archivos con éxito`);
      } else {
        showToast(data.error || 'Error al escanear carpeta', 'error');
      }
    } catch (err) {
      showToast(`Error de conexión: ${err.message}`, 'error');
    } finally {
      setIsScanning(false);
    }
  };

  const files = scannedData.files || [];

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

  return (
    <div className="min-h-screen flex flex-col bg-[#11130E] text-[#D6CEBE]">
      {/* Toast Notification Banner */}
      {toastNotification && (
        <div className="fixed bottom-6 right-6 z-50 p-4 rounded-2xl bg-[#181B14] border border-[#7FA028] shadow-2xl flex items-center gap-3 text-[#FAF6ED] animate-in fade-in duration-200">
          <CheckCircle className="w-5 h-5 text-[#7FA028] shrink-0" />
          <span className="text-xs font-semibold">{toastNotification.message}</span>
        </div>
      )}

      {/* Master Lab Header */}
      <header className="sticky top-0 z-40 bg-[#181B14] border-b border-[#2E3326] px-6 py-4">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-4">
          {/* Logo & Lab Branding */}
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[#22261C] border border-[#2E3326] flex items-center justify-center">
              <HardDrive className="w-5 h-5 text-[#7FA028]" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="font-extrabold text-lg leading-none tracking-tight text-[#FAF6ED]">Toxicus Hub</h1>
                <span className="px-2 py-0.5 rounded-full bg-[#2E3A14] border border-[#7FA028] text-[#7FA028] font-mono text-[9px] font-bold uppercase">
                  MASTER v2.0
                </span>
              </div>
              <span className="text-[11px] text-[#787D6B] font-mono tracking-wider uppercase">
                Command Center, Wiki &amp; Ecosystem Launcher
              </span>
            </div>
          </div>

          {/* Folder Path Bar & Scan Button */}
          <div className="flex items-center gap-2 w-full md:w-[620px]">
            <div className="relative flex-1">
              <input
                type="text"
                value={folderPath}
                onChange={(e) => setFolderPath(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleScan()}
                placeholder="Ruta de la carpeta de trabajo..."
                className="w-full bg-[#141C10] border border-[#2E3A24] text-[#FAF6ED] text-xs font-mono rounded-xl pl-3 pr-20 py-2 focus:outline-none focus:border-[#7FA028]"
              />
              <button
                type="button"
                onClick={handlePickFolder}
                className="absolute right-1 top-1 bottom-1 px-2.5 bg-[#1F2718] border border-[#364528] rounded-lg text-[10px] font-bold uppercase tracking-wider text-[#FAF6ED] hover:border-[#7FA028] flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Folder className="w-3 h-3 text-[#7FA028]" />
                <span>Explorar</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => handleScan()}
              disabled={isScanning}
              className="p-2 bg-[#22261C] border border-[#2E3326] rounded-xl text-[#787D6B] hover:text-[#FAF6ED] hover:border-[#7FA028] transition-colors cursor-pointer shrink-0 disabled:opacity-50"
              title="Volver a escanear"
            >
              <RefreshCw className={`w-4 h-4 ${isScanning ? 'animate-spin text-[#7FA028]' : ''}`} />
            </button>
          </div>
        </div>
      </header>

      {/* Subheader: Mode Navigation */}
      <div className="bg-[#141C10] border-b border-[#2E3326] px-6 py-3">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-4">
          <ToxicusSegmentedSwitch
            options={[
              { label: 'Suite de Apps', value: 'apps' },
              { label: 'Explorador', value: 'explorer' },
              { label: 'Brain & Wiki', value: 'brain' },
              { label: 'Historial', value: 'history' }
            ]}
            activeValue={activeTab}
            onChange={setActiveTab}
          />

          {systemInfo && (
            <div className="flex items-center gap-3 text-[11px] font-mono text-[#787D6B]">
              <span className="flex items-center gap-1">
                <Cpu className="w-3.5 h-3.5 text-[#7FA028]" />
                <span>{systemInfo.cpuCores} Cores</span>
              </span>
              <span className="flex items-center gap-1">
                <Activity className="w-3.5 h-3.5 text-[#4B7D7E]" />
                <span>RAM Libre: {systemInfo.freeMem} GB</span>
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Main Workspace */}
      <main className="max-w-7xl mx-auto w-full p-6 flex-1 flex flex-col">
        <ToxicusErrorBoundary appName="Toxicus Hub">
          {activeTab === 'apps' && (
            <AppsLauncherGrid
              currentFolder={folderPath}
              selectedFiles={Array.from(selectedFiles)}
            />
          )}

          {activeTab === 'explorer' && (
            <div className="bg-[#181B14] border border-[#2E3326] rounded-2xl p-6 shadow-xl">
              <FileExplorer
                files={files}
                currentDir={folderPath}
                selectedFiles={selectedFiles}
                onToggleSelectFile={handleToggleSelectFile}
                onToggleSelectAll={handleToggleSelectAll}
                onInspectFile={(f) => setInspectingFile(f)}
              />
            </div>
          )}

          {activeTab === 'brain' && (
            <div className="bg-[#181B14] border border-[#2E3326] rounded-2xl p-6 shadow-xl">
              <ToxicusWikiView />
            </div>
          )}

          {activeTab === 'history' && (
            <div className="bg-[#181B14] border border-[#2E3326] rounded-2xl p-6 shadow-xl">
              <HistoryAudit
                onUndoComplete={() => handleScan()}
              />
            </div>
          )}
        </ToxicusErrorBoundary>
      </main>

      {/* Metadata Visor Modal */}
      {inspectingFile && (
        <MetadataVisorModal
          isOpen={true}
          onClose={() => setInspectingFile(null)}
          file={inspectingFile}
        />
      )}
    </div>
  );
}
