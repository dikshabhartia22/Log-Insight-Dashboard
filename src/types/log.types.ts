// ─── Log Entry Types ──────────────────────────────────────────────────────────

export type Severity = 'critical' | 'high' | 'medium' | 'low' | 'info';

export type LogFormat =
  | 'apache-access'
  | 'apache-error'
  | 'nginx'
  | 'json'
  | 'json-lines'
  | 'syslog'
  | 'windows-event'
  | 'docker'
  | 'kubernetes'
  | 'python-traceback'
  | 'java-exception'
  | 'node-error'
  | 'go-panic'
  | 'rails'
  | 'laravel'
  | 'django'
  | 'spring-boot'
  | 'log4j'
  | 'logback'
  | 'csv'
  | 'clf'
  | 'iis'
  | 'haproxy'
  | 'mysql-error'
  | 'postgres-error'
  | 'generic';

export interface ParsedLogEntry {
  id: string;
  /** Original raw line */
  raw: string;
  /** Detected format */
  format: LogFormat;
  /** Parsed timestamp (ms epoch, null if unparseable) */
  timestamp: number | null;
  /** ISO date string or null */
  date: string | null;
  /** Severity level */
  severity: Severity;
  /** Main message content */
  message: string;
  /** Source file that contained this log line */
  sourceFile: string;
  /** Line number in source file */
  lineNumber: number;
  /** Optional structured fields parsed from the line */
  fields?: Record<string, string>;
  /** Stack trace lines if present */
  stackTrace?: string[];
  /** The regex pattern ID that matched this entry */
  patternId?: string;
}

// ─── Error Group Types ────────────────────────────────────────────────────────

export interface ErrorGroup {
  id: string;
  /** Normalized error template (vars replaced with placeholders) */
  template: string;
  /** Display-friendly title */
  title: string;
  /** All entries matching this group */
  entries: ParsedLogEntry[];
  /** Derived severity (highest in group) */
  severity: Severity;
  /** Count of occurrences */
  count: number;
  /** First occurrence timestamp */
  firstSeen: number | null;
  /** Last occurrence timestamp */
  lastSeen: number | null;
  /** Files this error appears in */
  sourceFiles: string[];
  /** AI-generated analysis (populated after analysis) */
  analysis?: ErrorAnalysis;
  /** Whether AI analysis is currently loading */
  analyzing?: boolean;
}

// ─── AI Analysis Types ────────────────────────────────────────────────────────

export interface ErrorAnalysis {
  /** Plain-English description of the error */
  description: string;
  /** Business/system impact */
  impact: string;
  /** Severity rating from AI */
  severity: Severity;
  /** Root cause hypothesis */
  rootCause: string;
  /** Step-by-step resolution steps */
  solutions: string[];
  /** Related documentation links (optional) */
  relatedDocs?: string[];
  /** Which provider generated this */
  provider: 'gemini' | 'openai' | 'mock';
  /** Timestamp when analysis was generated */
  generatedAt: number;
}

export type AIProvider = 'gemini' | 'openai';

export interface AISettings {
  provider: AIProvider;
  geminiApiKey: string;
  openaiApiKey: string;
  model: string;
  /** Whether to use the Express backend proxy (vs. direct browser call) */
  useProxy: boolean;
}

// ─── File Upload Types ────────────────────────────────────────────────────────

export interface UploadedFile {
  id: string;
  name: string;
  size: number;
  type: string;
  detectedFormat: LogFormat | null;
  lineCount: number;
  parsedCount: number;
  errorCount: number;
  status: 'pending' | 'parsing' | 'done' | 'error';
  error?: string;
}

// ─── Dashboard / Metrics Types ────────────────────────────────────────────────

export interface DashboardMetrics {
  totalEntries: number;
  totalErrors: number;
  criticalCount: number;
  highCount: number;
  mediumCount: number;
  lowCount: number;
  infoCount: number;
  uniquePatterns: number;
  filesAnalyzed: number;
  timeRange: { start: number | null; end: number | null };
}

export type TimeBucket = '1m' | '5m' | '1h';

export interface TimelinePoint {
  time: number;
  label: string;
  critical: number;
  high: number;
  medium: number;
  low: number;
  info: number;
  total: number;
}

// ─── Export Types ─────────────────────────────────────────────────────────────

export type ExportFormat = 'html' | 'csv' | 'xml';

export interface ExportOptions {
  format: ExportFormat;
  includeRawLogs: boolean;
  includeAnalysis: boolean;
  severityFilter: Severity[];
}
