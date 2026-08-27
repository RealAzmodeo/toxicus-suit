import fs from 'fs';
import path from 'path';
import os from 'os';

export const BRAIN_FILE = path.join(os.homedir(), '.gemini', 'antigravity', 'toxicus-brain-wiki.json');

export function readBrainData() {
  try {
    if (fs.existsSync(BRAIN_FILE)) {
      const content = fs.readFileSync(BRAIN_FILE, 'utf8');
      return JSON.parse(content);
    }
  } catch (err) {
    console.error('Error reading Toxicus Brain Wiki database:', err);
  }
  return { articles: [], tags: ['Web Scrapes', 'IA Resources', 'Design Assets', 'Documents'] };
}

export function writeBrainData(data) {
  try {
    fs.mkdirSync(path.dirname(BRAIN_FILE), { recursive: true });
    fs.writeFileSync(BRAIN_FILE, JSON.stringify(data, null, 2), 'utf8');
    return true;
  } catch (err) {
    console.error('Error writing Toxicus Brain Wiki database:', err);
    return false;
  }
}

/**
 * Add or update an article in the Toxicus Brain Wiki
 */
export function indexArticleToBrain(articleData) {
  const db = readBrainData();
  const id = articleData.id || `wiki_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;

  const existingIdx = db.articles.findIndex(a => a.id === id || (a.sourceUrl && a.sourceUrl === articleData.sourceUrl));

  const entry = {
    id,
    title: articleData.title || 'Untitled Article',
    sourceUrl: articleData.sourceUrl || '',
    domain: articleData.sourceUrl ? new URL(articleData.sourceUrl).hostname : 'Local',
    author: articleData.author || 'Anonymous',
    description: articleData.description || '',
    summary: articleData.summary || '',
    notes: articleData.notes || '',
    tags: articleData.tags || ['Web Scrapes'],
    directory: articleData.directory || '',
    assets: articleData.assets || [],
    createdAt: articleData.createdAt || new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };

  if (existingIdx !== -1) {
    // Preserve existing user notes if updating from a new scrape
    entry.notes = db.articles[existingIdx].notes || entry.notes;
    db.articles[existingIdx] = entry;
  } else {
    db.articles.unshift(entry);
  }

  writeBrainData(db);
  return entry;
}

/**
 * Save user Markdown notes on an article
 */
export function saveBrainNotes(articleId, notes) {
  const db = readBrainData();
  const article = db.articles.find(a => a.id === articleId);
  if (!article) return { success: false, error: 'Article not found' };

  article.notes = notes;
  article.updatedAt = new Date().toISOString();
  writeBrainData(db);
  return { success: true, article };
}

/**
 * Delete an article from the wiki
 */
export function deleteBrainArticle(articleId) {
  const db = readBrainData();
  db.articles = db.articles.filter(a => a.id !== articleId);
  writeBrainData(db);
  return { success: true };
}

/**
 * Search across titles, summaries, notes and tags
 */
export function searchBrain(query) {
  const db = readBrainData();
  if (!query || query.trim() === '') return db.articles;

  const q = query.toLowerCase().trim();
  return db.articles.filter(a => {
    return (a.title && a.title.toLowerCase().includes(q)) ||
           (a.summary && a.summary.toLowerCase().includes(q)) ||
           (a.notes && a.notes.toLowerCase().includes(q)) ||
           (a.domain && a.domain.toLowerCase().includes(q)) ||
           (a.tags && a.tags.some(t => t.toLowerCase().includes(q))) ||
           (a.assets && a.assets.some(as => as.filename && as.filename.toLowerCase().includes(q)));
  });
}
