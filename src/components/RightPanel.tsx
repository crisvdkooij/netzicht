import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpDown,
  BatteryCharging,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Compass,
  Download,
  GitBranch,
  Info,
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
  isMobileDrawer?: boolean;
  onCloseMobile?: () => void;
  onOpenGlossary: (termKey: string) => void;
  onOpenDataInfo: () => void;
  onSelectArea: (areaId: string, flyTo?: boolean) => void;
  onCloseArea: () => void;
  onSelectContract: (contract: ContractOptionType) => void;
  onChangeYear: (y: number) => void;
  onChangeSeason: (s: Season) => void;
  onChangeHour: (h: number | null) => void;
  onDownloadReport: (ev: AreaEvaluation) => void;
  darkMode: boolean;
}

const PLAIN_CONTRACT_TITLES: Record<ContractOptionType, { title: string; termKey: string; badge: string }> = {
  vast: { title: 'Altijd stroom (vast)', termKey: 'ATO', badge: 'ATO' },
  tdtr: { title: 'Stroom buiten piekuren', termKey: 'TDTR', badge: 'TDTR' },
  non_firm_ato: { title: 'Soms tijdelijk dimmen', termKey: 'Non-firm', badge: 'Afregelbaar' },
  batterij_combi: { title: 'Piek opvangen met batterij', termKey: 'Peakshaving', badge: 'Batterij' },
  cable_pooling: { title: 'Aansluiting delen', termKey: 'Cable pooling', badge: 'Delen' },
};

type SortKey = 'name' | 'load' | 'queue' | 'year';

function formatThuisWaitKpi(ev: AreaEvaluation): string {
  switch (ev.effectiveStatus) {
    case 'available':
      return '4–5 wk';
    case 'limited':
      return '6–12 wk';
    case 'peak_flex':
      return 'Direct (slim)';
    case 'investigation':
      return 'In onderzoek';
    case 'congested':
      return ev.yearWithSpace ? String(ev.yearWithSpace) : '> ’35';
  }
}

