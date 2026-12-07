import { describe, expect, it } from 'vitest';
import { ALL_NODES, GRID_UPGRADE_PROJECTS } from '../../data';
import {
  classifyStatus,
  computeAllNodeStates,
  evaluateConnectionOptions,
} from '../capacityEngine';

describe('capacityEngine', () => {
  it('classificeert alle 5 statussen inclusief peak_flex op basis van daluren', () => {
    expect(classifyStatus(62, 18, false)).toBe('available');
    expect(classifyStatus(82, 14, false)).toBe('limited');
    expect(classifyStatus(84, 14, true)).toBe('investigation');
    expect(classifyStatus(104, 12, false)).toBe('peak_flex');
    expect(classifyStatus(108, 2, false)).toBe('congested');
  });

  it('detecteert cascading congestie van HS Utrecht-Noord naar LS Merwedekanaalzone in 2026', () => {
    const states2026 = computeAllNodeStates(ALL_NODES, 2026, 'afname', GRID_UPGRADE_PROJECTS);
    const merwede = states2026['ls-utr-merwede'];

    expect(merwede).toBeDefined();
    // Lokaal LS-net in Merwede is gloednieuw en ruim beschikbaar
    expect(merwede.local.localStatus).toBe('available');
    // Maar bovenliggend HS Breukelen/Utrecht-Noord 150kV is structureel vol
    expect(merwede.isCascaded).toBe(true);
    expect(merwede.effectiveStatus).toBe('congested');
    expect(merwede.bottleneckNode.id).toBe('hs-breukelen');
    // Volledige 4-laags keten aanwezig: HS -> TS -> MS -> LS
    expect(merwede.ancestorChain.map((c) => c.node.level)).toEqual(['HS', 'TS', 'MS', 'LS']);
  });

  it('heft de Utrecht HS-bottleneck op wanneer de 380/150 kV verzwaring in 2029 in bedrijf komt', () => {
    const states2029 = computeAllNodeStates(ALL_NODES, 2029, 'afname', GRID_UPGRADE_PROJECTS);
    const hsUtrecht = states2029['hs-breukelen'];
    const merwede = states2029['ls-utr-merwede'];

    expect(hsUtrecht.local.appliedUpgrades.some((u) => u.id === 'upg-utrecht-hs-2029')).toBe(true);
    expect(hsUtrecht.local.peakLoadPct).toBeLessThan(90);
    expect(hsUtrecht.effectiveStatus).not.toBe('congested');
    expect(merwede.effectiveStatus).not.toBe('congested');
  });

  it('toont dat TDTR en Batterij op piekcongestie-locaties wél ruimte bieden waar Vast op wachtrij komt', () => {
    const states2026 = computeAllNodeStates(ALL_NODES, 2026, 'afname', GRID_UPGRADE_PROJECTS);
    const gdcAcht = states2026['ls-ehv-gdc-hub'];

    expect(gdcAcht.local.localStatus).toBe('peak_flex');

    const evals = evaluateConnectionOptions(gdcAcht, {
      enabled: true,
      direction: 'afname',
      powerMw: 3.0,
      profile: 'laadplein_logistiek',
      contractType: 'tdtr',
    });

    const vast = evals.find((e) => e.type === 'vast')!;
    const tdtr = evals.find((e) => e.type === 'tdtr')!;
    const battery = evals.find((e) => e.type === 'batterij_combi')!;

    expect(vast.feasibility).toBe('wachtrij');
    expect(tdtr.feasibility).toBe('met_flex');
    expect(tdtr.timeSavedYears).toBeGreaterThan(0);
    expect(battery.feasibility).toBe('met_flex');
  });

  it('toont dat Zeewolde bij invoeding structureel vol zit op Vast maar direct kansrijk is met Cable pooling', () => {
    const states2026 = computeAllNodeStates(ALL_NODES, 2026, 'invoeding', GRID_UPGRADE_PROJECTS);
    const zeewolde = states2026['ms-flv-zeewolde'];

    expect(zeewolde.effectiveStatus).toBe('congested');

    const evals = evaluateConnectionOptions(zeewolde, {
      enabled: true,
      direction: 'invoeding',
      powerMw: 10,
      profile: 'zonnepark',
      contractType: 'cable_pooling',
    });

    const vast = evals.find((e) => e.type === 'vast')!;
    const cablePooling = evals.find((e) => e.type === 'cable_pooling')!;

    expect(vast.feasibility).toBe('wachtrij');
    expect(cablePooling.feasibility).toBe('met_flex');
  });

  it('beoordeelt kleinverbruik (Thuis/MKB <= 3x80A) primair op de lokale LS-wijktrafo', () => {
    const states2026 = computeAllNodeStates(ALL_NODES, 2026, 'afname', GRID_UPGRADE_PROJECTS);
    // Merwedekanaalzone: HS is vol, maar lokale LS-trafo is 57.9% groen -> kleinverbruik direct mogelijk
    const merwedeEvals = evaluateConnectionOptions(states2026['ls-utr-merwede'], {
      enabled: true,
      direction: 'afname',
      powerMw: 0.035,
      profile: 'thuis_kleinzakelijk',
      contractType: 'vast',
    });
    expect(merwedeEvals.find((e) => e.type === 'vast')!.feasibility).toBe('direct');

    // Overvecht-Noord: lokale LS-trafo zelf is 111.8% vol -> kleinverbruik op wachtrij tot 2027, batterij helpt
    const overvechtEvals = evaluateConnectionOptions(states2026['ls-utr-overvecht-noord'], {
      enabled: true,
      direction: 'afname',
      powerMw: 0.035,
      profile: 'thuis_kleinzakelijk',
      contractType: 'vast',
    });
    expect(overvechtEvals.find((e) => e.type === 'vast')!.feasibility).toBe('wachtrij');
    expect(overvechtEvals.find((e) => e.type === 'batterij_combi')!.feasibility).toBe('met_flex');
  });
});
