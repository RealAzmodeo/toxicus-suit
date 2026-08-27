import { parentPort, workerData } from 'node:worker_threads';
import fs from 'fs';
import path from 'path';
import sharp from 'sharp';

// Helper: Extract PNG tEXt / iTXt chunks (ComfyUI prompt, workflow, SD parameters)
function extractPngTextChunks(buf) {
  if (!buf || !Buffer.isBuffer(buf) || buf.length < 8) return [];
  if (buf.toString('hex', 0, 8) !== '89504e470d0a1a0a') return [];

  const chunks = [];
  let offset = 8;

  while (offset + 12 <= buf.length) {
    const chunkLength = buf.readUInt32BE(offset);
    const chunkType = buf.toString('ascii', offset + 4, offset + 8);
    const totalChunkSize = 12 + chunkLength; // 4 len + 4 type + data + 4 crc

    if (offset + totalChunkSize > buf.length) break;

    if (chunkType === 'tEXt' || chunkType === 'iTXt' || chunkType === 'zTXt') {
      const dataBuf = buf.subarray(offset + 8, offset + 8 + chunkLength);
      let keywordEnd = 0;
      while (keywordEnd < dataBuf.length && dataBuf[keywordEnd] !== 0) {
        keywordEnd++;
      }
      const keyword = dataBuf.toString('ascii', 0, keywordEnd);
      // Keep ComfyUI, Automatic1111, and AI generation metadata
      if (['prompt', 'workflow', 'parameters', 'Comment', 'Software'].includes(keyword)) {
        chunks.push(Buffer.from(buf.subarray(offset, offset + totalChunkSize)));
      }
    }

    if (chunkType === 'IEND') break;
    offset += totalChunkSize;
  }

  return chunks;
}

// Helper: Inject PNG text chunks right before IEND chunk
function injectPngTextChunks(pngBuf, chunks) {
  if (!chunks || chunks.length === 0) return pngBuf;
  if (!Buffer.isBuffer(pngBuf) || pngBuf.length < 12) return pngBuf;
  if (pngBuf.toString('hex', 0, 8) !== '89504e470d0a1a0a') return pngBuf;

  let iendPos = pngBuf.length - 12;
  while (iendPos >= 8) {
    if (pngBuf.toString('ascii', iendPos + 4, iendPos + 8) === 'IEND') {
      break;
    }
    iendPos--;
  }

  if (iendPos < 8) iendPos = pngBuf.length - 12;

  const beforeIend = pngBuf.subarray(0, iendPos);
  const iendChunk = pngBuf.subarray(iendPos);

  return Buffer.concat([beforeIend, ...chunks, iendChunk]);
}

// Helper: Strip GPS tags from raw EXIF buffer
function stripGpsFromExif(exifBuffer) {
  if (!exifBuffer || !Buffer.isBuffer(exifBuffer) || exifBuffer.length < 14) return exifBuffer;
  try {
    const buf = Buffer.from(exifBuffer);
    let tiffOffset = 0;
    if (buf.toString('ascii', 0, 4) === 'Exif' && buf[4] === 0 && buf[5] === 0) {
      tiffOffset = 6;
    }
    const isLittleEndian = buf.toString('ascii', tiffOffset, tiffOffset + 2) === 'II';
    const isBigEndian = buf.toString('ascii', tiffOffset, tiffOffset + 2) === 'MM';
    if (!isLittleEndian && !isBigEndian) return buf;

    const readU16 = (off) => isLittleEndian ? buf.readUInt16LE(off) : buf.readUInt16BE(off);
    const readU32 = (off) => isLittleEndian ? buf.readUInt32LE(off) : buf.readUInt32BE(off);

    const ifd0Offset = tiffOffset + readU32(tiffOffset + 4);
    if (ifd0Offset >= buf.length - 2) return buf;

    const numEntries = readU16(ifd0Offset);
    let entryOffset = ifd0Offset + 2;

    for (let i = 0; i < numEntries; i++) {
      if (entryOffset + 12 > buf.length) break;
      const tag = readU16(entryOffset);
      if (tag === 0x8825) { // GPS Info IFD
        buf.fill(0, entryOffset, entryOffset + 12);
      }
      entryOffset += 12;
    }
    return buf;
  } catch (e) {
    return exifBuffer;
  }
}

