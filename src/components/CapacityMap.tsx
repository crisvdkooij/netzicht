import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { ChevronDown, ChevronUp, Info, MapPin, Sparkles, X } from 'lucide-react';
import { CONTEXT_OVERLAY_ITEMS, GRID_UPGRADE_PROJECTS } from '../data/upgradesAndContext';
import { LEVEL_META, PERSONAS, REGION_BOOKMARKS, STATUS_META, type RegionBookmark } from '../data/personas';
import { CONTRACT_LABELS, getSelectedContractEvaluation } from '../engine/capacityEngine';
import type {
  CapacityStatus,
  ConnectionCheckInput,
  EffectiveNodeState,
  GridLine,
  PersonaId,
} from '../types/grid';
import type { FilterState, LayerToggles } from './ControlPanel';

interface CameraCommand {
  center: [number, number];
  zoom: number;
  nonce: number;
}

interface CapacityMapProps {
  allStates: Record<string, EffectiveNodeState>;
  lines: GridLine[];
  year: number;
  activePersona: PersonaId;
  selectedNodeId: string | null;
  onSelectNode: (nodeId: string, flyTo?: boolean) => void;
  layers: LayerToggles;
  filters: FilterState;
  connectionCheck: ConnectionCheckInput;
  onDisableConnectionCheck: () => void;
  cameraCommand: CameraCommand | null;
  onSelectRegion: (bm: RegionBookmark) => void;
  darkMode: boolean;
}

const OSM_TILES = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';

function ensureHatchPatterns(map: L.Map, darkMode: boolean) {
  const pane = map.getPanes().overlayPane;
  const svg = pane?.querySelector('svg');
  if (!svg) return;

  let defs = svg.querySelector('defs#grid-hatch-defs');
  if (!defs) {
    defs = document.createElementNS('http://www.w3.org/2000/svg', 'defs');
    defs.setAttribute('id', 'grid-hatch-defs');
    svg.insertBefore(defs, svg.firstChild);
  }

  const statuses: CapacityStatus[] = [
    'available',
    'limited',
    'peak_flex',
    'investigation',
    'congested',
  ];

  defs.innerHTML = statuses
    .map((st) => {
      const col = darkMode ? STATUS_META[st].fillDark : STATUS_META[st].fillLight;
      const stripeCol = darkMode ? 'rgba(15, 23, 42, 0.72)' : 'rgba(255, 255, 255, 0.72)';
      return `
        <pattern id="hatch-${st}" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="8" height="8" fill="${col}" fill-opacity="0.34" />
          <line x1="0" y1="0" x2="0" y2="8" stroke="${stripeCol}" stroke-width="3" />
        </pattern>
      `;
    })
    .join('');
}

