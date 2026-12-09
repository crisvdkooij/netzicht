import { useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, Database, HelpCircle, Layers, Search, Sparkles, X } from 'lucide-react';
import { GLOSSARY_ENTRIES } from '../data/glossary';
import { TIER_GROUP_COLORS } from '../data/meta';

export type HelpTab = 'glossary' | 'chain' | 'contracts' | 'data';

interface HelpModalProps {
  open: boolean;
  initialSearch?: string;
  initialTab?: HelpTab;
  onClose: () => void;
  plainLanguage: boolean;
  onTogglePlainLanguage: (plain: boolean) => void;
  darkMode: boolean;
}

const FOCUSABLE_SELECTOR =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function HelpModal({
  open,
  initialSearch = '',
  initialTab = 'glossary',
  onClose,
  plainLanguage,
  onTogglePlainLanguage,
  darkMode,
}: HelpModalProps) {
  const [tab, setTab] = useState<HelpTab>(initialTab);
  const [search, setSearch] = useState(initialSearch);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (open) {
      setSearch(initialSearch);
      setTab(initialSearch ? 'glossary' : initialTab);
    }
  }, [open, initialSearch, initialTab]);

  // Focus-trap & focus-herstel bij openen/sluiten (F17 / F7)
  useEffect(() => {
    if (!open) return;

    previousFocusRef.current = document.activeElement as HTMLElement | null;
    const raf = window.requestAnimationFrame(() => {
      closeBtnRef.current?.focus();
    });

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        return;
      }
      if (e.key === 'Tab' && dialogRef.current) {
        const focusables = Array.from(
          dialogRef.current.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR),
        ).filter((el) => el.offsetParent !== null);
        if (focusables.length === 0) return;

        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        const active = document.activeElement as HTMLElement | null;

        if (!active || !dialogRef.current.contains(active)) {
          e.preventDefault();
          first.focus();
          return;
        }
        if (e.shiftKey && active === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && active === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    document.addEventListener('keydown', onKeyDown);
    return () => {
      window.cancelAnimationFrame(raf);
      document.removeEventListener('keydown', onKeyDown);
      previousFocusRef.current?.focus?.();
    };
  }, [open, onClose]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return GLOSSARY_ENTRIES;
    return GLOSSARY_ENTRIES.filter(
      (g) =>
        g.term.toLowerCase().includes(q) ||
        g.plain.toLowerCase().includes(q) ||
        g.desc.toLowerCase().includes(q) ||
        g.category.toLowerCase().includes(q),
    );
  }, [search]);

  if (!open) return null;

  const tabs: Array<{ id: HelpTab; label: string; shortLabel: string; icon: typeof BookOpen }> = [
    { id: 'glossary', label: '1. Begrippen in 1 zin', shortLabel: 'Begrippen', icon: BookOpen },
    { id: 'chain', label: '2. Van mast tot stopcontact', shortLabel: '7 schakels', icon: Layers },
    { id: 'contracts', label: '3. Slimme contracten', shortLabel: 'Contracten', icon: Sparkles },
    { id: 'data', label: '4. Over voorbeelddata', shortLabel: 'Over data', icon: Database },
  ];

  return (
    <div
      className="fixed inset-0 z-[1000] flex items-center justify-center bg-slate-950/65 p-3 sm:p-4 backdrop-blur-xs"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="help-modal-title"
    >
      <div
        ref={dialogRef}
        onClick={(e) => e.stopPropagation()}
        className={`flex max-h-[88vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border shadow-2xl ${
          darkMode
            ? 'border-slate-700 bg-slate-950 text-slate-100'
            : 'border-slate-200 bg-white text-slate-900'
        }`}
      >
        {/* Header — × altijd vast rechtsboven op mobiel & desktop */}
        <div
          className={`flex flex-col gap-2.5 border-b px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-5 ${
            darkMode ? 'border-slate-800 bg-slate-900/70' : 'border-slate-200 bg-slate-50'
          }`}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-sky-700 text-white">
                <HelpCircle className="h-4 w-4" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <h2 id="help-modal-title" className="text-sm sm:text-base font-bold leading-tight">
                  Uitleg &amp; Begrippen in gewone taal
                </h2>
                <p className={`text-xs ${darkMode ? 'text-slate-300' : 'text-slate-600'}`}>
                  Vaktermen, de 7 schakels, slimme contracten en voorbeelddata
                </p>
              </div>
            </div>

            {/* Mobiele × direct rechtsboven in titelbalk */}
            <button
              ref={closeBtnRef}
              type="button"
              onClick={onClose}
              aria-label="Sluit uitleg"
              className={`flex sm:hidden h-9 w-9 shrink-0 items-center justify-center rounded-lg border cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
                darkMode
                  ? 'border-slate-700 bg-slate-800 text-slate-200 hover:text-white'
                  : 'border-slate-200 bg-white text-slate-700 hover:text-slate-950'
              }`}
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="flex items-center justify-between sm:justify-end gap-2">
            {/* Taalstand-schakelaar */}
            <div
              role="group"
              aria-label="Taalstand"
              className={`flex items-center rounded-lg border p-0.5 text-xs ${
                darkMode ? 'border-slate-700 bg-slate-950' : 'border-slate-200 bg-white'
              }`}
            >
              <button
                type="button"
                aria-pressed={plainLanguage}
                onClick={() => onTogglePlainLanguage(true)}
                className={`rounded-md px-2.5 py-1 font-semibold cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
                  plainLanguage
                    ? 'bg-sky-700 text-white'
                    : darkMode
                      ? 'text-slate-300 hover:text-white'
                      : 'text-slate-700 hover:text-slate-950'
                }`}
              >
                Klare taal
              </button>
              <button
                type="button"
                aria-pressed={!plainLanguage}
                onClick={() => onTogglePlainLanguage(false)}
                className={`rounded-md px-2.5 py-1 font-semibold cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
                  !plainLanguage
                    ? 'bg-sky-700 text-white'
                    : darkMode
                      ? 'text-slate-300 hover:text-white'
                      : 'text-slate-700 hover:text-slate-950'
                }`}
              >
                Vaktermen
              </button>
            </div>

            {/* Desktop × */}
            <button
              type="button"
              onClick={onClose}
              aria-label="Sluit uitleg"
              className={`hidden sm:flex h-9 w-9 items-center justify-center rounded-lg border cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
                darkMode
                  ? 'border-slate-700 bg-slate-800 text-slate-200 hover:text-white'
                  : 'border-slate-200 bg-white text-slate-700 hover:text-slate-950'
              }`}
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Tabs — passen alle 4 zichtbaar op 390px zonder afknippen */}
        <div
          role="tablist"
          aria-label="Uitleg-onderdelen"
          className={`grid grid-cols-4 sm:flex shrink-0 items-center gap-1 border-b px-2 sm:px-5 pt-2 text-xs ${
            darkMode ? 'border-slate-800' : 'border-slate-200'
          }`}
        >
          {tabs.map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                role="tab"
                type="button"
                aria-selected={active}
                onClick={() => setTab(t.id)}
                className={`flex items-center justify-center sm:justify-start gap-1.5 border-b-2 px-1.5 sm:px-3 pb-2.5 pt-1 font-semibold cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 rounded-t-md ${
                  active
                    ? 'border-sky-600 text-sky-700 dark:border-sky-400 dark:text-sky-300'
                    : darkMode
                      ? 'border-transparent text-slate-300 hover:text-white'
                      : 'border-transparent text-slate-600 hover:text-slate-950'
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0 hidden sm:block" aria-hidden="true" />
                <span className="sm:hidden text-[11px] truncate">{t.shortLabel}</span>
                <span className="hidden sm:inline whitespace-nowrap">{t.label}</span>
              </button>
            );
          })}
        </div>

        {/* Body */}
        <div role="tabpanel" className="custom-scrollbar flex-1 overflow-y-auto p-4 sm:p-5">
          {tab === 'glossary' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="relative w-full sm:w-80">
                  <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-500 dark:text-slate-400" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    aria-label="Zoek in begrippenlijst"
                    placeholder="Zoek bijv. ATO, TDTR, MVA, HEMS, GOPACS..."
                    className={`w-full rounded-lg border py-2 pr-3 pl-8 text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
                      darkMode
                        ? 'border-slate-700 bg-slate-900 text-slate-100 placeholder:text-slate-400'
                        : 'border-slate-300 bg-slate-50 text-slate-900 placeholder:text-slate-500 focus:bg-white'
                    }`}
                  />
                </div>
                <span className={`text-xs font-medium ${darkMode ? 'text-slate-300' : 'text-slate-600'}`}>
                  {filtered.length} {filtered.length === 1 ? 'begrip' : 'begrippen'}
                </span>
              </div>

              {filtered.length === 0 ? (
                <div
                  className={`rounded-xl border p-6 text-center ${
                    darkMode
                      ? 'border-slate-800 bg-slate-900/60 text-slate-300'
                      : 'border-slate-200 bg-slate-50 text-slate-700'
                  }`}
                >
                  <p className="text-sm font-semibold">
                    Geen begrip gevonden voor “{search.trim()}”.
                  </p>
                  <p className={`mt-1 text-xs ${darkMode ? 'text-slate-400' : 'text-slate-600'}`}>
                    Probeer een term zoals ATO, TDTR, MVA, HEMS, GOPACS of Netcongestie.
                  </p>
                  <button
                    type="button"
                    onClick={() => setSearch('')}
                    className="mt-3 rounded-lg bg-sky-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-sky-600 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
                  >
                    Wis zoekterm
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {filtered.map((g) => (
                    <div
                      key={g.key}
                      className={`flex flex-col justify-between gap-2 rounded-xl border p-3.5 ${
                        darkMode
                          ? 'border-slate-800 bg-slate-900/70'
                          : 'border-slate-200 bg-slate-50/80'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-bold text-sky-700 dark:text-sky-300">
                            {g.term}
                          </span>
                          <span
                            className={`rounded border px-1.5 py-0.5 text-[11px] font-medium ${
                              darkMode
                                ? 'border-slate-700 bg-slate-950 text-slate-300'
                                : 'border-slate-200 bg-white text-slate-600'
                            }`}
                          >
                            {g.category}
                          </span>
                        </div>
                        <div className="mt-0.5 text-xs font-semibold">{g.plain}</div>
                        <p
                          className={`mt-1 text-xs leading-relaxed ${
                            darkMode ? 'text-slate-300' : 'text-slate-700'
                          }`}
                        >
                          {g.desc}
                        </p>
                      </div>
                      <div
                        className={`border-t pt-2 text-[11px] leading-snug ${
                          darkMode
                            ? 'border-slate-800 text-slate-300'
                            : 'border-slate-200 text-slate-600'
                        }`}
                      >
                        Voorbeeld: {g.example}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === 'chain' && (
            <div className="space-y-3 text-xs">
              <p className={darkMode ? 'text-slate-300' : 'text-slate-700'}>
                Elektriciteit reist als water door steeds kleinere leidingen. Zit er ergens op de route een vernauwing? Dan bepaalt die <strong>zwakste schakel</strong> of een nieuwe aansluiting past.
              </p>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {[
                  {
                    step: '1–2',
                    color: TIER_GROUP_COLORS.ehs,
                    title: 'Landelijk net & Koppelstation (380/220 kV)',
                    body: 'De snelwegen van stroom (TenneT). Alleen enorme fabrieken, elektrolysers (>100 MW) en wind op zee sluiten hier direct op aan.',
                  },
                  {
                    step: '3–4',
                    color: TIER_GROUP_COLORS.hs,
                    title: 'Regionaal net & Onderstation (150/50 kV)',
                    body: 'De provinciale wegen naar steden en grote bedrijventerreinen. Hier sluiten datacenters, grote zonneparken en snellaadpleinen op aan.',
                  },
                  {
                    step: '5',
                    color: TIER_GROUP_COLORS.ms,
                    title: 'Wijk- & bedrijvennet (10–20 kV)',
                    body: 'De hoofdkabels door een stad of bedrijventerrein (bijv. een distributiecentrum van 2 MW of groot bedrijfspand).',
                  },
                  {
                    step: '6–7',
                    color: TIER_GROUP_COLORS.ls,
                    title: 'Transformatorhuisje & Straat (0,4 kV)',
                    body: 'Het huisje op de hoek van je straat. Voor woningen en kleine bedrijven (t/m 3×80A) tellen alleen deze twee schakels mee.',
                  },
                ].map((c) => (
                  <div
                    key={c.step}
                    className={`flex items-start gap-3 rounded-xl border p-3.5 ${
                      darkMode
                        ? 'border-slate-800 bg-slate-900/70'
                        : 'border-slate-200 bg-slate-50/80'
                    }`}
                  >
                    <span
                      className="rounded-md px-2 py-1 font-bold text-white shrink-0"
                      style={{ backgroundColor: c.color }}
                    >
                      {c.step}
                    </span>
                    <div>
                      <div className="font-bold">{c.title}</div>
                      <p className={`mt-1 leading-relaxed ${darkMode ? 'text-slate-300' : 'text-slate-700'}`}>
                        {c.body}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'contracts' && (
            <div className="space-y-3 text-xs">
              <p className={darkMode ? 'text-slate-300' : 'text-slate-700'}>
                Een gebied is vaak maar een paar uur per dag echt vol (de spits). Met een flexibel contract hoef je vaak niet jaren te wachten op nieuwe kabels:
              </p>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {[
                  {
                    title: 'Altijd stroom',
                    sub: 'Vast contract / ATO',
                    body: '24/7 gegarandeerd vol vermogen. Beste keuze als er ruimte is, maar op volle stations kom je op de wachtrij.',
                  },
                  {
                    title: 'Stroom buiten piekuren',
                    sub: 'TDTR · Daluren',
                    body: 'Je gebruikt stroom vooral ’s nachts, in het weekend of midden op de dag. Ideaal voor e-trucks, laadpleinen en batterijen.',
                  },
                  {
                    title: 'Soms tijdelijk dimmen',
                    sub: 'Afregelbaar contract / Non-firm ATO',
                    body: 'Je hebt ca. 85–95% van het jaar vol vermogen, maar de netbeheerder mag op extreme piekuren tijdelijk terugschakelen.',
                  },
                  {
                    title: 'Aansluiting delen',
                    sub: 'Cable pooling / Energiehub',
                    body: 'Zon (overdag) en wind (vaak ’s nachts/winter) of buren op een bedrijventerrein delen samen één aansluiting.',
                  },
                ].map((c) => (
                  <div
                    key={c.title}
                    className={`rounded-xl border p-3.5 ${
                      darkMode
                        ? 'border-slate-800 bg-slate-900/70'
                        : 'border-slate-200 bg-slate-50/80'
                    }`}
                  >
                    <div className="text-sm font-bold">
                      {c.title}{' '}
                      <span className={`text-xs font-normal ${darkMode ? 'text-slate-300' : 'text-slate-600'}`}>
                        ({c.sub})
                      </span>
                    </div>
                    <p className={`mt-1 leading-relaxed ${darkMode ? 'text-slate-300' : 'text-slate-700'}`}>
                      {c.body}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'data' && (
            <div className="space-y-3 text-xs leading-relaxed">
              <div
                className={`rounded-xl border p-4 ${
                  darkMode
                    ? 'border-amber-500/40 bg-amber-500/10 text-amber-100'
                    : 'border-amber-300 bg-amber-50 text-amber-950'
                }`}
              >
                <div className="text-sm font-bold">
                  Onafhankelijk visie-prototype met synthetische voorbeelddata
                </div>
                <p className="mt-1.5">
                  Alle getoonde capaciteiten, belastingspercentages, wachtrijen en geplande uitbreidingsjaren in <strong>Netzicht</strong> zijn realistisch opgezette <strong>voorbeelddata</strong> om de mogelijkheden van een transparantere capaciteitskaart te illustreren.
                </p>
              </div>
              <div
                className={`rounded-xl border p-4 space-y-2 ${
                  darkMode
                    ? 'border-slate-800 bg-slate-900/70 text-slate-200'
                    : 'border-slate-200 bg-slate-50 text-slate-800'
                }`}
              >
                <div className="font-bold">Waarvoor is Netzicht bedoeld?</div>
                <ul className="list-disc pl-5 space-y-1">
                  <li>
                    Laten zien hoe knelpunten per spanningsniveau (7 schakels) én flexibele oplossingen begrijpelijk kunnen worden gepresenteerd.
                  </li>
                  <li>
                    Onafhankelijk en neutraal: Netzicht is niet verbonden aan één specifieke netbeheerder.
                  </li>
                  <li>
                    <strong>Geen officiële aansluittoets</strong>: raadpleeg voor een echte aansluitaanvraag altijd de officiële Capaciteitskaart van Netbeheer Nederland en uw regionale netbeheerder (Liander, Enexis, Stedin, Westland Infra, Coteq, Rendo) of TenneT.
                  </li>
                </ul>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
