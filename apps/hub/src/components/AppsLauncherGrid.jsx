import React, { useState, useEffect } from 'react';
import { 
  Edit3, Zap, Eraser, FileSignature, Globe, ArrowRight, 
  Sparkles, RefreshCw, Power, Play, CheckCircle2, Circle
} from 'lucide-react';
import { APPS_REGISTRY } from '../../../../packages/toxicus-core/toxicus_tokens';
import ToxicusBadge from '../../../../packages/toxicus-core/components/ToxicusBadge';

export default function AppsLauncherGrid({ currentFolder, selectedFiles = [] }) {
  const [appStatusMap, setAppStatusMap] = useState({});
  const [isStartingAll, setIsStartingAll] = useState(false);

  const fetchStatus = async () => {
    try {
      const res = await fetch('/api/apps/status');
      const data = await res.json();
      setAppStatusMap(data);
    } catch (e) {}
  };

  useEffect(() => {
    fetchStatus();
    const interval = setInterval(fetchStatus, 3000);
    return () => clearInterval(interval);
  }, []);

  const getAppIcon = (id) => {
    switch (id) {
      case 'fileops': return Edit3;
      case 'pixel': return Zap;
      case 'pdf': return FileSignature;
      case 'harvester': return Globe;
      case 'clean-ai': return Eraser;
      default: return Sparkles;
    }
  };

  const handleLaunchApp = async (app) => {
    const isOnline = appStatusMap[app.id]?.online;
    if (!isOnline) {
      try {
        await fetch(`/api/apps/start/${app.id}`, { method: 'POST' });
      } catch (e) {}
    }

    const filesParam = selectedFiles.length > 0 ? `&files=${encodeURIComponent(selectedFiles.join(','))}` : '';
    const folderParam = currentFolder ? `folder=${encodeURIComponent(currentFolder)}` : '';
    const url = `http://localhost:${app.port}/?${folderParam}${filesParam}`;

    setTimeout(() => {
      window.open(url, '_blank');
      fetchStatus();
    }, isOnline ? 50 : 1200);
  };

  const handleStartAll = async () => {
    setIsStartingAll(true);
    for (const app of modularApps) {
      try {
        await fetch(`/api/apps/start/${app.id}`, { method: 'POST' });
      } catch (e) {}
    }
    setTimeout(() => {
      fetchStatus();
      setIsStartingAll(false);
    }, 2000);
  };

  const modularApps = APPS_REGISTRY.filter(a => a.id !== 'hub');

  return (
    <div className="space-y-6">
      {/* Top Banner & Quick Controls */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 pb-4 border-b border-[#2E3326]">
        <div>
          <h2 className="text-base font-extrabold text-[#FAF6ED] tracking-tight flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-[#7FA028]" />
            <span>Suite de Herramientas Toxicus</span>
          </h2>
          <p className="text-xs text-[#787D6B]">
            Centro de control para iniciar, monitorizar y abrir cualquier aplicacion del ecosistema
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={handleStartAll}
            disabled={isStartingAll}
            className="px-4 py-2 rounded-xl bg-[#2E3A14] border border-[#7FA028] text-[#FAF6ED] hover:bg-[#7FA028] hover:text-[#0E1206] text-xs font-bold flex items-center gap-2 transition-all cursor-pointer shadow-md disabled:opacity-50"
          >
            <Power className={`w-4 h-4 text-[#7FA028] ${isStartingAll ? 'animate-spin' : ''}`} />
            <span>{isStartingAll ? 'Iniciando Todas...' : 'Iniciar Todo el Ecosistema'}</span>
          </button>
        </div>
      </div>

      {/* Grid of Modular Apps */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {modularApps.map((app) => {
          const Icon = getAppIcon(app.id);
          const isOnline = appStatusMap[app.id]?.online;

          return (
            <div
              key={app.id}
              onClick={() => handleLaunchApp(app)}
              className="p-6 bg-[#181B14] border border-[#2E3326] hover:border-[#7FA028] rounded-3xl hover:shadow-2xl transition-all cursor-pointer group flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between mb-4">
                  <div className="w-12 h-12 rounded-2xl bg-[#22261C] border border-[#2E3326] flex items-center justify-center group-hover:border-[#7FA028] transition-colors shadow-inner">
                    <Icon className="w-6 h-6 text-[#7FA028] group-hover:scale-110 transition-transform" />
                  </div>

                  {/* Status Pill */}
                  <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[10px] font-mono font-bold uppercase transition-colors">
                    {isOnline ? (
                      <span className="flex items-center gap-1.5 text-[#7FA028] bg-[#2E3A14]/40 px-2 py-0.5 rounded-full border border-[#7FA028]">
                        <span className="w-2 h-2 rounded-full bg-[#7FA028] animate-pulse" />
                        <span>Online</span>
                      </span>
                    ) : (
                      <span className="flex items-center gap-1.5 text-[#787D6B] bg-[#141C10] px-2 py-0.5 rounded-full border border-[#2E3326]">
                        <Circle className="w-2 h-2 text-[#787D6B]" />
                        <span>Listo</span>
                      </span>
                    )}
                  </div>
                </div>

                <h3 className="text-sm font-extrabold text-[#FAF6ED] group-hover:text-[#7FA028] transition-colors">
                  {app.name}
                </h3>
                <p className="text-xs text-[#787D6B] mt-1.5 leading-relaxed font-sans">
                  {app.desc}
                </p>
              </div>

              {/* Card Footer */}
              <div className="mt-5 pt-4 border-t border-[#2E3326] flex items-center justify-between text-xs font-mono">
                <span className="text-[#787D6B]">Puerto :{app.port}</span>
                <span className="font-extrabold text-[#7FA028] flex items-center gap-1 group-hover:translate-x-1 transition-transform">
                  <span>{isOnline ? 'Abrir App' : 'Iniciar & Abrir'}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
