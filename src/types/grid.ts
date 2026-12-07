export type GridLevel = 'HS' | 'TS' | 'MS' | 'LS';

export type Direction = 'afname' | 'invoeding';

export type CapacityStatus =
  | 'available'
  | 'limited'
  | 'peak_flex'
  | 'investigation'
  | 'congested';

export type PersonaId = 'thuis' | 'bedrijf' | 'opwek' | 'gemeente' | 'netbeheerder';

export type DeepDiveRegionId = 'utrecht' | 'brainport' | 'flevoland';

export type GridOperator =
  | 'TenneT'
  | 'Liander'
  | 'Enexis'
  | 'Stedin'
  | 'Westland Infra'
  | 'Coteq'
  | 'Rendo';

export type LoadProfileType =
  | 'thuis_kleinzakelijk'
  | 'kantoor_industrie'
  | 'laadplein_logistiek'
  | 'woningbouw'
  | 'zonnepark'
  | 'windpark'
  | 'batterij_opslag';

export type ContractOptionType =
  | 'vast'
  | 'tdtr'
  | 'non_firm_ato'
  | 'batterij_combi'
  | 'cable_pooling';

export interface DirectionalMetrics {
  /** Vaste transportcapaciteit (N-1 veilig) in MVA in basisjaar 2026 */
  firmCapacityMva: number;
  /** Gecontracteerde + actuele piekbelasting in MVA in 2026 */
  allocatedMva: number;
  /** Autonome jaarlijkse belastinggroei in % (bijv. 2.5 = +2.5% per jaar) */
  annualGrowthPct: number;
  /** Aantal aanvragen in de wachtrij in 2026 */
  queueCount: number;
  /** Totaal gevraagd vermogen in de wachtrij in MVA in 2026 */
  queueMva: number;
  /** Congestiemanagement / GOPACS benodigd flexibel vermogen in MW */
  flexNeedMw: number;
  /** Of congestiemanagement (biedplicht / GOPACS) actief is */
  congestionMgmtActive: boolean;
  /** Of er formeel congestieonderzoek loopt (oranje status indien niet al rood) */
  investigationActive: boolean;
  /** Geschatte extra beschikbare ruimte buiten piekuren (TDTR) in MW */
  tdtrAvailableMw: number;
  /** Geschiktheidsscore voor cable pooling (0-100) */
  cablePoolingScore: number;
  /** Geschiktheidsscore voor batterij-opslag (0-100) */
  batterySuitabilityScore: number;
  /** Verwacht jaar van structurele oplossing (indien congestie) */
  expectedResolutionYear?: number;
  /** 24-uurs belastingprofiel (00:00-23:00) op een typische winterwerkdag als % van piekbelasting (0..1) */
  hourlyShapeWinter: number[];
  /** 24-uurs belastingprofiel (00:00-23:00) op een typische zonnige zomerdag als % van piekbelasting (0..1) */
  hourlyShapeSummer: number[];
}

export interface GridNode {
  id: string;
  name: string;
  code: string;
  level: GridLevel;
  voltageKv: number;
  operator: GridOperator;
  province: string;
  parentId?: string;
  deepDiveRegion?: DeepDiveRegionId;
  coords: [number, number];
  /** Polygon voor MS-voedingsgebieden of LS-wijken */
  polygon?: [number, number][];
  /** Korte gebiedsomschrijving / verhaal */
  description: string;
  /** Aantal geplande woningen of bedrijven in dit gebied (voor gemeente/planoloog view) */
  plannedHomes?: number;
  businessPark?: boolean;
  energyHubCandidate?: boolean;
  afname: DirectionalMetrics;
  invoeding: DirectionalMetrics;
}

export interface GridLine {
  id: string;
  fromId: string;
  toId: string;
  voltageKv: number;
  level: 'HS' | 'TS' | 'MS';
  name: string;
  /** Als de verbinding pas vanaf een bepaald jaar in bedrijf komt */
  plannedYear?: number;
}

export interface GridUpgradeProject {
  id: string;
  name: string;
  operator: GridOperator;
  targetNodeIds: string[];
  completionYear: number;
  addedCapacityMva: number;
  direction: Direction | 'both';
  investmentMeur: number;
  status: 'in_uitvoering' | 'vergunning' | 'studie';
  description: string;
  coords: [number, number];
}

export interface ContextOverlayItem {
  id: string;
  name: string;
  type: 'woningbouw' | 'energiehub' | 'cable_pooling' | 'batterij';
  coords: [number, number];
  region?: DeepDiveRegionId;
  metricLabel: string;
  description: string;
  linkedNodeId: string;
}

export interface ConnectionCheckInput {
  enabled: boolean;
  direction: Direction;
  powerMw: number;
  profile: LoadProfileType;
  contractType: ContractOptionType;
}

export interface ContractOptionEvaluation {
  type: ContractOptionType;
  label: string;
  feasibility: 'direct' | 'met_flex' | 'wachtrij';
  availableMw: number;
  estimatedWaitYears: number;
  timeSavedYears: number;
  summary: string;
}

export interface ProjectedNodeMetrics {
  year: number;
  direction: Direction;
  firmCapacityMva: number;
  allocatedMva: number;
  availableMva: number;
  peakLoadPct: number;
  queueCount: number;
  queueMva: number;
  flexNeedMw: number;
  tdtrAvailableMw: number;
  congestionMgmtActive: boolean;
  investigationActive: boolean;
  cablePoolingScore: number;
  batterySuitabilityScore: number;
  expectedResolutionYear?: number;
  /** 24 uurs-waarden als % van firmCapacityMva (kan > 100 zijn) */
  hourlyLoadWinterPct: number[];
  /** 24 uurs-waarden als % van firmCapacityMva (kan > 100 zijn) */
  hourlyLoadSummerPct: number[];
  /** Aantal uren per dag (gemiddeld/worst-case seizoen) met >= 25% vrije restruimte */
  offPeakFreeHoursWinter: number;
  offPeakFreeHoursSummer: number;
  localStatus: CapacityStatus;
  appliedUpgrades: GridUpgradeProject[];
  upcomingUpgrades: GridUpgradeProject[];
}

export interface EffectiveNodeState {
  node: GridNode;
  local: ProjectedNodeMetrics;
  effectiveStatus: CapacityStatus;
  isCascaded: boolean;
  bottleneckNode: GridNode;
  bottleneckMetrics: ProjectedNodeMetrics;
  /** Verticale keten van hoogste netvlak (HS) naar deze node */
  ancestorChain: Array<{
    node: GridNode;
    metrics: ProjectedNodeMetrics;
    isBottleneck: boolean;
  }>;
  /** Directe onderliggende kind-nodes (indien aanwezig) */
  childrenIds: string[];
}

export interface PersonaConfig {
  id: PersonaId;
  label: string;
  shortLabel: string;
  tagline: string;
  defaultDirection: Direction;
  defaultLevels: Record<GridLevel, boolean>;
  defaultOverlays: {
    lines: boolean;
    cascadingHatch: boolean;
    upgrades: boolean;
    contextItems: boolean;
  };
  highlightedContextTypes: ContextOverlayItem['type'][];
  defaultConnectionProfile: LoadProfileType;
  defaultContractType: ContractOptionType;
  defaultPowerMw: number;
  openCheckTabByDefault: boolean;
}
