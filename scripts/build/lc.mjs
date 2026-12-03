// Legislative Council: parse VEC "Votes Received" and "Distribution of Preferences" XLS
// for each region and year (2026 files are read from data/raw/2026/lc/ once the VEC publishes them).
import fs from 'node:fs';
import { readWorkbook, sheetRows } from '../lib/xlsx.mjs';
import { regionSlug } from '../lib/normalise.mjs';
import { tables, decode, num, parseSummary } from '../lib/vec-html.mjs';

export const REGIONS = [
  'Eastern Victoria', 'North-Eastern Metropolitan', 'Northern Metropolitan', 'Northern Victoria',
  'South-Eastern Metropolitan', 'Southern Metropolitan', 'Western Metropolitan', 'Western Victoria'
];

/** LC party code (Lib/Nat joint tickets are common in country regions). */
export function lcPartyCode(p) {
  const s = String(p ?? '');
  if (/liberal/i.test(s) && /national/i.test(s)) return 'COAL';
  if (/labor/i.test(s)) return 'ALP';
  if (/^liberal$/i.test(s)) return 'LIB';
  if (/national/i.test(s)) return 'NAT';
  if (/greens/i.test(s)) return 'GRN';
  if (/victorian socialists/i.test(s)) return 'VS';
  if (/one nation/i.test(s)) return 'ONP';
  if (!s || /^(independent|ungrouped)$/i.test(s)) return 'IND';
  return 'OTH';
}

/** Stable cross-year key for a group: major parties by code, others by lower-cased name. */
export function lcKey(party, code) {
  // Liberal, Nationals and the joint Liberal/Nationals ticket are one party for year-to-year comparison
  if (['LIB', 'NAT', 'COAL'].includes(code)) return 'COAL';
  if (['ALP', 'GRN', 'ONP', 'VS'].includes(code)) return code;
  const n = String(party ?? '').toLowerCase().replace(/&/g, 'and');
  // Parties that were renamed between 2022 and 2026
  if (/libertarian|liberal democrats/.test(n)) return 'libertarian';
  if (/shooters/.test(n)) return 'shooters fishers farmers';
  if (/family first/.test(n)) return 'family first';
  if (/sustainable australia/.test(n)) return 'sustainable australia';
  if (/legalise cannabis/.test(n)) return 'legalise cannabis';
  if (/labour|dlp/.test(n)) return 'dlp';
  return n.replace(/[^a-z0-9 ]+/g, ' ').replace(/\b(the|party|victoria|victorian|vic)\b/g, ' ').replace(/\s+/g, ' ').trim();
}

/** 2026: provisional first preferences by group from a VEC region summary page. */
function loadRegionHtml(region) {
  const slug = regionSlug(region);
  const file = `data/raw/2026/lc_html/${slug}/summary.html`;
  if (!fs.existsSync(file)) return null;
  const html = fs.readFileSync(file, 'utf8');
  const sum = parseSummary(html);
  const tbl = tables(html).find((t) => t.head.some((r) => r.some((c) => /Group Name/i.test(c))));
  if (!tbl) throw new Error(`${file}: no first-preference table`);
  const groups = tbl.body.map((r) => {
    const [letter, name, atl, btl, total, , quota] = r.map(decode);
    const ungrouped = !letter;
    return {
      letter: ungrouped ? 'UG' : letter,
      party: ungrouped ? 'Ungrouped' : name,
      name: ungrouped ? name : undefined,
      atl: num(atl), btl: num(btl), total: num(total), vec_quotas: quota ? num(quota) : null
    };
  });
  const manifest = JSON.parse(fs.readFileSync('data/raw/2026/lc_html/_manifest.json', 'utf8'));
  return { sum, groups, fetched_at: manifest.fetched_at };
}