export function RightPanel({
  selectedEval,
  evaluations,
  query,
  plainLanguage,
  isMobileDrawer = false,
  onCloseMobile,
  onOpenGlossary,
  onOpenDataInfo,
  onSelectArea,
  onCloseArea,
  onSelectContract,
  onChangeYear,
  onChangeSeason,
  onChangeHour,
  onDownloadReport,
  darkMode,
}: RightPanelProps) {
  const [sortKey, setSortKey] = useState<SortKey>('load');
  const [sortDesc, setSortDesc] = useState<boolean>(true);
  const [showUpperLinksInThuis, setShowUpperLinksInThuis] = useState<boolean>(false);
  const [downloadedFeedback, setDownloadedFeedback] = useState<boolean>(false);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = 0;
    }
    setShowUpperLinksInThuis(false);
  }, [selectedEval?.area.id, query.persona]);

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

  const handleReportClick = (ev: AreaEvaluation) => {
    onDownloadReport(ev);
    setDownloadedFeedback(true);
    window.setTimeout(() => setDownloadedFeedback(false), 2400);
  };

  // =========================================================================
  // LANDELIJK OVERZICHT + TOEGANKELIJKE SORTEERBARE TABEL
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
        className={`z-20 flex h-full shrink-0 flex-col ${
          isMobileDrawer ? 'w-full' : 'w-[368px] border-l shadow-xl'
        } ${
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
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-sky-700 dark:text-sky-300">
                Landelijk overzicht · {evalList.length} gebieden
              </div>
              <h2 className="mt-0.5 text-base font-extrabold">
                Nederland in {query.year}{' '}
                {query.delayYears > 0 && (
                  <span className="text-xs font-semibold text-amber-700 dark:text-amber-300">(+2j vertraagd)</span>
                )}
              </h2>
            </div>
            {isMobileDrawer && onCloseMobile && (
              <button
                type="button"
                onClick={onCloseMobile}
                aria-label="Sluit overzicht en ga naar kaart"
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
                  darkMode
                    ? 'border-slate-700 bg-slate-800 text-slate-200 hover:text-white'
                    : 'border-slate-200 bg-white text-slate-700 hover:text-slate-950'
                }`}
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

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
              <div className={`text-[11px] ${darkMode ? 'text-slate-300' : 'text-slate-600'}`}>Ruim / Beperkt</div>
              <div className="font-mono-num text-sm font-bold text-emerald-700 dark:text-emerald-300">
                {counts.available + counts.limited}/{evalList.length}
              </div>
            </div>
            <div className={`rounded-lg border p-2 ${darkMode ? 'border-slate-800 bg-slate-950' : 'border-slate-200 bg-white'}`}>
              <div className={`text-[11px] ${darkMode ? 'text-slate-300' : 'text-slate-600'}`}>Wachtrij</div>
              <div className="font-mono-num text-sm font-bold text-red-700 dark:text-red-300">
                {totalQueueMw.toLocaleString('nl-NL')} MW
              </div>
              {plainLanguage && totalQueueMw > 0 && (
                <div className={`text-[11px] truncate ${darkMode ? 'text-slate-300' : 'text-slate-600'}`}>
                  {formatHomesEquivalent(totalQueueMw)}
                </div>
              )}
            </div>
            <div className={`rounded-lg border p-2 ${darkMode ? 'border-slate-800 bg-slate-950' : 'border-slate-200 bg-white'}`}>
              <div className={`text-[11px] ${darkMode ? 'text-slate-300' : 'text-slate-600'}`}>Flex geopend</div>
              <div className="font-mono-num text-sm font-bold text-violet-700 dark:text-violet-300">
                +{totalFlexUnlocked}
              </div>
            </div>
          </div>
        </div>

        {/* Sorteerbare landelijke tabel — volledig toetsenbordtoegankelijk */}
        <div ref={scrollRef} className="custom-scrollbar flex-1 overflow-y-auto px-3 py-2">
          <table className="w-full border-collapse text-left text-xs">
            <thead
              className={`sticky top-0 z-10 text-[11px] uppercase tracking-wide ${
                darkMode ? 'bg-slate-950 text-slate-300' : 'bg-white text-slate-600'
              }`}
            >
              <tr className={`border-b ${darkMode ? 'border-slate-800' : 'border-slate-200'}`}>
                <th className="py-2 pr-2">
                  <button
                    type="button"
                    onClick={() => toggleSort('name')}
                    className="inline-flex items-center gap-1 font-semibold cursor-pointer rounded px-1 py-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
                  >
                    Gebied <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="py-2 px-1.5 text-right">
                  <button
                    type="button"
                    onClick={() => toggleSort('load')}
                    className="inline-flex items-center gap-1 font-semibold cursor-pointer rounded px-1 py-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
                  >
                    Belast <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="py-2 px-1.5 text-right">
                  <button
                    type="button"
                    onClick={() => toggleSort('queue')}
                    className="inline-flex items-center gap-1 font-semibold cursor-pointer rounded px-1 py-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
                  >
                    Wachtr. <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="py-2 pl-1.5 text-right">
                  <button
                    type="button"
                    onClick={() => toggleSort('year')}
                    className="inline-flex items-center gap-1 font-semibold cursor-pointer rounded px-1 py-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
                  >
                    Ruimte <ArrowUpDown className="h-3 w-3" />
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
                    className={`border-b transition-colors ${
                      darkMode
                        ? 'border-slate-900 hover:bg-slate-900'
                        : 'border-slate-100 hover:bg-sky-50/70'
                    }`}
                  >
                    <td className="py-1.5 pr-2">
                      <button
                        type="button"
                        onClick={() => onSelectArea(ev.area.id, true)}
                        className="flex w-full items-center gap-2 rounded-md py-1 text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
                      >
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-full"
                          style={{ backgroundColor: st.color }}
                          aria-hidden="true"
                        />
                        <span className="min-w-0">
                          <span className="block truncate font-semibold max-w-[148px]">{ev.area.name}</span>
                          <span className={`block text-[11px] ${darkMode ? 'text-slate-400' : 'text-slate-600'}`}>
                            {ev.area.operator}
                          </span>
                        </span>
                      </button>
                    </td>
                    <td className="py-1.5 px-1.5 text-right font-mono-num font-semibold">
                      {ev.bottleneckLink.peakLoadPct}%
                    </td>
                    <td className={`py-1.5 px-1.5 text-right font-mono-num ${darkMode ? 'text-slate-300' : 'text-slate-600'}`}>
                      {ev.totalQueueMw > 0 ? `${ev.totalQueueMw} MW` : '—'}
                    </td>
                    <td className="py-1.5 pl-1.5 text-right font-mono-num font-semibold">
                      {ev.yearWithSpace === 2026 ? (
                        <span className="text-emerald-700 dark:text-emerald-300">Nu</span>
                      ) : ev.yearWithSpace ? (
                        ev.yearWithSpace
                      ) : (
                        <span className="text-red-700 dark:text-red-300">&gt;’35</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <DisclaimerFooter darkMode={darkMode} onOpenDataInfo={onOpenDataInfo} />
      </aside>
    );
  }

  // =========================================================================
  // DETAILWEERGAVE GESELECTEERDE PLEK — OPLOSSINGEN EERST ("WAT KAN HIER WÉL?")
  // =========================================================================
  const ev = selectedEval;
  const stMeta = STATUS_META[ev.effectiveStatus];
  const nearestFree =
    STATUS_META[ev.effectiveStatus].severity >= 2
      ? findNearestAvailableArea(ev.area.id, evaluations)
      : null;

  const verdictLabel =
    query.persona === 'thuis'
      ? stMeta.thuisLabel
      : plainLanguage
        ? stMeta.plainLabel
        : stMeta.label;

  const isThuis = query.persona === 'thuis';
  const localThuisLinks = ev.links.filter((l) => l.id === 'wijkstation' || l.id === 'ls');
  const upperThuisLinks = ev.links.filter((l) => l.id !== 'wijkstation' && l.id !== 'ls');
  const displayedLinks = isThuis && !showUpperLinksInThuis ? localThuisLinks : ev.links;

  return (
    <aside
      aria-label="Uitleg en detailanalyse van geselecteerde plek"
      className={`z-20 flex h-full shrink-0 flex-col ${
        isMobileDrawer ? 'w-full' : 'w-[368px] border-l shadow-xl'
      } ${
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
            <div className={`text-[11px] font-medium ${darkMode ? 'text-slate-300' : 'text-slate-600'}`}>
              {ev.area.province} · {ev.area.operator} · {ev.area.stationName}
            </div>
            <h2 className="mt-0.5 text-base font-extrabold leading-tight truncate">
              {ev.area.name}
            </h2>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => handleReportClick(ev)}
              title="Download printbaar Locatierapport (HTML)"
              aria-label="Download locatierapport als HTML"
              className={`flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
                downloadedFeedback
                  ? 'border-emerald-600 bg-emerald-700 text-white'
                  : darkMode
                    ? 'border-slate-700 bg-slate-800 text-slate-100 hover:bg-slate-700'
                    : 'border-slate-200 bg-white text-slate-800 hover:bg-slate-50'
              }`}
            >
              {downloadedFeedback ? <Check className="h-3.5 w-3.5" /> : <Download className="h-3.5 w-3.5" />}
              <span>{downloadedFeedback ? 'Gedownload' : 'Rapport'}</span>
            </button>
            <button
              type="button"
              onClick={isMobileDrawer && onCloseMobile ? onCloseMobile : onCloseArea}
              aria-label={isMobileDrawer ? 'Sluit details en ga naar kaart' : 'Sluit deze plek en toon landelijke tabel'}
              title={isMobileDrawer ? 'Terug naar kaart' : 'Sluit deze plek (toon landelijke tabel)'}
              className={`flex h-8 w-8 items-center justify-center rounded-lg border cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
                darkMode
                  ? 'border-slate-700 bg-slate-800 text-slate-200 hover:text-white'
                  : 'border-slate-200 bg-white text-slate-700 hover:text-slate-950'
              }`}
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Verdict pill + Unlocked-by-flex badge (WCAG AA >= 4.5:1) */}
        <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
          <span
            className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold shadow-xs"
            style={{ backgroundColor: stMeta.badgeBg, color: stMeta.badgeText }}
          >
            <span aria-hidden="true">{stMeta.symbol}</span>
            {verdictLabel}
          </span>
          {ev.unlockedByFlex && (
            <span className="inline-flex items-center gap-1 rounded-full bg-violet-500/15 px-2.5 py-0.5 text-[11px] font-bold text-violet-800 dark:text-violet-200">
              <Sparkles className="h-3 w-3" />
              Geopend door flex
            </span>
          )}
          {ev.area.plannedHomes && !isThuis && (
            <span className="rounded-full bg-sky-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-sky-800 dark:text-sky-200">
              {ev.area.plannedHomes.toLocaleString('nl-NL')} woningen
            </span>
          )}
        </div>

        <p className={`mt-2 text-xs leading-relaxed ${darkMode ? 'text-slate-300' : 'text-slate-700'}`}>
          {ev.area.description}
        </p>

        {/* Cascading Alert (niet in Thuis) */}
        {ev.isCascaded && !isThuis && (
          <div
            className={`mt-2 flex items-start gap-2 rounded-xl border p-2.5 text-xs ${
              darkMode
                ? 'border-amber-500/40 bg-amber-500/10 text-amber-100'
                : 'border-amber-300 bg-amber-50 text-amber-950'
            }`}
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-300" />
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
          {isThuis ? (
            <>
              <KpiBox
                darkMode={darkMode}
                label="Verwachting"
                value={formatThuisWaitKpi(ev)}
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

        {/* ================================================================
            1. WAT KAN HIER WÉL? (OPLOSSINGEN EERST — DIRECT BOVEN DE VOUW!)
        ================================================================ */}
        <div
          className={`rounded-xl border p-3 ${
            darkMode ? 'border-slate-800 bg-slate-900/70' : 'border-slate-200 bg-slate-50/70'
          }`}
        >
          <div className="mb-2 flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-xs font-bold">
              <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
              {plainLanguage ? 'Wat kan hier wél?' : 'Aansluit- & Flexvergelijker'}
            </span>
            <span className={`text-[11px] ${darkMode ? 'text-slate-300' : 'text-slate-600'}`}>
              Klik om te testen
            </span>
          </div>

          <div className="space-y-1.5">
            {ev.contractOptions.map((opt) => {
              const plainInfo = PLAIN_CONTRACT_TITLES[opt.type];
              const isSelectedOnMap =
                opt.type === 'vast'
                  ? !query.includeFlex
                  : query.includeFlex && query.selectedContract === opt.type;

              const badge =
                opt.feasibility === 'direct'
                  ? 'bg-emerald-700 text-white'
                  : opt.feasibility === 'met_flex'
                    ? 'bg-violet-700 text-white'
                    : 'bg-red-700 text-white';
              const text =
                opt.feasibility === 'direct'
                  ? 'Direct'
                  : opt.feasibility === 'met_flex'
                    ? 'Met flex'
                    : `~${opt.estimatedWaitYears}j`;

              return (
                <button
                  key={opt.type}
                  type="button"
                  aria-pressed={isSelectedOnMap}
                  onClick={() => onSelectContract(opt.type)}
                  className={`w-full rounded-lg border p-2.5 text-left text-xs cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 ${
                    isSelectedOnMap
                      ? darkMode
                        ? 'border-violet-400 bg-violet-950/45 ring-1 ring-violet-400/50'
                        : 'border-violet-500 bg-violet-50/90 ring-1 ring-violet-400/50'
                      : darkMode
                        ? 'border-slate-800 bg-slate-950/60 hover:border-slate-600'
                        : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/60'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold flex items-center gap-1.5 min-w-0">
                      <span className="truncate">
                        {plainLanguage ? plainInfo.title : opt.label}
                      </span>
                      {isSelectedOnMap && (
                        <span className="shrink-0 rounded bg-violet-500/20 px-1.5 py-0.5 text-[11px] font-bold text-violet-800 dark:text-violet-200">
                          Actief
                        </span>
                      )}
                    </span>
                    <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold shrink-0 ${badge}`}>
                      {text}
                    </span>
                  </div>
                  <p className={`mt-1 text-[11px] leading-snug ${darkMode ? 'text-slate-300' : 'text-slate-600'}`}>
                    {opt.summary}
                  </p>
                </button>
              );
            })}
          </div>

          {!isThuis && (
            <div className="mt-2.5 grid grid-cols-3 gap-1.5 text-center text-[11px]">
              <div className={`rounded-lg border py-1.5 px-1 ${darkMode ? 'border-slate-800 bg-slate-950' : 'border-slate-200 bg-white'}`}>
                <div className={`flex items-center justify-center gap-1 ${darkMode ? 'text-slate-300' : 'text-slate-600'}`}>
                  <Sparkles className="h-3 w-3 text-violet-600 dark:text-violet-300" />
                  <TermTip termKey="GOPACS" darkMode={darkMode} onOpenGlossary={onOpenGlossary}>
                    {plainLanguage ? 'Flex-vraag' : 'GOPACS'}
                  </TermTip>
                </div>
                <div className="font-mono-num text-xs font-bold mt-0.5">
                  {ev.area.gopacsFlexMw[ev.direction === 'afname' ? 0 : 1]} MW
                </div>
              </div>
              <div className={`rounded-lg border py-1.5 px-1 ${darkMode ? 'border-slate-800 bg-slate-950' : 'border-slate-200 bg-white'}`}>
                <div className={`flex items-center justify-center gap-1 ${darkMode ? 'text-slate-300' : 'text-slate-600'}`}>
                  <GitBranch className="h-3 w-3 text-emerald-600 dark:text-emerald-300" />
                  <TermTip termKey="Cable pooling" darkMode={darkMode} onOpenGlossary={onOpenGlossary}>
                    {plainLanguage ? 'Delen' : 'Cable pool'}
                  </TermTip>
                </div>
                <div className="font-mono-num text-xs font-bold mt-0.5">{ev.area.cablePoolingScore}/100</div>
              </div>
              <div className={`rounded-lg border py-1.5 px-1 ${darkMode ? 'border-slate-800 bg-slate-950' : 'border-slate-200 bg-white'}`}>
                <div className={`flex items-center justify-center gap-1 ${darkMode ? 'text-slate-300' : 'text-slate-600'}`}>
                  <BatteryCharging className="h-3 w-3 text-sky-600 dark:text-sky-300" />
                  <TermTip termKey="Peakshaving" darkMode={darkMode} onOpenGlossary={onOpenGlossary}>
                    Batterij
                  </TermTip>
                </div>
                <div className="font-mono-num text-xs font-bold mt-0.5">{ev.area.batterySuitabilityScore}/100</div>
              </div>
            </div>
          )}
        </div>

        {/* DIRECT ALTERNATIEF: KIJK X KM VERDEROP (prominent bij knelpunt!) */}
        {nearestFree && (
          <div
            className={`rounded-xl border p-3 ${
              darkMode
                ? 'border-emerald-500/40 bg-emerald-950/30'
                : 'border-emerald-300 bg-emerald-50/90'
            }`}
          >
            <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-800 dark:text-emerald-200">
              <Compass className="h-4 w-4" />
              Kijk {nearestFree.distanceKm} km verderop
            </div>
            <p className={`mt-1 text-xs leading-snug ${darkMode ? 'text-slate-200' : 'text-slate-800'}`}>
              In <strong>{nearestFree.evalItem.area.name}</strong> ({nearestFree.evalItem.area.operator}) is in{' '}
              {query.year} wél ruimte (<strong>{STATUS_META[nearestFree.evalItem.effectiveStatus].shortLabel}</strong>,{' '}
              {nearestFree.evalItem.bottleneckLink.peakLoadPct}% bezet).
            </p>
            <button
              type="button"
              onClick={() => onSelectArea(nearestFree.evalItem.area.id, true)}
              className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-800 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
            >
              <MapPin className="h-3.5 w-3.5" />
              Toon {nearestFree.evalItem.area.name} op de kaart
            </button>
          </div>
        )}

        {/* ================================================================
            2. SCHAKELS OP DEZE PLEK (THUIS: ALLEEN 2 LOKALE SCHAKELS STANDAARD)
        ================================================================ */}
        <div
          className={`rounded-xl border p-3 ${
            darkMode ? 'border-slate-800 bg-slate-900/70' : 'border-slate-200 bg-slate-50/70'
          }`}
        >
          <div className="mb-2 flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-xs font-bold">
              <Layers className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400" />
              {isThuis ? 'Jouw aansluiting in de wijk' : 'De 7 schakels op deze plek'}
            </span>
            <span className={`font-mono-num text-[11px] ${darkMode ? 'text-slate-300' : 'text-slate-600'}`}>
              {isThuis ? '2/2 relevant' : `${ev.activeLinksCount}/7 tellen mee`}
            </span>
          </div>

          <div className="space-y-1.5">
            {displayedLinks.map((link) => {
              const lMeta = CHAIN_LINK_META[link.id];
              const sMeta = STATUS_META[link.status];
              return (
                <div
                  key={link.id}
                  className={`rounded-lg border px-2.5 py-2 transition-opacity ${
                    !link.countsForUser
                      ? 'opacity-55'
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
                        className="rounded px-1.5 py-0.5 text-[11px] font-bold text-white shrink-0"
                        style={{ backgroundColor: lMeta.color }}
                      >
                        {lMeta.shortLabel}
                      </span>
                      <span className="truncate text-xs font-semibold">
                        {plainLanguage ? lMeta.plainLabel : link.label}
                      </span>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      {link.isConnectionPoint && (
                        <span className="rounded bg-sky-500/15 px-1.5 py-0.5 text-[11px] font-bold text-sky-800 dark:text-sky-200">
                          {isThuis ? 'Woning' : 'Aansluitpunt'}
                        </span>
                      )}
                      {link.isBottleneck && sMeta.severity >= 2 && (
                        <span className="rounded bg-red-700 px-1.5 py-0.5 text-[11px] font-bold uppercase text-white">
                          Knelpunt
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="mt-1.5 flex items-center gap-2">
                    <div className={`h-2 flex-1 overflow-hidden rounded-full ${darkMode ? 'bg-slate-800' : 'bg-slate-200'}`}>
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${Math.min(100, link.peakLoadPct)}%`,
                          backgroundColor: sMeta.color,
                        }}
                      />
                    </div>
                    <span
                      className="font-mono-num text-xs font-bold"
                      style={{ color: darkMode ? sMeta.textDark : sMeta.textLight }}
                    >
                      {link.peakLoadPct}%
                    </span>
                    {query.persona === 'expert' && (
                      <span className={`font-mono-num text-[11px] ${darkMode ? 'text-slate-300' : 'text-slate-600'}`}>
                        {link.capacityMva}{' '}
                        <TermTip termKey="MVA" darkMode={darkMode} onOpenGlossary={onOpenGlossary}>
                          MVA
                        </TermTip>
                      </span>
                    )}
                  </div>

                  {link.upgradeYear && (
                    <div className="mt-1 flex items-center gap-1 text-[11px] text-sky-800 dark:text-sky-300">
                      <Wrench className="h-3 w-3 shrink-0" />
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

          {isThuis && upperThuisLinks.length > 0 && (
            <button
              type="button"
              aria-expanded={showUpperLinksInThuis}
              onClick={() => setShowUpperLinksInThuis((v) => !v)}
              className={`mt-2 flex w-full items-center justify-between rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
                darkMode
                  ? 'border-slate-800 bg-slate-950/60 text-slate-300 hover:text-white'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <span>
                {showUpperLinksInThuis
                  ? 'Verberg de 5 hogere netvlakken'
                  : 'Toon ook de 5 hogere netvlakken (tellen niet mee)'}
              </span>
              {showUpperLinksInThuis ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
            </button>
          )}
        </div>

        {/* ================================================================
            3. 10-JAARS VOORUITBLIK STRIP ('26–'35) MET KLEUR + SYMBOOL
        ================================================================ */}
        <div
          className={`rounded-xl border p-3 ${
            darkMode ? 'border-slate-800 bg-slate-900/70' : 'border-slate-200 bg-slate-50/70'
          }`}
        >
          <div className="mb-2 flex items-center justify-between">
            <span className="text-xs font-bold">
              Vooruitblik 2026–2035{' '}
              {ev.delayYears > 0 && (
                <span className="text-[11px] text-amber-700 dark:text-amber-300">(+2j vertraagd)</span>
              )}
            </span>
            <span className={`text-[11px] ${darkMode ? 'text-slate-300' : 'text-slate-600'}`}>Klik jaar</span>
          </div>
          <div className="grid grid-cols-5 gap-1.5 sm:grid-cols-10">
            {ev.forecast.map((item) => {
              const sMeta = STATUS_META[item.status];
              const isCur = item.year === query.year;
              return (
                <button
                  key={item.year}
                  type="button"
                  aria-pressed={isCur}
                  aria-label={`Jaar ${item.year}: ${sMeta.shortLabel}${item.upgradeLabel ? `, uitbreiding ${item.upgradeLabel}` : ''}`}
                  onClick={() => onChangeYear(item.year)}
                  title={`${item.year}: ${sMeta.label}${item.upgradeLabel ? ` · Uitbreiding: ${item.upgradeLabel}` : ''}`}
                  className={`relative flex flex-col items-center rounded-lg py-1.5 transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
                    isCur ? 'ring-2 ring-sky-600 dark:ring-sky-400 scale-105' : 'opacity-90 hover:opacity-100'
                  }`}
                  style={{ backgroundColor: `${sMeta.color}22`, border: `1px solid ${sMeta.color}` }}
                >
                  <span className="font-mono-num text-[11px] font-bold">
                    ’{String(item.year).slice(2)}
                  </span>
                  <span
                    className="mt-0.5 text-[11px] font-extrabold leading-none"
                    style={{ color: darkMode ? sMeta.textDark : sMeta.textLight }}
                    aria-hidden="true"
                  >
                    {sMeta.symbol}
                  </span>
                  {item.hasUpgrade && (
                    <span
                      className="absolute -top-1 -right-1 h-2.5 w-2.5 rotate-45 rounded-[1px] bg-sky-600 border border-white dark:border-slate-950"
                      title={item.upgradeLabel}
                    />
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* ================================================================
            4. 24-UURS DAGVERLOOP (INTERACTIEF + TOETSENBORD)
        ================================================================ */}
        <LoadProfileSvg
          evaluation={ev}
          season={query.season}
          onChangeSeason={onChangeSeason}
          selectedHour={query.selectedHour}
          onSelectHour={onChangeHour}
          plainLanguage={plainLanguage}
          onOpenGlossary={onOpenGlossary}
          darkMode={darkMode}
        />
      </div>

      <DisclaimerFooter darkMode={darkMode} onOpenDataInfo={onOpenDataInfo} />
    </aside>
  );
}

function DisclaimerFooter({
  darkMode,
  onOpenDataInfo,
}: {
  darkMode: boolean;
  onOpenDataInfo: () => void;
}) {
  return (
    <div
      className={`shrink-0 flex items-center justify-between gap-2 border-t px-4 py-2 text-[11px] ${
        darkMode
          ? 'border-slate-800 bg-slate-900/70 text-slate-300'
          : 'border-slate-200 bg-slate-50 text-slate-600'
      }`}
    >
      <span className="flex items-center gap-1.5 truncate">
        <Info className="h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
        <span className="truncate">Voorbeelddata — geen officiële netdata</span>
      </span>
      <button
        type="button"
        onClick={onOpenDataInfo}
        className="shrink-0 font-semibold text-sky-700 underline decoration-dotted underline-offset-2 hover:text-sky-900 dark:text-sky-300 dark:hover:text-sky-100 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 rounded px-1"
      >
        Meer info
      </button>
    </div>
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
      <div className={`text-[11px] truncate ${darkMode ? 'text-slate-300' : 'text-slate-600'}`}>{label}</div>
      <div className="mt-0.5 font-mono-num text-xs font-extrabold truncate">{value}</div>
      {sub && (
        <div className={`text-[11px] truncate ${darkMode ? 'text-slate-300' : 'text-slate-600'}`}>
          {sub}
        </div>
      )}
    </div>
  );
}
