import type { Severity, LogFormat } from '@/types/log.types';

export interface PatternDef {
  id: string;
  format: LogFormat;
  /** Regex to detect this format from a raw line */
  detect: RegExp;
  /** Severity override regex map — checked in order */
  severityMap: { pattern: RegExp; severity: Severity }[];
  /** Timestamp capture group (group 1) */
  timestampRegex: RegExp | null;
  /** Known timestamp formats for parsing */
  timestampFormats: string[];
  /** Message capture regex (group 1) */
  messageRegex: RegExp | null;
}

// ─── Severity Helpers ─────────────────────────────────────────────────────────

const SEVERITY_KEYWORD_MAP: { pattern: RegExp; severity: Severity }[] = [
  { pattern: /\b(CRITICAL|FATAL|EMERG|ALERT|PANIC)\b/i, severity: 'critical' },
  { pattern: /\b(ERROR|ERR|SEVERE|FAILURE|FAILED)\b/i, severity: 'high' },
  { pattern: /\b(WARN|WARNING|DEPRECATED)\b/i, severity: 'medium' },
  { pattern: /\b(DEBUG|TRACE|VERBOSE)\b/i, severity: 'low' },
  { pattern: /\b(INFO|NOTICE|ACCESS)\b/i, severity: 'info' },
];

export function inferSeverity(line: string): Severity {
  for (const { pattern, severity } of SEVERITY_KEYWORD_MAP) {
    if (pattern.test(line)) return severity;
  }
  return 'info';
}

// ─── Pattern Registry ─────────────────────────────────────────────────────────

