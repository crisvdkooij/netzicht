import { STATUS_META } from '../data/personas';
import type {
  CapacityStatus,
  ConnectionCheckInput,
  ContractOptionEvaluation,
  ContractOptionType,
  Direction,
  EffectiveNodeState,
  GridNode,
  GridUpgradeProject,
  ProjectedNodeMetrics,
} from '../types/grid';

export const BASE_YEAR = 2026;
export const MIN_YEAR = 2026;
export const MAX_YEAR = 2035;

/**
 * Classificeert een station/gebied in een van de 5 statussen op basis van piekbelasting,
 * beschikbare daluurruimte (>= 25% vrij) en eventueel lopend congestieonderzoek.
 */
export function classifyStatus(
  peakLoadPct: number,
  relevantFreeHours: number,
  investigationActive: boolean,
): CapacityStatus {
  if (peakLoadPct >= 95) {
    if (relevantFreeHours >= 8) {
      return 'peak_flex';
    }
    return 'congested';
  }
  if (investigationActive && peakLoadPct >= 80) {
    return 'investigation';
  }
  if (peakLoadPct >= 75) {
    return 'limited';
  }
  return 'available';
}

/**
 * Berekent hoeveel MVA een uitbreidingsproject realistisch toevoegt aan een specifieke node
 * (voorkomt dat een 340 MVA HS-project letterlijk 340 MVA toevoegt aan een 12 MVA LS-wijk).
 */
function computeUpgradeMvaForNode(node: GridNode, baseFirmMva: number, project: GridUpgradeProject): number {
  const isPrimaryTarget = project.targetNodeIds[0] === node.id;
  if (isPrimaryTarget) {
    // Voorkom onrealistische sprongen bij kleinere stations
    return Math.min(project.addedCapacityMva, Math.max(baseFirmMva * 0.65, project.addedCapacityMva * 0.5));
  }
  // Ondergeschikte / meeprofiterende stations krijgen een realistische schaalvergroting
  return Math.min(project.addedCapacityMva, baseFirmMva * 0.42);
}

/**
 * Projecteert de lokale capaciteits- en wachtrijgegevens van een node voor een gegeven jaar (2026–2035).
 */
