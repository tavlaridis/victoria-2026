// Phase 0 survey of the 2022 VEC snapshot + cross-year 2PP availability.
import fs from 'node:fs';
import path from 'node:path';
import { parseByVotingCentre } from '../lib/vec-html.mjs';
import { readWorkbook, sheetObjects } from '../lib/xlsx.mjs';

const root = 'data/raw/2022/vec_html';
const COAL = /^(Liberal|The Nationals|National)/i;
const ALP = /Labor/i;
const short = (p) => (!p ? 'IND' : ALP.test(p) ? 'ALP' : /^Liberal$/i.test(p) ? 'LIB' : /Nationals/i.test(p) ? 'NAT' : /Greens/i.test(p) ? 'GRN' : p);

const out = {};
for (const slug of fs.readdirSync(root).filter((d) => !d.startsWith('_'))) {
  const f = path.join(root, slug, 'ncp_by_vc.html');
  if (!fs.existsSync(f)) { out[slug] = { pair: 'NO 2CP PAGE' }; continue; }
  const t = parseByVotingCentre(fs.readFileSync(f, 'utf8'));
  const c = t.columns.filter((x) => x.kind === 'candidate');
  const types = {};
  t.rows.forEach((r) => (types[r.type] = (types[r.type] || 0) + 1));
  out[slug] = {
    pair: c.map((x) => short(x.party)).join(' v '),
    classic: c.length === 2 && c.some((x) => ALP.test(x.party)) && c.some((x) => COAL.test(x.party)),
    booths: types.booth || 0,
    evcRows: types.evc || 0,
    earlyLump: types.early_other || 0
  };
}
const vals = Object.values(out);
const tally = {};
vals.forEach((o) => (tally[o.pair] = (tally[o.pair] || 0) + 1));
console.log('2022 districts with pages:', vals.length);
console.log('2022 2CP pairings:', tally);
console.log('2022 classic ALP v Coalition booth 2CP:', vals.filter((o) => o.classic).length);
console.log('2022 2CP tables itemising EVCs:', vals.filter((o) => o.evcRows > 0).length, '| with an un-itemised early lump:', vals.filter((o) => o.earlyLump > 0).length);

// Cross-check vs VEC's 2022 2PP file "Method" column.
const tpp = sheetObjects(readWorkbook('data/raw/2022/vec_files/la_2pp_all_districts_2022.xlsx'), 'Sheet1');
const slug = (s) => s.replace(/\s*\(.*\)$/, '').toLowerCase().replace(/[^a-z0-9]+/g, '-');
const mism = tpp.filter((r) => r.District !== 'TOTAL' && out[slug(r.District)]).filter((r) => (r.Method === '2PP') === out[slug(r.District)].classic);
console.log('2PP-file "2PP" method seats where booth 2CP IS classic (or vice versa):', mism.map((r) => r.District));

// Booth-level 2PP swing availability = classic in both years.
const p26 = JSON.parse(fs.readFileSync('data/processed/discovery/survey_pairs_2026.json', 'utf8'));
const both = p26.filter((o) => o.classic && out[o.slug]?.classic);
console.log('Districts with classic ALP v Coalition booth 2CP in BOTH years:', both.length, '/ 88');
console.log('  2026-classic but 2022 not:', p26.filter((o) => o.classic && !out[o.slug]?.classic).map((o) => o.slug));
const tot22 = tpp.find((r) => r.District === 'TOTAL');
console.log('VEC 2022 statewide 2PP row:', tot22);
fs.writeFileSync('data/processed/discovery/survey_pairs_2022.json', JSON.stringify(out, null, 1));
