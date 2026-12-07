import type { PersonaConfig, PersonaId, DeepDiveRegionId, CapacityStatus, GridLevel } from '../types/grid';

export const PERSONAS: Record<PersonaId, PersonaConfig> = {
  thuis: {
    id: 'thuis',
    label: 'Thuis & Kleinzakelijk',
    shortLabel: 'Thuis / MKB',
    tagline: 'Check je wijktrafo (0,4 kV), risico op avondpiek of zonnepaneel-uitval en verzwaring tot 3×80A.',
    defaultDirection: 'afname',
    defaultLevels: { HS: false, TS: false, MS: true, LS: true },
    defaultOverlays: {
      lines: false,
      cascadingHatch: true,
      upgrades: true,
      contextItems: true,
    },
    highlightedContextTypes: ['woningbouw', 'batterij'],
    defaultConnectionProfile: 'thuis_kleinzakelijk',
    defaultContractType: 'vast',
    defaultPowerMw: 0.035,
    openCheckTabByDefault: false,
  },
  bedrijf: {
    id: 'bedrijf',
    label: 'Bedrijf & Grootverbruiker',
    shortLabel: 'Bedrijf / Afname',
    tagline: 'Zoek beschikbare afnameruimte, vergelijk Vast vs. TDTR / batterij en zie echte wachttijden.',
    defaultDirection: 'afname',
    defaultLevels: { HS: true, TS: true, MS: true, LS: false },
    defaultOverlays: {
      lines: true,
      cascadingHatch: true,
      upgrades: true,
      contextItems: true,
    },
    highlightedContextTypes: ['energiehub', 'batterij'],
    defaultConnectionProfile: 'laadplein_logistiek',
    defaultContractType: 'tdtr',
    defaultPowerMw: 2.5,
    openCheckTabByDefault: true,
  },
  opwek: {
    id: 'opwek',
    label: 'Opwek & Cable-pooling',
    shortLabel: 'Opwek & Flex',
    tagline: 'Ontdek invoedingsruimte, middagpiek-flexibiliteit, cable-pooling hotspots en batterijlocaties.',
    defaultDirection: 'invoeding',
    defaultLevels: { HS: true, TS: true, MS: true, LS: false },
    defaultOverlays: {
      lines: true,
      cascadingHatch: true,
      upgrades: true,
      contextItems: true,
    },
    highlightedContextTypes: ['cable_pooling', 'batterij'],
    defaultConnectionProfile: 'zonnepark',
    defaultContractType: 'cable_pooling',
    defaultPowerMw: 6,
    openCheckTabByDefault: false,
  },
  gemeente: {
    id: 'gemeente',
    label: 'Gemeente & Planoloog',
    shortLabel: 'Gemeente / RES',
    tagline: 'Plan woningbouw en bedrijventerreinen langs MS/LS-knelpunten en tijdlijnen tot 2035.',
    defaultDirection: 'afname',
    defaultLevels: { HS: false, TS: true, MS: true, LS: true },
    defaultOverlays: {
      lines: false,
      cascadingHatch: true,
      upgrades: true,
      contextItems: true,
    },
    highlightedContextTypes: ['woningbouw', 'energiehub'],
    defaultConnectionProfile: 'woningbouw',
    defaultContractType: 'vast',
    defaultPowerMw: 3.5,
    openCheckTabByDefault: false,
  },
  netbeheerder: {
    id: 'netbeheerder',
    label: 'Netbeheerder & Congestie',
    shortLabel: 'Netbeheerder',
    tagline: 'Volledig topologie-inzicht over alle 4 netvlakken, wachtrijen in MVA en GOPACS flexbehoefte.',
    defaultDirection: 'afname',
    defaultLevels: { HS: true, TS: true, MS: true, LS: true },
    defaultOverlays: {
      lines: true,
      cascadingHatch: true,
      upgrades: true,
      contextItems: false,
    },
    highlightedContextTypes: ['energiehub', 'batterij', 'cable_pooling', 'woningbouw'],
    defaultConnectionProfile: 'kantoor_industrie',
    defaultContractType: 'tdtr',
    defaultPowerMw: 10,
    openCheckTabByDefault: false,
  },
};

export const PERSONA_ORDER: PersonaId[] = ['thuis', 'bedrijf', 'opwek', 'gemeente', 'netbeheerder'];

export const STATUS_META: Record<
  CapacityStatus,
  {
    label: string;
    shortLabel: string;
    color: string;
    fillLight: string;
    fillDark: string;
    bgBadge: string;
    textBadge: string;
    borderBadge: string;
    severity: number;
    description: string;
  }
