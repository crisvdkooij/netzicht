import { CHAIN_LINK_META, CHAIN_ORDER, STATUS_META } from '../data/meta';
import { KOPPEL_BY_ID, SERVICE_AREAS } from '../data/nlGridData';
import { AFNAME_SHAPES, INVOEDING_SHAPES } from '../data/profiles';
import { haversineKm } from './voronoiNL';
import type {
  AreaEvaluation,
  CapacityStatus,
  ChainLinkId,
  ContractOptionEvaluation,
  DelayScenario,
  Direction,
  LinkEvaluation,
  MapFocusTier,
  ServiceArea,
  UserQueryState,
} from '../types/vnext';

export const MIN_YEAR = 2026;
export const MAX_YEAR = 2035;

/**
 * Bepaalt op welke schakel de aanvrager aansluit en welke schakels meetellen
 * in de beoordeling (bijv. Thuis = alleen Wijkstation + LS, Elektrolyser 250 MW = alleen EHS).
 */
export function resolveConnectionScope(query: UserQueryState): {
  connectionLink: ChainLinkId;
  countingLinks: Set<ChainLinkId>;
} {
  if (query.persona === 'thuis') {
    return {
      connectionLink: 'ls',
      countingLinks: new Set<ChainLinkId>(['wijkstation', 'ls']),
    };
  }

  let connectionLink: ChainLinkId = 'ms';

  if (query.persona === 'regio') {
    connectionLink =
      query.regioTarget === 'woningbouw'
        ? 'ls'
        : query.regioTarget === 'industrie'
          ? 'hs'
          : 'ms';
  } else if (query.persona === 'expert') {
    connectionLink = query.expertConnectionLink;
  } else {
    // Bedrijf & Opwek: vermogen bepaalt automatisch het aansluit-netvlak
    const mw = query.powerMw;
    if (mw > 100) connectionLink = 'ehs';
    else if (mw > 25) connectionLink = 'hs';
    else if (mw > 5) connectionLink = 'onderstation';
    else if (mw > 0.3) connectionLink = 'ms';
    else if (mw > 0.06) connectionLink = 'wijkstation';
    else connectionLink = 'ls';
  }

  const maxIdx = CHAIN_ORDER.indexOf(connectionLink);
  const countingLinks = new Set<ChainLinkId>(CHAIN_ORDER.slice(0, maxIdx + 1));

  return { connectionLink, countingLinks };
}

export function classifyLinkStatus(
  peakPct: number,
  relevantFreeHours: number,
  investigationActive: boolean,
): CapacityStatus {
  if (peakPct >= 95) {
    return relevantFreeHours >= 8 ? 'peak_flex' : 'congested';
  }
  if (investigationActive && peakPct >= 82) {
    return 'investigation';
  }
  if (peakPct >= 75) {
    return 'limited';
  }
  return 'available';
}

function getEffectiveDirection(query: UserQueryState): Direction {
  if (query.persona === 'thuis') {
    return query.thuisOption === 'zonnepanelen' ? 'invoeding' : 'afname';
  }
  if (query.persona === 'opwek') {
    return query.opwekAsset === 'batterij' ? 'afname' : 'invoeding';
  }
  return query.direction;
}

function getShapeCurves(area: ServiceArea, direction: Direction) {
  if (direction === 'afname') {
    return AFNAME_SHAPES[area.afnameProfile];
  }
  return INVOEDING_SHAPES[area.invoedingProfile];
}