function votesReceived(file) {
  const r = sheetRows(readWorkbook(file));
  const hi = r.findIndex((x) => x.some((c) => /^Group [A-Z]+\n/.test(String(c))));
  const head = r[hi].map((c) => String(c));
  const tot = r.find((x) => /^REGION TOTAL/i.test(String(x[0])));
  const groups = new Map();
  const ungrouped = [];
  let col = { atl: null, btl: null, formal: null, informal: null, total: null };
  head.forEach((h, i) => {
    const parts = h.split('\n').map((s) => s.trim());
    const g = h.match(/^Group ([A-Z]+)\n/);
    if (g) {
      const letter = g[1];
      const grp = groups.get(letter) ?? groups.set(letter, { letter, party: parts.length === 3 ? parts[1] : '', atl: 0, total: 0, candidates: [] }).get(letter);
      const last = parts[parts.length - 1];
      if (last === 'ATL') grp.atl = tot[i];
      else if (last === 'TOTAL') grp.total = tot[i];
      else grp.candidates.push({ name: last, votes: tot[i] });
    } else if (/^Ungrouped/i.test(h)) ungrouped.push({ name: parts[1], votes: tot[i] });
    else if (/^Total ATL/i.test(h)) col.atl = tot[i];
    else if (/^Total BTL/i.test(h)) col.btl = tot[i];
    else if (/^Total Formal/i.test(h)) col.formal = tot[i];
    else if (/^Total Informal/i.test(h)) col.informal = tot[i];
    else if (/^Total Votes/i.test(h)) col.total = tot[i];
  });
  const list = [...groups.values()].map((g) => ({ ...g, btl: g.total - g.atl, code: lcPartyCode(g.party) }));
  for (const u of ungrouped) list.push({ letter: 'UG', party: 'Ungrouped', name: u.name, atl: 0, btl: u.votes, total: u.votes, code: 'IND', candidates: [u] });
  const year = r.flat().map(String).find((c) => /^State Election \d{4}/.test(c)) ?? '';
  return { groups: list, totals: col, year };
}

function distribution(file) {
  const r = sheetRows(readWorkbook(file));
  const meta = (re) => Number(String(r.find((x) => re.test(String(x[0])))?.[0] ?? '').replace(/\D+/g, '')) || null;
  const quota = meta(/^Quota:/i);
  const formal = meta(/^Formal Ballot Papers/i);
  const printed = String(r.find((x) => /^Print Date/i.test(String(x[0])))?.[0] ?? '');
  const year = String(r.find((x) => /^State Election \d{4}/.test(String(x[0])))?.[0] ?? '');
  const hi = r.findIndex((x) => /^Count/i.test(String(x[0])) && /Count Details/i.test(String(x[1])));
  const head = r[hi].map((c) => String(c).trim());
  const cStart = 3;
  const gl = head.findIndex((h) => /^Gain\/Loss/i.test(h));
  const names = head.slice(cStart, gl);
  const exI = head.findIndex((h) => /^Exhausted/i.test(h));
  const counts = [];
  let cur = null;
  for (let i = hi + 1; i < r.length; i++) {
    const x = r[i];
    const tag = String(x[3] ?? '').trim();
    const elText = String(x[x.length - 1] ?? '').trim();
    if (typeof x[0] === 'number') {
      cur = { n: x[0], details: String(x[1]).trim(), tv: typeof x[2] === 'number' ? x[2] : null, totals: null, exhausted: null, elected: [] };
      counts.push(cur);
      if (cur.n === 1) cur.totals = x.slice(cStart, gl).map(Number);
    } else if (tag === 'PTotal' && cur) {
      cur.totals = x.slice(cStart, gl).map(Number);
      cur.exhausted = Number(x[exI]) || 0;
    }
    if (cur && elText && /[A-Za-z]/.test(elText) && !/^(BPs|Value|PTotal)$/.test(elText)) {
      const bits = elText.split(/,\s*/);
      for (let k = 0; k + 1 < bits.length; k += 2) cur.elected.push(`${bits[k]}, ${bits[k + 1]}`);
    }
  }
  return { quota, formal, printed, year, names, counts };
}

/** Build the region object for one year, or null if the files are absent. */
export function loadRegion(year, region) {
  const base = `data/raw/${year}/lc/${region} Region`;
  const vrF = `${base}-Votes Received.xls`, dopF = `${base}-Distribution of Preferences.xls`;
  if (!fs.existsSync(vrF)) return year === 2026 ? provisionalRegion(region) : null;
  const vr = votesReceived(vrF);
  const dop = fs.existsSync(dopF) ? distribution(dopF) : null;
  // The VEC file store reuses file names across elections: refuse a file from the wrong year.
  if (!vr.year.includes(String(year))) throw new Error(`${vrF} says "${vr.year}", expected ${year}`);
  if (dop && !dop.year.includes(String(year))) throw new Error(`${dopF} says "${dop.year}", expected ${year}`);
  const formal = vr.totals.formal;
  const quota = Math.floor(formal / 6) + 1;
  const candGroup = new Map();
  for (const g of vr.groups) for (const c of g.candidates) candGroup.set(c.name, g);
  const elected = [];
  if (dop) for (const c of dop.counts) for (const name of c.elected) {
    const g = candGroup.get(name);
    elected.push({ order: elected.length + 1, name, count: c.n, group: g?.letter ?? null, party: g?.party ?? null, code: g?.code ?? null });
  }
  // Count step-through: progressive totals of the 8 leading candidates at each count, plus anyone elected.
  const steps = dop
    ? dop.counts.map((c) => {
        const idx = c.totals.map((v, i) => [v, i]).sort((a, b) => b[0] - a[0]).slice(0, 8).map(([, i]) => i);
        return { n: c.n, details: c.details, tv: c.tv, exhausted: c.exhausted, elected: c.elected, leaders: idx.map((i) => ({ name: dop.names[i], votes: c.totals[i] })) };
      })
    : null;
  return {
    year,
    region: `${region} Region`,
    formal,
    informal: vr.totals.informal,
    total: vr.totals.total,
    atl: vr.totals.atl,
    btl: vr.totals.btl,
    quota,
    quota_vec: dop?.quota ?? null,
    dop_formal: dop?.formal ?? null,
    printed: dop?.printed ?? null,
    groups: vr.groups
      .map((g) => ({ letter: g.letter, party: g.party || (g.name ? g.name : 'Independent'), code: g.code, key: lcKey(g.party || g.name, g.code), atl: g.atl, btl: g.btl, votes: g.total, pct: +((100 * g.total) / formal).toFixed(2), quotas: +(g.total / quota).toFixed(2), candidates: g.candidates }))
      .sort((a, b) => b.votes - a.votes),
    elected,
    steps,
    distribution_status: dop ? 'complete' : 'pending'
  };
}