> = {
  available: {
    label: 'Ruim beschikbaar',
    shortLabel: 'Ruim',
    color: '#16a34a',
    fillLight: '#22c55e',
    fillDark: '#16a34a',
    bgBadge: 'bg-emerald-500/15',
    textBadge: 'text-emerald-700 dark:text-emerald-300',
    borderBadge: 'border-emerald-500/30',
    severity: 0,
    description: 'Piekbelasting < 75% van vaste capaciteit. Aansluiting direct mogelijk.',
  },
  limited: {
    label: 'Beperkt beschikbaar',
    shortLabel: 'Beperkt',
    color: '#ca8a04',
    fillLight: '#eab308',
    fillDark: '#ca8a04',
    bgBadge: 'bg-amber-500/15',
    textBadge: 'text-amber-800 dark:text-amber-300',
    borderBadge: 'border-amber-500/35',
    severity: 1,
    description: 'Piekbelasting 75%–90%. Beperkte vrije ruimte; grote aanvragen op maat.',
  },
  peak_flex: {
    label: 'Piekcongestie — Flex/TDTR mogelijk',
    shortLabel: 'Piek / Flex',
    color: '#7c3aed',
    fillLight: '#8b5cf6',
    fillDark: '#7c3aed',
    bgBadge: 'bg-violet-500/15',
    textBadge: 'text-violet-800 dark:text-violet-300',
    borderBadge: 'border-violet-500/35',
    severity: 2,
    description: 'Vol op piekuren, maar ≥ 8 uur/dag ruime daluurcapaciteit voor TDTR, batterij of slim laden.',
  },
  investigation: {
    label: 'Congestieonderzoek',
    shortLabel: 'Onderzoek',
    color: '#ea580c',
    fillLight: '#f97316',
    fillDark: '#ea580c',
    bgBadge: 'bg-orange-500/15',
    textBadge: 'text-orange-800 dark:text-orange-300',
    borderBadge: 'border-orange-500/35',
    severity: 3,
    description: 'Formeel onderzoek naar congestiemanagement en beschikbare flexibiliteit loopt.',
  },
  congested: {
    label: 'Structureel vol / wachtrij',
    shortLabel: 'Vol',
    color: '#dc2626',
    fillLight: '#ef4444',
    fillDark: '#dc2626',
    bgBadge: 'bg-red-500/15',
    textBadge: 'text-red-800 dark:text-red-300',
    borderBadge: 'border-red-500/35',
    severity: 4,
    description: 'Geen vaste transportcapaciteit beschikbaar; aanvragen komen op de wachtrij tot netverzwaring.',
  },
};

export const LEVEL_META: Record<
  GridLevel,
  {
    label: string;
    voltageLabel: string;
    description: string;
    color: string;
    order: number;
  }
> = {
  HS: {
    label: 'Hoogspanning (HS)',
    voltageLabel: '380 / 150 kV',
    description: 'Landelijk en regionaal transportnet (TenneT)',
    color: '#0284c7',
    order: 0,
  },
  TS: {
    label: 'Tussenspanning (TS/OS)',
    voltageLabel: '50 / 25 kV',
    description: 'Koppel- en onderstations regionale netbeheerders',
    color: '#0d9488',
    order: 1,
  },
  MS: {
    label: 'Middenspanning (MS)',
    voltageLabel: '20 / 10 kV',
    description: 'Verdeelstations & voedingsgebieden (bedrijven/opwek)',
    color: '#6366f1',
    order: 2,
  },
  LS: {
    label: 'Laagspanning (LS)',
    voltageLabel: '0,4 kV wijken',
    description: 'Wijktransformatoren & buurten (deep-dive regio’s)',
    color: '#ec4899',
    order: 3,
  },
};

export interface RegionBookmark {
  id: 'nl' | DeepDiveRegionId;
  label: string;
  subtitle: string;
  center: [number, number];
  zoom: number;
  storyTag?: string;
}

export const REGION_BOOKMARKS: RegionBookmark[] = [
  {
    id: 'nl',
    label: 'Heel Nederland',
    subtitle: 'Landelijk HS/TS/MS overzicht',
    center: [52.18, 5.29],
    zoom: 8,
  },
  {
    id: 'utrecht',
    label: 'Utrecht',
    subtitle: 'Afnamecongestie & woningbouw (LS/MS)',
    center: [52.085, 5.105],
    zoom: 12,
    storyTag: 'Cascading HS→LS',
  },
  {
    id: 'brainport',
    label: 'Brainport',
    subtitle: 'Industrie, laadpleinen & energiehubs',
    center: [51.445, 5.445],
    zoom: 12,
    storyTag: 'TDTR & Energiehubs',
  },
  {
    id: 'flevoland',
    label: 'Flevoland',
    subtitle: 'Zon/wind invoeding & cable pooling',
    center: [52.445, 5.495],
    zoom: 11,
    storyTag: 'Cable pooling & Batterij',
  },
];
