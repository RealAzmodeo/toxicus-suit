import React, { useState } from 'react';
import { ExternalLink, Zap, Edit3, FolderTree, FileSignature, Globe, Eraser } from 'lucide-react';
import { APPS_REGISTRY } from '../toxicus_tokens';

export default function ToxicusHandoffBar({ currentAppId, currentFolder, selectedFiles = [] }) {
  const [isOpen, setIsOpen] = useState(false);

  const getIcon = (id) => {
    switch (id) {
      case 'fileops': return Edit3;
      case 'pixel': return Zap;
      case 'pdf': return FileSignature;
      case 'harvester': return Globe;
      case 'clean-ai': return Eraser;
      default: return FolderTree;
    }
  };

  const handleLaunchApp = async (app) => {
    const filesParam = selectedFiles.length > 0 ? `&files=${encodeURIComponent(selectedFiles.join(','))}` : '';
    const folderParam = currentFolder ? `folder=${encodeURIComponent(currentFolder)}` : '';
    const url = `http://localhost:${app.port}/?${folderParam}${filesParam}`;

    try {
      await fetch('/api/launch-app', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ appId: app.id, port: app.port })
      });
    } catch (e) {}

    window.open(url, `_blank`);
    setIsOpen(false);
  };

  const otherApps = APPS_REGISTRY.filter(a => a.id !== currentAppId && a.id !== 'hub');

  return (
    <div className="relative inline-block text-left">
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="px-3 py-1.5 rounded-xl bg-[#1F2718] border border-[#364528] text-[#FAF6ED] hover:border-[#7FA028] hover:bg-[#26331D] text-xs font-semibold flex items-center gap-2 transition-all cursor-pointer shadow-sm"
      >
        <ExternalLink className="w-3.5 h-3.5 text-[#7FA028]" />
        <span>Abrir en otra app Toxicus</span>
      </button>

      {isOpen && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setIsOpen(false)} />
          <div className="absolute right-0 mt-2 w-64 rounded-2xl bg-[#181B14] border border-[#2E3326] shadow-2xl p-2 z-50 animate-in fade-in zoom-in-95 duration-150">
            <div className="px-3 py-2 border-b border-[#2E3326] mb-1">
              <span className="text-[10px] font-mono uppercase tracking-wider text-[#787D6B] font-bold">
                Pase de Testigo Toxicus
              </span>
            </div>
            <div className="space-y-1">
              {otherApps.map(app => {
                const IconComponent = getIcon(app.id);
                return (
                  <button
                    key={app.id}
                    onClick={() => handleLaunchApp(app)}
                    className="w-full px-3 py-2 rounded-xl text-left hover:bg-[#22261C] border border-transparent hover:border-[#2E3326] flex items-center gap-3 transition-colors cursor-pointer group"
                  >
                    <div className="w-7 h-7 rounded-lg bg-[#141C10] border border-[#2E3A24] flex items-center justify-center shrink-0 group-hover:border-[#7FA028]">
                      <IconComponent className="w-3.5 h-3.5 text-[#7FA028]" />
                    </div>
                    <div>
                      <div className="text-xs font-bold text-[#FAF6ED] group-hover:text-[#7FA028]">
                        {app.name}
                      </div>
                      <div className="text-[10px] text-[#787D6B] truncate">
                        {app.desc}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
