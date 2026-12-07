import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpDown,
  BatteryCharging,
  CheckCircle2,
  Compass,
  Download,
  GitBranch,
  Layers,
  MapPin,
  Sparkles,
  Wrench,
  X,
} from 'lucide-react';
import { formatHomesEquivalent } from '../data/glossary';
import { CHAIN_LINK_META, STATUS_META } from '../data/meta';
import { findNearestAvailableArea } from '../engine/gridEngine';
import type {
  AreaEvaluation,
  CapacityStatus,
  ContractOptionType,
  Season,
  UserQueryState,
} from '../types/vnext';
import { LoadProfileSvg } from './LoadProfileSvg';
import { TermTip } from './TermTip';

interface RightPanelProps {
  selectedEval: AreaEvaluation | null;
  evaluations: Record<string, AreaEvaluation>;
  query: UserQueryState;
  plainLanguage: boolean;
  onOpenGlossary: (termKey: string) => void;
  onSelectArea: (areaId: string, flyTo?: boolean) => void;
  onCloseArea: () => void;
  onChangeYear: (y: number) => void;
  onChangeSeason: (s: Season) => void;
  onDownloadReport: (ev: AreaEvaluation) => void;
  darkMode: boolean;
}

const PLAIN_CONTRACT_TITLES: Record<ContractOptionType, { title: string; termKey: string; badge: string }> = {
  vast: { title: 'Altijd stroom (vast)', termKey: 'ATO', badge: 'ATO' },
  tdtr: { title: 'Stroom buiten piekuren', termKey: 'TDTR', badge: 'TDTR' },
  non_firm_ato: { title: 'Soms tijdelijk dimmen', termKey: 'Non-firm', badge: 'Non-firm' },
  batterij_combi: { title: 'Piek opvangen met batterij', termKey: 'Peakshaving', badge: 'Peakshaving' },
  cable_pooling: { title: 'Aansluiting delen', termKey: 'Cable pooling', badge: 'Cable pooling' },
};

type SortKey = 'name' | 'load' | 'queue' | 'year';

