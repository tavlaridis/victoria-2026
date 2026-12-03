// Resolve a coordinate for every 2026 venue.
// Priority: manual override > VEC 2022 coordinate (same address / venue+suburb) > Vicmap Address cache.
import fs from 'node:fs';
import { loadVenues2026, reusable2022Coord } from '../lib/venues.mjs';
import { resolveFromCache } from '../lib/address.mjs';
import { norm, venueNorm } from '../lib/normalise.mjs';

const CACHE = 'data/raw/geocode/vicmap_responses.json';
const OVERRIDES = 'data/raw/geocode/manual_overrides.csv';

function readOverrides() {
  if (!fs.existsSync(OVERRIDES)) return new Map();
  const lines = fs.readFileSync(OVERRIDES, 'utf8').split(/\r?\n/).filter(Boolean);
  const head = lines.shift().split(',');
  const m = new Map();
  for (const l of lines) {
    // simple CSV: quoted fields allowed
    const cells = [...l.matchAll(/("([^"]|"")*"|[^,]*)(,|$)/g)].map((x) => x[1].replace(/^"|"$/g, '').replace(/""/g, '"')).slice(0, head.length);
    const r = Object.fromEntries(head.map((h, i) => [h, cells[i]]));
    m.set(venueNorm(r.venue) + '|' + norm(r.suburb), { coord: [+r.lon, +r.lat], precision: 'manual', source: r.note || 'manual override' });
  }
  return m;
}

export function locateVenues() {
  const venues = loadVenues2026();
  const cache = fs.existsSync(CACHE) ? JSON.parse(fs.readFileSync(CACHE, 'utf8')) : {};
  const overrides = readOverrides();
  const stats = {};
  for (const v of venues) {
    v.loc = overrides.get(venueNorm(v.venue) + '|' + norm(v.suburb)) ?? reusable2022Coord(v) ?? resolveFromCache(v, cache) ?? null;
    const k = v.loc?.precision ?? 'unlocated';
    stats[k] = (stats[k] || 0) + 1;
  }
  return { venues, stats };
}
