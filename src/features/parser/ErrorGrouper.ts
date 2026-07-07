import { nanoid } from 'nanoid';
import type { ParsedLogEntry, ErrorGroup, Severity } from '@/types/log.types';

// ─── Levenshtein Distance ─────────────────────────────────────────────────────

function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  // Use flat typed array for performance
  const dp = new Uint16Array((m + 1) * (n + 1));
  for (let i = 0; i <= m; i++) dp[i * (n + 1)] = i;
  for (let j = 0; j <= n; j++) dp[j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      dp[i * (n + 1) + j] =
        a[i - 1] === b[j - 1]
          ? dp[(i - 1) * (n + 1) + (j - 1)]
          : 1 + Math.min(dp[(i - 1) * (n + 1) + j], dp[i * (n + 1) + (j - 1)], dp[(i - 1) * (n + 1) + (j - 1)]);
    }
  }
  return dp[m * (n + 1) + n];
}

function similarity(a: string, b: string): number {
  const maxLen = Math.max(a.length, b.length);
  if (maxLen === 0) return 1;
  return 1 - levenshtein(a, b) / maxLen;
}

// ─── Template Normalization ───────────────────────────────────────────────────

const VARIABLE_PATTERNS: [RegExp, string][] = [
  [/\b\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}\b/g, '<IP>'],
  [/\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi, '<UUID>'],
  [/\b[0-9a-f]{24}\b/gi, '<OBJECTID>'],
  [/\b\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z?\b/g, '<TIMESTAMP>'],
  [/\b\d{4}-\d{2}-\d{2}\b/g, '<DATE>'],
  [/\b\d{2}:\d{2}:\d{2}(?:\.\d+)?\b/g, '<TIME>'],
  [/'[^']{0,100}'/g, "'<STR>'"],
  [/"[^"]{0,100}"/g, '"<STR>"'],
  [/\b0x[0-9a-f]+\b/gi, '<HEX>'],
  [/\b\d{5,}\b/g, '<NUM>'],          // large numbers (port, pid, etc.)
  [/\bline \d+\b/gi, 'line <NUM>'],
  [/:\d+\)/g, ':<NUM>)'],            // :123)
  [/\/[a-z0-9_\-./]+\/\d+[a-z0-9_\-./]*/gi, '<PATH>'], // paths with IDs
];

export function normalizeTemplate(message: string): string {
  let t = message.slice(0, 300); // cap length
  for (const [pattern, replacement] of VARIABLE_PATTERNS) {
    t = t.replace(pattern, replacement);
  }
  return t.trim();
}

// ─── Error Grouper ────────────────────────────────────────────────────────────

const SIMILARITY_THRESHOLD = 0.72;

export function groupErrors(entries: ParsedLogEntry[]): ErrorGroup[] {
  // Only group entries that are errors/warnings
  const interestingEntries = entries.filter(
    (e) => e.severity === 'critical' || e.severity === 'high' || e.severity === 'medium'
  );
  const infoEntries = entries.filter((e) => e.severity === 'low' || e.severity === 'info');

  const groups: ErrorGroup[] = [];
  const templates: string[] = [];

  for (const entry of interestingEntries) {
    const template = normalizeTemplate(entry.message);
    let matched = false;

    for (let i = 0; i < groups.length; i++) {
      const sim = similarity(template, templates[i]);
      if (sim >= SIMILARITY_THRESHOLD) {
        groups[i].entries.push(entry);
        groups[i].count++;
        // Update severity to highest
        if (severityRank(entry.severity) > severityRank(groups[i].severity)) {
          groups[i].severity = entry.severity;
        }
        // Update timestamps
        if (entry.timestamp !== null) {
          if (groups[i].firstSeen === null || entry.timestamp < groups[i].firstSeen!) {
            groups[i].firstSeen = entry.timestamp;
          }
          if (groups[i].lastSeen === null || entry.timestamp > groups[i].lastSeen!) {
            groups[i].lastSeen = entry.timestamp;
          }
        }
        // Track source files
        if (!groups[i].sourceFiles.includes(entry.sourceFile)) {
          groups[i].sourceFiles.push(entry.sourceFile);
        }
        matched = true;
        break;
      }
    }

    if (!matched) {
      const timestamps = entry.timestamp ? [entry.timestamp] : [];
      groups.push({
        id: nanoid(),
        template,
        title: truncateTitle(entry.message, 80),
        entries: [entry],
        severity: entry.severity,
        count: 1,
        firstSeen: entry.timestamp,
        lastSeen: entry.timestamp,
        sourceFiles: [entry.sourceFile],
      });
      templates.push(template);
    }
  }

  // Add a single "Info & Debug" group if there are info entries
  if (infoEntries.length > 0) {
    groups.push({
      id: nanoid(),
      template: '<info-entries>',
      title: `${infoEntries.length} informational entries`,
      entries: infoEntries,
      severity: 'info',
      count: infoEntries.length,
      firstSeen: infoEntries.find((e) => e.timestamp !== null)?.timestamp ?? null,
      lastSeen: infoEntries.findLast((e) => e.timestamp !== null)?.timestamp ?? null,
      sourceFiles: [...new Set(infoEntries.map((e) => e.sourceFile))],
    });
  }

  // Sort by severity desc, then count desc
  return groups.sort((a, b) => {
    const sd = severityRank(b.severity) - severityRank(a.severity);
    return sd !== 0 ? sd : b.count - a.count;
  });
}

function severityRank(s: Severity): number {
  return { critical: 4, high: 3, medium: 2, low: 1, info: 0 }[s];
}

function truncateTitle(msg: string, maxLen: number): string {
  const first = msg.split('\n')[0].trim();
  return first.length > maxLen ? first.slice(0, maxLen - 1) + '…' : first;
}
