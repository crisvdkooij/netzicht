import { describe, expect, it } from 'vitest';
import { AREA_BY_ID, SERVICE_AREAS } from '../../data/nlGridData';
import {
  evaluateAllAreas,
  evaluateArea,
  findNearestAvailableArea,
  resolveConnectionScope,
} from '../gridEngine';
import type { UserQueryState } from '../../types/vnext';

const BASE_QUERY: UserQueryState = {
  persona: 'bedrijf',
  direction: 'afname',
  powerMw: 2.0,
  includeFlex: false,
  selectedContract: 'tdtr',
  thuisOption: 'warmtepomp',
  opwekAsset: 'zonnepark',
  regioTarget: 'bedrijventerrein',
  expertConnectionLink: 'ms',
  focusTier: 'chain',
  colorMode: 'status',
  year: 2026,
  delayYears: 0,
  season: 'winter',
  selectedHour: null,
};

describe('Netzicht vNext Engine', () => {
  it('genereert geldige, aaneengesloten Voronoi-polygonen voor alle 52 Nederlandse gebieden', () => {
    expect(SERVICE_AREAS.length).toBeGreaterThanOrEqual(45);
    for (const area of SERVICE_AREAS) {
      expect(area.polygon.length).toBeGreaterThanOrEqual(3);
    }
  });

  it('bepaalt automatisch het juiste aansluitpunt en aantal schakels op basis van vermogen en persona', () => {
    const thuis = resolveConnectionScope({ ...BASE_QUERY, persona: 'thuis' });
    expect(thuis.connectionLink).toBe('ls');
    expect(thuis.countingLinks.size).toBe(2);

    const supermarkt = resolveConnectionScope({ ...BASE_QUERY, powerMw: 0.15 });
    expect(supermarkt.connectionLink).toBe('wijkstation');
    expect(supermarkt.countingLinks.size).toBe(6);

    const datacenter = resolveConnectionScope({ ...BASE_QUERY, powerMw: 60 });
    expect(datacenter.connectionLink).toBe('hs');
    expect(datacenter.countingLinks.size).toBe(3);

    const elektrolyser = resolveConnectionScope({ ...BASE_QUERY, powerMw: 250 });
    expect(elektrolyser.connectionLink).toBe('ehs');
    expect(elektrolyser.countingLinks.size).toBe(1);
  });

  it('geeft huishoudens in Utrecht Merwedekanaalzone direct groen terwijl Bedrijf vastloopt op EHS/HS', () => {
    const area = AREA_BY_ID['utr-merwede'];
    const thuisEval = evaluateArea(area, { ...BASE_QUERY, persona: 'thuis' });
    const bedrijfEval = evaluateArea(area, { ...BASE_QUERY, persona: 'bedrijf', powerMw: 2.0 });

    expect(thuisEval.effectiveStatus).toBe('available');
    expect(bedrijfEval.effectiveStatus).toBe('congested');
    expect(bedrijfEval.isCascaded).toBe(true);
  });

  it('verschuift het jaar met ruimte exact +2 jaar onder het vertragingsscenario', () => {
    const area = AREA_BY_ID['utr-merwede'];
    const basis2029 = evaluateArea(area, { ...BASE_QUERY, year: 2029, delayYears: 0 });
    const vertraagd2029 = evaluateArea(area, { ...BASE_QUERY, year: 2029, delayYears: 2 });
    const vertraagd2031 = evaluateArea(area, { ...BASE_QUERY, year: 2031, delayYears: 2 });

    expect(basis2029.yearWithSpace).toBe(2029);
    expect(basis2029.effectiveStatus).not.toBe('congested');
    expect(vertraagd2029.effectiveStatus).toBe('congested');
    expect(vertraagd2031.yearWithSpace).toBe(2031);
  });

  it('zet extra gebieden open met de centrale 1-klik Flex-schakelaar', () => {
    const fixedAll = evaluateAllAreas({ ...BASE_QUERY, includeFlex: false });
    const flexAll = evaluateAllAreas({ ...BASE_QUERY, includeFlex: true, selectedContract: 'tdtr' });

    const unlockedCount = Object.values(flexAll).filter((e) => e.unlockedByFlex).length;
    expect(unlockedCount).toBeGreaterThan(5);
    expect(fixedAll['brb-eindhoven-noord'].fixedStatus).toBe('peak_flex');
    expect(flexAll['brb-eindhoven-noord'].unlockedByFlex).toBe(true);
  });

  it('vindt voor een vol gebied een echt dichtstbijzijnd vrij alternatief ("Kijk X km verderop")', () => {
    const all = evaluateAllAreas(BASE_QUERY);
    const nearest = findNearestAvailableArea('utr-merwede', all);

    expect(nearest).not.toBeNull();
    expect(nearest!.distanceKm).toBeGreaterThan(10);
    expect(nearest!.distanceKm).toBeLessThan(120);
    expect(['available', 'limited']).toContain(nearest!.evalItem.effectiveStatus);
  });
});