export const PATTERN_REGISTRY: PatternDef[] = [
  // Apache Access Log
  {
    id: 'apache-access',
    format: 'apache-access',
    detect: /^\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3} .+ \[.+\] "/,
    severityMap: [
      { pattern: /HTTP\/\d\.\d" [5]\d\d/, severity: 'high' },
      { pattern: /HTTP\/\d\.\d" [4]\d\d/, severity: 'medium' },
      { pattern: /HTTP\/\d\.\d" [2-3]\d\d/, severity: 'info' },
    ],
    timestampRegex: /\[(\d{2}\/\w+\/\d{4}:\d{2}:\d{2}:\d{2} [+-]\d{4})\]/,
    timestampFormats: ['dd/MMM/yyyy:HH:mm:ss xx'],
    messageRegex: /"([^"]+)"/,
  },

  // Apache Error Log
  {
    id: 'apache-error',
    format: 'apache-error',
    detect: /^\[(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun)/,
    severityMap: [
      { pattern: /\[crit\]|\[alert\]|\[emerg\]/i, severity: 'critical' },
      { pattern: /\[error\]/i, severity: 'high' },
      { pattern: /\[warn\]/i, severity: 'medium' },
      { pattern: /\[notice\]|\[info\]/i, severity: 'info' },
    ],
    timestampRegex: /\[(\w+ \w+ \d+ \d+:\d+:\d+(?:\.\d+)? \d+)\]/,
    timestampFormats: ['EEE MMM d HH:mm:ss yyyy'],
    messageRegex: /\] (.+)$/,
  },

  // Nginx Access Log
  {
    id: 'nginx',
    format: 'nginx',
    detect: /^\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3} - .+ \[.+\] ".*" \d{3} \d+/,
    severityMap: [
      { pattern: /" [5]\d\d /, severity: 'high' },
      { pattern: /" [4]\d\d /, severity: 'medium' },
      { pattern: /" [2-3]\d\d /, severity: 'info' },
    ],
    timestampRegex: /\[(\d{2}\/\w+\/\d{4}:\d{2}:\d{2}:\d{2} [+-]\d{4})\]/,
    timestampFormats: ['dd/MMM/yyyy:HH:mm:ss xx'],
    messageRegex: /"([^"]+)"/,
  },

  // JSON Log (single line)
  {
    id: 'json',
    format: 'json',
    detect: /^\s*\{.*\}\s*$/,
    severityMap: SEVERITY_KEYWORD_MAP,
    timestampRegex: null,
    timestampFormats: [],
    messageRegex: null,
  },

  // JSON Lines
  {
    id: 'json-lines',
    format: 'json-lines',
    detect: /^\{"(?:msg|message|log|text|event)":/,
    severityMap: SEVERITY_KEYWORD_MAP,
    timestampRegex: null,
    timestampFormats: [],
    messageRegex: null,
  },

  // Syslog (RFC 3164 / RFC 5424)
  {
    id: 'syslog',
    format: 'syslog',
    detect: /^(?:<\d+>)?(?:\w{3}\s+\d+\s+\d{2}:\d{2}:\d{2}|\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2})/,
    severityMap: [
      { pattern: /\bKERN\b|\bCRIT\b|\bEMERG\b|\bALERT\b/i, severity: 'critical' },
      { pattern: /\bERR\b|\bERROR\b/i, severity: 'high' },
      { pattern: /\bWARN\b|\bNOTICE\b/i, severity: 'medium' },
      { pattern: /\bDEBUG\b/i, severity: 'low' },
      { pattern: /./, severity: 'info' },
    ],
    timestampRegex: /^(?:<\d+>)?(\w{3}\s+\d+\s+\d{2}:\d{2}:\d{2})/,
    timestampFormats: ['MMM d HH:mm:ss'],
    messageRegex: /\S+:\s+(.+)$/,
  },

  // Windows Event Log
  {
    id: 'windows-event',
    format: 'windows-event',
    detect: /^(?:Error|Warning|Information|Critical|Verbose)\s+\d{1,2}\/\d{1,2}\/\d{4}/i,
    severityMap: [
      { pattern: /^Critical/i, severity: 'critical' },
      { pattern: /^Error/i, severity: 'high' },
      { pattern: /^Warning/i, severity: 'medium' },
      { pattern: /^Information/i, severity: 'info' },
    ],
    timestampRegex: /(\d{1,2}\/\d{1,2}\/\d{4}\s+\d{1,2}:\d{2}:\d{2}\s+(?:AM|PM))/i,
    timestampFormats: ['M/d/yyyy h:mm:ss aa'],
    messageRegex: /(?:AM|PM)\s+(.+)$/i,
  },

  // Docker / Container logs
  {
    id: 'docker',
    format: 'docker',
    detect: /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d+Z\s/,
    severityMap: SEVERITY_KEYWORD_MAP,
    timestampRegex: /^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d+Z)/,
    timestampFormats: ["yyyy-MM-dd'T'HH:mm:ss.SSSSSSZ"],
    messageRegex: /Z\s+(.+)$/,
  },

  // Kubernetes logs
  {
    id: 'kubernetes',
    format: 'kubernetes',
    detect: /^[IWEF]\d{4}\s+\d{2}:\d{2}:\d{2}\.\d+\s+\d+/,
    severityMap: [
      { pattern: /^[EF]/, severity: 'high' },
      { pattern: /^W/, severity: 'medium' },
      { pattern: /^I/, severity: 'info' },
    ],
    timestampRegex: /^[IWEF](\d{4}\s+\d{2}:\d{2}:\d{2}\.\d+)/,
    timestampFormats: ['MMdd HH:mm:ss.SSSSSS'],
    messageRegex: /\d+\s+\S+:\d+\]\s+(.+)$/,
  },

  // Python Traceback
  {
    id: 'python-traceback',
    format: 'python-traceback',
    detect: /^Traceback \(most recent call last\):|^\s+File ".+", line \d+|^[A-Za-z]+Error:|^[A-Za-z]+Exception:/,
    severityMap: [{ pattern: /./, severity: 'high' }],
    timestampRegex: null,
    timestampFormats: [],
    messageRegex: /^([A-Za-z]+(?:Error|Exception).*)$/m,
  },

  // Java Exception
  {
    id: 'java-exception',
    format: 'java-exception',
    detect: /^(?:\d{4}-\d{2}-\d{2}\s+)?\d{2}:\d{2}:\d{2}(?:\.\d+)?\s+(?:ERROR|WARN|INFO|DEBUG)/,
    severityMap: SEVERITY_KEYWORD_MAP,
    timestampRegex: /^(\d{4}-\d{2}-\d{2}\s+\d{2}:\d{2}:\d{2}(?:\.\d+)?)/,
    timestampFormats: ['yyyy-MM-dd HH:mm:ss.SSS', 'yyyy-MM-dd HH:mm:ss'],
    messageRegex: /(?:ERROR|WARN|INFO|DEBUG)\s+\S+\s+-\s+(.+)$/,
  },

  // Node.js / npm errors
  {
    id: 'node-error',
    format: 'node-error',
    detect: /^(?:Error:|TypeError:|RangeError:|ReferenceError:|SyntaxError:|\s+at\s+)/,
    severityMap: [{ pattern: /./, severity: 'high' }],
    timestampRegex: null,
    timestampFormats: [],
    messageRegex: /^([A-Za-z]+Error:.+)$/m,
  },

  // Go panic
  {
    id: 'go-panic',
    format: 'go-panic',
    detect: /^goroutine \d+ \[|^panic:/,
    severityMap: [{ pattern: /./, severity: 'critical' }],
    timestampRegex: null,
    timestampFormats: [],
    messageRegex: /^(panic:.+)$/m,
  },

  // Log4j / Spring Boot style
  {
    id: 'log4j',
    format: 'log4j',
    detect: /^\d{4}-\d{2}-\d{2}\s+\d{2}:\d{2}:\d{2},\d+\s+(?:ERROR|WARN|INFO|DEBUG|TRACE|FATAL)/,
    severityMap: [
      { pattern: /\bFATAL\b/i, severity: 'critical' },
      { pattern: /\bERROR\b/i, severity: 'high' },
      { pattern: /\bWARN\b/i, severity: 'medium' },
      { pattern: /\bDEBUG\b|\bTRACE\b/i, severity: 'low' },
      { pattern: /\bINFO\b/i, severity: 'info' },
    ],
    timestampRegex: /^(\d{4}-\d{2}-\d{2}\s+\d{2}:\d{2}:\d{2},\d+)/,
    timestampFormats: ['yyyy-MM-dd HH:mm:ss,SSS'],
    messageRegex: /(?:ERROR|WARN|INFO|DEBUG|TRACE|FATAL)\s+\S+\s+-\s+(.+)$/i,
  },

  // CSV (basic detection)
  {
    id: 'csv',
    format: 'csv',
    detect: /^"?[^,]+"?(?:,"?[^,]*"?){3,}$/,
    severityMap: SEVERITY_KEYWORD_MAP,
    timestampRegex: /(\d{4}-\d{2}-\d{2}(?:T|\s)\d{2}:\d{2}:\d{2})/,
    timestampFormats: ['yyyy-MM-dd HH:mm:ss'],
    messageRegex: null,
  },

  // IIS Log
  {
    id: 'iis',
    format: 'iis',
    detect: /^\d{4}-\d{2}-\d{2}\s+\d{2}:\d{2}:\d{2}\s+\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}\s+(?:GET|POST|PUT|DELETE|HEAD|OPTIONS)/,
    severityMap: [
      { pattern: /\s5\d\d\s/, severity: 'high' },
      { pattern: /\s4\d\d\s/, severity: 'medium' },
      { pattern: /\s[23]\d\d\s/, severity: 'info' },
    ],
    timestampRegex: /^(\d{4}-\d{2}-\d{2}\s+\d{2}:\d{2}:\d{2})/,
    timestampFormats: ['yyyy-MM-dd HH:mm:ss'],
    messageRegex: /(?:GET|POST|PUT|DELETE|HEAD|OPTIONS)\s+(\S+)/,
  },

  // HAProxy
  {
    id: 'haproxy',
    format: 'haproxy',
    detect: /\w{3}\s+\d+\s+\d{2}:\d{2}:\d{2}\s+\S+\s+haproxy/i,
    severityMap: SEVERITY_KEYWORD_MAP,
    timestampRegex: /(\w{3}\s+\d+\s+\d{2}:\d{2}:\d{2})/,
    timestampFormats: ['MMM d HH:mm:ss'],
    messageRegex: /haproxy\[\d+\]:\s+(.+)$/i,
  },

  // MySQL Error Log
  {
    id: 'mysql-error',
    format: 'mysql-error',
    detect: /^\d{6}\s+\d{2}:\d{2}:\d{2}|\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d+Z \d+ \[/,
    severityMap: [
      { pattern: /\[Error\]/i, severity: 'high' },
      { pattern: /\[Warning\]/i, severity: 'medium' },
      { pattern: /\[Note\]/i, severity: 'info' },
    ],
    timestampRegex: /^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d+Z)/,
    timestampFormats: ["yyyy-MM-dd'T'HH:mm:ss.SSSSSSZ"],
    messageRegex: /\[[A-Za-z]+\]\s+(.+)$/,
  },

  // PostgreSQL Error Log
  {
    id: 'postgres-error',
    format: 'postgres-error',
    detect: /^\d{4}-\d{2}-\d{2}\s+\d{2}:\d{2}:\d{2}(?:\.\d+)?\s+\w+\s+(?:ERROR|WARNING|LOG|FATAL|PANIC|NOTICE|INFO|DEBUG)/,
    severityMap: [
      { pattern: /\bPANIC\b|\bFATAL\b/i, severity: 'critical' },
      { pattern: /\bERROR\b/i, severity: 'high' },
      { pattern: /\bWARNING\b/i, severity: 'medium' },
      { pattern: /\bNOTICE\b|\bINFO\b|\bLOG\b/i, severity: 'info' },
    ],
    timestampRegex: /^(\d{4}-\d{2}-\d{2}\s+\d{2}:\d{2}:\d{2}(?:\.\d+)?)/,
    timestampFormats: ['yyyy-MM-dd HH:mm:ss.SSS', 'yyyy-MM-dd HH:mm:ss'],
    messageRegex: /(?:ERROR|WARNING|LOG|FATAL|PANIC|NOTICE|INFO|DEBUG)\s+(.+)$/i,
  },

  // Generic fallback
  {
    id: 'generic',
    format: 'generic',
    detect: /.*/,
    severityMap: SEVERITY_KEYWORD_MAP,
    timestampRegex: /(\d{4}-\d{2}-\d{2}(?:T|\s)\d{2}:\d{2}:\d{2})/,
    timestampFormats: ['yyyy-MM-dd HH:mm:ss', "yyyy-MM-dd'T'HH:mm:ss"],
    messageRegex: null,
  },
];

export function detectFormat(lines: string[]): LogFormat {
  const sample = lines.slice(0, 20).filter(Boolean);
  // Skip the generic fallback (last element) during detection
  for (const pattern of PATTERN_REGISTRY.slice(0, -1)) {
    const matches = sample.filter((l) => pattern.detect.test(l)).length;
    if (matches >= Math.min(2, sample.length)) return pattern.format;
  }
  return 'generic';
}

export function getPatternForFormat(format: LogFormat): PatternDef {
  return PATTERN_REGISTRY.find((p) => p.format === format) ?? PATTERN_REGISTRY[PATTERN_REGISTRY.length - 1];
}
