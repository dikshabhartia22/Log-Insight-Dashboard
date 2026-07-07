import { useState } from 'react';
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, Brush,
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
    <div className="glass-card p-3 shadow-[0_8px_30px_rgb(0,0,0,0.12)] border border-white/10 backdrop-blur-md rounded-xl text-xs min-w-[140px]">
      <p className="mb-3 font-semibold text-white/90 border-b border-white/10 pb-2">{label}</p>
      <div className="space-y-2">
        {payload.map((p) =>
          p.value > 0 ? (
            <div key={p.dataKey} className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-sm" style={{ background: p.color, boxShadow: `0 0 8px ${p.color}80` }} />
                <span className="capitalize font-medium text-white/70">{p.dataKey}</span>
              </div>
              <span className="font-semibold text-white/90">{p.value}</span>
            </div>
          ) : null
        )}
      </div>
      <div className="mt-3 border-t border-white/10 pt-2 flex justify-between items-center bg-white/5 -mx-3 -mb-3 p-3 rounded-b-xl">
        <span className="text-white/60 font-medium">Total</span>
        <span className="font-bold text-white tracking-wide">{total}</span>
      </div>
    </div>
  );
}

export function ErrorTimeline() {
  const { timeline, timeBucket, setTimeBucket } = useLogStore();
  const [showInfo, setShowInfo] = useState(false);

  if (timeline.length === 0) {
    return (
      <div className="glass-card flex items-center justify-center p-10 text-white/30 border border-white/5 rounded-2xl min-h-[300px]">
        <div className="text-center">
          <div className="mb-3 text-5xl opacity-50">📊</div>
          <p className="text-sm font-medium tracking-wide">Timeline will appear after uploading log files with timestamps</p>
        </div>
      </div>
    );
  }

  const buckets: TimeBucket[] = ['1m', '5m', '1h'];

  return (
    <div className="glass-card p-5 border border-white/10 rounded-2xl bg-gradient-to-br from-white/5 to-transparent relative overflow-hidden">
      {/* Decorative background glow */}
      <div className="absolute top-0 right-0 w-64 h-64 bg-brand-500/10 rounded-full blur-[80px] -z-10 pointer-events-none" />
      
      <div className="mb-6 flex items-center justify-between relative z-10">
        <div>
          <h3 className="font-semibold text-white/90 text-lg flex items-center gap-2">
            <span className="w-1.5 h-5 bg-brand-500 rounded-full inline-block"></span>
            Error Timeline
          </h3>
          <p className="text-xs text-white/50 mt-1">{timeline.length} time buckets · {timeline.reduce((s, p) => s + p.total, 0)} total events</p>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex rounded-lg border border-white/10 p-1 bg-black/20 backdrop-blur-md">
            {buckets.map((b) => (
              <button
                key={b}
                onClick={() => setTimeBucket(b)}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-all ${
                  timeBucket === b
                    ? 'bg-brand-600 text-white shadow-lg shadow-brand-500/30'
                    : 'text-white/50 hover:text-white/80 hover:bg-white/5'
                }`}
              >
                {b}
              </button>
            ))}
          </div>
          <button
            onClick={() => setShowInfo(!showInfo)}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-all border ${showInfo ? 'bg-brand-500/20 text-brand-300 border-brand-500/30' : 'bg-black/20 text-white/50 border-white/10 hover:text-white/80'}`}
          >
            {showInfo ? 'Hide Info' : 'Show Info'}
          </button>
        </div>
      </div>

      <div className="relative z-10">
        <ResponsiveContainer width="100%" height={280}>
          <AreaChart data={timeline} margin={{ top: 10, right: 10, bottom: 0, left: -20 }}>
            <defs>
              <linearGradient id="colorCritical" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor={COLORS.critical} stopOpacity={0.8}/>
                <stop offset="95%" stopColor={COLORS.critical} stopOpacity={0.1}/>
              </linearGradient>
              <linearGradient id="colorHigh" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor={COLORS.high} stopOpacity={0.8}/>
                <stop offset="95%" stopColor={COLORS.high} stopOpacity={0.1}/>
              </linearGradient>
              <linearGradient id="colorMedium" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor={COLORS.medium} stopOpacity={0.8}/>
                <stop offset="95%" stopColor={COLORS.medium} stopOpacity={0.1}/>
              </linearGradient>
              <linearGradient id="colorInfo" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor={COLORS.info} stopOpacity={0.3}/>
                <stop offset="95%" stopColor={COLORS.info} stopOpacity={0.05}/>
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.08)" vertical={false} />
            <XAxis
              dataKey="label"
              tick={{ fill: 'rgba(255,255,255,0.5)', fontSize: 11, fontWeight: 500 }}
              axisLine={false}
              tickLine={false}
              interval="preserveStartEnd"
              dy={10}
            />
            <YAxis
              tick={{ fill: 'rgba(255,255,255,0.5)', fontSize: 11, fontWeight: 500 }}
              axisLine={false}
              tickLine={false}
              allowDecimals={false}
              dx={-10}
            />
            <Tooltip content={<CustomTooltip />} cursor={{ stroke: 'rgba(255,255,255,0.1)', strokeWidth: 1, strokeDasharray: '3 3' }} />
            
            {showInfo && (
              <Area
                type="monotone"
                dataKey="info"
                stackId="1"
                stroke={COLORS.info}
                strokeWidth={2}
                fill="url(#colorInfo)"
                activeDot={{ r: 4, strokeWidth: 0, fill: COLORS.info }}
              />
            )}
            <Area
              type="monotone"
              dataKey="medium"
              stackId="1"
              stroke={COLORS.medium}
              strokeWidth={2}
              fill="url(#colorMedium)"
              activeDot={{ r: 4, strokeWidth: 0, fill: COLORS.medium }}
            />
            <Area
              type="monotone"
              dataKey="high"
              stackId="1"
              stroke={COLORS.high}
              strokeWidth={2}
              fill="url(#colorHigh)"
              activeDot={{ r: 4, strokeWidth: 0, fill: COLORS.high }}
            />
            <Area
              type="monotone"
              dataKey="critical"
              stackId="1"
              stroke={COLORS.critical}
              strokeWidth={2}
              fill="url(#colorCritical)"
              activeDot={{ r: 6, strokeWidth: 2, stroke: '#fff', fill: COLORS.critical, style: { filter: `drop-shadow(0px 0px 5px ${COLORS.critical})` } }}
            />
            
            {timeline.length > 20 && (
              <Brush
                dataKey="label"
                height={24}
                stroke="rgba(255,255,255,0.2)"
                fill="rgba(0,0,0,0.2)"
                travellerWidth={8}
                tickFormatter={() => ''}
                wrapperStyle={{ transform: 'translateY(10px)' }}
              />
            )}
          </AreaChart>
        </ResponsiveContainer>
      </div>

      <div className="mt-6 flex flex-wrap gap-5 justify-center bg-black/10 rounded-xl p-3 border border-white/5">
        {Object.entries(COLORS).map(([key, color]) => (
          <div key={key} className="flex items-center gap-2 cursor-default group">
            <span 
              className="h-3 w-3 rounded-full transition-transform group-hover:scale-125" 
              style={{ background: color, boxShadow: `0 0 10px ${color}80` }} 
            />
            <span className="capitalize text-xs font-medium text-white/60 group-hover:text-white/90 transition-colors">{key}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
