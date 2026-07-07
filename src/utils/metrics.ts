import type { ParsedLogEntry, DashboardMetrics, TimelinePoint, TimeBucket } from '@/types/log.types';
import { format } from 'date-fns';

export function computeMetrics(entries: ParsedLogEntry[], filesAnalyzed: number): DashboardMetrics {
  const errors = entries.filter((e) => e.severity !== 'info');
  const counts = { critical: 0, high: 0, medium: 0, low: 0, info: 0 };
  const timestamps: number[] = [];

  for (const e of entries) {
    counts[e.severity]++;
    if (e.timestamp) timestamps.push(e.timestamp);
  }

  const sorted = timestamps.sort((a, b) => a - b);

  return {
    totalEntries: entries.length,
    totalErrors: errors.length,
    criticalCount: counts.critical,
    highCount: counts.high,
    mediumCount: counts.medium,
    lowCount: counts.low,
    infoCount: counts.info,
    uniquePatterns: 0, // updated after grouping
    filesAnalyzed,
    timeRange: {
      start: sorted[0] ?? null,
      end: sorted[sorted.length - 1] ?? null,
    },
  };
}

const BUCKET_MS: Record<TimeBucket, number> = {
  '1m': 60_000,
  '5m': 5 * 60_000,
  '1h': 60 * 60_000,
};

const BUCKET_FORMAT: Record<TimeBucket, string> = {
  '1m': 'HH:mm',
  '5m': 'HH:mm',
  '1h': 'MMM d HH:00',
};

export function buildTimeline(entries: ParsedLogEntry[], bucket: TimeBucket): TimelinePoint[] {
  const ms = BUCKET_MS[bucket];
  const fmt = BUCKET_FORMAT[bucket];
  const timed = entries.filter((e) => e.timestamp !== null);
  if (timed.length === 0) return [];

  const min = Math.min(...timed.map((e) => e.timestamp!));
  const max = Math.max(...timed.map((e) => e.timestamp!));

  const buckets = new Map<number, TimelinePoint>();

  const snap = (ts: number) => Math.floor(ts / ms) * ms;

  for (const entry of timed) {
    const key = snap(entry.timestamp!);
    if (!buckets.has(key)) {
      buckets.set(key, {
        time: key,
        label: format(new Date(key), fmt),
        critical: 0,
        high: 0,
        medium: 0,
        low: 0,
        info: 0,
        total: 0,
      });
    }
    const point = buckets.get(key)!;
    point[entry.severity]++;
    point.total++;
  }

  // Fill gaps
  const startBucket = snap(min);
  const endBucket = snap(max);
  for (let t = startBucket; t <= endBucket; t += ms) {
    if (!buckets.has(t)) {
      buckets.set(t, {
        time: t,
        label: format(new Date(t), fmt),
        critical: 0,
        high: 0,
        medium: 0,
        low: 0,
        info: 0,
        total: 0,
      });
    }
  }

  return Array.from(buckets.values()).sort((a, b) => a.time - b.time);
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function formatNumber(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return n.toString();
}
