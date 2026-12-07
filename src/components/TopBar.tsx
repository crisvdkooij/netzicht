import { useMemo, useRef, useState } from 'react';
import {
  Activity,
  Building2,
  Check,
  Factory,
  HelpCircle,
  Home,
  Moon,
  Search,
  Share2,
  Sun,
  X,
  Zap,
} from 'lucide-react';
import { PERSONA_META, PERSONA_ORDER } from '../data/meta';
import { KOPPELSTATIONS, SERVICE_AREAS } from '../data/nlGridData';
import type { PersonaId } from '../types/vnext';

interface TopBarProps {
  persona: PersonaId;
  onSelectPersona: (p: PersonaId) => void;
  onSelectArea: (areaId: string, flyTo?: boolean) => void;
  onOpenHelp: () => void;
  onCopyShareLink: () => void;
  copiedLink: boolean;
  darkMode: boolean;
  onToggleDarkMode: () => void;
}

const PERSONA_ICONS: Record<PersonaId, typeof Home> = {
  thuis: Home,
  bedrijf: Factory,
  opwek: Sun,
  regio: Building2,
  expert: Activity,
};

interface SearchItem {
  id: string;
  label: string;
  sub: string;
  targetAreaId: string;
  kind: 'gebied' | 'koppel';
}

