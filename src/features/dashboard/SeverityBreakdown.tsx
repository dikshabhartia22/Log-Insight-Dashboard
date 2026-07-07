import { useState } from 'react';
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer, Sector } from 'recharts';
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
    <div className="glass-card px-4 py-3 shadow-[0_4px_20px_rgb(0,0,0,0.2)] border border-white/10 rounded-lg text-sm bg-black/60 backdrop-blur-xl">
      <span className="text-white/60 font-medium">{payload[0].name}</span>
      <div className="mt-1 font-bold text-white text-lg">{payload[0].value.toLocaleString()}</div>
    </div>
  );
}

const renderActiveShape = (props: any) => {
  const { cx, cy, innerRadius, outerRadius, startAngle, endAngle, fill } = props;
  return (
    <g>
      <Sector
        cx={cx}
        cy={cy}
        innerRadius={innerRadius}
        outerRadius={outerRadius + 6}
        startAngle={startAngle}
        endAngle={endAngle}
        fill={fill}
        style={{ filter: `drop-shadow(0px 0px 8px ${fill})` }}
      />
      <Sector
        cx={cx}
        cy={cy}
        startAngle={startAngle}
        endAngle={endAngle}
        innerRadius={outerRadius + 10}
        outerRadius={outerRadius + 12}
        fill={fill}
      />
    </g>
  );
};

export function SeverityBreakdown() {
  const metrics = useLogStore((s) => s.metrics);
  const [activeIndex, setActiveIndex] = useState<number | undefined>(undefined);

  if (!metrics) return null;

  const data = SEVERITY_CONFIG
    .map(({ key, label, color }) => ({ name: label, value: metrics[key], color }))
    .filter((d) => d.value > 0);

  const total = data.reduce((s, d) => s + d.value, 0);

  if (total === 0) return null;

  const onPieEnter = (_: any, index: number) => {
    setActiveIndex(index);
  };
  
  const onPieLeave = () => {
    setActiveIndex(undefined);
  };

  return (
    <div className="glass-card p-6 border border-white/10 rounded-2xl bg-gradient-to-br from-white/5 to-transparent relative overflow-hidden h-full">
      <div className="absolute -bottom-10 -right-10 w-48 h-48 bg-brand-500/5 rounded-full blur-[60px] -z-10 pointer-events-none" />
      
      <h3 className="mb-6 font-semibold text-white/90 text-lg flex items-center gap-2">
        <span className="w-1.5 h-5 bg-brand-500 rounded-full inline-block"></span>
        Severity Breakdown
      </h3>
      <div className="flex items-center gap-8">
        <div className="flex-shrink-0 relative">
          {/* Inner total display */}
          <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none z-10">
            <span className="text-2xl font-bold text-white tracking-tight">{total > 999 ? (total/1000).toFixed(1) + 'k' : total}</span>
            <span className="text-[10px] uppercase tracking-wider text-white/40">Total</span>
          </div>
          
          <ResponsiveContainer width={160} height={160}>
            <PieChart>
              <Pie
                data={data}
                cx="50%"
                cy="50%"
                innerRadius={55}
                outerRadius={70}
                dataKey="value"
                stroke="rgba(0,0,0,0.2)"
                strokeWidth={2}
                activeIndex={activeIndex}
                activeShape={renderActiveShape}
                onMouseEnter={onPieEnter}
                onMouseLeave={onPieLeave}
              >
                {data.map((entry) => (
                  <Cell key={entry.name} fill={entry.color} />
                ))}
              </Pie>
              <Tooltip content={<CustomTooltip />} />
            </PieChart>
          </ResponsiveContainer>
        </div>
        
        <div className="flex-1 flex flex-col justify-center gap-3">
          {data.map((d, idx) => (
            <div 
              key={d.name} 
              className={`flex items-center gap-3 p-2 rounded-lg transition-colors cursor-default ${activeIndex === idx ? 'bg-white/10' : 'hover:bg-white/5'}`}
              onMouseEnter={() => setActiveIndex(idx)}
              onMouseLeave={() => setActiveIndex(undefined)}
            >
              <span className="h-3 w-3 flex-shrink-0 rounded-full shadow-sm" style={{ background: d.color, boxShadow: `0 0 8px ${d.color}60` }} />
              <span className="flex-1 text-sm font-medium text-white/70">{d.name}</span>
              <span className="text-sm font-bold text-white">{d.value.toLocaleString()}</span>
              <span className="w-12 text-right text-xs font-semibold text-white/30 bg-white/5 py-1 px-1.5 rounded">
                {Math.round((d.value / total) * 100)}%
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
