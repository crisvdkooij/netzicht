import { useState } from 'react';
import { Clock, Snowflake, Sun } from 'lucide-react';
import type { ProjectedNodeMetrics } from '../types/grid';

interface LoadProfileChartProps {
  metrics: ProjectedNodeMetrics;
  darkMode: boolean;
}

export function LoadProfileChart({ metrics, darkMode }: LoadProfileChartProps) {
  const [season, setSeason] = useState<'winter' | 'summer'>(
    metrics.direction === 'invoeding' ? 'summer' : 'winter',
  );
  const [hoveredHour, setHoveredHour] = useState<number | null>(null);

  const values =
    season === 'winter' ? metrics.hourlyLoadWinterPct : metrics.hourlyLoadSummerPct;
  const freeHours =
    season === 'winter' ? metrics.offPeakFreeHoursWinter : metrics.offPeakFreeHoursSummer;

  const maxChartPct = Math.max(120, Math.ceil(Math.max(...values) / 10) * 10 + 10);
  const width = 340;
  const height = 134;
  const padLeft = 30;
  const padRight = 8;
  const padTop = 12;
  const padBottom = 22;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const yForPct = (pct: number) => padTop + plotH - (Math.min(pct, maxChartPct) / maxChartPct) * plotH;
  const y75 = yForPct(75);
  const barSlot = plotW / 24;
  const barW = Math.max(5, barSlot - 3);

  const activeHour = hoveredHour ?? values.indexOf(Math.max(...values));
  const activePct = values[activeHour] ?? 0;
  const activeMva = Number(((activePct / 100) * metrics.firmCapacityMva).toFixed(1));
  const freeMvaAtHour = Number(Math.max(0, metrics.firmCapacityMva - activeMva).toFixed(1));

  return (
    <div
      className={`rounded-xl border p-3 ${
        darkMode ? 'border-slate-800 bg-slate-900/70' : 'border-slate-200 bg-slate-50/70'
      }`}
    >
      {/* Header + Season Toggle */}
      <div className="mb-2 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <Clock className="h-3.5 w-3.5 text-violet-500" />
          <h4 className="text-xs font-semibold">24-uurs belastingsprofiel</h4>
        </div>
        <div
          className={`flex rounded-lg p-0.5 text-[11px] font-medium ${
            darkMode ? 'bg-slate-800' : 'bg-slate-200/80'
          }`}
        >
          <button
            type="button"
            onClick={() => setSeason('winter')}
            className={`flex items-center gap-1 rounded-md px-2 py-0.5 cursor-pointer transition-colors ${
              season === 'winter'
                ? darkMode
                  ? 'bg-slate-700 text-white'
                  : 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
            }`}
          >
            <Snowflake className="h-3 w-3 text-sky-500" />
            Winter
          </button>
          <button
            type="button"
            onClick={() => setSeason('summer')}
            className={`flex items-center gap-1 rounded-md px-2 py-0.5 cursor-pointer transition-colors ${
              season === 'summer'
                ? darkMode
                  ? 'bg-slate-700 text-white'
                  : 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
            }`}
          >
            <Sun className="h-3 w-3 text-amber-500" />
            Zomer
          </button>
        </div>
      </div>

      {/* Summary pill for TDTR / daluren */}
      <div
        className={`mb-2 flex items-center justify-between rounded-lg px-2.5 py-1.5 text-[11px] ${
          freeHours >= 8
            ? darkMode
              ? 'bg-violet-500/15 text-violet-200 border border-violet-500/30'
              : 'bg-violet-50 text-violet-900 border border-violet-200'
            : darkMode
              ? 'bg-red-500/15 text-red-200 border border-red-500/30'
              : 'bg-red-50 text-red-900 border border-red-200'
        }`}
      >
        <span className="font-medium">
          {freeHours >= 8
            ? `${freeHours} uur/dag ≥ 25% vrij — geschikt voor TDTR / daluren`
            : `Slechts ${freeHours} uur/dag met ruime daluurmarge`}
        </span>
        <span className="font-mono-num font-semibold shrink-0 ml-2">
          ~{metrics.tdtrAvailableMw} MW
        </span>
      </div>

      {/* SVG Bar Chart */}
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full overflow-visible select-none"
        onMouseLeave={() => setHoveredHour(null)}
      >
        {/* Background band for TDTR zone (<= 75%) */}
        <rect
          x={padLeft}
          y={y75}
          width={plotW}
          height={padTop + plotH - y75}
          fill={darkMode ? 'rgba(139, 92, 246, 0.08)' : 'rgba(139, 92, 246, 0.06)'}
        />

        {/* Gridlines & Y labels */}
        {[0, 50, 75, 100].map((tick) => {
          const y = yForPct(tick);
          const isCap = tick === 100;
          const isTdtr = tick === 75;
          return (
            <g key={tick}>
              <line
                x1={padLeft}
                x2={width - padRight}
                y1={y}
                y2={y}
                stroke={
                  isCap
                    ? '#ef4444'
                    : isTdtr
                      ? '#8b5cf6'
                      : darkMode
                        ? '#334155'
                        : '#cbd5e1'
                }
                strokeWidth={isCap ? 1.4 : 1}
                strokeDasharray={isCap ? '4 3' : isTdtr ? '2 3' : undefined}
              />
              <text
                x={padLeft - 4}
                y={y + 3}
                textAnchor="end"
                className="font-mono-num"
                fontSize="9"
                fill={
                  isCap
                    ? '#ef4444'
                    : isTdtr
                      ? '#7c3aed'
                      : darkMode
                        ? '#94a3b8'
                        : '#64748b'
                }
              >
                {tick}%
              </text>
            </g>
          );
        })}

        {/* Bars */}
        {values.map((val, hour) => {
          const x = padLeft + hour * barSlot + (barSlot - barW) / 2;
          const y = yForPct(val);
          const h = Math.max(2, padTop + plotH - y);
          const isHovered = hour === activeHour;
          const barColor =
            val >= 100
              ? '#ef4444'
              : val >= 90
                ? '#f97316'
                : val > 75
                  ? '#eab308'
                  : '#22c55e';

          return (
            <g
              key={hour}
              onMouseEnter={() => setHoveredHour(hour)}
              className="cursor-pointer"
            >
              {/* Invisible hit target */}
              <rect
                x={padLeft + hour * barSlot}
                y={padTop}
                width={barSlot}
                height={plotH}
                fill="transparent"
              />
              <rect
                x={x}
                y={y}
                width={barW}
                height={h}
                rx={2}
                fill={barColor}
                opacity={hoveredHour === null ? 0.88 : isHovered ? 1 : 0.45}
              />
              {isHovered && (
                <rect
                  x={x - 1}
                  y={y - 1}
                  width={barW + 2}
                  height={h + 2}
                  rx={2.5}
                  fill="none"
                  stroke={darkMode ? '#f8fafc' : '#0f172a'}
                  strokeWidth={1.2}
                />
              )}
            </g>
          );
        })}

        {/* X-axis ticks */}
        {[0, 6, 12, 18, 23].map((hour) => (
          <text
            key={hour}
            x={padLeft + hour * barSlot + barSlot / 2}
            y={height - 5}
            textAnchor="middle"
            className="font-mono-num"
            fontSize="9"
            fill={darkMode ? '#94a3b8' : '#64748b'}
          >
            {String(hour).padStart(2, '0')}u
          </text>
        ))}
      </svg>

      {/* Active hour inspector readout */}
      <div
        className={`mt-1.5 flex items-center justify-between text-[11px] ${
          darkMode ? 'text-slate-300' : 'text-slate-600'
        }`}
      >
        <span>
          <strong className="font-mono-num">
            {String(activeHour).padStart(2, '0')}:00–{String((activeHour + 1) % 24).padStart(2, '0')}:00
          </strong>
          {hoveredHour === null ? ' (piekuur)' : ''}
        </span>
        <span className="font-mono-num">
          <strong>{activePct}%</strong> ({activeMva} / {metrics.firmCapacityMva} MVA •{' '}
          {freeMvaAtHour > 0 ? `${freeMvaAtHour} MVA vrij` : 'overbelast'})
        </span>
      </div>
    </div>
  );
}
