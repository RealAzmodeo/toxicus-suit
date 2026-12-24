import fs from 'fs';
import path from 'path';

/**
 * Categorization definitions for Toxicus Suite
 */
export const CATEGORIES = {
  Images: ['.jpg', '.jpeg', '.png', '.gif', '.webp', '.svg', '.bmp', '.tiff', '.heic', '.avif'],
  Audio: ['.mp3', '.wav', '.flac', '.ogg', '.m4a', '.wma', '.aac', '.opus'],
  Videos: ['.mp4', '.mkv', '.avi', '.mov', '.wmv', '.flv', '.webm'],
  Documents: ['.pdf', '.docx', '.doc', '.xlsx', '.xls', '.pptx', '.ppt', '.txt', '.csv', '.md', '.epub', '.rtf'],
  Archives: ['.zip', '.rar', '.tar', '.gz', '.7z', '.iso', '.dmg'],
  Code: ['.js', '.jsx', '.ts', '.tsx', '.py', '.html', '.css', '.json', '.cpp', '.c', '.h', '.cs', '.go', '.rs', '.sh', '.bat', '.ps1']
};

export const getCategory = (ext) => {
  const extLower = (ext || '').toLowerCase();
  for (const [cat, extList] of Object.entries(CATEGORIES)) {
    if (extList.includes(extLower)) return cat;
  }
  return 'Other';
};

/**
 * Safe Windows Rename with automatic retry on locked files (EBUSY / EPERM)
 * and atomic fallback (copy + unlink).
 */
export async function safeWindowsRename(src, dest, maxRetries = 5, delayMs = 150) {
  const destDir = path.dirname(dest);
  if (!fs.existsSync(destDir)) {
    fs.mkdirSync(destDir, { recursive: true });
  }

  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      await fs.promises.rename(src, dest);
      return true;
    } catch (err) {
      if ((err.code === 'EBUSY' || err.code === 'EPERM' || err.code === 'EACCES') && attempt < maxRetries) {
        await new Promise(r => setTimeout(r, delayMs * attempt));
        continue;
      }
      try {
        await fs.promises.copyFile(src, dest);
        await new Promise(r => setTimeout(r, 100));
        await fs.promises.unlink(src).catch(() => {});
        return true;
      } catch (copyErr) {
        if (attempt === maxRetries) throw err;
        await new Promise(r => setTimeout(r, delayMs * attempt));
      }
    }
  }
  return false;
}

/**
 * Scan directory recursively with categorization
 */
export async function scanDirectorySafe(dir, rootDir, isRecursive = true, fileList = []) {
  let entries = [];
  try {
    entries = await fs.promises.readdir(dir, { withFileTypes: true });
  } catch (err) {
    return fileList;
  }

  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);

    if (entry.isDirectory()) {
      if (isRecursive && !entry.name.startsWith('.') && entry.name !== '.originals' && entry.name !== 'compressed' && entry.name !== 'node_modules') {
        await scanDirectorySafe(fullPath, rootDir, isRecursive, fileList);
      }
    } else {
      const ext = path.extname(entry.name).toLowerCase();
      try {
        const stats = await fs.promises.stat(fullPath);
        const relativePath = path.relative(rootDir, fullPath).replace(/\\/g, '/');
        const category = getCategory(ext);

        fileList.push({
          name: relativePath,
          fileName: entry.name,
          baseName: path.parse(entry.name).name,
          ext: ext,
          size: stats.size,
          modified: stats.mtime.toISOString(),
          birthtime: stats.birthtime.toISOString(),
          category: category,
          absolutePath: fullPath.replace(/\\/g, '/'),
          isImage: CATEGORIES.Images.includes(ext)
        });
      } catch (e) {}
    }
  }
  return fileList;
}