export function projectNodeForYear(
  node: GridNode,
  year: number,
  direction: Direction,
  upgrades: GridUpgradeProject[],
): ProjectedNodeMetrics {
  const base = node[direction];
  const yearsDelta = Math.max(0, year - BASE_YEAR);

  // Relevante uitbreidingen voor deze node & richting
  const matchingUpgrades = upgrades.filter(
    (u) =>
      u.targetNodeIds.includes(node.id) &&
      (u.direction === 'both' || u.direction === direction),
  );

  const appliedUpgrades = matchingUpgrades.filter((u) => u.completionYear <= year);
  const upcomingUpgrades = matchingUpgrades
    .filter((u) => u.completionYear > year)
    .sort((a, b) => a.completionYear - b.completionYear);

  const addedMva = appliedUpgrades.reduce(
    (sum, u) => sum + computeUpgradeMvaForNode(node, base.firmCapacityMva, u),
    0,
  );

  const firmCapacityMva = Number((base.firmCapacityMva + addedMva).toFixed(1));

  // Autonome groei (licht afvlakkend na 2031)
  const effectiveYears = yearsDelta <= 5 ? yearsDelta : 5 + (yearsDelta - 5) * 0.65;
  const growthFactor = Math.pow(1 + base.annualGrowthPct / 100, effectiveYears);
  const allocatedMva = Number((base.allocatedMva * growthFactor).toFixed(1));
  const peakLoadPct = Number(((allocatedMva / firmCapacityMva) * 100).toFixed(1));
  const availableMva = Number(Math.max(0, firmCapacityMva - allocatedMva).toFixed(1));

  // 24-uurs belastingsprofielen in % van firmCapacityMva
  const hourlyLoadWinterPct = base.hourlyShapeWinter.map((s) =>
    Number((s * peakLoadPct).toFixed(1)),
  );
  const hourlyLoadSummerPct = base.hourlyShapeSummer.map((s) =>
    Number((s * peakLoadPct).toFixed(1)),
  );

  const offPeakFreeHoursWinter = hourlyLoadWinterPct.filter((v) => v <= 75).length;
  const offPeakFreeHoursSummer = hourlyLoadSummerPct.filter((v) => v <= 75).length;

  const relevantFreeHours =
    direction === 'afname'
      ? offPeakFreeHoursWinter
      : Math.min(offPeakFreeHoursWinter, offPeakFreeHoursSummer);

  // Onderzoek is afgerond zodra er een verzwaring is opgeleverd die de piek onder 85% brengt
  const investigationActive =
    base.investigationActive && !(appliedUpgrades.length > 0 && peakLoadPct < 85);

  const localStatus = classifyStatus(peakLoadPct, relevantFreeHours, investigationActive);

  // Wachtrij en flex-behoefte schalen mee met daadwerkelijke tekort/overschot
  let queueCount = base.queueCount;
  let queueMva = base.queueMva;
  let flexNeedMw = base.flexNeedMw;
  let congestionMgmtActive = base.congestionMgmtActive;

  if (localStatus === 'available') {
    queueCount = 0;
    queueMva = 0;
    flexNeedMw = 0;
    congestionMgmtActive = false;
  } else if (localStatus === 'limited') {
    queueCount = Math.round(base.queueCount * 0.2);
    queueMva = Number((base.queueMva * 0.2).toFixed(1));
    flexNeedMw = 0;
    congestionMgmtActive = false;
  } else if (appliedUpgrades.length > 0 && peakLoadPct < 98) {
    queueCount = Math.round(base.queueCount * 0.35);
    queueMva = Number((base.queueMva * 0.35).toFixed(1));
    flexNeedMw = Number((base.flexNeedMw * 0.4).toFixed(1));
  } else if (yearsDelta > 0 && appliedUpgrades.length === 0) {
    // Zonder verzwaring groeit de wachtrij licht mee
    const queueGrowth = 1 + yearsDelta * 0.08;
    queueCount = Math.round(base.queueCount * queueGrowth);
    queueMva = Number((base.queueMva * queueGrowth).toFixed(1));
    flexNeedMw = Number((base.flexNeedMw * (1 + yearsDelta * 0.05)).toFixed(1));
  }

  // TDTR-ruimte groeit mee met extra trafo-ruimte of neemt af bij hoge basislast
  const tdtrRatio = relevantFreeHours / 24;
  const computedTdtr =
    availableMva > 0
      ? Math.max(base.tdtrAvailableMw, availableMva * 0.85)
      : Math.max(0, firmCapacityMva * tdtrRatio * 0.55);
  const tdtrAvailableMw = Number(
    Math.min(firmCapacityMva * 0.65, Math.max(base.tdtrAvailableMw * (appliedUpgrades.length > 0 ? 1.25 : 0.95), computedTdtr)).toFixed(1),
  );

  const expectedResolutionYear =
    localStatus === 'available'
      ? undefined
      : upcomingUpgrades[0]?.completionYear ?? base.expectedResolutionYear;

  return {
    year,
    direction,
    firmCapacityMva,
    allocatedMva,
    availableMva,
    peakLoadPct,
    queueCount,
    queueMva,
    flexNeedMw,
    tdtrAvailableMw,
    congestionMgmtActive,
    investigationActive,
    cablePoolingScore: base.cablePoolingScore,
    batterySuitabilityScore: base.batterySuitabilityScore,
    expectedResolutionYear,
    hourlyLoadWinterPct,
    hourlyLoadSummerPct,
    offPeakFreeHoursWinter,
    offPeakFreeHoursSummer,
    localStatus,
    appliedUpgrades,
    upcomingUpgrades,
  };
}

/**
 * Berekent voor alle nodes in één keer hun lokale én gecascadeerde (verticale keten) status.
 */
