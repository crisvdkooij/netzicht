import { useCallback, useEffect, useMemo, useState } from 'react';
import { PERSONA_META } from './data/meta';
import { AREA_BY_ID, KOPPELSTATIONS, SERVICE_AREAS } from './data/nlGridData';
import { evaluateAllAreas, MAX_YEAR, MIN_YEAR } from './engine/gridEngine';
import { downloadLocationReport } from './engine/reportExport';
import { parseFromHash, serializeToHash } from './engine/urlState';
import type { AreaEvaluation, PersonaId, UserQueryState } from './types/vnext';
import { HelpModal } from './components/HelpModal';
import { HybridMap, type CameraTarget } from './components/HybridMap';
import { LeftSidebar, type MapOverlayFlags } from './components/LeftSidebar';
import { RightPanel } from './components/RightPanel';
import { TimelineDock } from './components/TimelineDock';
import { TopBar } from './components/TopBar';

const DEFAULT_QUERY: UserQueryState = {
  persona: 'bedrijf',
  direction: 'afname',
  powerMw: 2.0,
  includeFlex: false,
  selectedContract: 'tdtr',
  thuisOption: 'warmtepomp',
  opwekAsset: 'zonnepark',
  regioTarget: 'bedrijventerrein',
  expertConnectionLink: 'ms',
  focusTier: 'chain',
  colorMode: 'status',
  year: MIN_YEAR,
  delayYears: 0,
  season: 'winter',
  selectedHour: null,
};

