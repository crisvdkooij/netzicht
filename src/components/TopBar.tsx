import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertCircle,
  Building2,
  Check,
  Factory,
  HelpCircle,
  Home,
  Info,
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
  selectedAreaId: string | null;
  onSelectPersona: (p: PersonaId) => void;
  onSelectArea: (areaId: string, flyTo?: boolean) => void;
  onOpenHelp: () => void;
  onOpenDataInfo: () => void;
  onCopyShareLink: () => void;
  shareStatus: 'idle' | 'copied' | 'error';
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
  selectedAreaId,
  onSelectPersona,
  onSelectArea,
  onOpenHelp,
  onOpenDataInfo,
  onCopyShareLink,
  shareStatus,
  darkMode,
  onToggleDarkMode,
}: TopBarProps) {
  const [searchText, setSearchText] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const searchBoxRef = useRef<HTMLDivElement | null>(null);

  // Wis verouderde zoektekst zodra selectie extern wijzigt (bv. kaartklik of persona-wissel)
  useEffect(() => {
    setSearchText('');
    setSearchOpen(false);
    setActiveIndex(-1);
  }, [selectedAreaId]);

  // Sluit zoekdropdown bij klik buiten het zoekveld of op Escape
  useEffect(() => {
    const onPointerDown = (e: MouseEvent) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target as Node)) {
        setSearchOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.key === 'Escape' || e.code === 'Escape') && (searchOpen || mobileSearchOpen)) {
        setSearchOpen(false);
        setMobileSearchOpen(false);
        inputRef.current?.blur();
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown, true);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown, true);
    };
  }, [searchOpen, mobileSearchOpen]);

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

  const trimmedQuery = searchText.trim();
  const looksLikePostcode = /^\d{4}\s?[a-zA-Z]{0,2}$/.test(trimmedQuery);

  const matches = useMemo(() => {
    const q = trimmedQuery.toLowerCase();
    if (!q) return allSearchItems.slice(0, 7);
    return allSearchItems
      .filter(
        (item) =>
          item.label.toLowerCase().includes(q) || item.sub.toLowerCase().includes(q),
      )
      .slice(0, 8);
  }, [trimmedQuery, allSearchItems]);

  useEffect(() => {
    setActiveIndex(matches.length > 0 ? 0 : -1);
  }, [trimmedQuery, matches.length]);

  const pickItem = (item: SearchItem) => {
    onSelectArea(item.targetAreaId, true);
    setSearchText('');
    setSearchOpen(false);
    setMobileSearchOpen(false);
    setActiveIndex(-1);
  };

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSearchOpen(true);
      if (matches.length > 0) {
        setActiveIndex((prev) => (prev + 1) % matches.length);
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSearchOpen(true);
      if (matches.length > 0) {
        setActiveIndex((prev) => (prev <= 0 ? matches.length - 1 : prev - 1));
      }
    } else if (e.key === 'Enter') {
      if (searchOpen && activeIndex >= 0 && matches[activeIndex]) {
        e.preventDefault();
        pickItem(matches[activeIndex]);
      }
    } else if (e.key === 'Escape' || e.code === 'Escape') {
      e.preventDefault();
      setSearchOpen(false);
      setMobileSearchOpen(false);
      inputRef.current?.blur();
    }
  };

  const renderSearchControl = (fullWidth: boolean) => (
    <div
      ref={searchBoxRef}
      className={`relative ${fullWidth ? 'w-full' : 'w-[180px] xl:w-[235px]'}`}
    >
      <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-500 dark:text-slate-400" />
      <input
        ref={inputRef}
        type="text"
        role="combobox"
        aria-expanded={searchOpen}
        aria-controls="netzicht-search-listbox"
        aria-autocomplete="list"
        aria-activedescendant={
          searchOpen && activeIndex >= 0 && matches[activeIndex]
            ? `search-opt-${matches[activeIndex].id}`
            : undefined
        }
        value={searchText}
        onFocus={() => setSearchOpen(true)}
        onChange={(e) => {
          setSearchText(e.target.value);
          setSearchOpen(true);
        }}
        onKeyDown={handleSearchKeyDown}
        onKeyUp={(e) => {
          if (e.key === 'Escape' || e.code === 'Escape') {
            setSearchOpen(false);
            setMobileSearchOpen(false);
          }
        }}
        placeholder="Zoek plaats, wijk of station..."
        aria-label="Zoek plaats, wijk of station"
        className={`w-full rounded-lg border py-1.5 pr-8 pl-8 text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
          darkMode
            ? 'border-slate-700 bg-slate-900 text-slate-100 placeholder:text-slate-400 focus:border-sky-400'
            : 'border-slate-300 bg-slate-50 text-slate-900 placeholder:text-slate-500 focus:border-sky-600 focus:bg-white'
        }`}
      />
      {searchText && (
        <button
          type="button"
          onClick={() => {
            setSearchText('');
            setSearchOpen(true);
            inputRef.current?.focus();
          }}
          aria-label="Wis zoekveld"
          title="Wis zoekveld"
          className="absolute top-1/2 right-1.5 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      )}

      {searchOpen && (
        <div
          id="netzicht-search-listbox"
          role="listbox"
          aria-label="Zoekresultaten"
          className={`absolute right-0 left-0 top-full z-50 mt-1 max-h-72 overflow-y-auto rounded-xl border p-1 shadow-xl ${
            darkMode
              ? 'border-slate-700 bg-slate-900 text-slate-100'
              : 'border-slate-200 bg-white text-slate-900'
          }`}
        >
          {matches.length > 0 ? (
            matches.map((item, idx) => {
              const isHighlighted = idx === activeIndex;
              return (
                <button
                  key={item.id}
                  id={`search-opt-${item.id}`}
                  role="option"
                  aria-selected={isHighlighted}
                  type="button"
                  onMouseEnter={() => setActiveIndex(idx)}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    pickItem(item);
                  }}
                  className={`flex w-full flex-col rounded-lg px-2.5 py-2 text-left transition-colors cursor-pointer ${
                    isHighlighted
                      ? darkMode
                        ? 'bg-sky-900/60 text-white'
                        : 'bg-sky-100 text-slate-950'
                      : darkMode
                        ? 'hover:bg-slate-800'
                        : 'hover:bg-sky-50'
                  }`}
                >
                  <span className="text-xs font-semibold truncate">{item.label}</span>
                  <span className={`text-[11px] truncate ${darkMode ? 'text-slate-300' : 'text-slate-600'}`}>
                    {item.sub}
                  </span>
                </button>
              );
            })
          ) : (
            <div className={`px-3 py-3 text-xs leading-relaxed ${darkMode ? 'text-slate-300' : 'text-slate-700'}`}>
              <div className="font-semibold">
                Geen gebied gevonden voor “{trimmedQuery}”.
              </div>
              <p className={`mt-1 text-[11px] ${darkMode ? 'text-slate-400' : 'text-slate-600'}`}>
                {looksLikePostcode
                  ? 'Postcodes worden in dit prototype nog niet ondersteund. Zoek op plaatsnaam, gemeente, wijk of netbeheerder (bijv. Utrecht, Eindhoven of Liander).'
                  : 'Zoek op plaatsnaam, gemeente, wijk, station of netbeheerder (bijv. Amsterdam, Zeewolde of Stedin).'}
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );

  return (
    <header
      className={`relative z-[700] flex shrink-0 flex-col border-b ${
        darkMode
          ? 'border-slate-800 bg-slate-950 text-slate-100'
          : 'border-slate-200/90 bg-white text-slate-900'
      }`}
    >
      {/* Bovenste rij: Merk + (Desktop Persona Tabs) + Acties */}
      <div className="flex h-13 w-full items-center justify-between gap-1.5 sm:gap-2 px-2 sm:px-3">
        {/* Brand + Duidelijke Voorbeelddata-badge */}
        <div className="flex items-center gap-1.5 sm:gap-2 min-w-0 shrink-0">
          <div className="flex h-7 w-7 sm:h-8 sm:w-8 shrink-0 items-center justify-center rounded-lg bg-sky-700 text-white shadow-sm">
            <Zap className="h-3.5 w-3.5 sm:h-4 sm:w-4" strokeWidth={2.4} aria-hidden="true" />
          </div>
          <div className="leading-tight min-w-0">
            <div className="flex items-center gap-1 sm:gap-1.5">
              <h1 className="text-sm font-extrabold tracking-tight whitespace-nowrap">
                Netzicht
              </h1>
              <button
                type="button"
                onClick={onOpenDataInfo}
                title="Alle cijfers in dit prototype zijn synthetische voorbeelddata — klik voor uitleg"
                className={`inline-flex items-center gap-1 rounded-full border px-1.5 sm:px-2 py-0.5 text-[10px] sm:text-[11px] font-bold cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 ${
                  darkMode
                    ? 'border-amber-500/40 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25'
                    : 'border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100'
                }`}
              >
                <Info className="hidden sm:block h-3 w-3 shrink-0" aria-hidden="true" />
                <span>Voorbeelddata</span>
              </button>
            </div>
            <p className={`hidden 2xl:block text-[11px] ${darkMode ? 'text-slate-300' : 'text-slate-600'}`}>
              7 schakels · Slimme oplossingen · Prognose 2026–2035
            </p>
          </div>
        </div>

        {/* Desktop 5 Persona Tabs */}
        <nav
          aria-label="Weergave per doelgroep"
          className={`hidden lg:flex items-center gap-1 rounded-xl p-1 ${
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
                aria-current={active ? 'page' : undefined}
                onClick={() => onSelectPersona(id)}
                title={meta.questionSub}
                className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
                  active
                    ? darkMode
                      ? 'bg-sky-700 text-white shadow-sm'
                      : 'bg-white text-slate-950 shadow-sm ring-1 ring-slate-300'
                    : darkMode
                      ? 'text-slate-300 hover:bg-slate-800 hover:text-white'
                      : 'text-slate-700 hover:bg-white/80 hover:text-slate-950'
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{meta.shortLabel}</span>
              </button>
            );
          })}
        </nav>

        {/* Right: Search + Uitleg + Deel link + Dark Mode */}
        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
          {/* Desktop / Tablet Search inline */}
          <div className="hidden md:block">{renderSearchControl(false)}</div>

          {/* Mobile Search toggle button */}
          <button
            type="button"
            onClick={() => {
              setMobileSearchOpen((v) => !v);
              setTimeout(() => inputRef.current?.focus(), 40);
            }}
            aria-label={mobileSearchOpen ? 'Sluit zoekbalk' : 'Zoek plaats of station'}
            aria-expanded={mobileSearchOpen}
            className={`flex md:hidden h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-lg border cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
              mobileSearchOpen
                ? 'border-sky-600 bg-sky-700 text-white'
                : darkMode
                  ? 'border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            <Search className="h-4 w-4" aria-hidden="true" />
          </button>

          {/* ? Uitleg knop */}
          <button
            type="button"
            onClick={onOpenHelp}
            title="Begrippenlijst & uitleg in gewone taal"
            aria-label="Open uitleg en begrippenlijst"
            className={`flex h-8 w-8 sm:h-9 sm:w-auto items-center justify-center gap-1.5 rounded-lg border sm:px-2.5 text-xs font-semibold cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
              darkMode
                ? 'border-sky-500/50 bg-sky-500/15 text-sky-200 hover:bg-sky-500/25'
                : 'border-sky-300 bg-sky-50 text-sky-900 hover:bg-sky-100'
            }`}
          >
            <HelpCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline">Uitleg</span>
          </button>

          {/* Shareable URL button met eerlijke statusfeedback */}
          <button
            type="button"
            onClick={onCopyShareLink}
            title="Kopieer deelbare link van dit volledige scenario"
            aria-label={
              shareStatus === 'copied'
                ? 'Deelbare link gekopieerd'
                : shareStatus === 'error'
                  ? 'Kopiëren mislukt, kopieer de URL uit de adresbalk'
                  : 'Kopieer deelbare link'
            }
            className={`flex h-8 w-8 sm:h-9 sm:w-auto items-center justify-center gap-1.5 rounded-lg border sm:px-2.5 text-xs font-semibold cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
              shareStatus === 'copied'
                ? 'border-emerald-600 bg-emerald-700 text-white'
                : shareStatus === 'error'
                  ? 'border-red-600 bg-red-700 text-white'
                  : darkMode
                    ? 'border-slate-700 bg-slate-900 text-slate-100 hover:bg-slate-800'
                    : 'border-slate-200 bg-white text-slate-800 hover:bg-slate-50'
            }`}
          >
            {shareStatus === 'copied' ? (
              <Check className="h-4 w-4" aria-hidden="true" />
            ) : shareStatus === 'error' ? (
              <AlertCircle className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Share2 className="h-4 w-4" aria-hidden="true" />
            )}
            <span className="hidden xl:inline">
              {shareStatus === 'copied'
                ? 'Link gekopieerd'
                : shareStatus === 'error'
                  ? 'Kopieer uit adresbalk'
                  : 'Deel link'}
            </span>
          </button>

          {/* Light / Dark Mode toggle */}
          <button
            type="button"
            onClick={onToggleDarkMode}
            aria-pressed={darkMode}
            aria-label={darkMode ? 'Schakel naar lichte modus' : 'Schakel naar donkere modus'}
            title={darkMode ? 'Schakel naar lichte modus' : 'Schakel naar donkere modus'}
            className={`flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-lg border cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
              darkMode
                ? 'border-slate-700 bg-slate-900 text-amber-300 hover:bg-slate-800'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 hover:text-slate-950'
            }`}
          >
            {darkMode ? <Sun className="h-4 w-4" aria-hidden="true" /> : <Moon className="h-4 w-4" aria-hidden="true" />}
          </button>
        </div>
      </div>

      {/* Uitklapbare mobiele zoekbalk (< md) */}
      {mobileSearchOpen && (
        <div
          className={`md:hidden border-t px-3 py-2 ${
            darkMode ? 'border-slate-800 bg-slate-950' : 'border-slate-200 bg-slate-50'
          }`}
        >
          {renderSearchControl(true)}
        </div>
      )}

      {/* Mobiele & tablet persona-strip (< lg) — horizontaal scrollbaar zonder pagina-overflow */}
      <nav
        aria-label="Weergave per doelgroep"
        className={`flex lg:hidden items-center gap-1.5 overflow-x-auto border-t px-3 py-1.5 ${
          darkMode ? 'border-slate-800 bg-slate-900/70' : 'border-slate-200 bg-slate-50'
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
              aria-current={active ? 'page' : undefined}
              onClick={() => onSelectPersona(id)}
              className={`flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-all cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
                active
                  ? 'bg-sky-700 text-white shadow-xs'
                  : darkMode
                    ? 'bg-slate-900 text-slate-200 border border-slate-800'
                    : 'bg-white text-slate-800 border border-slate-200'
              }`}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{meta.shortLabel}</span>
            </button>
          );
        })}
      </nav>
    </header>
  );
}
