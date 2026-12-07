export type PersonaId = 'thuis' | 'bedrijf' | 'opwek' | 'regio' | 'expert';

export type Direction = 'afname' | 'invoeding';

export type CapacityStatus =
  | 'available'
  | 'limited'
  | 'peak_flex'
  | 'investigation'
  | 'congested';

export type ChainLinkId =
  | 'ehs'
  | 'koppelstation'
  | 'hs'
  | 'onderstation'
  | 'ms'
  | 'wijkstation'
  | 'ls';

export type MapFocusTier = 'chain' | 'ehs' | 'hs' | 'ms' | 'ls';

export type ColorMode =
  | 'status'
  | 'bottleneck'
  | 'year_free'
  | 'queue'
  | 'hourly_load';

export type GridOperator =
  | 'Liander'
  | 'Enexis'
  | 'Stedin'
  | 'Westland Infra'
  | 'Coteq'
  | 'Rendo';

export type ThuisOption = 'warmtepomp' | 'laadpaal' | 'zonnepanelen' | 'verzwaring';
export type OpwekAsset = 'zonnepark' | 'windpark' | 'batterij';
export type RegioTarget = 'woningbouw' | 'bedrijventerrein' | 'industrie';
export type ContractOptionType =
  | 'vast'
  | 'tdtr'
  | 'non_firm_ato'
  | 'batterij_combi'
  | 'cable_pooling';

export type DelayScenario = 0 | 2;
export type Season = 'winter' | 'summer';

export interface KoppelStation {
  id: string;
  name: string;
  code: string;
  voltageKv: 380 | 220;
  province: string;
  coords: [number, number];
  /** Basisbelasting EHS 380/220 kV (%) in 2026 voor afname / invoeding */
  ehsLoadAfnamePct: number;
  ehsLoadInvoedingPct: number;
  ehsCapacityMva: number;
  /** Koppelstation 380/150 kV basisbelasting (%) in 2026 */
  koppelLoadAfnamePct: number;
  koppelLoadInvoedingPct: number;
  koppelCapacityMva: number;
  ehsUpgradeYear?: number;
  ehsUpgradeName?: string;
  ehsUpgradeMva?: number;
  queueAfnameMw: number;
  queueInvoedingMw: number;
}

export interface HvLine {
  id: string;
  fromId: string;
  toId: string;
  voltageKv: 380 | 220;
  name: string;
  plannedYear?: number;
}

export interface ServiceAreaRaw {
  id: string;
  name: string;
  stationName: string;
  province: string;
  operator: GridOperator;
  koppelId: string;
  coords: [number, number];
  description: string;
  /** Basisbelasting (%) per lokale laag in 2026 (afname / invoeding) */
  hsLoad: [number, number];
  osLoad: [number, number];
  msLoad: [number, number];
  wijkLoad: [number, number];
  lsLoad: [number, number];
  /** Nominale MVA-capaciteit voor [hs, os, ms, wijk, ls] */
  capacitiesMva: [number, number, number, number, number];
  /** Wachtrij in MW [afname, invoeding] en aantal aanvragen */
  queueMw: [number, number];
  queueCount: [number, number];
  /** Profieltype voor 24-uurs curve */
  afnameProfile: 'baseload' | 'business' | 'residential' | 'mixed';
  invoedingProfile: 'solar' | 'wind_solar' | 'mixed';
  /** Formeel congestieonderzoek actief op [afname, invoeding] */
  investigation?: [boolean, boolean];
  /** Transitie-indicatoren */
  cablePoolingScore: number;
  batterySuitabilityScore: number;
  gopacsFlexMw: [number, number];
  plannedHomes?: number;
  energyHub?: boolean;
  /** Geplande regionale/lokale uitbreiding */
  upgrade?: {
    year: number;
    targetLink: 'hs' | 'onderstation' | 'ms' | 'wijkstation' | 'ls';
    name: string;
    addedMva: number;
    direction: Direction | 'both';
  };
}

export interface ServiceArea extends ServiceAreaRaw {
  polygon: [number, number][];
}

export interface LinkEvaluation {
  id: ChainLinkId;
  label: string;
  voltageLabel: string;
  operator: string;
  capacityMva: number;
  peakLoadPct: number;
  activeLoadPct: number; // voor gekozen uur of piek
  status: CapacityStatus;
  countsForUser: boolean;
  isConnectionPoint: boolean;
  isBottleneck: boolean;
  queueMw: number;
  queueCount: number;
  upgradeYear?: number;
  upgradeName?: string;
  upgradeCompleted: boolean;
  offPeakFreeHours: number;
}

export interface ContractOptionEvaluation {
  type: ContractOptionType;
  label: string;
  feasibility: 'direct' | 'met_flex' | 'wachtrij';
  estimatedWaitYears: number;
  timeSavedYears: number;
  summary: string;
}

export interface AreaEvaluation {
  area: ServiceArea;
  koppel: KoppelStation;
  direction: Direction;
  year: number;
  delayYears: DelayScenario;
  season: Season;
  selectedHour: number | null; // null = piekuur, 0..23 = specifiek uur
  connectionLink: ChainLinkId;
  activeLinksCount: number;
  links: LinkEvaluation[];
  /** Status zonder flex (puur vast contract) */
  fixedStatus: CapacityStatus;
  /** Effectieve status met/zonder centrale flex-schakelaar */
  effectiveStatus: CapacityStatus;
  /** Of de centrale flex-schakelaar deze plek zichtbaar heeft 'opengezet' */
  unlockedByFlex: boolean;
  /** Zwakste schakel die meetelt voor deze vraag */
  bottleneckLink: LinkEvaluation;
  /** Of het knelpunt hoger zit dan het lokale aansluitpunt (doorwerking) */
  isCascaded: boolean;
  /** Eerste jaar (2026..2035) waarop het gebied ruimte krijgt, of null (>2035) */
  yearWithSpace: number | null;
  /** Totale relevante wachtrij in MW & aanvragen */
  totalQueueMw: number;
  totalQueueCount: number;
  /** 24-uurs belasting (%) van het maatgevende knelpunt voor Winter en Zomer */
  hourlyWinterPct: number[];
  hourlySummerPct: number[];
  offPeakFreeHoursWinter: number;
  offPeakFreeHoursSummer: number;
  /** 10-jaars vooruitblik (2026..2035) */
  forecast: Array<{
    year: number;
    status: CapacityStatus;
    hasUpgrade: boolean;
    upgradeLabel?: string;
  }>;
  /** Alle 4/5 contractopties voor de vergelijker */
  contractOptions: ContractOptionEvaluation[];
  /** Actieve belasting (%) voor de kaartkleurmodus 'hourly_load' */
  mapHourLoadPct: number;
}

export interface UserQueryState {
  persona: PersonaId;
  direction: Direction;
  powerMw: number;
  includeFlex: boolean;
  selectedContract: ContractOptionType;
  thuisOption: ThuisOption;
  opwekAsset: OpwekAsset;
  regioTarget: RegioTarget;
  expertConnectionLink: ChainLinkId;
  focusTier: MapFocusTier;
  colorMode: ColorMode;
  year: number;
  delayYears: DelayScenario;
  season: Season;
  selectedHour: number | null;
}
