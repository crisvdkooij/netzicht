import {
  ArrowDownToLine,
  ArrowUpFromLine,
  ChevronLeft,
  ChevronRight,
  Eye,
  Layers,
  Palette,
  Sparkles,
} from 'lucide-react';
import { formatPowerAnalogy } from '../data/glossary';
import {
  BEDRIJF_PRESETS,
  CHAIN_LINK_META,
  CHAIN_ORDER,
  COLOR_MODE_LABELS,
  PERSONA_META,
  STATUS_META,
} from '../data/meta';
import { computeTierSummaryBars, resolveConnectionScope } from '../engine/gridEngine';
import { TermTip } from './TermTip';
import type {
  AreaEvaluation,
  CapacityStatus,
  ChainLinkId,
  ColorMode,
  ContractOptionType,
  MapFocusTier,
  OpwekAsset,
  RegioTarget,
  ThuisOption,
  UserQueryState,
} from '../types/vnext';

export interface MapOverlayFlags {
  hvLines: boolean;
  koppelStations: boolean;
  cascadingHatch: boolean;
  upgrades: boolean;
  queueBubbles: boolean;
  placeNames: boolean;
  colorblindPatterns: boolean;
}

interface LeftSidebarProps {
  collapsed: boolean;
  onToggleCollapsed: () => void;
  query: UserQueryState;
  onChangeQuery: (patch: Partial<UserQueryState>) => void;
  evaluations: Record<string, AreaEvaluation>;
  overlays: MapOverlayFlags;
  onChangeOverlays: (next: MapOverlayFlags) => void;
  plainLanguage: boolean;
  onChangePlainLanguage: (plain: boolean) => void;
  onOpenGlossary: (termKey: string) => void;
  darkMode: boolean;
}

const THUIS_OPTIONS: Array<{ id: ThuisOption; label: string; sub: string; powerMw: number }> = [
  { id: 'warmtepomp', label: 'Warmtepomp', sub: '4 kW · winter', powerMw: 0.004 },
  { id: 'laadpaal', label: 'Laadpaal', sub: '11 kW · 3×16A', powerMw: 0.011 },
  { id: 'zonnepanelen', label: 'Zonnepanelen', sub: '6 kW · invoeding', powerMw: 0.006 },
  { id: 'verzwaring', label: '3×35A / 3×50A', sub: '24–35 kW · MKB', powerMw: 0.035 },
];

const OPWEK_OPTIONS: Array<{ id: OpwekAsset; label: string; sub: string; defaultMw: number }> = [
  { id: 'zonnepark', label: 'Zonnepark', sub: 'Invoeding · zomer', defaultMw: 15 },
  { id: 'windpark', label: 'Windpark', sub: 'Invoeding · breed', defaultMw: 35 },
  { id: 'batterij', label: 'Batterij', sub: 'Opslag · afname', defaultMw: 20 },
];

const REGIO_TARGETS: Array<{ id: RegioTarget; label: string }> = [
  { id: 'woningbouw', label: 'Woningbouw' },
  { id: 'bedrijventerrein', label: 'Bedrijventerrein' },
  { id: 'industrie', label: 'Industrie' },
];

const TIER_ROWS: Array<{
  id: 'ehs' | 'hs' | 'ms' | 'ls';
  label: string;
  plainLabel: string;
  kv: string;
  color: string;
}> = [
  { id: 'ehs', label: 'EHS-net', plainLabel: 'Landelijk net', kv: '380 · 220 kV', color: '#0284c7' },
  { id: 'hs', label: 'HS-net', plainLabel: 'Regionaal net', kv: '150 · 110 kV', color: '#f59e0b' },
  { id: 'ms', label: 'MS-net', plainLabel: 'Wijk- & bedrijvennet', kv: '10–20 kV', color: '#6366f1' },
  { id: 'ls', label: 'LS-net', plainLabel: 'Net in de straat', kv: '0,4 kV', color: '#ec4899' },
];

