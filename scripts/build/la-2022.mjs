// Load the 2022 Legislative Assembly baseline:
//  - primaries by polling place: VEC analyst XLSX (final recheck), Narracan from the 2023 supplementary HTML
//  - 2CP by polling place: VEC HTML (early votes are a single lump per district)
//  - district 2PP: VEC 2PP XLSX
//  - elected members: VEC HTML summary pages
import fs from 'node:fs';
import path from 'node:path';
import { readWorkbook, sheetObjects } from '../lib/xlsx.mjs';
import { parseByVotingCentre, parseSummary } from '../lib/vec-html.mjs';
import { partyCode } from '../lib/parties.mjs';
import { slugify } from '../lib/normalise.mjs';
import { tableToResults } from './la-2026.mjs';

const ROOT = 'data/raw/2022/vec_html';
const NARRACAN = 'data/raw/2022/narracan_supplementary_2023';

const TYPE = {
  Ordinary: 'booth', 'Early Votes': 'evc', 'Absent Votes': 'absent', 'Postal Votes': 'postal',
  'Provisional Votes': 'provisional', 'Marked As Voted': 'marked'
};

function fromAnalystFile() {
  const rows = sheetObjects(readWorkbook('data/raw/2022/vec_files/la_all_district_results_2022.xlsx'));
  const D = {};
  for (const r of rows) {
    const slug = slugify(r.Electorate);
    const d = (D[slug] ??= { cands: new Map(), places: new Map() });
    const party = String(r['Party name'] ?? '').trim();
    const place = String(r['Polling place']).trim();
    const vt = r['Vote type new'];
    const type = /^other early votes$/i.test(place) ? 'early_other' : TYPE[vt] ?? 'other';
    const p = d.places.get(place) ?? d.places.set(place, { label: place, type, byCand: new Map(), informal: 0, total: 0 }).get(place);
    const v = +r.Votes || 0;
    if (party === 'Informal Votes') p.informal += v;
    else if (party === 'Total Votes') p.total += v;
    else {
      const key = +r['Ballot order'];
      if (!d.cands.has(key)) d.cands.set(key, { name: String(r['Candidate name']).trim(), party: party === 'Independent' ? '' : party, code: partyCode(party) });
      p.byCand.set(key, (p.byCand.get(key) ?? 0) + v);
    }
  }
  const out = {};
  for (const [slug, d] of Object.entries(D)) {
    const order = [...d.cands.keys()].sort((a, b) => a - b);
    const candidates = order.map((k) => d.cands.get(k));
    const prow = [...d.places.values()].map((p) => ({ label: p.label, type: p.type, votes: order.map((k) => p.byCand.get(k) ?? 0), informal: p.informal, total: p.total }));
    const grand = prow.reduce(
      (a, r) => ({ ...a, votes: a.votes.map((x, i) => x + r.votes[i]), informal: a.informal + r.informal, total: a.total + r.total }),
      { label: 'Total', type: 'total', votes: order.map(() => 0), informal: 0, total: 0 }
    );
    out[slug] = { candidates: candidates.map((c, i) => ({ ...c, votes: grand.votes[i] })), rows: prow, grand };
  }
  return out;
}

function earlyAggregate(rows) {
  const early = rows.filter((r) => r.type === 'evc' || r.type === 'early_other');
  if (!early.length) return null;
  return early.reduce(
    (a, r) => ({ ...a, votes: a.votes.map((x, i) => x + r.votes[i]), informal: a.informal + r.informal, total: a.total + r.total }),
    { label: 'Early votes (district total)', type: 'early_district', votes: early[0].votes.map(() => 0), informal: 0, total: 0 }
  );
}

export function load2022() {
  const prim = fromAnalystFile();
  const out = {};
  const dirs = fs.readdirSync(ROOT).filter((d) => !d.startsWith('_'));
  for (const slug of [...dirs, 'narracan']) {
    const isNarracan = slug === 'narracan';
    const dir = isNarracan ? NARRACAN : path.join(ROOT, slug);
    const sum = parseSummary(fs.readFileSync(path.join(dir, 'summary.html'), 'utf8'));
    const htmlPrim = tableToResults(parseByVotingCentre(fs.readFileSync(path.join(dir, 'primary_by_vc.html'), 'utf8')));
    let p;
    if (isNarracan) {
      // Only booths are itemised; early votes only as a section total.
      const tbl = parseByVotingCentre(fs.readFileSync(path.join(dir, 'primary_by_vc.html'), 'utf8'));
      const earlyTot = tbl.rows.find((r) => /^early votes total$/i.test(r.label));
      p = { ...htmlPrim };
      const ci = tbl.columns.map((c, i) => [c, i]).filter(([c]) => c.kind === 'candidate').map(([, i]) => i);
      p.early = earlyTot ? { label: 'Early votes (district total)', type: 'early_district', votes: ci.map((i) => earlyTot.values[i]), informal: earlyTot.values[tbl.columns.findIndex((c) => c.kind === 'informal')], total: earlyTot.values[tbl.columns.findIndex((c) => c.kind === 'total')] } : null;
    } else {
      p = prim[slug];
      if (!p) throw new Error(`2022 analyst file has no district ${slug}`);
      p.early = earlyAggregate(p.rows);
    }
    // Elected member's party from the HTML column headers (names there are "SURNAME, Given").
    const electedCol = htmlPrim.candidates.find((c) => c.name === sum.elected);
    let ncp = null;
    const ncpFile = path.join(dir, 'ncp_by_vc.html');
    if (fs.existsSync(ncpFile)) {
      const t = tableToResults(parseByVotingCentre(fs.readFileSync(ncpFile, 'utf8')));
      ncp = { candidates: t.candidates.map((c, i) => ({ ...c, votes: t.grand?.votes[i] ?? null })), rows: t.rows, grand: t.grand };
    }
    out[slug] = {
      slug,
      source: isNarracan ? 'Narracan District supplementary election, 28 January 2023' : '2022 state election (final recheck)',
      formal: sum.formal,
      informal: sum.informal,
      total: sum.total,
      elected: sum.elected ? { name: sum.elected, party: sum.elected_party ?? electedCol?.party ?? '', code: partyCode(sum.elected_party ?? electedCol?.party) } : null,
      candidates: p.candidates,
      rows: p.rows,
      grand: p.grand,
      early: p.early,
      ncp
    };
  }

  // District 2PP (ALP v Coalition) from the VEC 2PP file. Header cells carry padding spaces.
  const tpp = sheetObjects(readWorkbook('data/raw/2022/vec_files/la_2pp_all_districts_2022.xlsx'), 'Sheet1').map((r) =>
    Object.fromEntries(Object.entries(r).map(([k, v]) => [k.trim(), v]))
  );
  let stateTpp = null;
  for (const r of tpp) {
    if (r.District === 'TOTAL') { stateTpp = { alp: r['ALP votes'], coal: r['Coalition votes'], formal: r['Total formal votes'] }; continue; }
    const s = slugify(r.District);
    if (out[s]) out[s].tpp = { alp: r['ALP votes'], coal: r['Coalition votes'], formal: r['Total formal votes'], method: r.Method };
  }
  return { districts: out, stateTpp };
}
