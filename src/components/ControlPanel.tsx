import {
  ChevronLeft,
  ChevronRight,
  Filter,
  Layers,
  SlidersHorizontal,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import { LEVEL_META, PERSONAS, STATUS_META } from '../data/personas';
import { CONTRACT_LABELS, getSelectedContractEvaluation } from '../engine/capacityEngine';
import type {
  CapacityStatus,
  ConnectionCheckInput,
  ContractOptionType,
  Direction,
  EffectiveNodeState,
  GridLevel,
  GridOperator,
  LoadProfileType,
  PersonaId,
} from '../types/grid';

export interface LayerToggles {
  levels: Record<GridLevel, boolean>;
  lines: boolean;
  cascadingHatch: boolean;
  upgrades: boolean;
  contextItems: boolean;
}

export interface FilterState {
  statuses: Record<CapacityStatus, boolean>;
  operator: GridOperator | 'ALL';
  cascadingOnly: boolean;
}

interface ControlPanelProps {
  collapsed: boolean;
  onToggleCollapsed: () => void;
  activeTab: 'layers' | 'check' | 'filters';
  onChangeTab: (t: 'layers' | 'check' | 'filters') => void;
  activePersona: PersonaId;
  direction: Direction;
  year: number;
  allStates: Record<string, EffectiveNodeState>;
  layers: LayerToggles;
  onChangeLayers: (next: LayerToggles) => void;
  filters: FilterState;
  onChangeFilters: (next: FilterState) => void;
  connectionCheck: ConnectionCheckInput;
  onChangeConnectionCheck: (next: ConnectionCheckInput) => void;
  onSelectNode: (nodeId: string, flyTo?: boolean) => void;
  darkMode: boolean;
}

const LEVELS_ORDER: GridLevel[] = ['HS', 'TS', 'MS', 'LS'];
const STATUS_ORDER: CapacityStatus[] = [
  'available',
  'limited',
  'peak_flex',
  'investigation',
  'congested',
];
const OPERATORS: Array<GridOperator | 'ALL'> = [
  'ALL',
  'TenneT',
  'Liander',
  'Enexis',
  'Stedin',
  'Westland Infra',
  'Coteq',
  'Rendo',
];

const PROFILE_OPTIONS: Array<{ value: LoadProfileType; label: string }> = [
  { value: 'thuis_kleinzakelijk', label: 'Thuis / MKB (3×25A – 3×80A)' },
  { value: 'laadplein_logistiek', label: 'Laadplein & Logistiek' },
  { value: 'kantoor_industrie', label: 'Kantoor / Industrie' },
  { value: 'woningbouw', label: 'Woningbouw / Warmtepomp' },
  { value: 'zonnepark', label: 'Zonnepark (Opwek)' },
  { value: 'windpark', label: 'Windpark (Opwek)' },
  { value: 'batterij_opslag', label: 'Batterij-opslag' },
];

const KLEINVERBRUIK_PRESETS = [
  { label: '3×25A', kw: 17, mw: 0.017 },
  { label: '3×35A', kw: 24, mw: 0.024 },
  { label: '3×50A', kw: 35, mw: 0.035 },
  { label: '3×80A', kw: 55, mw: 0.055 },
];

export function ControlPanel({
  collapsed,
  onToggleCollapsed,
  activeTab,
  onChangeTab,
  activePersona,
  direction,
  year,
  allStates,
  layers,
  onChangeLayers,
  filters,
  onChangeFilters,
  connectionCheck,
  onChangeConnectionCheck,
  onSelectNode,
  darkMode,
}: ControlPanelProps) {
  const persona = PERSONAS[activePersona];
  const stateList = Object.values(allStates);

  // Persona-specific live KPI metrics
  const msAndLs = stateList.filter((s) => s.node.level === 'MS' || s.node.level === 'LS');
  const lsNodes = stateList.filter((s) => s.node.level === 'LS');
  const lsLocalPressureCount = lsNodes.filter(
    (s) =>
      s.local.localStatus === 'congested' ||
      s.local.localStatus === 'peak_flex' ||
      s.local.localStatus === 'investigation',
  ).length;
  const lsSmartChargeCount = lsNodes.filter((s) => s.local.offPeakFreeHoursWinter >= 8).length;
  const isSmallConsumerMode =
    activePersona === 'thuis' || connectionCheck.profile === 'thuis_kleinzakelijk';
  const openOrFlexCount = msAndLs.filter(
    (s) =>
      s.effectiveStatus === 'available' ||
      s.effectiveStatus === 'limited' ||
      s.effectiveStatus === 'peak_flex',
  ).length;
  const totalQueueMva = Math.round(
    stateList
      .filter((s) => s.node.level === 'HS' || s.node.level === 'TS')
      .reduce((acc, s) => acc + s.local.queueMva, 0),
  );
  const totalFlexNeedMw = Math.round(
    stateList
      .filter((s) => s.node.level === 'HS' || s.node.level === 'TS')
      .reduce((acc, s) => acc + s.local.flexNeedMw, 0),
  );
  const cascadedCount = stateList.filter((s) => s.isCascaded).length;
  const cablePoolingHotspots = msAndLs.filter((s) => s.local.cablePoolingScore >= 75).length;
  const plannedHomesAtRisk = msAndLs
    .filter(
      (s) =>
        s.node.plannedHomes &&
        (s.effectiveStatus === 'congested' || s.effectiveStatus === 'investigation'),
    )
    .reduce((acc, s) => acc + (s.node.plannedHomes ?? 0), 0);

  // Connection check live stats
  const checkMatches = msAndLs.reduce(
    (acc, s) => {
      const ev = getSelectedContractEvaluation(s, connectionCheck);
      acc[ev.feasibility] += 1;
      return acc;
    },
    { direct: 0, met_flex: 0, wachtrij: 0 },
  );

  // Top 5 recommended spots / bottlenecks for active persona
  const topSpotlightNodes = [...stateList]
    .filter((s) => {
      if (activePersona === 'thuis') return s.node.level === 'LS';
      if (activePersona === 'bedrijf') return s.node.level === 'MS' || s.node.level === 'LS';
      if (activePersona === 'opwek') return s.node.level === 'MS' || s.node.level === 'LS';
      if (activePersona === 'gemeente') return Boolean(s.node.plannedHomes) || s.node.level === 'LS';
      return s.node.level === 'HS' || s.node.level === 'TS';
    })
    .sort((a, b) => {
      if (activePersona === 'thuis') {
        return b.local.peakLoadPct - a.local.peakLoadPct;
      }
      if (activePersona === 'bedrijf') {
        return b.local.tdtrAvailableMw - a.local.tdtrAvailableMw;
      }
      if (activePersona === 'opwek') {
        return b.local.cablePoolingScore - a.local.cablePoolingScore;
      }
      if (activePersona === 'gemeente') {
        return (b.node.plannedHomes ?? 0) - (a.node.plannedHomes ?? 0);
      }
      return b.local.queueMva - a.local.queueMva;
    })
    .slice(0, 5);

  const contractChoices: ContractOptionType[] =
    direction === 'invoeding'
      ? ['vast', 'tdtr', 'non_firm_ato', 'batterij_combi', 'cable_pooling']
      : ['vast', 'tdtr', 'non_firm_ato', 'batterij_combi'];

  if (collapsed) {
    return (
      <div className="z-20 flex flex-col items-center p-2">
        <button
          type="button"
          onClick={onToggleCollapsed}
          title="Open bedieningspaneel"
          className={`flex h-10 w-10 items-center justify-center rounded-xl border shadow-lg transition-colors cursor-pointer ${
            darkMode
              ? 'border-slate-700 bg-slate-950/90 text-slate-200 hover:bg-slate-900'
              : 'border-slate-200 bg-white/95 text-slate-700 hover:bg-slate-50'
          }`}
        >
          <ChevronRight className="h-4.5 w-4.5" />
        </button>
      </div>
    );
  }

  return (
    <aside
      aria-label="Bedieningspaneel lagen en filters"
      className={`z-20 flex h-full w-[296px] xl:w-[316px] shrink-0 flex-col border-r transition-colors ${
        darkMode
          ? 'border-slate-800 bg-slate-950 text-slate-100'
          : 'border-slate-200 bg-white text-slate-900'
      }`}
    >
      {/* Persona Summary + KPI Strip */}
      <div
        className={`shrink-0 border-b px-3.5 py-3 ${
          darkMode ? 'border-slate-800 bg-slate-900/50' : 'border-slate-200 bg-slate-50/70'
        }`}
      >
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="text-xs font-bold text-sky-600 dark:text-sky-400">{persona.label}</div>
            <p className={`mt-0.5 text-[11px] leading-snug ${darkMode ? 'text-slate-400' : 'text-slate-600'}`}>
              {persona.tagline}
            </p>
          </div>
          <button
            type="button"
            onClick={onToggleCollapsed}
            title="Paneel inklappen"
            className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md border cursor-pointer ${
              darkMode
                ? 'border-slate-700 text-slate-400 hover:text-white'
                : 'border-slate-200 text-slate-500 hover:text-slate-900'
            }`}
          >
            <ChevronLeft className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Persona-tailored KPI tiles */}
        <div className="mt-2.5 grid grid-cols-3 gap-1.5">
          {activePersona === 'thuis' && (
            <>
              <KpiMini
                darkMode={darkMode}
                label="LS-wijken druk"
                value={`${lsLocalPressureCount}/${lsNodes.length}`}
                accent="text-amber-600 dark:text-amber-400"
              />
              <KpiMini
                darkMode={darkMode}
                label="Slim laden OK"
                value={`${lsSmartChargeCount}/${lsNodes.length}`}
                accent="text-emerald-600 dark:text-emerald-400"
              />
              <KpiMini darkMode={darkMode} label="Peiljaar" value={`${year}`} accent="text-sky-600 dark:text-sky-400" />
            </>
          )}
          {activePersona === 'bedrijf' && (
            <>
              <KpiMini darkMode={darkMode} label="Vrij / Flex" value={`${openOrFlexCount}/${msAndLs.length}`} accent="text-emerald-600 dark:text-emerald-400" />
              <KpiMini darkMode={darkMode} label="Doorwerking" value={`${cascadedCount}`} accent="text-amber-600 dark:text-amber-400" />
              <KpiMini darkMode={darkMode} label="Prognose" value={`${year}`} accent="text-sky-600 dark:text-sky-400" />
            </>
          )}
          {activePersona === 'opwek' && (
            <>
              <KpiMini darkMode={darkMode} label="Cable pool" value={`${cablePoolingHotspots}`} accent="text-emerald-600 dark:text-emerald-400" />
              <KpiMini darkMode={darkMode} label="Flex / Vrij" value={`${openOrFlexCount}/${msAndLs.length}`} accent="text-violet-600 dark:text-violet-400" />
              <KpiMini darkMode={darkMode} label="Wachtrij" value={`${totalQueueMva} MVA`} accent="text-red-600 dark:text-red-400" />
            </>
          )}
          {activePersona === 'gemeente' && (
            <>
              <KpiMini
                darkMode={darkMode}
                label="Woningen druk"
                value={`${Math.round(plannedHomesAtRisk / 1000)}k`}
                accent="text-amber-600 dark:text-amber-400"
              />
              <KpiMini darkMode={darkMode} label="↑HS/TS keten" value={`${cascadedCount}`} accent="text-violet-600 dark:text-violet-400" />
              <KpiMini darkMode={darkMode} label="Peiljaar" value={`${year}`} accent="text-sky-600 dark:text-sky-400" />
            </>
          )}
          {activePersona === 'netbeheerder' && (
            <>
              <KpiMini darkMode={darkMode} label="Wachtrij HS/TS" value={`${totalQueueMva}`} unit="MVA" accent="text-red-600 dark:text-red-400" />
              <KpiMini darkMode={darkMode} label="GOPACS flex" value={`${totalFlexNeedMw}`} unit="MW" accent="text-violet-600 dark:text-violet-400" />
              <KpiMini darkMode={darkMode} label="Cascading" value={`${cascadedCount}`} accent="text-amber-600 dark:text-amber-400" />
            </>
          )}
        </div>
      </div>

      {/* Tab Navigation */}
      <div
        className={`grid shrink-0 grid-cols-3 border-b text-xs font-medium ${
          darkMode ? 'border-slate-800 bg-slate-950' : 'border-slate-200 bg-white'
        }`}
      >
        <button
          type="button"
          onClick={() => onChangeTab('layers')}
          className={`flex items-center justify-center gap-1.5 border-b-2 py-2.5 transition-colors cursor-pointer ${
            activeTab === 'layers'
              ? 'border-sky-500 text-sky-600 dark:text-sky-400'
              : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
          }`}
        >
          <Layers className="h-3.5 w-3.5" />
          Netvlakken
        </button>
        <button
          type="button"
          onClick={() => onChangeTab('check')}
          className={`flex items-center justify-center gap-1.5 border-b-2 py-2.5 transition-colors cursor-pointer relative ${
            activeTab === 'check'
              ? 'border-sky-500 text-sky-600 dark:text-sky-400'
              : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
          }`}
        >
          <Sparkles className="h-3.5 w-3.5" />
          Flexcheck
          {connectionCheck.enabled && (
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
          )}
        </button>
        <button
          type="button"
          onClick={() => onChangeTab('filters')}
          className={`flex items-center justify-center gap-1.5 border-b-2 py-2.5 transition-colors cursor-pointer ${
            activeTab === 'filters'
              ? 'border-sky-500 text-sky-600 dark:text-sky-400'
              : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
          }`}
        >
          <Filter className="h-3.5 w-3.5" />
          Filters
        </button>
      </div>

      {/* Tab Body */}
      <div className="custom-scrollbar flex-1 space-y-4 overflow-y-auto p-3.5">
        {activeTab === 'layers' && (
          <>
            {/* 4 Netvlakken */}
            <div>
              <div className="mb-2 flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Spanningsniveaus (4 netvlakken)
                </span>
              </div>
              <div className="space-y-1.5">
                {LEVELS_ORDER.map((lvl) => {
                  const meta = LEVEL_META[lvl];
                  const active = layers.levels[lvl];
                  const count = stateList.filter((s) => s.node.level === lvl).length;

                  return (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() =>
                        onChangeLayers({
                          ...layers,
                          levels: { ...layers.levels, [lvl]: !active },
                        })
                      }
                      className={`flex w-full items-center justify-between rounded-xl border p-2.5 text-left transition-all cursor-pointer ${
                        active
                          ? darkMode
                            ? 'border-slate-700 bg-slate-900 text-slate-100'
                            : 'border-slate-300 bg-slate-50 text-slate-900 shadow-2xs'
                          : darkMode
                            ? 'border-slate-800/80 bg-slate-950 text-slate-500 hover:border-slate-700'
                            : 'border-slate-200/70 bg-white text-slate-400 hover:border-slate-300'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[10px] font-bold text-white transition-opacity"
                          style={{
                            backgroundColor: meta.color,
                            opacity: active ? 1 : 0.35,
                          }}
                        >
                          {lvl}
                        </span>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs font-semibold truncate">{meta.label}</span>
                          </div>
                          <div className="text-[10px] opacity-75 truncate">{meta.voltageLabel} • {meta.description}</div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0 ml-2">
                        <span className="font-mono-num text-[11px] font-semibold opacity-80">{count}</span>
                        <span
                          className={`flex h-4 w-7 items-center rounded-full p-0.5 transition-colors ${
                            active ? 'bg-sky-600 justify-end' : 'bg-slate-300 dark:bg-slate-700 justify-start'
                          }`}
                        >
                          <span className="h-3 w-3 rounded-full bg-white shadow-xs" />
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Extra Kaartlagen */}
            <div>
              <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Extra kaartlagen & overlays
              </div>
              <div className="space-y-1.5 text-xs">
                <OverlayToggle
                  darkMode={darkMode}
                  label="Hoogspannings- & voedingslijnen"
                  sub="380/150 kV landelijke ring + TS/MS-verbindingen"
                  checked={layers.lines}
                  onChange={(v) => onChangeLayers({ ...layers, lines: v })}
                />
                <OverlayToggle
                  darkMode={darkMode}
                  label="Doorwerking-arcering (↑HS/TS)"
                  sub="Arceer MS/LS-gebieden die door hoger netvlak beperkt zijn"
                  checked={layers.cascadingHatch}
                  onChange={(v) => onChangeLayers({ ...layers, cascadingHatch: v })}
                />
                <OverlayToggle
                  darkMode={darkMode}
                  label="Geplande netuitbreidingen"
                  sub="Projectmarkers op de kaart (2026–2035)"
                  checked={layers.upgrades}
                  onChange={(v) => onChangeLayers({ ...layers, upgrades: v })}
                />
                <OverlayToggle
                  darkMode={darkMode}
                  label="Gebiedscontext & kansen"
                  sub="Woningbouw, energiehubs, cable-pooling & batterijen"
                  checked={layers.contextItems}
                  onChange={(v) => onChangeLayers({ ...layers, contextItems: v })}
                />
              </div>
            </div>

            {/* Spotlight Top-5 voor deze Persona */}
            <div>
              <div className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <TrendingUp className="h-3.5 w-3.5 text-sky-500" />
                {activePersona === 'thuis' && 'Drukste wijktrafo’s (LS 0,4 kV)'}
                {activePersona === 'bedrijf' && 'Top TDTR-kansen (daluren)'}
                {activePersona === 'opwek' && 'Top Cable-pooling hotspots'}
                {activePersona === 'gemeente' && 'Grootste woningbouwlocaties'}
                {activePersona === 'netbeheerder' && 'Grootste wachtrijen (MVA)'}
              </div>
              <div className="space-y-1.5">
                {topSpotlightNodes.map((s) => {
                  const st = STATUS_META[activePersona === 'thuis' ? s.local.localStatus : s.effectiveStatus];
                  const metricText =
                    activePersona === 'thuis'
                      ? `${s.local.peakLoadPct}% LS`
                      : activePersona === 'bedrijf'
                      ? `${s.local.tdtrAvailableMw} MW TDTR`
                      : activePersona === 'opwek'
                        ? `Score ${s.local.cablePoolingScore}`
                        : activePersona === 'gemeente'
                          ? `${(s.node.plannedHomes ?? 0).toLocaleString('nl-NL')} won.`
                          : `${s.local.queueMva} MVA`;
                  return (
                    <button
                      key={s.node.id}
                      type="button"
                      onClick={() => onSelectNode(s.node.id, true)}
                      className={`flex w-full items-center justify-between rounded-lg border px-2.5 py-2 text-left text-xs transition-colors cursor-pointer ${
                        darkMode
                          ? 'border-slate-800 bg-slate-900/60 hover:bg-slate-900'
                          : 'border-slate-200 bg-white hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="h-2.5 w-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: st.color }}
                        />
                        <div className="min-w-0">
                          <div className="truncate font-medium">{s.node.name}</div>
                          <div className="text-[10px] text-slate-500 dark:text-slate-400">
                            {s.node.level} • {s.isCascaded ? `↑ ${s.bottleneckNode.level} beperkt` : st.shortLabel}
                          </div>
                        </div>
                      </div>
                      <span className="font-mono-num text-[11px] font-semibold text-sky-600 dark:text-sky-400 shrink-0 ml-2">
                        {metricText}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </>
        )}

        {activeTab === 'check' && (
          <div className="space-y-3.5">
            {/* Master toggle */}
            <div
              className={`rounded-xl border p-3 ${
                connectionCheck.enabled
                  ? darkMode
                    ? 'border-sky-500/60 bg-sky-950/35'
                    : 'border-sky-300 bg-sky-50/80'
                  : darkMode
                    ? 'border-slate-800 bg-slate-900/70'
                    : 'border-slate-200 bg-slate-50/80'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-bold">Aansluit- & Flexcheck op kaart</div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Kleur MS/LS-gebieden op basis van jouw vermogen en contractvorm.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onChangeConnectionCheck({
                      ...connectionCheck,
                      enabled: !connectionCheck.enabled,
                    })
                  }
                  className={`flex h-5 w-9 shrink-0 items-center rounded-full p-0.5 transition-colors cursor-pointer ${
                    connectionCheck.enabled
                      ? 'bg-sky-600 justify-end'
                      : 'bg-slate-300 dark:bg-slate-700 justify-start'
                  }`}
                >
                  <span className="h-4 w-4 rounded-full bg-white shadow-xs" />
                </button>
              </div>
            </div>

            {/* Power Slider (kW/Ampère voor Thuis/MKB, MW voor grootverbruik) */}
            {isSmallConsumerMode ? (
              <div>
                <div className="mb-1.5 flex items-center justify-between text-xs">
                  <span className="font-semibold">Aansluitwaarde ({direction})</span>
                  <span className="rounded bg-sky-500/15 px-2 py-0.5 font-mono-num font-bold text-sky-700 dark:text-sky-300">
                    {Math.round(connectionCheck.powerMw * 1000)} kW
                  </span>
                </div>
                <div className="grid grid-cols-4 gap-1.5">
                  {KLEINVERBRUIK_PRESETS.map((preset) => {
                    const active = Math.abs(connectionCheck.powerMw - preset.mw) < 0.004;
                    return (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() =>
                          onChangeConnectionCheck({
                            ...connectionCheck,
                            enabled: true,
                            profile: 'thuis_kleinzakelijk',
                            powerMw: preset.mw,
                          })
                        }
                        className={`rounded-lg border py-1.5 text-center transition-colors cursor-pointer ${
                          active
                            ? 'border-sky-500 bg-sky-600 text-white shadow-xs'
                            : darkMode
                              ? 'border-slate-800 bg-slate-900 text-slate-300 hover:border-slate-700'
                              : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        <div className="font-mono-num text-[11px] font-bold">{preset.label}</div>
                        <div className="text-[9px] opacity-80">{preset.kw} kW</div>
                      </button>
                    );
                  })}
                </div>
                <p className={`mt-1.5 text-[10px] leading-snug ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                  Kleinverbruik (≤ 3×80A) kijkt primair naar de lokale LS-wijktrafo en valt buiten de landelijke HS-wachtrij.
                </p>
              </div>
            ) : (
              <div>
                <div className="mb-1 flex items-center justify-between text-xs">
                  <label htmlFor="power-slider" className="font-semibold">
                    Gewenst vermogen ({direction})
                  </label>
                  <span className="rounded bg-sky-500/15 px-2 py-0.5 font-mono-num font-bold text-sky-700 dark:text-sky-300">
                    {connectionCheck.powerMw} MW
                  </span>
                </div>
                <input
                  id="power-slider"
                  type="range"
                  min={0.5}
                  max={20}
                  step={0.5}
                  value={Math.max(0.5, connectionCheck.powerMw)}
                  onChange={(e) =>
                    onChangeConnectionCheck({
                      ...connectionCheck,
                      powerMw: Number(e.target.value),
                    })
                  }
                  className="w-full accent-sky-600 cursor-pointer"
                />
                <div className="flex justify-between font-mono-num text-[10px] text-slate-400">
                  <span>0.5 MW</span>
                  <span>5 MW</span>
                  <span>10 MW</span>
                  <span>20 MW</span>
                </div>
              </div>
            )}

            {/* Load Profile Select */}
            <div>
              <label className="mb-1 block text-xs font-semibold">Type aansluiting / profiel</label>
              <select
                value={connectionCheck.profile}
                onChange={(e) => {
                  const nextProfile = e.target.value as LoadProfileType;
                  onChangeConnectionCheck({
                    ...connectionCheck,
                    profile: nextProfile,
                    powerMw:
                      nextProfile === 'thuis_kleinzakelijk'
                        ? 0.035
                        : connectionCheck.powerMw < 0.5
                          ? 2.5
                          : connectionCheck.powerMw,
                  });
                }}
                className={`w-full rounded-lg border px-2.5 py-2 text-xs font-medium outline-none focus:border-sky-500 ${
                  darkMode
                    ? 'border-slate-700 bg-slate-900 text-slate-100'
                    : 'border-slate-300 bg-white text-slate-900'
                }`}
              >
                {PROFILE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Contract Option Selector */}
            <div>
              <div className="mb-1.5 text-xs font-semibold">Contract- of flexvorm vergelijken</div>
              <div className="grid grid-cols-1 gap-1.5">
                {contractChoices.map((ct) => {
                  const selected = connectionCheck.contractType === ct;
                  return (
                    <button
                      key={ct}
                      type="button"
                      onClick={() =>
                        onChangeConnectionCheck({
                          ...connectionCheck,
                          enabled: true,
                          contractType: ct,
                        })
                      }
                      className={`flex items-center justify-between rounded-lg border px-3 py-2 text-xs font-medium transition-all cursor-pointer ${
                        selected
                          ? 'border-sky-500 bg-sky-600 text-white shadow-xs'
                          : darkMode
                            ? 'border-slate-800 bg-slate-900 text-slate-300 hover:border-slate-700'
                            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <span>{CONTRACT_LABELS[ct]}</span>
                      {selected && <span className="text-[10px] opacity-90">Actief</span>}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Live Impact Summary */}
            <div
              className={`rounded-xl border p-3 ${
                darkMode ? 'border-slate-800 bg-slate-900/70' : 'border-slate-200 bg-slate-50'
              }`}
            >
              <div className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                Resultaat op {msAndLs.length} MS/LS-gebieden ({year})
              </div>
              <div className="grid grid-cols-3 gap-1.5 text-center">
                <div className="rounded-lg bg-emerald-500/15 p-2">
                  <div className="font-mono-num text-base font-bold text-emerald-600 dark:text-emerald-400">
                    {checkMatches.direct}
                  </div>
                  <div className="text-[10px] font-medium text-emerald-800 dark:text-emerald-300">Direct</div>
                </div>
                <div className="rounded-lg bg-violet-500/15 p-2">
                  <div className="font-mono-num text-base font-bold text-violet-600 dark:text-violet-400">
                    {checkMatches.met_flex}
                  </div>
                  <div className="text-[10px] font-medium text-violet-800 dark:text-violet-300">Met flex</div>
                </div>
                <div className="rounded-lg bg-red-500/15 p-2">
                  <div className="font-mono-num text-base font-bold text-red-600 dark:text-red-400">
                    {checkMatches.wachtrij}
                  </div>
                  <div className="text-[10px] font-medium text-red-800 dark:text-red-300">Wachtrij</div>
                </div>
              </div>
              <p className={`mt-2 text-[11px] leading-snug ${darkMode ? 'text-slate-400' : 'text-slate-600'}`}>
                Tip: schakel tussen <strong>Vast contract</strong> en <strong>TDTR / Batterij</strong> om direct op de kaart te zien welke rode gebieden paars (haalbaar) kleuren!
              </p>
            </div>
          </div>
        )}

        {activeTab === 'filters' && (
          <div className="space-y-4">
            {/* Status filter */}
            <div>
              <div className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <SlidersHorizontal className="h-3.5 w-3.5" />
                Congestiestatus filteren
              </div>
              <div className="space-y-1.5">
                {STATUS_ORDER.map((st) => {
                  const meta = STATUS_META[st];
                  const active = filters.statuses[st];
                  const count = stateList.filter((s) => s.effectiveStatus === st).length;
                  return (
                    <button
                      key={st}
                      type="button"
                      onClick={() =>
                        onChangeFilters({
                          ...filters,
                          statuses: { ...filters.statuses, [st]: !active },
                        })
                      }
                      className={`flex w-full items-center justify-between rounded-lg border px-2.5 py-2 text-xs transition-colors cursor-pointer ${
                        active
                          ? darkMode
                            ? 'border-slate-700 bg-slate-900 text-slate-100'
                            : 'border-slate-200 bg-white text-slate-900'
                          : darkMode
                            ? 'border-slate-800/60 bg-slate-950 text-slate-500 opacity-60'
                            : 'border-slate-200/50 bg-slate-50 text-slate-400 opacity-60'
                      }`}
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <span
                          className="h-2.5 w-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: meta.color }}
                        />
                        <span className="truncate font-medium">{meta.label}</span>
                      </span>
                      <span className="font-mono-num text-[11px] font-semibold ml-2">{count}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Operator filter */}
            <div>
              <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Netbeheerder
              </label>
              <select
                value={filters.operator}
                onChange={(e) =>
                  onChangeFilters({
                    ...filters,
                    operator: e.target.value as GridOperator | 'ALL',
                  })
                }
                className={`w-full rounded-lg border px-2.5 py-2 text-xs font-medium outline-none focus:border-sky-500 ${
                  darkMode
                    ? 'border-slate-700 bg-slate-900 text-slate-100'
                    : 'border-slate-300 bg-white text-slate-900'
                }`}
              >
                {OPERATORS.map((op) => (
                  <option key={op} value={op}>
                    {op === 'ALL' ? 'Alle netbeheerders (NL)' : op}
                  </option>
                ))}
              </select>
            </div>

            {/* Cascading only filter */}
            <OverlayToggle
              darkMode={darkMode}
              label="Alleen doorwerking hoger netvlak"
              sub={`Isoleer de ${cascadedCount} gebieden waar lokaal ruimte is maar HS/TS knijpt`}
              checked={filters.cascadingOnly}
              onChange={(v) => onChangeFilters({ ...filters, cascadingOnly: v })}
            />
          </div>
        )}
      </div>
    </aside>
  );
}

function KpiMini({
  label,
  value,
  unit,
  accent,
  darkMode,
}: {
  label: string;
  value: string;
  unit?: string;
  accent: string;
  darkMode: boolean;
}) {
  return (
    <div
      className={`rounded-lg border px-2 py-1.5 ${
        darkMode ? 'border-slate-800 bg-slate-950/70' : 'border-slate-200/80 bg-white'
      }`}
    >
      <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate">{label}</div>
      <div className={`font-mono-num text-sm font-bold leading-tight ${accent}`}>
        {value}
        {unit && <span className="ml-0.5 text-[10px] font-normal opacity-80">{unit}</span>}
      </div>
    </div>
  );
}

function OverlayToggle({
  label,
  sub,
  checked,
  onChange,
  darkMode,
}: {
  label: string;
  sub: string;
  checked: boolean;
  onChange: (next: boolean) => void;
  darkMode: boolean;
}) {
  return (
    <button
      type="button"
      onClick={() => onChange(!checked)}
      className={`flex w-full items-center justify-between gap-2 rounded-lg border p-2 text-left transition-colors cursor-pointer ${
        darkMode
          ? 'border-slate-800 bg-slate-900/50 hover:bg-slate-900'
          : 'border-slate-200/80 bg-white hover:bg-slate-50'
      }`}
    >
      <div className="min-w-0">
        <div className="text-xs font-medium">{label}</div>
        <div className="text-[10px] text-slate-500 dark:text-slate-400 leading-snug">{sub}</div>
      </div>
      <span
        className={`flex h-4 w-7 shrink-0 items-center rounded-full p-0.5 transition-colors ${
          checked ? 'bg-sky-600 justify-end' : 'bg-slate-300 dark:bg-slate-700 justify-start'
        }`}
      >
        <span className="h-3 w-3 rounded-full bg-white shadow-xs" />
      </span>
    </button>
  );
}
