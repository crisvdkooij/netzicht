import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ALL_LINES,
  ALL_NODES,
  GRID_UPGRADE_PROJECTS,
  NODE_BY_ID,
  PERSONAS,
  REGION_BOOKMARKS,
  type RegionBookmark,
} from './data';
import { computeAllNodeStates, MAX_YEAR, MIN_YEAR } from './engine/capacityEngine';
import type {
  ConnectionCheckInput,
  Direction,
  GridUpgradeProject,
  PersonaId,
} from './types/grid';
import { CapacityMap } from './components/CapacityMap';
import { ControlPanel, type FilterState, type LayerToggles } from './components/ControlPanel';
import { InspectorDrawer } from './components/InspectorDrawer';
import { TimelineBar } from './components/TimelineBar';
import { TopBar } from './components/TopBar';

const DEFAULT_FILTERS: FilterState = {
  statuses: {
    available: true,
    limited: true,
    peak_flex: true,
    investigation: true,
    congested: true,
  },
  operator: 'ALL',
  cascadingOnly: false,
};

export default function App() {
  const [activePersona, setActivePersona] = useState<PersonaId>('bedrijf');
  const [direction, setDirection] = useState<Direction>(PERSONAS.bedrijf.defaultDirection);
  const [year, setYear] = useState<number>(MIN_YEAR);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [darkMode, setDarkMode] = useState<boolean>(false);

  const [panelCollapsed, setPanelCollapsed] = useState<boolean>(false);
  const [panelTab, setPanelTab] = useState<'layers' | 'check' | 'filters'>('layers');

  const [layers, setLayers] = useState<LayerToggles>({
    levels: { ...PERSONAS.bedrijf.defaultLevels },
    ...PERSONAS.bedrijf.defaultOverlays,
  });

  const [filters, setFilters] = useState<FilterState>(DEFAULT_FILTERS);

  const [connectionCheck, setConnectionCheck] = useState<ConnectionCheckInput>({
    enabled: false,
    direction: PERSONAS.bedrijf.defaultDirection,
    powerMw: PERSONAS.bedrijf.defaultPowerMw,
    profile: PERSONAS.bedrijf.defaultConnectionProfile,
    contractType: PERSONAS.bedrijf.defaultContractType,
  });

  const [selectedNodeId, setSelectedNodeId] = useState<string | null>('ls-utr-merwede');
  const [activeRegion, setActiveRegion] = useState<RegionBookmark['id']>('nl');
  const [cameraCommand, setCameraCommand] = useState<{
    center: [number, number];
    zoom: number;
    nonce: number;
  } | null>(null);

  // Sync direction inside connectionCheck
  const handleDirectionChange = useCallback((nextDir: Direction) => {
    setDirection(nextDir);
    setConnectionCheck((prev) => ({
      ...prev,
      direction: nextDir,
      contractType:
        nextDir === 'afname' && prev.contractType === 'cable_pooling'
          ? 'tdtr'
          : prev.contractType,
    }));
  }, []);

  // Switch persona preset: adapts direction, layers, overlays, and flexcheck defaults
  const handleSelectPersona = useCallback((id: PersonaId) => {
    const preset = PERSONAS[id];
    setActivePersona(id);
    setDirection(preset.defaultDirection);
    setLayers({
      levels: { ...preset.defaultLevels },
      ...preset.defaultOverlays,
    });
    setFilters(DEFAULT_FILTERS);
    setConnectionCheck((prev) => ({
      ...prev,
      direction: preset.defaultDirection,
      powerMw: preset.defaultPowerMw,
      profile: preset.defaultConnectionProfile,
      contractType: preset.defaultContractType,
    }));
    if (preset.openCheckTabByDefault) {
      setPanelTab('check');
    } else {
      setPanelTab('layers');
    }

    // Kies een passend voorbeeldstation & regio voor het verhaal van de persona
    if (id === 'thuis') {
      setSelectedNodeId('ls-utr-overvecht-noord');
      setActiveRegion('utrecht');
      setCameraCommand({ center: [52.104, 5.106], zoom: 12, nonce: Date.now() });
    } else if (id === 'opwek') {
      setSelectedNodeId('ms-flv-zeewolde');
      const flv = REGION_BOOKMARKS.find((b) => b.id === 'flevoland')!;
      setActiveRegion('flevoland');
      setCameraCommand({ center: flv.center, zoom: flv.zoom, nonce: Date.now() });
    } else if (id === 'gemeente') {
      setSelectedNodeId('ls-utr-merwede');
      const utr = REGION_BOOKMARKS.find((b) => b.id === 'utrecht')!;
      setActiveRegion('utrecht');
      setCameraCommand({ center: utr.center, zoom: utr.zoom, nonce: Date.now() });
    } else if (id === 'bedrijf') {
      setSelectedNodeId('ls-ehv-gdc-hub');
      const ehv = REGION_BOOKMARKS.find((b) => b.id === 'brainport')!;
      setActiveRegion('brainport');
      setCameraCommand({ center: ehv.center, zoom: ehv.zoom, nonce: Date.now() });
    } else {
      setSelectedNodeId('hs-breukelen');
      const nl = REGION_BOOKMARKS.find((b) => b.id === 'nl')!;
      setActiveRegion('nl');
      setCameraCommand({ center: nl.center, zoom: nl.zoom, nonce: Date.now() });
    }
  }, []);

  // Timeline animation loop
  useEffect(() => {
    if (!isPlaying) return;
    const timer = window.setInterval(() => {
      setYear((prev) => {
        if (prev >= MAX_YEAR) {
          setIsPlaying(false);
          return MIN_YEAR;
        }
        return prev + 1;
      });
    }, 1350);
    return () => window.clearInterval(timer);
  }, [isPlaying]);

  // Compute all projected & cascaded node states
  const allStates = useMemo(
    () => computeAllNodeStates(ALL_NODES, year, direction, GRID_UPGRADE_PROJECTS),
    [year, direction],
  );

  const selectedState = selectedNodeId ? allStates[selectedNodeId] ?? null : null;

  const handleSelectRegion = useCallback((bm: RegionBookmark) => {
    setActiveRegion(bm.id);
    setCameraCommand({ center: bm.center, zoom: bm.zoom, nonce: Date.now() });
    if (bm.id !== 'nl') {
      // Zorg dat LS & MS zichtbaar zijn bij inzoomen op deep-dive regio
      setLayers((prev) => ({
        ...prev,
        levels: { ...prev.levels, MS: true, LS: true },
      }));
      if (bm.id === 'utrecht') setSelectedNodeId('ls-utr-merwede');
      if (bm.id === 'brainport') setSelectedNodeId('ls-ehv-flightforum-hub');
      if (bm.id === 'flevoland') setSelectedNodeId('ls-flv-zeewolde-cluster');
    }
  }, []);

  const handleSelectNode = useCallback((nodeId: string, flyTo = false) => {
    setSelectedNodeId(nodeId);
    const node = NODE_BY_ID[nodeId];
    if (!node) return;
    // Zorg dat het netvlak van de aangeklikte node ook aan staat
    setLayers((prev) =>
      prev.levels[node.level]
        ? prev
        : { ...prev, levels: { ...prev.levels, [node.level]: true } },
    );
    if (flyTo) {
      const targetZoom =
        node.level === 'LS' ? 13 : node.level === 'MS' ? 11 : node.level === 'TS' ? 10 : 9;
      setCameraCommand({ center: node.coords, zoom: targetZoom, nonce: Date.now() });
    }
  }, []);

  const handleFlyToNode = useCallback((nodeId: string) => {
    const node = NODE_BY_ID[nodeId];
    if (!node) return;
    const targetZoom =
      node.level === 'LS' ? 13 : node.level === 'MS' ? 12 : node.level === 'TS' ? 10 : 9;
    setCameraCommand({ center: node.coords, zoom: targetZoom, nonce: Date.now() });
  }, []);

  const handleFocusUpgrade = useCallback((upg: GridUpgradeProject) => {
    setCameraCommand({ center: upg.coords, zoom: 11, nonce: Date.now() });
    const primary = upg.targetNodeIds[0];
    if (primary) setSelectedNodeId(primary);
  }, []);

  return (
    <div className={`flex h-screen w-screen flex-col overflow-hidden ${darkMode ? 'dark bg-slate-950' : 'bg-slate-100'}`}>
      <TopBar
        activePersona={activePersona}
        onSelectPersona={handleSelectPersona}
        direction={direction}
        onChangeDirection={handleDirectionChange}
        activeRegion={activeRegion}
        onSelectRegion={handleSelectRegion}
        darkMode={darkMode}
        onToggleDarkMode={() => setDarkMode((d) => !d)}
      />

      <main className="relative flex flex-1 min-h-0 overflow-hidden">
        {/* Left Control Panel */}
        <ControlPanel
          collapsed={panelCollapsed}
          onToggleCollapsed={() => setPanelCollapsed((c) => !c)}
          activeTab={panelTab}
          onChangeTab={setPanelTab}
          activePersona={activePersona}
          direction={direction}
          year={year}
          allStates={allStates}
          layers={layers}
          onChangeLayers={setLayers}
          filters={filters}
          onChangeFilters={setFilters}
          connectionCheck={connectionCheck}
          onChangeConnectionCheck={setConnectionCheck}
          onSelectNode={handleSelectNode}
          darkMode={darkMode}
        />

        {/* Center Interactive Map + Floating Timeline */}
        <div className="relative flex flex-1 min-w-0">
          <CapacityMap
            allStates={allStates}
            lines={ALL_LINES}
            year={year}
            activePersona={activePersona}
            selectedNodeId={selectedNodeId}
            onSelectNode={handleSelectNode}
            layers={layers}
            filters={filters}
            connectionCheck={connectionCheck}
            onDisableConnectionCheck={() =>
              setConnectionCheck((prev) => ({ ...prev, enabled: false }))
            }
            cameraCommand={cameraCommand}
            onSelectRegion={handleSelectRegion}
            darkMode={darkMode}
          />

          {/* Floating Bottom Timeline */}
          <div className="pointer-events-none absolute right-4 bottom-3 left-4 z-[400] flex justify-center">
            <TimelineBar
              year={year}
              onChangeYear={(y) => {
                setIsPlaying(false);
                setYear(y);
              }}
              isPlaying={isPlaying}
              onTogglePlay={() => setIsPlaying((p) => !p)}
              upgrades={GRID_UPGRADE_PROJECTS}
              onFocusUpgrade={handleFocusUpgrade}
              darkMode={darkMode}
            />
          </div>
        </div>

        {/* Right Station / Chain Inspector Drawer */}
        <InspectorDrawer
          state={selectedState}
          allStates={allStates}
          activePersona={activePersona}
          connectionCheck={connectionCheck}
          onSelectNode={handleSelectNode}
          onClose={() => setSelectedNodeId(null)}
          onFlyToNode={handleFlyToNode}
          darkMode={darkMode}
        />
      </main>
    </div>
  );
}
