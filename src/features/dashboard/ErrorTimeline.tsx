import { useState } from 'react';
import {
  ComposedChart, Area, Bar, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, Brush, Legend,
} from 'recharts';
import { useLogStore } from '@/store/logStore';
import type { TimeBucket, TimelinePoint } from '@/types/log.types';

const COLORS = {
  critical: '#ef4444',
  high: '#f97316',
  medium: '#eab308',
  low: '#22c55e',
  info: '#3b82f6',
};

function CustomTooltip({ active, payload, label }: {
  active?: boolean;
  payload?: Array<{ dataKey: string; value: number; color: string }>;
  label?: string;
}) {
  if (!active || !payload?.length) return null;
  const total = payload.reduce((s, p) => s + (p.value ?? 0), 0);
  return (
    <div className="glass-card p-3 shadow-card text-xs">
      <p className="mb-2 font-semibold text-white">{label}</p>
      {payload.map((p) =>
        p.value > 0 ? (
          <div key={p.dataKey} className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full" style={{ background: p.color }} />
              <span className="capitalize text-white/60">{p.dataKey}</span>
            </div>
            <span className="font-medium text-white">{p.value}</span>
          </div>
        ) : null
      )}
      <div className="mt-2 border-t border-white/8 pt-2 flex justify-between">
        <span className="text-white/40">Total</span>
        <span className="font-bold text-white">{total}</span>
      </div>
    </div>
  );
}

export function ErrorTimeline() {
  const { timeline, timeBucket, setTimeBucket } = useLogStore();
  const [showInfo, setShowInfo] = useState(false);

  if (timeline.length === 0) {
    return (
      <div className="glass-card flex items-center justify-center p-10 text-white/30">
        <div className="text-center">
          <div className="mb-2 text-4xl">📊</div>
          <p className="text-sm">Timeline will appear after uploading log files with timestamps</p>
        </div>
      </div>
    );
  }

  const buckets: TimeBucket[] = ['1m', '5m', '1h'];

  return (
    <div className="glass-card p-5">
      <div className="mb-4 flex items-center justify-between">
        <div>
          <h3 className="font-semibold text-white">Error Timeline</h3>
          <p className="text-xs text-white/40">{timeline.length} time buckets · {timeline.reduce((s, p) => s + p.total, 0)} total events</p>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex rounded-lg border border-white/8 p-0.5">
            {buckets.map((b) => (
              <button
                key={b}
                onClick={() => setTimeBucket(b)}
                className={`rounded-md px-3 py-1 text-xs font-medium transition-all ${
                  timeBucket === b
                    ? 'bg-brand-600 text-white'
                    : 'text-white/40 hover:text-white/70'
                }`}
              >
                {b}
              </button>
            ))}
          </div>
          <button
            onClick={() => setShowInfo(!showInfo)}
            className={`rounded-lg px-2 py-1 text-xs transition-all ${showInfo ? 'bg-brand-500/20 text-brand-400' : 'text-white/30 hover:text-white/60'}`}
          >
            Info
          </button>
        </div>
      </div>

      <ResponsiveContainer width="100%" height={240}>
        <ComposedChart data={timeline} margin={{ top: 4, right: 8, bottom: 0, left: -16 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" vertical={false} />
          <XAxis
            dataKey="label"
            tick={{ fill: 'rgba(255,255,255,0.3)', fontSize: 10 }}
            axisLine={false}
            tickLine={false}
            interval="preserveStartEnd"
          />
          <YAxis
            tick={{ fill: 'rgba(255,255,255,0.3)', fontSize: 10 }}
            axisLine={false}
            tickLine={false}
            allowDecimals={false}
          />
          <Tooltip content={<CustomTooltip />} />
          {showInfo && (
            <Area
              type="monotone"
              dataKey="info"
              fill={COLORS.info}
              stroke={COLORS.info}
              fillOpacity={0.05}
              strokeWidth={1}
              dot={false}
            />
          )}
          <Bar dataKey="medium" stackId="a" fill={COLORS.medium} radius={[0, 0, 0, 0]} maxBarSize={24} />
          <Bar dataKey="high" stackId="a" fill={COLORS.high} radius={[0, 0, 0, 0]} maxBarSize={24} />
          <Bar dataKey="critical" stackId="a" fill={COLORS.critical} radius={[3, 3, 0, 0]} maxBarSize={24} />
          {timeline.length > 20 && (
            <Brush
              dataKey="label"
              height={20}
              stroke="rgba(255,255,255,0.1)"
              fill="rgba(99,102,241,0.05)"
              travellerWidth={6}
            />
          )}
        </ComposedChart>
      </ResponsiveContainer>

      <div className="mt-3 flex flex-wrap gap-4">
        {Object.entries(COLORS).map(([key, color]) => (
          <div key={key} className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm" style={{ background: color }} />
            <span className="capitalize text-xs text-white/40">{key}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
