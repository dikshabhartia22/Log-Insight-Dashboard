import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Download, FileText, Table, Code2 } from 'lucide-react';
import { exportCSV, exportHTML, exportXML } from '@/features/export/exportService';
import { useLogStore } from '@/store/logStore';
import type { ExportFormat, ExportOptions, Severity } from '@/types/log.types';

const FORMAT_OPTIONS: { format: ExportFormat; label: string; icon: React.ReactNode; desc: string }[] = [
  { format: 'html', label: 'HTML Report', icon: <FileText size={14} />, desc: 'Styled shareable report' },
  { format: 'csv', label: 'CSV', icon: <Table size={14} />, desc: 'For spreadsheet analysis' },
  { format: 'xml', label: 'XML', icon: <Code2 size={14} />, desc: 'For enterprise tooling' },
];

export function ExportPanel() {
  const [open, setOpen] = useState(false);
  const [selectedFormat, setSelectedFormat] = useState<ExportFormat>('html');
  const [includeAnalysis, setIncludeAnalysis] = useState(true);
  const [includeRawLogs, setIncludeRawLogs] = useState(false);
  const errorGroups = useLogStore((s) => s.errorGroups);

  const doExport = () => {
    const options: ExportOptions = {
      format: selectedFormat,
      includeAnalysis,
      includeRawLogs,
      severityFilter: ['critical', 'high', 'medium', 'low', 'info'] as Severity[],
    };
    if (selectedFormat === 'csv') exportCSV(errorGroups, options);
    else if (selectedFormat === 'xml') exportXML(errorGroups, options);
    else exportHTML(errorGroups, options);
    setOpen(false);
  };

  const hasData = errorGroups.length > 0;

  return (
    <div className="relative">
      <button
        onClick={() => setOpen(!open)}
        disabled={!hasData}
        className="btn-secondary gap-2 disabled:opacity-40 disabled:cursor-not-allowed"
      >
        <Download size={14} />
        Export
      </button>

      <AnimatePresence>
        {open && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-30"
              onClick={() => setOpen(false)}
            />
            <motion.div
              initial={{ opacity: 0, y: 8, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.97 }}
              className="glass-card absolute right-0 top-10 z-40 w-64 p-4 shadow-card-hover"
            >
              <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-white/30">
                Export Format
              </p>
              <div className="mb-4 space-y-1.5">
                {FORMAT_OPTIONS.map((opt) => (
                  <button
                    key={opt.format}
                    onClick={() => setSelectedFormat(opt.format)}
                    className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left transition-all ${
                      selectedFormat === opt.format
                        ? 'bg-brand-500/15 border border-brand-500/30 text-brand-300'
                        : 'hover:bg-white/5 text-white/60'
                    }`}
                  >
                    {opt.icon}
                    <div>
                      <p className="text-sm font-medium">{opt.label}</p>
                      <p className="text-xs opacity-60">{opt.desc}</p>
                    </div>
                  </button>
                ))}
              </div>

              <div className="mb-4 space-y-2 border-t border-white/8 pt-3">
                <label className="flex items-center gap-2 text-xs text-white/50 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includeAnalysis}
                    onChange={(e) => setIncludeAnalysis(e.target.checked)}
                    className="rounded border-white/20 bg-white/5 accent-brand-500"
                  />
                  Include AI analysis
                </label>
                <label className="flex items-center gap-2 text-xs text-white/50 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includeRawLogs}
                    onChange={(e) => setIncludeRawLogs(e.target.checked)}
                    className="rounded border-white/20 bg-white/5 accent-brand-500"
                  />
                  Include sample raw logs
                </label>
              </div>

              <button onClick={doExport} className="btn-primary w-full justify-center text-sm">
                <Download size={13} />
                Download {selectedFormat.toUpperCase()}
              </button>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}
