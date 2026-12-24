import fs from 'fs';
import path from 'path';
import os from 'os';

export const HISTORY_FILE = path.join(os.homedir(), '.gemini', 'antigravity', 'toxicus-suite-history.json');
export const PRESETS_FILE = path.join(os.homedir(), '.gemini', 'antigravity', 'toxicus-suite-presets.json');

export const readJsonFile = (filePath) => {
  try {
    if (fs.existsSync(filePath)) {
      const data = fs.readFileSync(filePath, 'utf8');
      return JSON.parse(data || '[]');
    }
  } catch (error) {
    console.error(`Error reading ${filePath}:`, error);
  }
  return [];
};

export const writeJsonFile = (filePath, content) => {
  try {
    const dir = path.dirname(filePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(filePath, JSON.stringify(content, null, 2), 'utf8');
  } catch (error) {
    console.error(`Error writing ${filePath}:`, error);
  }
};

export const addHistoryRecord = (record) => {
  const history = readJsonFile(HISTORY_FILE);
  const fullRecord = {
    id: record.id || `hist_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
    appName: record.appName || 'Toxicus Suite',
    type: record.type,
    timestamp: new Date().toISOString(),
    directory: record.directory,
    operations: record.operations || [],
    settings: record.settings || {},
    undone: false,
    ...record
  };
  history.unshift(fullRecord);
  writeJsonFile(HISTORY_FILE, history);
  return fullRecord;
};

export const getHistory = () => {
  return readJsonFile(HISTORY_FILE);
};

export const undoHistoryRecord = async (historyId) => {
  const history = readJsonFile(HISTORY_FILE);
  const recordIndex = history.findIndex(r => r.id === historyId);
  if (recordIndex === -1) throw new Error('Record not found');

  const record = history[recordIndex];
  if (record.undone) throw new Error('Operation already undone');

  if (record.type === 'rename') {
    const resolvedDir = path.resolve(record.directory);
    for (const op of record.operations) {
      const currentPath = path.join(resolvedDir, op.newName);
      const tempName = `${op.newName}.tmp-undo-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
      const tempPath = path.join(resolvedDir, tempName);
      const originalPath = path.join(resolvedDir, op.oldName);

      if (fs.existsSync(currentPath)) {
        await fs.promises.rename(currentPath, tempPath);
        await fs.promises.rename(tempPath, originalPath);
      }
    }
  } else if (record.type === 'compress') {
    const resolvedDir = path.resolve(record.directory);
    for (const op of record.operations) {
      if (record.settings?.saveLocation === 'newFolder') {
        if (fs.existsSync(op.compressedPath)) await fs.promises.unlink(op.compressedPath);
      } else {
        const backupPath = path.join(resolvedDir, '.originals', op.originalName);
        if (fs.existsSync(backupPath)) {
          if (op.originalPath !== op.compressedPath && fs.existsSync(op.compressedPath)) {
            await fs.promises.unlink(op.compressedPath);
          }
          await fs.promises.copyFile(backupPath, op.originalPath);
        }
      }
    }
  } else if (record.type === 'sort') {
    for (const op of record.operations) {
      if (fs.existsSync(op.target)) {
        if (record.mode === 'move') {
          fs.mkdirSync(path.dirname(op.source), { recursive: true });
          fs.renameSync(op.target, op.source);
        } else {
          fs.unlinkSync(op.target);
        }
      }
    }
  }

  record.undone = true;
  history[recordIndex] = record;
  writeJsonFile(HISTORY_FILE, history);
  return record;
};