export function computeAllNodeStates(
  nodes: GridNode[],
  year: number,
  direction: Direction,
  upgrades: GridUpgradeProject[],
): Record<string, EffectiveNodeState> {
  const nodeMap: Record<string, GridNode> = Object.fromEntries(nodes.map((n) => [n.id, n]));
  const localMap: Record<string, ProjectedNodeMetrics> = {};
  const childrenMap: Record<string, string[]> = {};

  for (const node of nodes) {
    localMap[node.id] = projectNodeForYear(node, year, direction, upgrades);
    childrenMap[node.id] = [];
  }

  for (const node of nodes) {
    if (node.parentId && childrenMap[node.parentId]) {
      childrenMap[node.parentId].push(node.id);
    }
  }

  const result: Record<string, EffectiveNodeState> = {};

  for (const node of nodes) {
    // Bouw ouderketen op van deze node omhoog naar HS, en keer om naar [HS, ..., node]
    const rawAncestors: GridNode[] = [];
    let cursor: GridNode | undefined = node;
    const visited = new Set<string>();
    while (cursor && !visited.has(cursor.id)) {
      visited.add(cursor.id);
      rawAncestors.push(cursor);
      cursor = cursor.parentId ? nodeMap[cursor.parentId] : undefined;
    }
    rawAncestors.reverse();

    // Bepaal de strengste schakel (bottleneck) in de verticale keten
    let bottleneck = rawAncestors[0];
    let bottleneckMetrics = localMap[bottleneck.id];

    for (const candidate of rawAncestors) {
      const m = localMap[candidate.id];
      const candSev = STATUS_META[m.localStatus].severity;
      const curSev = STATUS_META[bottleneckMetrics.localStatus].severity;

      if (
        candSev > curSev ||
        (candSev === curSev && m.peakLoadPct > bottleneckMetrics.peakLoadPct)
      ) {
        bottleneck = candidate;
        bottleneckMetrics = m;
      }
    }

    const local = localMap[node.id];
    const effectiveStatus = bottleneckMetrics.localStatus;
    const isCascaded =
      bottleneck.id !== node.id &&
      STATUS_META[effectiveStatus].severity > STATUS_META[local.localStatus].severity;

    const ancestorChain = rawAncestors.map((anc) => ({
      node: anc,
      metrics: localMap[anc.id],
      isBottleneck: anc.id === bottleneck.id,
    }));

    result[node.id] = {
      node,
      local,
      effectiveStatus,
      isCascaded,
      bottleneckNode: bottleneck,
      bottleneckMetrics,
      ancestorChain,
      childrenIds: childrenMap[node.id] ?? [],
    };
  }

  return result;
}

/**
 * Simuleert voor één node alle relevante contract- en flexopties voor een specifieke aansluitvraag.
 */
