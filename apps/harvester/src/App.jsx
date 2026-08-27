import React, { useState, useEffect, Component } from 'react';
import { Globe, CheckCircle, ArrowRight, AlertCircle, RefreshCw } from 'lucide-react';
import ToxicusHandoffBar from '../../../packages/toxicus-core/components/ToxicusHandoffBar';
import WebHarvester from './components/WebHarvester';

class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error('[Toxicus Harvester] UI Error caught:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="p-8 max-w-2xl mx-auto my-12 bg-[#181B14] border border-[#B84335] rounded-3xl text-center space-y-4 shadow-2xl">
          <div className="w-12 h-12 rounded-2xl bg-[#2A1515] border border-[#B84335] flex items-center justify-center mx-auto text-[#E56B5D]">
            <AlertCircle className="w-6 h-6" />
          </div>
          <h2 className="text-base font-extrabold text-[#FAF6ED]">Se produjo un error al renderizar el contenido</h2>
          <p className="text-xs text-[#787D6B] font-mono leading-relaxed">
            {this.state.error?.message || 'Error desconocido'}
          </p>
          <button
            type="button"
            onClick={() => {
              this.setState({ hasError: false, error: null });
              window.location.reload();
            }}
            className="px-4 py-2 rounded-xl bg-[#7FA028] text-[#0E1206] font-bold text-xs flex items-center gap-2 mx-auto hover:bg-[#8EB32D] transition-colors cursor-pointer"
          >
            <RefreshCw className="w-4 h-4" />
            <span>Recargar Aplicación</span>
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  const [folderPath, setFolderPath] = useState('');
  const [toastNotification, setToastNotification] = useState(null);

  const showToast = (message, type = 'info') => {
    setToastNotification({ message, type });
    setTimeout(() => setToastNotification(null), 4000);
  };

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const initialFolder = params.get('folder') || 'd:/Proyectos/Antigravity Offline/toxicus-suit/File-Sorter/test-sandbox';
    setFolderPath(initialFolder);
  }, []);

  return (
    <div className="min-h-screen flex flex-col bg-[#11130E] text-[#D6CEBE]">
      {toastNotification && (
        <div className="fixed bottom-6 right-6 z-50 p-4 rounded-2xl bg-[#181B14] border border-[#7FA028] shadow-2xl flex items-center gap-3 text-[#FAF6ED] animate-in fade-in duration-200">
          <CheckCircle className="w-5 h-5 text-[#7FA028]" />
          <span className="text-xs font-semibold">{toastNotification.message}</span>
        </div>
      )}

      {/* Header */}
      <header className="sticky top-0 z-40 bg-[#181B14] border-b border-[#2E3326] px-6 py-4">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[#22261C] border border-[#2E3326] flex items-center justify-center">
              <Globe className="w-5 h-5 text-[#7FA028]" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="font-extrabold text-lg leading-none tracking-tight text-[#FAF6ED]">Toxicus Harvester</h1>
                <span className="px-2 py-0.5 rounded-full bg-[#2E3A14] border border-[#7FA028] text-[#7FA028] font-mono text-[9px] font-bold uppercase">
                  v2.0 PRO
                </span>
              </div>
              <span className="text-[11px] text-[#787D6B] font-mono tracking-wider uppercase">
                Universal Web &amp; Social Media Crawler
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <ToxicusHandoffBar
              currentAppId="harvester"
              currentFolder={folderPath}
              selectedFiles={[]}
            />
          </div>
        </div>
      </header>

      {/* Main Workspace */}
      <main className="max-w-7xl mx-auto w-full p-6 flex-1 flex flex-col">
        <ErrorBoundary>
          <WebHarvester
            defaultFolderPath={folderPath}
            showToast={showToast}
          />
        </ErrorBoundary>
      </main>
    </div>
  );
}