// Logaritmische schaal voor bedrijf/opwek vermogensslider (0.1 MW .. 250 MW)
const LOG_MIN = Math.log10(0.1);
const LOG_MAX = Math.log10(250);
function mwToSlider(mw: number) {
  const clamped = Math.max(0.1, Math.min(250, mw));
  return Math.round(((Math.log10(clamped) - LOG_MIN) / (LOG_MAX - LOG_MIN)) * 100);
}
function sliderToMw(pos: number) {
  const raw = Math.pow(10, LOG_MIN + (pos / 100) * (LOG_MAX - LOG_MIN));
  if (raw < 0.5) return Number(raw.toFixed(2));
  if (raw < 10) return Number(raw.toFixed(1));
  return Math.round(raw);
}
function formatPower(mw: number) {
  if (mw < 0.5) return `${Math.round(mw * 1000)} kW`;
  if (mw < 10) return `${mw.toFixed(1).replace('.', ',')} MW`;
  return `${Math.round(mw)} MW`;
}

export function LeftSidebar({
  collapsed,
  onToggleCollapsed,
  query,
  onChangeQuery,
  evaluations,
  overlays,
  onChangeOverlays,
  plainLanguage,
  onChangePlainLanguage,
  onOpenGlossary,
  darkMode,
}: LeftSidebarProps) {
  const personaMeta = PERSONA_META[query.persona];
  const { connectionLink, countingLinks } = resolveConnectionScope(query);
  const tierBars = computeTierSummaryBars(evaluations);
  const evalList = Object.values(evaluations);
  const totalAreas = evalList.length || 1;
  const unlockedByFlexCount = evalList.filter((e) => e.unlockedByFlex).length;

  // Tel hoeveel gebieden open zouden gaan als Flex aan staat (ook als hij nu uit staat!)
  const potentialFlexCount = evalList.filter(
    (e) =>
      STATUS_META[e.fixedStatus].severity >= 2 &&
      e.contractOptions.some((o) => o.type !== 'vast' && o.feasibility === 'met_flex'),
  ).length;

  const activeDir =
    query.persona === 'thuis'
      ? query.thuisOption === 'zonnepanelen'
        ? 'invoeding'
        : 'afname'
      : query.persona === 'opwek'
        ? query.opwekAsset === 'batterij'
          ? 'afname'
          : 'invoeding'
        : query.direction;

  const contractChoices: Array<{ id: ContractOptionType; label: string; plainLabel: string }> =
    activeDir === 'invoeding'
      ? [
          { id: 'tdtr', label: 'TDTR', plainLabel: 'Buiten piek (TDTR)' },
          { id: 'non_firm_ato', label: 'Non-firm', plainLabel: 'Soms dimmen' },
          { id: 'batterij_combi', label: 'Batterij', plainLabel: 'Met batterij' },
          { id: 'cable_pooling', label: 'Cable pool', plainLabel: 'Delen (zon+wind)' },
        ]
      : [
          { id: 'tdtr', label: 'TDTR', plainLabel: 'Buiten piek (TDTR)' },
          { id: 'non_firm_ato', label: 'Non-firm', plainLabel: 'Soms dimmen' },
          { id: 'batterij_combi', label: 'Batterij', plainLabel: 'Met batterij' },
        ];

  const availableColorModes: ColorMode[] =
    query.persona === 'thuis'
      ? ['status', 'year_free']
      : query.persona === 'bedrijf' || query.persona === 'opwek'
        ? ['status', 'bottleneck', 'year_free', 'hourly_load']
        : ['status', 'bottleneck', 'year_free', 'queue', 'hourly_load'];

  if (collapsed) {
    return (
      <div className="z-20 flex flex-col items-center p-2">
        <button
          type="button"
          onClick={onToggleCollapsed}
          title="Open vraag- en kaartinstellingen"
          className={`flex h-9 w-9 items-center justify-center rounded-xl border shadow-lg cursor-pointer ${
            darkMode
              ? 'border-slate-700 bg-slate-950/90 text-slate-200 hover:bg-slate-900'
              : 'border-slate-200 bg-white/95 text-slate-700 hover:bg-slate-50'
          }`}
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
    );
  }

  return (
    <aside
      aria-label="Uw vraag en kaartinstellingen"
      className={`z-20 flex h-full w-[312px] shrink-0 flex-col border-r transition-colors ${
        darkMode
          ? 'border-slate-800 bg-slate-950 text-slate-100'
          : 'border-slate-200 bg-white text-slate-900'
      }`}
    >
      <div className="custom-scrollbar flex-1 space-y-4 overflow-y-auto p-3.5">
        {/* ============================================================
            SECTIE 1: UW VRAAG (Vraag-gestuurd uit Stroomzicht)
        ============================================================ */}
        <section>
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-sky-600 dark:text-sky-400">
                Uw vraag · {personaMeta.label}
              </div>
              <h2 className="mt-0.5 text-sm font-bold leading-snug">
                {personaMeta.questionHeading}
              </h2>
            </div>
            <button
              type="button"
              onClick={onToggleCollapsed}
              title="Zijbalk inklappen"
              className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md border cursor-pointer ${
                darkMode
                  ? 'border-slate-800 text-slate-400 hover:text-white'
                  : 'border-slate-200 text-slate-500 hover:text-slate-900'
              }`}
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
          </div>
          <p className={`mt-1 text-[11px] leading-snug ${darkMode ? 'text-slate-400' : 'text-slate-600'}`}>
            {personaMeta.questionSub}
          </p>

          {/* Persona-specifieke vraagbediening */}
          <div className="mt-3 space-y-2.5">
            {query.persona === 'thuis' && (
              <div className="grid grid-cols-2 gap-1.5">
                {THUIS_OPTIONS.map((opt) => {
                  const active = query.thuisOption === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() =>
                        onChangeQuery({
                          thuisOption: opt.id,
                          powerMw: opt.powerMw,
                          direction: opt.id === 'zonnepanelen' ? 'invoeding' : 'afname',
                          season: opt.id === 'zonnepanelen' ? 'summer' : 'winter',
                        })
                      }
                      className={`rounded-xl border p-2 text-left transition-all cursor-pointer ${
                        active
                          ? 'border-sky-500 bg-sky-600 text-white shadow-xs'
                          : darkMode
                            ? 'border-slate-800 bg-slate-900 text-slate-200 hover:border-slate-700'
                            : 'border-slate-200 bg-slate-50 text-slate-800 hover:bg-slate-100'
                      }`}
                    >
                      <div className="text-xs font-bold leading-tight">{opt.label}</div>
                      <div className={`mt-0.5 text-[10px] ${active ? 'text-sky-100' : 'text-slate-500 dark:text-slate-400'}`}>
                        {opt.sub}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}

            {query.persona === 'bedrijf' && (
              <>
                <DirectionToggle
                  direction={query.direction}
                  onChange={(d) => onChangeQuery({ direction: d })}
                  darkMode={darkMode}
                />
                <div>
                  <div className="mb-1 flex items-center justify-between text-xs">
                    <span className="font-semibold">Gevraagd vermogen</span>
                    <span className="rounded bg-sky-500/15 px-2 py-0.5 font-mono-num font-bold text-sky-600 dark:text-sky-300">
                      {formatPower(query.powerMw)}
                    </span>
                  </div>
                  <div className={`mb-1.5 text-[10px] ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                    {formatPowerAnalogy(query.powerMw)}
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={1}
                    value={mwToSlider(query.powerMw)}
                    onChange={(e) => onChangeQuery({ powerMw: sliderToMw(Number(e.target.value)) })}
                    aria-label="Gevraagd vermogen"
                    className="w-full accent-sky-600 cursor-pointer h-1.5"
                  />
                  <div className="mt-1.5 flex flex-wrap gap-1">
                    {BEDRIJF_PRESETS.map((p) => {
                      const active = Math.abs(query.powerMw - p.powerMw) < p.powerMw * 0.15;
                      return (
                        <button
                          key={p.label}
                          type="button"
                          onClick={() => onChangeQuery({ powerMw: p.powerMw })}
                          className={`rounded-md border px-1.5 py-0.5 text-[10px] font-semibold transition-colors cursor-pointer ${
                            active
                              ? 'border-sky-500 bg-sky-600 text-white'
                              : darkMode
                                ? 'border-slate-800 bg-slate-900 text-slate-300 hover:border-slate-700'
                                : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                          }`}
                        >
                          {p.label} <span className="opacity-75">{p.unitLabel}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </>
            )}

            {query.persona === 'opwek' && (
              <>
                <div className="grid grid-cols-3 gap-1.5">
                  {OPWEK_OPTIONS.map((opt) => {
                    const active = query.opwekAsset === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() =>
                          onChangeQuery({
                            opwekAsset: opt.id,
                            powerMw: opt.defaultMw,
                            direction: opt.id === 'batterij' ? 'afname' : 'invoeding',
                            season: opt.id === 'zonnepark' ? 'summer' : 'winter',
                            selectedContract: opt.id === 'batterij' ? 'batterij_combi' : 'cable_pooling',
                          })
                        }
                        className={`rounded-xl border p-2 text-left transition-all cursor-pointer ${
                          active
                            ? 'border-emerald-500 bg-emerald-600 text-white shadow-xs'
                            : darkMode
                              ? 'border-slate-800 bg-slate-900 text-slate-200 hover:border-slate-700'
                              : 'border-slate-200 bg-slate-50 text-slate-800 hover:bg-slate-100'
                        }`}
                      >
                        <div className="text-xs font-bold leading-tight">{opt.label}</div>
                        <div className={`mt-0.5 text-[9px] ${active ? 'text-emerald-100' : 'text-slate-500'}`}>
                          {opt.sub}
                        </div>
                      </button>
                    );
                  })}
                </div>
                <div>
                  <div className="mb-1 flex items-center justify-between text-xs">
                    <span className="font-semibold">Vermogen installatie</span>
                    <span className="rounded bg-emerald-500/15 px-2 py-0.5 font-mono-num font-bold text-emerald-700 dark:text-emerald-300">
                      {formatPower(query.powerMw)}
                    </span>
                  </div>
                  <div className={`mb-1.5 text-[10px] ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                    {formatPowerAnalogy(query.powerMw)}
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={1}
                    value={mwToSlider(query.powerMw)}
                    onChange={(e) => onChangeQuery({ powerMw: sliderToMw(Number(e.target.value)) })}
                    aria-label="Vermogen installatie"
                    className="w-full accent-emerald-600 cursor-pointer h-1.5"
                  />
                </div>
              </>
            )}

            {query.persona === 'regio' && (
              <>
                <div className="grid grid-cols-3 gap-1">
                  {REGIO_TARGETS.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => onChangeQuery({ regioTarget: t.id })}
                      className={`rounded-lg border py-1.5 text-[11px] font-semibold cursor-pointer ${
                        query.regioTarget === t.id
                          ? 'border-sky-500 bg-sky-600 text-white'
                          : darkMode
                            ? 'border-slate-800 bg-slate-900 text-slate-300'
                            : 'border-slate-200 bg-slate-50 text-slate-700'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
                <DirectionToggle
                  direction={query.direction}
                  onChange={(d) => onChangeQuery({ direction: d })}
                  darkMode={darkMode}
                />
              </>
            )}

            {query.persona === 'expert' && (
              <>
                <DirectionToggle
                  direction={query.direction}
                  onChange={(d) => onChangeQuery({ direction: d })}
                  darkMode={darkMode}
                />
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    Aansluitpunt voor ‘Hele keten’
                  </label>
                  <select
                    value={query.expertConnectionLink}
                    onChange={(e) =>
                      onChangeQuery({ expertConnectionLink: e.target.value as ChainLinkId })
                    }
                    className={`w-full rounded-lg border px-2.5 py-1.5 text-xs font-medium outline-none focus:border-sky-500 ${
                      darkMode
                        ? 'border-slate-700 bg-slate-900 text-slate-100'
                        : 'border-slate-300 bg-white text-slate-900'
                    }`}
                  >
                    {CHAIN_ORDER.map((id) => (
                      <option key={id} value={id}>
                        {CHAIN_LINK_META[id].label} ({CHAIN_LINK_META[id].voltageLabel})
                      </option>
                    ))}
                  </select>
                </div>
              </>
            )}

            {/* Automatisch berekend aansluitpunt uitleg-pil */}
            <div
              className={`rounded-lg border px-2.5 py-1.5 text-[11px] leading-snug ${
                darkMode
                  ? 'border-slate-800 bg-slate-900/70 text-slate-300'
                  : 'border-slate-200/80 bg-slate-50 text-slate-700'
              }`}
            >
              Aansluitpunt:{' '}
              <strong style={{ color: CHAIN_LINK_META[connectionLink].color }}>
                {plainLanguage
                  ? CHAIN_LINK_META[connectionLink].plainLabel
                  : CHAIN_LINK_META[connectionLink].label}
              </strong>{' '}
              · <span className="font-mono-num font-semibold">{countingLinks.size} van 7</span> schakels tellen mee.
            </div>
          </div>

          {/* ============================================================
              CENTRALE 1-KLIK FLEX-SCHAKELAAR (vNext Killer Feature!)
          ============================================================ */}
          <div
            className={`mt-3 rounded-xl border p-2.5 transition-colors ${
              query.includeFlex
                ? darkMode
                  ? 'border-violet-500/60 bg-violet-950/35'
                  : 'border-violet-300 bg-violet-50/90'
                : darkMode
                  ? 'border-slate-800 bg-slate-900/60'
                  : 'border-slate-200 bg-slate-50/80'
            }`}
          >
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 text-xs font-bold">
                <Sparkles className="h-3.5 w-3.5 text-violet-500" />
                {plainLanguage ? 'Slimme oplossingen tonen' : 'Slim / Flex meenemen'}
              </span>
              <span className="shrink-0 whitespace-nowrap rounded-full bg-violet-500/15 px-2 py-0.5 font-mono-num text-[10px] font-bold text-violet-700 dark:text-violet-300">
                {query.includeFlex
                  ? `+${unlockedByFlexCount} geopend`
                  : `tot +${potentialFlexCount} kansen`}
              </span>
            </div>

            <div
              className={`grid grid-cols-2 rounded-lg p-0.5 text-[11px] font-semibold ${
                darkMode ? 'bg-slate-950/80' : 'bg-white border border-slate-200'
              }`}
            >
              <button
                type="button"
                onClick={() => onChangeQuery({ includeFlex: false })}
                className={`rounded-md py-1.5 transition-all cursor-pointer ${
                  !query.includeFlex
                    ? darkMode
                      ? 'bg-slate-700 text-white'
                      : 'bg-slate-900 text-white shadow-xs'
                    : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                {plainLanguage ? (
                  'Altijd stroom (vast)'
                ) : (
                  <>
                    Alleen vast (
                    <TermTip termKey="ATO" darkMode={darkMode} onOpenGlossary={onOpenGlossary}>
                      ATO
                    </TermTip>
                    )
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => onChangeQuery({ includeFlex: true })}
                className={`rounded-md py-1.5 transition-all cursor-pointer ${
                  query.includeFlex
                    ? 'bg-violet-600 text-white shadow-xs'
                    : 'text-slate-500 hover:text-violet-600 dark:hover:text-violet-300'
                }`}
              >
                {plainLanguage ? 'Inclusief slim / flex' : 'Inclusief flex'}
              </button>
            </div>

            {query.includeFlex && (
              <div className="mt-2 flex flex-wrap gap-1">
                {contractChoices.map((c) => {
                  const active = query.selectedContract === c.id;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => onChangeQuery({ selectedContract: c.id })}
                      className={`rounded-md border px-2 py-0.5 text-[10px] font-semibold transition-colors cursor-pointer ${
                        active
                          ? 'border-violet-500 bg-violet-600 text-white'
                          : darkMode
                            ? 'border-slate-700 bg-slate-900 text-slate-300 hover:border-violet-500/50'
                            : 'border-violet-200 bg-white text-violet-900 hover:bg-violet-100/70'
                      }`}
                    >
                      {plainLanguage ? c.plainLabel : c.label}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        {/* ============================================================
            SECTIE 2: KAART KLEURT OP (5 Kleurmodi)
        ============================================================ */}
        <section className={`border-t pt-3 ${darkMode ? 'border-slate-800' : 'border-slate-200'}`}>
          <div className="mb-2 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            <Palette className="h-3.5 w-3.5 text-sky-500" />
            Kaart kleurt op
          </div>
          <div className="flex flex-wrap gap-1">
            {availableColorModes.map((mode) => {
              const active = query.colorMode === mode;
              return (
                <button
                  key={mode}
                  type="button"
                  onClick={() =>
                    onChangeQuery({
                      colorMode: mode,
                      selectedHour: mode === 'hourly_load' ? (query.selectedHour ?? 18) : null,
                    })
                  }
                  className={`rounded-lg border px-2 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                    active
                      ? 'border-sky-500 bg-sky-600 text-white shadow-2xs'
                      : darkMode
                        ? 'border-slate-800 bg-slate-900 text-slate-300 hover:border-slate-700'
                        : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {COLOR_MODE_LABELS[mode]}
                </button>
              );
            })}
          </div>
        </section>

        {/* ============================================================
            SECTIE 3: NETVLAKKEN MET GESTAPELDE STATUS-BALKEN
        ============================================================ */}
        <section className={`border-t pt-3 ${darkMode ? 'border-slate-800' : 'border-slate-200'}`}>
          <div className="mb-2 flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              <Layers className="h-3.5 w-3.5 text-sky-500" />
              Netvlakken (7 schakels)
            </span>
          </div>

          {/* Hele keten button */}
          <button
            type="button"
            onClick={() => onChangeQuery({ focusTier: 'chain' })}
            className={`mb-2 flex w-full items-center justify-between rounded-xl border px-2.5 py-2 text-left text-xs transition-all cursor-pointer ${
              query.focusTier === 'chain'
                ? darkMode
                  ? 'border-sky-500 bg-sky-950/40 text-white'
                  : 'border-sky-400 bg-sky-50 text-slate-900 shadow-2xs'
                : darkMode
                  ? 'border-slate-800 bg-slate-900/50 text-slate-300 hover:border-slate-700'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            <div>
              <div className="font-bold">Hele keten (zwakste schakel)</div>
              <div className="text-[10px] opacity-75">
                T/m {CHAIN_LINK_META[connectionLink].shortLabel} · {countingLinks.size}/7 schakels
              </div>
            </div>
            <span
              className={`h-2.5 w-2.5 rounded-full ${
                query.focusTier === 'chain' ? 'bg-sky-500' : 'bg-slate-300 dark:bg-slate-700'
              }`}
            />
          </button>

          {/* 4 individuele netvlak-lagen met landelijke statusbalk */}
          <div className="space-y-1.5">
            {TIER_ROWS.map((tier) => {
              const active = query.focusTier === tier.id;
              const counts = tierBars[tier.id];
              const isConnTier = CHAIN_LINK_META[connectionLink].tierGroup === tier.id;

              return (
                <button
                  key={tier.id}
                  type="button"
                  onClick={() =>
                    onChangeQuery({
                      focusTier: active ? 'chain' : (tier.id as MapFocusTier),
                    })
                  }
                  className={`w-full rounded-xl border px-2.5 py-1.5 text-left transition-all cursor-pointer ${
                    active
                      ? darkMode
                        ? 'border-sky-500 bg-slate-900 text-white'
                        : 'border-sky-400 bg-sky-50/70 text-slate-900'
                      : darkMode
                        ? 'border-slate-800/80 bg-slate-900/40 text-slate-300 hover:border-slate-700'
                        : 'border-slate-200/80 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="flex items-center gap-1.5 font-semibold">
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: tier.color }}
                      />
                      {plainLanguage ? tier.plainLabel : tier.label}
                      <span className="font-normal opacity-65">{tier.kv}</span>
                    </span>
                    {isConnTier && (
                      <span className="rounded bg-sky-500/15 px-1.5 py-0.5 text-[9px] font-bold uppercase text-sky-600 dark:text-sky-300">
                        {query.persona === 'thuis' ? 'Uw woning' : 'Aansluitpunt'}
                      </span>
                    )}
                  </div>
                  {/* Gestapelde 5-status samenvattingsbalk */}
                  <div className="mt-1.5 flex h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                    {(
                      ['available', 'limited', 'peak_flex', 'investigation', 'congested'] as CapacityStatus[]
                    ).map((st) => {
                      const pct = (counts[st] / totalAreas) * 100;
                      if (pct <= 0) return null;
                      return (
                        <div
                          key={st}
                          style={{
                            width: `${pct}%`,
                            backgroundColor: STATUS_META[st].color,
                          }}
                          title={`${STATUS_META[st].shortLabel}: ${counts[st]} gebieden`}
                        />
                      );
                    })}
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* ============================================================
            SECTIE 4: KAARTLAGEN & KLEURENBLINDEN-PATRONEN
        ============================================================ */}
        <section className={`border-t pt-3 ${darkMode ? 'border-slate-800' : 'border-slate-200'}`}>
          <div className="mb-2 flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              <Eye className="h-3.5 w-3.5 text-sky-500" />
              Kaartlagen &amp; taal
            </span>
            <div
              className={`flex rounded-md border p-0.5 text-[10px] font-semibold ${
                darkMode ? 'border-slate-700 bg-slate-900' : 'border-slate-200 bg-slate-100'
              }`}
              title="Schakel tussen gewone taal en technische netbeheer-vaktermen"
            >
              <button
                type="button"
                onClick={() => onChangePlainLanguage(true)}
                className={`rounded px-1.5 py-0.5 cursor-pointer ${
                  plainLanguage
                    ? 'bg-sky-600 text-white'
                    : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                Klare taal
              </button>
              <button
                type="button"
                onClick={() => onChangePlainLanguage(false)}
                className={`rounded px-1.5 py-0.5 cursor-pointer ${
                  !plainLanguage
                    ? 'bg-sky-600 text-white'
                    : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                Vak
              </button>
            </div>
          </div>
          <div className="grid grid-cols-1 gap-1 text-xs">
            {(
              [
                ['hvLines', 'Hoogspanningslijnen (380/220 kV)'],
                ['koppelStations', 'TenneT koppelstations'],
                ['cascadingHatch', 'Doorwerking-arcering (↑EHS/HS)'],
                ['upgrades', 'Geplande uitbreidingen (jaartal)'],
                ['queueBubbles', 'Wachtrij-bollen (MW)'],
                ['placeNames', 'Plaatsnamen op kaart'],
                ['colorblindPatterns', 'Patronen voor kleurenblinden'],
              ] as Array<[keyof MapOverlayFlags, string]>
            ).map(([key, label]) => (
              <label
                key={key}
                className={`flex items-center justify-between rounded-lg px-2 py-1.5 cursor-pointer transition-colors ${
                  darkMode ? 'hover:bg-slate-900' : 'hover:bg-slate-50'
                }`}
              >
                <span className="text-[11px] font-medium">{label}</span>
                <input
                  type="checkbox"
                  checked={overlays[key]}
                  onChange={(e) =>
                    onChangeOverlays({ ...overlays, [key]: e.target.checked })
                  }
                  className="h-3.5 w-3.5 accent-sky-600 cursor-pointer rounded"
                />
              </label>
            ))}
          </div>
        </section>
      </div>
    </aside>
  );
}