export function evaluateConnectionOptions(
  state: EffectiveNodeState,
  input: ConnectionCheckInput,
): ContractOptionEvaluation[] {
  const { powerMw, direction, profile } = input;
  const { local, bottleneckMetrics, effectiveStatus, bottleneckNode } = state;

  // Kleinverbruik (<= 3x80A / <= 0.06 MW) wordt primair beoordeeld op het lokale LS/MS-netvlak
  // (in Nederland vallen kleinverbruikers niet onder de HS-grootverbruik wachtrij zolang de wijktrafo ruimte heeft)
  const isSmallConsumer = profile === 'thuis_kleinzakelijk' && powerMw <= 0.06;

  // Effectief beschikbare vaste ruimte is het minimum langs de keten (of lokaal voor kleinverbruik)
  const chainAvailableMva = isSmallConsumer
    ? local.availableMva
    : Math.min(...state.ancestorChain.map((item) => item.metrics.availableMva));
  const chainTdtrMw = isSmallConsumer
    ? local.tdtrAvailableMw
    : Math.min(...state.ancestorChain.map((item) => item.metrics.tdtrAvailableMw));
  const freeHours =
    direction === 'afname'
      ? isSmallConsumer
        ? local.offPeakFreeHoursWinter
        : Math.min(local.offPeakFreeHoursWinter, bottleneckMetrics.offPeakFreeHoursWinter)
      : isSmallConsumer
        ? local.offPeakFreeHoursSummer
        : Math.min(local.offPeakFreeHoursSummer, bottleneckMetrics.offPeakFreeHoursSummer);

  const relevantStatus = isSmallConsumer ? local.localStatus : effectiveStatus;
  const relevantBottleneckNode = isSmallConsumer ? state.node : bottleneckNode;
  const relevantBottleneckMetrics = isSmallConsumer ? local : bottleneckMetrics;

  const baseWaitYears =
    relevantStatus === 'available'
      ? 0
      : relevantStatus === 'limited'
        ? chainAvailableMva >= powerMw
          ? 0
          : 1.5
        : Math.max(
            1,
            (relevantBottleneckMetrics.expectedResolutionYear ?? local.year + 3) - local.year,
          );

  const powerLabel =
    powerMw < 0.5 ? `${Math.round(powerMw * 1000)} kW` : `${powerMw} MW`;

  // 1. Vast contract (Firm ATO / Kleinverbruik aansluiting)
  const vastDirect =
    (relevantStatus === 'available' || relevantStatus === 'limited') &&
    chainAvailableMva >= powerMw;
  const vastEval: ContractOptionEvaluation = {
    type: 'vast',
    label: isSmallConsumer ? 'Standaard aansluiting (≤ 3×80A)' : 'Vast transportrecht (ATO)',
    feasibility: vastDirect ? 'direct' : 'wachtrij',
    availableMw: Number(chainAvailableMva.toFixed(1)),
    estimatedWaitYears: vastDirect ? 0 : baseWaitYears,
    timeSavedYears: 0,
    summary: vastDirect
      ? isSmallConsumer
        ? `Direct aansluitbaar op de lokale ${state.node.level}-trafo (${local.peakLoadPct}% bezet) — kleinverbruik ≤ 3×80A valt buiten de HS-wachtrij.`
        : `Direct aansluitbaar: ${chainAvailableMva.toFixed(1)} MVA vaste ruimte beschikbaar langs de hele keten.`
      : `Lokale/keten-capaciteit vol (${relevantBottleneckNode.name} op ${relevantBottleneckMetrics.peakLoadPct}%). Verwachte wachttijd ca. ${baseWaitYears} jaar.`,
  };

  // 2. TDTR (Tijdsblokgebonden / Slim laden & dynamisch tarief)
  const profileTdtrBoost =
    profile === 'laadplein_logistiek' ||
    profile === 'batterij_opslag' ||
    profile === 'thuis_kleinzakelijk'
      ? 1.15
      : profile === 'zonnepark'
        ? 0.85
        : 0.95;
  const tdtrEffectiveMw = Number((chainTdtrMw * profileTdtrBoost).toFixed(1));
  const tdtrFeasible =
    vastDirect ||
    (freeHours >= 7 &&
      tdtrEffectiveMw >= powerMw &&
      relevantStatus !== 'congested');
  const tdtrLimitedPossible =
    !tdtrFeasible &&
    freeHours >= 5 &&
    tdtrEffectiveMw >= powerMw * 0.7 &&
    relevantStatus === 'congested';
  const tdtrWait = vastDirect
    ? 0
    : tdtrFeasible
      ? 0.5
      : tdtrLimitedPossible
        ? Math.max(1, Number((baseWaitYears * 0.5).toFixed(1)))
        : baseWaitYears;

  const tdtrEval: ContractOptionEvaluation = {
    type: 'tdtr',
    label: isSmallConsumer ? 'Slim laden / Dynamisch (Daluren)' : 'TDTR (Tijdsblokgebonden)',
    feasibility: vastDirect ? 'direct' : tdtrFeasible ? 'met_flex' : 'wachtrij',
    availableMw: tdtrEffectiveMw,
    estimatedWaitYears: tdtrWait,
    timeSavedYears: Number(Math.max(0, baseWaitYears - tdtrWait).toFixed(1)),
    summary: vastDirect
      ? 'Niet vereist — standaard aansluiting past al direct (wel financieel slim buiten piekuren).'
      : tdtrFeasible
        ? `Haalbaar buiten piekuren (${freeHours}u/dag vrij, ~${tdtrEffectiveMw} MW ruimte). Bespaart ~${Math.max(0, baseWaitYears - tdtrWait).toFixed(1)} jaar.`
        : `Onvoldoende daluren (${freeHours}u/dag) of te kleine daluurruimte (${tdtrEffectiveMw} MW) voor ${powerLabel}.`,
  };

  // 3. Non-firm ATO (Afregelbaar tijdens piekuren)
  const nonFirmCapacity = Number(
    (
      chainAvailableMva +
      Math.min(local.firmCapacityMva * 0.25, relevantBottleneckMetrics.firmCapacityMva * 0.14) *
        (relevantStatus === 'congested' ? 0.35 : 0.95)
    ).toFixed(1),
  );
  const nonFirmFeasible =
    vastDirect ||
    (relevantStatus !== 'congested' && nonFirmCapacity >= powerMw) ||
    (relevantStatus === 'congested' && freeHours >= 4 && nonFirmCapacity >= powerMw * 1.1);
  const nonFirmWait = vastDirect ? 0 : nonFirmFeasible ? 0.5 : baseWaitYears;

  const nonFirmEval: ContractOptionEvaluation = {
    type: 'non_firm_ato',
    label: isSmallConsumer ? 'Netbewust / Vermogenssturing (HEMS)' : 'Non-firm ATO (85% uren)',
    feasibility: vastDirect ? 'direct' : nonFirmFeasible ? 'met_flex' : 'wachtrij',
    availableMw: nonFirmCapacity,
    estimatedWaitYears: nonFirmWait,
    timeSavedYears: Number(Math.max(0, baseWaitYears - nonFirmWait).toFixed(1)),
    summary: vastDirect
      ? 'Standaard aansluiting is al beschikbaar zonder afregeling.'
      : nonFirmFeasible
        ? `Mogelijk met automatische piek-begrenzing (ca. 5–12% uren/jaar). Direct inpasbaar tot ~${nonFirmCapacity} MW.`
        : `Te structurele overbelasting op ${relevantBottleneckNode.name} voor afregelbare aansluiting op ${powerLabel}.`,
  };

  // 4. Met Batterij-peakshaving (verlaagt netpiek met 55%)
  const netPeakNeeded = Number((powerMw * 0.45).toFixed(3));
  const batteryAvailable = Number(
    (
      chainAvailableMva +
      (local.batterySuitabilityScore >= 80
        ? Math.max(tdtrEffectiveMw * 0.65, local.firmCapacityMva * 0.12)
        : tdtrEffectiveMw * 0.35)
    ).toFixed(1),
  );
  const batteryFeasible =
    vastDirect ||
    (local.batterySuitabilityScore >= 75 &&
      batteryAvailable >= netPeakNeeded &&
      (relevantStatus !== 'congested' || freeHours >= 5 || local.batterySuitabilityScore >= 86));
  const batteryWait = vastDirect ? 0 : batteryFeasible ? 0.5 : Math.max(1, baseWaitYears - 1);

  const batteryEval: ContractOptionEvaluation = {
    type: 'batterij_combi',
    label: isSmallConsumer ? 'Thuis- / MKB-batterij (Peakshaving)' : 'Aansluiting + Batterij (Peakshaving)',
    feasibility: vastDirect ? 'direct' : batteryFeasible ? 'met_flex' : 'wachtrij',
    availableMw: batteryAvailable,
    estimatedWaitYears: batteryWait,
    timeSavedYears: Number(Math.max(0, baseWaitYears - batteryWait).toFixed(1)),
    summary: vastDirect
      ? 'Direct aansluitbaar zonder batterijbuffer.'
      : batteryFeasible
        ? `Peakshaving vlakt de piekvraag af met ~55% (batterijscore ${local.batterySuitabilityScore}/100) en voorkomt wijktrafo-overbelasting.`
        : `Batterij helpt, maar netto capaciteitstekort op ${relevantBottleneckNode.name} blijft te groot voor ${powerLabel}.`,
  };

  const options: ContractOptionEvaluation[] = [vastEval, tdtrEval, nonFirmEval, batteryEval];

  // 5. Cable pooling (vooral bij invoeding / opwek)
  if (direction === 'invoeding') {
    const cpScore = local.cablePoolingScore;
    const cpMaxMw = Number((local.firmCapacityMva * (cpScore / 100) * 0.35).toFixed(1));
    const cpFeasible = vastDirect || (cpScore >= 72 && cpMaxMw >= powerMw * 0.6);
    const cpWait = vastDirect ? 0 : cpFeasible ? 0.5 : baseWaitYears;

    options.push({
      type: 'cable_pooling',
      label: 'Cable pooling (Aansluiting delen)',
      feasibility: vastDirect ? 'direct' : cpFeasible ? 'met_flex' : 'wachtrij',
      availableMw: cpMaxMw,
      estimatedWaitYears: cpWait,
      timeSavedYears: Number(Math.max(0, baseWaitYears - cpWait).toFixed(1)),
      summary: vastDirect
        ? 'Eigen vaste invoedingsaansluiting past direct.'
        : cpFeasible
          ? `Sterke wind/zon complementariteit (score ${cpScore}/100): bestaande aansluiting delen maakt tot ~${cpMaxMw} MW direct mogelijk!`
          : `Beperkte cable-pooling kans (score ${cpScore}/100) door tekort aan complementaire bestaande opwek.`,
    });
  }

  return options;
}

export function getSelectedContractEvaluation(
  state: EffectiveNodeState,
  input: ConnectionCheckInput,
): ContractOptionEvaluation {
  const all = evaluateConnectionOptions(state, input);
  const exact = all.find((opt) => opt.type === input.contractType);
  return exact ?? all[0];
}

export const CONTRACT_LABELS: Record<ContractOptionType, string> = {
  vast: 'Vast contract (ATO)',
  tdtr: 'TDTR (Daluren)',
  non_firm_ato: 'Non-firm ATO',
  batterij_combi: 'Met Batterij',
  cable_pooling: 'Cable pooling',
};
