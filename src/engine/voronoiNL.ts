/**
 * Metrisch gecorrigeerde Voronoi-tessellatie geknipt op een realistische
 * landsgrens + kustlijn van Nederland (via Sutherland-Hodgman halfvlak-clipping).
 * Zorgt voor 100% aaneengesloten verzorgingsgebieden zonder gaten op de kaart.
 */

const COS_LAT = Math.cos((52.15 * Math.PI) / 180);

interface Pt {
  x: number;
  y: number;
}

/** Realistische buitenomtrek van Nederland (vasteland + Zeeland/Flevoland/Wadden-kustlijn) in [lat, lng] */
export const NL_OUTLINE: [number, number][] = [
  [53.46, 6.87], // Eemshaven / Delfzijl-noord
  [53.24, 7.21], // Bad Nieuweschans
  [52.97, 7.12], // Ter Apel
  [52.64, 7.06], // Emmen-oost / Schoonebeek
  [52.46, 6.72], // Hardenberg / Coevorden
  [52.42, 7.04], // Denekamp
  [52.21, 7.01], // Enschede-oost
  [52.04, 6.83], // Winterswijk
  [51.86, 6.26], // Emmerich / 's-Heerenberg
  [51.85, 6.08], // Lobith
  [51.72, 6.02], // Gennep
  [51.51, 6.22], // Arcen / Venlo
  [51.23, 6.14], // Roermond-oost
  [51.01, 6.03], // Sittard / Kerkrade
  [50.76, 6.01], // Vaals (Drielandenpunt)
  [50.77, 5.69], // Maastricht-zuid
  [51.14, 5.79], // Maaseik / Weert
  [51.26, 5.45], // Valkenswaard / Bergeijk
  [51.40, 5.08], // Baarle-Nassau / Poppel
  [51.44, 4.42], // Roosendaal / Bergen op Zoom-zuid
  [51.26, 4.18], // Hulst (Zeeuws-Vlaanderen)
  [51.24, 3.37], // Cadzand / Sluis
  [51.48, 3.48], // Walcheren / Westkapelle
  [51.74, 3.75], // Schouwen-Duiveland
  [51.96, 3.98], // Maasvlakte / Hoek van Holland
  [52.12, 4.26], // Scheveningen
  [52.46, 4.55], // IJmuiden / Zandvoort
  [52.77, 4.65], // Petten / Callantsoog
  [52.96, 4.74], // Den Helder
  [52.93, 5.04], // Afsluitdijk-west
  [53.08, 5.33], // Harlingen
  [53.36, 5.84], // Holwerd / Lauwersoog
  [53.44, 6.38], // Noordpolderzijl
];

function toXY([lat, lng]: [number, number]): Pt {
  return { x: lng * COS_LAT, y: lat };
}

function toLatLng(p: Pt): [number, number] {
  return [Number(p.y.toFixed(4)), Number((p.x / COS_LAT).toFixed(4))];
}

/** Knipt een convexe/eenvoudige veelhoek op het halfvlak ax + by <= c */
function clipPolygonHalfPlane(poly: Pt[], a: number, b: number, c: number): Pt[] {
  if (poly.length === 0) return [];
  const out: Pt[] = [];
  const n = poly.length;

  for (let i = 0; i < n; i++) {
    const curr = poly[i];
    const prev = poly[(i + n - 1) % n];
    const currVal = a * curr.x + b * curr.y - c;
    const prevVal = a * prev.x + b * prev.y - c;
    const currIn = currVal <= 1e-9;
    const prevIn = prevVal <= 1e-9;

    if (currIn !== prevIn) {
      const denom = prevVal - currVal;
      if (Math.abs(denom) > 1e-12) {
        const t = prevVal / denom;
        out.push({
          x: prev.x + t * (curr.x - prev.x),
          y: prev.y + t * (curr.y - prev.y),
        });
      }
    }
    if (currIn) {
      out.push(curr);
    }
  }
  return out;
}

/**
 * Berekent voor elk site-punt zijn exacte Voronoi-cel, begrensd door de Nederlandse omtrek.
 */
export function computeClippedVoronoi(
  sites: Array<{ id: string; coords: [number, number] }>,
): Record<string, [number, number][]> {
  const nlPoly = NL_OUTLINE.map(toXY);
  const siteXY = sites.map((s) => ({ id: s.id, p: toXY(s.coords) }));
  const result: Record<string, [number, number][]> = {};

  for (let i = 0; i < siteXY.length; i++) {
    const pi = siteXY[i].p;
    let cell: Pt[] = nlPoly;

    for (let j = 0; j < siteXY.length; j++) {
      if (i === j) continue;
      const pj = siteXY[j].p;
      // Halfvlak: punten dichter bij pi dan bij pj
      // (pj - pi) · x <= (pj - pi) · ((pi + pj)/2)
      const a = pj.x - pi.x;
      const b = pj.y - pi.y;
      const mx = (pi.x + pj.x) * 0.5;
      const my = (pi.y + pj.y) * 0.5;
      const c = a * mx + b * my;

      cell = clipPolygonHalfPlane(cell, a, b, c);
      if (cell.length < 3) break;
    }

    result[siteXY[i].id] = cell.map(toLatLng);
  }

  return result;
}

/** Haversine afstand in kilometers tussen twee coördinaten */
export function haversineKm(a: [number, number], b: [number, number]): number {
  const R = 6371;
  const dLat = ((b[0] - a[0]) * Math.PI) / 180;
  const dLng = ((b[1] - a[1]) * Math.PI) / 180;
  const lat1 = (a[0] * Math.PI) / 180;
  const lat2 = (b[0] * Math.PI) / 180;
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}
