import type { Direction } from '../types/vnext';

export interface GlossaryEntry {
  key: string;
  term: string;
  plain: string;
  category: string;
  desc: string;
  example: string;
}

export const GLOSSARY_ENTRIES: GlossaryEntry[] = [
  {
    key: 'ATO',
    term: 'ATO',
    plain: 'Vast stroomcontract',
    category: 'Contract',
    desc: 'Aansluit- en transportovereenkomst: het officiële contract met de netbeheerder voor hoeveel stroom je altijd mag afnemen of terugleveren.',
    example: 'Zonder vrije vaste ruimte kom je voor een nieuwe ATO op de wachtrij.',
  },
  {
    key: 'TDTR',
    term: 'TDTR',
    plain: 'Stroom buiten piekuren',
    category: 'Flex-contract',
    desc: 'Tijdsblokgebonden transportrecht: je gebruikt stroom vooral op rustige uren (bijv. ’s nachts of midden op de dag) en zet zware apparaten uit tijdens de spits.',
    example: 'Een logistiek bedrijf laadt e-trucks tussen 21:00 en 06:00 en sluit vaak jaren eerder aan.',
  },
  {
    key: 'Non-firm',
    term: 'Non-firm ATO',
    plain: 'Afregelbaar contract',
    category: 'Flex-contract',
    desc: 'Contract waarbij je het grootste deel van het jaar vol vermogen krijgt, maar de netbeheerder op de drukste uren tijdelijk mag terugschakelen.',
    example: 'Een zonnepark levert ca. 92% van zijn opbrengst en topt alleen de felste zomermiddagen af.',
  },
  {
    key: 'MVA',
    term: 'MVA / MW',
    plain: 'Maat voor stroomcapaciteit',
    category: 'Eenheid',
    desc: 'Megavoltampère (MVA) geeft aan hoeveel stroom een kabel of transformator maximaal aankan — in de praktijk vergelijkbaar met megawatt (MW).',
    example: 'Vuistregel: 1 MVA ≈ gelijktijdige stroomvraag van ca. 800 woningen.',
  },
  {
    key: 'HEMS',
    term: 'HEMS',
    plain: 'Slim energiekastje',
    category: 'Thuis & MKB',
    desc: 'Home Energy Management System: slimme aansturing die laadpaal, warmtepomp, zonnepanelen en batterij automatisch op rustige uren afstemt.',
    example: 'Pauzeert het laden tijdens het koken (17:00–20:00) en laadt automatisch ’s nachts.',
  },
  {
    key: 'GOPACS',
    term: 'GOPACS',
    plain: 'Vergoeding voor flexibel gebruik',
    category: 'Netbeheer',
    desc: 'Landelijk platform waarop bedrijven geld krijgen als ze op aangekondigde piekuren tijdelijk minder stroom verbruiken of juist extra afnemen.',
    example: 'Een koelhuis koelt 2 uur eerder extra diep en schakelt tijdens de spits uit tegen vergoeding.',
  },
  {
    key: 'Cable pooling',
    term: 'Cable pooling',
    plain: 'Aansluiting delen',
    category: 'Opwek',
    desc: 'Meerdere installaties (zoals een windpark en zonnepark) delen samen één netaansluiting omdat zon en wind zelden tegelijk op 100% draaien.',
    example: 'In Zeewolde kan zonne-energie direct bij een bestaande windaansluiting worden aangesloten.',
  },
  {
    key: 'Peakshaving',
    term: 'Peakshaving',
    plain: 'Piek opvangen met batterij',
    category: 'Opslag',
    desc: 'Een batterij laadt op tijdens rustige uren en springt bij op drukke momenten, zodat je aansluiting op het stroomnet veel kleiner kan blijven.',
    example: 'Een snellaadplein vangt met een bufferbatterij ca. 55% van de dagpiek op.',
  },
  {
    key: 'Doorwerking',
    term: 'Doorwerking (↑)',
    plain: 'File hogerop in het net',
    category: 'Netvlak',
    desc: 'De kabels in jouw eigen wijk hebben nog ruimte, maar de grote snelweg-aansluiting (150/380 kV) voor de hele regio zit vol.',
    example: 'Merwedekanaalzone is lokaal op 0,4 kV groen, maar wacht voor grootverbruik op 150 kV Utrecht.',
  },
  {
    key: 'Netvlakken',
    term: 'EHS / HS / MS / LS',
    plain: 'Snelweg tot straat',
    category: 'Netvlak',
    desc: 'De vier spanningsniveaus van het Nederlandse stroomnet: Extra-Hoogspanning (380 kV), Hoogspanning (150 kV), Middenspanning (10–20 kV) en Laagspanning (0,4 kV).',
    example: 'Woningen zitten op LS (0,4 kV); grote fabrieken op HS of EHS.',
  },
];

export const GLOSSARY_BY_KEY: Record<string, GlossaryEntry> = Object.fromEntries(
  GLOSSARY_ENTRIES.map((e) => [e.key, e]),
);

/** Vertaalt MW / MVA naar een herkenbare mensenmaat (~800 woningen per MW) */
export function formatHomesEquivalent(mwOrMva: number): string {
  if (mwOrMva <= 0) return '';
  const homes = Math.round(mwOrMva * 800);
  if (homes >= 10000) {
    return `≈ ${Math.round(homes / 1000).toLocaleString('nl-NL')}k woningen`;
  }
  if (homes >= 1000) {
    return `≈ ${(homes / 1000).toFixed(1).replace('.', ',')}k woningen`;
  }
  return `≈ ${homes.toLocaleString('nl-NL')} woningen`;
}

/** Vertaalt gevraagd vermogen naar een concreet praktijkvoorbeeld */
export function formatPowerAnalogy(mw: number): string {
  if (mw <= 0.008) return '≈ 1 warmtepomp of zonnepanelen-set';
  if (mw <= 0.02) return '≈ 1 thuislaadpaal (11–17 kW)';
  if (mw <= 0.06) return '≈ zware MKB-aansluiting (3×50A–3×80A)';
  if (mw <= 0.4) return '≈ 1 grote supermarkt of loods';
  if (mw <= 4) return '≈ 1 distributiecentrum of 15 snelladers';
  if (mw <= 15) return '≈ groot snellaadplein of zonnepark (~12 ha)';
  if (mw <= 80) return '≈ groot datacenter of industriepark';
  return '≈ grootschalige elektrolyser / chemiecomplex';
}

/** Beschrijft in gewone taal wanneer de vrije daluren typisch vallen */
export function formatOffPeakHint(direction: Direction, freeHours: number): string {
  if (freeHours < 6) return 'vrijwel hele dag druk';
  if (direction === 'invoeding') {
    return 'vooral ’s avonds, ’s nachts en buiten zomermiddagen';
  }
  return 'vooral ’s nachts (21:00–07:00) en in het weekend';
}
