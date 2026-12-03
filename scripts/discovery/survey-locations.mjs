// Phase 0: how well do 2026 result row labels join to the 2026 voting-locations
// file, and how many 2026 venues can reuse a VEC 2022 coordinate?
import fs from 'node:fs';
import path from 'node:path';
import { readWorkbook, sheetObjects } from '../lib/xlsx.mjs';
import { parseByVotingCentre } from '../lib/vec-html.mjs';

export const norm = (s) =>
  String(s ?? '')
    .toLowerCase()
    .replace(/\([a-z]*vc\)/g, '') // (JVC) (HJVC) (JEVC) suffixes
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9 ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
const districtName = (s) => String(s).replace(/ District$/i, '').trim();
const slugify = (s) => districtName(s).toLowerCase().replace(/[^a-z0-9]+/g, '-');

const sheet = sheetObjects;
const loc26 = readWorkbook('data/raw/2026/vec_files/voting_locations_2026.xlsx');
const vcs = sheet(loc26, 'VCs').map((r) => ({ ...r, kind: 'booth' }));
const evcs = sheet(loc26, 'EVCs').map((r) => ({ ...r, kind: 'evc' }));
const loc22 = sheet(readWorkbook('data/raw/2022/vec_files/voting_centre_locations_2022.xlsx'), 'VC Locations');
console.log('2022 location types:', [...new Set(loc22.map((r) => r.VotingLocationTypeDesc))].join(' | '));

// Index 2026 locations by district + normalised location name.
const idx = new Map();
for (const r of [...vcs, ...evcs]) idx.set(slugify(r.District) + '|' + norm(r['Voting Location Name']), r);
// EVCs are also listed by name regardless of district (votes from other districts).
const evcByName = new Map(evcs.map((r) => [norm(r['Voting Location Name']), r]));

const root = 'data/raw/2026/vec_html';
let n = 0, hit = 0;
const misses = [];
for (const slug of fs.readdirSync(root).filter((d) => !d.startsWith('_'))) {
  const pri = parseByVotingCentre(fs.readFileSync(path.join(root, slug, 'primary_by_vc.html'), 'utf8'));
  for (const r of pri.rows.filter((r) => r.type === 'booth' || r.type === 'evc')) {
    n++;
    const k = norm(r.label);
    if (idx.has(slug + '|' + k) || (r.type === 'evc' && evcByName.has(k))) hit++;
    else misses.push(`${slug}: ${r.label} [${r.type}]`);
  }
}
console.log(`2026 result rows joined to locations file: ${hit}/${n}`);
console.log('Sample misses:', misses.slice(0, 25));

// Address reuse from 2022 (which carries VEC lat/long).
const addrKey = (line, suburb) => norm(line).replace(/^(\d+)[a-z]?(-\d+[a-z]?)?/, '$1') + '|' + norm(suburb);
const a22 = new Map(loc22.filter((r) => r.Lat).map((r) => [addrKey(r.PhysicalAddressLine1, r.PhysicalSuburb), r]));
const a22adv = new Map(loc22.filter((r) => r.Lat).map((r) => [addrKey(r.AdvertisedAddressLine1, r.AdvertisedSuburb), r]));
const v22 = new Map(loc22.filter((r) => r.Lat).map((r) => [norm(r.VenueName) + '|' + norm(r.PhysicalSuburb), r]));
let reuse = 0;
const venues = new Map();
for (const r of [...vcs, ...evcs]) venues.set(norm(r['Venue Name']) + '|' + norm(r['Address Line 1']) + '|' + norm(r.Suburb), r);
for (const r of venues.values()) {
  if (a22.has(addrKey(r['Address Line 1'], r.Suburb)) || a22adv.has(addrKey(r['Address Line 1'], r.Suburb)) || v22.has(norm(r['Venue Name']) + '|' + norm(r.Suburb))) reuse++;
}
console.log(`Distinct 2026 venues: ${venues.size}; reusable VEC 2022 coordinate (same address or venue+suburb): ${reuse}`);

// Where do the misses live?
const byName = new Map();
for (const r of [...vcs, ...evcs]) {
  const k = norm(r['Voting Location Name']);
  (byName.get(k) ?? byName.set(k, []).get(k)).push(districtName(r.District));
}
const missKinds = { mevc: 0, other_district: 0, nowhere: [] };
for (const m of misses) {
  const [, label] = m.match(/: (.*) \[/);
  if (/mevc/i.test(label)) missKinds.mevc++;
  else if (byName.has(norm(label))) missKinds.other_district++;
  else missKinds.nowhere.push(m);
}
console.log('Misses: MEVC', missKinds.mevc, '| listed under another district', missKinds.other_district, '| not in file', missKinds.nowhere.length);
console.log(missKinds.nowhere.slice(0, 30));
