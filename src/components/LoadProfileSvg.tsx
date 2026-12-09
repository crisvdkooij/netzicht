import { useState } from 'react';
import { Clock, Snowflake, Sun } from 'lucide-react';
import { formatOffPeakHint } from '../data/glossary';
import { CHAIN_LINK_META } from '../data/meta';
import type { AreaEvaluation, Season } from '../types/vnext';
import { TermTip } from './TermTip';

interface LoadProfileSvgProps {
  evaluation: AreaEvaluation;
  season: Season;
  onChangeSeason: (s: Season) => void;
  selectedHour: number | null;
  onSelectHour?: (h: number | null) => void;
  plainLanguage: boolean;
  onOpenGlossary: (termKey: string) => void;
  darkMode: boolean;
}

export function LoadProfileSvg({
  evaluation,
  season,
  onChangeSeason,
  selectedHour,
  onSelectHour,
  plainLanguage,
  onOpenGlossary,
  darkMode,
}: LoadProfileSvgProps) {
  const [hoveredHour, setHoveredHour] = useState<number | null>(null);
  const [pinnedHour, setPinnedHour] = useState<number | null>(null);

  const values =
    season === 'winter' ? evaluation.hourlyWinterPct : evaluation.hourlySummerPct;
  const freeHours =
    season === 'winter'
      ? evaluation.offPeakFreeHoursWinter
      : evaluation.offPeakFreeHoursSummer;

  const maxPct = Math.max(120, Math.ceil(Math.max(...values) / 10) * 10 + 10);
  const width = 336;
  const height = 132;
  const padL = 34;
  const padR = 8;
  const padT = 10;
  const padB = 22;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;
  const yFor = (p: number) => padT + plotH - (Math.min(p, maxPct) / maxPct) * plotH;
  const y75 = yFor(75);
  const slot = plotW / 24;
  const barW = Math.max(5, slot - 3);

  const peakHour = values.indexOf(Math.max(...values));
  const activeHour = hoveredHour ?? selectedHour ?? pinnedHour ?? peakHour;
  const activePct = values[activeHour] ?? 0;

  const bottleneckDisplay = plainLanguage
    ? CHAIN_LINK_META[evaluation.bottleneckLink.id].plainLabel
    : evaluation.bottleneckLink.label;

  const handleBarSelect = (hour: number) => {
    const next = (selectedHour ?? pinnedHour) === hour ? null : hour;
    setPinnedHour(next);
    onSelectHour?.(next);
  };

  return (
    <div
      className={`rounded-xl border p-3 ${
        darkMode ? 'border-slate-800 bg-slate-900/70' : 'border-slate-200 bg-slate-50/70'
      }`}
    >
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className="flex items-center gap-1.5 text-xs font-bold">
          <Clock className="h-3.5 w-3.5 text-violet-600 dark:text-violet-300" aria-hidden="true" />
          Dagverloop knelpunt
        </span>
        <div
          role="group"
          aria-label="Seizoen voor dagverloop"
          className={`flex rounded-lg p-0.5 text-[11px] font-semibold ${
            darkMode ? 'bg-slate-800' : 'bg-slate-200/80'
          }`}
        >
          <button
            type="button"
            aria-pressed={season === 'winter'}
            onClick={() => onChangeSeason('winter')}
            className={`flex items-center gap-1 rounded-md px-2 py-1 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
              season === 'winter'
                ? darkMode
                  ? 'bg-slate-700 text-white'
                  : 'bg-white text-slate-950 shadow-2xs'
                : darkMode
                  ? 'text-slate-300'
                  : 'text-slate-700'
            }`}
          >
            <Snowflake className="h-3 w-3 text-sky-600 dark:text-sky-400" aria-hidden="true" />
            Winter
          </button>
          <button
            type="button"
            aria-pressed={season === 'summer'}
            onClick={() => onChangeSeason('summer')}
            className={`flex items-center gap-1 rounded-md px-2 py-1 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 ${
              season === 'summer'
                ? darkMode
                  ? 'bg-slate-700 text-white'
                  : 'bg-white text-slate-950 shadow-2xs'
                : darkMode
                  ? 'text-slate-300'
                  : 'text-slate-700'
            }`}
          >
            <Sun className="h-3 w-3 text-amber-600 dark:text-amber-400" aria-hidden="true" />
            Zomer
          </button>
        </div>
      </div>

      <div
        className={`mb-2 rounded-lg px-2.5 py-2 text-xs font-medium leading-snug ${
          freeHours >= 8
            ? darkMode
              ? 'bg-violet-500/15 text-violet-100 border border-violet-500/35'
              : 'bg-violet-50 text-violet-950 border border-violet-200'
            : darkMode
              ? 'bg-red-500/15 text-red-100 border border-red-500/35'
              : 'bg-red-50 text-red-950 border border-red-200'
        }`}
      >
        {freeHours >= 8 ? (
          <>
            <strong>{freeHours} uur/dag</strong> ruimte ({formatOffPeakHint(evaluation.direction, freeHours)}) — geschikt voor{' '}
            {plainLanguage ? (
              <TermTip termKey="TDTR" darkMode={darkMode} onOpenGlossary={onOpenGlossary}>
                stroom buiten piekuren
              </TermTip>
            ) : (
              <TermTip termKey="TDTR" darkMode={darkMode} onOpenGlossary={onOpenGlossary}>
                TDTR
              </TermTip>
            )}
          </>
        ) : (
          `Slechts ${freeHours} uur/dag vrije marge (${season === 'winter' ? 'winter' : 'zomer'}) — vrijwel hele dag druk`
        )}
      </div>

      <svg
        role="img"
        aria-label={`24-uurs dagverloop in ${season === 'winter' ? 'de winter' : 'de zomer'}: piek ${Math.max(...values)}% om ${String(peakHour).padStart(2, '0')}:00, ${freeHours} uur per dag onder 75% op ${bottleneckDisplay}`}
        viewBox={`0 0 ${width} ${height}`}
        className="w-full overflow-visible select-none"
        onMouseLeave={() => setHoveredHour(null)}
      >
        <rect
          x={padL}
          y={y75}
          width={plotW}
          height={padT + plotH - y75}
          fill={darkMode ? 'rgba(139, 92, 246, 0.08)' : 'rgba(139, 92, 246, 0.06)'}
        />

        {[0, 50, 75, 100].map((tick) => {
          const y = yFor(tick);
          return (
            <g key={tick}>
              <line
                x1={padL}
                x2={width - padR}
                y1={y}
                y2={y}
                stroke={
                  tick === 100
                    ? '#dc2626'
                    : tick === 75
                      ? '#7c3aed'
                      : darkMode
                        ? '#334155'
                        : '#cbd5e1'
                }
                strokeWidth={tick === 100 ? 1.4 : 1}
                strokeDasharray={tick === 100 ? '4 3' : tick === 75 ? '2 3' : undefined}
              />
              <text
                x={padL - 4}
                y={y + 3.5}
                textAnchor="end"
                className="font-mono-num"
                fontSize="10.5"
                fill={
                  tick === 100
                    ? darkMode ? '#fca5a5' : '#b91c1c'
                    : tick === 75
                      ? darkMode ? '#c4b5fd' : '#6d28d9'
                      : darkMode ? '#cbd5e1' : '#475569'
                }
              >
                {tick}%
              </text>
            </g>
          );
        })}

        {values.map((val, hour) => {
          const x = padL + hour * slot + (slot - barW) / 2;
          const y = yFor(val);
          const h = Math.max(2, padT + plotH - y);
          const isFocus = hour === activeHour;
          const col =
            val >= 100
              ? '#ef4444'
              : val >= 90
                ? '#f97316'
                : val > 75
                  ? '#eab308'
                  : '#10b981';
          return (
            <g
              key={hour}
              role="button"
              tabIndex={0}
              aria-label={`${String(hour).padStart(2, '0')}:00 uur: ${val}% belasting`}
              onMouseEnter={() => setHoveredHour(hour)}
              onFocus={() => setHoveredHour(hour)}
              onBlur={() => setHoveredHour(null)}
              onClick={() => handleBarSelect(hour)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  handleBarSelect(hour);
                }
              }}
              className="cursor-pointer focus:outline-none"
            >
              <rect x={padL + hour * slot} y={padT} width={slot} height={plotH} fill="transparent" />
              <rect
                x={x}
                y={y}
                width={barW}
                height={h}
                rx={2}
                fill={col}
                opacity={hoveredHour === null && selectedHour === null && pinnedHour === null ? 0.9 : isFocus ? 1 : 0.45}
              />
              {isFocus && (
                <rect
                  x={x - 1}
                  y={y - 1}
                  width={barW + 2}
                  height={h + 2}
                  rx={2.5}
                  fill="none"
                  stroke={darkMode ? '#f8fafc' : '#0f172a'}
                  strokeWidth={1.4}
                />
              )}
            </g>
          );
        })}

        {[0, 6, 12, 18, 23].map((h) => (
          <text
            key={h}
            x={padL + h * slot + slot / 2}
            y={height - 4}
            textAnchor="middle"
            className="font-mono-num"
            fontSize="10.5"
            fill={darkMode ? '#cbd5e1' : '#475569'}
          >
            {String(h).padStart(2, '0')}u
          </text>
        ))}
      </svg>

      <div className={`mt-1 flex items-center justify-between gap-2 text-[11px] ${darkMode ? 'text-slate-200' : 'text-slate-700'}`}>
        <span className="font-mono-num font-semibold shrink-0">
          {String(activeHour).padStart(2, '0')}:00–{String((activeHour + 1) % 24).padStart(2, '0')}:00
        </span>
        <span className="font-mono-num truncate">
          <strong>{activePct}%</strong> op {bottleneckDisplay}
        </span>
      </div>
    </div>
  );
}
