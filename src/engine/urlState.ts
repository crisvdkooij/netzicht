import type {
  ChainLinkId,
  ColorMode,
  ContractOptionType,
  DelayScenario,
  Direction,
  MapFocusTier,
  PersonaId,
  Season,
  UserQueryState,
} from '../types/vnext';

export interface ShareableAppState {
  query: UserQueryState;
  selectedAreaId: string | null;
  darkMode: boolean;
  plainLanguage: boolean;
}

const VALID_PERSONAS: PersonaId[] = ['thuis', 'bedrijf', 'opwek', 'regio', 'expert'];
const VALID_COLORS: ColorMode[] = ['status', 'bottleneck', 'year_free', 'queue', 'hourly_load'];
const VALID_TIERS: MapFocusTier[] = ['chain', 'ehs', 'hs', 'ms', 'ls'];
const VALID_CONTRACTS: ContractOptionType[] = [
  'vast',
  'tdtr',
  'non_firm_ato',
  'batterij_combi',
  'cable_pooling',
];
const VALID_LINKS: ChainLinkId[] = [
  'ehs',
  'koppelstation',
  'hs',
  'onderstation',
  'ms',
  'wijkstation',
  'ls',
];

export function serializeToHash(state: ShareableAppState): string {
  const { query, selectedAreaId, darkMode, plainLanguage } = state;
  const params = new URLSearchParams();
  if (selectedAreaId) params.set('plek', selectedAreaId);
  params.set('jaar', String(query.year));
  if (query.delayYears > 0) params.set('vertraging', String(query.delayYears));
  params.set('dir', query.direction);
  params.set('mw', String(query.powerMw));
  if (query.includeFlex) params.set('flex', '1');
  if (query.selectedContract !== 'tdtr') params.set('contract', query.selectedContract);
  if (query.colorMode !== 'status') params.set('kleur', query.colorMode);
  if (query.focusTier !== 'chain') params.set('vlak', query.focusTier);
  if (query.season !== 'winter') params.set('seizoen', query.season);
  if (darkMode) params.set('dark', '1');
  if (!plainLanguage) params.set('taal', 'vak');
  return `#${query.persona}?${params.toString()}`;
}

export function parseFromHash(
  hash: string,
  fallback: ShareableAppState,
): ShareableAppState {
  if (!hash || !hash.startsWith('#')) return fallback;
  const raw = hash.slice(1);
  const [personaPart, queryStr] = raw.split('?');
  const persona = VALID_PERSONAS.includes(personaPart as PersonaId)
    ? (personaPart as PersonaId)
    : fallback.query.persona;

  const params = new URLSearchParams(queryStr ?? '');
  const yearNum = Number(params.get('jaar'));
  const year =
    Number.isFinite(yearNum) && yearNum >= 2026 && yearNum <= 2035
      ? yearNum
      : fallback.query.year;
  const delayYears: DelayScenario = params.get('vertraging') === '2' ? 2 : 0;
  const dirParam = params.get('dir');
  const direction: Direction =
    dirParam === 'afname' || dirParam === 'invoeding'
      ? dirParam
      : fallback.query.direction;
  const mwNum = Number(params.get('mw'));
  const powerMw =
    Number.isFinite(mwNum) && mwNum > 0 && mwNum <= 500
      ? mwNum
      : fallback.query.powerMw;
  const includeFlex = params.get('flex') === '1';
  const contractParam = params.get('contract') as ContractOptionType | null;
  const selectedContract =
    contractParam && VALID_CONTRACTS.includes(contractParam)
      ? contractParam
      : fallback.query.selectedContract;
  const colorParam = params.get('kleur') as ColorMode | null;
  const colorMode =
    colorParam && VALID_COLORS.includes(colorParam)
      ? colorParam
      : fallback.query.colorMode;
  const tierParam = params.get('vlak') as MapFocusTier | null;
  const focusTier =
    tierParam && VALID_TIERS.includes(tierParam)
      ? tierParam
      : fallback.query.focusTier;
  const seasonParam = params.get('seizoen');
  const season: Season =
    seasonParam === 'winter' || seasonParam === 'summer'
      ? seasonParam
      : fallback.query.season;
  const linkParam = params.get('link') as ChainLinkId | null;
  const expertConnectionLink =
    linkParam && VALID_LINKS.includes(linkParam)
      ? linkParam
      : fallback.query.expertConnectionLink;

  const plek = params.get('plek');
  const darkMode = params.has('dark') ? params.get('dark') === '1' : fallback.darkMode;
  const plainLanguage = params.has('taal')
    ? params.get('taal') !== 'vak'
    : persona !== 'expert';

  return {
    query: {
      ...fallback.query,
      persona,
      year,
      delayYears,
      direction,
      powerMw,
      includeFlex,
      selectedContract,
      colorMode,
      focusTier,
      season,
      expertConnectionLink,
    },
    selectedAreaId: plek ?? fallback.selectedAreaId,
    darkMode,
    plainLanguage,
  };
}