export function CapacityMap({
  allStates,
  lines,
  year,
  activePersona,
  selectedNodeId,
  onSelectNode,
  layers,
  filters,
  connectionCheck,
  onDisableConnectionCheck,
  cameraCommand,
  onSelectRegion,
  darkMode,
}: CapacityMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const layerGroupsRef = useRef<{
    lines: L.LayerGroup;
    ms: L.LayerGroup;
    ls: L.LayerGroup;
    ts: L.LayerGroup;
    hs: L.LayerGroup;
    upgrades: L.LayerGroup;
    context: L.LayerGroup;
    highlight: L.LayerGroup;
  } | null>(null);

  const [zoom, setZoom] = useState<number>(8);
  const [legendOpen, setLegendOpen] = useState<boolean>(true);

  // Initialize Leaflet Map once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [52.18, 5.29],
      zoom: 8,
      minZoom: 7,
      maxZoom: 15,
      zoomControl: false,
      preferCanvas: false, // SVG renderer zodat diagonal hatch patterns scherp werken
    });

    L.control.zoom({ position: 'bottomright' }).addTo(map);

    const tiles = L.tileLayer(OSM_TILES, {
      attribution: '&copy; OpenStreetMap bijdragers',
      maxZoom: 19,
    }).addTo(map);

    tileLayerRef.current = tiles;

    layerGroupsRef.current = {
      lines: L.layerGroup().addTo(map),
      ms: L.layerGroup().addTo(map),
      ls: L.layerGroup().addTo(map),
      ts: L.layerGroup().addTo(map),
      hs: L.layerGroup().addTo(map),
      upgrades: L.layerGroup().addTo(map),
      context: L.layerGroup().addTo(map),
      highlight: L.layerGroup().addTo(map),
    };

    map.on('zoomend', () => {
      setZoom(map.getZoom());
    });

    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      layerGroupsRef.current = null;
      tileLayerRef.current = null;
    };
  }, []);

  // Toggle dark-mode CSS filter on map basemap
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const container = map.getContainer();
    if (darkMode) {
      container.classList.add('map-dark');
    } else {
      container.classList.remove('map-dark');
    }
  }, [darkMode]);

  // Handle imperative camera flyTo requests
  useEffect(() => {
    if (!cameraCommand || !mapRef.current) return;
    mapRef.current.flyTo(cameraCommand.center, cameraCommand.zoom, {
      duration: 0.75,
      easeLinearity: 0.25,
    });
  }, [cameraCommand]);

  // Render all map layers whenever data, filters, year, zoom, or theme changes
  useEffect(() => {
    const map = mapRef.current;
    const groups = layerGroupsRef.current;
    if (!map || !groups) return;

    Object.values(groups).forEach((g) => g.clearLayers());

    const nodeMatchesFilter = (st: EffectiveNodeState) => {
      if (!filters.statuses[st.effectiveStatus]) return false;
      if (filters.operator !== 'ALL' && st.node.operator !== filters.operator) return false;
      if (filters.cascadingOnly && !st.isCascaded) return false;
      return true;
    };

    const getDisplayColor = (st: EffectiveNodeState): string => {
      if (connectionCheck.enabled && (st.node.level === 'MS' || st.node.level === 'LS')) {
        const ev = getSelectedContractEvaluation(st, connectionCheck);
        if (ev.feasibility === 'direct') return '#16a34a';
        if (ev.feasibility === 'met_flex') return '#7c3aed';
        return '#dc2626';
      }
      return darkMode
        ? STATUS_META[st.effectiveStatus].fillDark
        : STATUS_META[st.effectiveStatus].fillLight;
    };

    const buildTooltipHtml = (st: EffectiveNodeState) => {
      const effMeta = STATUS_META[st.effectiveStatus];
      const lvlMeta = LEVEL_META[st.node.level];
      const checkRow =
        connectionCheck.enabled && (st.node.level === 'MS' || st.node.level === 'LS')
          ? (() => {
              const ev = getSelectedContractEvaluation(st, connectionCheck);
              const lbl =
                ev.feasibility === 'direct'
                  ? '✅ Direct mogelijk'
                  : ev.feasibility === 'met_flex'
                    ? '⚡ Mogelijk met flex'
                    : `⏳ Wachtrij (~${ev.estimatedWaitYears}j)`;
              return `<div style="margin-top:4px;padding-top:4px;border-top:1px solid rgba(148,163,184,0.25);font-weight:600;color:#38bdf8">${CONTRACT_LABELS[connectionCheck.contractType]} (${connectionCheck.powerMw < 0.5 ? `${Math.round(connectionCheck.powerMw * 1000)} kW` : `${connectionCheck.powerMw} MW`}): ${lbl}</div>`;
            })()
          : '';

      const cascadeRow = st.isCascaded
        ? `<div style="margin-top:3px;color:#fbbf24;font-weight:600">↑ Beperkt door ${st.bottleneckNode.level} ${st.bottleneckNode.name} (${st.bottleneckMetrics.peakLoadPct}%)</div>`
        : '';

      return `
        <div style="min-width:190px">
          <div style="display:flex;align-items:center;gap:6px;margin-bottom:3px">
            <span style="background:${lvlMeta.color};color:#fff;padding:1px 5px;border-radius:4px;font-size:10px;font-weight:700">${st.node.level} ${st.node.voltageKv}kV</span>
            <span style="color:#94a3b8;font-size:10px">${st.node.operator}</span>
          </div>
          <div style="font-weight:700;font-size:12px;margin-bottom:3px">${st.node.name}</div>
          <div style="display:flex;align-items:center;gap:6px;font-size:11px">
            <span style="width:8px;height:8px;border-radius:99px;background:${effMeta.color};display:inline-block"></span>
            <span>${effMeta.label}</span>
          </div>
          <div style="margin-top:3px;color:#cbd5e1;font-size:11px">
            Lokaal: <strong>${st.local.peakLoadPct}%</strong> (${st.local.allocatedMva}/${st.local.firmCapacityMva} MVA) • TDTR: <strong>${st.local.tdtrAvailableMw} MW</strong>
          </div>
          ${cascadeRow}
          ${checkRow}
        </div>
      `;
    };

    // 1. GRID LINES (HS, TS, MS)
    if (layers.lines) {
      for (const line of lines) {
        const from = allStates[line.fromId];
        const to = allStates[line.toId];
        if (!from || !to) continue;
        if (!layers.levels[line.level]) continue;
        // Toon MS-ringen pas vanaf zoom 10
        if (line.level === 'MS' && zoom < 10) continue;
        if (line.level === 'TS' && zoom < 8) continue;

        const isFuture = Boolean(line.plannedYear && line.plannedYear > year);
        const weight = line.voltageKv >= 380 ? 3.2 : line.voltageKv >= 150 ? 2.2 : line.level === 'TS' ? 1.8 : 1.4;
        const baseColor =
          line.level === 'HS'
            ? isFuture
              ? '#38bdf8'
              : darkMode
                ? '#38bdf8'
                : '#0284c7'
            : line.level === 'TS'
              ? darkMode
                ? '#2dd4bf'
                : '#0d9488'
              : darkMode
                ? '#818cf8'
                : '#6366f1';

        const poly = L.polyline([from.node.coords, to.node.coords], {
          color: baseColor,
          weight,
          opacity: isFuture ? 0.55 : line.level === 'HS' ? 0.65 : 0.5,
          dashArray: isFuture ? '6 6' : line.level === 'MS' ? '3 4' : undefined,
        });
        poly.bindTooltip(
          `<strong>${line.name}</strong><br/>${line.voltageKv} kV${isFuture ? ` • Gepland in ${line.plannedYear}` : ''}`,
          { className: 'grid-tooltip', sticky: true },
        );
        poly.addTo(groups.lines);
      }
    }

    // 2. MS POLYGONS (20/10 kV)
    if (layers.levels.MS) {
      for (const st of Object.values(allStates)) {
        if (st.node.level !== 'MS' || !st.node.polygon) continue;
        if (!nodeMatchesFilter(st)) continue;

        const isSelected = st.node.id === selectedNodeId;
        const color = getDisplayColor(st);
        const useHatch = layers.cascadingHatch && st.isCascaded && !connectionCheck.enabled;

        const polygon = L.polygon(st.node.polygon, {
          color: isSelected ? '#0284c7' : color,
          weight: isSelected ? 3 : 1.8,
          fillColor: color,
          fillOpacity: useHatch ? 0.85 : isSelected ? 0.42 : 0.28,
          dashArray: st.isCascaded ? '4 3' : undefined,
        });

        polygon.on('add', () => {
          ensureHatchPatterns(map, darkMode);
          if (useHatch) {
            const el = polygon.getElement();
            if (el) {
              el.setAttribute('fill', `url(#hatch-${st.effectiveStatus})`);
            }
          }
        });

        polygon.on('click', () => onSelectNode(st.node.id, false));
        polygon.bindTooltip(buildTooltipHtml(st), {
          className: 'grid-tooltip',
          sticky: true,
        });
        polygon.addTo(groups.ms);

        // Compact badge in center of MS polygon (shows cascading ↑HS/TS or load %)
        if (zoom >= 9 || st.isCascaded || isSelected) {
          const badgeHtml = st.isCascaded && !connectionCheck.enabled
            ? `<div style="display:inline-flex;align-items:center;gap:3px;padding:1px 5px;border-radius:999px;background:${darkMode ? 'rgba(15,23,42,0.9)' : 'rgba(255,255,255,0.92)'};border:1.5px solid ${color};color:${darkMode ? '#f8fafc' : '#0f172a'};font-size:9px;font-weight:700;white-space:nowrap;box-shadow:0 2px 6px rgba(0,0,0,0.18)">
                <span style="color:#d97706">↑${st.bottleneckNode.level}</span>
                <span>${st.local.peakLoadPct}%</span>
              </div>`
            : zoom >= 10
              ? `<div style="padding:1px 5px;border-radius:6px;background:${darkMode ? 'rgba(15,23,42,0.85)' : 'rgba(255,255,255,0.88)'};border:1px solid ${color};color:${darkMode ? '#e2e8f0' : '#0f172a'};font-size:9px;font-weight:700;white-space:nowrap">
                  MS ${st.local.peakLoadPct}%
                </div>`
              : '';

          if (badgeHtml) {
            const badge = L.marker(st.node.coords, {
              icon: L.divIcon({
                className: '',
                html: `<div style="transform:translate(-50%,-50%);pointer-events:auto;cursor:pointer">${badgeHtml}</div>`,
                iconSize: [0, 0],
              }),
            });
            badge.on('click', () => onSelectNode(st.node.id, false));
            badge.addTo(groups.ms);
          }
        }
      }
    }

    // 3. LS POLYGONS & WIJKTRAFO MARKERS (0,4 kV — deep-dive regio's)
    if (layers.levels.LS) {
      for (const st of Object.values(allStates)) {
        if (st.node.level !== 'LS' || !st.node.polygon) continue;
        if (!nodeMatchesFilter(st)) continue;

        const isSelected = st.node.id === selectedNodeId;
        const color = getDisplayColor(st);
        const useHatch = layers.cascadingHatch && st.isCascaded && !connectionCheck.enabled;

        const poly = L.polygon(st.node.polygon, {
          color: isSelected ? '#ec4899' : color,
          weight: isSelected ? 3 : 2,
          fillColor: color,
          fillOpacity: useHatch ? 0.9 : 0.42,
        });

        poly.on('add', () => {
          ensureHatchPatterns(map, darkMode);
          if (useHatch) {
            const el = poly.getElement();
            if (el) {
              el.setAttribute('fill', `url(#hatch-${st.effectiveStatus})`);
            }
          }
        });

        poly.on('click', () => onSelectNode(st.node.id, false));
        poly.bindTooltip(buildTooltipHtml(st), {
          className: 'grid-tooltip',
          sticky: true,
        });
        poly.addTo(groups.ls);

        // LS Wijktrafo marker
        const showLabel = zoom >= 11;
        const lsMarker = L.marker(st.node.coords, {
          icon: L.divIcon({
            className: '',
            html: showLabel
              ? `<div style="transform:translate(-50%,-50%);display:inline-flex;align-items:center;gap:4px;padding:2px 6px;border-radius:999px;background:${darkMode ? '#0f172a' : '#ffffff'};border:2px solid ${color};color:${darkMode ? '#f8fafc' : '#0f172a'};font-size:10px;font-weight:700;white-space:nowrap;box-shadow:0 2px 8px rgba(0,0,0,0.22);cursor:pointer">
                  <span style="width:7px;height:7px;border-radius:999px;background:#ec4899;display:inline-block"></span>
                  <span>${st.node.name.replace('LS ', '').replace(' (0,4 kV)', '')}</span>
                  ${st.isCascaded ? `<span style="color:#d97706">↑${st.bottleneckNode.level}</span>` : ''}
                </div>`
              : `<div style="transform:translate(-50%,-50%);width:10px;height:10px;border-radius:999px;background:#ec4899;border:2px solid #ffffff;box-shadow:0 1px 4px rgba(0,0,0,0.35);cursor:pointer"></div>`,
            iconSize: [0, 0],
          }),
        });
        lsMarker.on('click', () => onSelectNode(st.node.id, false));
        lsMarker.bindTooltip(buildTooltipHtml(st), { className: 'grid-tooltip' });
        lsMarker.addTo(groups.ls);
      }
    }

    // 4. TS / OS MARKERS (50 / 25 kV)
    if (layers.levels.TS) {
      for (const st of Object.values(allStates)) {
        if (st.node.level !== 'TS') continue;
        if (!nodeMatchesFilter(st)) continue;

        const isSelected = st.node.id === selectedNodeId;
        const color = STATUS_META[st.effectiveStatus].color;

        const marker = L.marker(st.node.coords, {
          icon: L.divIcon({
            className: '',
            html: `
              <div style="transform:translate(-50%,-50%);display:flex;flex-direction:column;align-items:center;cursor:pointer">
                <div style="width:${isSelected ? 18 : 14}px;height:${isSelected ? 18 : 14}px;transform:rotate(45deg);background:${color};border:2.5px solid ${darkMode ? '#0f172a' : '#ffffff'};border-radius:3px;box-shadow:0 2px 8px rgba(0,0,0,0.3)"></div>
                ${
                  zoom >= 9 || isSelected
                    ? `<span style="margin-top:3px;padding:1px 5px;border-radius:5px;background:${darkMode ? 'rgba(15,23,42,0.9)' : 'rgba(255,255,255,0.92)'};border:1px solid ${darkMode ? '#334155' : '#cbd5e1'};color:${darkMode ? '#f1f5f9' : '#0f172a'};font-size:9px;font-weight:700;white-space:nowrap">${st.node.code} • ${st.local.peakLoadPct}%</span>`
                    : ''
                }
              </div>
            `,
            iconSize: [0, 0],
          }),
        });

        marker.on('click', () => onSelectNode(st.node.id, false));
        marker.bindTooltip(buildTooltipHtml(st), { className: 'grid-tooltip' });
        marker.addTo(groups.ts);
      }
    }

    // 5. HS MARKERS (380 / 220 / 150 kV)
    if (layers.levels.HS) {
      for (const st of Object.values(allStates)) {
        if (st.node.level !== 'HS') continue;
        if (!nodeMatchesFilter(st)) continue;

        const isSelected = st.node.id === selectedNodeId;
        const color = STATUS_META[st.effectiveStatus].color;

        const marker = L.marker(st.node.coords, {
          icon: L.divIcon({
            className: '',
            html: `
              <div style="transform:translate(-50%,-50%);display:flex;align-items:center;gap:4px;padding:3px 7px;border-radius:999px;background:${darkMode ? 'rgba(15,23,42,0.95)' : 'rgba(255,255,255,0.96)'};border:2.5px solid ${color};box-shadow:0 3px 12px rgba(15,23,42,${isSelected ? '0.45' : '0.24'});cursor:pointer;white-space:nowrap;${isSelected ? 'outline:3px solid rgba(14,165,233,0.45);' : ''}">
                <span style="width:9px;height:9px;border-radius:999px;background:${color};display:inline-block;flex-shrink:0"></span>
                <span style="font-size:10px;font-weight:800;color:${darkMode ? '#f8fafc' : '#0f172a'}">${st.node.code}</span>
                <span style="font-size:9px;font-weight:700;color:${color}">${st.local.peakLoadPct}%</span>
              </div>
            `,
            iconSize: [0, 0],
          }),
        });

        marker.on('click', () => onSelectNode(st.node.id, false));
        marker.bindTooltip(buildTooltipHtml(st), { className: 'grid-tooltip' });
        marker.addTo(groups.hs);
      }
    }

    // 6. PLANNED UPGRADE PROJECTS LAYER
    if (layers.upgrades) {
      for (const upg of GRID_UPGRADE_PROJECTS) {
        const done = upg.completionYear <= year;
        const marker = L.marker(upg.coords, {
          icon: L.divIcon({
            className: '',
            html: `
              <div style="transform:translate(-50%,-50%);display:inline-flex;align-items:center;gap:3px;padding:2px 6px;border-radius:7px;background:${done ? '#059669' : '#0284c7'};color:#ffffff;font-size:9px;font-weight:700;border:1.5px solid #ffffff;box-shadow:0 2px 8px rgba(0,0,0,0.28);white-space:nowrap;cursor:pointer">
                <span>${done ? '✓' : '⚡'}</span>
                <span>${upg.completionYear}</span>
              </div>
            `,
            iconSize: [0, 0],
          }),
        });

        marker.bindTooltip(
          `<div><strong>${upg.name}</strong><br/><span style="color:#38bdf8">${done ? `Gereed sinds ${upg.completionYear}` : `Gepland in ${upg.completionYear}`} • +${upg.addedCapacityMva} MVA (€${upg.investmentMeur}M)</span><br/><span style="color:#cbd5e1">${upg.description}</span></div>`,
          { className: 'grid-tooltip' },
        );
        marker.on('click', () => {
          const primaryId = upg.targetNodeIds[0];
          if (primaryId) onSelectNode(primaryId, false);
        });
        marker.addTo(groups.upgrades);
      }
    }

    // 7. PERSONA CONTEXT ITEMS (Woningbouw, Energiehubs, Cable pooling, Batterij)
    if (layers.contextItems) {
      const allowedTypes = PERSONAS[activePersona].highlightedContextTypes;
      for (const item of CONTEXT_OVERLAY_ITEMS) {
        if (!allowedTypes.includes(item.type)) continue;
        // Toon context-pins vooral bij dieper zoomen of als relevant
        if (zoom < 9 && item.region) continue;

        const badgeColor =
          item.type === 'woningbouw'
            ? '#0284c7'
            : item.type === 'energiehub'
              ? '#7c3aed'
              : item.type === 'cable_pooling'
                ? '#059669'
                : '#d97706';
        const iconChar =
          item.type === 'woningbouw'
            ? '🏘'
            : item.type === 'energiehub'
              ? '⚡'
              : item.type === 'cable_pooling'
                ? '🔀'
                : '🔋';

        const marker = L.marker(item.coords, {
          icon: L.divIcon({
            className: '',
            html: `
              <div style="transform:translate(-50%,-165%);display:inline-flex;align-items:center;gap:4px;padding:2px 7px;border-radius:8px;background:${darkMode ? '#0f172a' : '#ffffff'};border:1.5px solid ${badgeColor};color:${darkMode ? '#f8fafc' : '#0f172a'};font-size:10px;font-weight:700;white-space:nowrap;box-shadow:0 3px 10px rgba(0,0,0,0.22);cursor:pointer">
                <span>${iconChar}</span>
                <span>${item.metricLabel}</span>
              </div>
            `,
            iconSize: [0, 0],
          }),
        });
        marker.bindTooltip(
          `<strong>${item.name}</strong><br/><span style="color:#38bdf8">${item.metricLabel}</span><br/><span style="color:#cbd5e1">${item.description}</span>`,
          { className: 'grid-tooltip' },
        );
        marker.on('click', () => onSelectNode(item.linkedNodeId, false));
        marker.addTo(groups.context);
      }
    }

    // 8. SELECTED CHAIN HIGHLIGHT PATH ON MAP (HS -> TS -> MS -> LS)
    if (selectedNodeId && allStates[selectedNodeId]) {
      const sel = allStates[selectedNodeId];
      if (sel.ancestorChain.length > 1) {
        const coords = sel.ancestorChain.map((c) => c.node.coords);
        L.polyline(coords, {
          color: '#38bdf8',
          weight: 5,
          opacity: 0.9,
          dashArray: '8 6',
        }).addTo(groups.highlight);
      }

      // Pulse ring on selected node
      L.marker(sel.node.coords, {
        interactive: false,
        icon: L.divIcon({
          className: '',
          html: `<div class="node-pulse-ring" style="transform:translate(-50%,-50%);width:34px;height:34px;border-radius:999px;border:3px solid #0ea5e9;pointer-events:none"></div>`,
          iconSize: [0, 0],
        }),
      }).addTo(groups.highlight);

      // Bottleneck beacon if cascaded
      if (sel.isCascaded) {
        L.marker(sel.bottleneckNode.coords, {
          interactive: false,
          icon: L.divIcon({
            className: '',
            html: `<div class="node-pulse-ring" style="transform:translate(-50%,-50%);width:42px;height:42px;border-radius:999px;border:3px solid #ef4444;pointer-events:none"></div>`,
            iconSize: [0, 0],
          }),
        }).addTo(groups.highlight);
      }
    }

    // Zorg dat patterns aanwezig zijn na het tekenen
    ensureHatchPatterns(map, darkMode);
  }, [
    allStates,
    lines,
    year,
    activePersona,
    selectedNodeId,
    layers,
    filters,
    connectionCheck,
    zoom,
    darkMode,
    onSelectNode,
  ]);

  const zoomTierLabel =
    zoom >= 11
      ? 'Wijk- & LS-detail (0,4 kV)'
      : zoom >= 9
        ? 'Regionaal (TS + MS)'
        : 'Landelijk (HS/TS/MS)';

  return (
    <div className="relative h-full w-full flex-1 overflow-hidden">
      <div ref={containerRef} className="h-full w-full" />

      {/* Top-center Floating Status / Flexcheck Pill */}
      <div className="pointer-events-none absolute top-3 left-1/2 z-[400] flex max-w-[95%] -translate-x-1/2 flex-col items-center gap-1.5">
        {connectionCheck.enabled && (
          <div className="pointer-events-auto flex items-center gap-2 rounded-full border border-sky-400/50 bg-slate-950/92 px-3 py-1 text-[11px] text-white shadow-lg backdrop-blur-md whitespace-nowrap">
            <Sparkles className="h-3.5 w-3.5 shrink-0 text-sky-400" />
            <span>
              <strong>Flexcheck:</strong>{' '}
              {connectionCheck.powerMw < 0.5
                ? `${Math.round(connectionCheck.powerMw * 1000)} kW`
                : `${connectionCheck.powerMw} MW`}{' '}
              • {CONTRACT_LABELS[connectionCheck.contractType]}
            </span>
            <span className="hidden xl:inline-flex items-center gap-1.5 text-[10px] text-slate-300">
              <span className="inline-block h-2 w-2 rounded-full bg-emerald-500" />Direct
              <span className="inline-block h-2 w-2 rounded-full bg-violet-500" />Flex
              <span className="inline-block h-2 w-2 rounded-full bg-red-500" />Vol
            </span>
            <button
              type="button"
              onClick={onDisableConnectionCheck}
              className="ml-0.5 rounded-full bg-slate-800 p-0.5 text-slate-300 hover:bg-slate-700 hover:text-white cursor-pointer"
              title="Schakel flexcheck-overlay uit"
            >
              <X className="h-3 w-3" />
            </button>
          </div>
        )}

        <div
          className={`pointer-events-auto flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-medium shadow-md backdrop-blur-md whitespace-nowrap ${
            darkMode
              ? 'border-slate-700/80 bg-slate-950/88 text-slate-200'
              : 'border-slate-200/90 bg-white/94 text-slate-700'
          }`}
        >
          <span className="h-2 w-2 shrink-0 rounded-full bg-sky-500" />
          <span>{zoomTierLabel}</span>
          {zoom < 11 && (
            <>
              <span className="opacity-40">•</span>
              {REGION_BOOKMARKS.filter((r) => r.id !== 'nl').map((bm) => (
                <button
                  key={bm.id}
                  type="button"
                  onClick={() => onSelectRegion(bm)}
                  className="inline-flex items-center gap-0.5 rounded-full bg-sky-500/15 px-2 py-0.5 text-[10px] font-semibold text-sky-600 hover:bg-sky-500/25 dark:text-sky-300 cursor-pointer"
                >
                  <MapPin className="h-2.5 w-2.5" />
                  {bm.label}
                </button>
              ))}
            </>
          )}
        </div>
      </div>

      {/* Bottom-left Collapsible Legend */}
      <div className="pointer-events-auto absolute bottom-32 left-3 z-[400] max-w-[250px]">
        <div
          className={`rounded-xl border shadow-lg backdrop-blur-md transition-colors ${
            darkMode
              ? 'border-slate-700/80 bg-slate-950/90 text-slate-100'
              : 'border-slate-200/90 bg-white/94 text-slate-900'
          }`}
        >
          <button
            type="button"
            onClick={() => setLegendOpen((v) => !v)}
            className="flex w-full items-center justify-between gap-2 px-3 py-2 text-xs font-semibold cursor-pointer"
          >
            <span className="flex items-center gap-1.5">
              <Info className="h-3.5 w-3.5 text-sky-500" />
              Legenda (5 statussen + keten)
            </span>
            {legendOpen ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronUp className="h-3.5 w-3.5" />}
          </button>

          {legendOpen && (
            <div
              className={`space-y-1.5 border-t px-3 py-2.5 text-[11px] ${
                darkMode ? 'border-slate-800' : 'border-slate-200/80'
              }`}
            >
              {(
                ['available', 'limited', 'peak_flex', 'investigation', 'congested'] as CapacityStatus[]
              ).map((st) => (
                <div key={st} className="flex items-center gap-2">
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: STATUS_META[st].color }}
                  />
                  <span className="leading-tight">{STATUS_META[st].label}</span>
                </div>
              ))}

              <div
                className={`mt-2 border-t pt-2 space-y-1.5 ${
                  darkMode ? 'border-slate-800' : 'border-slate-200/80'
                }`}
              >
                <div className="flex items-center gap-2">
                  <span
                    className="h-3 w-4 shrink-0 rounded-xs border border-red-500"
                    style={{
                      backgroundImage:
                        'repeating-linear-gradient(45deg, rgba(239,68,68,0.45), rgba(239,68,68,0.45) 3px, transparent 3px, transparent 6px)',
                    }}
                  />
                  <span className="leading-tight">
                    <strong>Gearceerd + ↑HS/TS:</strong> doorwerking hoger netvlak
                  </span>
                </div>
                <div className="flex items-center gap-2 text-[10px] opacity-80">
                  <span className="font-bold text-sky-500">● HS</span>
                  <span className="font-bold text-teal-500">◆ TS</span>
                  <span className="font-bold text-indigo-500">⬡ MS</span>
                  <span className="font-bold text-pink-500">● LS 0,4kV</span>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
