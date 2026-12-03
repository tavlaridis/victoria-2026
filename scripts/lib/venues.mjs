// Voting-venue tables for 2026 (addresses only) and 2022 (with VEC lat/long).
import { readWorkbook, sheetObjects } from './xlsx.mjs';
import { norm, venueNorm, addrKey, slugify } from './normalise.mjs';

const LOC26 = 'data/raw/2026/vec_files/voting_locations_2026.xlsx';
const LOC22 = 'data/raw/2022/vec_files/voting_centre_locations_2022.xlsx';

let _l22;
/** 2022 locations (rows with coordinates), plus lookup maps. */
export function loc2022() {
  if (_l22) return _l22;
  const rows = sheetObjects(readWorkbook(LOC22), 'VC Locations').map((r) => ({
    name: r.VotingLocationName,
    venue: r.VenueName,
    type: r.VotingLocationTypeDesc,
    districts: String(r.Electorates).split(/[,;]/).map((d) => slugify(d)).filter(Boolean),
    line1: r.PhysicalAddressLine1,
    suburb: r.PhysicalSuburb,
    advLine1: r.AdvertisedAddressLine1,
    advSuburb: r.AdvertisedSuburb,
    coord: r.Lat && r.Long ? [+(+r.Long).toFixed(6), +(+r.Lat).toFixed(6)] : null
  }));
  const byAddr = new Map();
  const byVenue = new Map();
  const byName = new Map();
  for (const r of rows) {
    if (r.coord) {
      byAddr.set(addrKey(r.line1, r.suburb), r);
      byAddr.set(addrKey(r.advLine1, r.advSuburb || r.suburb), r);
      byVenue.set(venueNorm(r.venue) + '|' + norm(r.suburb), r);
    }
    for (const d of r.districts) byName.set(d + '|' + norm(r.name), r);
    if (!byName.has('*|' + norm(r.name))) byName.set('*|' + norm(r.name), r);
  }
  return (_l22 = { rows, byAddr, byVenue, byName });
}

let _v26;
/**
 * Distinct 2026 venues (VCs + EVCs; MEVCs have no fixed location), and a lookup from
 * (district slug, location name) -> venue. One venue can serve several districts.
 */
export function loadVenues2026() {
  if (_v26) return _v26;
  const wb = readWorkbook(LOC26);
  const venues = new Map();
  const rows = [
    ...sheetObjects(wb, 'VCs').map((r) => ({ ...r, kind: 'booth' })),
    ...sheetObjects(wb, 'EVCs').map((r) => ({ ...r, kind: 'evc' }))
  ];
  for (const r of rows) {
    const key = venueNorm(r['Venue Name']) + '|' + addrKey(r['Address Line 1'], r.Suburb);
    if (!venues.has(key))
      venues.set(key, {
        key,
        venue: String(r['Venue Name']).trim(),
        line1: String(r['Address Line 1']).trim(),
        line2: String(r['Address Line 2'] || '').replace(/^\(|\)$/g, '').replace(/^access via\s+/i, '').trim(),
        suburb: String(r.Suburb).trim(),
        postcode: String(r['Post Code']).trim(),
        names: new Set()
      });
    venues.get(key).names.add(slugify(r.District) + '|' + norm(r['Voting Location Name']));
    venues.get(key).names.add('*|' + norm(r['Voting Location Name']));
  }
  const list = [...venues.values()];
  list.byName = new Map();
  for (const v of list) for (const n of v.names) if (!list.byName.has(n) || !n.startsWith('*')) list.byName.set(n, v);
  return (_v26 = list);
}

/** VEC 2022 coordinate for a 2026 venue if it is at the same address, or same venue in the same suburb. */
export function reusable2022Coord(v) {
  const L = loc2022();
  const hit = L.byAddr.get(addrKey(v.line1, v.suburb)) || L.byVenue.get(venueNorm(v.venue) + '|' + norm(v.suburb));
  return hit ? { coord: hit.coord, precision: 'vec_2022', source: `${hit.venue}, ${hit.line1}, ${hit.suburb}` } : null;
}
