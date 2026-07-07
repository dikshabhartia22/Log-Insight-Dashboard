import { nanoid } from 'nanoid';
import { parse as dateFnsParse } from 'date-fns';
import type { ParsedLogEntry, LogFormat, Severity } from '@/types/log.types';
import { detectFormat, getPatternForFormat, inferSeverity } from './PatternRegistry';

// ─── Timestamp Parsing ────────────────────────────────────────────────────────

function parseTimestamp(raw: string, formats: string[]): number | null {
  // Try ISO 8601 first (fastest)
  const iso = Date.parse(raw);
  if (!isNaN(iso)) return iso;

  for (const fmt of formats) {
    try {
      const parsed = dateFnsParse(raw.trim(), fmt, new Date());
      if (!isNaN(parsed.getTime())) return parsed.getTime();
    } catch {
      // continue
    }
  }
  return null;
}

// ─── JSON Log Parser ──────────────────────────────────────────────────────────

function parseJsonLine(raw: string, sourceFile: string, lineNumber: number): ParsedLogEntry | null {
  try {
    const obj = JSON.parse(raw) as Record<string, unknown>;

    const message =
      (obj['msg'] ?? obj['message'] ?? obj['log'] ?? obj['text'] ?? obj['event'] ?? raw) as string;

    const severityRaw =
      (obj['level'] ?? obj['severity'] ?? obj['lvl'] ?? obj['log.level'] ?? '') as string;

    const severityMap: Record<string, Severity> = {
      fatal: 'critical',
      critical: 'critical',
      error: 'high',
      err: 'high',
      warn: 'medium',
      warning: 'medium',
      info: 'info',
      information: 'info',
      debug: 'low',
      trace: 'low',
      verbose: 'low',
    };

    const severity: Severity = severityMap[String(severityRaw).toLowerCase()] ?? inferSeverity(message);

    const tsRaw =
      (obj['timestamp'] ?? obj['time'] ?? obj['ts'] ?? obj['@timestamp'] ?? obj['datetime'] ?? '') as string;

    const timestamp = tsRaw ? parseTimestamp(String(tsRaw), []) : null;

    return {
      id: nanoid(),
      raw,
      format: 'json',
      timestamp,
      date: timestamp ? new Date(timestamp).toISOString() : null,
      severity,
      message: String(message),
      sourceFile,
      lineNumber,
      fields: Object.fromEntries(
        Object.entries(obj)
          .filter(([, v]) => typeof v !== 'object')
          .map(([k, v]) => [k, String(v)])
      ),
      patternId: 'json',
    };
  } catch {
    return null;
  }
}

// ─── Main Normalizer ──────────────────────────────────────────────────────────

export function normalizeLine(
  raw: string,
  format: LogFormat,
  sourceFile: string,
  lineNumber: number
): ParsedLogEntry | null {
  const trimmed = raw.trim();
  if (!trimmed || trimmed.startsWith('#')) return null;

  // JSON formats get special treatment
  if (format === 'json' || format === 'json-lines') {
    return parseJsonLine(trimmed, sourceFile, lineNumber);
  }

  const pattern = getPatternForFormat(format);

  // Extract severity
  let severity: Severity = 'info';
  for (const { pattern: p, severity: s } of pattern.severityMap) {
    if (p.test(trimmed)) {
      severity = s;
      break;
    }
  }

  // Extract timestamp
  let timestamp: number | null = null;
  if (pattern.timestampRegex) {
    const m = trimmed.match(pattern.timestampRegex);
    if (m?.[1]) {
      timestamp = parseTimestamp(m[1], pattern.timestampFormats);
    }
  }

  // Extract message
  let message = trimmed;
  if (pattern.messageRegex) {
    const m = trimmed.match(pattern.messageRegex);
    if (m?.[1]) message = m[1];
  }

  return {
    id: nanoid(),
    raw: trimmed,
    format,
    timestamp,
    date: timestamp ? new Date(timestamp).toISOString() : null,
    severity,
    message,
    sourceFile,
    lineNumber,
    patternId: pattern.id,
  };
}

// ─── File Parser ──────────────────────────────────────────────────────────────

export interface ParseResult {
  entries: ParsedLogEntry[];
  detectedFormat: LogFormat;
  lineCount: number;
  parsedCount: number;
  errorCount: number;
}

export function parseLogContent(content: string, fileName: string): ParseResult {
  const lines = content.split('\n');
  const format = detectFormat(lines);

  const entries: ParsedLogEntry[] = [];
  let errorCount = 0;

  // Python tracebacks and Java exceptions are multi-line — group them
  const isMultiline = format === 'python-traceback' || format === 'java-exception' || format === 'node-error' || format === 'go-panic';

  if (isMultiline) {
    // Collect into blocks
    const blocks: string[] = [];
    let current = '';
    for (const line of lines) {
      if (line.trim() === '') {
        if (current.trim()) {
          blocks.push(current.trim());
          current = '';
        }
      } else {
        current += (current ? '\n' : '') + line;
      }
    }
    if (current.trim()) blocks.push(current.trim());

    for (let i = 0; i < blocks.length; i++) {
      const entry = normalizeLine(blocks[i], format, fileName, i + 1);
      if (entry) {
        // Attach full block as stack trace if multiline
        const blockLines = blocks[i].split('\n');
        if (blockLines.length > 1) {
          entry.stackTrace = blockLines.slice(1);
        }
        entries.push(entry);
        if (entry.severity === 'high' || entry.severity === 'critical') errorCount++;
      }
    }
  } else {
    for (let i = 0; i < lines.length; i++) {
      const entry = normalizeLine(lines[i], format, fileName, i + 1);
      if (entry) {
        entries.push(entry);
        if (entry.severity === 'high' || entry.severity === 'critical') errorCount++;
      }
    }
  }

  return {
    entries,
    detectedFormat: format,
    lineCount: lines.length,
    parsedCount: entries.length,
    errorCount,
  };
}
