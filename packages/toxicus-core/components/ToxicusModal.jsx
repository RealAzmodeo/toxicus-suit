import React from 'react';
import { X } from 'lucide-react';

/**
 * Toxicus Dark Overlay Modal (Dark Vintage Lab)
 * Strictly follows Rule 4: Zero Native Dialogs
 */
export default function ToxicusModal({ isOpen, onClose, title, children, maxWidth = 'max-w-md' }) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop with blur */}
      <div
        className="fixed inset-0 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200"
        onClick={onClose}
      />

      {/* Modal Dialog */}
      <div className={`relative w-full ${maxWidth} bg-[#181B14] border border-[#2E3326] rounded-2xl shadow-2xl overflow-hidden z-10 animate-in zoom-in-95 duration-200`}>
        {/* Modal Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#2E3326] bg-[#141C10]">
          <h3 className="text-sm font-extrabold text-[#FAF6ED] tracking-tight">{title}</h3>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-[#787D6B] hover:text-[#FAF6ED] hover:bg-[#22261C] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Content */}
        <div className="p-6">
          {children}
        </div>
      </div>
    </div>
  );
}
