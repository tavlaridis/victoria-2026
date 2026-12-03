// Address parsing + a shared Vicmap Address query plan.
// The fetcher (scripts/fetch/geocode-vicmap.mjs) runs every query in the plan and caches the
// responses; the resolver walks the same plan against the cache. Keeping one plan keeps them in sync.
import { haversine } from './normalise.mjs';

const TYPES = {
  STREET: 'STREET', ST: 'STREET', ROAD: 'ROAD', RD: 'ROAD', AVENUE: 'AVENUE', AVE: 'AVENUE', HIGHWAY: 'HIGHWAY', HWY: 'HIGHWAY',
  BOULEVARD: 'BOULEVARD', BVD: 'BOULEVARD', CRESCENT: 'CRESCENT', CRES: 'CRESCENT', DRIVE: 'DRIVE', DR: 'DRIVE', PARADE: 'PARADE',
  COURT: 'COURT', CT: 'COURT', PLACE: 'PLACE', PL: 'PLACE', LANE: 'LANE', WAY: 'WAY', CLOSE: 'CLOSE', GROVE: 'GROVE', TERRACE: 'TERRACE',
  ESPLANADE: 'ESPLANADE', CIRCUIT: 'CIRCUIT', PROMENADE: 'PROMENADE', SQUARE: 'SQUARE', TRACK: 'TRACK', RISE: 'RISE', PARKWAY: 'PARKWAY',
  FREEWAY: 'FREEWAY', VIEW: 'VIEW', WALK: 'WALK', GARDENS: 'GARDENS', MEWS: 'MEWS', LOOP: 'LOOP', ROW: 'ROW', BYPASS: 'BYPASS'
};
const SUFFIX = new Set(['NORTH', 'SOUTH', 'EAST', 'WEST']);
const clean = (s) => String(s ?? '').toUpperCase().replace(/[’']/g, '').replace(/–/g, '-').replace(/[^A-Z0-9 \/-]/g, ' ').replace(/\s+/g, ' ').trim();

function splitRoad(text) {
  const words = clean(text).split(' ');
  let suffix = null;
  if (words.length > 2 && SUFFIX.has(words[words.length - 1]) && TYPES[words[words.length - 2]]) suffix = words.pop();
  const last = words[words.length - 1];
  if (words.length > 1 && TYPES[last]) return { road: words.slice(0, -1).join(' '), type: TYPES[last], suffix, full: [...words.slice(0, -1), TYPES[last], suffix].filter(Boolean).join(' ') };
  return { road: words.join(' '), type: null, suffix: null, full: words.join(' ') };
}

/**
 * kind 'number' -> { number, numberText, rangeText, road, type, full }
 * kind 'corner' -> { roads: [road, road] }
 * kind 'street' -> { road, type, full }   (a road name with no number)
 * kind 'none'   -> a place name such as "Ballam Park"
 */
export function parseAddressLine(line) {
  let s = String(line ?? '').trim().replace(/–/g, '-').replace(/\s+/g, ' ');
  s = s.replace(/^\(.*?\)\s*/, '').replace(/^(via|opposite|access via)\s+/i, '');
  const corner = s.match(/^(?:corner|cnr\.?)(?:\s+of)?\s+(.+?)\s+(?:and|&)\s+(.+)$/i);
  if (corner) return { kind: 'corner', roads: [splitRoad(corner[1]), splitRoad(corner[2])] };
  s = s.replace(/^(shop|unit|suite|level|building|bldg|lot|kiosk|tenancy)\s*[\w.-]+\s*[\/,]?\s*/i, '');
  s = s.replace(/^[A-Z]?\d+[A-Z]?\s*\/\s*/i, '');
  const m = s.match(/^(\d+)([A-Z]?)(?:\s*-\s*(\d+)([A-Z]?))?\s+(.+)$/i);
  if (m) {
    const r = splitRoad(m[5]);
    const numberText = m[1] + (m[2] || '').toUpperCase();
    return { kind: 'number', number: +m[1], numberText, rangeText: m[3] ? `${numberText}-${m[3]}${(m[4] || '').toUpperCase()}` : null, ...r };
  }
  const r = splitRoad(s);
  if (r.type) return { kind: 'street', ...r };
  return { kind: 'none' };
}

const esc = (x) => x.replace(/'/g, "''");
const roadCql = (r, sub) => `road_name='${esc(r.road)}'${r.type ? ` AND road_type='${r.type}'` : ''} AND locality_name='${esc(sub)}'`;

/** Ordered list of {cql, use} steps for a venue. `use` says how a response is interpreted. */
export function queryPlan(venue) {
  const sub = clean(String(venue.suburb).replace(/\(.*?\)/g, '')); // "Golden Point (Ballarat)" -> "GOLDEN POINT"
  const plan = [];
  for (const line of [venue.line1, venue.line2].filter(Boolean)) {
    const a = parseAddressLine(line);
    if (a.kind === 'number') {
      if (a.rangeText) plan.push({ use: 'exact', cql: `ezi_address LIKE '${esc(a.rangeText)} ${esc(a.full)} ${esc(sub)}%'` });
      plan.push({ use: 'exact', cql: `ezi_address LIKE '${esc(a.numberText)} ${esc(a.full)} ${esc(sub)}%'` });
      plan.push({ use: 'number', number: a.number, cql: roadCql(a, sub) });
    } else if (a.kind === 'corner') {
      plan.push({ use: 'corner', cqls: a.roads.map((r) => roadCql(r, sub)) });
    }
  }
  // Last resort: a street with no number (line 1 or 2) -> approximate point on that street.
  for (const line of [venue.line1, venue.line2].filter(Boolean)) {
    const a = parseAddressLine(line);
    if (a.kind === 'street') plan.push({ use: 'street', cql: roadCql(a, sub) });
  }
  return plan;
}

export const planCqls = (venue) => queryPlan(venue).flatMap((p) => p.cqls ?? [p.cql]);

/** Resolve {coord, precision, source} from cached responses, or null. */
export function resolveFromCache(venue, cache) {
  for (const p of queryPlan(venue)) {
    if (p.use === 'exact') {
      const f = cache[p.cql]?.features;
      if (f?.length) return { coord: f[0].c, precision: 'address', source: f[0].ezi };
    } else if (p.use === 'number') {
      const pts = (cache[p.cql]?.features ?? []).filter((f) => f.n != null);
      if (!pts.length) continue;
      const score = (f) => Math.abs(f.n - p.number) + (f.n % 2 === p.number % 2 ? 0 : 0.5);
      pts.sort((x, y) => score(x) - score(y));
      if (Math.abs(pts[0].n - p.number) <= 40) return { coord: pts[0].c, precision: 'street_number', source: pts[0].ezi };
    } else if (p.use === 'corner') {
      const [A, B] = p.cqls.map((c) => cache[c]?.features ?? []);
      let best = null;
      for (const a of A) for (const b of B) {
        const d = haversine(a.c, b.c);
        if (!best || d < best.d) best = { d, a, b };
      }
      if (best && best.d <= 250)
        return { coord: [(best.a.c[0] + best.b.c[0]) / 2, (best.a.c[1] + best.b.c[1]) / 2].map((x) => +x.toFixed(6)), precision: 'intersection', source: `${best.a.ezi} / ${best.b.ezi}` };
    } else if (p.use === 'street') {
      const f = cache[p.cql]?.features ?? [];
      if (!f.length) continue;
      // The address point closest to the street's centroid: a deliberately approximate location.
      const cx = f.reduce((s, x) => s + x.c[0], 0) / f.length, cy = f.reduce((s, x) => s + x.c[1], 0) / f.length;
      const best = f.reduce((b, x) => (haversine(x.c, [cx, cy]) < haversine(b.c, [cx, cy]) ? x : b));
      return { coord: best.c, precision: 'street_approx', source: `approximate: middle of ${f.length} addresses on this street` };
    }
  }
  return null;
}
