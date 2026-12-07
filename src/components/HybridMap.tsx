import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { ChevronDown, ChevronUp, Info, RotateCcw } from 'lucide-react';
import {
  BOTTLENECK_COLORS,
  CHAIN_LINK_META,
  COLOR_MODE_LABELS,
  HOURLY_BUCKETS,
  QUEUE_BUCKETS,
  STATUS_META,
  YEAR_FREE_BUCKETS,
} from '../data/meta';
import { HV_LINES, KOPPELSTATIONS, KOPPEL_BY_ID } from '../data/nlGridData';
import type {
  AreaEvaluation,
  CapacityStatus,
  UserQueryState,
} from '../types/vnext';
import type { MapOverlayFlags } from './LeftSidebar';

export interface CameraTarget {
  center: [number, number];
  zoom: number;
  nonce: number;
}

interface HybridMapProps {
  evaluations: Record<string, AreaEvaluation>;
  query: UserQueryState;
  overlays: MapOverlayFlags;
  selectedAreaId: string | null;
  onSelectArea: (areaId: string, flyTo?: boolean) => void;
  cameraTarget: CameraTarget | null;
  darkMode: boolean;
}

const OSM_TILES = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';

function getAreaBucketAndColor(
  ev: AreaEvaluation,
  query: UserQueryState,
  darkMode: boolean,
): { bucketId: string; color: string; label: string } {
  if (query.colorMode === 'status') {
    const st = ev.effectiveStatus;
    const meta = STATUS_META[st];
    return {
      bucketId: st,
      color: darkMode ? meta.fillDark : meta.fillLight,
      label: query.persona === 'thuis' ? meta.thuisLabel : meta.label,
    };
  }

  if (query.colorMode === 'bottleneck') {
    const sev = STATUS_META[ev.bottleneckLink.status].severity;
    if (sev <= 1) {
      return { bucketId: 'none', ...BOTTLENECK_COLORS.none };
    }
    const tier = CHAIN_LINK_META[ev.bottleneckLink.id].tierGroup;
    return { bucketId: tier, ...BOTTLENECK_COLORS[tier] };
  }

  if (query.colorMode === 'year_free') {
    const y = ev.yearWithSpace;
    const b =
      y !== null && y <= query.year
        ? YEAR_FREE_BUCKETS[0]
        : y !== null && y <= 2028
          ? YEAR_FREE_BUCKETS[1]
          : y !== null && y <= 2030
            ? YEAR_FREE_BUCKETS[2]
            : y !== null && y <= 2032
              ? YEAR_FREE_BUCKETS[3]
              : y !== null && y <= 2035
                ? YEAR_FREE_BUCKETS[4]
                : YEAR_FREE_BUCKETS[5];
    return { bucketId: b.id, color: b.color, label: b.label };
  }

  if (query.colorMode === 'queue') {
    const q = ev.totalQueueMw;
    const b =
      q <= 0
        ? QUEUE_BUCKETS[0]
        : q < 20
          ? QUEUE_BUCKETS[1]
          : q < 50
            ? QUEUE_BUCKETS[2]
            : q < 100
              ? QUEUE_BUCKETS[3]
              : q < 200
                ? QUEUE_BUCKETS[4]
                : QUEUE_BUCKETS[5];
    return { bucketId: b.id, color: b.color, label: b.label };
  }

  // hourly_load
  const pct = ev.mapHourLoadPct;
  const b =
    pct < 50
      ? HOURLY_BUCKETS[0]
      : pct < 70
        ? HOURLY_BUCKETS[1]
        : pct < 85
          ? HOURLY_BUCKETS[2]
          : pct <= 100
            ? HOURLY_BUCKETS[3]
            : HOURLY_BUCKETS[4];
  return { bucketId: b.id, color: b.color, label: `${pct}% (${b.label})` };
}

