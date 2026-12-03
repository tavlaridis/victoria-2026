// Geocodes 2026 voting venues that cannot reuse a VEC 2022 coordinate, using
// Vicmap Address (State of Victoria, CC BY 4.0) via the open WFS.
// Every WFS response is cached verbatim in data/raw/geocode/vicmap_responses.json
// so the build step (scripts/build) never needs the network.
//
// Usage: node scripts/fetch/geocode-vicmap.mjs
import fs from 'node:fs';
import { loadVenues2026, reusable2022Coord } from '../lib/venues.mjs';
import { planCqls } from '../lib/address.mjs';

const CACHE = 'data/raw/geocode/vicmap_responses.json';
const WFS = 'https://opendata.maps.vic.gov.au/geoserver/wfs';
fs.mkdirSync('data/raw/geocode', { recursive: true });
const cache = fs.existsSync(CACHE) ? JSON.parse(fs.readFileSync(CACHE, 'utf8')) : {};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function wfs(cql, props = 'ezi_address,house_number_1,geom', count = 2000) {
  if (cache[cql]) return cache[cql];
  const q = new URLSearchParams({
    service: 'WFS', version: '2.0.0', request: 'GetFeature', typeNames: 'open-data-platform:address',
    outputFormat: 'application/json', srsName: 'EPSG:4326', count: String(count), propertyName: props, CQL_FILTER: cql
  });
  for (let i = 1; i <= 3; i++) {
    try {
      const res = await fetch(`${WFS}?${q}`);
      if (res.ok) {
        const j = await res.json();
        const slim = {
          fetched_at: new Date().toISOString(),
          features: j.features.map((f) => ({ ezi: f.properties.ezi_address, n: f.properties.house_number_1, c: f.geometry.coordinates.map((x) => +x.toFixed(6)) }))
        };
        cache[cql] = slim;
        await sleep(250);
        return slim;
      }
    } catch (e) {
      console.warn('  retry', i, e.message);
    }
    await sleep(1500 * i);
  }
  throw new Error('WFS failed: ' + cql);
}

const venues = loadVenues2026();
const todo = venues.filter((v) => !reusable2022Coord(v));
console.log(`Venues: ${venues.length}; need geocoding: ${todo.length}`);

let n = 0;
for (const v of todo) {
  for (const cql of planCqls(v)) await wfs(cql);
  if (++n % 25 === 0) {
    fs.writeFileSync(CACHE, JSON.stringify(cache));
    console.log(`  ${n}/${todo.length}`);
  }
}
fs.writeFileSync(CACHE, JSON.stringify(cache));
console.log('Cached queries:', Object.keys(cache).length);
