// Phase 0: booth-matching dry run, 2026 result rows -> 2022 polling places, within district.
// Tiers: (1) normalised location name, (2) same venue or same street address,
//        (3) VEC 2022 coordinate within 150 m of a 2026 venue whose coordinate we can
//            already reuse, with a similar venue name.
// VEC publishes no voting-centre IDs in either year's files, so tier "ID" is unavailable.
import fs from 'node:fs';
import path from 'node:path';
import { readWorkbook, sheetObjects } from '../lib/xlsx.mjs';
import { parseByVotingCentre } from '../lib/vec-html.mjs';

const norm = (s) =>
  String(s ?? '').toLowerCase().replace(/\([a-z]*vc\)/g, '').replace(/&/g, ' and ')
    .replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
const venueNorm = (s) => norm(s).replace(/\b(evc|the|inc|hall|centre|center)\b/g, '').replace(/\s+/g, ' ').trim();
const addrNorm = (line, sub) => norm(line).replace(/^(\d+)[a-z]?( ?\d+[a-z]?)?\b/, '$1') + '|' + norm(sub);
const dname = (s) => String(s).replace(/ District$/i, '').trim();
const slug = (s) => dname(s).toLowerCase().replace(/[^a-z0-9]+/g, '-');
const hav = (a, b) => {
  const R = 6371000, r = Math.PI / 180;
  const dLat = (b[1] - a[1]) * r, dLon = (b[0] - a[0]) * r;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a[1] * r) * Math.cos(b[1] * r) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
};
const tokens = (s) => new Set(venueNorm(s).split(' ').filter((t) => t.length > 2));
const similar = (a, b) => {
  const A = tokens(a), B = tokens(b);
  if (!A.size || !B.size) return false;
  let n = 0;
  for (const t of A) if (B.has(t)) n++;
  return n / Math.min(A.size, B.size) >= 0.5;
};

// ---- 2026 locations
const L26 = readWorkbook('data/raw/2026/vec_files/voting_locations_2026.xlsx');
const loc26 = [...sheetObjects(L26, 'VCs'), ...sheetObjects(L26, 'EVCs')];
const loc26By = new Map();
for (const r of loc26) {
  loc26By.set(slug(r.District) + '|' + norm(r['Voting Location Name']), r);
  if (!loc26By.has('*|' + norm(r['Voting Location Name']))) loc26By.set('*|' + norm(r['Voting Location Name']), r);
}
// ---- 2022 locations (with VEC lat/long)
const loc22 = sheetObjects(readWorkbook('data/raw/2022/vec_files/voting_centre_locations_2022.xlsx'), 'VC Locations');
const loc22By = new Map();
for (const r of loc22) {
  for (const d of String(r.Electorates).split(/[,;]/)) loc22By.set(slug(d) + '|' + norm(r.VotingLocationName), r);
  if (!loc22By.has('*|' + norm(r.VotingLocationName))) loc22By.set('*|' + norm(r.VotingLocationName), r);
}
const addr22 = new Map();
for (const r of loc22.filter((r) => r.Lat)) {
  addr22.set(addrNorm(r.PhysicalAddressLine1, r.PhysicalSuburb), r);
  addr22.set(addrNorm(r.AdvertisedAddressLine1, r.AdvertisedSuburb), r);
}
// Coordinate for a 2026 venue when reusable from 2022 (same address / venue+suburb).
const coord26 = (l) => {
  if (!l) return null;
  const a = addr22.get(addrNorm(l['Address Line 1'], l.Suburb));
  if (a) return [a.Long, a.Lat];
  const v = loc22.find((r) => r.Lat && venueNorm(r.VenueName) === venueNorm(l['Venue Name']) && norm(r.PhysicalSuburb) === norm(l.Suburb));
  return v ? [v.Long, v.Lat] : null;
};

// ---- 2022 polling places by district (analyst file; rechecked first preferences)
const res22 = sheetObjects(readWorkbook('data/raw/2022/vec_files/la_all_district_results_2022.xlsx'));
const pp22 = new Map(); // slug -> Map(name -> {name,type})
for (const r of res22) {
  if (!/^(Ordinary|Early Votes)$/.test(r['Vote type new'])) continue;
  if (/^Other Early Votes$/i.test(r['Polling place'])) continue;
  const s = slug(r.Electorate);
  if (!pp22.has(s)) pp22.set(s, new Map());
  pp22.get(s).set(r['Polling place'], { name: r['Polling place'], type: r['Vote type new'] === 'Ordinary' ? 'booth' : 'evc' });
}

