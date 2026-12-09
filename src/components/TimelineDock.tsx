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
    <div className="pointer-events-none absolute right-2 bottom-7 left-2 z-[400] flex flex-col items-center gap-2 sm:right-3 sm:left-3">
      {/* Extra zwevende 24-uurs Tijdslider wanneer 'Belasting per uur' actief is */}
      {colorMode === 'hourly_load' && (
        <div
          className={`pointer-events-auto flex w-full max-w-[540px] flex-wrap items-center gap-2 rounded-2xl border px-3 py-2 shadow-xl backdrop-blur-md sm:flex-nowrap ${
            darkMode
              ? 'border-sky-500/40 bg-slate-950/95 text-slate-100'
              : 'border-sky-300 bg-white/95 text-slate-900'
          }`}
        >
          <button
            type="button"
            onClick={onTogglePlayHours}
            aria-label={isPlayingHours ? 'Pauzeer 24-uurs animatie' : 'Speel de dag af van 00:00 tot 23:00'}
            title={isPlayingHours ? 'Pauzeer 24-uurs animatie' : 'Speel de dag af (00:00–23:00)'}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-violet-700 text-white hover:bg-violet-600 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500"
          >
            {isPlayingHours ? <Pause className="h-3.5 w-3.5" aria-hidden="true" /> : <Play className="h-3.5 w-3.5 ml-0.5" aria-hidden="true" />}
          </button>

          {/* Expliciete Piekuur-knop i.p.v. verborgen -1 op de slider */}
          <button
            type="button"
            aria-pressed={selectedHour === null}
            onClick={() => onChangeHour(selectedHour === null ? 18 : null)}
            className={`flex shrink-0 items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-bold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 ${
              selectedHour === null
                ? 'border-violet-600 bg-violet-700 text-white'
                : darkMode
                  ? 'border-slate-700 bg-slate-900 text-slate-200 hover:border-slate-600'
                  : 'border-slate-200 bg-slate-50 text-slate-800 hover:bg-slate-100'
            }`}
          >
            <Clock className="h-3 w-3" aria-hidden="true" />
            <span className="font-mono-num">
              {selectedHour === null ? 'Piekuur' : `${String(selectedHour).padStart(2, '0')}:00`}
            </span>
          </button>

          <input
            type="range"
            min={0}
            max={23}
            step={1}
            value={selectedHour ?? 18}
            onChange={(e) => onChangeHour(Number(e.target.value))}
            aria-label="Kies uur van de dag (00:00 tot 23:00)"
            className="flex-1 min-w-[90px] accent-violet-700 cursor-pointer h-2 py-2"
          />

          <div
            role="group"
            aria-label="Seizoen"
            className={`flex shrink-0 rounded-lg p-0.5 text-[11px] font-semibold ${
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
              Win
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
              Zom
            </button>
          </div>
        </div>
      )}

      {/* Hoofd-tijdlijn 2026–2035 + Onzekerheidsscenario (+2j vertraging) */}
      <div
        className={`pointer-events-auto flex w-full max-w-[600px] items-center gap-2 sm:gap-3 rounded-2xl border px-2.5 py-2 sm:px-3.5 shadow-xl backdrop-blur-md ${
          darkMode
            ? 'border-slate-700/80 bg-slate-950/95 text-slate-100'
            : 'border-slate-200/90 bg-white/95 text-slate-900'
        }`}
      >
        <button
          type="button"
          onClick={onTogglePlayYears}
          aria-label={isPlayingYears ? 'Pauzeer jaarprognose' : 'Speel prognose 2026 tot 2035 af'}
          title={isPlayingYears ? 'Pauzeer jaren' : 'Speel prognose 2026–2035 af'}
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-sky-700 text-white shadow-sm hover:bg-sky-600 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
        >
          {isPlayingYears ? <Pause className="h-3.5 w-3.5" aria-hidden="true" /> : <Play className="h-3.5 w-3.5 ml-0.5" aria-hidden="true" />}
        </button>

        <div className="shrink-0 leading-tight">
          <div className="flex items-center gap-1">
            <Calendar className="h-3.5 w-3.5 text-sky-700 dark:text-sky-400" aria-hidden="true" />
            <span className="font-mono-num text-sm font-extrabold">{year}</span>
          </div>
          <div className={`text-[11px] ${darkMode ? 'text-slate-300' : 'text-slate-600'}`}>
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
            aria-label="Peiljaar 2026 tot 2035"
            className="block w-full accent-sky-700 cursor-pointer h-2 py-2"
          />
          <div className="hidden sm:flex justify-between px-0.5">
            {YEARS.map((y) => (
              <button
                key={y}
                type="button"
                aria-label={`Peiljaar ${y}`}
                aria-pressed={y === year}
                onClick={() => onChangeYear(y)}
                className={`rounded px-1 py-0.5 font-mono-num text-[11px] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
                  y === year
                    ? 'font-bold text-sky-700 dark:text-sky-300'
                    : darkMode
                      ? 'text-slate-300 hover:text-white'
                      : 'text-slate-600 hover:text-slate-950'
                }`}
              >
                {String(y).slice(2)}
              </button>
            ))}
          </div>
        </div>

        {/* Onzekerheidsscenario: Basisplanning vs +2j vergunningsvertraging */}
        <div
          role="group"
          aria-label="Planningsscenario"
          className={`flex shrink-0 flex-col rounded-xl border p-0.5 text-[11px] font-semibold ${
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
            aria-pressed={delayYears === 0}
            onClick={() => onChangeDelay(0)}
            className={`rounded-lg px-2 py-1 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
              delayYears === 0
                ? darkMode
                  ? 'bg-slate-700 text-white'
                  : 'bg-white text-slate-950 shadow-2xs'
                : darkMode
                  ? 'text-slate-300 hover:text-white'
                  : 'text-slate-700 hover:text-slate-950'
            }`}
          >
            Basisplan
          </button>
          <button
            type="button"
            aria-pressed={delayYears === 2}
            onClick={() => onChangeDelay(2)}
            className={`flex items-center gap-0.5 rounded-lg px-2 py-1 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 ${
              delayYears === 2
                ? 'bg-amber-400 text-slate-950 shadow-2xs'
                : darkMode
                  ? 'text-slate-300 hover:text-amber-300'
                  : 'text-slate-700 hover:text-amber-900'
            }`}
          >
            <AlertTriangle className="h-3 w-3" aria-hidden="true" />
            +2j
            <span className="hidden sm:inline"> vertraagd</span>
          </button>
        </div>
      </div>
    </div>
  );
}