export function RightPanel({
  selectedEval,
  evaluations,
  query,
  plainLanguage,
  onOpenGlossary,
  onSelectArea,
  onCloseArea,
  onChangeYear,
  onChangeSeason,
  onDownloadReport,
  darkMode,
}: RightPanelProps) {
  const [sortKey, setSortKey] = useState<SortKey>('load');
  const [sortDesc, setSortDesc] = useState<boolean>(true);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = 0;
    }
  }, [selectedEval?.area.id]);

  const evalList = useMemo(() => Object.values(evaluations), [evaluations]);

  const sortedRows = useMemo(() => {
    const arr = [...evalList];
    arr.sort((a, b) => {
      let cmp = 0;
      if (sortKey === 'name') cmp = a.area.name.localeCompare(b.area.name, 'nl');
      else if (sortKey === 'load') cmp = a.bottleneckLink.peakLoadPct - b.bottleneckLink.peakLoadPct;
      else if (sortKey === 'queue') cmp = a.totalQueueMw - b.totalQueueMw;
      else cmp = (a.yearWithSpace ?? 2099) - (b.yearWithSpace ?? 2099);
      return sortDesc ? -cmp : cmp;
    });
    return arr;
  }, [evalList, sortKey, sortDesc]);

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) setSortDesc((d) => !d);
    else {
      setSortKey(key);
      setSortDesc(key !== 'name');
    }
  };

  // =========================================================================
  // LANDELIJK OVERZICHT + SORTEERBARE TABEL (wanneer geen plek geselecteerd is)
  // =========================================================================
  if (!selectedEval) {
    const counts: Record<CapacityStatus, number> = {
      available: 0,
      limited: 0,
      peak_flex: 0,
      investigation: 0,
      congested: 0,
    };
    let totalQueueMw = 0;
    let totalFlexUnlocked = 0;
    for (const ev of evalList) {
      counts[ev.effectiveStatus] += 1;
      totalQueueMw += ev.totalQueueMw;
      if (ev.unlockedByFlex) totalFlexUnlocked += 1;
    }

    return (
      <aside
        aria-label="Landelijk overzicht en tabel"
        className={`z-20 flex h-full w-[380px] shrink-0 flex-col border-l shadow-xl transition-colors ${
          darkMode
            ? 'border-slate-800 bg-slate-950 text-slate-100'
            : 'border-slate-200 bg-white text-slate-900'
        }`}
      >
        <div
          className={`shrink-0 border-b px-4 py-3 ${
            darkMode ? 'border-slate-800 bg-slate-900/60' : 'border-slate-200 bg-slate-50/70'
          }`}
        >
          <div className="text-[10px] font-bold uppercase tracking-wider text-sky-600 dark:text-sky-400">
            Landelijk overzicht · {evalList.length} gebieden
          </div>
          <h2 className="mt-0.5 text-base font-extrabold">
            Nederland in {query.year}{' '}
            {query.delayYears > 0 && (
              <span className="text-xs font-semibold text-amber-500">(+2j vertraagd)</span>
            )}
          </h2>

          {/* Gestapelde 5-kleuren landelijke balk */}
          <div className="mt-2.5 flex h-2.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
            {(
              ['available', 'limited', 'peak_flex', 'investigation', 'congested'] as CapacityStatus[]
            ).map((st) => {
              const pct = (counts[st] / Math.max(1, evalList.length)) * 100;
              if (pct <= 0) return null;
              return (
                <div
                  key={st}
                  style={{ width: `${pct}%`, backgroundColor: STATUS_META[st].color }}
                  title={`${STATUS_META[st].label}: ${Math.round(pct)}%`}
                />
              );
            })}
          </div>

          <div className="mt-2.5 grid grid-cols-3 gap-1.5 text-xs">
            <div className={`rounded-lg border p-2 ${darkMode ? 'border-slate-800 bg-slate-950' : 'border-slate-200 bg-white'}`}>
              <div className="text-[10px] text-slate-500">Ruim / Beperkt</div>
              <div className="font-mono-num text-sm font-bold text-emerald-600 dark:text-emerald-400">
                {counts.available + counts.limited}/{evalList.length}
              </div>
            </div>
            <div className={`rounded-lg border p-2 ${darkMode ? 'border-slate-800 bg-slate-950' : 'border-slate-200 bg-white'}`}>
              <div className="text-[10px] text-slate-500">Wachtrij</div>
              <div className="font-mono-num text-sm font-bold text-red-600 dark:text-red-400">
                {totalQueueMw.toLocaleString('nl-NL')} MW
              </div>
              {plainLanguage && totalQueueMw > 0 && (
                <div className="text-[9px] text-slate-400 truncate">
                  {formatHomesEquivalent(totalQueueMw)}
                </div>
              )}
            </div>
            <div className={`rounded-lg border p-2 ${darkMode ? 'border-slate-800 bg-slate-950' : 'border-slate-200 bg-white'}`}>
              <div className="text-[10px] text-slate-500">Flex geopend</div>
              <div className="font-mono-num text-sm font-bold text-violet-600 dark:text-violet-400">
                +{totalFlexUnlocked}
              </div>
            </div>
          </div>
        </div>

        {/* Sorteerbare landelijke tabel */}
        <div ref={scrollRef} className="custom-scrollbar flex-1 overflow-y-auto px-3 py-2">
          <table className="w-full border-collapse text-left text-[11px]">
            <thead
              className={`sticky top-0 z-10 text-[10px] uppercase tracking-wide ${
                darkMode ? 'bg-slate-950 text-slate-400' : 'bg-white text-slate-500'
              }`}
            >
              <tr className={`border-b ${darkMode ? 'border-slate-800' : 'border-slate-200'}`}>
                <th className="py-2 pr-2">
                  <button
                    type="button"
                    onClick={() => toggleSort('name')}
                    className="inline-flex items-center gap-0.5 font-semibold cursor-pointer"
                  >
                    Gebied <ArrowUpDown className="h-2.5 w-2.5" />
                  </button>
                </th>
                <th className="py-2 px-1.5 text-right">
                  <button
                    type="button"
                    onClick={() => toggleSort('load')}
                    className="inline-flex items-center gap-0.5 font-semibold cursor-pointer"
                  >
                    Belast <ArrowUpDown className="h-2.5 w-2.5" />
                  </button>
                </th>
                <th className="py-2 px-1.5 text-right">
                  <button
                    type="button"
                    onClick={() => toggleSort('queue')}
                    className="inline-flex items-center gap-0.5 font-semibold cursor-pointer"
                  >
                    Wachtr. <ArrowUpDown className="h-2.5 w-2.5" />
                  </button>
                </th>
                <th className="py-2 pl-1.5 text-right">
                  <button
                    type="button"
                    onClick={() => toggleSort('year')}
                    className="inline-flex items-center gap-0.5 font-semibold cursor-pointer"
                  >
                    Ruimte <ArrowUpDown className="h-2.5 w-2.5" />
                  </button>
                </th>
              </tr>
            </thead>
            <tbody>
              {sortedRows.map((ev) => {
                const st = STATUS_META[ev.effectiveStatus];
                return (
                  <tr
                    key={ev.area.id}
                    onClick={() => onSelectArea(ev.area.id, true)}
                    className={`border-b transition-colors cursor-pointer ${
                      darkMode
                        ? 'border-slate-900 hover:bg-slate-900'
                        : 'border-slate-100 hover:bg-sky-50/70'
                    }`}
                  >
                    <td className="py-2 pr-2">
                      <div className="flex items-center gap-1.5">
                        <span
                          className="h-2 w-2 shrink-0 rounded-full"
                          style={{ backgroundColor: st.color }}
                        />
                        <div className="min-w-0">
                          <div className="truncate font-semibold max-w-[155px]">{ev.area.name}</div>
                          <div className="text-[9px] text-slate-500">{ev.area.operator}</div>
                        </div>
                      </div>
                    </td>
                    <td className="py-2 px-1.5 text-right font-mono-num font-semibold">
                      {ev.bottleneckLink.peakLoadPct}%
                    </td>
                    <td className="py-2 px-1.5 text-right font-mono-num text-slate-500 dark:text-slate-400">
                      {ev.totalQueueMw > 0 ? `${ev.totalQueueMw} MW` : '—'}
                    </td>
                    <td className="py-2 pl-1.5 text-right font-mono-num font-semibold">
                      {ev.yearWithSpace === 2026 ? (
                        <span className="text-emerald-600 dark:text-emerald-400">Nu</span>
                      ) : ev.yearWithSpace ? (
                        ev.yearWithSpace
                      ) : (
                        <span className="text-red-500">&gt;’35</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </aside>
    );
  }

  // =========================================================================
  // DETAILWEERGAVE GESELECTEERDE PLEK
  // =========================================================================
  const ev = selectedEval;
  const stMeta = STATUS_META[ev.effectiveStatus];
  const nearestFree =
    STATUS_META[ev.effectiveStatus].severity >= 2
      ? findNearestAvailableArea(ev.area.id, evaluations)
      : null;

  const verdictLabel =
    query.persona === 'thuis' ? stMeta.thuisLabel : stMeta.label;

  return (
    <aside
      aria-label="Uitleg en detailanalyse van geselecteerde plek"
      className={`z-20 flex h-full w-[380px] shrink-0 flex-col border-l shadow-xl transition-colors ${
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
            <div className={`text-[11px] font-medium ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
              {ev.area.province} · {ev.area.operator} · {ev.area.stationName}
            </div>
            <h2 className="mt-0.5 text-base font-extrabold leading-tight truncate">
              {ev.area.name}
            </h2>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => onDownloadReport(ev)}
              title="Download printbaar Locatierapport (HTML)"
              className={`flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-semibold cursor-pointer ${
                darkMode
                  ? 'border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <Download className="h-3 w-3" />
              Rapport
            </button>
            <button
              type="button"
              onClick={onCloseArea}
              title="Sluit deze plek (toon landelijke tabel)"
              className={`flex h-7 w-7 items-center justify-center rounded-lg border cursor-pointer ${
                darkMode
                  ? 'border-slate-700 bg-slate-800 text-slate-300 hover:text-white'
                  : 'border-slate-200 bg-white text-slate-600 hover:text-slate-900'
              }`}
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Verdict pill + Unlocked-by-flex badge */}
        <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
          <span
            className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold text-white shadow-xs"
            style={{ backgroundColor: stMeta.color }}
          >
            <span className="h-1.5 w-1.5 rounded-full bg-white/90" />
            {verdictLabel}
          </span>
          {ev.unlockedByFlex && (
            <span className="inline-flex items-center gap-1 rounded-full bg-violet-500/15 px-2 py-0.5 text-[11px] font-bold text-violet-700 dark:text-violet-300">
              <Sparkles className="h-3 w-3" />
              Geopend door flex
            </span>
          )}
          {ev.area.plannedHomes && (
            <span className="rounded-full bg-sky-500/15 px-2 py-0.5 text-[11px] font-semibold text-sky-700 dark:text-sky-300">
              {ev.area.plannedHomes.toLocaleString('nl-NL')} woningen
            </span>
          )}
        </div>

        <p className={`mt-2 text-xs leading-relaxed ${darkMode ? 'text-slate-300' : 'text-slate-600'}`}>
          {ev.area.description}
        </p>

        {/* Cascading Alert */}
        {ev.isCascaded && (
          <div
            className={`mt-2 flex items-start gap-2 rounded-xl border p-2 text-[11px] ${
              darkMode
                ? 'border-amber-500/40 bg-amber-500/10 text-amber-200'
                : 'border-amber-300 bg-amber-50 text-amber-950'
            }`}
          >
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-500" />
            <div className="leading-snug">
              <strong>
                <TermTip termKey="Doorwerking" darkMode={darkMode} onOpenGlossary={onOpenGlossary}>
                  {plainLanguage ? 'File hogerop in het net:' : 'Doorwerking hoger netvlak:'}
                </TermTip>
              </strong>{' '}
              het knelpunt zit op{' '}
              <strong>
                {plainLanguage
                  ? CHAIN_LINK_META[ev.bottleneckLink.id].plainLabel
                  : ev.bottleneckLink.label}{' '}
                ({ev.bottleneckLink.peakLoadPct}%)
              </strong>
              , niet lokaal op{' '}
              {plainLanguage
                ? CHAIN_LINK_META[ev.connectionLink].plainLabel
                : CHAIN_LINK_META[ev.connectionLink].shortLabel}
              .
            </div>
          </div>
        )}
      </div>

      {/* Scrollable Body */}
      <div ref={scrollRef} className="custom-scrollbar flex-1 space-y-3.5 overflow-y-auto p-4">
        {/* 3 KPI Tiles */}
        <div className="grid grid-cols-3 gap-2 text-xs">
          {query.persona === 'thuis' ? (
            <>
              <KpiBox
                darkMode={darkMode}
                label="Wachttijd"
                value={ev.effectiveStatus === 'congested' ? `${ev.yearWithSpace ?? '>’35'}` : '4–5 wk'}
              />
              <KpiBox
                darkMode={darkMode}
                label="Wijktrafo"
                value={`${ev.links.find((l) => l.id === 'wijkstation')?.peakLoadPct ?? 0}%`}
              />
              <KpiBox
                darkMode={darkMode}
                label="Daluur vrij"
                value={`${ev.offPeakFreeHoursWinter} u/dag`}
              />
            </>
          ) : (
            <>
              <KpiBox
                darkMode={darkMode}
                label="Knelpunt"
                value={`${CHAIN_LINK_META[ev.bottleneckLink.id].shortLabel} ${ev.bottleneckLink.peakLoadPct}%`}
              />
              <KpiBox
                darkMode={darkMode}
                label="Wachtrij"
                value={ev.totalQueueMw > 0 ? `${ev.totalQueueMw} MW` : 'Geen'}
                sub={
                  plainLanguage && ev.totalQueueMw > 0
                    ? formatHomesEquivalent(ev.totalQueueMw)
                    : undefined
                }
              />
              <KpiBox
                darkMode={darkMode}
                label="Ruimte vanaf"
                value={ev.yearWithSpace === 2026 ? 'Nu' : ev.yearWithSpace ? String(ev.yearWithSpace) : '> 2035'}
              />
            </>
          )}
        </div>

        {/* 1. 7-SCHAKEL VERTICALE KETEN */}
        <div
          className={`rounded-xl border p-3 ${
            darkMode ? 'border-slate-800 bg-slate-900/70' : 'border-slate-200 bg-slate-50/70'
          }`}
        >
          <div className="mb-2 flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-xs font-bold">
              <Layers className="h-3.5 w-3.5 text-sky-500" />
              De 7 schakels op deze plek
            </span>
            <span className="font-mono-num text-[10px] text-slate-500">
              {ev.activeLinksCount}/7 tellen mee
            </span>
          </div>

          <div className="space-y-1.5">
            {ev.links.map((link) => {
              const lMeta = CHAIN_LINK_META[link.id];
              const sMeta = STATUS_META[link.status];
              return (
                <div
                  key={link.id}
                  className={`rounded-lg border px-2.5 py-1.5 transition-opacity ${
                    !link.countsForUser
                      ? 'opacity-40'
                      : link.isBottleneck && sMeta.severity >= 2
                        ? darkMode
                          ? 'border-red-500/60 bg-red-950/30'
                          : 'border-red-300 bg-red-50/80'
                        : link.isConnectionPoint
                          ? darkMode
                            ? 'border-sky-500/60 bg-sky-950/30'
                            : 'border-sky-300 bg-sky-50/70'
                          : darkMode
                            ? 'border-slate-800 bg-slate-950/60'
                            : 'border-slate-200/80 bg-white'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span
                        className="rounded px-1.5 py-0.5 text-[9px] font-bold text-white shrink-0"
                        style={{ backgroundColor: lMeta.color }}
                      >
                        {lMeta.shortLabel}
                      </span>
                      <span className="truncate text-[11px] font-semibold">
                        {plainLanguage ? lMeta.plainLabel : link.label}
                      </span>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      {link.isConnectionPoint && (
                        <span className="rounded bg-sky-600/20 px-1.5 py-0.5 text-[9px] font-bold text-sky-600 dark:text-sky-300">
                          {query.persona === 'thuis' ? 'Woning' : 'Aansluitpunt'}
                        </span>
                      )}
                      {link.isBottleneck && sMeta.severity >= 2 && (
                        <span className="rounded bg-red-600 px-1.5 py-0.5 text-[9px] font-bold uppercase text-white">
                          Knelpunt
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="mt-1 flex items-center gap-2">
                    <div className={`h-1.5 flex-1 overflow-hidden rounded-full ${darkMode ? 'bg-slate-800' : 'bg-slate-200'}`}>
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${Math.min(100, link.peakLoadPct)}%`,
                          backgroundColor: sMeta.color,
                        }}
                      />
                    </div>
                    <span className="font-mono-num text-[11px] font-bold" style={{ color: sMeta.color }}>
                      {link.peakLoadPct}%
                    </span>
                    {query.persona === 'expert' && (
                      <span className="font-mono-num text-[10px] text-slate-400">
                        {link.capacityMva}{' '}
                        <TermTip termKey="MVA" darkMode={darkMode} onOpenGlossary={onOpenGlossary}>
                          MVA
                        </TermTip>
                      </span>
                    )}
                  </div>

                  {link.upgradeYear && (
                    <div className="mt-1 flex items-center gap-1 text-[10px] text-sky-600 dark:text-sky-400">
                      <Wrench className="h-2.5 w-2.5 shrink-0" />
                      <span className="truncate">
                        {link.upgradeCompleted ? 'Gereed' : 'Gepland'} {link.upgradeYear}:{' '}
                        {link.upgradeName}
                      </span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* 2. 10-JAARS VOORUITBLIK STRIP ('26–'35) */}
        <div
          className={`rounded-xl border p-3 ${
            darkMode ? 'border-slate-800 bg-slate-900/70' : 'border-slate-200 bg-slate-50/70'
          }`}
        >
          <div className="mb-2 flex items-center justify-between">
            <span className="text-xs font-bold">
              Vooruitblik 2026–2035{' '}
              {ev.delayYears > 0 && (
                <span className="text-[10px] text-amber-500">(+2j vertraagd)</span>
              )}
            </span>
            <span className="text-[10px] text-slate-500">Klik jaar</span>
          </div>
          <div className="grid grid-cols-10 gap-1">
            {ev.forecast.map((item) => {
              const col = STATUS_META[item.status].color;
              const isCur = item.year === query.year;
              return (
                <button
                  key={item.year}
                  type="button"
                  onClick={() => onChangeYear(item.year)}
                  title={`${item.year}: ${STATUS_META[item.status].label}${item.upgradeLabel ? ` · Uitbreiding: ${item.upgradeLabel}` : ''}`}
                  className={`relative flex flex-col items-center rounded-lg py-1.5 transition-all cursor-pointer ${
                    isCur ? 'ring-2 ring-sky-500 scale-105' : 'opacity-85 hover:opacity-100'
                  }`}
                  style={{ backgroundColor: `${col}26`, border: `1px solid ${col}` }}
                >
                  <span className="font-mono-num text-[10px] font-bold">
                    ’{String(item.year).slice(2)}
                  </span>
                  <span className="mt-1 h-2 w-2 rounded-full" style={{ backgroundColor: col }} />
                  {item.hasUpgrade && (
                    <span
                      className="absolute -top-1 -right-1 h-2.5 w-2.5 rotate-45 rounded-[1px] bg-sky-500 border border-white dark:border-slate-950"
                      title={item.upgradeLabel}
                    />
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* 3. 24-UURS DAGVERLOOP (Winter / Zomer) */}
        <LoadProfileSvg
          evaluation={ev}
          season={query.season}
          onChangeSeason={onChangeSeason}
          selectedHour={query.selectedHour}
          plainLanguage={plainLanguage}
          onOpenGlossary={onOpenGlossary}
          darkMode={darkMode}
        />

        {/* 4. AANSLUIT- & FLEXVERGELIJKER + TRANSITIE-SCORES */}
        <div
          className={`rounded-xl border p-3 ${
            darkMode ? 'border-slate-800 bg-slate-900/70' : 'border-slate-200 bg-slate-50/70'
          }`}
        >
          <div className="mb-2 flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-xs font-bold">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
              {plainLanguage ? 'Welke aansluiting past hier?' : 'Aansluit- & Flexvergelijker'}
            </span>
          </div>

          <div className="space-y-1.5">
            {ev.contractOptions.map((opt) => {
              const plainInfo = PLAIN_CONTRACT_TITLES[opt.type];
              const badge =
                opt.feasibility === 'direct'
                  ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                  : opt.feasibility === 'met_flex'
                    ? 'bg-violet-500/15 text-violet-700 dark:text-violet-300'
                    : 'bg-red-500/15 text-red-700 dark:text-red-300';
              const text =
                opt.feasibility === 'direct'
                  ? 'Direct'
                  : opt.feasibility === 'met_flex'
                    ? 'Met flex'
                    : `~${opt.estimatedWaitYears}j`;

              return (
                <div
                  key={opt.type}
                  className={`rounded-lg border p-2 text-xs ${
                    darkMode ? 'border-slate-800 bg-slate-950/60' : 'border-slate-200 bg-white'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold">
                      {plainLanguage ? (
                        <>
                          {plainInfo.title}{' '}
                          <span className="text-[10px] font-normal text-slate-400">
                            (
                            <TermTip
                              termKey={plainInfo.termKey}
                              darkMode={darkMode}
                              onOpenGlossary={onOpenGlossary}
                            >
                              {plainInfo.badge}
                            </TermTip>
                            )
                          </span>
                        </>
                      ) : (
                        <TermTip
                          termKey={plainInfo.termKey}
                          darkMode={darkMode}
                          onOpenGlossary={onOpenGlossary}
                        >
                          {opt.label}
                        </TermTip>
                      )}
                    </span>
                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold shrink-0 ${badge}`}>
                      {text}
                    </span>
                  </div>
                  <p className={`mt-0.5 text-[11px] leading-snug ${darkMode ? 'text-slate-400' : 'text-slate-600'}`}>
                    {opt.summary}
                  </p>
                </div>
              );
            })}
          </div>

          <div className="mt-2.5 grid grid-cols-3 gap-1.5 text-center text-[10px]">
            <div className={`rounded-lg border py-1.5 ${darkMode ? 'border-slate-800 bg-slate-950' : 'border-slate-200 bg-white'}`}>
              <div className="flex items-center justify-center gap-1 text-slate-500">
                <Sparkles className="h-2.5 w-2.5 text-violet-500" />
                <TermTip termKey="GOPACS" darkMode={darkMode} onOpenGlossary={onOpenGlossary}>
                  {plainLanguage ? 'Flex-vraag' : 'GOPACS'}
                </TermTip>
              </div>
              <div className="font-mono-num text-xs font-bold">
                {ev.area.gopacsFlexMw[ev.direction === 'afname' ? 0 : 1]} MW
              </div>
            </div>
            <div className={`rounded-lg border py-1.5 ${darkMode ? 'border-slate-800 bg-slate-950' : 'border-slate-200 bg-white'}`}>
              <div className="flex items-center justify-center gap-1 text-slate-500">
                <GitBranch className="h-2.5 w-2.5 text-emerald-500" />
                <TermTip termKey="Cable pooling" darkMode={darkMode} onOpenGlossary={onOpenGlossary}>
                  {plainLanguage ? 'Delen' : 'Cable pool'}
                </TermTip>
              </div>
              <div className="font-mono-num text-xs font-bold">{ev.area.cablePoolingScore}/100</div>
            </div>
            <div className={`rounded-lg border py-1.5 ${darkMode ? 'border-slate-800 bg-slate-950' : 'border-slate-200 bg-white'}`}>
              <div className="flex items-center justify-center gap-1 text-slate-500">
                <BatteryCharging className="h-2.5 w-2.5 text-sky-500" />
                <TermTip termKey="Peakshaving" darkMode={darkMode} onOpenGlossary={onOpenGlossary}>
                  Batterij
                </TermTip>
              </div>
              <div className="font-mono-num text-xs font-bold">{ev.area.batterySuitabilityScore}/100</div>
            </div>
          </div>
        </div>

        {/* 5. WAT KUN JE DOEN? + "KIJK X KM VERDEROP" (uit Stroomzicht) */}
        {nearestFree && (
          <div
            className={`rounded-xl border p-3 ${
              darkMode
                ? 'border-emerald-500/40 bg-emerald-950/25'
                : 'border-emerald-200 bg-emerald-50/80'
            }`}
          >
            <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-700 dark:text-emerald-300">
              <Compass className="h-4 w-4" />
              Kijk {nearestFree.distanceKm} km verderop
            </div>
            <p className={`mt-1 text-[11px] leading-snug ${darkMode ? 'text-slate-300' : 'text-slate-700'}`}>
              In <strong>{nearestFree.evalItem.area.name}</strong> ({nearestFree.evalItem.area.operator}) is in{' '}
              {query.year} wel ruimte (<strong>{STATUS_META[nearestFree.evalItem.effectiveStatus].shortLabel}</strong>,{' '}
              {nearestFree.evalItem.bottleneckLink.peakLoadPct}% bezet).
            </p>
            <button
              type="button"
              onClick={() => onSelectArea(nearestFree.evalItem.area.id, true)}
              className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500 cursor-pointer"
            >
              <MapPin className="h-3.5 w-3.5" />
              Toon {nearestFree.evalItem.area.name} op de kaart
            </button>
          </div>
        )}
      </div>
    </aside>
  );
}

function KpiBox({
  label,
  value,
  sub,
  darkMode,
}: {
  label: string;
  value: string;
  sub?: string;
  darkMode: boolean;
}) {
  return (
    <div
      className={`rounded-xl border p-2 ${
        darkMode ? 'border-slate-800 bg-slate-900/70' : 'border-slate-200 bg-slate-50/70'
      }`}
    >
      <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate">{label}</div>
      <div className="mt-0.5 font-mono-num text-xs font-extrabold truncate">{value}</div>
      {sub && <div className="text-[9px] text-slate-400 truncate">{sub}</div>}
    </div>
  );
}