export function TopBar({
  persona,
  onSelectPersona,
  onSelectArea,
  onOpenHelp,
  onCopyShareLink,
  copiedLink,
  darkMode,
  onToggleDarkMode,
}: TopBarProps) {
  const [searchText, setSearchText] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const allSearchItems = useMemo<SearchItem[]>(() => {
    const areaItems: SearchItem[] = SERVICE_AREAS.map((a) => ({
      id: a.id,
      label: a.name,
      sub: `${a.stationName} · ${a.province} · ${a.operator}`,
      targetAreaId: a.id,
      kind: 'gebied',
    }));
    const koppelItems: SearchItem[] = KOPPELSTATIONS.map((k) => {
      const linkedArea = SERVICE_AREAS.find((a) => a.koppelId === k.id) ?? SERVICE_AREAS[0];
      return {
        id: k.id,
        label: `${k.name} (${k.code})`,
        sub: `TenneT ${k.voltageKv} kV koppelstation · ${k.province}`,
        targetAreaId: linkedArea.id,
        kind: 'koppel',
      };
    });
    return [...areaItems, ...koppelItems];
  }, []);

  const matches = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    if (!q) return allSearchItems.slice(0, 7);
    return allSearchItems
      .filter(
        (item) =>
          item.label.toLowerCase().includes(q) || item.sub.toLowerCase().includes(q),
      )
      .slice(0, 8);
  }, [searchText, allSearchItems]);

  return (
    <header
      className={`z-40 flex h-13 shrink-0 items-center justify-between gap-2 border-b px-3 transition-colors ${
        darkMode
          ? 'border-slate-800 bg-slate-950 text-slate-100'
          : 'border-slate-200/90 bg-white text-slate-900'
      }`}
    >
      {/* Brand */}
      <div className="flex items-center gap-2 shrink-0">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-sky-500 via-indigo-500 to-violet-600 text-white shadow-sm">
          <Zap className="h-4 w-4" strokeWidth={2.4} />
        </div>
        <div className="leading-tight">
          <div className="flex items-center gap-1.5">
            <span className="text-sm font-extrabold tracking-tight whitespace-nowrap">
              Netzicht
            </span>
            <span className="rounded bg-gradient-to-r from-sky-500/20 to-violet-500/20 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-sky-600 dark:text-sky-300">
              vNext
            </span>
          </div>
          <p className={`hidden 2xl:block text-[10px] ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
            7 schakels · Flex · Prognose 2026–2035
          </p>
        </div>
      </div>

      {/* 5 Persona Tabs */}
      <nav
        aria-label="Weergave per doelgroep"
        className={`flex items-center gap-1 rounded-xl p-1 ${
          darkMode
            ? 'border border-slate-800 bg-slate-900'
            : 'border border-slate-200/80 bg-slate-100'
        }`}
      >
        {PERSONA_ORDER.map((id) => {
          const meta = PERSONA_META[id];
          const Icon = PERSONA_ICONS[id];
          const active = persona === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onSelectPersona(id)}
              title={meta.questionSub}
              className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-all cursor-pointer whitespace-nowrap ${
                active
                  ? darkMode
                    ? 'bg-sky-500 text-white shadow-sm'
                    : 'bg-white text-slate-900 shadow-sm ring-1 ring-slate-200/80'
                  : darkMode
                    ? 'text-slate-400 hover:bg-slate-800 hover:text-slate-100'
                    : 'text-slate-600 hover:bg-white/70 hover:text-slate-900'
              }`}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" />
              <span>{meta.shortLabel}</span>
            </button>
          );
        })}
      </nav>

      {/* Right: Autocomplete Search + Share URL + Theme Toggle */}
      <div className="flex items-center gap-2 shrink-0">
        {/* Global Place / Station Search */}
        <div className="relative w-[180px] xl:w-[235px]">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <input
            ref={inputRef}
            type="text"
            value={searchText}
            onFocus={() => setSearchOpen(true)}
            onBlur={() => setTimeout(() => setSearchOpen(false), 160)}
            onChange={(e) => {
              setSearchText(e.target.value);
              setSearchOpen(true);
            }}
            placeholder="Zoek plaats, wijk of station..."
            aria-label="Zoek plaats of station"
            className={`w-full rounded-lg border py-1.5 pr-7 pl-8 text-xs outline-none transition-colors ${
              darkMode
                ? 'border-slate-700 bg-slate-900 text-slate-100 placeholder:text-slate-500 focus:border-sky-500'
                : 'border-slate-200 bg-slate-50 text-slate-900 placeholder:text-slate-400 focus:border-sky-500 focus:bg-white'
            }`}
          />
          {searchText && (
            <button
              type="button"
              onClick={() => setSearchText('')}
              className="absolute top-1/2 right-2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
            >
              <X className="h-3 w-3" />
            </button>
          )}

          {searchOpen && matches.length > 0 && (
            <div
              className={`absolute right-0 left-0 top-full z-50 mt-1 max-h-72 overflow-y-auto rounded-xl border p-1 shadow-xl ${
                darkMode
                  ? 'border-slate-700 bg-slate-900 text-slate-100'
                  : 'border-slate-200 bg-white text-slate-900'
              }`}
            >
              {matches.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    onSelectArea(item.targetAreaId, true);
                    setSearchText(item.label);
                    setSearchOpen(false);
                  }}
                  className={`flex w-full flex-col rounded-lg px-2.5 py-1.5 text-left transition-colors cursor-pointer ${
                    darkMode ? 'hover:bg-slate-800' : 'hover:bg-sky-50'
                  }`}
                >
                  <span className="text-xs font-semibold truncate">{item.label}</span>
                  <span className={`text-[10px] truncate ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                    {item.sub}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Bescheiden ? Uitleg knop */}
        <button
          type="button"
          onClick={onOpenHelp}
          title="Begrippenlijst & uitleg in gewone taal"
          className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
            darkMode
              ? 'border-sky-500/40 bg-sky-500/10 text-sky-300 hover:bg-sky-500/20'
              : 'border-sky-300/80 bg-sky-50 text-sky-700 hover:bg-sky-100'
          }`}
        >
          <HelpCircle className="h-3.5 w-3.5 shrink-0" />
          <span>Uitleg</span>
        </button>

        {/* Shareable URL button */}
        <button
          type="button"
          onClick={onCopyShareLink}
          title="Kopieer deelbare link van dit volledige scenario"
          className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
            copiedLink
              ? 'border-emerald-500 bg-emerald-600 text-white'
              : darkMode
                ? 'border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
          }`}
        >
          {copiedLink ? <Check className="h-3.5 w-3.5" /> : <Share2 className="h-3.5 w-3.5" />}
          <span className="hidden xl:inline">{copiedLink ? 'Link gekopieerd' : 'Deel link'}</span>
        </button>

        {/* Light / Dark Mode toggle */}
        <button
          type="button"
          onClick={onToggleDarkMode}
          title={darkMode ? 'Schakel naar lichte modus' : 'Schakel naar donkere modus'}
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
