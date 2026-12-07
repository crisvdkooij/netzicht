import { useEffect, useMemo, useState } from 'react';
import { BookOpen, HelpCircle, Layers, Search, Sparkles, X } from 'lucide-react';
import { GLOSSARY_ENTRIES } from '../data/glossary';

interface HelpModalProps {
  open: boolean;
  initialSearch?: string;
  onClose: () => void;
  plainLanguage: boolean;
  onTogglePlainLanguage: (plain: boolean) => void;
  darkMode: boolean;
}

type HelpTab = 'glossary' | 'chain' | 'contracts';

export function HelpModal({
  open,
  initialSearch = '',
  onClose,
  plainLanguage,
  onTogglePlainLanguage,
  darkMode,
}: HelpModalProps) {
  const [tab, setTab] = useState<HelpTab>('glossary');
  const [search, setSearch] = useState(initialSearch);

  useEffect(() => {
    if (open) {
      setSearch(initialSearch);
      if (initialSearch) setTab('glossary');
    }
  }, [open, initialSearch]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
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

  return (
    <div
      className="fixed inset-0 z-[1000] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Uitleg en begrippenlijst"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`flex max-h-[86vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border shadow-2xl ${
          darkMode
            ? 'border-slate-700 bg-slate-950 text-slate-100'
            : 'border-slate-200 bg-white text-slate-900'
        }`}
      >
        {/* Header */}
        <div
          className={`flex flex-wrap items-center justify-between gap-3 border-b px-5 py-3.5 ${
            darkMode ? 'border-slate-800 bg-slate-900/70' : 'border-slate-200 bg-slate-50'
          }`}
        >
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-sky-600 text-white">
              <HelpCircle className="h-4.5 w-4.5" />
            </span>
            <div>
              <h2 className="text-base font-bold leading-tight">Uitleg &amp; Begrippen in gewone taal</h2>
              <p className={`text-xs ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                Korte uitleg van vaktermen, de 7 schakels en slimme contracten
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Taalstand-schakelaar */}
            <div
              className={`flex items-center rounded-lg border p-0.5 text-xs ${
                darkMode ? 'border-slate-700 bg-slate-950' : 'border-slate-200 bg-white'
              }`}
            >
              <button
                type="button"
                onClick={() => onTogglePlainLanguage(true)}
                className={`rounded-md px-2 py-1 font-semibold cursor-pointer ${
                  plainLanguage
                    ? 'bg-sky-600 text-white'
                    : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                Klare taal
              </button>
              <button
                type="button"
                onClick={() => onTogglePlainLanguage(false)}
                className={`rounded-md px-2 py-1 font-semibold cursor-pointer ${
                  !plainLanguage
                    ? 'bg-sky-600 text-white'
                    : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                Vaktermen
              </button>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Sluit uitleg"
              className={`flex h-8 w-8 items-center justify-center rounded-lg border cursor-pointer ${
                darkMode
                  ? 'border-slate-700 bg-slate-800 text-slate-300 hover:text-white'
                  : 'border-slate-200 bg-white text-slate-600 hover:text-slate-900'
              }`}
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Tabs */}
        <div
          className={`flex shrink-0 items-center gap-1 border-b px-5 pt-2 text-xs overflow-x-auto whitespace-nowrap ${
            darkMode ? 'border-slate-800' : 'border-slate-200'
          }`}
        >
          <button
            type="button"
            onClick={() => setTab('glossary')}
            className={`flex items-center gap-1.5 border-b-2 px-3 pb-2.5 font-semibold cursor-pointer ${
              tab === 'glossary'
                ? 'border-sky-500 text-sky-600 dark:text-sky-400'
                : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <BookOpen className="h-3.5 w-3.5" />
            1. Begrippen in 1 zin
          </button>
          <button
            type="button"
            onClick={() => setTab('chain')}
            className={`flex items-center gap-1.5 border-b-2 px-3 pb-2.5 font-semibold cursor-pointer ${
              tab === 'chain'
                ? 'border-sky-500 text-sky-600 dark:text-sky-400'
                : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <Layers className="h-3.5 w-3.5" />
            2. Van mast tot stopcontact (7 schakels)
          </button>
          <button
            type="button"
            onClick={() => setTab('contracts')}
            className={`flex items-center gap-1.5 border-b-2 px-3 pb-2.5 font-semibold cursor-pointer ${
              tab === 'contracts'
                ? 'border-sky-500 text-sky-600 dark:text-sky-400'
                : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" />
            3. Welke slimme contracten zijn er?
          </button>
        </div>

        {/* Body */}
        <div className="custom-scrollbar flex-1 overflow-y-auto p-5">
          {tab === 'glossary' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="relative w-full sm:w-80">
                  <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Zoek bijv. ATO, TDTR, MVA, HEMS, GOPACS..."
                    className={`w-full rounded-lg border py-1.5 pr-3 pl-8 text-xs outline-none focus:border-sky-500 ${
                      darkMode
                        ? 'border-slate-700 bg-slate-900 text-slate-100'
                        : 'border-slate-300 bg-slate-50 text-slate-900 focus:bg-white'
                    }`}
                  />
                </div>
                <span className="text-xs text-slate-500">{filtered.length} begrippen</span>
              </div>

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
                        <span className="text-sm font-bold text-sky-600 dark:text-sky-400">
                          {g.term}
                        </span>
                        <span
                          className={`rounded border px-1.5 py-0.5 text-[10px] font-medium ${
                            darkMode
                              ? 'border-slate-700 bg-slate-950 text-slate-400'
                              : 'border-slate-200 bg-white text-slate-500'
                          }`}
                        >
                          {g.category}
                        </span>
                      </div>
                      <div className="mt-0.5 text-xs font-semibold">{g.plain}</div>
                      <p
                        className={`mt-1 text-xs leading-relaxed ${
                          darkMode ? 'text-slate-300' : 'text-slate-600'
                        }`}
                      >
                        {g.desc}
                      </p>
                    </div>
                    <div
                      className={`border-t pt-2 text-[11px] leading-snug ${
                        darkMode
                          ? 'border-slate-800 text-slate-400'
                          : 'border-slate-200 text-slate-500'
                      }`}
                    >
                      💡 {g.example}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'chain' && (
            <div className="space-y-3 text-xs">
              <p className={darkMode ? 'text-slate-300' : 'text-slate-600'}>
                Elektriciteit reist als water door steeds kleinere leidingen. Zit er ergens op de route een vernauwing? Dan bepaalt die <strong>zwakste schakel</strong> of een nieuwe aansluiting past.
              </p>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {[
                  {
                    step: '1–2',
                    color: '#0284c7',
                    title: 'Landelijk net & Koppelstation (380/220 kV)',
                    body: 'De snelwegen van stroom (TenneT). Alleen enorme fabrieken, elektrolysers (>100 MW) en wind op zee sluiten hier direct op aan.',
                  },
                  {
                    step: '3–4',
                    color: '#f59e0b',
                    title: 'Regionaal net & Onderstation (150/50 kV)',
                    body: 'De provinciale wegen naar steden en grote bedrijventerreinen. Hier sluiten datacenters, grote zonneparken en snellaadpleinen op aan.',
                  },
                  {
                    step: '5',
                    color: '#6366f1',
                    title: 'Middenspanning / Wijknet (10–20 kV)',
                    body: 'De hoofdkabels door een stad of bedrijventerrein (bijv. een distributiecentrum van 2 MW of groot bedrijfspand).',
                  },
                  {
                    step: '6–7',
                    color: '#ec4899',
                    title: 'Transformatorhuisje & Straat (0,4 kV)',
                    body: 'Het huisje op de hoek van je straat. Voor woningen en kleine bedrijven (t/m 3×80A) tellen alleen deze twee schakels mee!',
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
                      <p className={`mt-1 leading-relaxed ${darkMode ? 'text-slate-300' : 'text-slate-600'}`}>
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
              <p className={darkMode ? 'text-slate-300' : 'text-slate-600'}>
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
                    title: 'Soms even dimmen',
                    sub: 'Non-firm ATO',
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
                      <span className={`text-xs font-normal ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                        ({c.sub})
                      </span>
                    </div>
                    <p className={`mt-1 leading-relaxed ${darkMode ? 'text-slate-300' : 'text-slate-600'}`}>
                      {c.body}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