function DirectionToggle({
  direction,
  onChange,
  darkMode,
}: {
  direction: 'afname' | 'invoeding';
  onChange: (d: 'afname' | 'invoeding') => void;
  darkMode: boolean;
}) {
  return (
    <div
      className={`grid grid-cols-2 rounded-lg p-0.5 text-xs font-semibold ${
        darkMode ? 'bg-slate-900 border border-slate-800' : 'bg-slate-100 border border-slate-200/80'
      }`}
    >
      <button
        type="button"
        onClick={() => onChange('afname')}
        className={`flex items-center justify-center gap-1 rounded-md py-1.5 transition-all cursor-pointer ${
          direction === 'afname'
            ? 'bg-sky-600 text-white shadow-xs'
            : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
        }`}
      >
        <ArrowDownToLine className="h-3.5 w-3.5" />
        Afname
      </button>
      <button
        type="button"
        onClick={() => onChange('invoeding')}
        className={`flex items-center justify-center gap-1 rounded-md py-1.5 transition-all cursor-pointer ${
          direction === 'invoeding'
            ? 'bg-emerald-600 text-white shadow-xs'
            : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
        }`}
      >
        <ArrowUpFromLine className="h-3.5 w-3.5" />
        Invoeding
      </button>
    </div>
  );
}
