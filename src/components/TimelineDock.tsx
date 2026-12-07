import { AlertTriangle, Calendar, Clock, Pause, Play, Snowflake, Sun } from 'lucide-react';
import { MAX_YEAR, MIN_YEAR } from '../engine/gridEngine';
import type { ColorMode, DelayScenario, Season } from '../types/vnext';

interface TimelineDockProps {
  year: number;
  onChangeYear: (y: number) => void;
  isPlayingYears: boolean;
  onTogglePlayYears: () => void;
  delayYears: DelayScenario;
  onChangeDelay: (d: DelayScenario) => void;
  colorMode: ColorMode;
  selectedHour: number | null;
  onChangeHour: (h: number | null) => void;
  isPlayingHours: boolean;
  onTogglePlayHours: () => void;
  season: Season;
  onChangeSeason: (s: Season) => void;
  upgradesCompletedCount: number;
  totalUpgradesCount: number;
  darkMode: boolean;
}

const YEARS = Array.from({ length: MAX_YEAR - MIN_YEAR + 1 }, (_, i) => MIN_YEAR + i);

export function TimelineDock({
  year,
  onChangeYear,
  isPlayingYears,
  onTogglePlayYears,
  delayYears,
  onChangeDelay,
  colorMode,
  selectedHour,
  onChangeHour,
  isPlayingHours,
  onTogglePlayHours,
  season,
  onChangeSeason,
  upgradesCompletedCount,
  totalUpgradesCount,
  darkMode,
}: TimelineDockProps) {
  return (
    <div className="pointer-events-none absolute right-3 bottom-3 left-3 z-[400] flex flex-col items-center gap-2">
      {/* Extra zwevende 24-uurs Tijdslider wanneer 'Belasting per uur' actief is */}
      {colorMode === 'hourly_load' && (
        <div
          className={`pointer-events-auto flex w-full max-w-[540px] items-center gap-2.5 rounded-2xl border px-3.5 py-2 shadow-xl backdrop-blur-md ${
            darkMode
              ? 'border-sky-500/40 bg-slate-950/92 text-slate-100'
              : 'border-sky-300 bg-white/95 text-slate-900'
          }`}
        >
          <button
            type="button"
            onClick={onTogglePlayHours}
            title={isPlayingHours ? 'Pauzeer 24-uurs animatie' : 'Speel de dag af (00:00–23:00)'}
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-violet-600 text-white hover:bg-violet-500 cursor-pointer"
          >
            {isPlayingHours ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3 ml-0.5" />}
          </button>

          <div className="flex items-center gap-1.5 shrink-0">
            <Clock className="h-3.5 w-3.5 text-violet-500" />
            <span className="font-mono-num text-xs font-bold w-[52px]">
              {selectedHour === null ? 'Piekuur' : `${String(selectedHour).padStart(2, '0')}:00`}
            </span>
          </div>

          <input
            type="range"
            min={-1}
            max={23}
            step={1}
            value={selectedHour === null ? -1 : selectedHour}
            onChange={(e) => {
              const v = Number(e.target.value);
              onChangeHour(v < 0 ? null : v);
            }}
            aria-label="Uur van de dag"
            className="flex-1 min-w-0 accent-violet-600 cursor-pointer h-1.5"
          />

          <div
            className={`flex shrink-0 rounded-lg p-0.5 text-[10px] font-semibold ${
              darkMode ? 'bg-slate-800' : 'bg-slate-200/80'
            }`}
          >
            <button
              type="button"
              onClick={() => onChangeSeason('winter')}
              className={`flex items-center gap-1 rounded-md px-1.5 py-0.5 cursor-pointer ${
                season === 'winter'
                  ? darkMode
                    ? 'bg-slate-700 text-white'
                    : 'bg-white text-slate-900 shadow-2xs'
                  : 'text-slate-500'
              }`}
            >
              <Snowflake className="h-2.5 w-2.5 text-sky-500" />
              Win
            </button>
            <button
              type="button"
              onClick={() => onChangeSeason('summer')}
              className={`flex items-center gap-1 rounded-md px-1.5 py-0.5 cursor-pointer ${
                season === 'summer'
                  ? darkMode
                    ? 'bg-slate-700 text-white'
                    : 'bg-white text-slate-900 shadow-2xs'
                  : 'text-slate-500'
              }`}
            >
              <Sun className="h-2.5 w-2.5 text-amber-500" />
              Zom
            </button>
          </div>
        </div>
      )}

      {/* Hoofd-tijdlijn 2026–2035 + Onzekerheidsscenario (+2j vertraging) */}
      <div
        className={`pointer-events-auto flex w-full max-w-[600px] items-center gap-3 overflow-hidden rounded-2xl border px-3.5 py-2 shadow-xl backdrop-blur-md ${
          darkMode
            ? 'border-slate-700/80 bg-slate-950/92 text-slate-100'
            : 'border-slate-200/90 bg-white/95 text-slate-900'
        }`}
      >
        <button
          type="button"
          onClick={onTogglePlayYears}
          title={isPlayingYears ? 'Pauzeer jaren' : 'Speel prognose 2026–2035 af'}
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-sky-600 text-white shadow-sm hover:bg-sky-500 cursor-pointer"
        >
          {isPlayingYears ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5 ml-0.5" />}
        </button>

        <div className="shrink-0 leading-tight">
          <div className="flex items-center gap-1">
            <Calendar className="h-3.5 w-3.5 text-sky-500" />
            <span className="font-mono-num text-sm font-extrabold">{year}</span>
          </div>
          <div className={`text-[10px] ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
            {upgradesCompletedCount}/{totalUpgradesCount} klaar
          </div>
        </div>

        <div className="flex-1 min-w-0">
          <input
            type="range"
            min={MIN_YEAR}
            max={MAX_YEAR}
            step={1}
            value={year}
            onChange={(e) => onChangeYear(Number(e.target.value))}
            aria-label="Peiljaar 2026–2035"
            className="block w-full accent-sky-600 cursor-pointer h-1.5"
          />
          <div className="mt-0.5 flex justify-between px-0.5">
            {YEARS.map((y) => (
              <button
                key={y}
                type="button"
                onClick={() => onChangeYear(y)}
                className={`font-mono-num text-[10px] cursor-pointer ${
                  y === year
                    ? 'font-bold text-sky-600 dark:text-sky-400'
                    : darkMode
                      ? 'text-slate-400 hover:text-slate-200'
                      : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                {String(y).slice(2)}
              </button>
            ))}
          </div>
        </div>

        {/* Onzekerheidsscenario: Basisplanning vs +2j vergunningsvertraging */}
        <div
          className={`flex shrink-0 flex-col rounded-xl border p-0.5 text-[10px] font-semibold ${
            delayYears > 0
              ? darkMode
                ? 'border-amber-500/50 bg-amber-950/40'
                : 'border-amber-300 bg-amber-50'
              : darkMode
                ? 'border-slate-800 bg-slate-900'
                : 'border-slate-200 bg-slate-100'
          }`}
          title="Simuleer vergunnings- en realisatievertraging op alle geplande netuitbreidingen"
        >
          <button
            type="button"
            onClick={() => onChangeDelay(0)}
            className={`rounded-lg px-2 py-0.5 cursor-pointer transition-colors ${
              delayYears === 0
                ? darkMode
                  ? 'bg-slate-700 text-white'
                  : 'bg-white text-slate-900 shadow-2xs'
                : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            Basisplan
          </button>
          <button
            type="button"
            onClick={() => onChangeDelay(2)}
            className={`flex items-center gap-0.5 rounded-lg px-2 py-0.5 cursor-pointer transition-colors ${
              delayYears === 2
                ? 'bg-amber-500 text-slate-950 shadow-2xs'
                : 'text-slate-500 hover:text-amber-600 dark:hover:text-amber-400'
            }`}
          >
            <AlertTriangle className="h-2.5 w-2.5" />
            +2j vertraagd
          </button>
        </div>
      </div>
    </div>
  );
}
