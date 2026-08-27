import React from 'react';
import { 
  Edit3, Zap, Eraser, FileSignature, Globe, ArrowRight, 
  ExternalLink, Sparkles, FolderTree, Cpu
} from 'lucide-react';
import { APPS_REGISTRY } from '../../../../packages/toxicus-core/toxicus_tokens';
import ToxicusBadge from '../../../../packages/toxicus-core/components/ToxicusBadge';

export default function AppsLauncherGrid({ currentFolder, selectedFiles = [] }) {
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

  const getAppBadge = (id) => {
    switch (id) {
      case 'clean-ai': return { text: 'AI Inpainting', variant: 'toxic' };
      case 'pixel': return { text: 'Workers Multihilo', variant: 'verdigris' };
      case 'pdf': return { text: 'Firmas & Formularios', variant: 'amber' };
      case 'fileops': return { text: 'Batch & Sorter', variant: 'toxic' };
      case 'harvester': return { text: 'Puppeteer Crawler', variant: 'verdigris' };
      default: return { text: 'Core Tool', variant: 'muted' };
    }
  };

  const handleLaunch = (app) => {
    const filesParam = selectedFiles.length > 0 ? `&files=${encodeURIComponent(selectedFiles.join(','))}` : '';
    const folderParam = currentFolder ? `folder=${encodeURIComponent(currentFolder)}` : '';
    const url = `http://localhost:${app.port}/?${folderParam}${filesParam}`;
    window.open(url, '_blank');
  };

  const modularApps = APPS_REGISTRY.filter(a => a.id !== 'hub');

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between pb-2 border-b border-[#2E3326]">
        <div>
          <h2 className="text-base font-extrabold text-[#FAF6ED] tracking-tight flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[#7FA028]" />
            <span>Suite de Herramientas Especializadas</span>
          </h2>
          <p className="text-xs text-[#787D6B]">
            Abre cada aplicación de forma independiente con la carpeta y selección de archivos actual
          </p>
        </div>
        <div className="text-xs font-mono text-[#787D6B]">
          Ecosistema Modular <span className="text-[#7FA028] font-bold">5 Aplicaciones</span>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {modularApps.map((app) => {
          const Icon = getAppIcon(app.id);
          const badge = getAppBadge(app.id);
          return (
            <div
              key={app.id}
              onClick={() => handleLaunch(app)}
              className="p-5 bg-[#181B14] border border-[#2E3326] rounded-2xl hover:border-[#7FA028] hover:shadow-xl transition-all cursor-pointer group flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between mb-3">
                  <div className="w-10 h-10 rounded-xl bg-[#22261C] border border-[#2E3326] flex items-center justify-center group-hover:border-[#7FA028] transition-colors">
                    <Icon className="w-5 h-5 text-[#7FA028]" />
                  </div>
                  <ToxicusBadge variant={badge.variant}>{badge.text}</ToxicusBadge>
                </div>

                <h3 className="text-sm font-extrabold text-[#FAF6ED] group-hover:text-[#7FA028] transition-colors">
                  {app.name}
                </h3>
                <p className="text-xs text-[#787D6B] mt-1 leading-relaxed">
                  {app.desc}
                </p>
              </div>

              <div className="mt-4 pt-3 border-t border-[#2E3326] flex items-center justify-between text-xs font-mono text-[#787D6B]">
                <span>Puerto :{app.port}</span>
                <span className="font-bold text-[#7FA028] flex items-center gap-1 group-hover:translate-x-1 transition-transform">
                  <span>Abrir App</span>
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
