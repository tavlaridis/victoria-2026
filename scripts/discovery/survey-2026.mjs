// Phase 0 survey of the 2026 VEC HTML snapshot: 2CP pairings, row types,
// and whether itemised rows reconcile to the published totals.
import fs from 'node:fs';
import path from 'node:path';
import { parseByVotingCentre, parseSummary } from '../lib/vec-html.mjs';

const root = 'data/raw/2026/vec_html';
const COALITION = /^(Liberal|The Nationals|National)/i;
const ALP = /Labor/i;
const short = (p) =>
  !p ? 'IND' : ALP.test(p) ? 'ALP' : /^Liberal$/i.test(p) ? 'LIB' : /Nationals/i.test(p) ? 'NAT' : /Greens/i.test(p) ? 'GRN' : /One Nation/i.test(p) ? 'ONP' : p;

const out = [];
const problems = [];
for (const slug of fs.readdirSync(root).filter((d) => !d.startsWith('_'))) {
  const dir = path.join(root, slug);
  const sum = parseSummary(fs.readFileSync(path.join(dir, 'summary.html'), 'utf8'));
  const pri = parseByVotingCentre(fs.readFileSync(path.join(dir, 'primary_by_vc.html'), 'utf8'));
  const ncpFile = path.join(dir, 'ncp_by_vc.html');
  const ncp = fs.existsSync(ncpFile) ? parseByVotingCentre(fs.readFileSync(ncpFile, 'utf8')) : null;

  // Reconcile: itemised rows (all non-total rows) must sum to the grand total row, per column.
  const check = (tbl, label) => {
    if (!tbl) return;
    const grand = tbl.rows.find((r) => r.isTotal && /first preference|two candidate|^total$/i.test(r.label));
    const items = tbl.rows.filter((r) => !r.isTotal);
    tbl.columns.forEach((c, i) => {
      const s = items.reduce((a, r) => a + (r.values[i] ?? 0), 0);
      if (grand && s !== grand.values[i]) problems.push(`${slug} ${label} col "${c.name}": items ${s} != total ${grand.values[i]}`);
    });
    const totalCol = tbl.columns.findIndex((c) => c.kind === 'total');
    if (grand && sum.total != null && grand.values[totalCol] !== sum.total)
      problems.push(`${slug} ${label}: table total ${grand.values[totalCol]} != summary total ${sum.total}`);
  };
  check(pri, 'primary');
  check(ncp, '2cp');

  const cands = ncp ? ncp.columns.filter((c) => c.kind === 'candidate') : [];
  const pair = cands.map((c) => short(c.party)).join(' v ');
  const classic = cands.length === 2 && cands.some((c) => ALP.test(c.party)) && cands.some((c) => COALITION.test(c.party));
  const types = {};
  pri.rows.forEach((r) => (types[r.type] = (types[r.type] || 0) + 1));
  out.push({ slug, pair: ncp ? pair : 'NO 2CP PAGE', classic, booths: types.booth || 0, evcs: types.evc || 0, sum });
}

const tally = {};
out.forEach((o) => (tally[o.pair] = (tally[o.pair] || 0) + 1));
console.log('2CP pairings (2026):', Object.entries(tally).sort((a, b) => b[1] - a[1]));
console.log('Classic ALP v Coalition 2CP:', out.filter((o) => o.classic).length, '/', out.length);
console.log('No 2CP page:', out.filter((o) => o.pair === 'NO 2CP PAGE').map((o) => o.slug).join(', '));
console.log('Booth rows:', out.reduce((a, o) => a + o.booths, 0), ' EVC rows:', out.reduce((a, o) => a + o.evcs, 0));
const stamps = [...new Set(out.map((o) => o.sum.last_updated))];
console.log('Last-updated stamps:', stamps.length, stamps.slice(0, 3));
const elected = out.filter((o) => o.sum.elected);
console.log('Districts with a declared/successful candidate shown:', elected.length);
console.log('Totals: formal', out.reduce((a, o) => a + o.sum.formal, 0), 'informal', out.reduce((a, o) => a + o.sum.informal, 0), 'total', out.reduce((a, o) => a + o.sum.total, 0));
console.log('Reconciliation problems:', problems.length);
problems.slice(0, 15).forEach((p) => console.log('  ', p));
fs.writeFileSync('data/processed/discovery/survey_pairs_2026.json', JSON.stringify(out.map(({ sum, ...o }) => o), null, 1));
