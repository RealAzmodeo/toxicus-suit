import React, { useState, useEffect } from 'react';
import { 
  FileSignature, Wrench, Eye, Upload, FilePlus, Folder, 
  CheckCircle, AlertCircle, Sparkles, RefreshCw, FileText, Maximize2, Minimize2
} from 'lucide-react';
import PdfViewerEditor from './pdf/PdfViewerEditor';
import PdfToolsHub from './pdf/PdfToolsHub';

export default function PdfSuite({ files = [], initialPdfPath = null, onReloadFiles }) {
  const [viewMode, setViewMode] = useState('viewer'); // 'viewer' | 'tools'
  const [selectedFile, setSelectedFile] = useState(null); // { name, absolutePath, size }
  const [customPdfBuffer, setCustomPdfBuffer] = useState(null);
  const [customPdfName, setCustomPdfName] = useState(null);
  const [notification, setNotification] = useState(null);
  const [isFocusMode, setIsFocusMode] = useState(false);

  const pdfFiles = files.filter(f => (f.fileName || f.name || '').toLowerCase().endsWith('.pdf'));

  useEffect(() => {
    if (initialPdfPath) {
      const match = files.find(f => f.absolutePath === initialPdfPath);
      if (match) {
        setSelectedFile(match);
      } else {
        const name = initialPdfPath.split(/[\\/]/).pop();
        setSelectedFile({ name, absolutePath: initialPdfPath });
      }
      setViewMode('viewer');
    } else if (pdfFiles.length > 0 && !selectedFile && !customPdfBuffer) {
      setSelectedFile(pdfFiles[0]);
    }
  }, [initialPdfPath, files]);

  const showNotification = (message, type = 'success') => {
    setNotification({ message, type });
    setTimeout(() => {
      setNotification(null);
    }, 4500);
  };

  const handleUploadLocalPdf = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      const arrayBuffer = await file.arrayBuffer();
      setCustomPdfBuffer(arrayBuffer);
      setCustomPdfName(file.name);
      setSelectedFile(null);
      setViewMode('viewer');
      showNotification(`Documento "${file.name}" cargado exitosamente.`, 'success');
    } catch (err) {
      showNotification(`Error al leer archivo: ${err.message}`, 'error');
    }
  };

  const handleOpenInViewer = (bytes, fileName, path = null) => {
    setCustomPdfBuffer(bytes);
    setCustomPdfName(fileName);
    setSelectedFile(path ? { name: fileName, absolutePath: path } : null);
    setViewMode('viewer');
    showNotification(`Documento "${fileName}" abierto en el visor.`, 'success');
  };

  return (
    <div className={`space-y-2.5 ${isFocusMode ? 'fixed inset-0 z-50 bg-[#11130E] p-3 overflow-hidden flex flex-col h-screen' : 'h-[calc(100vh-175px)] overflow-hidden flex flex-col'}`}>
      {/* Toast Notification Banner */}
      {notification && (
        <div className={`fixed bottom-6 right-6 z-50 p-4 rounded-2xl border shadow-2xl flex items-center gap-3 animate-in fade-in slide-in-from-bottom-4 duration-200 ${
          notification.type === 'success' 
            ? 'bg-[#181B14] border-[var(--node-accent)] text-[#FAF6ED] backdrop-blur-md' 
            : 'bg-[#381614] border-[#B84335] text-[#FAF6ED] backdrop-blur-md'
        }`}>
          {notification.type === 'success' ? (
            <CheckCircle className="w-5 h-5 text-[var(--node-accent)] shrink-0" />
          ) : (
            <AlertCircle className="w-5 h-5 text-[#B84335] shrink-0" />
          )}
          <span className="text-xs font-semibold">{notification.message}</span>
        </div>
      )}

      {/* Ultra-Compact Unified Header (Pinned at top of Studio) */}
      <div className="bg-[#181B14] px-4 py-2 rounded-2xl flex flex-wrap items-center justify-between gap-3 border border-[#2E3326] shrink-0">
        {/* Left: Mode Switcher & Active PDF */}
        <div className="flex items-center gap-3">
          <div className="flex items-center bg-[#141C10] rounded-xl p-1 border border-[#2E3A24]">
            <button
              onClick={() => setViewMode('viewer')}
              className={`flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold transition-all ${
                viewMode === 'viewer'
                  ? 'bg-[var(--node-accent)] text-[var(--node-accent-contrast)] font-bold shadow-sm'
                  : 'text-[#787D6B] hover:text-[#FAF6ED]'
              }`}
            >
              <Eye className="w-3.5 h-3.5" />
              <span>Visor &amp; Formularios</span>
            </button>

            <button
              onClick={() => setViewMode('tools')}
              className={`flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold transition-all ${
                viewMode === 'tools'
                  ? 'bg-[var(--node-accent)] text-[var(--node-accent-contrast)] font-bold shadow-sm'
                  : 'text-[#787D6B] hover:text-[#FAF6ED]'
              }`}
            >
              <Wrench className="w-3.5 h-3.5" />
              <span>Herramientas (11)</span>
            </button>
          </div>

          {/* Active PDF Dropdown Selector */}
          <div className="flex items-center gap-2">
            {pdfFiles.length > 0 ? (
              <select
                value={selectedFile?.absolutePath || ''}
                onChange={(e) => {
                  const found = pdfFiles.find(f => f.absolutePath === e.target.value);
                  if (found) {
                    setSelectedFile(found);
                    setCustomPdfBuffer(null);
                    setCustomPdfName(null);
                    setViewMode('viewer');
                  }
                }}
                className="px-2.5 py-1 rounded-xl bg-[#141C10] border border-[#2E3A24] text-xs text-[#FAF6ED] max-w-[200px] md:max-w-xs font-mono focus:outline-none focus:border-[var(--node-accent)] truncate"
              >
                {customPdfName && <option value="">[Cargado] {customPdfName}</option>}
                {pdfFiles.map((f, idx) => (
                  <option key={idx} value={f.absolutePath}>
                    {f.name || f.fileName}
                  </option>
                ))}
              </select>
            ) : customPdfName ? (
              <span className="text-xs font-mono text-[#FAF6ED] px-2.5 py-1 rounded-xl bg-[#141C10] border border-[#2E3A24] truncate max-w-xs">
                {customPdfName}
              </span>
            ) : null}
          </div>
        </div>

        {/* Right Actions: Open PDF, Blank PDF & Focus Mode */}
        <div className="flex items-center gap-2">
          <label className="flex items-center gap-1.5 px-3 py-1 rounded-xl bg-[#1F2718] border border-[#364528] text-[#FAF6ED] hover:border-[var(--node-accent)] text-xs font-medium cursor-pointer transition-all">
            <Upload className="w-3.5 h-3.5 text-[var(--node-accent)]" />
            <span>Abrir PDF</span>
            <input type="file" accept="application/pdf" onChange={handleUploadLocalPdf} className="hidden" />
          </label>

          <button
            onClick={() => handleOpenInViewer(null, 'Documento_Nuevo.pdf', null)}
            className="flex items-center gap-1.5 px-3 py-1 rounded-xl bg-[#22261C] border border-[#2E3326] text-[var(--node-accent)] hover:border-[var(--node-accent)] text-xs font-medium transition-all"
            title="Crear lienzo en blanco"
          >
            <FilePlus className="w-3.5 h-3.5" />
            <span>Nuevo</span>
          </button>

          <button
            onClick={() => setIsFocusMode(!isFocusMode)}
            className={`flex items-center gap-1.5 px-3 py-1 rounded-xl border text-xs font-bold transition-all ${
              isFocusMode 
                ? 'bg-[var(--node-accent)] text-[var(--node-accent-contrast)] border-[var(--node-accent)]' 
                : 'bg-[#22261C] border-[#2E3326] text-[#787D6B] hover:text-[#FAF6ED]'
            }`}
            title={isFocusMode ? 'Salir del Modo Enfoque' : 'Modo Enfoque (Maximizar espacio)'}
          >
            {isFocusMode ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
            <span className="hidden sm:inline">{isFocusMode ? 'Normal' : 'Enfoque'}</span>
          </button>
        </div>
      </div>

      {/* Main Workspace (Takes 100% remaining height, no window scroll) */}
      <div className="flex-1 overflow-hidden flex flex-col min-h-0">
        {viewMode === 'viewer' ? (
          <PdfViewerEditor
            pdfSource={customPdfBuffer}
            fileName={customPdfName || selectedFile?.name || selectedFile?.fileName || 'documento.pdf'}
            filePath={customPdfBuffer ? null : selectedFile?.absolutePath}
            onReloadFile={onReloadFiles}
            onNotification={showNotification}
            isFocusMode={isFocusMode}
          />
        ) : (
          <div className="overflow-y-auto flex-1 pr-1">
            <PdfToolsHub
              files={pdfFiles}
              onOpenInViewer={handleOpenInViewer}
              onNotification={showNotification}
            />
          </div>
        )}
      </div>
    </div>
  );
}
