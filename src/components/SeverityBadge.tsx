import { clsx } from 'clsx';
import type { Severity } from '@/types/log.types';
import { AlertTriangle, AlertCircle, Info, CheckCircle, Zap } from 'lucide-react';

interface SeverityBadgeProps {
  severity: Severity;
  size?: 'sm' | 'md';
}

const CONFIG: Record<Severity, { className: string; icon: React.FC<{ size?: number }> }> = {
  critical: { className: 'badge-critical', icon: ({ size = 12 }) => <Zap size={size} /> },
  high: { className: 'badge-high', icon: ({ size = 12 }) => <AlertCircle size={size} /> },
  medium: { className: 'badge-medium', icon: ({ size = 12 }) => <AlertTriangle size={size} /> },
  low: { className: 'badge-low', icon: ({ size = 12 }) => <CheckCircle size={size} /> },
  info: { className: 'badge-info', icon: ({ size = 12 }) => <Info size={size} /> },
};

export function SeverityBadge({ severity, size = 'md' }: SeverityBadgeProps) {
  const { className, icon: Icon } = CONFIG[severity];
  return (
    <span className={clsx(className, size === 'sm' && 'text-[0.65rem] px-1.5 py-px')}>
      <Icon size={size === 'sm' ? 10 : 12} />
      {severity.toUpperCase()}
    </span>
  );
}
