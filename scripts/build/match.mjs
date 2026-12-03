// Match each 2026 voting-centre row to its 2022 baseline, within the same district.
//
// Tiers (first hit wins; one-to-one for venue-level matches):
//   name          – same normalised location name, same kind (booth/EVC)
//   venue_address – same venue (name+suburb) or same street address
//   coords_150m   – VEC 2022 coordinate within 150 m and similar venue name
//   district_early– EVCs only (user decision): baseline is the district's combined 2022 early vote
// Election-day booths with no tier hit are unmatched (no arrow).
import { norm, venueNorm, addrKey, haversine, venueSimilarity } from '../lib/normalise.mjs';
import { loc2022 } from '../lib/venues.mjs';

export const isMappableRow = (r) => (r.type === 'booth' || r.type === 'evc') && !/mevc/i.test(r.label);

export function matchDistrict(slug, rows26, rows22, venues, hasEarly22) {
  const L = loc2022();
  const pool = rows22
    .filter((r) => r.type === 'booth' || r.type === 'evc')
    .map((r) => ({ r, loc: L.byName.get(slug + '|' + norm(r.label)) ?? L.byName.get('*|' + norm(r.label)) ?? null, used: false }));
  const items = rows26.filter(isMappableRow).map((r) => ({
    r,
    venue: venues.byName.get(slug + '|' + norm(r.label)) ?? venues.byName.get('*|' + norm(r.label)) ?? null,
    m: null,
    method: null,
    distance: null
  }));

  const tier = (method, test) => {
    for (const it of items) {
      if (it.m) continue;
      const p = pool.find((p) => !p.used && p.r.type === it.r.type && test(it, p));
      if (p) {
        p.used = true;
        it.m = p;
        it.method = method;
        const a = it.venue?.loc?.coord, b = p.loc?.coord;
        it.distance = a && b ? Math.round(haversine(a, b)) : null;
      }
    }
  };
  tier('name', (it, p) => norm(it.r.label) === norm(p.r.label));
  tier('venue_address', (it, p) => {
    if (!it.venue || !p.loc) return false;
    const k = addrKey(it.venue.line1, it.venue.suburb);
    return (
      k === addrKey(p.loc.line1, p.loc.suburb) ||
      k === addrKey(p.loc.advLine1, p.loc.advSuburb || p.loc.suburb) ||
      (venueNorm(it.venue.venue) === venueNorm(p.loc.venue) && norm(it.venue.suburb) === norm(p.loc.suburb))
    );
  });
  tier('coords_150m', (it, p) => {
    const a = it.venue?.loc?.coord, b = p.loc?.coord;
    return a && b && haversine(a, b) <= 150 && venueSimilarity(it.venue.venue, p.loc.venue) >= 0.5;
  });

  return {
    items: items.map((it) => {
      let method = it.method;
      let flag = '';
      if (!method && it.r.type === 'evc' && hasEarly22) method = 'district_early';
      if (!method) method = 'unmatched';
      if (it.r.type === 'evc' && it.m && norm(it.m.r.label) !== norm(it.r.label)) flag = 'evc_renamed';
      if (it.distance != null && it.distance > 150 && method === 'name') flag = flag || `moved_${it.distance}m`;
      return { label26: it.r.label, type: it.r.type, venue: it.venue, method, label22: it.m?.r.label ?? null, distance_m: it.distance, flag };
    }),
    abolished: pool.filter((p) => !p.used).map((p) => ({ label: p.r.label, type: p.r.type, venue: p.loc?.venue ?? null, suburb: p.loc?.suburb ?? null }))
  };
}
