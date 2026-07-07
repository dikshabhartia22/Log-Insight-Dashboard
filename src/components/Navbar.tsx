import { motion } from 'framer-motion';
import { RotateCcw, Activity } from 'lucide-react';
import { useLogStore } from '@/store/logStore';
import { SettingsPanel } from '@/features/dashboard/SettingsPanel';
import { ExportPanel } from '@/features/dashboard/ExportPanel';

export function Navbar() {
  const { entries, reset } = useLogStore();
  const hasData = entries.length > 0;

  return (
    <header
      className="sticky top-0 z-20 border-b border-white/5"
      style={{ background: 'rgba(10,10,15,0.85)', backdropFilter: 'blur(16px)' }}
    >
      <div className="mx-auto flex max-w-screen-2xl items-center justify-between px-5 py-3">
        {/* Logo */}
        <div className="flex items-center gap-3">
          <div
            className="flex h-8 w-8 items-center justify-center rounded-xl"
            style={{ background: 'linear-gradient(135deg, #6366f1, #8b5cf6)' }}
          >
            <Activity size={15} className="text-white" />
          </div>
          <div>
            <span className="text-sm font-bold text-white">Log Insight</span>
            <span className="ml-1.5 rounded-md bg-brand-950/60 px-1.5 py-0.5 text-[0.6rem] font-semibold uppercase tracking-wide text-brand-400">
              AI
            </span>
          </div>
        </div>

        {/* Center status */}
        {hasData && (
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            className="hidden items-center gap-2 sm:flex"
          >
            <span className="h-1.5 w-1.5 rounded-full bg-severity-low animate-pulse" />
            <span className="text-xs text-white/40">
              {entries.length.toLocaleString()} log entries loaded
            </span>
          </motion.div>
        )}

        {/* Actions */}
        <div className="flex items-center gap-2">
          {hasData && (
            <button
              onClick={reset}
              className="btn-secondary h-9 w-9 justify-center p-0"
              title="Clear all data"
            >
              <RotateCcw size={14} />
            </button>
          )}
          <ExportPanel />
          <SettingsPanel />
        </div>
      </div>
    </header>
  );
}