function evaluateLinksAtYear(
  area: ServiceArea,
  direction: Direction,
  year: number,
  delayYears: DelayScenario,
  season: 'winter' | 'summer',
  selectedHour: number | null,
  connectionLink: ChainLinkId,
  countingLinks: Set<ChainLinkId>,
): LinkEvaluation[] {
  const koppel = KOPPEL_BY_ID[area.koppelId];
  const dirIdx = direction === 'afname' ? 0 : 1;
  const yearsDelta = Math.max(0, year - MIN_YEAR);
  const effectiveYears = yearsDelta <= 5 ? yearsDelta : 5 + (yearsDelta - 5) * 0.6;
  const growthFactor = Math.pow(1.024, effectiveYears);

  const curves = getShapeCurves(area, direction);
  const ehsUpgradeYear = koppel.ehsUpgradeYear
    ? koppel.ehsUpgradeYear + delayYears
    : undefined;
  const ehsUpgraded = Boolean(ehsUpgradeYear && ehsUpgradeYear <= year);

  const areaUpg = area.upgrade;
  const areaUpgMatchesDir =
    Boolean(areaUpg) && (areaUpg!.direction === 'both' || areaUpg!.direction === direction);
  const areaUpgYear = areaUpgMatchesDir ? areaUpg!.year + delayYears : undefined;
  const areaUpgraded = Boolean(areaUpgYear && areaUpgYear <= year);

  const invActive = Boolean(area.investigation?.[dirIdx]);

  const rawConfigs: Array<{
    id: ChainLinkId;
    baseLoad: number;
    capMva: number;
    operator: string;
    queueMw: number;
    queueCount: number;
    upgradeYear?: number;
    upgradeName?: string;
    upgraded: boolean;
    reliefFactor: number;
    allowInv: boolean;
  }> = [
    {
      id: 'ehs',
      baseLoad: dirIdx === 0 ? koppel.ehsLoadAfnamePct : koppel.ehsLoadInvoedingPct,
      capMva: koppel.ehsCapacityMva,
      operator: 'TenneT',
      queueMw: dirIdx === 0 ? koppel.queueAfnameMw : koppel.queueInvoedingMw,
      queueCount: Math.round((dirIdx === 0 ? koppel.queueAfnameMw : koppel.queueInvoedingMw) / 9),
      upgradeYear: ehsUpgradeYear,
      upgradeName: koppel.ehsUpgradeName,
      upgraded: ehsUpgraded,
      reliefFactor: 0.72,
      allowInv: false,
    },
    {
      id: 'koppelstation',
      baseLoad: dirIdx === 0 ? koppel.koppelLoadAfnamePct : koppel.koppelLoadInvoedingPct,
      capMva: koppel.koppelCapacityMva,
      operator: 'TenneT',
      queueMw: Math.round((dirIdx === 0 ? koppel.queueAfnameMw : koppel.queueInvoedingMw) * 0.7),
      queueCount: Math.round((dirIdx === 0 ? koppel.queueAfnameMw : koppel.queueInvoedingMw) / 12),
      upgradeYear: ehsUpgradeYear,
      upgradeName: koppel.ehsUpgradeName,
      upgraded: ehsUpgraded,
      reliefFactor: 0.72,
      allowInv: false,
    },
    {
      id: 'hs',
      baseLoad: area.hsLoad[dirIdx],
      capMva: area.capacitiesMva[0],
      operator: 'TenneT',
      queueMw: Math.round(area.queueMw[dirIdx] * 0.8),
      queueCount: Math.round(area.queueCount[dirIdx] * 0.8),
      upgradeYear: areaUpg?.targetLink === 'hs' ? areaUpgYear : ehsUpgradeYear,
      upgradeName: areaUpg?.targetLink === 'hs' ? areaUpg.name : koppel.ehsUpgradeName,
      upgraded: (areaUpg?.targetLink === 'hs' && areaUpgraded) || ehsUpgraded,
      reliefFactor: 0.73,
      allowInv: invActive,
    },
    {
      id: 'onderstation',
      baseLoad: area.osLoad[dirIdx],
      capMva: area.capacitiesMva[1],
      operator: area.operator,
      queueMw: area.queueMw[dirIdx],
      queueCount: area.queueCount[dirIdx],
      upgradeYear: areaUpg?.targetLink === 'onderstation' ? areaUpgYear : undefined,
      upgradeName: areaUpg?.targetLink === 'onderstation' ? areaUpg.name : undefined,
      upgraded:
        (areaUpg?.targetLink === 'onderstation' && areaUpgraded) ||
        (areaUpg?.targetLink === 'hs' && areaUpgraded) ||
        ehsUpgraded,
      reliefFactor: areaUpg?.targetLink === 'onderstation' ? 0.70 : 0.84,
      allowInv: invActive,
    },
    {
      id: 'ms',
      baseLoad: area.msLoad[dirIdx],
      capMva: area.capacitiesMva[2],
      operator: area.operator,
      queueMw: Math.round(area.queueMw[dirIdx] * 0.75),
      queueCount: Math.round(area.queueCount[dirIdx] * 0.85),
      upgradeYear: areaUpg?.targetLink === 'ms' ? areaUpgYear : undefined,
      upgradeName: areaUpg?.targetLink === 'ms' ? areaUpg.name : undefined,
      upgraded:
        (areaUpg?.targetLink === 'ms' && areaUpgraded) ||
        (areaUpg?.targetLink === 'onderstation' && areaUpgraded),
      reliefFactor: areaUpg?.targetLink === 'ms' ? 0.68 : 0.85,
      allowInv: invActive,
    },
    {
      id: 'wijkstation',
      baseLoad: area.wijkLoad[dirIdx],
      capMva: area.capacitiesMva[3],
      operator: area.operator,
      queueMw: Math.round(area.queueMw[dirIdx] * 0.25),
      queueCount: Math.round(area.queueCount[dirIdx] * 0.4),
      upgradeYear:
        areaUpg?.targetLink === 'wijkstation' || areaUpg?.targetLink === 'ls'
          ? areaUpgYear
          : undefined,
      upgradeName:
        areaUpg?.targetLink === 'wijkstation' || areaUpg?.targetLink === 'ls'
          ? areaUpg.name
          : undefined,
      upgraded:
        (areaUpg?.targetLink === 'wijkstation' || areaUpg?.targetLink === 'ls') && areaUpgraded,
      reliefFactor: 0.68,
      allowInv: false,
    },
    {
      id: 'ls',
      baseLoad: area.lsLoad[dirIdx],
      capMva: area.capacitiesMva[4],
      operator: area.operator,
      queueMw: Math.round(area.queueMw[dirIdx] * 0.15),
      queueCount: Math.round(area.queueCount[dirIdx] * 0.3),
      upgradeYear: areaUpg?.targetLink === 'ls' ? areaUpgYear : undefined,
      upgradeName: areaUpg?.targetLink === 'ls' ? areaUpg.name : undefined,
      upgraded: areaUpg?.targetLink === 'ls' && areaUpgraded,
      reliefFactor: 0.66,
      allowInv: false,
    },
  ];

  const links: LinkEvaluation[] = rawConfigs.map((cfg) => {
    const rawPct = cfg.baseLoad * growthFactor * (cfg.upgraded ? cfg.reliefFactor : 1);
    const peakLoadPct = Number(rawPct.toFixed(1));

    // Landelijke EHS/Koppelstations aggregeren brede basislast; lokale MS/LS-schakels volgen het gebiedsprofiel
    const linkCurves =
      direction === 'afname' && (cfg.id === 'ehs' || cfg.id === 'koppelstation') && cfg.baseLoad >= 103
        ? AFNAME_SHAPES.baseload
        : curves;

    const winterCurve = linkCurves.winter.map((v) => v * peakLoadPct);
    const summerCurve = linkCurves.summer.map((v) => v * peakLoadPct);
    const freeW = winterCurve.filter((v) => v <= 75).length;
    const freeS = summerCurve.filter((v) => v <= 75).length;
    const relevantFree = direction === 'afname' ? freeW : Math.min(freeW, freeS);

    const status = classifyLinkStatus(
      peakLoadPct,
      relevantFree,
      cfg.allowInv && !cfg.upgraded,
    );

    const activeCurve = season === 'winter' ? winterCurve : summerCurve;
    const activeLoadPct =
      selectedHour === null
        ? peakLoadPct
        : Number((activeCurve[selectedHour] ?? peakLoadPct).toFixed(1));

    const effectiveQueueMw =
      status === 'available'
        ? 0
        : status === 'limited'
          ? Math.round(cfg.queueMw * 0.2)
          : cfg.upgraded
            ? Math.round(cfg.queueMw * 0.3)
            : cfg.queueMw;
    const effectiveQueueCount =
      status === 'available'
        ? 0
        : status === 'limited'
          ? Math.round(cfg.queueCount * 0.25)
          : cfg.queueCount;

    return {
      id: cfg.id,
      label: CHAIN_LINK_META[cfg.id].label,
      voltageLabel: CHAIN_LINK_META[cfg.id].voltageLabel,
      operator: cfg.operator,
      capacityMva: cfg.capMva,
      peakLoadPct,
      activeLoadPct,
      status,
      countsForUser: countingLinks.has(cfg.id),
      isConnectionPoint: cfg.id === connectionLink,
      isBottleneck: false,
      queueMw: effectiveQueueMw,
      queueCount: effectiveQueueCount,
      upgradeYear: cfg.upgradeYear,
      upgradeName: cfg.upgradeName,
      upgradeCompleted: cfg.upgraded,
      offPeakFreeHours: relevantFree,
    };
  });

  return links;
}

