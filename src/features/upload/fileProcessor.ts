import JSZip from 'jszip';
import { parseLogContent } from '../parser/LogNormalizer';
import type { ParseResult } from '../parser/LogNormalizer';

// All accepted extensions
export const ACCEPTED_EXTENSIONS = new Set([
  'log', 'txt', 'json', 'jsonl', 'ndjson', 'csv',
  'out', 'err', 'trace', 'debug', 'syslog',
  'access', 'error', 'combined',
]);

export const ACCEPTED_MIME_TYPES = [
  'text/plain',
  'text/csv',
  'application/json',
  'application/x-ndjson',
  'application/zip',
  'application/x-zip-compressed',
  'application/octet-stream',
];

export function isAcceptedFile(file: File): boolean {
  const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
  const isZip = file.type === 'application/zip' || file.type === 'application/x-zip-compressed' || ext === 'zip';
  return isZip || ACCEPTED_EXTENSIONS.has(ext) || file.type.startsWith('text/');
}

export interface FileParseResult extends ParseResult {
  fileName: string;
}

async function readFileText(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(new Error(`Failed to read ${file.name}`));
    reader.readAsText(file, 'utf-8');
  });
}

export async function processFile(
  file: File,
  onProgress?: (pct: number) => void
): Promise<FileParseResult[]> {
  const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
  const isZip = ext === 'zip' || file.type.includes('zip');

  if (isZip) {
    return processZip(file, onProgress);
  }

  onProgress?.(30);
  const content = await readFileText(file);
  onProgress?.(70);
  const result = parseLogContent(content, file.name);
  onProgress?.(100);
  return [{ ...result, fileName: file.name }];
}

async function processZip(
  file: File,
  onProgress?: (pct: number) => void
): Promise<FileParseResult[]> {
  const buffer = await file.arrayBuffer();
  const zip = await JSZip.loadAsync(buffer);

  const entries = Object.entries(zip.files).filter(([name, f]) => {
    if (f.dir) return false;
    const ext = name.split('.').pop()?.toLowerCase() ?? '';
    return ACCEPTED_EXTENSIONS.has(ext) || name.includes('log') || name.includes('error');
  });

  const results: FileParseResult[] = [];
  let done = 0;

  for (const [name, zipEntry] of entries) {
    try {
      const content = await zipEntry.async('text');
      const result = parseLogContent(content, name);
      results.push({ ...result, fileName: name });
    } catch {
      // skip unreadable files
    }
    done++;
    onProgress?.(Math.round((done / entries.length) * 100));
  }

  return results;
}
