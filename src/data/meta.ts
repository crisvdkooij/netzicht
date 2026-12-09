import type {
  CapacityStatus,
  ChainLinkId,
  ColorMode,
  MapFocusTier,
  PersonaId,
} from '../types/vnext';

export interface PersonaMeta {
  id: PersonaId;
  label: string;
  shortLabel: string;
  questionHeading: string;
  questionSub: string;
  defaultDirection: 'afname' | 'invoeding';
  defaultFocusTier: MapFocusTier;
  defaultColorMode: ColorMode;
}

export const PERSONA_META: Record<PersonaId, PersonaMeta> = {
  thuis: {
    id: 'thuis',
    label: 'Thuis & Kleinzakelijk',
    shortLabel: 'Thuis',
    questionHeading: 'Kan het bij mij thuis of op de zaak?',
    questionSub: 'Kies wat je wilt aansluiten (t/m 3×80A). Alleen het wijkstation en het net in de straat tellen mee.',
    defaultDirection: 'afname',
    defaultFocusTier: 'chain',
    defaultColorMode: 'status',
  },
  bedrijf: {
    id: 'bedrijf',
    label: 'Bedrijf & Grootverbruiker',
    shortLabel: 'Bedrijf',
    questionHeading: 'Is er ruimte voor mijn bedrijf?',
    questionSub: 'Stel je vermogen in — je aansluit-netvlak verschuift automatisch mee. Test ook direct het effect van flex.',
    defaultDirection: 'afname',
    defaultFocusTier: 'chain',
    defaultColorMode: 'status',
  },
  opwek: {
    id: 'opwek',
    label: 'Opwek & Opslag',
    shortLabel: 'Opwek',
    questionHeading: 'Waar kan ik invoeden of opslaan?',
    questionSub: 'Voor zonneparken, windparken en batterijen: vergelijk vaste ruimte met aansluiting delen en middag-flex.',
    defaultDirection: 'invoeding',
    defaultFocusTier: 'chain',
    defaultColorMode: 'status',
  },
  regio: {
    id: 'regio',
    label: 'Regio & Beleid',
    shortLabel: 'Regio',
    questionHeading: 'Waar knelt het, en tot wanneer?',
    questionSub: 'Voor gemeenten, provincies en RES-regio’s: bekijk knelpunt-netvlak, wachtrijen en vertragingsrisico’s.',
    defaultDirection: 'afname',
    defaultFocusTier: 'chain',
    defaultColorMode: 'status',
  },
  expert: {
    id: 'expert',
    label: 'Netexpert & Regie',
    shortLabel: 'Expert',
    questionHeading: 'Alle 7 schakels, alle cijfers',
    questionSub: 'Isoleer elk netvlak, bekijk exacte MVA-capaciteit en schuif met de uur-slider door de dag over heel NL.',
    defaultDirection: 'afname',
    defaultFocusTier: 'chain',
    defaultColorMode: 'hourly_load',
  },
};

export const PERSONA_ORDER: PersonaId[] = ['thuis', 'bedrijf', 'opwek', 'regio', 'expert'];

export const STATUS_META: Record<
  CapacityStatus,
  {
    label: string;
    plainLabel: string;
    thuisLabel: string;
    shortLabel: string;
    symbol: string;
    color: string;
    badgeBg: string;
    badgeText: string;
    textLight: string;
    textDark: string;
    fillLight: string;
    fillDark: string;
    severity: number;
  }
