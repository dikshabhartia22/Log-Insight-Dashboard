import { motion } from 'framer-motion';
import { AlertCircle, AlertTriangle, Zap, Info, CheckCircle, FileText, Layers, Clock } from 'lucide-react';
import { AnimatedCounter } from '@/components/AnimatedCounter';
import { useLogStore } from '@/store/logStore';
import { formatNumber } from '@/utils/metrics';

interface MetricCardProps {
  label: string;
  value: number;
  icon: React.ReactNode;
  color: string;
  bgColor: string;
  delay?: number;
}

function MetricCard({ label, value, icon, color, bgColor, delay = 0 }: MetricCardProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay, duration: 0.4, ease: 'easeOut' }}
      className="glass-card-hover p-5"
    >
      <div className="mb-3 flex items-start justify-between">
        <div
          className="flex h-10 w-10 items-center justify-center rounded-xl"
          style={{ background: bgColor }}
        >
          <span style={{ color }}>{icon}</span>
        </div>
        <span
          className="rounded-lg px-2 py-0.5 text-xs font-semibold"
          style={{ color, background: bgColor }}
        >
          {label}
        </span>
      </div>
      <AnimatedCounter
        value={value}
        formatter={formatNumber}
        className="block text-3xl font-bold text-white"
      />
      <p className="mt-1 text-xs text-white/40">{label}</p>
    </motion.div>
  );
}

export function MetricsGrid() {
  const metrics = useLogStore((s) => s.metrics);

  if (!metrics) return null;

  const cards = [
    {
      label: 'Total Entries',
      value: metrics.totalEntries,
      icon: <FileText size={18} />,
      color: '#818cf8',
      bgColor: 'rgba(99,102,241,0.15)',
    },
    {
      label: 'Critical Errors',
      value: metrics.criticalCount,
      icon: <Zap size={18} />,
      color: '#f87171',
      bgColor: 'rgba(239,68,68,0.15)',
    },
    {
      label: 'High Severity',
      value: metrics.highCount,
      icon: <AlertCircle size={18} />,
      color: '#fb923c',
      bgColor: 'rgba(249,115,22,0.15)',
    },
    {
      label: 'Warnings',
      value: metrics.mediumCount,
      icon: <AlertTriangle size={18} />,
      color: '#facc15',
      bgColor: 'rgba(234,179,8,0.15)',
    },
    {
      label: 'Info Entries',
      value: metrics.infoCount,
      icon: <Info size={18} />,
      color: '#60a5fa',
      bgColor: 'rgba(59,130,246,0.15)',
    },
    {
      label: 'Unique Patterns',
      value: metrics.uniquePatterns || useLogStore.getState().errorGroups.length,
      icon: <Layers size={18} />,
      color: '#a78bfa',
      bgColor: 'rgba(139,92,246,0.15)',
    },
    {
      label: 'Files Analyzed',
      value: metrics.filesAnalyzed,
      icon: <CheckCircle size={18} />,
      color: '#4ade80',
      bgColor: 'rgba(34,197,94,0.15)',
    },
    {
      label: 'Total Errors',
      value: metrics.totalErrors,
      icon: <Clock size={18} />,
      color: '#f97316',
      bgColor: 'rgba(249,115,22,0.15)',
    },
  ];

  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-4 xl:grid-cols-8">
      {cards.map((card, i) => (
        <MetricCard key={card.label} {...card} delay={i * 0.05} />
      ))}
    </div>
  );
}
