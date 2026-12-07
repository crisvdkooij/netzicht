import { Calendar, Pause, Play, Wrench } from 'lucide-react';
import { MAX_YEAR, MIN_YEAR } from '../engine/capacityEngine';
import type { GridUpgradeProject } from '../types/grid';

interface TimelineBarProps {
  year: number;
  onChangeYear: (y: number) => void;
  isPlaying: boolean;
  onTogglePlay: () => void;
  upgrades: GridUpgradeProject[];
  onFocusUpgrade: (upgrade: GridUpgradeProject) => void;
  darkMode: boolean;
}

const YEARS = Array.from({ length: MAX_YEAR - MIN_YEAR + 1 }, (_, i) => MIN_YEAR + i);

export function TimelineBar({
  year,
  onChangeYear,
  isPlaying,
  onTogglePlay,
  upgrades,
  onFocusUpgrade,
  darkMode,
}: TimelineBarProps) {
  const upgradesThisYear = upgrades.filter((u) => u.completionYear === year);
  const completedCount = upgrades.filter((u) => u.completionYear <= year).length;

  return (
    <div
      className={`pointer-events-auto flex w-full max-w-[560px] flex-col gap-2 overflow-hidden rounded-2xl border px-3.5 py-2.5 shadow-xl backdrop-blur-md transition-colors ${
        darkMode
          ? 'border-slate-700/80 bg-slate-950/92 text-slate-100'
          : 'border-slate-200/90 bg-white/95 text-slate-900'
      }`}
    >
      <div className="flex items-center gap-3 min-w-0">
        {/* Play / Pause */}
        <button
          type="button"
          onClick={onTogglePlay}
          title={isPlaying ? 'Pauzeer tijdlijn' : 'Speel prognose 2026–2035 af'}
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-sky-600 text-white shadow-sm hover:bg-sky-500 transition-colors cursor-pointer"
        >
          {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5 ml-0.5" />}
        </button>

        {/* Active Year Readout */}
        <div className="shrink-0 leading-tight">
          <div className="flex items-center gap-1.5">
            <Calendar className="h-3.5 w-3.5 text-sky-500" />
            <span className="font-mono-num text-base font-bold">{year}</span>
          </div>
          <div className={`text-[10px] ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
            {completedCount}/{upgrades.length} verzwaringen gereed
          </div>
        </div>

        {/* Slider & Year Ticks */}
        <div className="flex-1 min-w-0">
          <input
            type="range"
            min={MIN_YEAR}
            max={MAX_YEAR}
            step={1}
            value={year}
            onChange={(e) => onChangeYear(Number(e.target.value))}
            aria-label="Prognosejaar selecteren"
            className="block w-full accent-sky-600 cursor-pointer h-1.5"
          />
          <div className="mt-1 flex justify-between px-0.5">
            {YEARS.map((y) => {
              const count = upgrades.filter((u) => u.completionYear === y).length;
              const isSelected = y === year;
              return (
                <button
                  key={y}
                  type="button"
                  onClick={() => onChangeYear(y)}
                  className={`flex flex-col items-center cursor-pointer group ${
                    isSelected
                      ? 'text-sky-600 dark:text-sky-400 font-bold'
                      : darkMode
                        ? 'text-slate-400 hover:text-slate-200'
                        : 'text-slate-500 hover:text-slate-900'
                  }`}
                >
                  <span className="font-mono-num text-[10px]">{String(y).slice(2)}</span>
                  <span
                    className={`mt-0.5 h-1.5 w-1.5 rounded-full transition-transform ${
                      count > 0
                        ? y <= year
                          ? 'bg-emerald-500 scale-110'
                          : 'bg-sky-500/70 group-hover:scale-125'
                        : 'bg-transparent'
                    }`}
                    title={count > 0 ? `${count} geplande uitbreiding(en) in ${y}` : undefined}
                  />
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Upgrades completing in selected year */}
      {upgradesThisYear.length > 0 && (
        <div
          className={`custom-scrollbar flex items-center gap-1.5 overflow-x-auto border-t pt-2 text-[11px] ${
            darkMode ? 'border-slate-800' : 'border-slate-200/80'
          }`}
        >
          <span className="inline-flex items-center gap-1 rounded bg-emerald-500/15 px-1.5 py-0.5 font-semibold text-emerald-700 dark:text-emerald-300 shrink-0">
            <Wrench className="h-3 w-3" />
            {year}:
          </span>
          {upgradesThisYear.map((upg) => (
            <button
              key={upg.id}
              type="button"
              onClick={() => onFocusUpgrade(upg)}
              title={upg.name}
              className={`max-w-[210px] truncate shrink-0 rounded-md border px-2 py-0.5 font-medium transition-colors cursor-pointer ${
                darkMode
                  ? 'border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200'
                  : 'border-slate-200 bg-slate-50 hover:bg-sky-50 hover:border-sky-300 text-slate-700'
              }`}
            >
              {upg.name}{' '}
              <span className="font-mono-num text-emerald-600 dark:text-emerald-400">
                +{upg.addedCapacityMva} MVA
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
