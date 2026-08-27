import React, { useState } from 'react';
import { PDFDocument, rgb, degrees, StandardFonts } from 'pdf-lib';
import * as pdfjsLib from 'pdfjs-dist';
import JSZip from 'jszip';
import { 
  FileStack, Scissors, Grid, Minimize2, Image, Images, FileText, 
  FilePlus, Droplet, Hash, Lock, Check, Download, Upload, Trash2, 
  ArrowUp, ArrowDown, RotateCw, RefreshCw, Sparkles, Copy, Eye
} from 'lucide-react';

export default function PdfToolsHub({ files = [], onOpenInViewer, onNotification }) {
  const [selectedTool, setSelectedTool] = useState('merge');
  const [isProcessing, setIsProcessing] = useState(false);
  const [processProgress, setProcessProgress] = useState('');

  // 1. Merge State
  const [mergeFiles, setMergeFiles] = useState([]);

  // 2. Split State
  const [splitFile, setSplitFile] = useState(null);
  const [splitRange, setSplitRange] = useState('1-2');
  const [splitMode, setSplitMode] = useState('range');

  // 3. Organize Pages State
  const [organizeDoc, setOrganizeDoc] = useState(null);

  // 4. Compress State
  const [compressFile, setCompressFile] = useState(null);
  const [compressLevel, setCompressLevel] = useState('recommended');

  // 5. Images to PDF State
  const [imgList, setImgList] = useState([]);

  // 6. PDF to Images State
  const [pdf2ImgFile, setPdf2ImgFile] = useState(null);
  const [imgFormat, setImgFormat] = useState('image/png');
  const [imgDpi, setImgDpi] = useState(2);

  // 7. PDF to Text State
  const [pdf2TxtFile, setPdf2TxtFile] = useState(null);
  const [extractedText, setExtractedText] = useState('');

  // 8. Text to PDF State
  const [rawTextContent, setRawTextContent] = useState('Escribe o pega aquí el contenido de tu documento...\n\nEste documento se convertirá en un PDF listo para imprimir o firmar.');
  const [textDocTitle, setTextDocTitle] = useState('Mi Documento');

  // 9. Watermark State
  const [watermarkFile, setWatermarkFile] = useState(null);
  const [watermarkText, setWatermarkText] = useState('CONFIDENCIAL');
  const [watermarkOpacity, setWatermarkOpacity] = useState(0.25);
  const [watermarkSize, setWatermarkSize] = useState(48);

  // 10. Page Numbers State
  const [pageNumberFile, setPageNumberFile] = useState(null);
  const [pageNumberPosition, setPageNumberPosition] = useState('bottom-right');
  const [pageNumberFormat, setPageNumberFormat] = useState('pag_x_of_y');

  // 11. Create Blank PDF
  const [newPageSize, setNewPageSize] = useState('A4');

  const readFileAsArrayBuffer = (file) => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = reject;
      reader.readAsArrayBuffer(file);
    });
  };

  const readFileAsDataUrl = (file) => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  };

  const downloadBlob = (blob, fileName) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  // TOOL 1: UNIR PDFs
  const handleAddMergeFiles = async (e) => {
    const uploaded = Array.from(e.target.files);
    for (const f of uploaded) {
      if (f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf')) {
        const buf = await readFileAsArrayBuffer(f);
        setMergeFiles(prev => [...prev, { name: f.name, arrayBuffer: buf, size: f.size }]);
      }
    }
  };

  const handleMergePdfs = async () => {
    if (mergeFiles.length < 2) {
      alert('Por favor selecciona al menos 2 archivos PDF para unir.');
      return;
    }
    try {
      setIsProcessing(true);
      setProcessProgress('Combinando documentos PDF...');
      const mergedPdf = await PDFDocument.create();

      for (let i = 0; i < mergeFiles.length; i++) {
        setProcessProgress(`Procesando archivo ${i + 1} de ${mergeFiles.length}...`);
        const srcDoc = await PDFDocument.load(mergeFiles[i].arrayBuffer, { ignoreEncryption: true });
        const copiedPages = await mergedPdf.copyPages(srcDoc, srcDoc.getPageIndices());
        copiedPages.forEach(p => mergedPdf.addPage(p));
      }

      const mergedBytes = await mergedPdf.save();
      const blob = new Blob([mergedBytes], { type: 'application/pdf' });
      downloadBlob(blob, 'PDF_Unificado.pdf');

      if (onNotification) onNotification('¡PDFs unidos con éxito!', 'success');
    } catch (err) {
      alert(`Error al unir PDFs: ${err.message}`);
    } finally {
      setIsProcessing(false);
      setProcessProgress('');
    }
  };

  // TOOL 2: DIVIDIR PDF
  const handleLoadSplitFile = async (e) => {
    const f = e.target.files[0];
    if (!f) return;
    const buf = await readFileAsArrayBuffer(f);
    const docProxy = await pdfjsLib.getDocument({ data: buf.slice(0) }).promise;
    setSplitFile({ name: f.name, arrayBuffer: buf, numPages: docProxy.numPages });
    setSplitRange(`1-${Math.min(docProxy.numPages, 2)}`);
  };

  const handleSplitPdf = async () => {
    if (!splitFile) return;
    try {
      setIsProcessing(true);
      const srcDoc = await PDFDocument.load(splitFile.arrayBuffer, { ignoreEncryption: true });
      const totalPages = srcDoc.getPageCount();

      if (splitMode === 'all') {
        setProcessProgress('Separando cada página en un PDF individual...');
        const zip = new JSZip();
        const baseName = splitFile.name.replace(/\.pdf$/i, '');

        for (let i = 0; i < totalPages; i++) {
          const singleDoc = await PDFDocument.create();
          const [copiedPage] = await singleDoc.copyPages(srcDoc, [i]);
          singleDoc.addPage(copiedPage);
          const bytes = await singleDoc.save();
          zip.file(`${baseName}_pag_${i + 1}.pdf`, bytes);
        }

        const zipBlob = await zip.generateAsync({ type: 'blob' });
        downloadBlob(zipBlob, `${baseName}_paginas_separadas.zip`);
      } else {
        setProcessProgress('Extrayendo rango de páginas...');
        const targetIndices = new Set();
        const parts = splitRange.split(',').map(s => s.trim());

        parts.forEach(part => {
          if (part.includes('-')) {
            const [start, end] = part.split('-').map(n => parseInt(n.trim()));
            if (!isNaN(start) && !isNaN(end)) {
              for (let i = Math.max(1, start); i <= Math.min(totalPages, end); i++) {
                targetIndices.add(i - 1);
              }
            }
          } else {
            const num = parseInt(part);
            if (!isNaN(num) && num >= 1 && num <= totalPages) {
              targetIndices.add(num - 1);
            }
          }
        });

        if (targetIndices.size === 0) {
          alert('El rango especificado no es válido o está fuera de los límites de páginas.');
          setIsProcessing(false);
          return;
        }

        const splitDoc = await PDFDocument.create();
        const copied = await splitDoc.copyPages(srcDoc, Array.from(targetIndices).sort((a, b) => a - b));
        copied.forEach(p => splitDoc.addPage(p));
        const bytes = await splitDoc.save();
        const blob = new Blob([bytes], { type: 'application/pdf' });
        downloadBlob(blob, `${splitFile.name.replace(/\.pdf$/i, '')}_extraido.pdf`);
      }

      if (onNotification) onNotification('¡División completada con éxito!', 'success');
    } catch (err) {
      alert(`Error al dividir PDF: ${err.message}`);
    } finally {
      setIsProcessing(false);
    }
  };

  // TOOL 3: ORGANIZAR PÁGINAS
  const handleLoadOrganizeDoc = async (e) => {
    const f = e.target.files[0];
    if (!f) return;
    setIsProcessing(true);
    setProcessProgress('Generando miniaturas de páginas...');
    try {
      const buf = await readFileAsArrayBuffer(f);
      const docProxy = await pdfjsLib.getDocument({ data: buf.slice(0) }).promise;
      const pageList = [];

      for (let i = 1; i <= docProxy.numPages; i++) {
        const page = await docProxy.getPage(i);
        const viewport = page.getViewport({ scale: 0.3 });
        const canvas = document.createElement('canvas');
        canvas.width = viewport.width;
        canvas.height = viewport.height;
        const ctx = canvas.getContext('2d');
        await page.render({ canvasContext: ctx, viewport }).promise;

        pageList.push({
          origIndex: i - 1,
          pageNum: i,
          rotation: 0,
          isDeleted: false,
          thumbUrl: canvas.toDataURL('image/jpeg', 0.8)
        });
      }

      setOrganizeDoc({
        name: f.name,
        arrayBuffer: buf,
        pages: pageList
      });
    } catch (err) {
      alert(`Error al cargar PDF: ${err.message}`);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleSaveOrganizedPdf = async () => {
    if (!organizeDoc) return;
    try {
      setIsProcessing(true);
      setProcessProgress('Guardando páginas organizadas...');
      const srcDoc = await PDFDocument.load(organizeDoc.arrayBuffer, { ignoreEncryption: true });
      const newDoc = await PDFDocument.create();

      const activePages = organizeDoc.pages.filter(p => !p.isDeleted);
      if (activePages.length === 0) {
        alert('Debes conservar al menos una página en el documento.');
        setIsProcessing(false);
        return;
      }

      for (const p of activePages) {
        const [copiedPage] = await newDoc.copyPages(srcDoc, [p.origIndex]);
        if (p.rotation !== 0) {
          const currentRotation = copiedPage.getRotation().angle;
          copiedPage.setRotation(degrees((currentRotation + p.rotation) % 360));
        }
        newDoc.addPage(copiedPage);
      }

      const bytes = await newDoc.save();
      const blob = new Blob([bytes], { type: 'application/pdf' });
      downloadBlob(blob, `${organizeDoc.name.replace(/\.pdf$/i, '')}_organizado.pdf`);

      if (onNotification) onNotification('¡Páginas organizadas y exportadas con éxito!', 'success');
    } catch (err) {
      alert(`Error al guardar: ${err.message}`);
    } finally {
      setIsProcessing(false);
    }
  };

  // TOOL 4: COMPRIMIR PDF
  const handleLoadCompressFile = async (e) => {
    const f = e.target.files[0];
    if (!f) return;
    const buf = await readFileAsArrayBuffer(f);
    setCompressFile({ name: f.name, size: f.size, arrayBuffer: buf });
  };

  const handleCompressPdf = async () => {
    if (!compressFile) return;
    try {
      setIsProcessing(true);
      setProcessProgress('Optimizando estructura y comprimiendo PDF...');
      const srcDoc = await PDFDocument.load(compressFile.arrayBuffer, { ignoreEncryption: true });
      const compressedBytes = await srcDoc.save({ useObjectStreams: true });
      const blob = new Blob([compressedBytes], { type: 'application/pdf' });
      downloadBlob(blob, `${compressFile.name.replace(/\.pdf$/i, '')}_optimizado.pdf`);

      if (onNotification) onNotification('¡PDF comprimido y optimizado con éxito!', 'success');
    } catch (err) {
      alert(`Error al comprimir: ${err.message}`);
    } finally {
      setIsProcessing(false);
    }
  };

  // TOOL 5: IMÁGENES A PDF
  const handleAddImages = async (e) => {
    const uploaded = Array.from(e.target.files);
    for (const f of uploaded) {
      const dataUrl = await readFileAsDataUrl(f);
      const img = new window.Image();
      img.onload = () => {
        setImgList(prev => [...prev, {
          id: `img_${Date.now()}_${Math.random()}`,
          name: f.name,
          dataUrl,
          width: img.width,
          height: img.height
        }]);
      };
      img.src = dataUrl;
    }
  };

  const handleImagesToPdf = async () => {
    if (imgList.length === 0) {
      alert('Por favor selecciona al menos una imagen.');
      return;
    }
    try {
      setIsProcessing(true);
      setProcessProgress('Generando PDF desde imágenes...');
      const pdfDoc = await PDFDocument.create();

      for (let i = 0; i < imgList.length; i++) {
        setProcessProgress(`Incrustando imagen ${i + 1} de ${imgList.length}...`);
        const item = imgList[i];
        const base64Data = item.dataUrl.split(',')[1];
        const imgBytes = Uint8Array.from(atob(base64Data), c => c.charCodeAt(0));

        let embeddedImg;
        if (item.dataUrl.includes('image/png')) {
          embeddedImg = await pdfDoc.embedPng(imgBytes);
        } else {
          embeddedImg = await pdfDoc.embedJpg(imgBytes);
        }

        const imgWidth = embeddedImg.width;
        const imgHeight = embeddedImg.height;

        const page = pdfDoc.addPage([imgWidth, imgHeight]);
        page.drawImage(embeddedImg, {
          x: 0,
          y: 0,
          width: imgWidth,
          height: imgHeight
        });
      }

      const pdfBytes = await pdfDoc.save();
      const blob = new Blob([pdfBytes], { type: 'application/pdf' });
      downloadBlob(blob, 'Imagenes_Compiladas.pdf');

      if (onNotification) onNotification('¡PDF creado a partir de imágenes!', 'success');
    } catch (err) {
      alert(`Error al convertir imágenes: ${err.message}`);
    } finally {
      setIsProcessing(false);
    }
  };

  // TOOL 6: PDF A IMÁGENES
  const handleLoadPdf2Img = async (e) => {
    const f = e.target.files[0];
    if (!f) return;
    const buf = await readFileAsArrayBuffer(f);
    const docProxy = await pdfjsLib.getDocument({ data: buf.slice(0) }).promise;
    setPdf2ImgFile({ name: f.name, arrayBuffer: buf, numPages: docProxy.numPages, docProxy });
  };

  const handlePdfToImages = async () => {
    if (!pdf2ImgFile) return;
    try {
      setIsProcessing(true);
      const zip = new JSZip();
      const baseName = pdf2ImgFile.name.replace(/\.pdf$/i, '');
      const ext = imgFormat === 'image/png' ? 'png' : 'jpg';

      for (let i = 1; i <= pdf2ImgFile.numPages; i++) {
        setProcessProgress(`Renderizando página ${i} de ${pdf2ImgFile.numPages} en alta resolución...`);
        const page = await pdf2ImgFile.docProxy.getPage(i);
        const viewport = page.getViewport({ scale: imgDpi });
        const canvas = document.createElement('canvas');
        canvas.width = viewport.width;
        canvas.height = viewport.height;
        const ctx = canvas.getContext('2d');

        if (imgFormat === 'image/jpeg') {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
        }

        await page.render({ canvasContext: ctx, viewport }).promise;
        const dataUrl = canvas.toDataURL(imgFormat, 0.95);
        const b64Data = dataUrl.split(',')[1];
        zip.file(`${baseName}_pag_${i}.${ext}`, b64Data, { base64: true });
      }

      setProcessProgress('Empaquetando archivo ZIP...');
      const zipBlob = await zip.generateAsync({ type: 'blob' });
      downloadBlob(zipBlob, `${baseName}_imagenes_${ext}.zip`);

      if (onNotification) onNotification('¡Páginas convertidas a imágenes y descargadas en ZIP!', 'success');
    } catch (err) {
      alert(`Error al convertir a imágenes: ${err.message}`);
    } finally {
      setIsProcessing(false);
    }
  };

  // TOOL 7: PDF A TEXTO
  const handleLoadPdf2Txt = async (e) => {
    const f = e.target.files[0];
    if (!f) return;
    setIsProcessing(true);
    setProcessProgress('Extrayendo texto del documento...');
    try {
      const buf = await readFileAsArrayBuffer(f);
      const docProxy = await pdfjsLib.getDocument({ data: buf.slice(0) }).promise;
      let fullText = '';

      for (let i = 1; i <= docProxy.numPages; i++) {
        const page = await docProxy.getPage(i);
        const textContent = await page.getTextContent();
        const pageText = textContent.items.map(item => item.str).join(' ');
        fullText += `--- PÁGINA ${i} ---\n${pageText}\n\n`;
      }

      setPdf2TxtFile({ name: f.name });
      setExtractedText(fullText);
    } catch (err) {
      alert(`Error al extraer texto: ${err.message}`);
    } finally {
      setIsProcessing(false);
    }
  };

  // TOOL 8: TEXTO A PDF
  const handleTextToPdf = async () => {
    if (!rawTextContent.trim()) {
      alert('Escribe algún contenido para generar el documento.');
      return;
    }
    try {
      setIsProcessing(true);
      const pdfDoc = await PDFDocument.create();
      const page = pdfDoc.addPage([595.28, 841.89]); // A4
      const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
      const boldFont = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

      page.drawText(textDocTitle || 'Documento', {
        x: 50,
        y: 790,
        size: 20,
        font: boldFont,
        color: rgb(0.08, 0.11, 0.08)
      });

      const lines = rawTextContent.split('\n');
      let currentY = 750;
      for (const line of lines) {
        if (currentY < 50) break;
        page.drawText(line, {
          x: 50,
          y: currentY,
          size: 11,
          font: font,
          color: rgb(0.15, 0.2, 0.15)
        });
        currentY -= 16;
      }

      const bytes = await pdfDoc.save();
      const blob = new Blob([bytes], { type: 'application/pdf' });
      downloadBlob(blob, `${textDocTitle || 'Documento'}.pdf`);

      if (onNotification) onNotification('¡PDF creado desde texto con éxito!', 'success');
    } catch (err) {
      alert(`Error al crear PDF: ${err.message}`);
    } finally {
      setIsProcessing(false);
    }
  };

  // TOOL 9: MARCA DE AGUA
  const handleLoadWatermarkFile = async (e) => {
    const f = e.target.files[0];
    if (!f) return;
    const buf = await readFileAsArrayBuffer(f);
    setWatermarkFile({ name: f.name, arrayBuffer: buf });
  };

  const handleApplyWatermark = async () => {
    if (!watermarkFile || !watermarkText.trim()) return;
    try {
      setIsProcessing(true);
      setProcessProgress('Aplicando marca de agua en todas las páginas...');
      const pdfDoc = await PDFDocument.load(watermarkFile.arrayBuffer, { ignoreEncryption: true });
      const pages = pdfDoc.getPages();
      const boldFont = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

      pages.forEach(page => {
        const { width, height } = page.getSize();
        page.drawText(watermarkText, {
          x: width / 4,
          y: height / 2.5,
          size: watermarkSize,
          font: boldFont,
          color: rgb(0.5, 0.5, 0.5),
          opacity: watermarkOpacity,
          rotate: degrees(45)
        });
      });

      const bytes = await pdfDoc.save();
      const blob = new Blob([bytes], { type: 'application/pdf' });
      downloadBlob(blob, `${watermarkFile.name.replace(/\.pdf$/i, '')}_con_marca.pdf`);

      if (onNotification) onNotification('¡Marca de agua aplicada exitosamente!', 'success');
    } catch (err) {
      alert(`Error al aplicar marca de agua: ${err.message}`);
    } finally {
      setIsProcessing(false);
    }
  };

  // TOOL 10: NUMERAR PÁGINAS
  const handleLoadPageNumFile = async (e) => {
    const f = e.target.files[0];
    if (!f) return;
    const buf = await readFileAsArrayBuffer(f);
    setPageNumberFile({ name: f.name, arrayBuffer: buf });
  };

  const handleApplyPageNumbers = async () => {
    if (!pageNumberFile) return;
    try {
      setIsProcessing(true);
      setProcessProgress('Numerando páginas...');
      const pdfDoc = await PDFDocument.load(pageNumberFile.arrayBuffer, { ignoreEncryption: true });
      const pages = pdfDoc.getPages();
      const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
      const totalPages = pages.length;

      pages.forEach((page, idx) => {
        const { width, height } = page.getSize();
        const pageNum = idx + 1;
        let numString = String(pageNum);
        if (pageNumberFormat === 'pag_x') numString = `Pág. ${pageNum}`;
        if (pageNumberFormat === 'pag_x_of_y') numString = `Página ${pageNum} de ${totalPages}`;

        let posX = width - 100;
        let posY = 25;
        if (pageNumberPosition === 'bottom-center') {
          posX = (width / 2) - 40;
          posY = 25;
        } else if (pageNumberPosition === 'bottom-left') {
          posX = 40;
          posY = 25;
        } else if (pageNumberPosition === 'top-right') {
          posX = width - 100;
          posY = height - 30;
        }

        page.drawText(numString, {
          x: posX,
          y: posY,
          size: 10,
          font: font,
          color: rgb(0.2, 0.25, 0.3)
        });
      });

      const bytes = await pdfDoc.save();
      const blob = new Blob([bytes], { type: 'application/pdf' });
      downloadBlob(blob, `${pageNumberFile.name.replace(/\.pdf$/i, '')}_numerado.pdf`);

      if (onNotification) onNotification('¡Páginas numeradas exitosamente!', 'success');
    } catch (err) {
      alert(`Error al numerar páginas: ${err.message}`);
    } finally {
      setIsProcessing(false);
    }
  };

  // TOOL 11: CREAR PDF EN BLANCO
  const handleCreateBlankPdf = async () => {
    try {
      const pdfDoc = await PDFDocument.create();
      const dims = newPageSize === 'A4' ? [595.28, 841.89] : [612.0, 792.0];
      pdfDoc.addPage(dims);
      const bytes = await pdfDoc.save();

      if (onOpenInViewer) {
        onOpenInViewer(bytes, `Nuevo_Documento_${newPageSize}.pdf`, null);
      } else {
        const blob = new Blob([bytes], { type: 'application/pdf' });
        downloadBlob(blob, `Nuevo_Documento_${newPageSize}.pdf`);
      }
    } catch (err) {
      alert(`Error al crear PDF: ${err.message}`);
    }
  };

  const toolsCatalog = [
    { id: 'merge', title: 'Unir PDFs', desc: 'Combina varios documentos en uno solo', icon: FileStack, category: 'Manipular' },
    { id: 'split', title: 'Dividir PDF', desc: 'Extrae páginas o separa en archivos individuales', icon: Scissors, category: 'Manipular' },
    { id: 'organize', title: 'Organizar Páginas', desc: 'Reordena, rota o elimina páginas visualmente', icon: Grid, category: 'Manipular' },
    { id: 'compress', title: 'Comprimir PDF', desc: 'Reduce el tamaño optimizando el documento', icon: Minimize2, category: 'Optimizar' },
    { id: 'img2pdf', title: 'Imágenes a PDF', desc: 'Convierte JPG, PNG o WebP en PDF', icon: Image, category: 'Convertir' },
    { id: 'pdf2img', title: 'PDF a Imágenes', desc: 'Exporta cada página en PNG/JPG en un ZIP', icon: Images, category: 'Convertir' },
    { id: 'pdf2txt', title: 'PDF a Texto', desc: 'Extrae todo el texto legible a .txt', icon: FileText, category: 'Convertir' },
    { id: 'txt2pdf', title: 'Texto a PDF', desc: 'Crea un PDF a partir de texto o notas', icon: FilePlus, category: 'Convertir' },
    { id: 'watermark', title: 'Marca de Agua', desc: 'Estampa sellos o textos de seguridad', icon: Droplet, category: 'Seguridad' },
    { id: 'pagenum', title: 'Numerar Páginas', desc: 'Inserta números de página automáticos', icon: Hash, category: 'Acabado' },
    { id: 'newpdf', title: 'Crear PDF en Blanco', desc: 'Genera un nuevo lienzo en blanco listo para editar', icon: Sparkles, category: 'Crear' }
  ];

  return (
    <div className="space-y-6">
      {/* Tools Catalog Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
        {toolsCatalog.map(tool => {
          const Icon = tool.icon;
          const isSelected = selectedTool === tool.id;
          return (
            <button
              key={tool.id}
              onClick={() => setSelectedTool(tool.id)}
              className={`p-4 rounded-2xl border text-left transition-all flex flex-col justify-between gap-2 ${
                isSelected
                  ? 'bg-[#22261C] border-[var(--node-accent)] ring-1 ring-[var(--node-accent)] scale-[1.02]'
                  : 'bg-[#181B14] border-[#2E3326] hover:border-[#364528] hover:bg-[#22261C]'
              }`}
            >
              <div className="flex items-center justify-between">
                <div className={`p-2.5 rounded-xl ${isSelected ? 'bg-[var(--node-accent)] text-[var(--node-accent-contrast)] font-bold' : 'bg-[#141C10] text-[#787D6B] border border-[#2E3A24]'}`}>
                  <Icon className="w-5 h-5" />
                </div>
                <span className="text-[9px] uppercase font-mono text-[#787D6B]">{tool.category}</span>
              </div>
              <div>
                <h4 className={`text-xs font-bold ${isSelected ? 'text-[#FAF6ED]' : 'text-[#D6CEBE]'}`}>{tool.title}</h4>
                <p className="text-[11px] text-[#787D6B] line-clamp-2 mt-0.5">{tool.desc}</p>
              </div>
            </button>
          );
        })}
      </div>

      {/* Active Tool Viewport */}
      <div className="bg-[#181B14] p-6 rounded-3xl border border-[#2E3326] relative overflow-hidden shadow-lg">
        {isProcessing && (
          <div className="absolute inset-0 z-30 bg-[#11130E]/90 backdrop-blur-md flex flex-col items-center justify-center space-y-3">
            <RefreshCw className="w-8 h-8 text-[var(--node-accent)] animate-spin" />
            <p className="text-xs font-semibold text-[#FAF6ED] font-mono">{processProgress || 'Procesando...'}</p>
          </div>
        )}

        {selectedTool === 'merge' && (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-[#FAF6ED] font-display uppercase tracking-wider">Unir múltiples archivos PDF</h3>
                <p className="text-xs text-[#787D6B]">Selecciona dos o más documentos PDF para combinarlos en un único archivo</p>
              </div>
              <label className="flex items-center gap-2 px-4 py-2 rounded-xl bg-[var(--node-accent)] text-[var(--node-accent-contrast)] font-bold text-xs cursor-pointer shadow-md transition-all hover:opacity-90 active:scale-95">
                <Upload className="w-4 h-4" />
                <span>Añadir PDFs</span>
                <input type="file" accept="application/pdf" multiple onChange={handleAddMergeFiles} className="hidden" />
              </label>
            </div>

            {mergeFiles.length === 0 ? (
              <div className="p-12 border-2 border-dashed border-[#2E3326] rounded-2xl text-center text-[#787D6B] space-y-2 bg-[#141C10]">
                <FileStack className="w-12 h-12 mx-auto opacity-30 text-[var(--node-accent)]" />
                <p className="text-xs font-medium text-[#FAF6ED]">No hay PDFs seleccionados</p>
                <p className="text-[11px]">Haz clic en "Añadir PDFs" o arrastra varios archivos aquí.</p>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="text-xs font-mono text-[#787D6B]">Orden de unión ({mergeFiles.length} documentos):</div>
                <div className="space-y-2 max-h-64 overflow-y-auto">
                  {mergeFiles.map((f, idx) => (
                    <div key={idx} className="flex items-center justify-between p-3 rounded-xl bg-[#141C10] border border-[#2E3A24]">
                      <div className="flex items-center gap-3 truncate">
                        <span className="w-6 h-6 rounded-lg bg-[#2E3A14] text-[var(--node-accent)] font-mono text-xs flex items-center justify-center font-bold border border-[#7FA028]">
                          {idx + 1}
                        </span>
                        <span className="text-xs text-[#FAF6ED] font-mono truncate">{f.name}</span>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => {
                            if (idx === 0) return;
                            const next = [...mergeFiles];
                            [next[idx - 1], next[idx]] = [next[idx], next[idx - 1]];
                            setMergeFiles(next);
                          }}
                          disabled={idx === 0}
                          className="p-1 text-[#787D6B] hover:text-[#FAF6ED] disabled:opacity-20"
                        >
                          <ArrowUp className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => {
                            if (idx === mergeFiles.length - 1) return;
                            const next = [...mergeFiles];
                            [next[idx + 1], next[idx]] = [next[idx], next[idx + 1]];
                            setMergeFiles(next);
                          }}
                          disabled={idx === mergeFiles.length - 1}
                          className="p-1 text-[#787D6B] hover:text-[#FAF6ED] disabled:opacity-20"
                        >
                          <ArrowDown className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => setMergeFiles(prev => prev.filter((_, i) => i !== idx))}
                          className="p-1 text-[#787D6B] hover:text-rose-400 ml-2"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="pt-4 flex justify-end">
                  <button
                    onClick={handleMergePdfs}
                    className="flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[var(--node-accent)] text-[var(--node-accent-contrast)] font-bold text-xs shadow-md transition-all hover:opacity-90 active:scale-95"
                  >
                    <Check className="w-4 h-4" />
                    <span>Unir y Descargar PDF</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {selectedTool === 'split' && (
          <div className="space-y-6">
            <div>
              <h3 className="text-sm font-bold text-[#FAF6ED] font-display uppercase tracking-wider">Dividir / Extraer Páginas de PDF</h3>
              <p className="text-xs text-[#787D6B]">Separa páginas individuales o extrae rangos específicos</p>
            </div>

            {!splitFile ? (
              <label className="p-12 border-2 border-dashed border-[#2E3326] hover:border-[var(--node-accent)] rounded-2xl block text-center cursor-pointer transition-colors space-y-2 bg-[#141C10]">
                <Scissors className="w-12 h-12 mx-auto opacity-30 text-[var(--node-accent)]" />
                <p className="text-xs font-medium text-[#FAF6ED]">Haz clic para seleccionar el PDF a dividir</p>
                <input type="file" accept="application/pdf" onChange={handleLoadSplitFile} className="hidden" />
              </label>
            ) : (
              <div className="space-y-4">
                <div className="p-4 rounded-xl bg-[#141C10] border border-[#2E3A24] flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <FileText className="w-5 h-5 text-[var(--node-accent)]" />
                    <div>
                      <div className="text-xs font-bold text-[#FAF6ED] font-mono">{splitFile.name}</div>
                      <div className="text-[11px] text-[#787D6B]">Total de páginas: {splitFile.numPages}</div>
                    </div>
                  </div>
                  <button onClick={() => setSplitFile(null)} className="text-xs text-rose-400 hover:underline">Cambiar archivo</button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label className="text-xs font-medium text-[#787D6B] font-mono">Modo de división:</label>
                    <div className="flex gap-2">
                      <button
                        onClick={() => setSplitMode('range')}
                        className={`flex-1 py-2 px-3 rounded-xl text-xs font-bold border transition-all ${
                          splitMode === 'range' ? 'border-[var(--node-accent)] bg-[#22261C] text-[var(--node-accent)]' : 'border-[#2E3326] bg-[#141C10] text-[#787D6B]'
                        }`}
                      >
                        Extraer Rango
                      </button>
                      <button
                        onClick={() => setSplitMode('all')}
                        className={`flex-1 py-2 px-3 rounded-xl text-xs font-bold border transition-all ${
                          splitMode === 'all' ? 'border-[var(--node-accent)] bg-[#22261C] text-[var(--node-accent)]' : 'border-[#2E3326] bg-[#141C10] text-[#787D6B]'
                        }`}
                      >
                        Separar Todas (ZIP)
                      </button>
                    </div>
                  </div>

                  {splitMode === 'range' && (
                    <div className="space-y-2">
                      <label className="text-xs font-medium text-[#787D6B] font-mono">Rangos de páginas (ej. 1-3, 5):</label>
                      <input
                        type="text"
                        value={splitRange}
                        onChange={(e) => setSplitRange(e.target.value)}
                        placeholder="Ej. 1-2, 4"
                        className="w-full px-3 py-2 rounded-xl bg-[#141C10] border border-[#2E3A24] text-[#FAF6ED] text-xs font-mono focus:outline-none focus:border-[var(--node-accent)]"
                      />
                    </div>
                  )}
                </div>

                <div className="pt-4 flex justify-end">
                  <button
                    onClick={handleSplitPdf}
                    className="flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[var(--node-accent)] text-[var(--node-accent-contrast)] font-bold text-xs shadow-md transition-all hover:opacity-90 active:scale-95"
                  >
                    <Check className="w-4 h-4" />
                    <span>Dividir y Descargar</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {selectedTool === 'organize' && (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-[#FAF6ED] font-display uppercase tracking-wider">Organizar, Rotar y Eliminar Páginas</h3>
                <p className="text-xs text-[#787D6B]">Reordena las páginas, rota páginas individuales o elimina las sobrantes</p>
              </div>
              {organizeDoc && (
                <button
                  onClick={handleSaveOrganizedPdf}
                  className="flex items-center gap-2 px-5 py-2 rounded-xl bg-[var(--node-accent)] text-[var(--node-accent-contrast)] font-bold text-xs shadow-md transition-all hover:opacity-90 active:scale-95"
                >
                  <Check className="w-4 h-4" />
                  <span>Exportar Documento</span>
                </button>
              )}
            </div>

            {!organizeDoc ? (
              <label className="p-12 border-2 border-dashed border-[#2E3326] hover:border-[var(--node-accent)] rounded-2xl block text-center cursor-pointer transition-colors space-y-2 bg-[#141C10]">
                <Grid className="w-12 h-12 mx-auto opacity-30 text-[var(--node-accent)]" />
                <p className="text-xs font-medium text-[#FAF6ED]">Haz clic para cargar el PDF a organizar</p>
                <input type="file" accept="application/pdf" onChange={handleLoadOrganizeDoc} className="hidden" />
              </label>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
                {organizeDoc.pages.map((p, idx) => (
                  <div
                    key={idx}
                    className={`p-2.5 rounded-2xl border flex flex-col justify-between gap-2 transition-all ${
                      p.isDeleted 
                        ? 'opacity-30 border-rose-900/50 bg-rose-950/20' 
                        : 'border-[#2E3326] bg-[#141C10] hover:border-[#364528]'
                    }`}
                  >
                    <div className="relative rounded-xl overflow-hidden bg-white aspect-[3/4] flex items-center justify-center">
                      <img
                        src={p.thumbUrl}
                        alt={`Pág ${p.pageNum}`}
                        style={{ transform: `rotate(${p.rotation}deg)` }}
                        className="max-h-full max-w-full object-contain transition-transform"
                      />
                      <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded bg-slate-950/80 text-[10px] font-mono text-slate-200">
                        #{idx + 1}
                      </span>
                    </div>

                    <div className="flex items-center justify-between pt-1">
                      <button
                        onClick={() => {
                          const next = [...organizeDoc.pages];
                          next[idx].rotation = (next[idx].rotation + 90) % 360;
                          setOrganizeDoc({ ...organizeDoc, pages: next });
                        }}
                        className="p-1 text-[#787D6B] hover:text-[var(--node-accent)]"
                        title="Rotar 90°"
                      >
                        <RotateCw className="w-3.5 h-3.5" />
                      </button>

                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => {
                            if (idx === 0) return;
                            const next = [...organizeDoc.pages];
                            [next[idx - 1], next[idx]] = [next[idx], next[idx - 1]];
                            setOrganizeDoc({ ...organizeDoc, pages: next });
                          }}
                          disabled={idx === 0}
                          className="p-1 text-[#787D6B] hover:text-[#FAF6ED] disabled:opacity-20"
                        >
                          <ArrowUp className="w-3 h-3 rotate-[-90deg]" />
                        </button>
                        <button
                          onClick={() => {
                            if (idx === organizeDoc.pages.length - 1) return;
                            const next = [...organizeDoc.pages];
                            [next[idx + 1], next[idx]] = [next[idx], next[idx + 1]];
                            setOrganizeDoc({ ...organizeDoc, pages: next });
                          }}
                          disabled={idx === organizeDoc.pages.length - 1}
                          className="p-1 text-[#787D6B] hover:text-[#FAF6ED] disabled:opacity-20"
                        >
                          <ArrowDown className="w-3 h-3 rotate-[-90deg]" />
                        </button>
                      </div>

                      <button
                        onClick={() => {
                          const next = [...organizeDoc.pages];
                          next[idx].isDeleted = !next[idx].isDeleted;
                          setOrganizeDoc({ ...organizeDoc, pages: next });
                        }}
                        className={`p-1 transition-colors ${p.isDeleted ? 'text-emerald-400' : 'text-rose-400 hover:text-rose-300'}`}
                        title={p.isDeleted ? 'Restaurar página' : 'Eliminar página'}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {selectedTool === 'compress' && (
          <div className="space-y-6">
            <div>
              <h3 className="text-sm font-bold text-[#FAF6ED] font-display uppercase tracking-wider">Comprimir y Optimizar PDF</h3>
              <p className="text-xs text-[#787D6B]">Reduce el peso del archivo optimizando flujos de datos internos</p>
            </div>

            {!compressFile ? (
              <label className="p-12 border-2 border-dashed border-[#2E3326] hover:border-[var(--node-accent)] rounded-2xl block text-center cursor-pointer transition-colors space-y-2 bg-[#141C10]">
                <Minimize2 className="w-12 h-12 mx-auto opacity-30 text-[var(--node-accent)]" />
                <p className="text-xs font-medium text-[#FAF6ED]">Haz clic para cargar el PDF a comprimir</p>
                <input type="file" accept="application/pdf" onChange={handleLoadCompressFile} className="hidden" />
              </label>
            ) : (
              <div className="space-y-4">
                <div className="p-4 rounded-xl bg-[#141C10] border border-[#2E3A24] flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <FileText className="w-5 h-5 text-[var(--node-accent)]" />
                    <div>
                      <div className="text-xs font-bold text-[#FAF6ED] font-mono">{compressFile.name}</div>
                      <div className="text-[11px] text-[#787D6B]">Tamaño actual: {(compressFile.size / 1024).toFixed(1)} KB</div>
                    </div>
                  </div>
                  <button onClick={() => setCompressFile(null)} className="text-xs text-rose-400 hover:underline">Cambiar archivo</button>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  {[
                    { id: 'extreme', label: 'Compresión Extrema', desc: 'Máximo ahorro de espacio' },
                    { id: 'recommended', label: 'Compresión Recomendada', desc: 'Balance óptimo calidad/peso' },
                    { id: 'light', label: 'Compresión Ligera', desc: 'Alta nitidez garantizada' }
                  ].map(lvl => (
                    <button
                      key={lvl.id}
                      onClick={() => setCompressLevel(lvl.id)}
                      className={`p-4 rounded-xl border text-left transition-all ${
                        compressLevel === lvl.id ? 'border-[var(--node-accent)] bg-[#22261C]' : 'border-[#2E3326] bg-[#141C10]'
                      }`}
                    >
                      <div className="text-xs font-bold text-[#FAF6ED]">{lvl.label}</div>
                      <div className="text-[10px] text-[#787D6B] mt-1">{lvl.desc}</div>
                    </button>
                  ))}
                </div>

                <div className="pt-4 flex justify-end">
                  <button
                    onClick={handleCompressPdf}
                    className="flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[var(--node-accent)] text-[var(--node-accent-contrast)] font-bold text-xs shadow-md transition-all hover:opacity-90 active:scale-95"
                  >
                    <Check className="w-4 h-4" />
                    <span>Comprimir y Descargar</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {selectedTool === 'img2pdf' && (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-[#FAF6ED] font-display uppercase tracking-wider">Convertir Imágenes a PDF</h3>
                <p className="text-xs text-[#787D6B]">Agrupa múltiples fotos JPG, PNG o WebP en un solo documento PDF</p>
              </div>
              <label className="flex items-center gap-2 px-4 py-2 rounded-xl bg-[var(--node-accent)] text-[var(--node-accent-contrast)] font-bold text-xs cursor-pointer shadow-md transition-all hover:opacity-90 active:scale-95">
                <Upload className="w-4 h-4" />
                <span>Añadir Fotos</span>
                <input type="file" accept="image/png, image/jpeg, image/webp" multiple onChange={handleAddImages} className="hidden" />
              </label>
            </div>

            {imgList.length === 0 ? (
              <div className="p-12 border-2 border-dashed border-[#2E3326] rounded-2xl text-center text-[#787D6B] space-y-2 bg-[#141C10]">
                <Image className="w-12 h-12 mx-auto opacity-30 text-[var(--node-accent)]" />
                <p className="text-xs font-medium text-[#FAF6ED]">No has seleccionado imágenes</p>
                <p className="text-[11px]">Haz clic en "Añadir Fotos" para cargar imágenes desde tu equipo.</p>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-3 max-h-72 overflow-y-auto p-1">
                  {imgList.map((img, idx) => (
                    <div key={img.id} className="relative group p-2 rounded-xl bg-[#141C10] border border-[#2E3A24] aspect-square flex items-center justify-center overflow-hidden">
                      <img src={img.dataUrl} alt={img.name} className="max-h-full max-w-full object-contain rounded" />
                      <button
                        onClick={() => setImgList(prev => prev.filter(i => i.id !== img.id))}
                        className="absolute top-1 right-1 p-1 rounded-full bg-rose-600 text-white opacity-0 group-hover:opacity-100 transition-opacity"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                      <span className="absolute bottom-1 left-1 px-1.5 py-0.5 rounded bg-slate-950/80 text-[9px] font-mono text-slate-300">
                        #{idx + 1}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="pt-4 flex justify-end">
                  <button
                    onClick={handleImagesToPdf}
                    className="flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[var(--node-accent)] text-[var(--node-accent-contrast)] font-bold text-xs shadow-md transition-all hover:opacity-90 active:scale-95"
                  >
                    <Check className="w-4 h-4" />
                    <span>Crear PDF desde Imágenes</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {selectedTool === 'pdf2img' && (
          <div className="space-y-6">
            <div>
              <h3 className="text-sm font-bold text-[#FAF6ED] font-display uppercase tracking-wider">Convertir PDF a Imágenes de Alta Resolución</h3>
              <p className="text-xs text-[#787D6B]">Extrae cada página del PDF en formato PNG o JPG empaquetadas en un archivo ZIP</p>
            </div>

            {!pdf2ImgFile ? (
              <label className="p-12 border-2 border-dashed border-[#2E3326] hover:border-[var(--node-accent)] rounded-2xl block text-center cursor-pointer transition-colors space-y-2 bg-[#141C10]">
                <Images className="w-12 h-12 mx-auto opacity-30 text-[var(--node-accent)]" />
                <p className="text-xs font-medium text-[#FAF6ED]">Haz clic para cargar el PDF a exportar como imágenes</p>
                <input type="file" accept="application/pdf" onChange={handleLoadPdf2Img} className="hidden" />
              </label>
            ) : (
              <div className="space-y-4">
                <div className="p-4 rounded-xl bg-[#141C10] border border-[#2E3A24] flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <FileText className="w-5 h-5 text-[var(--node-accent)]" />
                    <div>
                      <div className="text-xs font-bold text-[#FAF6ED] font-mono">{pdf2ImgFile.name}</div>
                      <div className="text-[11px] text-[#787D6B]">{pdf2ImgFile.numPages} páginas listas para exportar</div>
                    </div>
                  </div>
                  <button onClick={() => setPdf2ImgFile(null)} className="text-xs text-rose-400 hover:underline">Cambiar archivo</button>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label className="text-xs font-medium text-[#787D6B] font-mono">Formato de imagen:</label>
                    <select
                      value={imgFormat}
                      onChange={(e) => setImgFormat(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-[#141C10] border border-[#2E3A24] text-xs text-[#FAF6ED] font-mono"
                    >
                      <option value="image/png">PNG (Máxima nitidez)</option>
                      <option value="image/jpeg">JPEG (Menor tamaño)</option>
                    </select>
                  </div>
                  <div className="space-y-2">
                    <label className="text-xs font-medium text-[#787D6B] font-mono">Resolución de renderizado:</label>
                    <select
                      value={imgDpi}
                      onChange={(e) => setImgDpi(parseFloat(e.target.value))}
                      className="w-full px-3 py-2 rounded-xl bg-[#141C10] border border-[#2E3A24] text-xs text-[#FAF6ED] font-mono"
                    >
                      <option value={1.5}>Estándar (150 DPI)</option>
                      <option value={2}>Alta Definición (200 DPI - Recomendado)</option>
                      <option value={3}>Ultra Retina (300 DPI - Impresión)</option>
                    </select>
                  </div>
                </div>

                <div className="pt-4 flex justify-end">
                  <button
                    onClick={handlePdfToImages}
                    className="flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[var(--node-accent)] text-[var(--node-accent-contrast)] font-bold text-xs shadow-md transition-all hover:opacity-90 active:scale-95"
                  >
                    <Download className="w-4 h-4" />
                    <span>Descargar Imágenes en ZIP</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {selectedTool === 'pdf2txt' && (
          <div className="space-y-6">
            <div>
              <h3 className="text-sm font-bold text-[#FAF6ED] font-display uppercase tracking-wider">Extraer Texto de PDF</h3>
              <p className="text-xs text-[#787D6B]">Recupera todo el texto legible contenido en el PDF</p>
            </div>

            {!pdf2TxtFile ? (
              <label className="p-12 border-2 border-dashed border-[#2E3326] hover:border-[var(--node-accent)] rounded-2xl block text-center cursor-pointer transition-colors space-y-2 bg-[#141C10]">
                <FileText className="w-12 h-12 mx-auto opacity-30 text-[var(--node-accent)]" />
                <p className="text-xs font-medium text-[#FAF6ED]">Haz clic para cargar el PDF a extraer</p>
                <input type="file" accept="application/pdf" onChange={handleLoadPdf2Txt} className="hidden" />
              </label>
            ) : (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono text-[#787D6B]">Texto extraído de: <strong className="text-[#FAF6ED]">{pdf2TxtFile.name}</strong></span>
                  <div className="flex gap-2">
                    <button
                      onClick={() => {
                        navigator.clipboard.writeText(extractedText);
                        if (onNotification) onNotification('Texto copiado al portapapeles.', 'success');
                      }}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#22261C] border border-[#2E3326] text-[#FAF6ED] text-xs hover:border-[var(--node-accent)]"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copiar</span>
                    </button>
                    <button
                      onClick={() => {
                        const blob = new Blob([extractedText], { type: 'text/plain;charset=utf-8' });
                        downloadBlob(blob, `${pdf2TxtFile.name.replace(/\.pdf$/i, '')}_texto.txt`);
                      }}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--node-accent)] text-[var(--node-accent-contrast)] font-bold text-xs"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Guardar .TXT</span>
                    </button>
                  </div>
                </div>

                <textarea
                  value={extractedText}
                  readOnly
                  rows={10}
                  className="w-full p-4 rounded-xl bg-[#141C10] border border-[#2E3A24] font-mono text-xs text-[#FAF6ED]"
                />
              </div>
            )}
          </div>
        )}

        {selectedTool === 'txt2pdf' && (
          <div className="space-y-6">
            <div>
              <h3 className="text-sm font-bold text-[#FAF6ED] font-display uppercase tracking-wider">Crear PDF desde Texto</h3>
              <p className="text-xs text-[#787D6B]">Escribe o pega tus notas para maquetarlas en un archivo PDF</p>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-[#787D6B] mb-1 font-mono">Título del Documento:</label>
                <input
                  type="text"
                  value={textDocTitle}
                  onChange={(e) => setTextDocTitle(e.target.value)}
                  className="w-full px-4 py-2 rounded-xl bg-[#141C10] border border-[#2E3A24] text-xs font-bold text-[#FAF6ED] focus:outline-none focus:border-[var(--node-accent)]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-[#787D6B] mb-1 font-mono">Contenido de texto:</label>
                <textarea
                  value={rawTextContent}
                  onChange={(e) => setRawTextContent(e.target.value)}
                  rows={8}
                  className="w-full p-4 rounded-xl bg-[#141C10] border border-[#2E3A24] font-sans text-xs text-[#D6CEBE] leading-relaxed focus:outline-none focus:border-[var(--node-accent)]"
                />
              </div>

              <div className="pt-2 flex justify-end">
                <button
                  onClick={handleTextToPdf}
                  className="flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[var(--node-accent)] text-[var(--node-accent-contrast)] font-bold text-xs shadow-md transition-all hover:opacity-90 active:scale-95"
                >
                  <Check className="w-4 h-4" />
                  <span>Generar y Descargar PDF</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {selectedTool === 'watermark' && (
          <div className="space-y-6">
            <div>
              <h3 className="text-sm font-bold text-[#FAF6ED] font-display uppercase tracking-wider">Añadir Marca de Agua a PDF</h3>
              <p className="text-xs text-[#787D6B]">Inserta un sello o texto diagonal de protección en todas las páginas</p>
            </div>

            {!watermarkFile ? (
              <label className="p-12 border-2 border-dashed border-[#2E3326] hover:border-[var(--node-accent)] rounded-2xl block text-center cursor-pointer transition-colors space-y-2 bg-[#141C10]">
                <Droplet className="w-12 h-12 mx-auto opacity-30 text-[var(--node-accent)]" />
                <p className="text-xs font-medium text-[#FAF6ED]">Haz clic para cargar el PDF a estampar</p>
                <input type="file" accept="application/pdf" onChange={handleLoadWatermarkFile} className="hidden" />
              </label>
            ) : (
              <div className="space-y-4">
                <div className="p-4 rounded-xl bg-[#141C10] border border-[#2E3A24] flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <FileText className="w-5 h-5 text-[var(--node-accent)]" />
                    <div className="text-xs font-bold text-[#FAF6ED] font-mono">{watermarkFile.name}</div>
                  </div>
                  <button onClick={() => setWatermarkFile(null)} className="text-xs text-rose-400 hover:underline">Cambiar archivo</button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="space-y-1">
                    <label className="text-xs font-medium text-[#787D6B] font-mono">Texto de marca:</label>
                    <input
                      type="text"
                      value={watermarkText}
                      onChange={(e) => setWatermarkText(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-[#141C10] border border-[#2E3A24] text-xs text-[#FAF6ED] font-mono focus:outline-none focus:border-[var(--node-accent)]"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-medium text-[#787D6B] font-mono">Opacidad ({Math.round(watermarkOpacity * 100)}%):</label>
                    <input
                      type="range"
                      min="0.05"
                      max="0.8"
                      step="0.05"
                      value={watermarkOpacity}
                      onChange={(e) => setWatermarkOpacity(parseFloat(e.target.value))}
                      className="w-full accent-[var(--node-accent)] mt-2"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-medium text-[#787D6B] font-mono">Tamaño de fuente ({watermarkSize}pt):</label>
                    <input
                      type="range"
                      min="24"
                      max="72"
                      value={watermarkSize}
                      onChange={(e) => setWatermarkSize(parseInt(e.target.value))}
                      className="w-full accent-[var(--node-accent)] mt-2"
                    />
                  </div>
                </div>

                <div className="pt-4 flex justify-end">
                  <button
                    onClick={handleApplyWatermark}
                    className="flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[var(--node-accent)] text-[var(--node-accent-contrast)] font-bold text-xs shadow-md transition-all hover:opacity-90 active:scale-95"
                  >
                    <Check className="w-4 h-4" />
                    <span>Aplicar Marca de Agua</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {selectedTool === 'pagenum' && (
          <div className="space-y-6">
            <div>
              <h3 className="text-sm font-bold text-[#FAF6ED] font-display uppercase tracking-wider">Numerar Páginas de PDF</h3>
              <p className="text-xs text-[#787D6B]">Añade números de página continuos automáticamente</p>
            </div>

            {!pageNumberFile ? (
              <label className="p-12 border-2 border-dashed border-[#2E3326] hover:border-[var(--node-accent)] rounded-2xl block text-center cursor-pointer transition-colors space-y-2 bg-[#141C10]">
                <Hash className="w-12 h-12 mx-auto opacity-30 text-[var(--node-accent)]" />
                <p className="text-xs font-medium text-[#FAF6ED]">Haz clic para cargar el PDF a numerar</p>
                <input type="file" accept="application/pdf" onChange={handleLoadPageNumFile} className="hidden" />
              </label>
            ) : (
              <div className="space-y-4">
                <div className="p-4 rounded-xl bg-[#141C10] border border-[#2E3A24] flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <FileText className="w-5 h-5 text-[var(--node-accent)]" />
                    <div className="text-xs font-bold text-[#FAF6ED] font-mono">{pageNumberFile.name}</div>
                  </div>
                  <button onClick={() => setPageNumberFile(null)} className="text-xs text-rose-400 hover:underline">Cambiar archivo</button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="text-xs font-medium text-[#787D6B] font-mono">Posición en la página:</label>
                    <select
                      value={pageNumberPosition}
                      onChange={(e) => setPageNumberPosition(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-[#141C10] border border-[#2E3A24] text-xs text-[#FAF6ED] font-mono"
                    >
                      <option value="bottom-right">Abajo a la derecha (Estándar)</option>
                      <option value="bottom-center">Abajo al centro</option>
                      <option value="bottom-left">Abajo a la izquierda</option>
                      <option value="top-right">Arriba a la derecha</option>
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-medium text-[#787D6B] font-mono">Formato del texto:</label>
                    <select
                      value={pageNumberFormat}
                      onChange={(e) => setPageNumberFormat(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-[#141C10] border border-[#2E3A24] text-xs text-[#FAF6ED] font-mono"
                    >
                      <option value="pag_x_of_y">Página X de Y (ej. Página 1 de 10)</option>
                      <option value="pag_x">Pág. X (ej. Pág. 1)</option>
                      <option value="x">Sólo número (ej. 1)</option>
                    </select>
                  </div>
                </div>

                <div className="pt-4 flex justify-end">
                  <button
                    onClick={handleApplyPageNumbers}
                    className="flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[var(--node-accent)] text-[var(--node-accent-contrast)] font-bold text-xs shadow-md transition-all hover:opacity-90 active:scale-95"
                  >
                    <Check className="w-4 h-4" />
                    <span>Numerar y Descargar</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {selectedTool === 'newpdf' && (
          <div className="space-y-6">
            <div>
              <h3 className="text-sm font-bold text-[#FAF6ED] font-display uppercase tracking-wider">Crear Nuevo PDF en Blanco</h3>
              <p className="text-xs text-[#787D6B]">Genera un documento en blanco para redactar notas, insertar imágenes o firmar</p>
            </div>

            <div className="space-y-4 max-w-md">
              <div className="space-y-1">
                <label className="text-xs font-medium text-[#787D6B] font-mono">Tamaño de hoja:</label>
                <div className="flex gap-2">
                  {['A4', 'Letter'].map(size => (
                    <button
                      key={size}
                      onClick={() => setNewPageSize(size)}
                      className={`flex-1 py-2.5 rounded-xl text-xs font-bold border transition-all ${
                        newPageSize === size ? 'border-[var(--node-accent)] bg-[#22261C] text-[var(--node-accent)]' : 'border-[#2E3326] bg-[#141C10] text-[#787D6B]'
                      }`}
                    >
                      Formato {size}
                    </button>
                  ))}
                </div>
              </div>

              <div className="pt-2">
                <button
                  onClick={handleCreateBlankPdf}
                  className="flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[var(--node-accent)] text-[var(--node-accent-contrast)] font-bold text-xs shadow-md transition-all w-full justify-center hover:opacity-90 active:scale-95"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>Crear y Abrir en Visor Studio</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