// ---- match
const root = 'data/raw/2026/vec_html';
const rows = [];
const perDistrict = [];
for (const s of fs.readdirSync(root).filter((d) => !d.startsWith('_'))) {
  const pri = parseByVotingCentre(fs.readFileSync(path.join(root, s, 'primary_by_vc.html'), 'utf8'));
  const cand26 = pri.rows.filter((r) => (r.type === 'booth' || r.type === 'evc') && !/mevc/i.test(r.label));
  const pool = [...(pp22.get(s)?.values() ?? [])].map((p) => ({ ...p, loc: loc22By.get(s + '|' + norm(p.name)) ?? loc22By.get('*|' + norm(p.name)), used: false }));
  const items = cand26.map((r) => ({ r, loc: loc26By.get(s + '|' + norm(r.label)) ?? loc26By.get('*|' + norm(r.label)), m: null, method: null }));

  const tryTier = (method, test) => {
    for (const it of items) {
      if (it.m) continue;
      const p = pool.find((p) => !p.used && p.type === it.r.type && test(it, p));
      if (p) { p.used = true; it.m = p; it.method = method; }
    }
  };
  tryTier('name', (it, p) => norm(it.r.label) === norm(p.name));
  tryTier('venue_address', (it, p) => it.loc && p.loc && (
    addrNorm(it.loc['Address Line 1'], it.loc.Suburb) === addrNorm(p.loc.PhysicalAddressLine1, p.loc.PhysicalSuburb) ||
    addrNorm(it.loc['Address Line 1'], it.loc.Suburb) === addrNorm(p.loc.AdvertisedAddressLine1, p.loc.AdvertisedSuburb) ||
    (venueNorm(it.loc['Venue Name']) === venueNorm(p.loc.VenueName) && norm(it.loc.Suburb) === norm(p.loc.PhysicalSuburb))));
  tryTier('coords_150m', (it, p) => {
    const c = coord26(it.loc);
    return c && p.loc?.Lat && hav(c, [p.loc.Long, p.loc.Lat]) <= 150 && similar(it.loc['Venue Name'], p.loc.VenueName);
  });

  const un26 = items.filter((i) => !i.m);
  const ab22 = pool.filter((p) => !p.used);
  perDistrict.push({ s, n26: items.length, matched: items.length - un26.length, un26: un26.length, abolished22: ab22.length, mevc: pri.rows.filter((r) => /mevc/i.test(r.label)).length });
  for (const it of items) rows.push({ district: s, label: it.r.label, type: it.r.type, method: it.method ?? 'unmatched', match22: it.m?.name ?? '' });
}

const by = (k) => rows.reduce((a, r) => ((a[r[k]] = (a[r[k]] || 0) + 1), a), {});
console.log('2026 rows (excl. MEVC):', rows.length);
console.log('By method:', by('method'));
for (const t of ['booth', 'evc']) {
  const sub = rows.filter((r) => r.type === t);
  console.log(`  ${t}: ${sub.filter((r) => r.method !== 'unmatched').length}/${sub.length} matched`, sub.reduce((a, r) => ((a[r.method] = (a[r.method] || 0) + 1), a), {}));
}
console.log('2022 booths/EVCs with no 2026 match (abolished):', perDistrict.reduce((a, d) => a + d.abolished22, 0));
console.log('Districts missing from 2022 file:', perDistrict.filter((d) => !pp22.has(d.s)).map((d) => d.s));
const worst = [...perDistrict].sort((a, b) => b.un26 - a.un26).slice(0, 12);
console.log('Most unmatched 2026 rows:', worst.map((d) => `${d.s} ${d.un26}/${d.n26}`).join(', '));
console.log('Sample unmatched EVCs:', rows.filter((r) => r.type === 'evc' && r.method === 'unmatched').slice(0, 10).map((r) => `${r.district}: ${r.label}`));
console.log('Sample unmatched booths:', rows.filter((r) => r.type === 'booth' && r.method === 'unmatched').slice(0, 10).map((r) => `${r.district}: ${r.label}`));
fs.writeFileSync('data/processed/discovery/survey_matches.json', JSON.stringify({ perDistrict, rows }, null, 1));
