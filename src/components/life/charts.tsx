import React, { useId } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

const axisTick = { fill: 'var(--text-muted)', fontSize: 10 };
const compact = (v: number) => {
  const n = Number(v);
  if (Math.abs(n) >= 100000) return `${Math.round(n / 1000)}k`;
  if (Math.abs(n) >= 1000) return `${Math.round(n / 100) / 10}k`;
  return `${Math.round(n * 10) / 10}`;
};

function ChartTooltip({
  active,
  payload,
  label,
  format,
}: {
  active?: boolean;
  payload?: any[];
  label?: string;
  format?: (v: number, name: string) => string;
}) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl border border-[var(--border-strong)] bg-[var(--bg-panel)] px-3 py-2 shadow-xl text-xs">
      <p className="font-semibold text-[var(--text-primary)] mb-1">{label}</p>
      {payload.map((p) => (
        <p key={p.dataKey} className="flex items-center gap-2 text-[var(--text-secondary)]">
          <span className="w-2 h-2 rounded-full" style={{ background: p.color || p.fill || p.stroke }} />
          {p.name}: <span className="font-mono-num text-[var(--text-primary)]">{format ? format(Number(p.value), p.name) : p.value}</span>
        </p>
      ))}
    </div>
  );
}

export interface SeriesPoint {
  label: string;
  [key: string]: number | string | null;
}

/** Bars that turn solid once they reach the goal, with a dashed goal line. */
export function GoalBarChart({
  data,
  dataKey = 'value',
  name,
  goal,
  color,
  height = 180,
  format,
}: {
  data: SeriesPoint[];
  dataKey?: string;
  name: string;
  goal?: number;
  color: string;
  height?: number;
  format?: (v: number) => string;
}) {
  const id = useId().replace(/:/g, '');
  return (
    <div style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 10, right: 6, left: -18, bottom: 0 }}>
          <defs>
            <linearGradient id={`bar-${id}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={color} stopOpacity={1} />
              <stop offset="100%" stopColor={color} stopOpacity={0.55} />
            </linearGradient>
          </defs>
          <CartesianGrid vertical={false} stroke="var(--border-subtle)" strokeDasharray="3 4" />
          <XAxis dataKey="label" tick={axisTick} axisLine={false} tickLine={false} interval="preserveStartEnd" minTickGap={8} />
          <YAxis tick={axisTick} axisLine={false} tickLine={false} width={44} tickFormatter={compact} />
          <Tooltip cursor={{ fill: 'var(--bg-surface)' }} content={<ChartTooltip format={format ? (v) => format(v) : undefined} />} />
          {goal !== undefined && (
            <ReferenceLine y={goal} stroke={color} strokeDasharray="5 5" strokeOpacity={0.8} label={{ value: 'goal', position: 'insideTopRight', fill: color, fontSize: 10 }} />
          )}
          <Bar dataKey={dataKey} name={name} radius={[8, 8, 3, 3]} animationDuration={900} animationEasing="ease-out" maxBarSize={36}>
            {data.map((d, i) => (
              <Cell key={i} fill={goal !== undefined && Number(d[dataKey] || 0) < goal ? `${color}66` : `url(#bar-${id})`} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Smooth gradient-filled area lines, one per series. */
export function TrendAreaChart({
  data,
  series,
  height = 220,
  goal,
  goalColor = 'var(--text-muted)',
  format,
  yDomain,
}: {
  data: SeriesPoint[];
  series: { key: string; name: string; color: string }[];
  height?: number;
  goal?: number;
  goalColor?: string;
  format?: (v: number, name: string) => string;
  yDomain?: [number | 'auto', number | 'auto'];
}) {
  const id = useId().replace(/:/g, '');
  return (
    <div style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 10, right: 6, left: -18, bottom: 0 }}>
          <defs>
            {series.map((s) => (
              <linearGradient key={s.key} id={`area-${id}-${s.key}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={s.color} stopOpacity={0.45} />
                <stop offset="100%" stopColor={s.color} stopOpacity={0.02} />
              </linearGradient>
            ))}
          </defs>
          <CartesianGrid vertical={false} stroke="var(--border-subtle)" strokeDasharray="3 4" />
          <XAxis dataKey="label" tick={axisTick} axisLine={false} tickLine={false} interval="preserveStartEnd" minTickGap={16} />
          <YAxis tick={axisTick} axisLine={false} tickLine={false} width={44} domain={yDomain} tickFormatter={compact} />
          <Tooltip content={<ChartTooltip format={format} />} />
          {goal !== undefined && <ReferenceLine y={goal} stroke={goalColor} strokeDasharray="5 5" />}
          {series.map((s) => (
            <Area
              key={s.key}
              type="monotone"
              dataKey={s.key}
              name={s.name}
              stroke={s.color}
              strokeWidth={2.5}
              fill={`url(#area-${id}-${s.key})`}
              connectNulls
              dot={false}
              activeDot={{ r: 5, strokeWidth: 2, stroke: 'var(--bg-panel)' }}
              animationDuration={1100}
              animationEasing="ease-out"
            />
          ))}
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Plain multi-line chart (e.g. actual vs ideal). */
export function MultiLineChart({
  data,
  series,
  height = 220,
  format,
}: {
  data: SeriesPoint[];
  series: { key: string; name: string; color: string; dashed?: boolean }[];
  height?: number;
  format?: (v: number, name: string) => string;
}) {
  return (
    <div style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 10, right: 6, left: -10, bottom: 0 }}>
          <CartesianGrid vertical={false} stroke="var(--border-subtle)" strokeDasharray="3 4" />
          <XAxis dataKey="label" tick={axisTick} axisLine={false} tickLine={false} interval="preserveStartEnd" minTickGap={16} />
          <YAxis tick={axisTick} axisLine={false} tickLine={false} width={44} tickFormatter={compact} />
          <Tooltip content={<ChartTooltip format={format} />} />
          {series.map((s) => (
            <Line
              key={s.key}
              type="monotone"
              dataKey={s.key}
              name={s.name}
              stroke={s.color}
              strokeWidth={s.dashed ? 2 : 3}
              strokeDasharray={s.dashed ? '6 6' : undefined}
              dot={false}
              connectNulls={false}
              activeDot={{ r: 5 }}
              animationDuration={1100}
            />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

export function ChartLegend({ items }: { items: { name: string; color: string; dashed?: boolean }[] }) {
  return (
    <div className="flex flex-wrap gap-3 text-[11px] text-[var(--text-secondary)] mt-2">
      {items.map((i) => (
        <span key={i.name} className="flex items-center gap-1.5">
          <span className="w-4 h-0.5" style={{ background: i.dashed ? `repeating-linear-gradient(90deg, ${i.color} 0 4px, transparent 4px 7px)` : i.color }} />
          {i.name}
        </span>
      ))}
    </div>
  );
}