export default function App() {
  const initial = useMemo(
    () =>
      parseFromHash(window.location.hash, {
        query: DEFAULT_QUERY,
        selectedAreaId: 'utr-merwede',
        darkMode: false,
        plainLanguage: true,
      }),
    [],
  );

  const [query, setQuery] = useState<UserQueryState>(initial.query);
  const [selectedAreaId, setSelectedAreaId] = useState<string | null>(initial.selectedAreaId);
  const [darkMode, setDarkMode] = useState<boolean>(initial.darkMode);
  const [plainLanguage, setPlainLanguage] = useState<boolean>(initial.plainLanguage);
  const [helpOpen, setHelpOpen] = useState<boolean>(false);
  const [helpSearch, setHelpSearch] = useState<string>('');
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(false);
  const [copiedLink, setCopiedLink] = useState<boolean>(false);

  const [isPlayingYears, setIsPlayingYears] = useState<boolean>(false);
  const [isPlayingHours, setIsPlayingHours] = useState<boolean>(false);
  const [cameraTarget, setCameraTarget] = useState<CameraTarget | null>(null);

  const [overlays, setOverlays] = useState<MapOverlayFlags>({
    hvLines: true,
    koppelStations: true,
    cascadingHatch: true,
    upgrades: true,
    queueBubbles: false,
    placeNames: true,
    colorblindPatterns: false,
  });

  // Synchroniseer volledige state naar deelbare URL-hash
  useEffect(() => {
    const nextHash = serializeToHash({ query, selectedAreaId, darkMode, plainLanguage });
    if (window.location.hash !== nextHash) {
      window.history.replaceState(null, '', nextHash);
    }
  }, [query, selectedAreaId, darkMode, plainLanguage]);

  // Jaar-animatie (2026..2035)
  useEffect(() => {
    if (!isPlayingYears) return;
    const id = window.setInterval(() => {
      setQuery((prev) => {
        if (prev.year >= MAX_YEAR) {
          setIsPlayingYears(false);
          return { ...prev, year: MIN_YEAR };
        }
        return { ...prev, year: prev.year + 1 };
      });
    }, 1250);
    return () => window.clearInterval(id);
  }, [isPlayingYears]);

  // 24-uurs animatie (00:00..23:00)
  useEffect(() => {
    if (!isPlayingHours) return;
    const id = window.setInterval(() => {
      setQuery((prev) => {
        const nextHour = prev.selectedHour === null ? 0 : (prev.selectedHour + 1) % 24;
        return { ...prev, selectedHour: nextHour };
      });
    }, 550);
    return () => window.clearInterval(id);
  }, [isPlayingHours]);

  const handlePatchQuery = useCallback((patch: Partial<UserQueryState>) => {
    setQuery((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleSelectPersona = useCallback((persona: PersonaId) => {
    setIsPlayingHours(false);
    setPlainLanguage(persona !== 'expert');
    const meta = PERSONA_META[persona];
    setQuery((prev) => ({
      ...prev,
      persona,
      direction: meta.defaultDirection,
      focusTier: meta.defaultFocusTier,
      colorMode: meta.defaultColorMode,
      season: persona === 'opwek' ? 'summer' : 'winter',
      selectedHour: meta.defaultColorMode === 'hourly_load' ? 18 : null,
      powerMw:
        persona === 'thuis'
          ? 0.004
          : persona === 'opwek'
            ? 15
            : persona === 'bedrijf'
              ? 2.0
              : prev.powerMw,
    }));

    // Pas standaard kaartlagen aan op de gekozen persona
    if (persona === 'thuis') {
      setOverlays((o) => ({
        ...o,
        hvLines: false,
        koppelStations: false,
        queueBubbles: false,
        upgrades: false,
      }));
      setSelectedAreaId('utr-merwede');
    } else if (persona === 'regio') {
      setOverlays((o) => ({
        ...o,
        hvLines: false,
        koppelStations: false,
        queueBubbles: true,
        upgrades: true,
      }));
      setSelectedAreaId('utr-amersfoort');
    } else if (persona === 'opwek') {
      setOverlays((o) => ({ ...o, hvLines: true, koppelStations: true, upgrades: true }));
      setSelectedAreaId('flv-zeewolde');
    } else if (persona === 'bedrijf') {
      setOverlays((o) => ({ ...o, hvLines: true, koppelStations: true, queueBubbles: false }));
      setSelectedAreaId('brb-eindhoven-noord');
    } else {
      setOverlays((o) => ({ ...o, hvLines: true, koppelStations: true, upgrades: true }));
    }
  }, []);

  const handleSelectArea = useCallback((areaId: string, flyTo = false) => {
    setSelectedAreaId(areaId);
    const area = AREA_BY_ID[areaId];
    if (flyTo && area) {
      setCameraTarget({ center: area.coords, zoom: 11, nonce: Date.now() });
    }
  }, []);

  const handleCopyShareLink = useCallback(() => {
    const fullUrl = window.location.href;
    navigator.clipboard?.writeText(fullUrl).catch(() => {});
    setCopiedLink(true);
    window.setTimeout(() => setCopiedLink(false), 2000);
  }, []);

  const evaluations = useMemo(() => evaluateAllAreas(query), [query]);
  const selectedEval = selectedAreaId ? evaluations[selectedAreaId] ?? null : null;

  // Tel opgeleverde uitbreidingen (incl. vertraging)
  const { upgradesCompletedCount, totalUpgradesCount } = useMemo(() => {
    const allYears: number[] = [];
    for (const kp of KOPPELSTATIONS) {
      if (kp.ehsUpgradeYear) allYears.push(kp.ehsUpgradeYear + query.delayYears);
    }
    for (const area of SERVICE_AREAS) {
      if (area.upgrade) allYears.push(area.upgrade.year + query.delayYears);
    }
    return {
      totalUpgradesCount: allYears.length,
      upgradesCompletedCount: allYears.filter((y) => y <= query.year).length,
    };
  }, [query.year, query.delayYears]);

  const handleDownloadReport = useCallback(
    (ev: AreaEvaluation) => {
      downloadLocationReport(ev, query, window.location.href);
    },
    [query],
  );

  const handleOpenGlossary = useCallback((termKey: string) => {
    setHelpSearch(termKey);
    setHelpOpen(true);
  }, []);

  return (
    <div
      className={`flex h-screen w-screen flex-col overflow-hidden ${
        darkMode ? 'dark bg-slate-950' : 'bg-slate-100'
      }`}
    >
      <TopBar
        persona={query.persona}
        onSelectPersona={handleSelectPersona}
        onSelectArea={handleSelectArea}
        onOpenHelp={() => {
          setHelpSearch('');
          setHelpOpen(true);
        }}
        onCopyShareLink={handleCopyShareLink}
        copiedLink={copiedLink}
        darkMode={darkMode}
        onToggleDarkMode={() => setDarkMode((d) => !d)}
      />

      <main className="relative flex flex-1 min-h-0 overflow-hidden">
        <LeftSidebar
          collapsed={sidebarCollapsed}
          onToggleCollapsed={() => setSidebarCollapsed((c) => !c)}
          query={query}
          onChangeQuery={handlePatchQuery}
          evaluations={evaluations}
          overlays={overlays}
          onChangeOverlays={setOverlays}
          plainLanguage={plainLanguage}
          onChangePlainLanguage={setPlainLanguage}
          onOpenGlossary={handleOpenGlossary}
          darkMode={darkMode}
        />

        <div className="relative flex flex-1 min-w-0">
          <HybridMap
            evaluations={evaluations}
            query={query}
            overlays={overlays}
            selectedAreaId={selectedAreaId}
            onSelectArea={handleSelectArea}
            cameraTarget={cameraTarget}
            darkMode={darkMode}
          />

          <TimelineDock
            year={query.year}
            onChangeYear={(y) => {
              setIsPlayingYears(false);
              handlePatchQuery({ year: y });
            }}
            isPlayingYears={isPlayingYears}
            onTogglePlayYears={() => setIsPlayingYears((p) => !p)}
            delayYears={query.delayYears}
            onChangeDelay={(d) => handlePatchQuery({ delayYears: d })}
            colorMode={query.colorMode}
            selectedHour={query.selectedHour}
            onChangeHour={(h) => {
              setIsPlayingHours(false);
              handlePatchQuery({ selectedHour: h });
            }}
            isPlayingHours={isPlayingHours}
            onTogglePlayHours={() => setIsPlayingHours((p) => !p)}
            season={query.season}
            onChangeSeason={(s) => handlePatchQuery({ season: s })}
            upgradesCompletedCount={upgradesCompletedCount}
            totalUpgradesCount={totalUpgradesCount}
            darkMode={darkMode}
          />
        </div>

        <RightPanel
          selectedEval={selectedEval}
          evaluations={evaluations}
          query={query}
          plainLanguage={plainLanguage}
          onOpenGlossary={handleOpenGlossary}
          onSelectArea={handleSelectArea}
          onCloseArea={() => setSelectedAreaId(null)}
          onChangeYear={(y) => {
            setIsPlayingYears(false);
            handlePatchQuery({ year: y });
          }}
          onChangeSeason={(s) => handlePatchQuery({ season: s })}
          onDownloadReport={handleDownloadReport}
          darkMode={darkMode}
        />
      </main>

      <HelpModal
        open={helpOpen}
        initialSearch={helpSearch}
        onClose={() => setHelpOpen(false)}
        plainLanguage={plainLanguage}
        onTogglePlainLanguage={setPlainLanguage}
        darkMode={darkMode}
      />
    </div>
  );
}
