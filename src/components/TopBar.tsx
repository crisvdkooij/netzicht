import {
  Activity,
  ArrowDownToLine,
  ArrowUpFromLine,
  Building2,
  Factory,
  Home,
  MapPin,
  Moon,
  Sun,
  Zap,
} from 'lucide-react';
import { PERSONA_ORDER, PERSONAS, REGION_BOOKMARKS, type RegionBookmark } from '../data/personas';
import type { Direction, PersonaId } from '../types/grid';

interface TopBarProps {
  activePersona: PersonaId;
  onSelectPersona: (id: PersonaId) => void;
  direction: Direction;
  onChangeDirection: (d: Direction) => void;
  activeRegion: RegionBookmark['id'];
  onSelectRegion: (bookmark: RegionBookmark) => void;
  darkMode: boolean;
  onToggleDarkMode: () => void;
}

const PERSONA_ICONS: Record<PersonaId, typeof Factory> = {
  thuis: Home,
  bedrijf: Factory,
  opwek: Sun,
  gemeente: Building2,
  netbeheerder: Activity,
};

export function TopBar({
  activePersona,
  onSelectPersona,
  direction,
  onChangeDirection,
  activeRegion,
  onSelectRegion,
  darkMode,
  onToggleDarkMode,
}: TopBarProps) {
  return (
    <header
      className={`z-30 flex h-13 shrink-0 items-center justify-between gap-2 overflow-hidden border-b px-3 transition-colors ${
        darkMode
          ? 'border-slate-800 bg-slate-950 text-slate-100'
          : 'border-slate-200/90 bg-white text-slate-900'
      }`}
    >
      {/* Brand */}
      <div className="flex items-center gap-2 shrink-0">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-sky-500 to-indigo-600 text-white shadow-sm">
          <Zap className="h-4 w-4" strokeWidth={2.3} />
        </div>
        <div className="leading-tight">
          <div className="flex items-center gap-1.5">
            <span className="text-sm font-bold tracking-tight whitespace-nowrap">Netzicht</span>
            <span className="rounded bg-sky-500/15 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-sky-600 dark:text-sky-400">
              NL
            </span>
          </div>
          <p className={`hidden 2xl:block text-[11px] ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
            Zicht op 4 netvlakken • Synthetische data
          </p>
        </div>
      </div>

      {/* Persona Tabs */}
      <nav
        aria-label="Persona views"
        className={`flex items-center gap-1 rounded-xl p-1 ${
          darkMode ? 'bg-slate-900 border border-slate-800' : 'bg-slate-100 border border-slate-200/70'
        }`}
      >
        {PERSONA_ORDER.map((id) => {
          const p = PERSONAS[id];
          const Icon = PERSONA_ICONS[id];
          const active = activePersona === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onSelectPersona(id)}
              title={p.tagline}
              className={`flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-medium transition-all cursor-pointer ${
                active
                  ? darkMode
                    ? 'bg-sky-500 text-white shadow-sm'
                    : 'bg-white text-slate-900 shadow-sm ring-1 ring-slate-200/80'
                  : darkMode
                    ? 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/70'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-white/60'
              }`}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" />
              <span className="hidden 2xl:inline whitespace-nowrap">{p.shortLabel}</span>
              <span className="2xl:hidden whitespace-nowrap">
                {id === 'netbeheerder' ? 'Netbeheer' : p.shortLabel.split(' ')[0]}
              </span>
            </button>
          );
        })}
      </nav>

      {/* Right controls: Direction + Region Bookmarks + Theme */}
      <div className="flex items-center gap-2 shrink-0">
        {/* Afname / Invoeding */}
        <div
          className={`flex items-center rounded-lg p-0.5 text-xs font-medium ${
            darkMode ? 'bg-slate-900 border border-slate-800' : 'bg-slate-100 border border-slate-200/70'
          }`}
        >
          <button
            type="button"
            onClick={() => onChangeDirection('afname')}
            className={`flex items-center gap-1 rounded-md px-2.5 py-1 transition-all cursor-pointer ${
              direction === 'afname'
                ? 'bg-sky-600 text-white shadow-xs'
                : darkMode
                  ? 'text-slate-400 hover:text-slate-200'
                  : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <ArrowDownToLine className="h-3.5 w-3.5" />
            <span>Afname</span>
          </button>
          <button
            type="button"
            onClick={() => onChangeDirection('invoeding')}
            className={`flex items-center gap-1 rounded-md px-2.5 py-1 transition-all cursor-pointer ${
              direction === 'invoeding'
                ? 'bg-emerald-600 text-white shadow-xs'
                : darkMode
                  ? 'text-slate-400 hover:text-slate-200'
                  : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <ArrowUpFromLine className="h-3.5 w-3.5" />
            <span>Invoeding</span>
          </button>
        </div>

        {/* Region quick-jump bookmarks */}
        <div
          className={`hidden lg:flex items-center gap-0.5 rounded-lg p-0.5 text-xs ${
            darkMode ? 'bg-slate-900 border border-slate-800' : 'bg-slate-100 border border-slate-200/70'
          }`}
        >
          {REGION_BOOKMARKS.map((bm) => {
            const isSelected = activeRegion === bm.id;
            return (
              <button
                key={bm.id}
                type="button"
                onClick={() => onSelectRegion(bm)}
                title={bm.subtitle}
                className={`flex items-center gap-1 rounded-md px-2 py-1 font-medium transition-all cursor-pointer ${
                  isSelected
                    ? darkMode
                      ? 'bg-slate-700 text-white'
                      : 'bg-white text-slate-900 shadow-xs ring-1 ring-slate-200'
                    : darkMode
                      ? 'text-slate-400 hover:text-slate-200'
                      : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {bm.id !== 'nl' && <MapPin className="h-3 w-3 text-sky-500 shrink-0" />}
                <span className="whitespace-nowrap">{bm.id === 'nl' ? 'Heel NL' : bm.label}</span>
              </button>
            );
          })}
        </div>

        {/* Light / Dark mode toggle */}
        <button
          type="button"
          onClick={onToggleDarkMode}
          title={darkMode ? 'Schakel naar lichte kaartmodus' : 'Schakel naar donkere kaartmodus'}
          className={`flex h-8 w-8 items-center justify-center rounded-lg border transition-colors cursor-pointer ${
            darkMode
              ? 'border-slate-700 bg-slate-900 text-amber-300 hover:bg-slate-800'
              : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900'
          }`}
        >
          {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </button>
      </div>
    </header>
  );
}