async function compressImage(data) {
  const { relativeName, resolvedDir, outputDir, backupDir, settings, perFileOverride } = data;
  const srcPath = path.join(resolvedDir, relativeName);

  if (!fs.existsSync(srcPath)) {
    return { name: relativeName, success: false, error: 'File not found' };
  }

  const parsed = path.parse(relativeName);
  const originalExt = parsed.ext.toLowerCase();
  const originalStat = await fs.promises.stat(srcPath);

  // Backup handling
  let backupPath = null;
  if (backupDir) {
    backupPath = path.join(backupDir, relativeName);
    fs.mkdirSync(path.dirname(backupPath), { recursive: true });
    if (!fs.existsSync(backupPath)) {
      await fs.promises.copyFile(srcPath, backupPath);
    }
  }

  // ComfyUI / AI PNG chunk extraction
  let extractedPngChunks = [];
  const shouldPreserveComfy = settings.preserveComfyMetadata !== false;
  if (originalExt === '.png' && shouldPreserveComfy) {
    try {
      const srcBuf = fs.readFileSync(srcPath);
      extractedPngChunks = extractPngTextChunks(srcBuf);
    } catch (err) {}
  }

  // Format mapping
  let targetFormat = settings.format; // 'original', 'jpg', 'jpeg', 'png', 'webp', 'avif'
  if (targetFormat === 'jpg') targetFormat = 'jpeg';
  if (targetFormat === 'original') {
    if (['.jpg', '.jpeg'].includes(originalExt)) targetFormat = 'jpeg';
    else if (originalExt === '.png') targetFormat = 'png';
    else if (originalExt === '.webp') targetFormat = 'webp';
    else if (originalExt === '.avif') targetFormat = 'avif';
    else targetFormat = null;
  }

  const targetExt = targetFormat ? `.${targetFormat === 'jpeg' ? 'jpg' : targetFormat}` : originalExt;

  let destPath;
  if (settings.saveLocation === 'newFolder') {
    const destSubDir = path.join(outputDir, parsed.dir);
    fs.mkdirSync(destSubDir, { recursive: true });
    destPath = path.join(destSubDir, `${parsed.name}${targetExt}`);
  } else {
    destPath = path.join(resolvedDir, parsed.dir, `${parsed.name}${targetExt}`);
  }

  // SVG Fallback
  if (originalExt === '.svg') {
    if (settings.saveLocation === 'newFolder') {
      fs.mkdirSync(path.dirname(destPath), { recursive: true });
      await fs.promises.copyFile(srcPath, destPath);
    }
    return {
      name: relativeName,
      outName: path.join(parsed.dir, `${parsed.name}${targetExt}`).replace(/\\/g, '/'),
      success: true,
      originalSize: originalStat.size,
      compressedSize: originalStat.size,
      savedBytes: 0,
      outputPath: destPath,
      backupPath: backupPath,
      dimensions: { width: null, height: null }
    };
  }

  // Sharp Pipeline
  let pipeline = sharp(srcPath);

  const metaMode = settings.metadataMode || (settings.preserveMetadata ? 'all' : 'none');
  if (metaMode === 'all') {
    pipeline = pipeline.withMetadata();
  } else if (metaMode === 'strip_gps') {
    try {
      const srcMeta = await sharp(srcPath).metadata();
      const cleanedExif = srcMeta.exif ? stripGpsFromExif(srcMeta.exif) : undefined;
      pipeline = pipeline.withMetadata({ exif: cleanedExif });
    } catch (e) {
      pipeline = pipeline.withMetadata();
    }
  }

  const isOverrideActive = perFileOverride && perFileOverride.enabled;

  if (isOverrideActive || (settings.resize && settings.resize.enabled)) {
    const effectiveFit = isOverrideActive && perFileOverride.fit ? perFileOverride.fit : (settings.resize?.fit || 'inside');
    const effectiveAnchor = isOverrideActive && perFileOverride.anchor ? perFileOverride.anchor : (settings.resize?.anchor || 'center');
    const effectiveBackground = isOverrideActive && perFileOverride.background ? perFileOverride.background : (settings.resize?.background || '#ffffff');
    const effectiveWidth = isOverrideActive && perFileOverride.width > 0 ? perFileOverride.width : (settings.resize?.width || 1920);
    const effectiveHeight = isOverrideActive && perFileOverride.height > 0 ? perFileOverride.height : (settings.resize?.height || 1080);
    const resizeType = isOverrideActive ? 'dimensions' : settings.resize?.type;

    let positionVal = effectiveAnchor;
    if (effectiveAnchor === 'attention') {
      positionVal = sharp.strategy.attention;
    } else if (effectiveAnchor === 'entropy') {
      positionVal = sharp.strategy.entropy;
    }

    if (resizeType === 'percent' && settings.resize.percent > 0 && settings.resize.percent < 100) {
      const meta = await pipeline.metadata();
      if (meta.width && meta.height) {
        const targetWidth = Math.round(meta.width * (settings.resize.percent / 100));
        const targetHeight = Math.round(meta.height * (settings.resize.percent / 100));
        pipeline = pipeline.resize(targetWidth, targetHeight);
      }
    } else if (effectiveWidth > 0 || effectiveHeight > 0 || isOverrideActive) {
      pipeline = pipeline.resize({
        width: effectiveWidth > 0 ? effectiveWidth : null,
        height: effectiveHeight > 0 ? effectiveHeight : null,
        fit: effectiveFit,
        position: effectiveFit === 'cover' ? positionVal : undefined,
        background: effectiveFit === 'contain' ? effectiveBackground : undefined
      });
    }
  }

  // Compression format options
  const isLossy = settings.compressionType === 'lossy';
  const qualityVal = settings.quality || 80;

  if (targetFormat === 'jpeg') {
    pipeline = pipeline.jpeg({ quality: isLossy ? qualityVal : 100, mozjpeg: true, progressive: true, force: true });
  } else if (targetFormat === 'png') {
    // If preserving ComfyUI metadata, avoid palette quantization as palette strips custom text chunks
    const usePalette = isLossy && extractedPngChunks.length === 0;
    pipeline = pipeline.png({ quality: isLossy ? qualityVal : 100, palette: usePalette, compressionLevel: 9, force: true });
  } else if (targetFormat === 'webp') {
    pipeline = pipeline.webp({ quality: isLossy ? qualityVal : 100, lossless: !isLossy, force: true });
  } else if (targetFormat === 'avif') {
    pipeline = pipeline.avif({ quality: isLossy ? qualityVal : 100, lossless: !isLossy, force: true });
  }

  // Process to buffer first to inject PNG text chunks if needed
  let outputBuf = await pipeline.toBuffer();

  if (targetExt === '.png' && extractedPngChunks.length > 0) {
    outputBuf = injectPngTextChunks(outputBuf, extractedPngChunks);
  }

  // Temp output
  const tempName = `${parsed.name}.tmp-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
  const tempPath = path.join(path.dirname(destPath), tempName);
  fs.mkdirSync(path.dirname(tempPath), { recursive: true });

  await fs.promises.writeFile(tempPath, outputBuf);

  if (settings.saveLocation === 'overwrite') {
    if (destPath !== srcPath && fs.existsSync(srcPath)) {
      await fs.promises.unlink(srcPath);
    }
    await fs.promises.rename(tempPath, destPath);
  } else {
    if (fs.existsSync(destPath)) {
      await fs.promises.unlink(destPath);
    }
    await fs.promises.rename(tempPath, destPath);
  }

  const compressedStat = await fs.promises.stat(destPath);
  let finalMetadata = { width: null, height: null };
  try {
    finalMetadata = await sharp(destPath).metadata();
  } catch (e) {}

  const saved = originalStat.size - compressedStat.size;

  return {
    name: relativeName,
    outName: path.join(parsed.dir, `${parsed.name}${targetExt}`).replace(/\\/g, '/'),
    success: true,
    originalSize: originalStat.size,
    compressedSize: compressedStat.size,
    savedBytes: saved,
    outputPath: destPath,
    backupPath: backupPath,
    dimensions: { width: finalMetadata.width, height: finalMetadata.height },
    operationRecord: {
      originalName: relativeName,
      compressedName: path.join(parsed.dir, `${parsed.name}${targetExt}`).replace(/\\/g, '/'),
      originalPath: srcPath,
      compressedPath: destPath,
      originalSize: originalStat.size,
      compressedSize: compressedStat.size
    }
  };
}

(async () => {
  try {
    const result = await compressImage(workerData);
    parentPort.postMessage({ success: true, result });
  } catch (err) {
    parentPort.postMessage({ success: false, error: err.message, name: workerData.relativeName });
  }
})();
