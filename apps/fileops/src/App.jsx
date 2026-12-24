import React, { useState, useEffect } from 'react';
import { Folder, RefreshCw, HardDrive, Edit3, FolderTree, CheckCircle, ArrowRight, Sparkles, Info } from 'lucide-react';
import ToxicusHandoffBar from '../../../packages/toxicus-core/components/ToxicusHandoffBar';
import ToxicusHandoffReceiver from '../../../packages/toxicus-core/components/ToxicusHandoffReceiver';
import ToxicusPipelineActions from '../../../packages/toxicus-core/components/ToxicusPipelineActions';
import ToxicusSegmentedSwitch from '../../../packages/toxicus-core/components/ToxicusSegmentedSwitch';
import ToxicusErrorBoundary from '../../../packages/toxicus-core/components/ToxicusErrorBoundary';
import BatchNamer from './components/BatchNamer';
import SmartSorter from './components/SmartSorter';
import MetadataVisorModal from './components/MetadataVisorModal';

export default function App() {
  const [folderPath, setFolderPath] = useState('');
  const [isScanning, setIsScanning] = useState(false);
  const [scannedData, setScannedData] = useState({ directory: '', files: [] });
  const [activeTab, setActiveTab] = useState('namer');
  const [selectedFiles, setSelectedFiles] = useState(new Set());
  const [toastNotification, setToastNotification] = useState(null);
  const [inspectingFile, setInspectingFile] = useState(null);
  const [receivedHandoff, setReceivedHandoff] = useState(null);
  const [operationCompleted, setOperationCompleted] = useState(false);

  const showToast = (message, type = 'info') => {
    setToastNotification({ message, type });
    setTimeout(() => setToastNotification(null), 4000);
  };

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const initialFolder = params.get('folder') || 'd:/Proyectos/Antigravity Offline/toxicus-suit/test-watermark-samples';
    const filesParam = params.get('files');
    setFolderPath(initialFolder);
    handleScan(initialFolder, filesParam ? filesParam.split(',') : []);

    if (filesParam) {
      const filesList = filesParam.split(',');
      setSelectedFiles(new Set(filesList));
      setReceivedHandoff({ count: filesList.length, folder: initialFolder });
    }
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

  const handleScan = async (overridePath, preselect = []) => {
    const target = (overridePath !== undefined ? overridePath : folderPath).trim();
    if (!target) return;

    setIsScanning(true);
    try {
      const res = await fetch(`/api/scan?path=${encodeURIComponent(target)}`);
      const data = await res.json();
      if (res.ok && data.files) {
        setScannedData(data);
        if (preselect.length > 0) {
          setSelectedFiles(new Set(preselect));
        } else {
          setSelectedFiles(new Set());
        }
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

  return (
    <div className="min-h-screen flex flex-col bg-[#11130E] text-[#D6CEBE]">
      {toastNotification && (
        <div className="fixed bottom-6 right-6 z-50 p-4 rounded-2xl bg-[#181B14] border border-[#7FA028] shadow-2xl flex items-center gap-3 text-[#FAF6ED] animate-in fade-in duration-200">
          <CheckCircle className="w-5 h-5 text-[#7FA028] shrink-0" />
          <span className="text-xs font-semibold">{toastNotification.message}</span>
        </div>
      )}

      {/* Received Handoff Notification */}
      {receivedHandoff && (
        <ToxicusHandoffReceiver
          fileCount={receivedHandoff.count}
          folderPath={receivedHandoff.folder}
          actionLabel="Configurar Renombrado"
          onAccept={() => setReceivedHandoff(null)}
          onDismiss={() => setReceivedHandoff(null)}
        />
      )}

      {/* Header */}
      <header className="sticky top-0 z-40 bg-[#181B14] border-b border-[#2E3326] px-6 py-4">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[#22261C] border border-[#2E3326] flex items-center justify-center">
              <Edit3 className="w-5 h-5 text-[#7FA028]" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="font-extrabold text-lg leading-none tracking-tight text-[#FAF6ED]">Toxicus FileOps</h1>
                <span className="px-2 py-0.5 rounded-full bg-[#2E3A14] border border-[#7FA028] text-[#7FA028] font-mono text-[9px] font-bold uppercase">
                  v2.0 PRO
                </span>
              </div>
              <span className="text-[11px] text-[#787D6B] font-mono tracking-wider uppercase">
                Batch Namer &amp; Smart Sorter
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 w-full md:w-[640px]">
            <div className="relative flex-1">
              <input
                type="text"
                value={folderPath}
                onChange={(e) => setFolderPath(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleScan()}
                placeholder="Ruta de la carpeta..."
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
            >
              <RefreshCw className={`w-4 h-4 ${isScanning ? 'animate-spin text-[#7FA028]' : ''}`} />
            </button>

            <ToxicusHandoffBar
              currentAppId="fileops"
              currentFolder={folderPath}
              selectedFiles={Array.from(selectedFiles)}
            />
          </div>
        </div>
      </header>

      {/* Main Workspace */}
      <main className="max-w-7xl mx-auto w-full p-6 flex-1 flex flex-col gap-6">
        <ToxicusErrorBoundary appName="Toxicus FileOps">
          {/* Post-Process Pipeline Bar */}
          {operationCompleted && (
            <ToxicusPipelineActions
              currentAppId="fileops"
              folderPath={folderPath}
              files={files.map(f => f.fileName || f.name)}
              title="¡Operación Completada con Éxito!"
              subtitle="Los archivos han sido renombrados u organizados. Puedes continuar el flujo con 1 clic."
            />
          )}

          <div className="flex items-center justify-between">
            <ToxicusSegmentedSwitch
              options={[
                { label: 'Batch Namer (Renombrado Masivo)', value: 'namer' },
                { label: 'Smart Sorter (Clasificación Inteligente)', value: 'sorter' }
              ]}
              activeValue={activeTab}
              onChange={setActiveTab}
            />

            <div className="text-xs font-mono text-[#787D6B]">
              Archivos detectados: <span className="text-[#FAF6ED] font-bold">{files.length}</span>
            </div>
          </div>

          <div className="flex-1">
            {activeTab === 'namer' ? (
              <BatchNamer
                files={files}
                directory={folderPath}
                onSuccess={() => {
                  setOperationCompleted(true);
                  handleScan();
                }}
                showToast={showToast}
                onInspectFile={(f) => setInspectingFile(f)}
              />
            ) : (
              <SmartSorter
                files={files}
                directory={folderPath}
                onSuccess={() => {
                  setOperationCompleted(true);
                  handleScan();
                }}
                showToast={showToast}
                onInspectFile={(f) => setInspectingFile(f)}
              />
            )}
          </div>
        </ToxicusErrorBoundary>
      </main>

      {/* Deep Metadata Inspector Modal */}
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
