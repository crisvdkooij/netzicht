import {
  AlertTriangle,
  ArrowUpRight,
  BatteryCharging,
  CalendarClock,
  CheckCircle2,
  Crosshair,
  Gauge,
  GitBranch,
  Home,
  Info,
  Sparkles,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import { LEVEL_META, STATUS_META } from '../data/personas';
import { evaluateConnectionOptions } from '../engine/capacityEngine';
import type { ConnectionCheckInput, EffectiveNodeState, PersonaId } from '../types/grid';
import { ChainInspector } from './ChainInspector';
import { LoadProfileChart } from './LoadProfileChart';

interface InspectorDrawerProps {
  state: EffectiveNodeState | null;
  allStates: Record<string, EffectiveNodeState>;
  activePersona: PersonaId;
  connectionCheck: ConnectionCheckInput;
  onSelectNode: (nodeId: string, flyTo?: boolean) => void;
  onClose: () => void;
  onFlyToNode: (nodeId: string) => void;
  darkMode: boolean;
}

export function InspectorDrawer({
  state,
  allStates,
  activePersona,
  connectionCheck,
  onSelectNode,
  onClose,
  onFlyToNode,
  darkMode,
}: InspectorDrawerProps) {
  if (!state) return null;

  const { node, local, effectiveStatus, isCascaded, bottleneckNode, bottleneckMetrics } = state;
  const effMeta = STATUS_META[effectiveStatus];
  const localMeta = STATUS_META[local.localStatus];
  const lvlMeta = LEVEL_META[node.level];

  const contractEvals = evaluateConnectionOptions(state, connectionCheck);

  // Stacked MVA bar calculation
  const totalBarMva = Math.max(local.firmCapacityMva, local.allocatedMva + local.queueMva, 1);
  const allocatedWidth = Math.min(100, (Math.min(local.allocatedMva, local.firmCapacityMva) / totalBarMva) * 100);
  const overloadMva = Math.max(0, local.allocatedMva - local.firmCapacityMva);
  const overloadWidth = (overloadMva / totalBarMva) * 100;
  const freeWidth = (local.availableMva / totalBarMva) * 100;
  const queueWidth = (local.queueMva / totalBarMva) * 100;

  return (
    <aside
      aria-label="Station inspectiepaneel"
      className={`z-20 flex h-full w-[352px] xl:w-[388px] shrink-0 flex-col border-l shadow-2xl transition-colors ${
        darkMode
          ? 'border-slate-800 bg-slate-950 text-slate-100'
          : 'border-slate-200 bg-white text-slate-900'
      }`}
    >
      {/* Header */}
      <div
        className={`shrink-0 border-b px-4 py-3 ${
          darkMode ? 'border-slate-800 bg-slate-900/60' : 'border-slate-200 bg-slate-50/70'
        }`}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <span
                className="rounded px-1.5 py-0.5 text-[10px] font-bold text-white"
                style={{ backgroundColor: lvlMeta.color }}
              >
                {node.level} {node.voltageKv} kV
              </span>
              <span
                className={`rounded px-1.5 py-0.5 font-mono-num text-[10px] font-medium ${
                  darkMode ? 'bg-slate-800 text-slate-300' : 'bg-slate-200/80 text-slate-700'
                }`}
              >
                {node.code}
              </span>
              <span className={`text-[11px] font-medium ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                {node.operator} • {node.province}
              </span>
            </div>
            <h2 className="mt-1 text-base font-bold leading-snug">{node.name}</h2>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => onFlyToNode(node.id)}
              title="Zoom kaart naar dit station"
              className={`flex h-7 w-7 items-center justify-center rounded-lg border transition-colors cursor-pointer ${
                darkMode
                  ? 'border-slate-700 bg-slate-800 text-slate-300 hover:text-white'
                  : 'border-slate-200 bg-white text-slate-600 hover:text-slate-900'
              }`}
            >
              <Crosshair className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={onClose}
              title="Sluit paneel"
              className={`flex h-7 w-7 items-center justify-center rounded-lg border transition-colors cursor-pointer ${
                darkMode
                  ? 'border-slate-700 bg-slate-800 text-slate-300 hover:text-white'
                  : 'border-slate-200 bg-white text-slate-600 hover:text-slate-900'
              }`}
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Status Pill + Direction + Year */}
        <div className="mt-2.5 flex flex-wrap items-center gap-2">
          <span
            className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold text-white shadow-xs"
            style={{ backgroundColor: effMeta.color }}
          >
            <span className="h-1.5 w-1.5 rounded-full bg-white/90" />
            {effMeta.label}
          </span>
          <span
            className={`rounded-full border px-2 py-0.5 text-[11px] font-medium ${
              darkMode
                ? 'border-slate-700 bg-slate-900 text-slate-300'
                : 'border-slate-200 bg-white text-slate-600'
            }`}
          >
            {local.direction === 'afname' ? 'Afname' : 'Invoeding'} • {local.year}
          </span>
          {node.plannedHomes && (
            <span className="rounded-full bg-sky-500/15 px-2 py-0.5 text-[11px] font-semibold text-sky-700 dark:text-sky-300">
              {node.plannedHomes.toLocaleString('nl-NL')} woningen
            </span>
          )}
        </div>

        <p className={`mt-2 text-xs leading-relaxed ${darkMode ? 'text-slate-300' : 'text-slate-600'}`}>
          {node.description}
        </p>

        {/* Cascading Alert Banner */}
        {isCascaded && (
          <div
            className={`mt-2.5 flex items-start gap-2 rounded-xl border p-2.5 text-xs ${
              effMeta.severity >= 2
                ? darkMode
                  ? 'border-amber-500/40 bg-amber-500/10 text-amber-200'
                  : 'border-amber-300 bg-amber-50 text-amber-950'
                : darkMode
                  ? 'border-sky-500/35 bg-sky-500/10 text-sky-200'
                  : 'border-sky-200 bg-sky-50 text-sky-950'
            }`}
          >
            <AlertTriangle
              className={`mt-0.5 h-4 w-4 shrink-0 ${
                effMeta.severity >= 2 ? 'text-amber-500' : 'text-sky-500'
              }`}
            />
            <div className="leading-snug">
              <strong>Doorwerking vanuit hoger netvlak:</strong> Lokaal op {node.level} is de status{' '}
              <span className="font-semibold" style={{ color: localMeta.color }}>
                {localMeta.label} ({local.peakLoadPct}%)
              </span>
              , maar bovenliggend{' '}
              <button
                type="button"
                onClick={() => onSelectNode(bottleneckNode.id, true)}
                className="inline-flex items-center font-bold underline decoration-dotted hover:opacity-80 cursor-pointer"
              >
                {bottleneckNode.name} ({bottleneckMetrics.peakLoadPct}%)
                <ArrowUpRight className="ml-0.5 h-3 w-3" />
              </button>{' '}
              {effMeta.severity >= 2
                ? 'is de echte bottleneck.'
                : `is momenteel licht beperkend (${effMeta.shortLabel}).`}
            </div>
          </div>
        )}
      </div>

      {/* Scrollable Body */}
      <div className="custom-scrollbar flex-1 space-y-3.5 overflow-y-auto p-4">
        {/* Thuis & Kleinzakelijk praktisch wijkadvies */}
        {activePersona === 'thuis' && (
          <div
            className={`rounded-xl border p-3 text-xs ${
              darkMode
                ? 'border-pink-500/35 bg-pink-950/20 text-slate-200'
                : 'border-pink-200 bg-pink-50/70 text-slate-800'
            }`}
          >
            <div className="mb-1.5 flex items-center gap-1.5 font-semibold text-pink-700 dark:text-pink-300">
              <Home className="h-3.5 w-3.5" />
              Praktisch inzicht voor Thuis &amp; Kleinzakelijk
            </div>
            <ul className="space-y-1 text-[11px] leading-snug">
              <li>
                • <strong>Verzwaring (3×25A – 3×80A):</strong>{' '}
                {local.localStatus === 'congested'
                  ? `Lokale ${node.level}-trafo zit vol (${local.peakLoadPct}%) — kans op wachttijd tot ${local.expectedResolutionYear ?? 'wijkverzwaring'}.`
                  : `Lokale ${node.level}-trafo heeft ruimte (${local.peakLoadPct}%) — standaard aansluiting doorgaans mogelijk.`}
              </li>
              <li>
                • <strong>Slim laden &amp; warmtepomp:</strong>{' '}
                {local.offPeakFreeHoursWinter >= 8
                  ? `${local.offPeakFreeHoursWinter} uur/dag vrije daluren buiten de avondpiek (17:00–21:00).`
                  : 'Hoge continue belasting; thuis-/MKB-batterij of load-balancing aanbevolen.'}
              </li>
              <li>
                • <strong>Zonnepanelen terugleveren:</strong>{' '}
                {local.cablePoolingScore >= 75
                  ? 'Hoge zonne-dichtheid — verhoogde kans op spanningspiek / afschakeling op zonnige middagen.'
                  : 'Normaal risico op middag-spanningspiek bij teruglevering.'}
              </li>
            </ul>
          </div>
        )}

        {/* 1. Vertical Chain Inspector */}
        <ChainInspector
          state={state}
          allStates={allStates}
          onSelectNode={onSelectNode}
          darkMode={darkMode}
        />

        {/* 2. 24-hour Load Profile */}
        <LoadProfileChart metrics={local} darkMode={darkMode} />

        {/* 3. MVA, Wachtrij & Congestiemanagement Transparency */}
        <div
          className={`rounded-xl border p-3 ${
            darkMode ? 'border-slate-800 bg-slate-900/70' : 'border-slate-200 bg-slate-50/70'
          }`}
        >
          <div className="mb-2 flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <Gauge className="h-3.5 w-3.5 text-sky-500" />
              <h4 className="text-xs font-semibold">MVA, Wachtrij & Congestiemanagement</h4>
            </div>
            <span className="font-mono-num text-[11px] font-semibold">
              {local.peakLoadPct}% bezet
            </span>
          </div>

          {/* Stacked MVA bar */}
          <div className="mb-1.5 flex h-3 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
            <div
              style={{ width: `${allocatedWidth}%` }}
              className="bg-sky-500 transition-all"
              title={`Gecontracteerd: ${local.allocatedMva} MVA`}
            />
            {overloadMva > 0 && (
              <div
                style={{ width: `${overloadWidth}%` }}
                className="bg-red-500 transition-all"
                title={`Overbelasting piek: +${overloadMva.toFixed(1)} MVA`}
              />
            )}
            {local.availableMva > 0 && (
              <div
                style={{ width: `${freeWidth}%` }}
                className="bg-emerald-500 transition-all"
                title={`Beschikbaar: ${local.availableMva} MVA`}
              />
            )}
            {local.queueMva > 0 && (
              <div
                style={{ width: `${queueWidth}%` }}
                className="bg-amber-400/90 transition-all"
                title={`Wachtrij: ${local.queueMva} MVA`}
              />
            )}
          </div>
          <div className="mb-3 flex flex-wrap gap-x-3 gap-y-1 text-[10px] text-slate-500 dark:text-slate-400">
            <span className="flex items-center gap-1">
              <span className="h-2 w-2 rounded-xs bg-sky-500" />
              Bezet: <strong className="font-mono-num text-slate-700 dark:text-slate-200">{local.allocatedMva} MVA</strong>
            </span>
            <span className="flex items-center gap-1">
              <span className="h-2 w-2 rounded-xs bg-emerald-500" />
              Vrij: <strong className="font-mono-num text-slate-700 dark:text-slate-200">{local.availableMva} MVA</strong>
            </span>
            <span className="flex items-center gap-1">
              <span className="h-2 w-2 rounded-xs bg-amber-400" />
              Wachtrij: <strong className="font-mono-num text-slate-700 dark:text-slate-200">{local.queueMva} MVA</strong>
            </span>
          </div>

          {/* Metric Cards Grid */}
          <div className="grid grid-cols-2 gap-2 text-xs">
            <div
              className={`rounded-lg border p-2 ${
                darkMode ? 'border-slate-800 bg-slate-950/60' : 'border-slate-200/80 bg-white'
              }`}
            >
              <div className="flex items-center gap-1 text-[10px] text-slate-500 dark:text-slate-400">
                <Users className="h-3 w-3" />
                Wachtrij aanvragen
              </div>
              <div className="mt-0.5 font-mono-num text-sm font-bold">
                {local.queueCount} <span className="text-[11px] font-normal opacity-75">({local.queueMva} MVA)</span>
              </div>
            </div>

            <div
              className={`rounded-lg border p-2 ${
                darkMode ? 'border-slate-800 bg-slate-950/60' : 'border-slate-200/80 bg-white'
              }`}
            >
              <div className="flex items-center gap-1 text-[10px] text-slate-500 dark:text-slate-400">
                <Sparkles className="h-3 w-3 text-violet-500" />
                GOPACS Flexbehoefte
              </div>
              <div className="mt-0.5 font-mono-num text-sm font-bold">
                {local.flexNeedMw > 0 ? `${local.flexNeedMw} MW` : 'Geen'}
              </div>
            </div>

            <div
              className={`rounded-lg border p-2 ${
                darkMode ? 'border-slate-800 bg-slate-950/60' : 'border-slate-200/80 bg-white'
              }`}
            >
              <div className="flex items-center gap-1 text-[10px] text-slate-500 dark:text-slate-400">
                <GitBranch className="h-3 w-3 text-emerald-500" />
                Cable-pooling score
              </div>
              <div className="mt-0.5 font-mono-num text-sm font-bold">
                {local.cablePoolingScore}
                <span className="text-[11px] font-normal opacity-75">/100</span>
              </div>
            </div>

            <div
              className={`rounded-lg border p-2 ${
                darkMode ? 'border-slate-800 bg-slate-950/60' : 'border-slate-200/80 bg-white'
              }`}
            >
              <div className="flex items-center gap-1 text-[10px] text-slate-500 dark:text-slate-400">
                <BatteryCharging className="h-3 w-3 text-sky-500" />
                Batterij-geschiktheid
              </div>
              <div className="mt-0.5 font-mono-num text-sm font-bold">
                {local.batterySuitabilityScore}
                <span className="text-[11px] font-normal opacity-75">/100</span>
              </div>
            </div>
          </div>

          {local.expectedResolutionYear && (
            <div
              className={`mt-2 flex items-center justify-between rounded-lg px-2.5 py-1.5 text-[11px] ${
                darkMode ? 'bg-slate-800/80 text-slate-300' : 'bg-slate-200/60 text-slate-700'
              }`}
            >
              <span className="flex items-center gap-1.5">
                <CalendarClock className="h-3.5 w-3.5 text-sky-500" />
                Verwachte structurele verlichting
              </span>
              <strong className="font-mono-num">{local.expectedResolutionYear}</strong>
            </div>
          )}
        </div>

        {/* 4. Contract & Flex Comparison for this Station */}
        <div
          className={`rounded-xl border p-3 ${
            darkMode ? 'border-slate-800 bg-slate-900/70' : 'border-slate-200 bg-slate-50/70'
          }`}
        >
          <div className="mb-2 flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
              <h4 className="text-xs font-semibold">
                Aansluit- &amp; Flexvergelijker (
                {connectionCheck.powerMw < 0.5
                  ? `${Math.round(connectionCheck.powerMw * 1000)} kW`
                  : `${connectionCheck.powerMw} MW`}
                )
              </h4>
            </div>
            <span className={`text-[10px] ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
              {local.direction}
            </span>
          </div>

          <div className="space-y-1.5">
            {contractEvals.map((opt) => {
              const isSelectedOpt = connectionCheck.enabled && connectionCheck.contractType === opt.type;
              const badgeStyle =
                opt.feasibility === 'direct'
                  ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                  : opt.feasibility === 'met_flex'
                    ? 'bg-violet-500/15 text-violet-700 dark:text-violet-300'
                    : 'bg-red-500/15 text-red-700 dark:text-red-300';
              const badgeLabel =
                opt.feasibility === 'direct'
                  ? 'Direct mogelijk'
                  : opt.feasibility === 'met_flex'
                    ? 'Mogelijk met flex'
                    : `Wachtrij (~${opt.estimatedWaitYears}j)`;

              return (
                <div
                  key={opt.type}
                  className={`rounded-lg border p-2 text-xs transition-colors ${
                    isSelectedOpt
                      ? darkMode
                        ? 'border-sky-500 bg-sky-950/30'
                        : 'border-sky-400 bg-sky-50/70'
                      : darkMode
                        ? 'border-slate-800 bg-slate-950/60'
                        : 'border-slate-200/80 bg-white'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold">{opt.label}</span>
                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${badgeStyle}`}>
                      {badgeLabel}
                    </span>
                  </div>
                  <p className={`mt-1 text-[11px] leading-snug ${darkMode ? 'text-slate-400' : 'text-slate-600'}`}>
                    {opt.summary}
                  </p>
                </div>
              );
            })}
          </div>
        </div>

        {/* 5. Linked Grid Upgrade Projects */}
        {(local.appliedUpgrades.length > 0 || local.upcomingUpgrades.length > 0) && (
          <div
            className={`rounded-xl border p-3 ${
              darkMode ? 'border-slate-800 bg-slate-900/70' : 'border-slate-200 bg-slate-50/70'
            }`}
          >
            <div className="mb-2 flex items-center gap-1.5">
              <Wrench className="h-3.5 w-3.5 text-sky-500" />
              <h4 className="text-xs font-semibold">Netuitbreidingen op dit station</h4>
            </div>
            <div className="space-y-1.5">
              {local.appliedUpgrades.map((upg) => (
                <div
                  key={upg.id}
                  className={`rounded-lg border p-2 text-xs ${
                    darkMode
                      ? 'border-emerald-500/30 bg-emerald-950/25'
                      : 'border-emerald-200 bg-emerald-50/70'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold">{upg.name}</span>
                    <span className="rounded bg-emerald-600 px-1.5 py-0.5 font-mono-num text-[10px] font-bold text-white shrink-0">
                      Gereed {upg.completionYear}
                    </span>
                  </div>
                  <p className={`mt-0.5 text-[11px] ${darkMode ? 'text-slate-300' : 'text-slate-600'}`}>
                    +{upg.addedCapacityMva} MVA • €{upg.investmentMeur}M ({upg.operator})
                  </p>
                </div>
              ))}
              {local.upcomingUpgrades.map((upg) => (
                <div
                  key={upg.id}
                  className={`rounded-lg border p-2 text-xs ${
                    darkMode
                      ? 'border-slate-800 bg-slate-950/60'
                      : 'border-slate-200 bg-white'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold">{upg.name}</span>
                    <span className="rounded bg-sky-500/15 px-1.5 py-0.5 font-mono-num text-[10px] font-semibold text-sky-700 dark:text-sky-300 shrink-0">
                      Gepland {upg.completionYear}
                    </span>
                  </div>
                  <p className={`mt-0.5 text-[11px] ${darkMode ? 'text-slate-400' : 'text-slate-600'}`}>
                    +{upg.addedCapacityMva} MVA • €{upg.investmentMeur}M • Status: {upg.status.replace('_', ' ')}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className={`flex items-center gap-1.5 text-[10px] ${darkMode ? 'text-slate-500' : 'text-slate-400'}`}>
          <Info className="h-3 w-3 shrink-0" />
          <span>Synthetische demonstratiedata — ter illustratie van netvlakken, flex en tijdlijnen.</span>
        </div>
      </div>
    </aside>
  );
}
