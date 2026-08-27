import React, { useState, useEffect, useRef, useMemo } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import { PDFDocument, rgb, degrees, StandardFonts } from 'pdf-lib';
import { 
  ZoomIn, ZoomOut, RotateCw, Download, Save, PenTool, Type, 
  CheckSquare, Calendar, ChevronLeft, ChevronRight, Layers, 
  FileText, Check, AlertCircle, RefreshCw, X, Shield, Search,
  Maximize, Minimize, Eye, Edit3, Sliders, CheckCircle2, ChevronDown,
  History, Trash2, Palette, Sparkles, Move, Plus, Minus, Bookmark,
  Binary
} from 'lucide-react';
import PdfSignatureModal, { getSavedSignatures } from './PdfSignatureModal';

// Setup offline PDF.js worker
import pdfjsWorker from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
pdfjsLib.GlobalWorkerOptions.workerSrc = pdfjsWorker;

const DRAFT_PREFIX = 'toxicus_pdf_draft_';

export function formatFormFieldLabel(field, index) {
  if (field.altTitle && field.altTitle.trim() && !field.altTitle.toLowerCase().includes('undefined')) {
    return field.altTitle.trim();
  }

  let raw = field.name || '';
  raw = raw.replace(/topmostSubform\[\d+\]\./gi, '');
  raw = raw.replace(/form\d*\[\d+\]\./gi, '');
  raw = raw.replace(/Page\d+\[\d+\]\./gi, '');
  raw = raw.replace(/TextField\d*\[\d+\]/gi, '');
  raw = raw.replace(/#\w+/g, '');
  raw = raw.replace(/\[\d+\]/g, '');
  raw = raw.replace(/undefined(_\d+)?/gi, '');
  raw = raw.trim();

  if (!raw || raw === '' || raw.toLowerCase() === 'undefined' || /^_\d+$/.test(raw)) {
    return `Casilla ${index + 1} (Pág. ${field.pageNum || 1})`;
  }

  return raw
    .replace(/_/g, ' ')
    .replace(/([A-Z])/g, ' $1')
    .replace(/\s+/g, ' ')
    .trim();
}

export function sanitizeTextValue(val, isCheckbox = false) {
  if (isCheckbox) return val;
  if (!val && val !== 0) return '';
  const s = String(val).trim();
  if (s === 'false' || s === 'true' || s === 'Off' || s === '/Off' || s === 'undefined' || s === 'fals' || s === 'fa' || s === 'tr') {
    return '';
  }
  return String(val);
}

export default function PdfViewerEditor({ 
  pdfSource = null, 
  fileName = 'documento.pdf',
  filePath = null, 
  onReloadFile,
  onNotification,
  isFocusMode = false
}) {
  const [pdfDocProxy, setPdfDocProxy] = useState(null);
  const [pdfBytes, setPdfBytes] = useState(null);
  const [numPages, setNumPages] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [scale, setScale] = useState(1.15);
  const [rotation, setRotation] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  // Annotations overlay per page
  const [pageAnnotations, setPageAnnotations] = useState({});
  const [selectedAnnotationId, setSelectedAnnotationId] = useState(null);
  const [activeTool, setActiveTool] = useState('select');
  const [isSignatureModalOpen, setIsSignatureModalOpen] = useState(false);

  // Signature Library Dropdown state
  const [savedSignatures, setSavedSignatures] = useState([]);
  const [isSigDropdownOpen, setIsSigDropdownOpen] = useState(false);

  // AcroForms Interactive fields extracted natively via PDF-Lib
  const [formFields, setFormFields] = useState([]);
  const [formValues, setFormValues] = useState({});
  const [fieldTypesOverride, setFieldTypesOverride] = useState({});
  const [isFormDrawerOpen, setIsFormDrawerOpen] = useState(true);
  const [formSearchQuery, setFormSearchQuery] = useState('');
  const [focusedFieldKey, setFocusedFieldKey] = useState(null);

  // Global typography styles for text fields on the PDF
  const [fontStyles, setFontStyles] = useState({
    fontSize: 10,
    fontFamily: 'sans-serif',
    fontWeight: 'bold',
    fontColor: '#0f172a'
  });
  const [showStyleSettings, setShowStyleSettings] = useState(false);

  // Draft Restore Modal State
  const [draftPrompt, setDraftPrompt] = useState(null);

  // Widgets positioned on each page
  const [pageWidgets, setPageWidgets] = useState({});

  // Viewport thumbnails
  const [thumbnails, setThumbnails] = useState([]);
  const [showThumbnails, setShowThumbnails] = useState(false);

  const containerRef = useRef(null);
  const canvasRef = useRef(null);
  const overlayRef = useRef(null);
  const renderTaskRef = useRef(null);
  const sigDropdownRef = useRef(null);

  const draftKey = `${DRAFT_PREFIX}${fileName.replace(/[^a-zA-Z0-9_-]/g, '_')}`;

  const refreshSavedSignatures = () => {
    const list = getSavedSignatures();
    setSavedSignatures(list);
  };

  useEffect(() => {
    refreshSavedSignatures();
  }, []);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (sigDropdownRef.current && !sigDropdownRef.current.contains(e.target)) {
        setIsSigDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // 1. Native PDF-Lib Form Extraction & PDF.js Rendering Engine
  useEffect(() => {
    let isCancelled = false;

    const loadPdfData = async () => {
      setIsLoading(true);
      try {
        let buffer = null;

        if (pdfSource instanceof ArrayBuffer || pdfSource instanceof Uint8Array) {
          buffer = pdfSource;
        } else if (filePath) {
          const res = await fetch(`/api/pdf/stream?path=${encodeURIComponent(filePath)}`);
          if (!res.ok) throw new Error('Error al descargar archivo PDF desde el servidor');
          buffer = await res.arrayBuffer();
        } else {
          const blankPdf = await PDFDocument.create();
          blankPdf.addPage([595.28, 841.89]);
          buffer = await blankPdf.save();
        }

        if (isCancelled) return;
        setPdfBytes(buffer);

        const pdfDoc = await PDFDocument.load(buffer, { ignoreEncryption: true });
        const form = pdfDoc.getForm();
        const fields = form.getFields();
        const pages = pdfDoc.getPages();

        const detectedFields = [];
        const initialValues = {};
        const widgetsByPage = {};

        for (let pNum = 1; pNum <= pages.length; pNum++) {
          widgetsByPage[pNum] = [];
        }

        fields.forEach((field, fIdx) => {
          const name = field.getName();
          const typeName = field.constructor.name || '';

          let widgets = [];
          try {
            widgets = field.acroField.getWidgets();
          } catch (e) {}

          let isSquareBox = false;
          let isDigitBox = false;

          if (widgets.length > 0) {
            try {
              const r = widgets[0].getRectangle();
              if (r.width <= 28 && r.height <= 28 && Math.abs(r.width - r.height) <= 12) {
                isSquareBox = true;
              }
              if (r.width <= 22 && r.height <= 26) {
                isDigitBox = true;
              }
            } catch (e) {}
          }

          let fieldType = 'TextField';
          // Strictly identify native CheckBoxes vs Text Digit inputs
          if (typeName.includes('CheckBox')) {
            fieldType = 'CheckBox';
          } else if (typeName.includes('Radio')) {
            fieldType = 'RadioButton';
          } else if (typeName.includes('Dropdown') || typeName.includes('Option')) {
            fieldType = 'Choice';
          } else if (/fecha|date/i.test(name)) {
            fieldType = 'Date';
          } else if (typeName.includes('Text')) {
            fieldType = isDigitBox ? 'Digit' : 'TextField';
          } else if (isSquareBox) {
            if (widgets.length > 1) {
              fieldType = 'MultiChoice';
            } else {
              fieldType = 'CheckBox';
            }
          }

          let options = [];
          try {
            if (typeof field.getOptions === 'function') {
              options = field.getOptions().map(opt => ({ displayValue: String(opt), exportValue: String(opt) }));
            }
          } catch (e) {}

          if (fieldType === 'MultiChoice' && options.length === 0) {
            options = widgets.map((_, wIdx) => ({ displayValue: `Opción ${wIdx + 1}`, exportValue: String(wIdx + 1) }));
          }

          let curVal = '';
          try {
            if (fieldType === 'CheckBox') {
              if (typeof field.isChecked === 'function') {
                curVal = field.isChecked() ? 'true' : 'false';
              } else {
                const textVal = (field.getText ? field.getText() : '') || '';
                curVal = /^(1|x|true|s|si|yes)$/i.test(textVal.trim()) ? 'true' : 'false';
              }
            } else if (fieldType === 'Choice') {
              const selected = field.getSelected ? field.getSelected() : [];
              curVal = selected.length > 0 ? selected[0] : '';
            } else if (fieldType === 'MultiChoice') {
              curVal = field.getText ? (field.getText() || '') : '';
            } else {
              // TextField / Digit / Date: Clean any "false" / "Off" / "undefined"
              const raw = field.getText ? (field.getText() || '') : '';
              curVal = sanitizeTextValue(raw, false);
            }
          } catch (e) {}

          let targetPageNum = 1;

          widgets.forEach((widget, wIdx) => {
            try {
              const rect = widget.getRectangle();
              const pRef = widget.P();
              let pIdx = 0;
              if (pRef) {
                const found = pages.findIndex(p => p.ref === pRef);
                if (found !== -1) pIdx = found;
              }
              targetPageNum = pIdx + 1;

              const page = pages[pIdx] || pages[0];
              const { width: pWidth, height: pHeight } = page.getSize();

              const leftPercent = (rect.x / pWidth) * 100;
              const topPercent = ((pHeight - rect.y - rect.height) / pHeight) * 100;
              const widthPercent = (rect.width / pWidth) * 100;
              const heightPercent = (rect.height / pHeight) * 100;

              if (rect.width > 2 && rect.height > 2 && leftPercent >= 0 && topPercent >= 0) {
                if (!widgetsByPage[targetPageNum]) widgetsByPage[targetPageNum] = [];
                widgetsByPage[targetPageNum].push({
                  id: `${name}_w${wIdx}`,
                  fieldName: name,
                  optionIndex: wIdx + 1,
                  type: fieldType,
                  options,
                  pageNum: targetPageNum,
                  leftPercent,
                  topPercent,
                  widthPercent,
                  heightPercent,
                  rect
                });
              }
            } catch (wErr) {}
          });

          detectedFields.push({
            name,
            type: fieldType,
            options,
            widgetCount: widgets.length,
            pageNum: targetPageNum,
            id: `${name}_${fIdx}`
          });
          initialValues[name] = curVal;
        });

        // Check for saved draft in localStorage
        try {
          const savedRaw = localStorage.getItem(draftKey);
          if (savedRaw) {
            const parsed = JSON.parse(savedRaw);
            if (parsed && (Object.keys(parsed.formValues || {}).length > 0 || (parsed.annotations && Object.keys(parsed.annotations).length > 0))) {
              const cleanedDraftValues = {};
              for (const [k, v] of Object.entries(parsed.formValues || {})) {
                const isChk = detectedFields.find(f => f.name === k)?.type === 'CheckBox';
                cleanedDraftValues[k] = sanitizeTextValue(v, isChk);
              }

              setDraftPrompt({
                draftData: { ...parsed, formValues: cleanedDraftValues },
                draftKey,
                dateStr: parsed.savedAt ? new Date(parsed.savedAt).toLocaleString('es-ES') : 'Sesión previa'
              });
            }
          }
        } catch (e) {}

        const loadingTask = pdfjsLib.getDocument({ data: buffer.slice(0) });
        const doc = await loadingTask.promise;

        if (isCancelled) return;

        setPdfDocProxy(doc);
        setNumPages(doc.numPages);
        setCurrentPage(1);

        setFormFields(detectedFields);
        setFormValues(initialValues);
        setPageWidgets(widgetsByPage);

        if (detectedFields.length > 0) {
          setIsFormDrawerOpen(true);
        }

        renderThumbnails(doc);

      } catch (err) {
        console.error('Error cargando PDF:', err);
        if (onNotification) onNotification(`Error al cargar PDF: ${err.message}`, 'error');
      } finally {
        if (!isCancelled) setIsLoading(false);
      }
    };

    loadPdfData();

    return () => {
      isCancelled = true;
    };
  }, [pdfSource, filePath]);

  // Auto-Save Draft
  useEffect(() => {
    if (!fileName || isLoading) return;
    const hasValues = Object.values(formValues).some(v => v !== '' && v !== 'false' && v !== false);
    const hasAnnotations = Object.keys(pageAnnotations).some(k => pageAnnotations[k]?.length > 0);

    if (hasValues || hasAnnotations) {
      try {
        const payload = {
          fileName,
          formValues,
          fieldTypesOverride,
          fontStyles,
          annotations: pageAnnotations,
          savedAt: Date.now()
        };
        localStorage.setItem(draftKey, JSON.stringify(payload));
      } catch (e) {}
    }
  }, [formValues, fieldTypesOverride, fontStyles, pageAnnotations, fileName, isLoading]);

  const handleRestoreDraft = () => {
    if (!draftPrompt?.draftData) return;
    const { formValues: dValues, fieldTypesOverride: dTypes, fontStyles: dFonts, annotations: dAnno } = draftPrompt.draftData;
    if (dValues) setFormValues(prev => ({ ...prev, ...dValues }));
    if (dTypes) setFieldTypesOverride(dTypes);
    if (dFonts) setFontStyles(dFonts);
    if (dAnno) setPageAnnotations(dAnno);
    setDraftPrompt(null);
    if (onNotification) onNotification('¡Borrador previo restaurado con éxito!', 'success');
  };

  const handleDiscardDraft = () => {
    if (draftPrompt?.draftKey) {
      localStorage.removeItem(draftPrompt.draftKey);
    }
    setDraftPrompt(null);
    if (onNotification) onNotification('Iniciando edición limpia desde cero.', 'info');
  };

  const renderThumbnails = async (doc) => {
    const thumbs = [];
    for (let i = 1; i <= Math.min(doc.numPages, 10); i++) {
      try {
        const page = await doc.getPage(i);
        const viewport = page.getViewport({ scale: 0.18 });
        const canvas = document.createElement('canvas');
        canvas.width = viewport.width;
        canvas.height = viewport.height;
        const ctx = canvas.getContext('2d');
        await page.render({ canvasContext: ctx, viewport }).promise;
        thumbs.push({ pageNum: i, dataUrl: canvas.toDataURL() });
      } catch (e) {}
    }
    setThumbnails(thumbs);
  };

  useEffect(() => {
    if (!pdfDocProxy || !canvasRef.current) return;

    let isCancelled = false;

    const renderPage = async () => {
      try {
        if (renderTaskRef.current) {
          renderTaskRef.current.cancel();
        }

        const page = await pdfDocProxy.getPage(currentPage);
        if (isCancelled) return;

        const viewport = page.getViewport({ scale, rotation });
        const canvas = canvasRef.current;
        const ctx = canvas.getContext('2d');

        const dpr = window.devicePixelRatio || 1;
        canvas.width = viewport.width * dpr;
        canvas.height = viewport.height * dpr;
        canvas.style.width = `${viewport.width}px`;
        canvas.style.height = `${viewport.height}px`;

        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

        const renderContext = {
          canvasContext: ctx,
          viewport: viewport
        };

        const renderTask = page.render(renderContext);
        renderTaskRef.current = renderTask;
        await renderTask.promise;
      } catch (err) {
        if (err.name !== 'RenderingCancelledException') {
          console.error('Error renderizando página PDF:', err);
        }
      }
    };

    renderPage();

    return () => {
      isCancelled = true;
    };
  }, [pdfDocProxy, currentPage, scale, rotation]);

  const handleFitToWidth = () => {
    if (!containerRef.current) return;
    const containerW = containerRef.current.clientWidth - 80;
    if (containerW > 300) {
      const newScale = Math.min(Math.max(containerW / 595, 0.5), 2.5);
      setScale(parseFloat(newScale.toFixed(2)));
    }
  };

  const handleOverlayClick = (e) => {
    if (activeTool === 'select') {
      setSelectedAnnotationId(null);
      return;
    }

    const rect = overlayRef.current.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;

    if (activeTool === 'text') {
      const text = prompt('Escribe el texto a insertar:', 'Nota');
      if (text) {
        addAnnotation({
          type: 'text',
          text,
          x,
          y,
          fontSize: fontStyles.fontSize || 12,
          color: fontStyles.fontColor || '#0f172a'
        });
      }
      setActiveTool('select');
    } else if (activeTool === 'check') {
      addAnnotation({
        type: 'check',
        x,
        y,
        size: 20,
        color: '#059669'
      });
      setActiveTool('select');
    }
  };

  const addAnnotation = (item) => {
    const id = `anno_${Date.now()}_${Math.random()}`;
    const newItem = { id, pageNum: currentPage, ...item };
    setPageAnnotations(prev => ({
      ...prev,
      [currentPage]: [...(prev[currentPage] || []), newItem]
    }));
    setSelectedAnnotationId(id);
  };

  const handleApplySignatureFromModal = (sigDataUrl) => {
    addAnnotation({
      type: 'signature',
      dataUrl: sigDataUrl,
      x: 35,
      y: 45,
      widthPercent: 24,
      heightPercent: 10
    });
    setActiveTool('select');
    refreshSavedSignatures();
    if (onNotification) onNotification('Firma colocada en el documento.', 'success');
  };

  const deleteAnnotation = (id) => {
    setPageAnnotations(prev => ({
      ...prev,
      [currentPage]: (prev[currentPage] || []).filter(a => a.id !== id)
    }));
    if (selectedAnnotationId === id) setSelectedAnnotationId(null);
  };

  // Drag & Drop Mouse Interaction Engine
  const handleAnnotationMouseDown = (e, anno) => {
    e.stopPropagation();
    setSelectedAnnotationId(anno.id);

    if (!overlayRef.current) return;
    const overlayRect = overlayRef.current.getBoundingClientRect();
    const startMouseX = e.clientX;
    const startMouseY = e.clientY;
    const startAnnoX = anno.x;
    const startAnnoY = anno.y;

    const handleMouseMove = (moveEvent) => {
      const dxPercent = ((moveEvent.clientX - startMouseX) / overlayRect.width) * 100;
      const dyPercent = ((moveEvent.clientY - startMouseY) / overlayRect.height) * 100;

      const newX = Math.max(2, Math.min(98, startAnnoX + dxPercent));
      const newY = Math.max(2, Math.min(98, startAnnoY + dyPercent));

      setPageAnnotations(prev => ({
        ...prev,
        [currentPage]: (prev[currentPage] || []).map(a => 
          a.id === anno.id ? { ...a, x: newX, y: newY } : a
        )
      }));
    };

    const handleMouseUp = () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
  };

  // Corner Resize Mouse Interaction Engine
  const handleCornerResizeMouseDown = (e, anno, corner) => {
    e.stopPropagation();
    if (!overlayRef.current) return;
    const overlayRect = overlayRef.current.getBoundingClientRect();
    const startMouseX = e.clientX;
    const startWidthPercent = anno.widthPercent || 24;
    const startHeightPercent = anno.heightPercent || 10;
    const aspectRatio = startHeightPercent / startWidthPercent;

    const handleMouseMove = (moveEvent) => {
      const dxPercent = ((moveEvent.clientX - startMouseX) / overlayRect.width) * 100;
      const multiplier = corner.includes('e') ? 1 : -1;
      const newWidth = Math.max(6, Math.min(75, startWidthPercent + (dxPercent * multiplier)));
      const newHeight = newWidth * aspectRatio;

      setPageAnnotations(prev => ({
        ...prev,
        [currentPage]: (prev[currentPage] || []).map(a => 
          a.id === anno.id ? { ...a, widthPercent: newWidth, heightPercent: newHeight } : a
        )
      }));
    };

    const handleMouseUp = () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
  };

  const handleQuickScale = (anno, factor) => {
    const curW = anno.widthPercent || 24;
    const curH = anno.heightPercent || 10;
    const newW = Math.max(6, Math.min(80, curW * factor));
    const newH = (newW / curW) * curH;

    setPageAnnotations(prev => ({
      ...prev,
      [currentPage]: (prev[currentPage] || []).map(a => 
        a.id === anno.id ? { ...a, widthPercent: newW, heightPercent: newH } : a
      )
    }));
  };

  const currentAnnotations = pageAnnotations[currentPage] || [];
  const currentWidgets = pageWidgets[currentPage] || [];

  // Sorted Widgets in Visual Reading Order
  const sortedWidgets = useMemo(() => {
    return [...currentWidgets].sort((a, b) => {
      if (Math.abs(a.topPercent - b.topPercent) > 1.2) {
        return a.topPercent - b.topPercent;
      }
      return a.leftPercent - b.leftPercent;
    });
  }, [currentWidgets]);

  // AUTO-TAB (1-Digit Auto Advance & Backspace Navigation)
  const handleDigitChange = (e, widget) => {
    const rawVal = e.target.value;
    const lastChar = rawVal.slice(-1);
    const clean = sanitizeTextValue(lastChar, false);
    setFormValues(prev => ({ ...prev, [widget.fieldName]: clean }));

    if (clean) {
      const idx = sortedWidgets.findIndex(w => w.id === widget.id);
      if (idx !== -1 && idx + 1 < sortedWidgets.length) {
        const nextW = sortedWidgets[idx + 1];
        const nextEl = document.getElementById(`field_input_${nextW.id}`);
        if (nextEl) {
          nextEl.focus();
          setFocusedFieldKey(nextW.fieldName);
        }
      }
    }
  };

  const handleDigitKeyDown = (e, widget) => {
    if (e.key === 'Backspace') {
      const curVal = sanitizeTextValue(formValues[widget.fieldName] || '', false);
      if (!curVal) {
        const idx = sortedWidgets.findIndex(w => w.id === widget.id);
        if (idx > 0) {
          const prevW = sortedWidgets[idx - 1];
          const prevEl = document.getElementById(`field_input_${prevW.id}`);
          if (prevEl) {
            prevEl.focus();
            setFocusedFieldKey(prevW.fieldName);
          }
        }
      }
    } else if (e.key === 'ArrowRight') {
      const idx = sortedWidgets.findIndex(w => w.id === widget.id);
      if (idx !== -1 && idx + 1 < sortedWidgets.length) {
        const nextW = sortedWidgets[idx + 1];
        document.getElementById(`field_input_${nextW.id}`)?.focus();
        setFocusedFieldKey(nextW.fieldName);
      }
    } else if (e.key === 'ArrowLeft') {
      const idx = sortedWidgets.findIndex(w => w.id === widget.id);
      if (idx > 0) {
        const prevW = sortedWidgets[idx - 1];
        document.getElementById(`field_input_${prevW.id}`)?.focus();
        setFocusedFieldKey(prevW.fieldName);
      }
    }
  };

  // AUTO-SPLIT ON PASTE
  const handlePasteAutoSplit = (e, widget) => {
    const clipboardText = e.clipboardData?.getData('text') || '';
    const cleanText = clipboardText.trim().replace(/[\s\-_]/g, '');

    if (cleanText.length > 1) {
      const startIdx = sortedWidgets.findIndex(w => w.id === widget.id);
      if (startIdx !== -1) {
        e.preventDefault();
        const newValues = {};
        for (let i = 0; i < cleanText.length; i++) {
          const targetW = sortedWidgets[startIdx + i];
          if (!targetW) break;
          newValues[targetW.fieldName] = cleanText[i];
        }
        setFormValues(prev => ({ ...prev, ...newValues }));

        const lastFilledIdx = Math.min(startIdx + cleanText.length - 1, sortedWidgets.length - 1);
        const lastEl = document.getElementById(`field_input_${sortedWidgets[lastFilledIdx].id}`);
        if (lastEl) {
          lastEl.focus();
          setFocusedFieldKey(sortedWidgets[lastFilledIdx].fieldName);
        }

        if (onNotification) {
          onNotification(`¡Dígitos repartidos en ${Math.min(cleanText.length, sortedWidgets.length - startIdx)} casillas!`, 'success');
        }
      }
    }
  };

  // --- POST-FLATTEN TOPMOST LAYER STAMPING ENGINE ---
  const handleCompileAndSavePdf = async (downloadOnly = false, flatten = false) => {
    if (!pdfBytes) return;
    setIsSaving(true);
    try {
      const pdfDoc = await PDFDocument.load(pdfBytes, { ignoreEncryption: true });
      const form = pdfDoc.getForm();

      // 1. Set interactive AcroForm properties
      for (const [key, val] of Object.entries(formValues)) {
        try {
          const field = form.getField(key);
          const type = field.constructor.name;
          if (type.includes('Text')) {
            field.setText(sanitizeTextValue(val, false));
          } else if (type.includes('CheckBox')) {
            if (val === 'true' || val === true) field.check();
            else field.uncheck();
          } else if (type.includes('Dropdown') || type.includes('Option')) {
            if (val) field.select(String(val));
          }
        } catch (e) {}
      }

      // 2. If flattening requested, flatten AcroForm structure FIRST
      if (flatten) {
        try {
          form.flatten();
        } catch (e) {}
      }

      // 3. PHYSICAL TOPMOST LAYER STAMPING (Drawn ON TOP of all flattened page layers)
      const embeddedFont = await pdfDoc.embedFont(
        fontStyles.fontFamily === 'serif' ? StandardFonts.TimesRomanBold :
        fontStyles.fontFamily === 'monospace' ? StandardFonts.CourierBold : StandardFonts.HelveticaBold
      );

      const hexToRgb = (hex) => {
        let c = (hex || '#0f172a').replace('#', '');
        if (c.length === 3) c = c.split('').map(x => x + x).join('');
        const num = parseInt(c, 16);
        return rgb(((num >> 16) & 255) / 255, ((num >> 8) & 255) / 255, (num & 255) / 255);
      };
      const inkRgb = hexToRgb(fontStyles.fontColor);
      const checkGreen = rgb(0.02, 0.58, 0.41);

      // High-precision vector checkmark
      const drawVectorCheck = (page, cx, cy, size, color) => {
        const s = Math.max(8, size);
        page.drawLine({
          start: { x: cx, y: cy + s * 0.45 },
          end: { x: cx + s * 0.35, y: cy + s * 0.05 },
          thickness: 2.4,
          color: color
        });
        page.drawLine({
          start: { x: cx + s * 0.35, y: cy + s * 0.05 },
          end: { x: cx + s * 0.95, y: cy + s * 0.85 },
          thickness: 2.4,
          color: color
        });
      };

      const totalPages = pdfDoc.getPageCount();

      for (let pNum = 1; pNum <= totalPages; pNum++) {
        const page = pdfDoc.getPage(pNum - 1);
        const { width, height } = page.getSize();
        const widgets = pageWidgets[pNum] || [];

        // Stamp each widget physically on the page top layer
        for (const w of widgets) {
          const effectiveType = fieldTypesOverride[w.fieldName] || w.type;
          const isCheckbox = effectiveType === 'CheckBox';
          const isMultiChoice = effectiveType === 'MultiChoice';
          const isDigit = effectiveType === 'Digit';
          const rawVal = formValues[w.fieldName];

          const boxW = (w.widthPercent / 100) * width;
          const boxH = (w.heightPercent / 100) * height;

          if (isCheckbox) {
            // ONLY check if boolean true or string 'true'
            const isChecked = (rawVal === 'true' || rawVal === true);
            if (isChecked) {
              const chkSize = Math.max(8, Math.min(14, Math.min(boxW, boxH) * 0.85));
              const chkX = (w.leftPercent / 100) * width + Math.max(0.5, (boxW - chkSize) / 2);
              const chkY = height - ((w.topPercent / 100) * height) - boxH + Math.max(0.5, (boxH - chkSize) / 2);

              drawVectorCheck(page, chkX, chkY, chkSize, checkGreen);
            }
          } else if (isMultiChoice) {
            if (String(rawVal) === String(w.optionIndex)) {
              const chkSize = Math.max(8, Math.min(14, Math.min(boxW, boxH) * 0.85));
              const chkX = (w.leftPercent / 100) * width + Math.max(0.5, (boxW - chkSize) / 2);
              const chkY = height - ((w.topPercent / 100) * height) - boxH + Math.max(0.5, (boxH - chkSize) / 2);

              drawVectorCheck(page, chkX, chkY, chkSize, checkGreen);
            }
          } else {
            // Digit, TextField, Date, Choice, Radio: ALWAYS stamp as text/number!
            const cleanVal = sanitizeTextValue(rawVal, false);
            if (cleanVal !== undefined && cleanVal !== '') {
              const textStr = String(cleanVal);
              const isSingleChar = isDigit || (boxW < 24 && textStr.length === 1);
              const fontSize = Math.max(7, Math.min(fontStyles.fontSize || 10, boxH * 0.75));
              
              const txtX = isSingleChar 
                ? (w.leftPercent / 100) * width + Math.max(1, (boxW - fontSize * 0.6) / 2)
                : (w.leftPercent / 100) * width + 2;

              const txtY = height - ((w.topPercent / 100) * height) - ((boxH + fontSize * 0.75) / 2);

              try {
                page.drawText(textStr, {
                  x: txtX,
                  y: txtY,
                  size: fontSize,
                  font: embeddedFont,
                  color: inkRgb
                });
              } catch (drawErr) {
                const sanitized = textStr.replace(/[^\x00-\x7F\xA0-\xFF]/g, '');
                page.drawText(sanitized, {
                  x: txtX,
                  y: txtY,
                  size: fontSize,
                  font: embeddedFont,
                  color: inkRgb
                });
              }
            }
          }
        }

        // Top Layer Stamping of Signatures & Free Annotations
        const items = pageAnnotations[pNum] || [];
        for (const item of items) {
          if (item.type === 'signature' && item.dataUrl) {
            const base64Data = item.dataUrl.split(',')[1];
            const imageBytes = Uint8Array.from(atob(base64Data), c => c.charCodeAt(0));
            const embeddedImg = item.dataUrl.includes('image/png')
              ? await pdfDoc.embedPng(imageBytes)
              : await pdfDoc.embedJpg(imageBytes);

            const sigW = ((item.widthPercent || 24) / 100) * width;
            const sigH = ((item.heightPercent || 10) / 100) * height;
            const sigX = ((item.x - (item.widthPercent || 24) / 2) / 100) * width;
            const sigY = height - (((item.y + (item.heightPercent || 10) / 2)) / 100 * height);

            page.drawImage(embeddedImg, {
              x: Math.max(0, sigX),
              y: Math.max(0, sigY),
              width: sigW,
              height: sigH
            });
          } else if (item.type === 'text') {
            const txtX = (item.x / 100) * width;
            const txtY = height - ((item.y / 100) * height) - 12;

            try {
              page.drawText(item.text, {
                x: txtX,
                y: txtY,
                size: item.fontSize || 11,
                font: embeddedFont,
                color: inkRgb
              });
            } catch (tErr) {
              const sanitized = String(item.text).replace(/[^\x00-\x7F\xA0-\xFF]/g, '');
              page.drawText(sanitized, {
                x: txtX,
                y: txtY,
                size: item.fontSize || 11,
                font: embeddedFont,
                color: inkRgb
              });
            }
          } else if (item.type === 'check') {
            const chkX = (item.x / 100) * width;
            const chkY = height - ((item.y / 100) * height) - 12;
            drawVectorCheck(page, chkX, chkY, 14, checkGreen);
          }
        }
      }

      const modifiedPdfBytes = await pdfDoc.save();

      if (downloadOnly) {
        const blob = new Blob([modifiedPdfBytes], { type: 'application/pdf' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `Completado_${fileName}`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        if (onNotification) onNotification('¡Documento PDF exportado con todos los campos, checks y firmas!', 'success');
      } else if (filePath) {
        const base64Content = btoa(
          new Uint8Array(modifiedPdfBytes).reduce((data, byte) => data + String.fromCharCode(byte), '')
        );

        const res = await fetch('/api/pdf/save', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            filePath,
            pdfBase64: base64Content,
            reason: 'Formulario Completado y Firmado en Toxicus PDF Studio'
          })
        });

        const data = await res.json();
        if (res.ok) {
          if (onNotification) onNotification(`¡Guardado en disco con todos los campos y checks! (${data.historyEntry?.operation})`, 'success');
          if (onReloadFile) onReloadFile();
        } else {
          throw new Error(data.error || 'Error al guardar en el servidor');
        }
      } else {
        const blob = new Blob([modifiedPdfBytes], { type: 'application/pdf' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = fileName;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
      }
    } catch (err) {
      console.error('Error guardando PDF:', err);
      if (onNotification) onNotification(`Error al guardar: ${err.message}`, 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const filteredFormFields = useMemo(() => {
    if (!formSearchQuery.trim()) return formFields;
    const q = formSearchQuery.toLowerCase();
    return formFields.filter((f, idx) => {
      const label = formatFormFieldLabel(f, idx).toLowerCase();
      const name = (f.name || '').toLowerCase();
      return label.includes(q) || name.includes(q);
    });
  }, [formFields, formSearchQuery]);

  return (
    <div className="space-y-2 flex flex-col h-full overflow-hidden relative">
      {/* Draft Session Restoration Modal */}
      {draftPrompt && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="bg-[#181B14] max-w-md w-full p-6 rounded-3xl border-2 border-[var(--node-accent)] shadow-2xl space-y-4">
            <div className="flex items-center gap-3">
              <div className="p-3 rounded-2xl bg-[#2E3A14] text-[var(--node-accent)] border border-[#7FA028]">
                <History className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-[#FAF6ED] font-display uppercase tracking-wider">
                  Borrador Previo Encontrado
                </h3>
                <p className="text-xs text-[#787D6B]">Guardado: {draftPrompt.dateStr}</p>
              </div>
            </div>

            <p className="text-xs text-[#D6CEBE] leading-relaxed bg-[#141C10] p-3.5 rounded-2xl border border-[#2E3A24]">
              Hemos detectado cambios y firmas guardados anteriormente para este archivo (<strong className="text-[#FAF6ED]">{fileName}</strong>). ¿Deseas restaurar tu progreso o abrir una versión limpia desde cero?
            </p>

            <div className="flex gap-3 pt-2">
              <button
                onClick={handleDiscardDraft}
                className="flex-1 py-2.5 rounded-xl bg-[#22261C] border border-[#2E3326] text-[#787D6B] hover:text-rose-400 hover:border-rose-500 font-bold text-xs transition-all"
              >
                Abrir Versión Limpia
              </button>
              <button
                onClick={handleRestoreDraft}
                className="flex-1 py-2.5 rounded-xl bg-[var(--node-accent)] text-[var(--node-accent-contrast)] font-bold text-xs shadow-lg hover:opacity-90 active:scale-95 transition-all flex items-center justify-center gap-1.5"
              >
                <Check className="w-4 h-4" />
                <span>Restaurar Borrador</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Top Fixed Studio Toolbar */}
      <div className="bg-[#181B14] px-4 py-2 rounded-2xl border border-[#2E3326] flex flex-wrap items-center justify-between gap-3 shadow-md shrink-0">
        {/* Left: Navigation & Page Thumbnails */}
        <div className="flex items-center gap-2">
          {thumbnails.length > 1 && (
            <button
              onClick={() => setShowThumbnails(!showThumbnails)}
              className={`p-1.5 rounded-xl border text-xs font-mono flex items-center gap-1 transition-colors ${
                showThumbnails 
                  ? 'bg-[var(--node-accent)] text-[var(--node-accent-contrast)] border-[var(--node-accent)] font-bold' 
                  : 'bg-[#141C10] border-[#2E3A24] text-[#787D6B] hover:text-[#FAF6ED]'
              }`}
              title="Mostrar / Ocultar miniaturas"
            >
              <Layers className="w-3.5 h-3.5" />
            </button>
          )}

          <div className="flex items-center bg-[#141C10] rounded-xl p-0.5 border border-[#2E3A24]">
            <button
              onClick={() => setCurrentPage(p => Math.max(p - 1, 1))}
              disabled={currentPage <= 1}
              className="p-1 rounded-lg text-[#787D6B] hover:text-[#FAF6ED] disabled:opacity-30 transition-colors"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <span className="px-2 text-xs font-mono font-bold text-[#FAF6ED]">
              {currentPage} / {numPages || 1}
            </span>
            <button
              onClick={() => setCurrentPage(p => Math.min(p + 1, numPages))}
              disabled={currentPage >= numPages}
              className="p-1 rounded-lg text-[#787D6B] hover:text-[#FAF6ED] disabled:opacity-30 transition-colors"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <button
            onClick={() => setRotation(r => (r + 90) % 360)}
            className="p-1.5 rounded-xl bg-[#141C10] border border-[#2E3A24] text-[#787D6B] hover:text-[#FAF6ED] transition-colors"
            title="Rotar 90°"
          >
            <RotateCw className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Center: TOP Fixed Zoom Slider Bar */}
        <div className="flex items-center bg-[#141C10] px-3 py-1 rounded-xl border border-[#2E3A24] gap-2.5">
          <button
            onClick={() => setScale(s => Math.max(parseFloat((s - 0.1).toFixed(2)), 0.4))}
            className="p-1 rounded-lg text-[#787D6B] hover:text-[#FAF6ED] transition-colors"
            title="Alejar"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>

          <input
            type="range"
            min="0.4"
            max="2.5"
            step="0.05"
            value={scale}
            onChange={(e) => setScale(parseFloat(e.target.value))}
            className="w-24 sm:w-32 accent-[var(--node-accent)] cursor-pointer"
          />

          <button
            onClick={() => setScale(s => Math.min(parseFloat((s + 0.1).toFixed(2)), 2.5))}
            className="p-1 rounded-lg text-[#787D6B] hover:text-[#FAF6ED] transition-colors"
            title="Acercar"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>

          <span className="text-xs font-mono font-bold text-[var(--node-accent)] min-w-[42px] text-center">
            {Math.round(scale * 100)}%
          </span>

          <div className="h-3.5 w-px bg-[#2E3326]" />

          <button
            onClick={handleFitToWidth}
            className="px-2 py-0.5 rounded-lg bg-[#181B14] border border-[#2E3A24] text-[10px] font-mono font-bold text-[#FAF6ED] hover:border-[var(--node-accent)] transition-all"
          >
            Ajustar Ancho
          </button>

          <button
            onClick={() => setScale(1.0)}
            className="px-2 py-0.5 rounded-lg bg-[#181B14] border border-[#2E3A24] text-[10px] font-mono font-bold text-[#FAF6ED] hover:border-[var(--node-accent)] transition-all"
          >
            100%
          </button>
        </div>

        {/* Tools with Quick 1-Click Signature Dropdown */}
        <div className="flex items-center gap-1.5">
          <div className="relative" ref={sigDropdownRef}>
            <div className="flex items-center">
              <button
                onClick={() => {
                  setActiveTool('sign');
                  setIsSignatureModalOpen(true);
                }}
                className="flex items-center gap-1 px-3 py-1 rounded-l-lg text-xs font-bold bg-[var(--node-accent)] text-[var(--node-accent-contrast)] shadow-sm hover:opacity-90 active:scale-95 transition-all"
              >
                <PenTool className="w-3.5 h-3.5" />
                <span>Firmar</span>
              </button>
              <button
                onClick={() => {
                  refreshSavedSignatures();
                  setIsSigDropdownOpen(!isSigDropdownOpen);
                }}
                className="px-1.5 py-1 rounded-r-lg border-l border-black/20 bg-[var(--node-accent)] text-[var(--node-accent-contrast)] hover:opacity-90 transition-all"
                title="Mis Firmas Guardadas"
              >
                <ChevronDown className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Quick Signature Dropdown Menu */}
            {isSigDropdownOpen && (
              <div className="absolute right-0 top-full mt-2 w-64 bg-[#181B14] border border-[#2E3326] rounded-2xl shadow-2xl p-2 z-50 animate-in fade-in slide-in-from-top-2 duration-150 space-y-1">
                <div className="px-2 py-1 border-b border-[#2E3326] flex items-center justify-between">
                  <span className="text-[10px] font-mono font-bold text-[#787D6B] uppercase tracking-wider flex items-center gap-1">
                    <Bookmark className="w-3 h-3 text-[var(--node-accent)]" />
                    <span>Librería de Firmas ({savedSignatures.length})</span>
                  </span>
                </div>

                {savedSignatures.length === 0 ? (
                  <div className="p-3 text-center text-xs text-[#787D6B] font-mono">
                    No tienes firmas guardadas aún.
                  </div>
                ) : (
                  <div className="max-h-48 overflow-y-auto space-y-1 py-1 pr-1">
                    {savedSignatures.map((sig) => (
                      <button
                        key={sig.id}
                        onClick={() => {
                          addAnnotation({
                            type: 'signature',
                            dataUrl: sig.dataUrl,
                            x: 35,
                            y: 45,
                            widthPercent: 24,
                            heightPercent: 10
                          });
                          setIsSigDropdownOpen(false);
                          if (onNotification) onNotification(`Firma '${sig.name}' colocada.`, 'success');
                        }}
                        className="w-full flex items-center justify-between p-2 rounded-xl bg-[#141C10] hover:bg-[#22261C] border border-[#2E3A24] hover:border-[var(--node-accent)] text-left transition-all group"
                      >
                        <div className="flex items-center gap-2 overflow-hidden">
                          <div className="w-12 h-6 bg-white rounded p-0.5 flex items-center justify-center shrink-0">
                            <img src={sig.dataUrl} alt={sig.name} className="max-h-full max-w-full object-contain" />
                          </div>
                          <span className="text-xs font-bold text-[#FAF6ED] font-mono truncate">{sig.name}</span>
                        </div>
                        <Check className="w-3.5 h-3.5 text-[var(--node-accent)] opacity-0 group-hover:opacity-100 shrink-0" />
                      </button>
                    ))}
                  </div>
                )}

                <button
                  onClick={() => {
                    setIsSigDropdownOpen(false);
                    setIsSignatureModalOpen(true);
                  }}
                  className="w-full py-1.5 mt-1 rounded-xl bg-[#2E3A14] border border-[#7FA028] text-[var(--node-accent)] text-xs font-bold hover:bg-[var(--node-accent)] hover:text-[var(--node-accent-contrast)] transition-colors flex items-center justify-center gap-1.5"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Gestionar o Crear Firma</span>
                </button>
              </div>
            )}
          </div>

          <button
            onClick={() => setActiveTool(activeTool === 'text' ? 'select' : 'text')}
            className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium transition-all ${
              activeTool === 'text'
                ? 'bg-[#22261C] border border-[var(--node-accent)] text-[var(--node-accent)] font-bold'
                : 'bg-[#141C10] border border-[#2E3A24] text-[#787D6B] hover:text-[#FAF6ED]'
            }`}
          >
            <Type className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Texto</span>
          </button>

          {formFields.length > 0 && (
            <button
              onClick={() => setIsFormDrawerOpen(!isFormDrawerOpen)}
              className={`flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-bold transition-all ${
                isFormDrawerOpen
                  ? 'bg-[#2E3A14] border border-[#7FA028] text-[var(--node-accent)]'
                  : 'bg-[#141C10] border border-[#2E3A24] text-[#787D6B] hover:text-[#FAF6ED]'
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Formulario ({formFields.length})</span>
            </button>
          )}

          {filePath && (
            <button
              onClick={() => handleCompileAndSavePdf(false, false)}
              disabled={isSaving}
              className="flex items-center gap-1.5 px-3 py-1 rounded-xl bg-[#1F2718] border border-[#364528] text-[#FAF6ED] hover:border-[var(--node-accent)] font-semibold text-xs transition-all disabled:opacity-50"
            >
              <Save className={`w-3.5 h-3.5 ${isSaving ? 'animate-spin' : 'text-[var(--node-accent)]'}`} />
              <span className="hidden md:inline">{isSaving ? 'Guardando...' : 'Guardar'}</span>
            </button>
          )}

          <button
            onClick={() => handleCompileAndSavePdf(true, false)}
            disabled={isSaving}
            className="flex items-center gap-1.5 px-3.5 py-1 rounded-xl bg-[var(--node-accent)] text-[var(--node-accent-contrast)] font-bold text-xs shadow-md hover:opacity-90 active:scale-95 transition-all disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Exportar</span>
          </button>
        </div>
      </div>

      {/* Main Studio Frame */}
      <div className="flex gap-2.5 flex-1 overflow-hidden relative min-h-0">
        {thumbnails.length > 1 && showThumbnails && (
          <div className="w-28 bg-[#181B14] p-2 rounded-2xl border border-[#2E3326] flex flex-col gap-2 overflow-y-auto max-h-full shrink-0 animate-in slide-in-from-left-4 duration-200">
            <span className="text-[9px] font-mono uppercase tracking-wider text-[#787D6B] text-center block">Páginas ({numPages})</span>
            {thumbnails.map(t => (
              <button
                key={t.pageNum}
                onClick={() => setCurrentPage(t.pageNum)}
                className={`p-1 rounded-xl border text-center transition-all ${
                  currentPage === t.pageNum
                    ? 'border-[var(--node-accent)] bg-[#22261C]'
                    : 'border-[#2E3326] bg-[#141C10] hover:border-[#364528]'
                }`}
              >
                <img src={t.dataUrl} alt={`Página ${t.pageNum}`} className="w-full rounded shadow-sm" />
                <span className="text-[9px] font-mono text-[#787D6B] mt-0.5 block font-bold">Pág. {t.pageNum}</span>
              </button>
            ))}
          </div>
        )}

        {/* Center: Canvas Viewport */}
        <div 
          ref={containerRef}
          className="flex-1 bg-[#11180E] rounded-3xl p-4 border border-[#2E3A24] flex items-start justify-center overflow-auto h-full relative shadow-inner min-h-0"
        >
          {isLoading ? (
            <div className="flex flex-col items-center gap-3 text-[#787D6B] my-auto">
              <RefreshCw className="w-8 h-8 text-[var(--node-accent)] animate-spin" />
              <span className="text-xs font-mono">Cargando y analizando PDF...</span>
            </div>
          ) : (
            <div className="relative shadow-2xl rounded-lg overflow-hidden select-none bg-white my-auto">
              <canvas ref={canvasRef} className="block" />

              {/* Direct Interactive Form Layer */}
              {currentWidgets.map((w) => {
                const effectiveType = fieldTypesOverride[w.fieldName] || w.type;
                const isFocused = focusedFieldKey === w.fieldName;
                const isCheckbox = effectiveType === 'CheckBox';
                const isMultiChoice = effectiveType === 'MultiChoice';
                const isDigit = effectiveType === 'Digit' || (w.widthPercent <= 4.0 && w.heightPercent <= 4.0 && !isCheckbox && !isMultiChoice);
                const rawVal = formValues[w.fieldName] || '';
                const val = isCheckbox ? rawVal : sanitizeTextValue(rawVal, false);

                if (isCheckbox || isMultiChoice) {
                  const isChecked = isCheckbox 
                    ? (val === 'true' || val === true)
                    : (String(val) === String(w.optionIndex));

                  return (
                    <div
                      key={w.id}
                      onClick={() => {
                        setFocusedFieldKey(w.fieldName);
                        if (isCheckbox) {
                          setFormValues(prev => ({ ...prev, [w.fieldName]: isChecked ? 'false' : 'true' }));
                        } else {
                          setFormValues(prev => ({ ...prev, [w.fieldName]: String(w.optionIndex) }));
                        }
                      }}
                      style={{
                        position: 'absolute',
                        left: `${w.leftPercent}%`,
                        top: `${w.topPercent}%`,
                        width: `${w.widthPercent}%`,
                        height: `${w.heightPercent}%`,
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        zIndex: isFocused ? 35 : 15
                      }}
                      className={`transition-all ${
                        isFocused 
                          ? 'ring-2 ring-[var(--node-accent)] bg-[var(--node-accent)]/30 rounded' 
                          : 'hover:bg-blue-500/10'
                      }`}
                      title={formatFormFieldLabel(w, 0)}
                    >
                      {isFocused && (
                        <div className="absolute -top-7 left-0 bg-[var(--node-accent)] text-[var(--node-accent-contrast)] text-[9px] font-mono font-bold px-1.5 py-0.5 rounded shadow-lg whitespace-nowrap z-50 pointer-events-none">
                          📍 {formatFormFieldLabel(w, 0)} {w.optionIndex ? `(${w.optionIndex})` : ''}
                        </div>
                      )}
                      {isChecked && (
                        <span className="text-[#059669] font-black text-xs leading-none select-none">✓</span>
                      )}
                    </div>
                  );
                }

                return (
                  <div
                    key={w.id}
                    style={{
                      position: 'absolute',
                      left: `${w.leftPercent}%`,
                      top: `${w.topPercent}%`,
                      width: `${w.widthPercent}%`,
                      height: `${w.heightPercent}%`,
                      display: 'flex',
                      alignItems: 'center',
                      zIndex: isFocused ? 35 : 15
                    }}
                    className="relative"
                  >
                    {isFocused && (
                      <div className="absolute -top-6 left-0 bg-[var(--node-accent)] text-[var(--node-accent-contrast)] text-[9px] font-mono font-bold px-1.5 py-0.5 rounded shadow-lg whitespace-nowrap z-50 pointer-events-none animate-bounce">
                        📍 {formatFormFieldLabel(w, 0)}
                      </div>
                    )}
                    <input
                      id={`field_input_${w.id}`}
                      type="text"
                      value={val}
                      maxLength={isDigit ? 1 : undefined}
                      onChange={(e) => {
                        if (isDigit) {
                          handleDigitChange(e, w);
                        } else {
                          setFormValues(prev => ({ ...prev, [w.fieldName]: e.target.value }));
                        }
                      }}
                      onKeyDown={(e) => {
                        if (isDigit) {
                          handleDigitKeyDown(e, w);
                        }
                      }}
                      onPaste={(e) => handlePasteAutoSplit(e, w)}
                      onFocus={() => setFocusedFieldKey(w.fieldName)}
                      onBlur={() => setFocusedFieldKey(null)}
                      style={{
                        width: '100%',
                        height: '100%',
                        fontSize: isDigit ? `${Math.max(9, fontStyles.fontSize || 11)}px` : `${fontStyles.fontSize || 10}px`,
                        fontFamily: isDigit ? 'monospace' : (fontStyles.fontFamily || 'sans-serif'),
                        fontWeight: fontStyles.fontWeight || 'bold',
                        color: fontStyles.fontColor || '#0f172a',
                        lineHeight: '1',
                        padding: isDigit ? '0' : '0 2px',
                        margin: 0,
                        textAlign: isDigit ? 'center' : 'left'
                      }}
                      className={`bg-transparent hover:bg-[var(--node-accent)]/10 border rounded focus:outline-none transition-all ${
                        isFocused 
                          ? 'bg-[var(--node-accent)]/20 border-2 border-[var(--node-accent)] ring-2 ring-[var(--node-accent)]/40 shadow-sm' 
                          : 'border-transparent hover:border-[var(--node-accent)]/30'
                      }`}
                      title={formatFormFieldLabel(w, 0)}
                      placeholder=""
                    />
                  </div>
                );
              })}

              {/* Free Annotations Layer with Drag & Drop and Corner Resize Handles */}
              <div
                ref={overlayRef}
                onClick={handleOverlayClick}
                className={`absolute inset-0 ${
                  activeTool !== 'select' ? 'cursor-crosshair bg-[var(--node-accent)]/5' : 'cursor-default'
                }`}
              >
                {currentAnnotations.map((anno) => {
                  const isSelected = selectedAnnotationId === anno.id;
                  const isSig = anno.type === 'signature';
                  const wPercent = anno.widthPercent || 24;

                  return (
                    <div
                      key={anno.id}
                      onMouseDown={(e) => handleAnnotationMouseDown(e, anno)}
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedAnnotationId(anno.id);
                      }}
                      style={{
                        position: 'absolute',
                        left: `${anno.x}%`,
                        top: `${anno.y}%`,
                        transform: 'translate(-50%, -50%)',
                        zIndex: isSelected ? 40 : 20,
                        touchAction: 'none'
                      }}
                      className={`group cursor-grab active:cursor-grabbing transition-shadow select-none ${
                        isSelected ? 'ring-2 ring-[var(--node-accent)] shadow-xl rounded' : ''
                      }`}
                    >
                      {/* Top Action Toolbar for Selected Annotation */}
                      {isSelected && (
                        <div className="absolute -top-9 left-1/2 -translate-x-1/2 bg-[#181B14]/95 backdrop-blur-md px-2 py-1 rounded-xl border border-[var(--node-accent)] flex items-center gap-1 shadow-2xl z-50 whitespace-nowrap">
                          {isSig && (
                            <>
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleQuickScale(anno, 0.9);
                                }}
                                className="p-1 rounded bg-[#22261C] hover:bg-[#2E3A24] text-[#FAF6ED]"
                                title="Achicar firma"
                              >
                                <Minus className="w-3 h-3" />
                              </button>
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleQuickScale(anno, 1.1);
                                }}
                                className="p-1 rounded bg-[#22261C] hover:bg-[#2E3A24] text-[#FAF6ED]"
                                title="Agrandar firma"
                              >
                                <Plus className="w-3 h-3" />
                              </button>
                              <div className="h-3 w-px bg-[#2E3326] mx-0.5" />
                            </>
                          )}
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              deleteAnnotation(anno.id);
                            }}
                            className="p-1 rounded bg-rose-600/80 hover:bg-rose-600 text-white"
                            title="Eliminar elemento"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      )}

                      {/* 4 Corner Resize Handles */}
                      {isSelected && isSig && (
                        <>
                          <div
                            onMouseDown={(e) => handleCornerResizeMouseDown(e, anno, 'nw')}
                            className="absolute -top-1.5 -left-1.5 w-3.5 h-3.5 bg-[var(--node-accent)] border-2 border-white rounded-full cursor-nwse-resize shadow-md z-50 hover:scale-125 transition-transform"
                          />
                          <div
                            onMouseDown={(e) => handleCornerResizeMouseDown(e, anno, 'ne')}
                            className="absolute -top-1.5 -right-1.5 w-3.5 h-3.5 bg-[var(--node-accent)] border-2 border-white rounded-full cursor-nesw-resize shadow-md z-50 hover:scale-125 transition-transform"
                          />
                          <div
                            onMouseDown={(e) => handleCornerResizeMouseDown(e, anno, 'sw')}
                            className="absolute -bottom-1.5 -left-1.5 w-3.5 h-3.5 bg-[var(--node-accent)] border-2 border-white rounded-full cursor-nesw-resize shadow-md z-50 hover:scale-125 transition-transform"
                          />
                          <div
                            onMouseDown={(e) => handleCornerResizeMouseDown(e, anno, 'se')}
                            className="absolute -bottom-1.5 -right-1.5 w-3.5 h-3.5 bg-[var(--node-accent)] border-2 border-white rounded-full cursor-nwse-resize shadow-md z-50 hover:scale-125 transition-transform"
                          />
                        </>
                      )}

                      {isSig && (
                        <div style={{ width: `${wPercent * 5.5}px` }} className="pointer-events-none">
                          <img 
                            src={anno.dataUrl} 
                            alt="Firma" 
                            className="w-full object-contain drop-shadow-md select-none pointer-events-none" 
                            draggable={false}
                          />
                        </div>
                      )}

                      {anno.type === 'text' && (
                        <div
                          style={{ 
                            fontSize: `${anno.fontSize || fontStyles.fontSize || 12}px`, 
                            color: anno.color || fontStyles.fontColor || '#0f172a',
                            fontFamily: fontStyles.fontFamily || 'sans-serif'
                          }}
                          className="font-semibold px-2 py-0.5 bg-white/90 rounded shadow-sm border border-slate-300 pointer-events-none whitespace-nowrap"
                        >
                          {anno.text}
                        </div>
                      )}

                      {anno.type === 'check' && (
                        <div
                          style={{ fontSize: `${anno.size || 20}px`, color: anno.color || '#059669' }}
                          className="font-bold pointer-events-none leading-none select-none"
                        >
                          ✓
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Right: Form Drawer with Manual Type Selector & Typography Customizer */}
        {formFields.length > 0 && isFormDrawerOpen && (
          <div className="w-88 bg-[#181B14] p-3.5 rounded-3xl border border-[#2E3326] flex flex-col gap-2.5 overflow-hidden shrink-0 shadow-xl h-full animate-in slide-in-from-right-4 duration-200">
            <div className="flex items-center justify-between border-b border-[#2E3326] pb-2 shrink-0">
              <div className="flex items-center gap-2">
                <FileText className="w-4 h-4 text-[var(--node-accent)]" />
                <div>
                  <h4 className="text-xs font-bold text-[#FAF6ED] uppercase tracking-wider font-mono">Formulario</h4>
                  <span className="text-[10px] text-[#787D6B] font-mono">{formFields.length} campos</span>
                </div>
              </div>
              <div className="flex items-center gap-1">
                <button
                  onClick={() => setShowStyleSettings(!showStyleSettings)}
                  className={`p-1.5 rounded-lg border text-xs font-mono transition-colors ${
                    showStyleSettings ? 'bg-[var(--node-accent)] text-[var(--node-accent-contrast)] border-[var(--node-accent)]' : 'bg-[#141C10] border-[#2E3A24] text-[#787D6B] hover:text-[#FAF6ED]'
                  }`}
                  title="Personalizar tamaño de letra y estilo de fuente"
                >
                  <Palette className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => setIsFormDrawerOpen(false)}
                  className="p-1.5 rounded-lg text-[#787D6B] hover:text-[#FAF6ED] hover:bg-[#22261C]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Typography Customizer Drawer Accordion */}
            {showStyleSettings && (
              <div className="p-3 rounded-2xl bg-[#141C10] border border-[#2E3A24] space-y-2.5 shrink-0 animate-in fade-in duration-150">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-mono font-bold text-[#FAF6ED] flex items-center gap-1.5">
                    <Sliders className="w-3.5 h-3.5 text-[var(--node-accent)]" />
                    <span>Tipografía &amp; Tinta</span>
                  </span>
                  <span className="text-[10px] font-mono text-[var(--node-accent)] font-bold">{fontStyles.fontSize} pt</span>
                </div>

                <div className="space-y-1">
                  <input
                    type="range"
                    min="8"
                    max="18"
                    step="1"
                    value={fontStyles.fontSize}
                    onChange={(e) => setFontStyles(prev => ({ ...prev, fontSize: parseInt(e.target.value) }))}
                    className="w-full accent-[var(--node-accent)] cursor-pointer"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs font-mono">
                  <div>
                    <span className="text-[9px] text-[#787D6B] block mb-1">Fuente</span>
                    <select
                      value={fontStyles.fontFamily}
                      onChange={(e) => setFontStyles(prev => ({ ...prev, fontFamily: e.target.value }))}
                      className="w-full px-2 py-1 rounded-lg bg-[#181B14] border border-[#2E3A24] text-xs text-[#FAF6ED]"
                    >
                      <option value="sans-serif">Sans-Serif</option>
                      <option value="monospace">Máquina (Mono)</option>
                      <option value="serif">Serif Clásica</option>
                    </select>
                  </div>
                  <div>
                    <span className="text-[9px] text-[#787D6B] block mb-1">Color Tinta</span>
                    <select
                      value={fontStyles.fontColor}
                      onChange={(e) => setFontStyles(prev => ({ ...prev, fontColor: e.target.value }))}
                      className="w-full px-2 py-1 rounded-lg bg-[#181B14] border border-[#2E3A24] text-xs text-[#FAF6ED]"
                    >
                      <option value="#0f172a">Negro Tinta</option>
                      <option value="#1e40af">Azul Oficial</option>
                      <option value="#14532d">Verde Oscuro</option>
                      <option value="#991b1b">Rojo</option>
                    </select>
                  </div>
                </div>
              </div>
            )}

            <div className="relative shrink-0">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[#787D6B]" />
              <input
                type="text"
                placeholder="Buscar campo..."
                value={formSearchQuery}
                onChange={(e) => setFormSearchQuery(e.target.value)}
                className="w-full pl-8 pr-3 py-1.5 rounded-xl bg-[#141C10] border border-[#2E3A24] text-xs text-[#FAF6ED] placeholder:text-[#787D6B] focus:outline-none focus:border-[var(--node-accent)] font-mono"
              />
            </div>

            <div className="space-y-2.5 flex-1 overflow-y-auto pr-1">
              {filteredFormFields.map((field, idx) => {
                const effectiveType = fieldTypesOverride[field.name] || field.type;
                const isCheckbox = effectiveType === 'CheckBox';
                const isMultiChoice = effectiveType === 'MultiChoice';
                const isRadio = effectiveType === 'RadioButton';
                const isChoice = effectiveType === 'Choice';
                const isDate = effectiveType === 'Date';
                const isDigit = effectiveType === 'Digit';
                const isFocused = focusedFieldKey === field.name;
                const cleanLabel = formatFormFieldLabel(field, idx);
                const rawVal = formValues[field.name] || '';
                const val = isCheckbox ? rawVal : sanitizeTextValue(rawVal, false);

                return (
                  <div 
                    key={field.name} 
                    onClick={() => {
                      setFocusedFieldKey(field.name);
                      if (field.pageNum && field.pageNum !== currentPage) {
                        setCurrentPage(field.pageNum);
                      }
                    }}
                    className={`p-2.5 rounded-2xl border transition-all ${
                      isFocused 
                        ? 'bg-[#22261C] border-[var(--node-accent)] ring-1 ring-[var(--node-accent)] shadow-sm' 
                        : 'bg-[#141C10] border-[#2E3A24] hover:border-[#364528]'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="text-[11px] font-bold text-[#FAF6ED] truncate flex-1" title={field.name}>
                        {cleanLabel}
                      </label>

                      {/* Manual Type Override Selector */}
                      <select
                        value={effectiveType}
                        onChange={(e) => {
                          e.stopPropagation();
                          setFieldTypesOverride(prev => ({ ...prev, [field.name]: e.target.value }));
                        }}
                        className="text-[9px] font-mono bg-[#181B14] border border-[#2E3326] text-[#787D6B] rounded px-1.5 py-0.5 ml-1.5 hover:text-[#FAF6ED] focus:outline-none"
                        title="Cambiar tipo de componente manualmente"
                      >
                        <option value="TextField">📝 Texto</option>
                        <option value="Digit">🔢 1 Dígito</option>
                        <option value="CheckBox">🔘 Toggle</option>
                        <option value="MultiChoice">🔢 1/2/3</option>
                        <option value="Choice">📋 Lista</option>
                        <option value="Date">📅 Fecha</option>
                      </select>
                    </div>

                    {/* 1. Toggle Switch for Single Checkbox */}
                    {isCheckbox ? (
                      <div className="flex items-center justify-between pt-1">
                        <span className="text-xs font-mono text-[#D6CEBE]">
                          {val === 'true' || val === true ? 'Marcado (SÍ)' : 'Desmarcado (NO)'}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            const curIsChecked = val === 'true' || val === true;
                            setFormValues(prev => ({ ...prev, [field.name]: curIsChecked ? 'false' : 'true' }));
                          }}
                          className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                            val === 'true' || val === true ? 'bg-[var(--node-accent)]' : 'bg-[#181B14] border-[#2E3A24]'
                          }`}
                        >
                          <span
                            className={`pointer-events-none inline-block h-5 w-5 transform rounded-full shadow ring-0 transition duration-200 ease-in-out ${
                              val === 'true' || val === true ? 'translate-x-5 bg-[var(--node-accent-contrast)]' : 'translate-x-0 bg-[#787D6B]'
                            }`}
                          />
                        </button>
                      </div>
                    ) : isMultiChoice ? (
                      /* 2. Grouped Option Selector (e.g. Casilla 1, 2, 3) */
                      <div className="flex gap-2 pt-1">
                        {(field.options || [{ displayValue: '1' }, { displayValue: '2' }, { displayValue: '3' }]).map((opt, oIdx) => (
                          <button
                            key={oIdx}
                            type="button"
                            onClick={() => setFormValues(prev => ({ ...prev, [field.name]: String(oIdx + 1) }))}
                            className={`flex-1 py-1.5 rounded-xl text-xs font-mono font-bold border transition-all ${
                              String(val) === String(oIdx + 1)
                                ? 'bg-[var(--node-accent)] text-[var(--node-accent-contrast)] border-[var(--node-accent)]' 
                                : 'bg-[#181B14] text-[#787D6B] border-[#2E3326]'
                            }`}
                          >
                            {opt.displayValue || `Opción ${oIdx + 1}`}
                          </button>
                        ))}
                      </div>
                    ) : isChoice && (field.options || []).length > 0 ? (
                      /* 3. Dropdown Component */
                      <select
                        value={val}
                        onChange={(e) => setFormValues(prev => ({ ...prev, [field.name]: e.target.value }))}
                        className="w-full px-3 py-1.5 rounded-xl bg-[#181B14] border border-[#2E3326] text-xs text-[#FAF6ED] font-medium focus:outline-none focus:border-[var(--node-accent)]"
                      >
                        <option value="">-- Selecciona una opción --</option>
                        {field.options.map((opt, oIdx) => (
                          <option key={oIdx} value={opt.exportValue || opt.displayValue}>
                            {opt.displayValue || opt.exportValue}
                          </option>
                        ))}
                      </select>
                    ) : isRadio ? (
                      /* 4. Radio Group */
                      <div className="flex gap-2 pt-1">
                        {['true', 'false'].map(rVal => (
                          <button
                            key={rVal}
                            type="button"
                            onClick={() => setFormValues(prev => ({ ...prev, [field.name]: rVal }))}
                            className={`flex-1 py-1.5 rounded-xl text-xs font-mono font-bold border transition-all ${
                              val === rVal 
                                ? 'bg-[var(--node-accent)] text-[var(--node-accent-contrast)] border-[var(--node-accent)]' 
                                : 'bg-[#181B14] text-[#787D6B] border-[#2E3326]'
                            }`}
                          >
                            {rVal === 'true' ? 'SÍ' : 'NO'}
                          </button>
                        ))}
                      </div>
                    ) : (
                      /* 5. Text / Digit / Date Input */
                      <input
                        type={isDate ? "date" : "text"}
                        value={val}
                        maxLength={isDigit ? 1 : undefined}
                        placeholder={isDate ? "dd/mm/aaaa" : (isDigit ? "_" : "Escribe aquí...")}
                        onChange={(e) => {
                          if (isDigit) {
                            const clean = sanitizeTextValue(e.target.value.slice(-1), false);
                            setFormValues(prev => ({ ...prev, [field.name]: clean }));
                          } else {
                            setFormValues(prev => ({ ...prev, [field.name]: e.target.value }));
                          }
                        }}
                        onFocus={() => {
                          setFocusedFieldKey(field.name);
                          if (field.pageNum && field.pageNum !== currentPage) {
                            setCurrentPage(field.pageNum);
                          }
                        }}
                        style={{
                          fontSize: `${fontStyles.fontSize || 11}px`,
                          fontFamily: isDigit ? 'monospace' : (fontStyles.fontFamily || 'sans-serif'),
                          textAlign: isDigit ? 'center' : 'left'
                        }}
                        className="w-full px-3 py-1.5 rounded-xl bg-[#181B14] border border-[#2E3326] text-xs text-[#FAF6ED] font-medium focus:outline-none focus:border-[var(--node-accent)]"
                      />
                    )}
                  </div>
                );
              })}
            </div>

            <div className="pt-2 border-t border-[#2E3326] shrink-0">
              <button
                onClick={() => handleCompileAndSavePdf(true, true)}
                className="w-full py-2 rounded-xl bg-[#2E3A14] border border-[#7FA028] text-[var(--node-accent)] font-bold text-xs hover:bg-[var(--node-accent)] hover:text-[var(--node-accent-contrast)] transition-colors flex items-center justify-center gap-1.5"
                title="Aplanar formulario para que nadie pueda alterar las respuestas"
              >
                <Shield className="w-3.5 h-3.5" />
                <span>Aplanar, Proteger y Exportar</span>
              </button>
            </div>
          </div>
        )}
      </div>

      <PdfSignatureModal
        isOpen={isSignatureModalOpen}
        onClose={() => {
          setIsSignatureModalOpen(false);
          refreshSavedSignatures();
        }}
        onApplySignature={handleApplySignatureFromModal}
      />
    </div>
  );
}
