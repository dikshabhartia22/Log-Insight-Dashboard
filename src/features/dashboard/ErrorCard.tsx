import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ChevronDown, ChevronRight, Loader2, Sparkles, Clock, Files,
  CheckCircle2, Copy, Terminal,
} from 'lucide-react';
import { clsx } from 'clsx';
import { SeverityBadge } from '@/components/SeverityBadge';
import type { ErrorGroup } from '@/types/log.types';
import { format } from 'date-fns';

interface ErrorCardProps {
  group: ErrorGroup;
  onAnalyze: (groupId: string) => void;
  showRawLogs: boolean;
}

export function ErrorCard({ group, onAnalyze, showRawLogs }: ErrorCardProps) {
  const [expanded, setExpanded] = useState(false);
  const [copied, setCopied] = useState(false);

  const copyToClipboard = async () => {
    const text = group.entries
      .slice(0, 10)
      .map((e) => e.raw)
      .join('\n');
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const severityBorderColor: Record<string, string> = {
    critical: 'rgba(239,68,68,0.5)',
    high: 'rgba(249,115,22,0.5)',
    medium: 'rgba(234,179,8,0.4)',
    low: 'rgba(34,197,94,0.4)',
    info: 'rgba(59,130,246,0.4)',
  };

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      className="glass-card overflow-hidden"
      style={{ borderLeftWidth: 3, borderLeftColor: severityBorderColor[group.severity] }}
    >
      {/* Header */}
      <div
        className="flex cursor-pointer items-start gap-3 p-4"
        onClick={() => setExpanded(!expanded)}
      >
        <motion.div animate={{ rotate: expanded ? 90 : 0 }} transition={{ duration: 0.2 }}>
          <ChevronRight size={16} className="mt-0.5 text-white/30" />
        </motion.div>

        <div className="min-w-0 flex-1">
          <div className="mb-1.5 flex flex-wrap items-center gap-2">
            <SeverityBadge severity={group.severity} size="sm" />
            <span className="rounded-md bg-white/5 px-2 py-0.5 text-xs font-semibold text-white/60">
              {group.count}×
            </span>
            {group.analyzing && (
              <span className="flex items-center gap-1 text-xs text-brand-400">
                <Loader2 size={11} className="animate-spin" /> Analyzing…
              </span>
            )}
            {group.analysis && (
              <span className="flex items-center gap-1 text-xs text-severity-low">
                <CheckCircle2 size={11} /> AI analyzed
              </span>
            )}
          </div>

          <p className="truncate text-sm font-medium text-white/90">{group.title}</p>

          <div className="mt-1.5 flex flex-wrap items-center gap-3 text-xs text-white/30">
            <span className="flex items-center gap-1">
              <Files size={10} />
              {group.sourceFiles.slice(0, 2).join(', ')}
              {group.sourceFiles.length > 2 && ` +${group.sourceFiles.length - 2}`}
            </span>
            {group.lastSeen && (
              <span className="flex items-center gap-1">
                <Clock size={10} />
                Last: {format(new Date(group.lastSeen), 'MMM d, HH:mm:ss')}
              </span>
            )}
          </div>
        </div>

        {!group.analysis && !group.analyzing && (
          <button
            onClick={(e) => { e.stopPropagation(); onAnalyze(group.id); }}
            className="btn-primary flex-shrink-0 py-1.5 text-xs"
          >
            <Sparkles size={12} />
            Analyze
          </button>
        )}
      </div>

      {/* Expanded Body */}
      <AnimatePresence>
        {expanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.25, ease: 'easeOut' }}
            className="overflow-hidden"
          >
            <div className="border-t border-white/5 px-4 pb-4 pt-3 space-y-4">
              {/* AI Analysis */}
              {group.analysis && (
                <div className="rounded-xl border border-brand-500/15 bg-brand-950/20 p-4 space-y-3">
                  <div className="flex items-center gap-2">
                    <Sparkles size={14} className="text-brand-400" />
                    <span className="text-sm font-semibold text-brand-300">AI Analysis</span>
                    <span className="ml-auto rounded bg-brand-900/50 px-2 py-0.5 text-[0.65rem] font-medium text-brand-400 uppercase">
                      {group.analysis.provider}
                    </span>
                  </div>

                  <div className="space-y-2.5 text-sm">
                    <div>
                      <p className="mb-0.5 text-xs font-medium uppercase tracking-wide text-white/30">Description</p>
                      <p className="text-white/75 leading-relaxed">{group.analysis.description}</p>
                    </div>
                    <div>
                      <p className="mb-0.5 text-xs font-medium uppercase tracking-wide text-white/30">Impact</p>
                      <p className="text-white/75 leading-relaxed">{group.analysis.impact}</p>
                    </div>
                    <div>
                      <p className="mb-0.5 text-xs font-medium uppercase tracking-wide text-white/30">Root Cause</p>
                      <p className="text-white/75 leading-relaxed">{group.analysis.rootCause}</p>
                    </div>
                    <div>
                      <p className="mb-1 text-xs font-medium uppercase tracking-wide text-white/30">Solutions</p>
                      <ol className="space-y-1.5">
                        {group.analysis.solutions.map((s, i) => (
                          <li key={i} className="flex gap-2 text-white/70 leading-relaxed">
                            <span className="mt-0.5 flex h-5 w-5 flex-shrink-0 items-center justify-center rounded-full bg-brand-950/60 text-[0.65rem] font-bold text-brand-400">
                              {i + 1}
                            </span>
                            {s}
                          </li>
                        ))}
                      </ol>
                    </div>
                  </div>
                </div>
              )}

              {/* Sample Raw Logs */}
              {showRawLogs && (
                <div>
                  <div className="mb-2 flex items-center justify-between">
                    <div className="flex items-center gap-1.5 text-xs text-white/30">
                      <Terminal size={11} />
                      Sample entries ({Math.min(group.entries.length, 5)} of {group.entries.length})
                    </div>
                    <button
                      onClick={copyToClipboard}
                      className="flex items-center gap-1 rounded-md px-2 py-1 text-xs text-white/40 transition-all hover:text-white/70"
                    >
                      {copied ? <CheckCircle2 size={11} className="text-severity-low" /> : <Copy size={11} />}
                      {copied ? 'Copied!' : 'Copy'}
                    </button>
                  </div>
                  <div className="max-h-48 overflow-y-auto rounded-lg bg-black/30 p-3">
                    {group.entries.slice(0, 5).map((entry, i) => (
                      <div key={i} className="mb-1 font-mono text-[0.7rem] leading-relaxed text-white/50">
                        <span className="mr-2 text-white/20">{entry.lineNumber}</span>
                        <span className="break-all">{entry.raw.slice(0, 300)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Pattern Template */}
              <div>
                <p className="mb-1 text-xs text-white/30">Error pattern template:</p>
                <code className="block rounded-md bg-white/4 px-3 py-2 font-mono text-[0.7rem] text-white/50 break-all">
                  {group.template}
                </code>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