/**
 * 2026 region from the ABC News results page (data/raw/2026/abc_lc/{region}.json), which is the preferred source.
 * The ABC table has no above/below-the-line split; "won"/"likely" members are the ABC's own projections.
 */
function abcRegion(region) {
  const file = `data/raw/2026/abc_lc/${regionSlug(region)}.json`;
  if (!fs.existsSync(file)) return null;
  const a = JSON.parse(fs.readFileSync(file, 'utf8'));
  const formal = a.formal;
  const quota = Math.floor(formal / 6) + 1;
  const groups = a.groups
    .map((g) => {
      const code = lcPartyCode(g.name);
      return {
        letter: g.letter, party: g.name, code, key: lcKey(g.name, code), atl: null, btl: null, votes: g.votes,
        pct: +((100 * g.votes) / formal).toFixed(2), quotas: +(g.votes / quota).toFixed(2), abc_quotas: g.quotas, abc_seats: g.seats_won,
        candidates: [{ name: g.name, votes: g.votes }]
      };
    })
    .sort((x, y) => y.votes - x.votes);
  const projected = a.members.map((m) => ({ name: m.name, party: m.party, code: lcPartyCode(m.party), status: m.status, label: m.label }));
  return {
    year: 2026, provisional: true, source: 'abc', region: `${region} Region`, abc_url: a.source,
    formal, abc_formal: a.formal, informal: a.informal, total: a.formal + a.informal, enrolment: a.enrolment,
    counted_pct_of_enrolment: a.counted_pct, last_updated: a.abc_updated + ' AEDT', fetched_at: a.fetched_at,
    atl: null, btl: null, quota, quota_abc: a.quota, quota_vec: null, dop_formal: null, printed: null,
    groups, elected: [], projected, in_doubt: a.seats - projected.length, steps: null, distribution_status: 'pending'
  };
}

/** 2026 region built from the VEC's provisional region page (fallback when there is no ABC file). */
function provisionalRegion(region) {
  const abc = abcRegion(region);
  if (abc) return abc;
  const h = loadRegionHtml(region);
  if (!h) return null;
  const formal = h.sum.formal;
  const quota = Math.floor(formal / 6) + 1;
  const groups = h.groups
    .map((g) => {
      const name = g.name ?? g.party;
      const code = lcPartyCode(name);
      return {
        letter: g.letter, party: name, code, key: lcKey(name, code), atl: g.atl, btl: g.btl, votes: g.total,
        pct: +((100 * g.total) / formal).toFixed(2), quotas: +(g.total / quota).toFixed(2), vec_quotas: g.vec_quotas,
        candidates: g.name ? [{ name: g.name, votes: g.total }] : []
      };
    })
    .sort((a, b) => b.votes - a.votes);
  return {
    year: 2026, provisional: true, region: `${region} Region`,
    formal, informal: h.sum.informal, total: h.sum.total, enrolment: h.sum.enrolment,
    counted_pct_of_enrolment: +((100 * h.sum.total) / h.sum.enrolment).toFixed(1),
    last_updated: h.sum.last_updated, fetched_at: h.fetched_at,
    atl: groups.reduce((a, g) => a + g.atl, 0), btl: groups.reduce((a, g) => a + g.btl, 0),
    quota, quota_vec: null, dop_formal: null, printed: null,
    groups, elected: [], steps: null, distribution_status: 'pending'
  };
}

export function loadLC() {
  return REGIONS.map((name) => ({ slug: regionSlug(name), name: `${name} Region`, y2026: loadRegion(2026, name), y2022: loadRegion(2022, name) }));
}