> = {
  available: {
    label: 'Ruim beschikbaar',
    plainLabel: 'Ruim beschikbaar',
    thuisLabel: 'Kan direct',
    shortLabel: 'Ruim',
    symbol: '✓',
    color: '#10b981',
    badgeBg: '#047857',
    badgeText: '#ffffff',
    textLight: '#047857',
    textDark: '#34d399',
    fillLight: '#10b981',
    fillDark: '#10b981',
    severity: 0,
  },
  limited: {
    label: 'Beperkte ruimte',
    plainLabel: 'Beperkte ruimte',
    thuisLabel: 'Kan, net is krap',
    shortLabel: 'Beperkt',
    symbol: '~',
    color: '#eab308',
    badgeBg: '#facc15',
    badgeText: '#0f172a',
    textLight: '#854d0e',
    textDark: '#fde047',
    fillLight: '#eab308',
    fillDark: '#ca8a04',
    severity: 1,
  },
  peak_flex: {
    label: 'Alleen buiten de piek (TDTR/flex)',
    plainLabel: 'Mogelijk buiten piekuren',
    thuisLabel: 'Kan met slim sturen',
    shortLabel: 'Piek / Flex',
    symbol: '⚡',
    color: '#8b5cf6',
    badgeBg: '#6d28d9',
    badgeText: '#ffffff',
    textLight: '#6d28d9',
    textDark: '#c4b5fd',
    fillLight: '#8b5cf6',
    fillDark: '#7c3aed',
    severity: 2,
  },
  investigation: {
    label: 'Congestieonderzoek',
    plainLabel: 'Onderzoek naar ruimte',
    thuisLabel: 'In onderzoek',
    shortLabel: 'Onderzoek',
    symbol: '?',
    color: '#f97316',
    badgeBg: '#c2410c',
    badgeText: '#ffffff',
    textLight: '#c2410c',
    textDark: '#fdba74',
    fillLight: '#f97316',
    fillDark: '#ea580c',
    severity: 3,
  },
  congested: {
    label: 'Geen ruimte, wachtrij',
    plainLabel: 'Geen vaste ruimte, wachtrij',
    thuisLabel: 'Eerst netverzwaring',
    shortLabel: 'Wachtrij',
    symbol: '×',
    color: '#ef4444',
    badgeBg: '#b91c1c',
    badgeText: '#ffffff',
    textLight: '#b91c1c',
    textDark: '#fca5a5',
    fillLight: '#ef4444',
    fillDark: '#dc2626',
    severity: 4,
  },
};

export const TIER_GROUP_COLORS: Record<'ehs' | 'hs' | 'ms' | 'ls', string> = {
  ehs: '#0369a1',
  hs: '#0f766e',
  ms: '#4338ca',
  ls: '#be185d',
};

export const CHAIN_LINK_META: Record<
  ChainLinkId,
  {
    label: string;
    plainLabel: string;
    shortLabel: string;
    voltageLabel: string;
    color: string;
    tierGroup: 'ehs' | 'hs' | 'ms' | 'ls';
    order: number;
  }
> = {
  ehs: {
    label: 'EHS-net (landelijk)',
    plainLabel: 'Landelijk hoogspanningsnet',
    shortLabel: 'EHS',
    voltageLabel: '380 · 220 kV',
    color: '#0369a1',
    tierGroup: 'ehs',
    order: 0,
  },
  koppelstation: {
    label: 'Koppelstation',
    plainLabel: 'Landelijk verdeelstation',
    shortLabel: 'Koppel',
    voltageLabel: '380/150 kV',
    color: '#075985',
    tierGroup: 'ehs',
    order: 1,
  },
  hs: {
    label: 'HS-net (regionaal)',
    plainLabel: 'Regionaal transportnet',
    shortLabel: 'HS',
    voltageLabel: '150 · 110 kV',
    color: '#0f766e',
    tierGroup: 'hs',
    order: 2,
  },
  onderstation: {
    label: 'Onderstation',
    plainLabel: 'Regionaal onderstation',
    shortLabel: 'OS',
    voltageLabel: '150/10–50 kV',
    color: '#115e59',
    tierGroup: 'hs',
    order: 3,
  },
  ms: {
    label: 'MS-net (distributie)',
    plainLabel: 'Wijk- en bedrijvennet',
    shortLabel: 'MS',
    voltageLabel: '10–20 kV',
    color: '#4338ca',
    tierGroup: 'ms',
    order: 4,
  },
  wijkstation: {
    label: 'Wijkstation',
    plainLabel: 'Transformatorhuisje in de wijk',
    shortLabel: 'Wijktrafo',
    voltageLabel: '10/0,4 kV',
    color: '#7e22ce',
    tierGroup: 'ls',
    order: 5,
  },
  ls: {
    label: 'LS-net (in de straat)',
    plainLabel: 'Kabel in de straat',
    shortLabel: 'LS',
    voltageLabel: '0,4 kV',
    color: '#be185d',
    tierGroup: 'ls',
    order: 6,
  },
};

