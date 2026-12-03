// Load 2026 Legislative Assembly results from the stored VEC HTML pages.
import fs from 'node:fs';
import path from 'node:path';
import { parseByVotingCentre, parseSummary } from '../lib/vec-html.mjs';
import { readWorkbook, sheetRows } from '../lib/xlsx.mjs';
import { partyCode } from '../lib/parties.mjs';
import { slugify } from '../lib/normalise.mjs';

const ROOT = 'data/raw/2026/vec_html';
const THREE_CP = { ivanhoe: 'data/raw/2026/vec_files/3cp_ivanhoe_2026.xlsx', williamstown: 'data/raw/2026/vec_files/3cp_williamstown_2026.xlsx' };

/** Convert a parsed by-VC table into {candidates, rows, totals}. */
export function tableToResults(tbl) {
  const ci = tbl.columns.map((c, i) => [c, i]).filter(([c]) => c.kind === 'candidate');
  const ii = tbl.columns.findIndex((c) => c.kind === 'informal');
  const ti = tbl.columns.findIndex((c) => c.kind === 'total');
  const mi = tbl.columns.findIndex((c) => c.kind === 'missort');
  const candidates = ci.map(([c]) => ({ name: c.name, party: c.party, code: partyCode(c.party) }));
  const toRow = (r) => ({
    label: r.label,
    type: r.type,
    votes: ci.map(([, i]) => r.values[i] ?? 0),
    missort: mi >= 0 ? r.values[mi] ?? 0 : 0,
    informal: ii >= 0 ? r.values[ii] ?? 0 : 0,
    total: ti >= 0 ? r.values[ti] ?? 0 : 0
  });
  const rows = tbl.rows.filter((r) => !r.isTotal).map(toRow);
  const grand = tbl.rows.find((r) => r.isTotal && /first preference|two candidate|^total$/i.test(r.label));
  return { candidates, rows, grand: grand ? toRow(grand) : null };
}

function load3cp(file) {
  const r = sheetRows(readWorkbook(file));
  const hdr = r.findIndex((x) => x[2] && x[5] && /Total Formal/i.test(String(x[5])));
  const names = r[hdr].slice(2, 5);
  const parties = r[hdr + 1].slice(2, 5);
  const t = r.findIndex((x) => /^TOTAL ALL VOTE TYPES/i.test(String(x[0])));
  const line = r.slice(t, t + 4).find((x) => x[1] === '3CP');
  const printed = r.find((x) => /^Print Date/i.test(String(x[0])))?.[0] ?? null;
  return {
    kind: '3cp',
    printed,
    candidates: names.map((n, i) => ({ name: n, party: parties[i], code: partyCode(parties[i]), votes: line[2 + i] })),
    formal: line[5],
    informal: line[6],
    total: line[7]
  };
}

/**
 * The VEC's 2026 first-preference page splits a hyphenated surname across the name and party cells
 * (e.g. name "MATTHEWS", party "WARD, Kathleen" for MATTHEWS-WARD, Kathleen) and loses the party.
 * Repair those columns from the VEC candidate list (full name + registered party) and the 2CP page.
 */
const SPLIT = /^[A-Z][A-Z'’ -]*,\s/;
function loadRoster() {
  const rows = sheetRows(readWorkbook('data/raw/2026/vec_files/candidates_2026.xls'));
  const roster = new Map();
  let slug = null;
  for (const r of rows) {
    const a = String(r[0] ?? '').trim();
    if (/ District$/.test(a)) { slug = slugify(a); roster.set(slug, []); continue; }
    if (!slug || !a || /^Candidates$|^\(/.test(a)) continue;
    roster.get(slug).push({ name: a, rpp: String(r[4] ?? '').trim() });
  }
  return roster;
}
const rppToParty = (rpp) =>
  /labor/i.test(rpp) ? 'Australian Labor Party' : /^liberal party/i.test(rpp) ? 'Liberal' : /national/i.test(rpp) ? 'The Nationals' : /greens/i.test(rpp) ? 'The Greens' : rpp;

function repairSplitColumns(tbl, slug, roster, ncpCands) {
  for (const c of tbl.columns) {
    if (c.kind !== 'candidate' || !SPLIT.test(c.party)) continue;
    const options = [`${c.name}-${c.party}`, `${c.name} ${c.party}`];
    const hit = (roster.get(slug) ?? []).find((r) => options.includes(r.name));
    const name = hit?.name ?? options[0];
    const fromNcp = ncpCands?.find((n) => n.name === name)?.party;
    c.name = name;
    c.party = fromNcp ?? rppToParty(hit?.rpp ?? '');
    c.repaired = true;
  }
}

export function load2026() {
  const roster = loadRoster();
  const out = {};
  const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, '_manifest.json'), 'utf8'));
  for (const slug of fs.readdirSync(ROOT).filter((d) => !d.startsWith('_'))) {
    const dir = path.join(ROOT, slug);
    const sum = parseSummary(fs.readFileSync(path.join(dir, 'summary.html'), 'utf8'));
    const primTbl = parseByVotingCentre(fs.readFileSync(path.join(dir, 'primary_by_vc.html'), 'utf8'));
    let ncp = { kind: 'none', note: null };
    const ncpFile = path.join(dir, 'ncp_by_vc.html');
    let ncpTbl = null;
    if (fs.existsSync(ncpFile)) {
      ncpTbl = parseByVotingCentre(fs.readFileSync(ncpFile, 'utf8'));
      repairSplitColumns(ncpTbl, slug, roster, null);
    }
    repairSplitColumns(primTbl, slug, roster, ncpTbl?.columns.filter((c) => c.kind === 'candidate'));
    const prim = tableToResults(primTbl);
    if (ncpTbl) {
      const t = tableToResults(ncpTbl);
      ncp = { kind: '2cp', candidates: t.candidates.map((c, i) => ({ ...c, votes: t.grand.votes[i] })), rows: t.rows, grand: t.grand };
    } else if (THREE_CP[slug]) {
      ncp = load3cp(THREE_CP[slug]);
    }
    if (ncp.kind !== '2cp') {
      const m = sum.text.match(/We have removed the 2-candidate-preferred totals[^.]*\.[^.]*\./i) || sum.text.match(/We use a 3CP[^.]*\./i);
      ncp.note = m ? m[0] : null;
    }
    out[slug] = {
      slug,
      last_updated: sum.last_updated,
      provisional: sum.provisional,
      enrolment: sum.enrolment,
      formal: sum.formal,
      informal: sum.informal,
      total: sum.total,
      elected: sum.elected,
      candidates: prim.candidates.map((c, i) => ({ ...c, votes: prim.grand.votes[i] })),
      rows: prim.rows,
      grand: prim.grand,
      ncp
    };
  }
  return { districts: out, fetched_at: manifest.fetched_at };
}
