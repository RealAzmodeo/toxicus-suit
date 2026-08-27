import React, { useState, useRef, useEffect } from 'react';
import { 
  PenTool, Type, Upload, Bookmark, Trash2, Check, X, RotateCcw, 
  Palette, ShieldCheck, Sparkles, Sliders, Plus, CheckCircle2
} from 'lucide-react';

export const SIGNATURE_STORAGE_KEY = 'toxicus_saved_signatures_vault';

export function getSavedSignatures() {
  try {
    const stored = localStorage.getItem(SIGNATURE_STORAGE_KEY);
    return stored ? JSON.parse(stored) : [];
  } catch (e) {
    return [];
  }
}

export function saveSignatureToVault(name, dataUrl) {
  try {
    const list = getSavedSignatures();
    const newEntry = {
      id: `sig_${Date.now()}_${Math.random()}`,
      name: name || `Firma ${list.length + 1}`,
      dataUrl,
      createdAt: new Date().toLocaleDateString('es-ES')
    };
    const updated = [newEntry, ...list];
    localStorage.setItem(SIGNATURE_STORAGE_KEY, JSON.stringify(updated));
    return updated;
  } catch (e) {
    return [];
  }
}

export default function PdfSignatureModal({ isOpen, onClose, onApplySignature }) {
  const [vaultSignatures, setVaultSignatures] = useState([]);
  const [activeTab, setActiveTab] = useState('vault'); // 'vault' | 'draw' | 'type' | 'upload'
  const [signatureName, setSignatureName] = useState('');
  const [saveToVault, setSaveToVault] = useState(true);

  // Drawing state
  const [inkColor, setInkColor] = useState('#0f172a');
  const [strokeWidth, setStrokeWidth] = useState(3);
  const [isDrawing, setIsDrawing] = useState(false);
  const [hasDrawnContent, setHasDrawnContent] = useState(false);

  // Type state
  const [typedName, setTypedName] = useState('');
  const [selectedFont, setSelectedFont] = useState('font-cursive-1');
  const [typedTitle, setTypedTitle] = useState('');

  // Upload state
  const [uploadedImage, setUploadedImage] = useState(null);

  const canvasRef = useRef(null);
  const typeCanvasRef = useRef(null);

  // Load signatures on mount or open
  useEffect(() => {
    if (isOpen) {
      const list = getSavedSignatures();
      setVaultSignatures(list);
      if (list.length > 0) {
        setActiveTab('vault');
      } else {
        setActiveTab('draw');
      }
      setSignatureName('');
    }
  }, [isOpen]);

  // Init Drawing Canvas
  useEffect(() => {
    if (isOpen && activeTab === 'draw' && canvasRef.current) {
      const canvas = canvasRef.current;
      const ctx = canvas.getContext('2d');
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = inkColor;
      ctx.lineWidth = strokeWidth;
    }
  }, [isOpen, activeTab]);

  if (!isOpen) return null;

  const startDrawing = (e) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const ctx = canvas.getContext('2d');
    const x = (e.clientX || (e.touches && e.touches[0].clientX)) - rect.left;
    const y = (e.clientY || (e.touches && e.touches[0].clientY)) - rect.top;

    ctx.beginPath();
    ctx.moveTo(x, y);
    setIsDrawing(true);
    setHasDrawnContent(true);
  };

  const draw = (e) => {
    if (!isDrawing) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const ctx = canvas.getContext('2d');
    const x = (e.clientX || (e.touches && e.touches[0].clientX)) - rect.left;
    const y = (e.clientY || (e.touches && e.touches[0].clientY)) - rect.top;

    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const stopDrawing = () => setIsDrawing(false);

  const clearCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    setHasDrawnContent(false);
  };

  const handleApplyDrawn = () => {
    const canvas = canvasRef.current;
    if (!canvas || !hasDrawnContent) return;
    const dataUrl = canvas.toDataURL('image/png');
    if (saveToVault) {
      saveSignatureToVault(signatureName.trim() || 'Firma Dibujada', dataUrl);
    }
    onApplySignature(dataUrl);
    onClose();
  };

  const handleApplyTyped = () => {
    if (!typedName.trim()) return;
    const canvas = document.createElement('canvas');
    canvas.width = 600;
    canvas.height = 200;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = inkColor;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    let fontStyle = 'italic 52px "Brush Script MT", "Caveat", "Segoe Script", cursive';
    if (selectedFont === 'font-cursive-2') {
      fontStyle = 'italic 48px "Great Vibes", "Lucida Handwriting", cursive';
    } else if (selectedFont === 'font-cursive-3') {
      fontStyle = 'bold italic 44px "Snell Roundhand", "Bradley Hand", cursive';
    }

    ctx.font = fontStyle;
    ctx.fillText(typedName.trim(), 300, typedTitle.trim() ? 80 : 100);

    if (typedTitle.trim()) {
      ctx.font = '16px sans-serif';
      ctx.fillStyle = '#64748b';
      ctx.fillText(typedTitle.trim(), 300, 150);
    }

    const dataUrl = canvas.toDataURL('image/png');
    if (saveToVault) {
      saveSignatureToVault(signatureName.trim() || `Firma (${typedName})`, dataUrl);
    }
    onApplySignature(dataUrl);
    onClose();
  };

  const handleImageUpload = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (loadEvt) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = img.width;
        canvas.height = img.height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0);

        // Remove white background for clean transparency
        const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const data = imgData.data;
        for (let i = 0; i < data.length; i += 4) {
          const r = data[i];
          const g = data[i + 1];
          const b = data[i + 2];
          if (r > 200 && g > 200 && b > 200) {
            data[i + 3] = 0; // Transparent
          }
        }
        ctx.putImageData(imgData, 0, 0);
        setUploadedImage(canvas.toDataURL('image/png'));
      };
      img.src = loadEvt.target.result;
    };
    reader.readAsDataURL(file);
  };

  const handleApplyUploaded = () => {
    if (!uploadedImage) return;
    if (saveToVault) {
      saveSignatureToVault(signatureName.trim() || 'Firma Importada', uploadedImage);
    }
    onApplySignature(uploadedImage);
    onClose();
  };

  const handleDeleteFromVault = (id, e) => {
    e.stopPropagation();
    try {
      const updated = vaultSignatures.filter(s => s.id !== id);
      setVaultSignatures(updated);
      localStorage.setItem(SIGNATURE_STORAGE_KEY, JSON.stringify(updated));
    } catch (err) {}
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-200">
      <div className="bg-[#181B14] w-full max-w-2xl rounded-3xl overflow-hidden border border-[#2E3326] shadow-2xl flex flex-col max-h-[90vh]">
        {/* Modal Header */}
        <div className="px-6 py-4 bg-[#141C10] border-b border-[#2E3326] flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-2xl bg-[#22261C] border border-[#2E3326] text-[var(--node-accent)]">
              <PenTool className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-display font-bold text-[#FAF6ED] text-sm uppercase tracking-wider">Estudio de Firmas &amp; Bóveda</h3>
              <p className="text-[11px] text-[#787D6B]">Elige una firma de tu librería o crea una nueva para guardar</p>
            </div>
          </div>
          <button 
            onClick={onClose}
            className="p-2 rounded-xl text-[#787D6B] hover:text-[#FAF6ED] hover:bg-[#22261C] transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Navigation */}
        <div className="flex border-b border-[#2E3326] bg-[#11180E] px-6 pt-3 gap-2">
          {[
            { id: 'vault', label: `Mi Librería (${vaultSignatures.length})`, icon: Bookmark },
            { id: 'draw', label: 'Dibujar Nueva', icon: PenTool },
            { id: 'type', label: 'Escribir Nombre', icon: Type },
            { id: 'upload', label: 'Subir Imagen', icon: Upload }
          ].map(tab => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-2 px-4 py-2.5 rounded-t-xl text-xs font-semibold transition-all ${
                  isActive 
                    ? 'bg-[#181B14] text-[var(--node-accent)] border-t-2 border-[var(--node-accent)]' 
                    : 'text-[#787D6B] hover:text-[#FAF6ED]'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Modal Body */}
        <div className="p-6 overflow-y-auto flex-1 space-y-5">
          {/* TAB 1: VAULT / LIBRARY */}
          {activeTab === 'vault' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-mono text-[#D6CEBE]">Tus firmas guardadas en este equipo:</span>
                <button
                  onClick={() => setActiveTab('draw')}
                  className="flex items-center gap-1.5 px-3 py-1 rounded-xl bg-[#2E3A14] border border-[#7FA028] text-[var(--node-accent)] text-xs font-bold hover:bg-[var(--node-accent)] hover:text-[var(--node-accent-contrast)] transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Crear Otra Firma</span>
                </button>
              </div>

              {vaultSignatures.length === 0 ? (
                <div className="p-8 rounded-2xl bg-[#141C10] border border-dashed border-[#2E3A24] text-center space-y-3">
                  <Bookmark className="w-8 h-8 text-[#787D6B] mx-auto opacity-50" />
                  <p className="text-xs text-[#787D6B] font-mono">No tienes firmas guardadas todavía.</p>
                  <button
                    onClick={() => setActiveTab('draw')}
                    className="px-4 py-2 rounded-xl bg-[var(--node-accent)] text-[var(--node-accent-contrast)] text-xs font-bold"
                  >
                    Dibujar Mi Primera Firma
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  {vaultSignatures.map((sig) => (
                    <div
                      key={sig.id}
                      onClick={() => {
                        onApplySignature(sig.dataUrl);
                        onClose();
                      }}
                      className="group p-3.5 rounded-2xl bg-[#141C10] border border-[#2E3A24] hover:border-[var(--node-accent)] hover:shadow-lg transition-all cursor-pointer relative flex flex-col justify-between"
                    >
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-xs font-bold text-[#FAF6ED] font-mono truncate max-w-[160px]">
                          {sig.name}
                        </span>
                        <button
                          onClick={(e) => handleDeleteFromVault(sig.id, e)}
                          className="p-1 rounded-lg text-[#787D6B] hover:text-rose-400 hover:bg-rose-500/10 transition-colors opacity-60 group-hover:opacity-100"
                          title="Eliminar de mi librería"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div className="h-24 bg-white/95 rounded-xl p-2 flex items-center justify-center border border-slate-200">
                        <img src={sig.dataUrl} alt={sig.name} className="max-h-full max-w-full object-contain" />
                      </div>

                      <div className="mt-2.5 pt-2 border-t border-[#2E3A24] flex items-center justify-between">
                        <span className="text-[10px] font-mono text-[#787D6B]">{sig.createdAt || 'Guardada'}</span>
                        <span className="text-xs font-bold text-[var(--node-accent)] flex items-center gap-1 group-hover:underline">
                          <span>Estampar</span>
                          <Check className="w-3 h-3" />
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 2: DRAW */}
          {activeTab === 'draw' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between flex-wrap gap-3">
                <div className="flex items-center gap-2">
                  <span className="text-xs text-[#787D6B] font-mono">Tinta:</span>
                  {[
                    { color: '#0f172a', name: 'Negro' },
                    { color: '#1e40af', name: 'Azul' },
                    { color: '#14532d', name: 'Verde' }
                  ].map(c => (
                    <button
                      key={c.color}
                      onClick={() => {
                        setInkColor(c.color);
                        if (canvasRef.current) canvasRef.current.getContext('2d').strokeStyle = c.color;
                      }}
                      style={{ backgroundColor: c.color }}
                      className={`w-6 h-6 rounded-full border-2 transition-transform ${
                        inkColor === c.color ? 'border-[var(--node-accent)] scale-110' : 'border-[#2E3326]'
                      }`}
                    />
                  ))}
                </div>

                <div className="flex items-center gap-3">
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-[#787D6B] font-mono">Grosor:</span>
                    <input 
                      type="range" 
                      min="1" 
                      max="6" 
                      value={strokeWidth}
                      onChange={(e) => {
                        const val = parseInt(e.target.value);
                        setStrokeWidth(val);
                        if (canvasRef.current) canvasRef.current.getContext('2d').lineWidth = val;
                      }}
                      className="w-20 accent-[var(--node-accent)]"
                    />
                  </div>
                  <button
                    onClick={clearCanvas}
                    className="flex items-center gap-1 px-3 py-1 rounded-lg bg-[#22261C] border border-[#2E3326] text-[#D6CEBE] hover:text-rose-400 text-xs transition-colors"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Limpiar</span>
                  </button>
                </div>
              </div>

              {/* Canvas Board */}
              <div className="relative rounded-2xl overflow-hidden border border-[#2E3A24] bg-[#FAF6ED] shadow-inner flex items-center justify-center">
                <canvas
                  ref={canvasRef}
                  width={560}
                  height={180}
                  onMouseDown={startDrawing}
                  onMouseMove={draw}
                  onMouseUp={stopDrawing}
                  onMouseLeave={stopDrawing}
                  onTouchStart={startDrawing}
                  onTouchMove={draw}
                  onTouchEnd={stopDrawing}
                  className="cursor-crosshair w-full h-[180px] touch-none"
                />
                {!hasDrawnContent && (
                  <div className="absolute inset-0 flex items-center justify-center pointer-events-none text-slate-400/60 font-serif italic text-sm">
                    Dibuja tu firma aquí con el ratón o touchpad
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <input
                  type="text"
                  placeholder="Nombre de la firma (ej. Firma Principal)"
                  value={signatureName}
                  onChange={(e) => setSignatureName(e.target.value)}
                  className="px-3 py-2 rounded-xl bg-[#141C10] border border-[#2E3A24] text-xs text-[#FAF6ED] font-mono focus:outline-none focus:border-[var(--node-accent)]"
                />
                <label className="flex items-center gap-2 text-xs font-mono text-[#D6CEBE] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={saveToVault}
                    onChange={(e) => setSaveToVault(e.target.checked)}
                    className="rounded accent-[var(--node-accent)] w-4 h-4"
                  />
                  <span>Guardar en mi librería permanente</span>
                </label>
              </div>

              <div className="flex justify-end pt-2">
                <button
                  onClick={handleApplyDrawn}
                  disabled={!hasDrawnContent}
                  className="px-6 py-2.5 rounded-xl bg-[var(--node-accent)] text-[var(--node-accent-contrast)] font-bold text-xs shadow-md hover:opacity-90 active:scale-95 transition-all disabled:opacity-40"
                >
                  Estampar y Guardar
                </button>
              </div>
            </div>
          )}

          {/* TAB 3: TYPE */}
          {activeTab === 'type' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  placeholder="Tu nombre completo"
                  value={typedName}
                  onChange={(e) => setTypedName(e.target.value)}
                  className="px-3 py-2 rounded-xl bg-[#141C10] border border-[#2E3A24] text-xs text-[#FAF6ED] font-mono focus:outline-none focus:border-[var(--node-accent)]"
                />
                <input
                  type="text"
                  placeholder="Subtítulo opcional (ej. Titular)"
                  value={typedTitle}
                  onChange={(e) => setTypedTitle(e.target.value)}
                  className="px-3 py-2 rounded-xl bg-[#141C10] border border-[#2E3A24] text-xs text-[#FAF6ED] font-mono focus:outline-none focus:border-[var(--node-accent)]"
                />
              </div>

              <div className="grid grid-cols-3 gap-2">
                {[
                  { id: 'font-cursive-1', label: 'Estilo 1 (Elegante)' },
                  { id: 'font-cursive-2', label: 'Estilo 2 (Caligráfico)' },
                  { id: 'font-cursive-3', label: 'Estilo 3 (Compacto)' }
                ].map(f => (
                  <button
                    key={f.id}
                    onClick={() => setSelectedFont(f.id)}
                    className={`p-2.5 rounded-xl border text-xs text-center transition-all ${
                      selectedFont === f.id
                        ? 'border-[var(--node-accent)] bg-[#22261C] text-[var(--node-accent)] font-bold'
                        : 'border-[#2E3A24] bg-[#141C10] text-[#787D6B] hover:border-[#364528]'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              <div className="h-28 rounded-2xl bg-[#FAF6ED] p-4 flex flex-col items-center justify-center shadow-inner border border-[#2E3A24]">
                <span className="font-serif italic text-2xl text-slate-900 tracking-wider">
                  {typedName.trim() || 'Tu Firma'}
                </span>
                {typedTitle.trim() && (
                  <span className="text-[11px] font-sans text-slate-500 uppercase tracking-widest mt-1">
                    {typedTitle.trim()}
                  </span>
                )}
              </div>

              <div className="flex items-center justify-between pt-2">
                <label className="flex items-center gap-2 text-xs font-mono text-[#D6CEBE] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={saveToVault}
                    onChange={(e) => setSaveToVault(e.target.checked)}
                    className="rounded accent-[var(--node-accent)] w-4 h-4"
                  />
                  <span>Guardar en mi librería permanente</span>
                </label>

                <button
                  onClick={handleApplyTyped}
                  disabled={!typedName.trim()}
                  className="px-6 py-2.5 rounded-xl bg-[var(--node-accent)] text-[var(--node-accent-contrast)] font-bold text-xs shadow-md hover:opacity-90 active:scale-95 transition-all disabled:opacity-40"
                >
                  Estampar y Guardar
                </button>
              </div>
            </div>
          )}

          {/* TAB 4: UPLOAD */}
          {activeTab === 'upload' && (
            <div className="space-y-4 text-center">
              <label className="p-8 rounded-2xl bg-[#141C10] border-2 border-dashed border-[#2E3A24] hover:border-[var(--node-accent)] flex flex-col items-center justify-center cursor-pointer transition-all">
                <Upload className="w-8 h-8 text-[var(--node-accent)] mb-2" />
                <span className="text-xs font-bold text-[#FAF6ED] font-mono">Selecciona una imagen de tu firma (PNG/JPG)</span>
                <span className="text-[10px] text-[#787D6B] mt-1">El fondo blanco se limpiará automáticamente</span>
                <input type="file" accept="image/png,image/jpeg" onChange={handleImageUpload} className="hidden" />
              </label>

              {uploadedImage && (
                <div className="p-3 bg-white rounded-2xl inline-block shadow-inner border border-slate-300">
                  <img src={uploadedImage} alt="Firma Subida" className="h-20 object-contain" />
                </div>
              )}

              {uploadedImage && (
                <div className="flex items-center justify-between pt-2">
                  <input
                    type="text"
                    placeholder="Nombre (ej. Firma Escaneada)"
                    value={signatureName}
                    onChange={(e) => setSignatureName(e.target.value)}
                    className="px-3 py-2 rounded-xl bg-[#141C10] border border-[#2E3A24] text-xs text-[#FAF6ED] font-mono focus:outline-none focus:border-[var(--node-accent)]"
                  />

                  <button
                    onClick={handleApplyUploaded}
                    className="px-6 py-2.5 rounded-xl bg-[var(--node-accent)] text-[var(--node-accent-contrast)] font-bold text-xs shadow-md hover:opacity-90 active:scale-95 transition-all"
                  >
                    Estampar y Guardar
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