function pickBottleneck(
  links: LinkEvaluation[],
  focusTier: MapFocusTier,
): LinkEvaluation {
  const candidates =
    focusTier === 'chain'
      ? links.filter((l) => l.countsForUser)
      : links.filter((l) => CHAIN_LINK_META[l.id].tierGroup === focusTier);

  const pool = candidates.length > 0 ? candidates : links;
  let worst = pool[0];
  for (const cand of pool) {
    const sCand = STATUS_META[cand.status].severity;
    const sWorst = STATUS_META[worst.status].severity;
    if (sCand > sWorst || (sCand === sWorst && cand.peakLoadPct > worst.peakLoadPct)) {
      worst = cand;
    }
  }
  return worst;
}

function evaluateContracts(
  area: ServiceArea,
  bottleneck: LinkEvaluation,
  direction: Direction,
  powerMw: number,
  year: number,
  yearWithSpace: number | null,
): ContractOptionEvaluation[] {
  const freeHours = bottleneck.offPeakFreeHours;
  const fixedOk = bottleneck.status === 'available' || bottleneck.status === 'limited';
  const baseWait = fixedOk
    ? 0
    : Math.max(1, (yearWithSpace ?? year + 5) - year);

  const vast: ContractOptionEvaluation = {
    type: 'vast',
    label: 'Vast contract (ATO)',
    feasibility: fixedOk ? 'direct' : 'wachtrij',
    estimatedWaitYears: baseWait,
    timeSavedYears: 0,
    summary: fixedOk
      ? `Direct vaste ruimte op ${bottleneck.label} (${bottleneck.peakLoadPct}% bezet).`
      : `Knelpunt op ${bottleneck.label} (${bottleneck.peakLoadPct}%). Wachtrij ca. ${baseWait} jaar.`,
  };

  const tdtrOk = fixedOk || (freeHours >= 8 && bottleneck.status !== 'congested');
  const tdtrWait = fixedOk ? 0 : tdtrOk ? 0.5 : baseWait;
  const tdtr: ContractOptionEvaluation = {
    type: 'tdtr',
    label: 'TDTR (Daluren / Slim laden)',
    feasibility: fixedOk ? 'direct' : tdtrOk ? 'met_flex' : 'wachtrij',
    estimatedWaitYears: tdtrWait,
    timeSavedYears: Number(Math.max(0, baseWait - tdtrWait).toFixed(1)),
    summary: fixedOk
      ? 'Vast contract past al — daluren bieden wel lagere tarieven.'
      : tdtrOk
        ? `${freeHours} uur/dag ≥ 25% vrij buiten piekuren. Verkort wachttijd met ~${Math.max(0, baseWait - tdtrWait).toFixed(1)} jaar.`
        : `Slechts ${freeHours} uur/dag vrije marge; onvoldoende voor alleen daluren.`,
  };

  const nonFirmOk =
    fixedOk ||
    bottleneck.status === 'peak_flex' ||
    bottleneck.status === 'investigation' ||
    (bottleneck.status === 'congested' && freeHours >= 5 && powerMw <= 15);
  const nonFirmWait = fixedOk ? 0 : nonFirmOk ? 0.5 : baseWait;
  const nonFirm: ContractOptionEvaluation = {
    type: 'non_firm_ato',
    label: 'Non-firm ATO (Afregelbaar)',
    feasibility: fixedOk ? 'direct' : nonFirmOk ? 'met_flex' : 'wachtrij',
    estimatedWaitYears: nonFirmWait,
    timeSavedYears: Number(Math.max(0, baseWait - nonFirmWait).toFixed(1)),
    summary: fixedOk
      ? 'Geen tijdelijk terugschakelen nodig.'
      : nonFirmOk
        ? `Mogelijk met 5–12% tijdelijk terugschakelen tijdens extreme piekuren.`
        : `Structurele overbelasting is te groot voor een afregelbaar contract.`,
  };

  const batOk =
    fixedOk ||
    (area.batterySuitabilityScore >= 82 &&
      (bottleneck.status !== 'congested' || freeHours >= 5 || area.batterySuitabilityScore >= 90));
  const batWait = fixedOk ? 0 : batOk ? 0.5 : Math.max(1, baseWait - 1);
  const battery: ContractOptionEvaluation = {
    type: 'batterij_combi',
    label: 'Met Batterij (Piekopvang)',
    feasibility: fixedOk ? 'direct' : batOk ? 'met_flex' : 'wachtrij',
    estimatedWaitYears: batWait,
    timeSavedYears: Number(Math.max(0, baseWait - batWait).toFixed(1)),
    summary: fixedOk
      ? 'Geen bufferbatterij vereist voor netinpassing.'
      : batOk
        ? `Piekopvang met batterij (score ${area.batterySuitabilityScore}/100) vlakt de netpiek met ~55% af.`
        : `Batterij verlicht de piek, maar structurele basislast blijft te hoog.`,
  };

  const list: ContractOptionEvaluation[] = [vast, tdtr, nonFirm, battery];

  if (direction === 'invoeding') {
    const cpOk = fixedOk || area.cablePoolingScore >= 76;
    const cpWait = fixedOk ? 0 : cpOk ? 0.5 : baseWait;
    list.push({
      type: 'cable_pooling',
      label: 'Cable pooling (Aansluiting delen)',
      feasibility: fixedOk ? 'direct' : cpOk ? 'met_flex' : 'wachtrij',
      estimatedWaitYears: cpWait,
      timeSavedYears: Number(Math.max(0, baseWait - cpWait).toFixed(1)),
      summary: fixedOk
        ? 'Eigen vaste invoedingsruimte direct beschikbaar.'
        : cpOk
          ? `Hoge wind/zon-aanvulling (score ${area.cablePoolingScore}/100): aansluiting delen direct kansrijk.`
          : `Beperkte wind/zon-aanvulling (score ${area.cablePoolingScore}/100) om aansluiting te delen.`,
    });
  }

  return list;
}