export const CHAIN_ORDER: ChainLinkId[] = [
  'ehs',
  'koppelstation',
  'hs',
  'onderstation',
  'ms',
  'wijkstation',
  'ls',
];

export const BEDRIJF_PRESETS = [
  { label: 'Supermarkt', powerMw: 0.15, unitLabel: '150 kW' },
  { label: 'Distributie', powerMw: 2.0, unitLabel: '2,0 MW' },
  { label: 'Laadplein', powerMw: 8.0, unitLabel: '8,0 MW' },
  { label: 'Datacenter', powerMw: 60.0, unitLabel: '60 MW' },
  { label: 'Elektrolyser', powerMw: 250.0, unitLabel: '250 MW' },
];

export const COLOR_MODE_LABELS: Record<ColorMode, string> = {
  status: 'Status',
  bottleneck: 'Knelpunt-netvlak',
  year_free: 'Jaar met ruimte',
  queue: 'Wachtrij (MW)',
  hourly_load: 'Belasting per uur',
};

export const BOTTLENECK_COLORS: Record<'none' | 'ehs' | 'hs' | 'ms' | 'ls', { label: string; plainLabel: string; color: string }> = {
  none: { label: 'Geen knelpunt', plainLabel: 'Geen knelpunt', color: '#10b981' },
  ehs: { label: 'EHS · landelijk net (380/220 kV)', plainLabel: 'Landelijk net (380/220 kV)', color: TIER_GROUP_COLORS.ehs },
  hs: { label: 'HS · regionaal transport (150 kV)', plainLabel: 'Regionaal net (150 kV)', color: TIER_GROUP_COLORS.hs },
  ms: { label: 'MS · middenspanning (10–20 kV)', plainLabel: 'Wijk- & bedrijvennet (10–20 kV)', color: TIER_GROUP_COLORS.ms },
  ls: { label: 'LS · wijk & straat (0,4 kV)', plainLabel: 'Wijktrafo & straat (0,4 kV)', color: TIER_GROUP_COLORS.ls },
};

export const YEAR_FREE_BUCKETS = [
  { id: 'now', label: 'Nu al ruimte', color: '#10b981' },
  { id: '27_28', label: '2027–2028', color: '#84cc16' },
  { id: '29_30', label: '2029–2030', color: '#eab308' },
  { id: '31_32', label: '2031–2032', color: '#f97316' },
  { id: '33_35', label: '2033–2035', color: '#ef4444' },
  { id: 'after', label: 'Na 2035', color: '#991b1b' },
] as const;

export const QUEUE_BUCKETS = [
  { id: 'q0', label: 'Geen wachtrij', color: '#10b981' },
  { id: 'q20', label: '< 20 MW', color: '#84cc16' },
  { id: 'q50', label: '20 – 50 MW', color: '#eab308' },
  { id: 'q100', label: '50 – 100 MW', color: '#f97316' },
  { id: 'q200', label: '100 – 200 MW', color: '#ef4444' },
  { id: 'q200p', label: '> 200 MW', color: '#991b1b' },
] as const;

export const HOURLY_BUCKETS = [
  { id: 'h50', label: '< 50% (ruim)', color: '#0ea5e9' },
  { id: 'h70', label: '50 – 70%', color: '#38bdf8' },
  { id: 'h85', label: '70 – 85%', color: '#facc15' },
  { id: 'h100', label: '85 – 100%', color: '#f97316' },
  { id: 'h100p', label: '> 100% (overbelast)', color: '#dc2626' },
] as const;