function ensureSvgPatterns(map: L.Map, darkMode: boolean) {
  const svg = map.getPanes().overlayPane?.querySelector('svg');
  if (!svg) return;

  let defs = svg.querySelector('defs#vnext-patterns');
  if (!defs) {
    defs = document.createElementNS('http://www.w3.org/2000/svg', 'defs');
    defs.setAttribute('id', 'vnext-patterns');
    svg.insertBefore(defs, svg.firstChild);
  }

  const stripeStroke = darkMode ? 'rgba(15,23,42,0.72)' : 'rgba(255,255,255,0.75)';
  const statuses: CapacityStatus[] = [
    'available',
    'limited',
    'peak_flex',
    'investigation',
    'congested',
  ];

  // 1) Cascading hatch patterns per status
  const cascadePatterns = statuses.map((st) => {
    const col = darkMode ? STATUS_META[st].fillDark : STATUS_META[st].fillLight;
    return `
      <pattern id="casc-${st}" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
        <rect width="9" height="9" fill="${col}" fill-opacity="0.52" />
        <line x1="0" y1="0" x2="0" y2="9" stroke="${stripeStroke}" stroke-width="2.6" />
      </pattern>
    `;
  });

  // 2) Distinct colorblind geometric patterns per status
  const cbPatterns = [
    `<pattern id="cb-available" width="10" height="10" patternUnits="userSpaceOnUse"><rect width="10" height="10" fill="#10b981" fill-opacity="0.45"/><circle cx="5" cy="5" r="1.4" fill="${stripeStroke}"/></pattern>`,
    `<pattern id="cb-limited" width="8" height="8" patternUnits="userSpaceOnUse"><rect width="8" height="8" fill="#eab308" fill-opacity="0.48"/><line x1="0" y1="4" x2="8" y2="4" stroke="${stripeStroke}" stroke-width="1.8"/></pattern>`,
    `<pattern id="cb-peak_flex" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="8" height="8" fill="#8b5cf6" fill-opacity="0.52"/><line x1="0" y1="0" x2="0" y2="8" stroke="${stripeStroke}" stroke-width="2.2"/></pattern>`,
    `<pattern id="cb-investigation" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(-45)"><rect width="8" height="8" fill="#f97316" fill-opacity="0.52"/><line x1="0" y1="0" x2="0" y2="8" stroke="${stripeStroke}" stroke-width="2.2"/></pattern>`,
    `<pattern id="cb-congested" width="8" height="8" patternUnits="userSpaceOnUse"><rect width="8" height="8" fill="#ef4444" fill-opacity="0.55"/><path d="M0 0L8 8M8 0L0 8" stroke="${stripeStroke}" stroke-width="1.5"/></pattern>`,
  ];

  defs.innerHTML = [...cascadePatterns, ...cbPatterns].join('');
}