export function evaluateArea(area: ServiceArea, query: UserQueryState): AreaEvaluation {
  const direction = getEffectiveDirection(query);
  const { connectionLink, countingLinks } = resolveConnectionScope(query);

  const links = evaluateLinksAtYear(
    area,
    direction,
    query.year,
    query.delayYears,
    query.season,
    query.selectedHour,
    connectionLink,
    countingLinks,
  );

  const bottleneckLink = pickBottleneck(links, query.focusTier);
  bottleneckLink.isBottleneck = true;

  // Bereken 10-jaars vooruitblik (2026..2035) en eerste vrije jaar
  const forecast: AreaEvaluation['forecast'] = [];
  let yearWithSpace: number | null = null;

  for (let y = MIN_YEAR; y <= MAX_YEAR; y++) {
    const yLinks = evaluateLinksAtYear(
      area,
      direction,
      y,
      query.delayYears,
      query.season,
      null,
      connectionLink,
      countingLinks,
    );
    const yBottle = pickBottleneck(yLinks, query.focusTier);
    const upgThisYear = yLinks.find((l) => l.countsForUser && l.upgradeYear === y);

    if (
      yearWithSpace === null &&
      (yBottle.status === 'available' || yBottle.status === 'limited')
    ) {
      yearWithSpace = y;
    }

    forecast.push({
      year: y,
      status: yBottle.status,
      hasUpgrade: Boolean(upgThisYear),
      upgradeLabel: upgThisYear?.upgradeName,
    });
  }

  const contractOptions = evaluateContracts(
    area,
    bottleneckLink,
    direction,
    query.powerMw,
    query.year,
    yearWithSpace,
  );

  const fixedStatus = bottleneckLink.status;
  let effectiveStatus: CapacityStatus = fixedStatus;
  let unlockedByFlex = false;

  if (query.includeFlex && STATUS_META[fixedStatus].severity >= 2) {
    // Kijk of de gekozen flex-optie (of een van de flex-opties) deze plek haalbaar maakt
    const chosenOpt = contractOptions.find((o) => o.type === query.selectedContract);
    const anyFlexFeasible = contractOptions.some(
      (o) => o.type !== 'vast' && o.feasibility === 'met_flex',
    );
    const chosenWorks =
      query.selectedContract !== 'vast'
        ? chosenOpt?.feasibility === 'met_flex'
        : anyFlexFeasible;

    if (chosenWorks) {
      unlockedByFlex = true;
      // Bij cable pooling of ruime batterij/TDTR kleurt de plek open naar 'peak_flex' (paars: kan met flex) of 'limited'
      effectiveStatus = fixedStatus === 'peak_flex' ? 'limited' : 'peak_flex';
    }
  }

  // Is het knelpunt hogerop dan het lokale aansluitpunt?
  const localLink = links.find((l) => l.id === connectionLink) ?? links[links.length - 1];
  const isCascaded =
    query.focusTier === 'chain' &&
    CHAIN_LINK_META[bottleneckLink.id].order < CHAIN_LINK_META[connectionLink].order &&
    STATUS_META[bottleneckLink.status].severity > STATUS_META[localLink.status].severity;

  const koppel = KOPPEL_BY_ID[area.koppelId];
  const koppelBase =
    direction === 'afname'
      ? bottleneckLink.id === 'ehs'
        ? koppel.ehsLoadAfnamePct
        : koppel.koppelLoadAfnamePct
      : 0;
  const curves =
    direction === 'afname' &&
    (bottleneckLink.id === 'ehs' || bottleneckLink.id === 'koppelstation') &&
    koppelBase >= 103
      ? AFNAME_SHAPES.baseload
      : getShapeCurves(area, direction);
  const hourlyWinterPct = curves.winter.map((v) =>
    Number((v * bottleneckLink.peakLoadPct).toFixed(1)),
  );
  const hourlySummerPct = curves.summer.map((v) =>
    Number((v * bottleneckLink.peakLoadPct).toFixed(1)),
  );
  const offPeakFreeHoursWinter = hourlyWinterPct.filter((v) => v <= 75).length;
  const offPeakFreeHoursSummer = hourlySummerPct.filter((v) => v <= 75).length;

  const totalQueueMw =
    query.persona === 'thuis'
      ? links.find((l) => l.id === 'wijkstation')?.queueMw ?? 0
      : bottleneckLink.queueMw;
  const totalQueueCount =
    query.persona === 'thuis'
      ? links.find((l) => l.id === 'wijkstation')?.queueCount ?? 0
      : bottleneckLink.queueCount;

  return {
    area,
    koppel: KOPPEL_BY_ID[area.koppelId],
    direction,
    year: query.year,
    delayYears: query.delayYears,
    season: query.season,
    selectedHour: query.selectedHour,
    connectionLink,
    activeLinksCount: countingLinks.size,
    links,
    fixedStatus,
    effectiveStatus,
    unlockedByFlex,
    bottleneckLink,
    isCascaded,
    yearWithSpace,
    totalQueueMw,
    totalQueueCount,
    hourlyWinterPct,
    hourlySummerPct,
    offPeakFreeHoursWinter,
    offPeakFreeHoursSummer,
    forecast,
    contractOptions,
    mapHourLoadPct: bottleneckLink.activeLoadPct,
  };
}

