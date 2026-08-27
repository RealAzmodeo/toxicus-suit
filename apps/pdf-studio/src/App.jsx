import React, { useState, useEffect } from 'react';
import { 
  FileSignature, Eye, Wrench, Folder, RefreshCw, CheckCircle, AlertCircle, 
  Upload, FileText, Sparkles 
} from 'lucide-react';
import ToxicusSegmentedSwitch from '../../../packages/toxicus-core/components/ToxicusSegmentedSwitch';
import ToxicusBadge from '../../../packages/toxicus-core/components/ToxicusBadge';
import ToxicusHandoffBar from '../../../packages/toxicus-core/components/ToxicusHandoffBar';
import ToxicusErrorBoundary from '../../../packages/toxicus-core/components/ToxicusErrorBoundary';
import PdfViewerEditor from './components/pdf/PdfViewerEditor';
import PdfToolsHub from './components/pdf/PdfToolsHub';

export default function App() {
  const [folderPath, setFolderPath] = useState('');
  const [isScanning, setIsScanning] = useState(false);
  const [scannedData, setScannedData] = useState({ directory: '', files: [] });
  const [selectedFile, setSelectedFile] = useState(null);
  const [customPdfBuffer, setCustomPdfBuffer] = useState(null);
  const [customPdfName, setCustomPdfName] = useState(null);
  const [viewMode, setViewMode] = useState('viewer'); // 'viewer' | 'tools'
  const [toastNotification, setToastNotification] = useState(null);

  const showToast = (message, type = 'info') => {
    setToastNotification({ message, type });
    setTimeout(() => setToastNotification(null), 4000);
  };

  // URL Handoff Listener
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const initialFolder = params.get('folder') || 'd:/Proyectos/Antigravity Offline/toxicus-suit/File-Sorter/test-sandbox';
    const filesParam = params.get('files');
    setFolderPath(initialFolder);
    handleScan(initialFolder, filesParam ? filesParam.split(',') : []);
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
        const pdfs = data.files.filter(f => (f.fileName || f.name || '').toLowerCase().endsWith('.pdf'));
        if (preselect.length > 0) {
          const match = pdfs.find(p => preselect.includes(p.fileName || p.name));
          if (match) setSelectedFile(match);
          else if (pdfs.length > 0) setSelectedFile(pdfs[0]);
        } else if (pdfs.length > 0 && !selectedFile && !customPdfBuffer) {
          setSelectedFile(pdfs[0]);
        }
        showToast(`Se detectaron ${pdfs.length} documentos PDF`);
      } else {
        showToast(data.error || 'Error al escanear', 'error');
      }
    } catch (err) {
      showToast(`Error: ${err.message}`, 'error');
    } finally {
      setIsScanning(false);
    }
  };

  const pdfFiles = (scannedData.files || []).filter(f => (f.fileName || f.name || '').toLowerCase().endsWith('.pdf'));

  const handleUploadLocalPdf = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      const arrayBuffer = await file.arrayBuffer();
      setCustomPdfBuffer(arrayBuffer);
      setCustomPdfName(file.name);
      setSelectedFile(null);
      setViewMode('viewer');
      showToast(`Documento "${file.name}" cargado con éxito`);
    } catch (err) {
      showToast(`Error al leer archivo: ${err.message}`, 'error');
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#11130E] text-[#D6CEBE]">
      {toastNotification && (
        <div className="fixed bottom-6 right-6 z-50 p-4 rounded-2xl bg-[#181B14] border border-[#7FA028] shadow-2xl flex items-center gap-3 text-[#FAF6ED] animate-in fade-in duration-200">
          <CheckCircle className="w-5 h-5 text-[#7FA028] shrink-0" />
          <span className="text-xs font-semibold">{toastNotification.message}</span>
        </div>
      )}

      {/* Header */}
      <header className="sticky top-0 z-40 bg-[#181B14] border-b border-[#2E3326] px-6 py-4">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[#22261C] border border-[#2E3326] flex items-center justify-center">
              <FileSignature className="w-5 h-5 text-[#7FA028]" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="font-extrabold text-lg leading-none tracking-tight text-[#FAF6ED]">Toxicus PDF Studio</h1>
                <span className="px-2 py-0.5 rounded-full bg-[#2E3A14] border border-[#7FA028] text-[#7FA028] font-mono text-[9px] font-bold uppercase">
                  v2.0
                </span>
              </div>
              <span className="text-[11px] text-[#787D6B] font-mono tracking-wider uppercase">
                Viewer, Editor &amp; Digital Signatures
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
                placeholder="Ruta con documentos PDF..."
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
              currentAppId="pdf"
              currentFolder={folderPath}
              selectedFiles={selectedFile ? [selectedFile.fileName || selectedFile.name] : []}
            />
          </div>
        </div>
      </header>

      {/* Subheader: PDF Document Selector & Mode Switcher */}
      <div className="bg-[#141C10] border-b border-[#2E3326] px-6 py-3">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-4">
          <ToxicusSegmentedSwitch
            options={[
              { label: 'Visor & Formularios / Editor', value: 'viewer' },
              { label: 'Herramientas de Conversión', value: 'tools' }
            ]}
            activeValue={viewMode}
            onChange={setViewMode}
          />

          {/* Active PDF selector dropdown & upload button */}
          <div className="flex items-center gap-3">
            {pdfFiles.length > 0 && (
              <select
                value={selectedFile ? (selectedFile.absolutePath || selectedFile.name) : ''}
                onChange={(e) => {
                  const match = pdfFiles.find(f => (f.absolutePath || f.name) === e.target.value);
                  if (match) {
                    setSelectedFile(match);
                    setCustomPdfBuffer(null);
                    setCustomPdfName(null);
                  }
                }}
                className="bg-[#181B14] border border-[#2E3A24] text-[#FAF6ED] text-xs font-mono rounded-xl px-3 py-1.5 focus:outline-none focus:border-[#7FA028] max-w-xs"
              >
                {pdfFiles.map((pdf, idx) => (
                  <option key={idx} value={pdf.absolutePath || pdf.name}>
                    {pdf.fileName || pdf.name}
                  </option>
                ))}
              </select>
            )}

            <label className="px-3 py-1.5 rounded-xl bg-[#1F2718] border border-[#364528] text-[#FAF6ED] hover:border-[#7FA028] text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer">
              <Upload className="w-3.5 h-3.5 text-[#7FA028]" />
              <span>Cargar PDF Externo</span>
              <input type="file" accept="application/pdf" onChange={handleUploadLocalPdf} className="hidden" />
            </label>
          </div>
        </div>
      </div>

      {/* Main Workspace */}
      <main className="max-w-7xl mx-auto w-full p-6 flex-1 flex flex-col">
        <ToxicusErrorBoundary appName="Toxicus PDF Studio">
          {viewMode === 'viewer' ? (
            <div className="h-[calc(100vh-210px)] overflow-hidden flex flex-col bg-[#181B14] border border-[#2E3326] rounded-2xl shadow-xl">
              <PdfViewerEditor
                pdfSource={customPdfBuffer}
                fileName={customPdfName || (selectedFile?.fileName || selectedFile?.name || 'documento.pdf')}
                filePath={selectedFile?.absolutePath}
                onReloadFile={() => handleScan()}
                onNotification={showToast}
              />
            </div>
          ) : (
            <div className="bg-[#181B14] border border-[#2E3326] rounded-2xl p-6 shadow-xl">
              <PdfToolsHub
                files={pdfFiles}
                currentDir={folderPath}
                onReloadFiles={() => handleScan()}
                onOpenInViewer={(bytes, name, path) => {
                  setCustomPdfBuffer(bytes);
                  setCustomPdfName(name);
                  setSelectedFile(path ? { name, absolutePath: path } : null);
                  setViewMode('viewer');
                  showToast(`Abierto en el visor: ${name}`);
                }}
              />
            </div>
          )}
        </ToxicusErrorBoundary>
      </main>
    </div>
  );
}
