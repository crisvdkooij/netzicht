import { PERSONA_META, STATUS_META } from '../data/meta';
import type { AreaEvaluation, UserQueryState } from '../types/vnext';

/**
 * Genereert en downloadt een op zichzelf staand, printbaar HTML-locatierapport
 * voor het gekozen gebied en scenario (inclusief prominente voorbeelddata-disclaimer).
 */
export function downloadLocationReport(
  ev: AreaEvaluation,
  query: UserQueryState,
  shareUrl: string,
) {
  const st = STATUS_META[ev.effectiveStatus];
  const persona = PERSONA_META[query.persona];
  const verdictLabel = query.persona === 'thuis' ? st.thuisLabel : st.label;
  const gopacsMw = ev.area.gopacsFlexMw[ev.direction === 'afname' ? 0 : 1];

  const rowsHtml = ev.links
    .map(
      (l) => `
      <tr style="opacity:${l.countsForUser ? 1 : 0.45}">
        <td><strong>${l.label}</strong><br/><span style="color:#475569;font-size:12px">${l.voltageLabel} · ${l.operator}</span></td>
        <td>${l.capacityMva} MVA</td>
        <td><strong>${l.peakLoadPct}%</strong></td>
        <td>${STATUS_META[l.status].label}${l.isBottleneck ? ' <strong>(Knelpunt)</strong>' : ''}${l.isConnectionPoint ? ' · <em>Aansluitpunt</em>' : ''}</td>
        <td>${l.upgradeYear ? `${l.upgradeYear} (${l.upgradeName ?? 'Uitbreiding'})` : '—'}</td>
      </tr>`,
    )
    .join('');

  const contractsHtml = ev.contractOptions
    .map(
      (c) => `
      <tr>
        <td><strong>${c.label}</strong></td>
        <td>${c.feasibility === 'direct' ? 'Direct mogelijk' : c.feasibility === 'met_flex' ? 'Mogelijk met flex' : `Wachtrij (~${c.estimatedWaitYears}j)`}</td>
        <td>${c.summary}</td>
      </tr>`,
    )
    .join('');

  const html = `<!doctype html>
<html lang="nl">
<head>
  <meta charset="utf-8" />
  <title>Netzicht Locatierapport — ${ev.area.name} (${ev.year})</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Inter', sans-serif; color: #0f172a; max-width: 860px; margin: 32px auto; padding: 0 24px; line-height: 1.5; }
    .notice { background: #fffbeb; border: 1px solid #fcd34d; color: #78350f; border-radius: 10px; padding: 10px 14px; font-size: 13px; margin-bottom: 20px; }
    header { border-bottom: 2px solid #0369a1; padding-bottom: 16px; margin-bottom: 24px; display: flex; justify-content: space-between; align-items: flex-end; gap: 16px; }
    h1 { margin: 0; font-size: 24px; }
    h2 { margin-top: 28px; font-size: 16px; border-bottom: 1px solid #e2e8f0; padding-bottom: 6px; }
    .pill { display: inline-block; padding: 5px 12px; border-radius: 999px; color: ${st.badgeText}; font-weight: 700; font-size: 13px; background: ${st.badgeBg}; white-space: nowrap; }
    .meta { font-size: 13px; color: #334155; margin-top: 6px; }
    .grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; margin: 18px 0; }
    .card { border: 1px solid #e2e8f0; border-radius: 10px; padding: 12px; background: #f8fafc; }
    .card .lbl { font-size: 11px; color: #475569; text-transform: uppercase; font-weight: 600; }
    .card .val { font-size: 16px; font-weight: 700; margin-top: 4px; }
    table { width: 100%; border-collapse: collapse; margin-top: 10px; font-size: 13px; }
    th, td { text-align: left; padding: 8px 10px; border-bottom: 1px solid #e2e8f0; }
    th { background: #f1f5f9; font-size: 11px; text-transform: uppercase; color: #334155; }
    footer { margin-top: 32px; font-size: 12px; color: #475569; border-top: 1px solid #e2e8f0; padding-top: 12px; }
  </style>
</head>
<body>
  <div class="notice">
    <strong>Let op — Synthetische voorbeelddata:</strong> Dit rapport is gegenereerd met het onafhankelijke visie-prototype <strong>Netzicht</strong>. Alle cijfers, wachtrijen en jaartallen zijn fictieve voorbeelddata en vormen géén officiële capaciteitsopgave van TenneT of een regionale netbeheerder.
  </div>

  <header>
    <div>
      <h1>Netzicht — Locatierapport: ${ev.area.name}</h1>
      <div class="meta">${ev.area.stationName} · ${ev.area.operator} · ${ev.area.province}</div>
      <div class="meta">Weergave: ${persona.label} · ${ev.direction} (${query.powerMw < 0.5 ? `${Math.round(query.powerMw * 1000)} kW` : `${query.powerMw} MW`}) · Peiljaar ${ev.year} (${ev.delayYears > 0 ? `+${ev.delayYears}j vertraging` : 'Basisplanning'})</div>
    </div>
    <span class="pill">${verdictLabel}</span>
  </header>

  <p>${ev.area.description}</p>

  <div class="grid">
    <div class="card"><div class="lbl">Knelpunt-schakel</div><div class="val">${ev.bottleneckLink.label} (${ev.bottleneckLink.peakLoadPct}%)</div></div>
    <div class="card"><div class="lbl">Wachtrij</div><div class="val">${ev.totalQueueMw} MW (${ev.totalQueueCount})</div></div>
    <div class="card"><div class="lbl">Ruimte vanaf</div><div class="val">${ev.yearWithSpace ?? 'Na 2035'}</div></div>
    <div class="card"><div class="lbl">Flex / Delen / Bat.</div><div class="val">${gopacsMw} MW · ${ev.area.cablePoolingScore} · ${ev.area.batterySuitabilityScore}</div></div>
  </div>

  <h2>7-Schakel Verticale Keten (${ev.activeLinksCount} van 7 schakels tellen mee)</h2>
  <table>
    <thead><tr><th>Schakel</th><th>Capaciteit</th><th>Belasting</th><th>Status</th><th>Geplande uitbreiding</th></tr></thead>
    <tbody>${rowsHtml}</tbody>
  </table>

  <h2>Aansluit- &amp; Flexvergelijker</h2>
  <table>
    <thead><tr><th>Contractvorm</th><th>Haalbaarheid</th><th>Toelichting</th></tr></thead>
    <tbody>${contractsHtml}</tbody>
  </table>

  <footer>
    Gegenereerd met Netzicht (onafhankelijk visie-prototype · synthetische voorbeelddata). Deelbare scenariolink: <a href="${shareUrl}">${shareUrl}</a>
  </footer>
</body>
</html>`;

  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `netzicht-rapport-${ev.area.id}-${ev.year}.html`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
