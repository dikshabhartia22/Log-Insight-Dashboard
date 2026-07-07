import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer } from 'recharts';
import { useLogStore } from '@/store/logStore';

const SEVERITY_CONFIG = [
  { key: 'criticalCount', label: 'Critical', color: '#ef4444' },
  { key: 'highCount', label: 'High', color: '#f97316' },
  { key: 'mediumCount', label: 'Medium', color: '#eab308' },
  { key: 'lowCount', label: 'Low', color: '#22c55e' },
  { key: 'infoCount', label: 'Info', color: '#3b82f6' },
] as const;

function CustomTooltip({ active, payload }: { active?: boolean; payload?: Array<{ name: string; value: number }> }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="glass-card px-3 py-2 text-xs">
      <span className="text-white/70">{payload[0].name}: </span>
      <span className="font-semibold text-white">{payload[0].value.toLocaleString()}</span>
    </div>
  );
}

export function SeverityBreakdown() {
  const metrics = useLogStore((s) => s.metrics);
  if (!metrics) return null;

  const data = SEVERITY_CONFIG
    .map(({ key, label, color }) => ({ name: label, value: metrics[key], color }))
    .filter((d) => d.value > 0);

  const total = data.reduce((s, d) => s + d.value, 0);

  if (total === 0) return null;

  return (
    <div className="glass-card p-5">
      <h3 className="mb-4 font-semibold text-white">Severity Breakdown</h3>
      <div className="flex items-center gap-4">
        <div className="flex-shrink-0">
          <ResponsiveContainer width={120} height={120}>
            <PieChart>
              <Pie
                data={data}
                cx="50%"
                cy="50%"
                innerRadius={34}
                outerRadius={54}
                dataKey="value"
                strokeWidth={0}
              >
                {data.map((entry) => (
                  <Cell key={entry.name} fill={entry.color} />
                ))}
              </Pie>
              <Tooltip content={<CustomTooltip />} />
            </PieChart>
          </ResponsiveContainer>
        </div>
        <div className="flex-1 space-y-2">
          {data.map((d) => (
            <div key={d.name} className="flex items-center gap-2">
              <span className="h-2 w-2 flex-shrink-0 rounded-full" style={{ background: d.color }} />
              <span className="flex-1 text-xs text-white/50">{d.name}</span>
              <span className="text-xs font-semibold text-white">{d.value.toLocaleString()}</span>
              <span className="w-10 text-right text-xs text-white/30">
                {Math.round((d.value / total) * 100)}%
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
