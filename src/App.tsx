import { useCallback, useEffect, useMemo, useState } from 'react';
import { FileText, Map as MapIcon, SlidersHorizontal } from 'lucide-react';
import { PERSONA_META } from './data/meta';
import { AREA_BY_ID, KOPPELSTATIONS, SERVICE_AREAS } from './data/nlGridData';
import { evaluateAllAreas, MAX_YEAR, MIN_YEAR } from './engine/gridEngine';
import { downloadLocationReport } from './engine/reportExport';
import { parseFromHash, serializeToHash } from './engine/urlState';
import type { AreaEvaluation, ContractOptionType, PersonaId, UserQueryState } from './types/vnext';
import { HelpModal, type HelpTab } from './components/HelpModal';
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

type MobilePane = 'map' | 'filters' | 'details';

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
  const [hasUserPickedArea, setHasUserPickedArea] = useState<boolean>(false);
  const [darkMode, setDarkMode] = useState<boolean>(initial.darkMode);
  const [plainLanguage, setPlainLanguage] = useState<boolean>(initial.plainLanguage);
  const [helpOpen, setHelpOpen] = useState<boolean>(false);
  const [helpSearch, setHelpSearch] = useState<string>('');
  const [helpTab, setHelpTab] = useState<HelpTab>('glossary');
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(false);
  const [mobilePane, setMobilePane] = useState<MobilePane>('map');
  const [shareStatus, setShareStatus] = useState<'idle' | 'copied' | 'error'>('idle');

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

  const handleSelectPersona = useCallback(
    (persona: PersonaId) => {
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

      // Pas standaard kaartlagen aan op de gekozen persona; behoud gebruikerslocatie (F4)
      if (persona === 'thuis') {
        setOverlays((o) => ({
          ...o,
          hvLines: false,
          koppelStations: false,
          queueBubbles: false,
          upgrades: false,
        }));
        if (!hasUserPickedArea) setSelectedAreaId('utr-merwede');
      } else if (persona === 'regio') {
        setOverlays((o) => ({
          ...o,
          hvLines: false,
          koppelStations: false,
          queueBubbles: true,
          upgrades: true,
        }));
        if (!hasUserPickedArea) setSelectedAreaId('utr-amersfoort');
      } else if (persona === 'opwek') {
        setOverlays((o) => ({ ...o, hvLines: true, koppelStations: true, upgrades: true }));
        if (!hasUserPickedArea) setSelectedAreaId('flv-zeewolde');
      } else if (persona === 'bedrijf') {
        setOverlays((o) => ({ ...o, hvLines: true, koppelStations: true, queueBubbles: false }));
        if (!hasUserPickedArea) setSelectedAreaId('brb-eindhoven-noord');
      } else {
        setOverlays((o) => ({ ...o, hvLines: true, koppelStations: true, upgrades: true }));
      }
    },
    [hasUserPickedArea],
  );

  const handleSelectArea = useCallback((areaId: string, flyTo = false) => {
    setHasUserPickedArea(true);
    setSelectedAreaId(areaId);
    const area = AREA_BY_ID[areaId];
    if (flyTo && area) {
      setCameraTarget({ center: area.coords, zoom: 11, nonce: Date.now() });
    }
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      setMobilePane('details');
    }
  }, []);

  const handleSelectContract = useCallback((contract: ContractOptionType) => {
    if (contract === 'vast') {
      setQuery((prev) => ({ ...prev, includeFlex: false }));
    } else {
      setQuery((prev) => ({ ...prev, includeFlex: true, selectedContract: contract }));
    }
  }, []);

  const handleCopyShareLink = useCallback(async () => {
    const fullUrl = window.location.href;
    try {
      if (!navigator.clipboard?.writeText) {
        throw new Error('Clipboard API niet beschikbaar');
      }
      await navigator.clipboard.writeText(fullUrl);
      setShareStatus('copied');
    } catch {
      setShareStatus('error');
    }
    window.setTimeout(() => setShareStatus('idle'), 2600);
  }, []);

  const evaluations = useMemo(() => evaluateAllAreas(query), [query]);
  const selectedEval = selectedAreaId ? evaluations[selectedAreaId] ?? null : null;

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
    setHelpTab('glossary');
    setHelpSearch(termKey);
    setHelpOpen(true);
  }, []);

  const handleOpenDataInfo = useCallback(() => {
    setHelpSearch('');
    setHelpTab('data');
    setHelpOpen(true);
  }, []);

  const handleToggleColorblind = useCallback(() => {
    setOverlays((prev) => ({ ...prev, colorblindPatterns: !prev.colorblindPatterns }));
  }, []);

  return (
    <div
      className={`flex h-dvh w-screen flex-col overflow-hidden ${
        darkMode ? 'dark bg-slate-950' : 'bg-slate-100'
      }`}
    >
      <TopBar
        persona={query.persona}
        selectedAreaId={selectedAreaId}
        onSelectPersona={handleSelectPersona}
        onSelectArea={handleSelectArea}
        onOpenHelp={() => {
          setHelpSearch('');
          setHelpTab('glossary');
          setHelpOpen(true);
        }}
        onOpenDataInfo={handleOpenDataInfo}
        onCopyShareLink={handleCopyShareLink}
        shareStatus={shareStatus}
        darkMode={darkMode}
        onToggleDarkMode={() => setDarkMode((d) => !d)}
      />

      <main className="relative flex flex-1 min-h-0 overflow-hidden">
        {/* Desktop LeftSidebar (>= lg) */}
        <div className="hidden lg:flex h-full shrink-0 z-10">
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
        </div>

        {/* Full-bleed Map + TimelineDock — isolate houdt Leaflet z-index (400..1000) binnen de kaart */}
        <div className="relative isolate z-0 flex flex-1 min-w-0 min-h-0">
          <HybridMap
            evaluations={evaluations}
            query={query}
            overlays={overlays}
            onToggleColorblind={handleToggleColorblind}
            plainLanguage={plainLanguage}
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

        {/* Desktop RightPanel (>= lg) */}
        <div className="hidden lg:flex h-full shrink-0 z-10">
          <RightPanel
            selectedEval={selectedEval}
            evaluations={evaluations}
            query={query}
            plainLanguage={plainLanguage}
            onOpenGlossary={handleOpenGlossary}
            onOpenDataInfo={handleOpenDataInfo}
            onSelectArea={handleSelectArea}
            onCloseArea={() => setSelectedAreaId(null)}
            onSelectContract={handleSelectContract}
            onChangeYear={(y) => {
              setIsPlayingYears(false);
              handlePatchQuery({ year: y });
            }}
            onChangeSeason={(s) => handlePatchQuery({ season: s })}
            onChangeHour={(h) => {
              setIsPlayingHours(false);
              handlePatchQuery({ selectedHour: h });
            }}
            onDownloadReport={handleDownloadReport}
            darkMode={darkMode}
          />
        </div>

        {/* Mobiel & Tablet Slide-over Drawers (< lg) — wederzijds exclusief, kaart blijft daarachter intact */}
        {mobilePane === 'filters' && (
          <div className="lg:hidden absolute inset-0 z-40 flex">
            <div className="h-full w-full max-w-md shadow-2xl">
              <LeftSidebar
                collapsed={false}
                isMobileDrawer
                onToggleCollapsed={() => setMobilePane('map')}
                onCloseMobile={() => setMobilePane('map')}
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
            </div>
            <button
              type="button"
              aria-label="Sluit instellingenpaneel"
              onClick={() => setMobilePane('map')}
              className="hidden sm:block flex-1 bg-slate-950/40 backdrop-blur-[1px]"
            />
          </div>
        )}

        {mobilePane === 'details' && (
          <div className="lg:hidden absolute inset-0 z-40 flex justify-end">
            <button
              type="button"
              aria-label="Sluit detailpaneel"
              onClick={() => setMobilePane('map')}
              className="hidden sm:block flex-1 bg-slate-950/40 backdrop-blur-[1px]"
            />
            <div className="h-full w-full max-w-md shadow-2xl">
              <RightPanel
                selectedEval={selectedEval}
                evaluations={evaluations}
                query={query}
                plainLanguage={plainLanguage}
                isMobileDrawer
                onCloseMobile={() => setMobilePane('map')}
                onOpenGlossary={handleOpenGlossary}
                onOpenDataInfo={handleOpenDataInfo}
                onSelectArea={handleSelectArea}
                onCloseArea={() => setSelectedAreaId(null)}
                onSelectContract={handleSelectContract}
                onChangeYear={(y) => {
                  setIsPlayingYears(false);
                  handlePatchQuery({ year: y });
                }}
                onChangeSeason={(s) => handlePatchQuery({ season: s })}
                onChangeHour={(h) => {
                  setIsPlayingHours(false);
                  handlePatchQuery({ selectedHour: h });
                }}
                onDownloadReport={handleDownloadReport}
                darkMode={darkMode}
              />
            </div>
          </div>
        )}
      </main>

      {/* Mobiele & Tablet onderste navigatiebalk (< lg) met >= 44px aanraakdoelen */}
      <nav
        aria-label="Schakel tussen kaart, instellingen en details"
        className={`lg:hidden z-40 grid h-14 shrink-0 grid-cols-3 border-t ${
          darkMode
            ? 'border-slate-800 bg-slate-950 text-slate-200'
            : 'border-slate-200 bg-white text-slate-800'
        }`}
      >
        <button
          type="button"
          aria-pressed={mobilePane === 'map'}
          onClick={() => setMobilePane('map')}
          className={`flex flex-col items-center justify-center gap-0.5 text-xs font-semibold cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-sky-500 ${
            mobilePane === 'map'
              ? 'text-sky-700 dark:text-sky-300 bg-sky-500/10'
              : darkMode
                ? 'text-slate-300'
                : 'text-slate-600'
          }`}
        >
          <MapIcon className="h-4 w-4" aria-hidden="true" />
          <span>Kaart</span>
        </button>

        <button
          type="button"
          aria-pressed={mobilePane === 'filters'}
          onClick={() => setMobilePane(mobilePane === 'filters' ? 'map' : 'filters')}
          className={`flex flex-col items-center justify-center gap-0.5 text-xs font-semibold cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-sky-500 ${
            mobilePane === 'filters'
              ? 'text-sky-700 dark:text-sky-300 bg-sky-500/10'
              : darkMode
                ? 'text-slate-300'
                : 'text-slate-600'
          }`}
        >
          <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
          <span>Instellen</span>
        </button>

        <button
          type="button"
          aria-pressed={mobilePane === 'details'}
          onClick={() => setMobilePane(mobilePane === 'details' ? 'map' : 'details')}
          className={`flex flex-col items-center justify-center gap-0.5 text-xs font-semibold cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-sky-500 ${
            mobilePane === 'details'
              ? 'text-sky-700 dark:text-sky-300 bg-sky-500/10'
              : darkMode
                ? 'text-slate-300'
                : 'text-slate-600'
          }`}
        >
          <FileText className="h-4 w-4" aria-hidden="true" />
          <span className="truncate max-w-[110px]">
            {selectedEval ? selectedEval.area.name.split(' & ')[0] : 'Overzicht'}
          </span>
        </button>
      </nav>

      <HelpModal
        open={helpOpen}
        initialSearch={helpSearch}
        initialTab={helpTab}
        onClose={() => setHelpOpen(false)}
        plainLanguage={plainLanguage}
        onTogglePlainLanguage={setPlainLanguage}
        darkMode={darkMode}
      />
    </div>
  );
}