export function HybridMap({
  evaluations,
  query,
  overlays,
  selectedAreaId,
  onSelectArea,
  cameraTarget,
  darkMode,
}: HybridMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const groupsRef = useRef<{
    voronoi: L.LayerGroup;
    lines: L.LayerGroup;
    koppels: L.LayerGroup;
    extras: L.LayerGroup;
    route: L.LayerGroup;
  } | null>(null);

  const [zoom, setZoom] = useState(8);
  const [legendOpen, setLegendOpen] = useState(true);
  const [activeLegendFilter, setActiveLegendFilter] = useState<string | null>(null);

  // Reset legend filter when switching colorMode
  useEffect(() => {
    setActiveLegendFilter(null);
  }, [query.colorMode]);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [52.16, 5.29],
      zoom: 8,
      minZoom: 7,
      maxZoom: 14,
      zoomControl: false,
      preferCanvas: false,
    });

    L.control.zoom({ position: 'bottomright' }).addTo(map);

    L.tileLayer(OSM_TILES, {
      attribution: '&copy; OpenStreetMap · Synthetische netdata',
      maxZoom: 19,
    }).addTo(map);

    groupsRef.current = {
      voronoi: L.layerGroup().addTo(map),
      lines: L.layerGroup().addTo(map),
      koppels: L.layerGroup().addTo(map),
      extras: L.layerGroup().addTo(map),
      route: L.layerGroup().addTo(map),
    };

    map.on('zoomend', () => setZoom(map.getZoom()));
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      groupsRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    map.getContainer().classList.toggle('map-dark', darkMode);
  }, [darkMode]);

  useEffect(() => {
    if (!cameraTarget || !mapRef.current) return;
    mapRef.current.flyTo(cameraTarget.center, cameraTarget.zoom, {
      duration: 0.7,
      easeLinearity: 0.25,
    });
  }, [cameraTarget]);

  // Render all map layers
  useEffect(() => {
    const map = mapRef.current;
    const groups = groupsRef.current;
    if (!map || !groups) return;

    Object.values(groups).forEach((g) => g.clearLayers());

    // Adaptieve transparantie: strakke choropleth uitgezoomd, echte straten zichtbaar bij inzoomen!
    const baseFillOpacity = zoom >= 11 ? 0.34 : zoom >= 10 ? 0.44 : 0.62;

    // 1. AANEENGESLOTEN VORONOI-VLAKKEN
    for (const ev of Object.values(evaluations)) {
      if (ev.area.polygon.length < 3) continue;
      const { bucketId, color, label } = getAreaBucketAndColor(ev, query, darkMode);
      const isSelected = ev.area.id === selectedAreaId;
      const isDimmedByLegend = activeLegendFilter !== null && activeLegendFilter !== bucketId;

      const useColorblind = overlays.colorblindPatterns && query.colorMode === 'status';
      const useCascade =
        !useColorblind &&
        overlays.cascadingHatch &&
        query.colorMode === 'status' &&
        ev.isCascaded &&
        !ev.unlockedByFlex;

      const poly = L.polygon(ev.area.polygon, {
        color: isSelected
          ? '#ffffff'
          : darkMode
            ? 'rgba(15, 23, 42, 0.75)'
            : 'rgba(255, 255, 255, 0.85)',
        weight: isSelected ? 3.2 : 1.1,
        fillColor: color,
        fillOpacity: isDimmedByLegend
          ? 0.08
          : useColorblind || useCascade
            ? zoom >= 11
              ? 0.62
              : 0.88
            : isSelected
              ? Math.min(0.8, baseFillOpacity + 0.14)
              : baseFillOpacity,
      });

      poly.on('add', () => {
        ensureSvgPatterns(map, darkMode);
        const el = poly.getElement();
        if (!el || isDimmedByLegend) return;
        if (useColorblind) {
          el.setAttribute('fill', `url(#cb-${ev.effectiveStatus})`);
        } else if (useCascade) {
          el.setAttribute('fill', `url(#casc-${ev.effectiveStatus})`);
        }
      });

      poly.on('click', () => onSelectArea(ev.area.id, false));

      const cascadeLine = ev.isCascaded
        ? `<div style="margin-top:3px;color:#fbbf24;font-weight:600">↑ Knelpunt hogerop: ${ev.bottleneckLink.label} (${ev.bottleneckLink.peakLoadPct}%)</div>`
        : '';
      const flexLine = ev.unlockedByFlex
        ? `<div style="margin-top:3px;color:#c4b5fd;font-weight:600">⚡ Geopend door flex-contract</div>`
        : '';

      poly.bindTooltip(
        `<div style="min-width:190px">
          <div style="font-weight:800;font-size:12px">${ev.area.name}</div>
          <div style="color:#94a3b8;font-size:10px;margin-bottom:4px">${ev.area.stationName} · ${ev.area.operator}</div>
          <div style="display:flex;align-items:center;gap:6px;font-size:11px;font-weight:600">
            <span style="width:8px;height:8px;border-radius:99px;background:${color};display:inline-block"></span>
            <span>${label}</span>
          </div>
          <div style="margin-top:3px;font-size:11px;color:#cbd5e1">
            Belasting: <strong>${ev.bottleneckLink.peakLoadPct}%</strong> · Wachtrij: <strong>${ev.totalQueueMw} MW</strong> · Ruimte: <strong>${ev.yearWithSpace === 2026 ? 'Nu' : ev.yearWithSpace ?? '>2035'}</strong>
          </div>
          ${cascadeLine}
          ${flexLine}
        </div>`,
        { className: 'vnext-tooltip', sticky: true },
      );

      poly.addTo(groups.voronoi);

      // Plaatsnaam label (subtiel)
      if (overlays.placeNames && (zoom >= 9 || isSelected)) {
        const shortName = ev.area.name.split(' & ')[0].split(' ')[0];
        const lbl = L.marker(ev.area.coords, {
          interactive: false,
          icon: L.divIcon({
            className: '',
            html: `<div style="transform:translate(-50%,-50%);font-size:${isSelected ? 11 : 10}px;font-weight:${isSelected ? 800 : 600};color:${darkMode ? '#f8fafc' : '#0f172a'};text-shadow:${darkMode ? '0 1px 3px rgba(0,0,0,0.95)' : '0 1px 3px rgba(255,255,255,0.95)'};white-space:nowrap;pointer-events:none;opacity:${isDimmedByLegend ? 0.2 : 0.92}">${shortName}</div>`,
            iconSize: [0, 0],
          }),
        });
        lbl.addTo(groups.extras);
      }

      // Wachtrij-bollen
      if (overlays.queueBubbles && ev.totalQueueMw > 0 && !isDimmedByLegend) {
        const radius = Math.max(5, Math.min(18, Math.sqrt(ev.totalQueueMw) * 1.4));
        L.circleMarker(ev.area.coords, {
          radius,
          color: '#dc2626',
          weight: 1.5,
          fillColor: '#ef4444',
          fillOpacity: 0.28,
          interactive: false,
        }).addTo(groups.extras);
      }

      // Geplande uitbreiding diamant met jaartal
      const upgLink = ev.links.find((l) => l.countsForUser && l.upgradeYear);
      if (overlays.upgrades && upgLink?.upgradeYear && !isDimmedByLegend) {
        const done = upgLink.upgradeCompleted;
        const yrShort = `’${String(upgLink.upgradeYear).slice(2)}`;
        const upgMarker = L.marker([ev.area.coords[0] + 0.025, ev.area.coords[1] + 0.035], {
          icon: L.divIcon({
            className: '',
            html: `<div style="transform:translate(-50%,-50%);padding:1px 4px;border-radius:4px;background:${done ? '#059669' : '#0284c7'};color:#fff;font-size:9px;font-weight:800;border:1px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,0.3);cursor:pointer">${done ? '✓' : '◆'}${yrShort}</div>`,
            iconSize: [0, 0],
          }),
        });
        upgMarker.on('click', () => onSelectArea(ev.area.id, false));
        upgMarker.bindTooltip(
          `<strong>${upgLink.upgradeName ?? 'Netuitbreiding'}</strong><br/>${done ? 'Gereed sinds' : 'Gepland in'} ${upgLink.upgradeYear}${query.delayYears > 0 ? ' (incl. +2j vertraging)' : ''}`,
          { className: 'vnext-tooltip' },
        );
        upgMarker.addTo(groups.extras);
      }
    }

    // 2. HOOGSPANNINGSLIJNEN (380/220 kV)
    if (overlays.hvLines) {
      for (const line of HV_LINES) {
        const from = KOPPEL_BY_ID[line.fromId];
        const to = KOPPEL_BY_ID[line.toId];
        if (!from || !to) continue;
        const plannedEffYear = line.plannedYear ? line.plannedYear + query.delayYears : undefined;
        const isFuture = Boolean(plannedEffYear && plannedEffYear > query.year);

        L.polyline([from.coords, to.coords], {
          color: darkMode ? '#38bdf8' : '#0369a1',
          weight: line.voltageKv === 380 ? 2.4 : 1.6,
          opacity: isFuture ? 0.45 : 0.65,
          dashArray: isFuture ? '5 5' : undefined,
          interactive: false,
        }).addTo(groups.lines);
      }
    }

    // 3. TENNET KOPPELSTATIONS
    if (overlays.koppelStations) {
      for (const kp of KOPPELSTATIONS) {
        const marker = L.marker(kp.coords, {
          icon: L.divIcon({
            className: '',
            html: `<div style="transform:translate(-50%,-50%);width:11px;height:11px;background:#0284c7;border:2px solid #ffffff;border-radius:2px;box-shadow:0 2px 6px rgba(0,0,0,0.4);cursor:pointer"></div>`,
            iconSize: [0, 0],
          }),
        });
        marker.bindTooltip(
          `<strong>${kp.name}</strong> (${kp.code})<br/>TenneT ${kp.voltageKv} kV koppelstation · ${kp.ehsCapacityMva} MVA`,
          { className: 'vnext-tooltip' },
        );
        const linked = Object.values(evaluations).find((e) => e.area.koppelId === kp.id);
        if (linked) marker.on('click', () => onSelectArea(linked.area.id, false));
        marker.addTo(groups.koppels);
      }
    }

    // 4. ROUTE NAAR HET LANDELIJKE NET (geselecteerde plek -> koppelstation)
    if (selectedAreaId && evaluations[selectedAreaId]) {
      const sel = evaluations[selectedAreaId];
      L.polyline([sel.area.coords, sel.koppel.coords], {
        color: '#38bdf8',
        weight: 4,
        opacity: 0.95,
        dashArray: '7 5',
        interactive: false,
      }).addTo(groups.route);

      L.circleMarker(sel.area.coords, {
        radius: 7,
        color: '#ffffff',
        weight: 2.5,
        fillColor: '#0284c7',
        fillOpacity: 1,
        interactive: false,
      }).addTo(groups.route);
    }

    ensureSvgPatterns(map, darkMode);
  }, [
    evaluations,
    query,
    overlays,
    selectedAreaId,
    zoom,
    darkMode,
    activeLegendFilter,
    onSelectArea,
  ]);

  // Bouw dynamische klikbare legenda op basis van actieve kleurmodus
  const evalList = Object.values(evaluations);
  const totalCount = evalList.length || 1;
  const bucketCounts: Record<string, number> = {};
  for (const ev of evalList) {
    const { bucketId } = getAreaBucketAndColor(ev, query, darkMode);
    bucketCounts[bucketId] = (bucketCounts[bucketId] ?? 0) + 1;
  }

  const legendItems: Array<{ id: string; label: string; color: string }> =
    query.colorMode === 'status'
      ? (['available', 'limited', 'peak_flex', 'investigation', 'congested'] as CapacityStatus[]).map(
          (st) => ({
            id: st,
            label: query.persona === 'thuis' ? STATUS_META[st].thuisLabel : STATUS_META[st].label,
            color: STATUS_META[st].color,
          }),
        )
      : query.colorMode === 'bottleneck'
        ? (['none', 'ehs', 'hs', 'ms', 'ls'] as const).map((k) => ({
            id: k,
            label: BOTTLENECK_COLORS[k].label,
            color: BOTTLENECK_COLORS[k].color,
          }))
        : query.colorMode === 'year_free'
          ? YEAR_FREE_BUCKETS.map((b) => ({ id: b.id, label: b.label, color: b.color }))
          : query.colorMode === 'queue'
            ? QUEUE_BUCKETS.map((b) => ({ id: b.id, label: b.label, color: b.color }))
            : HOURLY_BUCKETS.map((b) => ({ id: b.id, label: b.label, color: b.color }));

  const tierDesc =
    query.focusTier === 'chain'
      ? 'Hele keten'
      : `Alleen ${query.focusTier.toUpperCase()}-netvlak`;

  return (
    <div className="relative h-full w-full flex-1 overflow-hidden">
      <div ref={containerRef} className="h-full w-full" />

      {/* Top-left Zwevende Kaarttitel + Klikbare Legenda (boven de Noordzee!) */}
      <div className="pointer-events-auto absolute top-3 left-3 z-[400] flex max-w-[260px] flex-col gap-2">
        <div
          className={`rounded-xl border px-3 py-2 shadow-lg backdrop-blur-md ${
            darkMode
              ? 'border-slate-700/80 bg-slate-950/90 text-slate-100'
              : 'border-slate-200/90 bg-white/94 text-slate-900'
          }`}
        >
          <div className="text-xs font-bold leading-snug">
            {COLOR_MODE_LABELS[query.colorMode]} · {tierDesc}
          </div>
          <div className={`mt-0.5 text-[10px] ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
            Peiljaar {query.year}
            {query.delayYears > 0 ? ' (+2j vertraagd)' : ''}
            {query.includeFlex ? ' · Inclusief flex' : ' · Alleen vast'}
            {query.colorMode === 'hourly_load'
              ? ` · ${query.selectedHour === null ? 'Piekuur' : `${String(query.selectedHour).padStart(2, '0')}:00`}`
              : ''}
          </div>
        </div>

        {/* Klikbare Legenda */}
        <div
          className={`rounded-xl border shadow-lg backdrop-blur-md ${
            darkMode
              ? 'border-slate-700/80 bg-slate-950/90 text-slate-100'
              : 'border-slate-200/90 bg-white/94 text-slate-900'
          }`}
        >
          <button
            type="button"
            onClick={() => setLegendOpen((v) => !v)}
            className="flex w-full items-center justify-between gap-2 px-3 py-1.5 text-[11px] font-bold cursor-pointer"
          >
            <span className="flex items-center gap-1.5">
              <Info className="h-3.5 w-3.5 text-sky-500" />
              Legenda (klik om te filteren)
            </span>
            {legendOpen ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
          </button>

          {legendOpen && (
            <div className={`space-y-1 border-t px-2.5 py-2 text-[11px] ${darkMode ? 'border-slate-800' : 'border-slate-200/80'}`}>
              {legendItems.map((item) => {
                const count = bucketCounts[item.id] ?? 0;
                const pct = Math.round((count / totalCount) * 100);
                const isSelected = activeLegendFilter === item.id;
                const isDim = activeLegendFilter !== null && !isSelected;

                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() =>
                      setActiveLegendFilter(isSelected ? null : item.id)
                    }
                    className={`flex w-full items-center justify-between gap-2 rounded-md px-1.5 py-0.5 text-left transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-sky-500/20 font-bold'
                        : isDim
                          ? 'opacity-40 hover:opacity-75'
                          : 'hover:bg-slate-500/10'
                    }`}
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: item.color }}
                      />
                      <span className="truncate">{item.label}</span>
                    </span>
                    <span className="font-mono-num text-[10px] opacity-75 shrink-0">
                      {pct}%
                    </span>
                  </button>
                );
              })}

              {query.colorMode === 'status' && overlays.cascadingHatch && (
                <div className={`mt-1.5 flex items-center gap-2 border-t pt-1.5 text-[10px] ${darkMode ? 'border-slate-800 text-slate-300' : 'border-slate-200 text-slate-600'}`}>
                  <span
                    className="h-3 w-4 shrink-0 rounded-xs border border-red-500"
                    style={{
                      backgroundImage:
                        'repeating-linear-gradient(45deg, rgba(239,68,68,0.48), rgba(239,68,68,0.48) 2.5px, transparent 2.5px, transparent 5px)',
                    }}
                  />
                  <span>Gearceerd: knelpunt op hoger netvlak</span>
                </div>
              )}

              {activeLegendFilter && (
                <button
                  type="button"
                  onClick={() => setActiveLegendFilter(null)}
                  className="mt-1 flex w-full items-center justify-center gap-1 rounded-md bg-sky-500/15 py-1 text-[10px] font-bold text-sky-600 dark:text-sky-300 cursor-pointer"
                >
                  <RotateCcw className="h-2.5 w-2.5" />
                  Toon alle categorieën
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Top-right Reset Nederland button */}
      <button
        type="button"
        onClick={() => mapRef.current?.flyTo([52.16, 5.29], 8, { duration: 0.65 })}
        title="Zoom uit naar Heel Nederland"
        className={`pointer-events-auto absolute top-3 right-3 z-[400] rounded-lg border px-2.5 py-1.5 text-xs font-semibold shadow-md backdrop-blur-md cursor-pointer ${
          darkMode
            ? 'border-slate-700/80 bg-slate-950/90 text-slate-200 hover:bg-slate-900'
            : 'border-slate-200/90 bg-white/94 text-slate-700 hover:bg-slate-50'
        }`}
      >
        Heel NL
      </button>
    </div>
  );
}