export function evaluateAllAreas(query: UserQueryState): Record<string, AreaEvaluation> {
  const out: Record<string, AreaEvaluation> = {};
  for (const area of SERVICE_AREAS) {
    out[area.id] = evaluateArea(area, query);
  }
  return out;
}

/** Vindt het dichtstbijzijnde andere gebied met direct beschikbare of beperkte ruimte ("Kijk X km verderop") */
export function findNearestAvailableArea(
  currentId: string,
  evaluations: Record<string, AreaEvaluation>,
): { evalItem: AreaEvaluation; distanceKm: number } | null {
  const cur = evaluations[currentId];
  if (!cur) return null;

  let best: { evalItem: AreaEvaluation; distanceKm: number } | null = null;

  for (const ev of Object.values(evaluations)) {
    if (ev.area.id === currentId) continue;
    const isGood =
      ev.effectiveStatus === 'available' ||
      (ev.effectiveStatus === 'limited' &&
        STATUS_META[cur.effectiveStatus].severity >= 2);
    if (!isGood) continue;

    const d = haversineKm(cur.area.coords, ev.area.coords);
    if (!best || d < best.distanceKm) {
      best = { evalItem: ev, distanceKm: Math.round(d) };
    }
  }

  return best;
}

/** Berekent samengevatte 5-status verdeling per netvlakgroep over alle 7 schakels */
export function computeTierSummaryBars(
  evaluations: Record<string, AreaEvaluation>,
): Record<'ehs' | 'hs' | 'ms' | 'ls', Record<CapacityStatus, number>> {
  const empty = (): Record<CapacityStatus, number> => ({
    available: 0,
    limited: 0,
    peak_flex: 0,
    investigation: 0,
    congested: 0,
  });
  const res = { ehs: empty(), hs: empty(), ms: empty(), ls: empty() };

  const worstStatus = (ids: ChainLinkId[], links: LinkEvaluation[]): CapacityStatus => {
    let worst: CapacityStatus = 'available';
    for (const id of ids) {
      const link = links.find((l) => l.id === id);
      if (link && STATUS_META[link.status].severity > STATUS_META[worst].severity) {
        worst = link.status;
      }
    }
    return worst;
  };

  for (const ev of Object.values(evaluations)) {
    res.ehs[worstStatus(['ehs', 'koppelstation'], ev.links)] += 1;
    res.hs[worstStatus(['hs', 'onderstation'], ev.links)] += 1;
    res.ms[worstStatus(['ms'], ev.links)] += 1;
    res.ls[worstStatus(['wijkstation', 'ls'], ev.links)] += 1;
  }

  return res;
}
