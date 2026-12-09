import { useEffect, useState } from 'react';
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Eye,
  Layers,
  Palette,
  Sparkles,
  X,
} from 'lucide-react';
import { formatPowerAnalogy } from '../data/glossary';
import {
  BEDRIJF_PRESETS,
  CHAIN_LINK_META,
  CHAIN_ORDER,
  COLOR_MODE_LABELS,
  PERSONA_META,
  STATUS_META,
  TIER_GROUP_COLORS,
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
  onCloseMobile?: () => void;
  isMobileDrawer?: boolean;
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
  { id: 'ehs', label: 'EHS-net', plainLabel: 'Landelijk net', kv: '380 · 220 kV', color: TIER_GROUP_COLORS.ehs },
  { id: 'hs', label: 'HS-net', plainLabel: 'Regionaal net', kv: '150 · 110 kV', color: TIER_GROUP_COLORS.hs },
  { id: 'ms', label: 'MS-net', plainLabel: 'Wijk- & bedrijvennet', kv: '10–20 kV', color: TIER_GROUP_COLORS.ms },
  { id: 'ls', label: 'LS-net', plainLabel: 'Net in de straat', kv: '0,4 kV', color: TIER_GROUP_COLORS.ls },
];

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
  onCloseMobile,
  isMobileDrawer = false,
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
  const [layersOpen, setLayersOpen] = useState<boolean>(query.persona === 'expert');

  useEffect(() => {
    setLayersOpen(query.persona === 'expert');
  }, [query.persona]);

  const personaMeta = PERSONA_META[query.persona];
  const { connectionLink, countingLinks } = resolveConnectionScope(query);
  const tierBars = computeTierSummaryBars(evaluations);
  const evalList = Object.values(evaluations);
  const totalAreas = evalList.length || 1;
  const unlockedByFlexCount = evalList.filter((e) => e.unlockedByFlex).length;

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
          { id: 'tdtr', label: 'TDTR', plainLabel: 'Buiten piekuren' },
          { id: 'non_firm_ato', label: 'Non-firm', plainLabel: 'Soms dimmen' },
          { id: 'batterij_combi', label: 'Batterij', plainLabel: 'Met batterij' },
          { id: 'cable_pooling', label: 'Cable pool', plainLabel: 'Aansluiting delen' },
        ]
      : [
          { id: 'tdtr', label: 'TDTR', plainLabel: 'Buiten piekuren' },
          { id: 'non_firm_ato', label: 'Non-firm', plainLabel: 'Soms dimmen' },
          { id: 'batterij_combi', label: 'Batterij', plainLabel: 'Met batterij' },
        ];

  const availableColorModes: ColorMode[] =
    query.persona === 'thuis'
      ? ['status', 'year_free']
      : query.persona === 'bedrijf' || query.persona === 'opwek'
        ? ['status', 'bottleneck', 'year_free', 'hourly_load']
        : ['status', 'bottleneck', 'year_free', 'queue', 'hourly_load'];

  const activeOverlaysCount = Object.values(overlays).filter(Boolean).length;

  if (collapsed && !isMobileDrawer) {
    return (
      <div className="z-20 hidden lg:flex flex-col items-center p-2">
        <button
          type="button"
          onClick={onToggleCollapsed}
          aria-label="Open vraag- en kaartinstellingen"
          aria-expanded={false}
          title="Open vraag- en kaartinstellingen"
          className={`flex h-10 w-10 items-center justify-center rounded-xl border shadow-lg cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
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
      className={`z-20 flex h-full shrink-0 flex-col ${
        isMobileDrawer
          ? 'w-full'
          : 'w-[304px] border-r'
      } ${
        darkMode
          ? 'border-slate-800 bg-slate-950 text-slate-100'
          : 'border-slate-200 bg-white text-slate-900'
      }`}
    >
      <div className="custom-scrollbar flex-1 space-y-3.5 overflow-y-auto p-3.5">
        {/* ============================================================
            TAALSTAND BOVEN DE VOUW (Consistent: Klare taal / Vaktermen)
        ============================================================ */}
        <div className="flex items-center justify-between gap-2">
          <div
            role="group"
            aria-label="Taalstand"
            className={`inline-flex rounded-lg border p-0.5 text-[11px] font-semibold ${
              darkMode ? 'border-slate-700 bg-slate-900' : 'border-slate-200 bg-slate-100'
            }`}
          >
            <button
              type="button"
              aria-pressed={plainLanguage}
              onClick={() => onChangePlainLanguage(true)}
              className={`rounded-md px-2.5 py-1 cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
                plainLanguage
                  ? 'bg-sky-700 text-white shadow-2xs'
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
              onClick={() => onChangePlainLanguage(false)}
              className={`rounded-md px-2.5 py-1 cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
                !plainLanguage
                  ? 'bg-sky-700 text-white shadow-2xs'
                  : darkMode
                    ? 'text-slate-300 hover:text-white'
                    : 'text-slate-700 hover:text-slate-950'
              }`}
            >
              Vaktermen
            </button>
          </div>

          {isMobileDrawer && onCloseMobile ? (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Sluit instellingen en ga naar kaart"
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
                darkMode
                  ? 'border-slate-700 bg-slate-900 text-slate-200 hover:text-white'
                  : 'border-slate-200 bg-slate-50 text-slate-700 hover:text-slate-950'
              }`}
            >
              <X className="h-4 w-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onToggleCollapsed}
              aria-label="Zijbalk inklappen"
              aria-expanded={true}
              title="Zijbalk inklappen"
              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
                darkMode
                  ? 'border-slate-800 text-slate-300 hover:bg-slate-900 hover:text-white'
                  : 'border-slate-200 text-slate-600 hover:bg-slate-50 hover:text-slate-950'
              }`}
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* ============================================================
            SECTIE 1: UW VRAAG
        ============================================================ */}
        <section>
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-sky-700 dark:text-sky-300">
              Uw vraag · {personaMeta.label}
            </div>
            <h2 className="mt-0.5 text-sm font-bold leading-snug">
              {personaMeta.questionHeading}
            </h2>
          </div>
          <p className={`mt-1 text-xs leading-snug ${darkMode ? 'text-slate-300' : 'text-slate-600'}`}>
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
                      aria-pressed={active}
                      onClick={() =>
                        onChangeQuery({
                          thuisOption: opt.id,
                          powerMw: opt.powerMw,
                          direction: opt.id === 'zonnepanelen' ? 'invoeding' : 'afname',
                          season: opt.id === 'zonnepanelen' ? 'summer' : 'winter',
                        })
                      }
                      className={`rounded-xl border p-2.5 text-left transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
                        active
                          ? 'border-sky-600 bg-sky-700 text-white shadow-xs'
                          : darkMode
                            ? 'border-slate-800 bg-slate-900 text-slate-100 hover:border-slate-700'
                            : 'border-slate-200 bg-slate-50 text-slate-900 hover:bg-slate-100'
                      }`}
                    >
                      <div className="text-xs font-bold leading-tight">{opt.label}</div>
                      <div
                        className={`mt-0.5 text-[11px] ${
                          active
                            ? 'text-sky-100'
                            : darkMode
                              ? 'text-slate-300'
                              : 'text-slate-600'
                        }`}
                      >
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
                    <span className="rounded bg-sky-500/15 px-2 py-0.5 font-mono-num font-bold text-sky-800 dark:text-sky-200">
                      {formatPower(query.powerMw)}
                    </span>
                  </div>
                  <div className={`mb-1.5 text-[11px] ${darkMode ? 'text-slate-300' : 'text-slate-600'}`}>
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
                    className="w-full accent-sky-700 cursor-pointer h-2 py-2"
                  />
                  <div className="mt-1 flex flex-wrap gap-1.5">
                    {BEDRIJF_PRESETS.map((p) => {
                      const active = Math.abs(query.powerMw - p.powerMw) < p.powerMw * 0.15;
                      return (
                        <button
                          key={p.label}
                          type="button"
                          aria-pressed={active}
                          onClick={() => onChangeQuery({ powerMw: p.powerMw })}
                          className={`rounded-md border px-2 py-1 text-[11px] font-semibold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
                            active
                              ? 'border-sky-600 bg-sky-700 text-white'
                              : darkMode
                                ? 'border-slate-700 bg-slate-900 text-slate-200 hover:border-slate-600'
                                : 'border-slate-200 bg-slate-50 text-slate-800 hover:bg-slate-100'
                          }`}
                        >
                          {p.label} <span className="opacity-85">{p.unitLabel}</span>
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
                        aria-pressed={active}
                        onClick={() =>
                          onChangeQuery({
                            opwekAsset: opt.id,
                            powerMw: opt.defaultMw,
                            direction: opt.id === 'batterij' ? 'afname' : 'invoeding',
                            season: opt.id === 'zonnepark' ? 'summer' : 'winter',
                            selectedContract: opt.id === 'batterij' ? 'batterij_combi' : 'cable_pooling',
                          })
                        }
                        className={`rounded-xl border p-2 text-left transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 ${
                          active
                            ? 'border-emerald-600 bg-emerald-700 text-white shadow-xs'
                            : darkMode
                              ? 'border-slate-800 bg-slate-900 text-slate-100 hover:border-slate-700'
                              : 'border-slate-200 bg-slate-50 text-slate-900 hover:bg-slate-100'
                        }`}
                      >
                        <div className="text-xs font-bold leading-tight">{opt.label}</div>
                        <div
                          className={`mt-0.5 text-[11px] ${
                            active ? 'text-emerald-100' : darkMode ? 'text-slate-300' : 'text-slate-600'
                          }`}
                        >
                          {opt.sub}
                        </div>
                      </button>
                    );
                  })}
                </div>
                <div>
                  <div className="mb-1 flex items-center justify-between text-xs">
                    <span className="font-semibold">Vermogen installatie</span>
                    <span className="rounded bg-emerald-500/15 px-2 py-0.5 font-mono-num font-bold text-emerald-800 dark:text-emerald-200">
                      {formatPower(query.powerMw)}
                    </span>
                  </div>
                  <div className={`mb-1.5 text-[11px] ${darkMode ? 'text-slate-300' : 'text-slate-600'}`}>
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
                    className="w-full accent-emerald-700 cursor-pointer h-2 py-2"
                  />
                </div>
              </>
            )}

            {query.persona === 'regio' && (
              <>
                <div className="grid grid-cols-3 gap-1">
                  {REGIO_TARGETS.map((t) => {
                    const active = query.regioTarget === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => onChangeQuery({ regioTarget: t.id })}
                        className={`rounded-lg border py-1.5 text-[11px] font-semibold cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
                          active
                            ? 'border-sky-600 bg-sky-700 text-white'
                            : darkMode
                              ? 'border-slate-700 bg-slate-900 text-slate-200 hover:border-slate-600'
                              : 'border-slate-200 bg-slate-50 text-slate-800 hover:bg-slate-100'
                        }`}
                      >
                        {t.label}
                      </button>
                    );
                  })}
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
                  <label
                    htmlFor="expert-connection-link"
                    className={`mb-1 block text-[11px] font-semibold ${darkMode ? 'text-slate-300' : 'text-slate-700'}`}
                  >
                    Aansluitpunt voor ‘Hele keten’
                  </label>
                  <select
                    id="expert-connection-link"
                    value={query.expertConnectionLink}
                    onChange={(e) =>
                      onChangeQuery({ expertConnectionLink: e.target.value as ChainLinkId })
                    }
                    className={`w-full rounded-lg border px-2.5 py-2 text-xs font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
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
              className={`rounded-lg border px-2.5 py-2 text-xs leading-snug ${
                darkMode
                  ? 'border-slate-800 bg-slate-900/70 text-slate-200'
                  : 'border-slate-200 bg-slate-50 text-slate-800'
              }`}
            >
              Aansluitpunt:{' '}
              <strong
                className="font-bold"
                style={{ color: darkMode ? '#7dd3fc' : CHAIN_LINK_META[connectionLink].color }}
              >
                {plainLanguage
                  ? CHAIN_LINK_META[connectionLink].plainLabel
                  : CHAIN_LINK_META[connectionLink].label}
              </strong>{' '}
              · <span className="font-mono-num font-semibold">{countingLinks.size} van 7</span> schakels tellen mee.
            </div>
          </div>

          {/* ============================================================
              CENTRALE 1-KLIK FLEX-SCHAKELAAR
          ============================================================ */}
          <div
            className={`mt-3 rounded-xl border p-2.5 ${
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
                <Sparkles className="h-3.5 w-3.5 text-violet-600 dark:text-violet-300" />
                {plainLanguage ? (
                  'Slimme oplossingen tonen'
                ) : (
                  <>
                    Slim / Flex (
                    <TermTip termKey="ATO" darkMode={darkMode} onOpenGlossary={onOpenGlossary}>
                      ATO
                    </TermTip>
                    )
                  </>
                )}
              </span>
              <span className="shrink-0 whitespace-nowrap rounded-full bg-violet-500/15 px-2 py-0.5 font-mono-num text-[11px] font-bold text-violet-800 dark:text-violet-200">
                {query.includeFlex
                  ? `+${unlockedByFlexCount} geopend`
                  : `tot +${potentialFlexCount} kansen`}
              </span>
            </div>

            <div
              role="group"
              aria-label="Vast of flexibel contract"
              className={`grid grid-cols-2 rounded-lg p-0.5 text-xs font-semibold ${
                darkMode ? 'bg-slate-950/80' : 'bg-white border border-slate-200'
              }`}
            >
              <button
                type="button"
                aria-pressed={!query.includeFlex}
                onClick={() => onChangeQuery({ includeFlex: false })}
                className={`rounded-md py-1.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
                  !query.includeFlex
                    ? darkMode
                      ? 'bg-slate-700 text-white'
                      : 'bg-slate-900 text-white shadow-xs'
                    : darkMode
                      ? 'text-slate-300 hover:text-white'
                      : 'text-slate-700 hover:text-slate-950'
                }`}
              >
                {plainLanguage ? 'Altijd stroom (vast)' : 'Alleen vast (ATO)'}
              </button>
              <button
                type="button"
                aria-pressed={query.includeFlex}
                onClick={() => onChangeQuery({ includeFlex: true })}
                className={`rounded-md py-1.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 ${
                  query.includeFlex
                    ? 'bg-violet-700 text-white shadow-xs'
                    : darkMode
                      ? 'text-slate-300 hover:text-violet-200'
                      : 'text-slate-700 hover:text-violet-800'
                }`}
              >
                {plainLanguage ? 'Met slimme opties' : 'Inclusief flex'}
              </button>
            </div>

            {query.includeFlex && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {contractChoices.map((c) => {
                  const active = query.selectedContract === c.id;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => onChangeQuery({ selectedContract: c.id })}
                      className={`rounded-md border px-2 py-1 text-[11px] font-semibold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 ${
                        active
                          ? 'border-violet-600 bg-violet-700 text-white'
                          : darkMode
                            ? 'border-slate-700 bg-slate-900 text-slate-200 hover:border-violet-400'
                            : 'border-violet-200 bg-white text-violet-950 hover:bg-violet-100/70'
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
            SECTIE 2: KAART KLEURT OP
        ============================================================ */}
        <section className={`border-t pt-3 ${darkMode ? 'border-slate-800' : 'border-slate-200'}`}>
          <div className={`mb-2 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider ${darkMode ? 'text-slate-300' : 'text-slate-600'}`}>
            <Palette className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400" />
            Kaart kleurt op
          </div>
          <div className="flex flex-wrap gap-1.5">
            {availableColorModes.map((mode) => {
              const active = query.colorMode === mode;
              return (
                <button
                  key={mode}
                  type="button"
                  aria-pressed={active}
                  onClick={() =>
                    onChangeQuery({
                      colorMode: mode,
                      selectedHour: mode === 'hourly_load' ? (query.selectedHour ?? 18) : null,
                    })
                  }
                  className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
                    active
                      ? 'border-sky-600 bg-sky-700 text-white shadow-2xs'
                      : darkMode
                        ? 'border-slate-700 bg-slate-900 text-slate-200 hover:border-slate-600'
                        : 'border-slate-200 bg-slate-50 text-slate-800 hover:bg-slate-100'
                  }`}
                >
                  {COLOR_MODE_LABELS[mode]}
                </button>
              );
            })}
          </div>
        </section>

        {/* ============================================================
            SECTIE 3: NETVLAKKEN — RADICAAL EENVOUDIG VOOR THUIS
        ============================================================ */}
        <section className={`border-t pt-3 ${darkMode ? 'border-slate-800' : 'border-slate-200'}`}>
          {query.persona === 'thuis' ? (
            <div
              className={`rounded-xl border p-2.5 ${
                darkMode
                  ? 'border-slate-800 bg-slate-900/60'
                  : 'border-slate-200 bg-slate-50/90'
              }`}
            >
              <div className="flex items-center justify-between text-xs font-bold">
                <span className="flex items-center gap-1.5">
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: TIER_GROUP_COLORS.ls }}
                  />
                  Wijk- &amp; straatnet (0,4 kV)
                </span>
                <span className="rounded bg-sky-500/15 px-1.5 py-0.5 text-[11px] font-bold text-sky-800 dark:text-sky-200">
                  Uw woning
                </span>
              </div>
              <p className={`mt-1 text-[11px] leading-snug ${darkMode ? 'text-slate-300' : 'text-slate-600'}`}>
                Landelijke files op hoogspanning gelden niet voor huishoudens. U ziet direct de ruimte in de buurt.
              </p>
              <div className="mt-2 flex h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                {(
                  ['available', 'limited', 'peak_flex', 'investigation', 'congested'] as CapacityStatus[]
                ).map((st) => {
                  const pct = (tierBars.ls[st] / totalAreas) * 100;
                  if (pct <= 0) return null;
                  return (
                    <div
                      key={st}
                      style={{
                        width: `${pct}%`,
                        backgroundColor: STATUS_META[st].color,
                      }}
                      title={`${STATUS_META[st].thuisLabel}: ${tierBars.ls[st]} gebieden`}
                    />
                  );
                })}
              </div>
            </div>
          ) : (
            <>
              <div className="mb-2 flex items-center justify-between">
                <span className={`flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider ${darkMode ? 'text-slate-300' : 'text-slate-600'}`}>
                  <Layers className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400" />
                  Netvlakken (7 schakels)
                </span>
              </div>

              <button
                type="button"
                aria-pressed={query.focusTier === 'chain'}
                onClick={() => onChangeQuery({ focusTier: 'chain' })}
                className={`mb-2 flex w-full items-center justify-between rounded-xl border px-2.5 py-2 text-left text-xs transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
                  query.focusTier === 'chain'
                    ? darkMode
                      ? 'border-sky-500 bg-sky-950/40 text-white'
                      : 'border-sky-500 bg-sky-50 text-slate-900 shadow-2xs'
                    : darkMode
                      ? 'border-slate-800 bg-slate-900/50 text-slate-200 hover:border-slate-700'
                      : 'border-slate-200 bg-white text-slate-800 hover:bg-slate-50'
                }`}
              >
                <div>
                  <div className="font-bold">Hele keten (zwakste schakel)</div>
                  <div className={`text-[11px] ${darkMode ? 'text-slate-300' : 'text-slate-600'}`}>
                    T/m {plainLanguage ? CHAIN_LINK_META[connectionLink].plainLabel : CHAIN_LINK_META[connectionLink].shortLabel} · {countingLinks.size}/7 schakels
                  </div>
                </div>
                <span
                  className={`h-2.5 w-2.5 shrink-0 rounded-full ${
                    query.focusTier === 'chain' ? 'bg-sky-500' : 'bg-slate-300 dark:bg-slate-700'
                  }`}
                />
              </button>

              <div className="space-y-1.5">
                {TIER_ROWS.map((tier) => {
                  const active = query.focusTier === tier.id;
                  const counts = tierBars[tier.id];
                  const isConnTier = CHAIN_LINK_META[connectionLink].tierGroup === tier.id;

                  return (
                    <button
                      key={tier.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() =>
                        onChangeQuery({
                          focusTier: active ? 'chain' : (tier.id as MapFocusTier),
                        })
                      }
                      className={`w-full rounded-xl border px-2.5 py-2 text-left transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
                        active
                          ? darkMode
                            ? 'border-sky-500 bg-slate-900 text-white'
                            : 'border-sky-500 bg-sky-50/80 text-slate-950'
                          : darkMode
                            ? 'border-slate-800/80 bg-slate-900/40 text-slate-200 hover:border-slate-700'
                            : 'border-slate-200/90 bg-white text-slate-800 hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1 text-[11px]">
                        <span className="flex items-center gap-1.5 font-semibold min-w-0">
                          <span
                            className="h-2.5 w-2.5 shrink-0 rounded-full"
                            style={{ backgroundColor: tier.color }}
                          />
                          <span className="truncate">{plainLanguage ? tier.plainLabel : tier.label}</span>
                          <span className={`font-normal shrink-0 ${darkMode ? 'text-slate-400' : 'text-slate-600'}`}>
                            {tier.kv}
                          </span>
                        </span>
                        {isConnTier && (
                          <span className="shrink-0 rounded bg-sky-500/15 px-1.5 py-0.5 text-[11px] font-bold text-sky-800 dark:text-sky-200">
                            Aansluitpunt
                          </span>
                        )}
                      </div>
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
            </>
          )}
        </section>

        {/* ============================================================
            SECTIE 4: KAARTLAGEN (INKLAPBARE ACCORDEON — STANDAARD DICHT BUITEN EXPERT)
        ============================================================ */}
        <section className={`border-t pt-3 ${darkMode ? 'border-slate-800' : 'border-slate-200'}`}>
          <button
            type="button"
            aria-expanded={layersOpen}
            onClick={() => setLayersOpen((o) => !o)}
            className={`flex w-full items-center justify-between gap-2 rounded-lg px-1 py-1 text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
              darkMode ? 'text-slate-200 hover:bg-slate-900' : 'text-slate-700 hover:bg-slate-50'
            }`}
          >
            <span className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider">
              <Eye className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400" />
              Kaartlagen ({activeOverlaysCount}/7)
            </span>
            {layersOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </button>

          {layersOpen && (
            <div className="mt-1.5 grid grid-cols-1 gap-1 text-xs">
              {(
                [
                  ['hvLines', 'Hoogspanningslijnen (380/220 kV)'],
                  ['koppelStations', 'TenneT koppelstations'],
                  ['cascadingHatch', 'Doorwerking-arcering (hoger netvlak)'],
                  ['upgrades', 'Geplande uitbreidingen (jaartal)'],
                  ['queueBubbles', 'Wachtrij-bollen (MW)'],
                  ['placeNames', 'Plaatsnamen op kaart'],
                  ['colorblindPatterns', 'Patronen voor kleurenblinden'],
                ] as Array<[keyof MapOverlayFlags, string]>
              ).map(([key, label]) => (
                <label
                  key={key}
                  className={`flex items-center justify-between rounded-lg px-2 py-2 cursor-pointer transition-colors ${
                    darkMode ? 'hover:bg-slate-900' : 'hover:bg-slate-50'
                  }`}
                >
                  <span className="text-xs font-medium">{label}</span>
                  <input
                    type="checkbox"
                    checked={overlays[key]}
                    onChange={(e) =>
                      onChangeOverlays({ ...overlays, [key]: e.target.checked })
                    }
                    className="h-4 w-4 accent-sky-700 cursor-pointer rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
                  />
                </label>
              ))}
            </div>
          )}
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
      role="group"
      aria-label="Stroomrichting"
      className={`grid grid-cols-2 rounded-lg p-0.5 text-xs font-semibold ${
        darkMode ? 'bg-slate-900 border border-slate-800' : 'bg-slate-100 border border-slate-200/80'
      }`}
    >
      <button
        type="button"
        aria-pressed={direction === 'afname'}
        onClick={() => onChange('afname')}
        className={`flex items-center justify-center gap-1 rounded-md py-1.5 transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
          direction === 'afname'
            ? 'bg-sky-700 text-white shadow-xs'
            : darkMode
              ? 'text-slate-300 hover:text-white'
              : 'text-slate-700 hover:text-slate-950'
        }`}
      >
        <ArrowDownToLine className="h-3.5 w-3.5" />
        Afname
      </button>
      <button
        type="button"
        aria-pressed={direction === 'invoeding'}
        onClick={() => onChange('invoeding')}
        className={`flex items-center justify-center gap-1 rounded-md py-1.5 transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 ${
          direction === 'invoeding'
            ? 'bg-emerald-700 text-white shadow-xs'
            : darkMode
              ? 'text-slate-300 hover:text-white'
              : 'text-slate-700 hover:text-slate-950'
        }`}
      >
        <ArrowUpFromLine className="h-3.5 w-3.5" />
        Invoeding
      </button>
    </div>
  );
}
