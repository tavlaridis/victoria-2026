// Phase 0: estimate Vicmap Address (CC BY 4.0) hit rate for 2026 venues lacking a 2022 VEC coordinate.
import { readWorkbook, sheetObjects } from '../lib/xlsx.mjs';
const norm = (s) => String(s ?? '').toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
const addrKey = (l, s) => norm(l).replace(/^(\d+)[a-z]?( ?\d+[a-z]?)?\b/, '$1') + '|' + norm(s);
const W = readWorkbook('data/raw/2026/vec_files/voting_locations_2026.xlsx');
const v26 = [...sheetObjects(W, 'VCs'), ...sheetObjects(W, 'EVCs')];
const l22 = sheetObjects(readWorkbook('data/raw/2022/vec_files/voting_centre_locations_2022.xlsx'), 'VC Locations').filter((r) => r.Lat);
const have = new Set(l22.flatMap((r) => [addrKey(r.PhysicalAddressLine1, r.PhysicalSuburb), addrKey(r.AdvertisedAddressLine1, r.AdvertisedSuburb), norm(r.VenueName) + '#' + norm(r.PhysicalSuburb)]));
const todo = [...new Map(v26.map((r) => [addrKey(r['Address Line 1'], r.Suburb), r])).values()]
  .filter((r) => !have.has(addrKey(r['Address Line 1'], r.Suburb)) && !have.has(norm(r['Venue Name']) + '#' + norm(r.Suburb)));
const sample = todo.filter((_, i) => i % Math.ceil(todo.length / 25) === 0);
let hit = 0;
for (const r of sample) {
  const line = String(r['Address Line 1']).toUpperCase().replace(/[’']/g, '').replace(/\s+/g, ' ').trim();
  const sub = String(r.Suburb).toUpperCase().trim();
  const q = new URLSearchParams({ service: 'WFS', version: '2.0.0', request: 'GetFeature', typeNames: 'open-data-platform:address', outputFormat: 'application/json', srsName: 'EPSG:4326', count: '1', propertyName: 'ezi_address,geom', CQL_FILTER: `ezi_address LIKE '${line.replace(/'/g, "''")} ${sub.replace(/'/g, "''")}%'` });
  const j = await (await fetch('https://opendata.maps.vic.gov.au/geoserver/wfs?' + q)).json();
  const ok = j.features?.length > 0;
  hit += ok;
  console.log(ok ? 'HIT ' : 'MISS', `${r['Address Line 1']}, ${r.Suburb}`, ok ? '' : `(${r['Venue Name']})`);
  await new Promise((res) => setTimeout(res, 300));
}
console.log(`Venues needing geocoding: ${todo.length}; sample hit rate ${hit}/${sample.length}`);
