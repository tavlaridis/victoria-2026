// npm run data — rebuild everything in data/processed/ from data/raw/ (no network).
import fs from 'node:fs';
import path from 'node:path';
import { load2026 } from './la-2026.mjs';
import { load2022 } from './la-2022.mjs';
import { locateVenues } from './locate.mjs';
import { matchDistrict, isMappableRow } from './match.mjs';
import { buildBoundaries, pointInGeom } from './geo.mjs';
import { loadLC } from './lc.mjs';
import { runChecks } from './checks.mjs';
import { GROUPS, PARTY_GROUPS, groupVotes, isCoalition } from '../lib/parties.mjs';
import { norm, haversine } from '../lib/normalise.mjs';
import { parseStateIndex, parseByElections } from '../lib/vec-html.mjs';

const OUT = 'data/processed';
const WEB = path.join(OUT, 'web');
const r1 = (x) => (x == null || !Number.isFinite(x) ? null : Math.round(x * 10) / 10);
const r2 = (x) => (x == null || !Number.isFinite(x) ? null : Math.round(x * 100) / 100);

/** Group shares (% of formal) for a row of candidate votes. */
function shares(cands, votes) {
  const formal = votes.reduce((a, b) => a + b, 0);
  if (!formal) return null;
  const g = groupVotes(cands, votes);
  return Object.fromEntries(GROUPS.map((k) => [k, (100 * g[k]) / formal]));
}
const diff = (a, b, keys = GROUPS) => (a && b ? Object.fromEntries(keys.map((k) => [k, a[k] - b[k]])) : null);
const roundObj = (o, f = r1) => (o ? Object.fromEntries(Object.entries(o).map(([k, v]) => [k, f(v)])) : null);

/** Coalition share of an ALP-v-Coalition 2CP row, or null. */
function coalShare(ncpCands, votes) {
  const ai = ncpCands.findIndex((c) => c.code === 'ALP');
  const ci = ncpCands.findIndex((c) => isCoalition(c.code));
  if (ai < 0 || ci < 0) return null;
  const t = votes[ai] + votes[ci];
  return t ? (100 * votes[ci]) / t : null;
}
/** Parties considered for "leader" and "largest swing to any party" (COAL excluded: it double-counts LIB + NAT). */
const TOP_KEYS = ['ALP', 'LIB', 'NAT', 'GRN', 'VS', 'ONP', 'IND', 'OTH'];
const leaderOf = (sh) => (sh ? TOP_KEYS.reduce((b, k) => (sh[k] > sh[b] ? k : b), TOP_KEYS[0]) : null);
/** Largest positive swing to any party, or null. */
const topSwing = (sw) => {
  if (!sw) return null;
  const k = TOP_KEYS.filter((x) => sw[x] != null).reduce((b, x) => (b == null || sw[x] > sw[b] ? x : b), null);
  return k && sw[k] > 0 ? { code: k, swing: +sw[k].toFixed(1) } : null;
};
const isClassic = (cands) => cands?.length === 2 && cands.some((c) => c.code === 'ALP') && cands.some((c) => isCoalition(c.code));

console.time('build');
const n26 = load2026();
const o22 = load2022();
const { venues, stats: locStats } = locateVenues();
const geo = await buildBoundaries();
const stateIdx = parseStateIndex(fs.readFileSync('data/raw/2026/vec_html/_index.html', 'utf8'));
const byels = parseByElections(fs.readFileSync('data/raw/byelections_timeline.html', 'utf8')).filter((b) => b.year >= 2023);
const lc = loadLC();

fs.mkdirSync(path.join(WEB, 'districts'), { recursive: true });
fs.mkdirSync(path.join(WEB, 'lc'), { recursive: true });

const matchCsv = [['district', 'label_2026', 'type', 'is_evc', 'venue', 'suburb', 'match_method', 'label_2022', 'distance_m', 'flag']];
const unmatchedReport = [];
const boothFeatures = [];
const districtIndex = [];
const totals = { y26: Object.fromEntries(GROUPS.map((k) => [k, 0])), y22: Object.fromEntries(GROUPS.map((k) => [k, 0])), f26: 0, f22: 0 };
const outsideDistrict = [];

for (const slug of Object.keys(n26.districts).sort()) {
  const d = n26.districts[slug];
  const b = o22.districts[slug];
  const name = geo.districtName.get(slug);
  const region = geo.regionOf.get(slug);
  if (!name || !b) throw new Error(`district ${slug}: missing boundary or 2022 baseline`);

  // ---- district-level primaries
  const cand26 = d.candidates;
  const cand22 = b.candidates;
  const prim26 = shares(cand26, d.grand.votes);
  const prim22 = shares(cand22, b.grand.votes);
  const g26 = groupVotes(cand26, d.grand.votes), g22 = groupVotes(cand22, b.grand.votes);
  for (const k of GROUPS) { totals.y26[k] += g26[k]; totals.y22[k] += g22[k]; }
  totals.f26 += d.formal; totals.f22 += b.formal;
  const contested = Object.fromEntries(PARTY_GROUPS.map((k) => {
    const has = (cs) => cs.some((c) => c.code === k || (k === 'COAL' && isCoalition(c.code)));
    return [k, [has(cand22), has(cand26)]];
  }));
  // A party swing needs the party on the ballot in at least one year; from-zero swings are flagged via `contested`.
  const swingKeys = GROUPS.filter((k) => !PARTY_GROUPS.includes(k) || contested[k][0] || contested[k][1]);
  const pswing = diff(prim26, prim22, swingKeys);

  // ---- 2CP / 2PP
  const classic26 = d.ncp.kind === '2cp' && isClassic(d.ncp.candidates);
  const classic22 = isClassic(b.ncp?.candidates);
  const coal26 = classic26 ? coalShare(d.ncp.candidates, d.ncp.grand.votes) : null;
  const coal22 = b.tpp ? (100 * b.tpp.coal) / (b.tpp.alp + b.tpp.coal) : null;
  let tppReason = null;
  if (!classic26) {
    tppReason =
      d.ncp.kind === '3cp' ? 'The VEC is running a three-candidate-preferred count here.'
      : d.ncp.kind === 'none' ? 'The VEC has withdrawn its 2-candidate-preferred count here (final pair unclear).'
      : `The 2-candidate-preferred contest is ${d.ncp.candidates.map((c) => c.code).join(' v ')}, not Labor v Coalition. The VEC publishes no 2PP for 2026.`;
  } else if (coal22 == null) tppReason = 'No 2022 2PP baseline.';
  const ncpTotal = d.ncp.kind === '2cp' ? d.ncp.grand.total : d.ncp.kind === '3cp' ? d.ncp.total : null;
  const ncpCands = d.ncp.kind === '2cp' || d.ncp.kind === '3cp'
    ? d.ncp.candidates.map((c) => ({ name: c.name, party: c.party, code: c.code, votes: c.votes, pct: r2((100 * c.votes) / d.ncp.candidates.reduce((a, x) => a + x.votes, 0)) }))
    : [];
  const leaderC = d.ncp.kind === '2cp' ? [...ncpCands].sort((a, b2) => b2.votes - a.votes)[0] : null;
  const leader = d.elected
    ? { ...cand26.find((c) => c.name === d.elected), basis: 'declared' }
    : leaderC ? { name: leaderC.name, party: leaderC.party, code: leaderC.code, basis: 'provisional_2cp' } : null;
  const margin = leaderC ? r2(leaderC.pct - 50) : null;
  const held = b.elected;
  const change = leader && held ? leader.code !== held.code : null;

  // ---- booths
  const m = matchDistrict(slug, d.rows, b.rows, venues, !!b.early);
  const byLabel22 = new Map(b.rows.map((r) => [r.label, r]));
  const ncp22 = new Map((b.ncp?.rows ?? []).map((r) => [norm(r.label), r]));
  const ncp22early = (b.ncp?.rows ?? []).find((r) => r.type === 'early_other');
  const ncp26 = new Map(d.ncp.kind === '2cp' ? d.ncp.rows.map((r) => [r.label, r]) : []);
  const booths = [];
  for (const row of d.rows.filter(isMappableRow)) {
    const mm = m.items.find((x) => x.label26 === row.label);
    const v = mm.venue;
    const coord = v?.loc?.coord ?? null;
    const formal = row.votes.reduce((a, x) => a + x, 0);
    const p26 = shares(cand26, row.votes);
    const baseRow = mm.method === 'district_early' ? b.early : mm.label22 ? byLabel22.get(mm.label22) : null;
    const p22 = baseRow ? shares(cand22, baseRow.votes) : null;
    const sw = diff(p26, p22, swingKeys);
    // 2PP: needs ALP v Coalition 2CP in both years and a complete 2026 2CP row for this booth.
    let t26 = null, t22 = null, tflag = null;
    if (classic26 && classic22 && (mm.method !== 'unmatched')) {
      const nr = ncp26.get(row.label);
      if (nr && nr.total === row.total) t26 = coalShare(d.ncp.candidates, nr.votes);
      else tflag = 'tpp_pending';
      const base2 = row.type === 'evc' ? ncp22early : ncp22.get(norm(mm.label22 ?? ''));
      if (base2) t22 = coalShare(b.ncp.candidates, base2.votes);
    }
    const tswing = t26 != null && t22 != null ? t26 - t22 : null;
    const id = `${slug}:${norm(row.label).replace(/ /g, '-')}`;
    const booth = {
      id, label: row.label, type: row.type, is_evc: row.type === 'evc',
      venue: v?.venue ?? null, address: v ? `${v.line1}, ${v.suburb}` : null,
      coord, precision: v?.loc?.precision ?? 'unlocated',
      formal, informal: row.informal, total: row.total,
      leader26: leaderOf(p26), top: topSwing(sw),
      prim26: roundObj(p26), prim22: roundObj(p22), swing: roundObj(sw),
      tpp26: r1(t26), tpp22: r1(t22), tpp_swing: r1(tswing), tpp_flag: tflag,
      match_method: mm.method, match22: mm.method === 'district_early' ? '2022 early votes in district' : mm.label22, match_flag: mm.flag || null
    };
    booths.push(booth);
    matchCsv.push([slug, row.label, row.type, row.type === 'evc' ? 1 : 0, v?.venue ?? '', v?.suburb ?? '', mm.method, mm.label22 ?? (mm.method === 'district_early' ? '(district early votes)' : ''), mm.distance_m ?? '', mm.flag ?? '']);
    if (coord) {
      if (!pointInGeom(coord, geo.districtsFull.get(slug))) outsideDistrict.push({ slug, label: row.label, type: row.type });
      // Compact keys (documented in docs/data-dictionary.md). Nulls are dropped to keep the file small.
      const props = { id, d: slug, n: row.label, sb: v?.suburb ?? '', e: row.type === 'evc' ? 1 : 0, v: formal, m: mm.method, ap: /approx/.test(booth.precision) ? 1 : 0, t: booth.tpp_swing, t6: booth.tpp26, w: booth.leader26 };
      if (booth.top) { props.tc = booth.top.code; props.ts = booth.top.swing; }
      for (const k of GROUPS) {
        props['p' + k] = booth.prim26?.[k] ?? null;
        props['s' + k] = booth.swing?.[k] ?? null;
      }
      for (const k of Object.keys(props)) if (props[k] == null || props[k] === 0 && /^(ap|e)$/.test(k)) delete props[k];
      boothFeatures.push({ type: 'Feature', geometry: { type: 'Point', coordinates: coord }, properties: props });
    }
  }
  const un = booths.filter((x) => x.match_method === 'unmatched');
  unmatchedReport.push({ slug, booths: booths.filter((x) => !x.is_evc).length, unmatched: un.length, evcs: booths.filter((x) => x.is_evc).length });

  const nonbooth = d.rows.filter((r) => !isMappableRow(r)).map((r) => ({ label: r.label, type: r.type, formal: r.votes.reduce((a, x) => a + x, 0), total: r.total, prim26: roundObj(shares(cand26, r.votes)) }));
  const by = byels.find((x) => x.district.toLowerCase().replace(/[^a-z]+/g, '-') === slug);

  const district = {
    slug, name, region, region_name: geo.regionName.get(region),
    status: { provisional: d.provisional, last_updated: d.last_updated, declared: !!d.elected },
    byelection: by ? { kind: by.kind, date: `${by.date} ${by.year}`.replace(/^Saturday /, ''), url: by.url } : null,
    baseline: b.source,
    enrolment: d.enrolment, formal: d.formal, informal: d.informal, total: d.total,
    turnout_pct: d.enrolment ? r2((100 * d.total) / d.enrolment) : null,
    candidates: cand26.map((c) => ({ ...c, pct: r2((100 * c.votes) / d.formal) })).sort((a, b2) => b2.votes - a.votes),
    candidates22: cand22.map((c) => ({ ...c, pct: r2((100 * c.votes) / b.formal) })).sort((a, b2) => b2.votes - a.votes),
    primaries: { y2026: roundObj(prim26, r2), y2022: roundObj(prim22, r2), swing: roundObj(pswing, r2), contested },
    ncp: { kind: d.ncp.kind, candidates: ncpCands, counted: ncpTotal, counted_pct_of_primary: ncpTotal ? r1((100 * ncpTotal) / d.total) : null, note: d.ncp.note },
    tpp: { available: classic26 && coal22 != null, reason: tppReason, coal26: r2(coal26), coal22: r2(coal22), swing: classic26 && coal22 != null ? r2(coal26 - coal22) : null, method22: b.tpp?.method ?? null },
    leader, margin, held22: held, change,
    booths,
    nonbooth,
    abolished22: m.abolished
  };
  fs.writeFileSync(path.join(WEB, 'districts', `${slug}.json`), JSON.stringify(district));

  districtIndex.push({
    slug, name, region, label: geo.labels.get(slug),
    leader: leader?.code ?? null, leader_name: leader?.name ?? null, leader_basis: leader?.basis ?? null,
    held22: held?.code ?? null, change, margin,
    ncp: d.ncp.kind === '2cp' ? d.ncp.candidates.map((c) => c.code).join('v') : d.ncp.kind,
    tpp: district.tpp.available ? { coal26: district.tpp.coal26, swing: district.tpp.swing } : null,
    prim26: roundObj(prim26), swing: roundObj(pswing), top: topSwing(pswing), top26: leaderOf(prim26), formal: d.formal, byelection: !!by
  });
}

// ---- statewide
const pct = (g, f) => Object.fromEntries(GROUPS.map((k) => [k, r2((100 * g[k]) / f)]));
const s26 = pct(totals.y26, totals.f26), s22 = pct(totals.y22, totals.f22);
const seats22 = {}, leading26 = {};
for (const x of districtIndex) {
  seats22[x.held22] = (seats22[x.held22] || 0) + 1;
  const k = x.leader ?? 'undetermined';
  leading26[k] = (leading26[k] || 0) + 1;
}
const t22 = o22.stateTpp;
const state = {
  generated_at: new Date().toISOString(),
  snapshot: {
    fetched_2026: n26.fetched_at,
    vec_last_updated: [...new Set(Object.values(n26.districts).map((d) => d.last_updated))].sort().slice(-1)[0],
    provisional: Object.values(n26.districts).some((d) => d.provisional),
    declared: Object.values(n26.districts).filter((d) => d.elected).length
  },
  primaries: {
    y2026: { pct: s26, votes: totals.y26, formal: totals.f26 },
    y2022: { pct: s22, votes: totals.y22, formal: totals.f22, note: 'Narracan: 2023 supplementary election' },
    swing: Object.fromEntries(GROUPS.map((k) => [k, r2(s26[k] - s22[k])]))
  },
  tpp: {
    y2026: null,
    y2026_note: 'The VEC has not published a statewide two-party-preferred figure for 2026.',
    y2022: { alp: t22.alp, coal: t22.coal, coal_pct: r2((100 * t22.coal) / (t22.alp + t22.coal)) },
    seats_available: districtIndex.filter((x) => x.tpp).length
  },
  seats: { y2022: seats22, leading2026: leading26 },
  vec_state_page: { ...stateIdx, parties: undefined },
  districts: districtIndex,
  changed: districtIndex.filter((x) => x.change).map((x) => ({ slug: x.slug, name: x.name, from: x.held22, to: x.leader, basis: x.leader_basis })),
  geocoding: locStats,
  lc: lc.map((r) => ({
    slug: r.slug, name: r.name, has2026: !!r.y2026, provisional2026: !!r.y2026?.provisional,
    counted_pct_of_enrolment: r.y2026?.counted_pct_of_enrolment ?? null, last_updated: r.y2026?.last_updated ?? null,
    elected2022: r.y2022?.elected.map((e) => ({ name: e.name, code: e.code, party: e.party })) ?? [],
    elected2026: r.y2026?.elected.map((e) => ({ name: e.name, code: e.code, party: e.party })) ?? [],
    // ABC News projections (not official): members marked won or likely, and seats still in doubt
    projected2026: r.y2026?.projected ?? [],
    in_doubt2026: r.y2026?.in_doubt ?? null,
    source2026: r.y2026?.source ?? (r.y2026 ? 'vec' : null),
    // Greens and Victorian Socialists first preferences, 2026 v 2022
    minor: Object.fromEntries(['GRN', 'VS'].map((k) => {
      const pick = (y) => { const g = y?.groups.find((x) => x.key === k); return g ? { votes: g.votes, pct: g.pct, quotas: g.quotas } : null; };
      return [k, { y2026: pick(r.y2026), y2022: pick(r.y2022) }];
    }))
  }))
};
fs.writeFileSync(path.join(WEB, 'state.json'), JSON.stringify(state));
fs.writeFileSync(path.join(WEB, 'booths.geojson'), JSON.stringify({ type: 'FeatureCollection', features: boothFeatures }));
fs.writeFileSync(path.join(WEB, 'districts.geojson'), JSON.stringify(geo.districts));
fs.writeFileSync(path.join(WEB, 'regions.geojson'), JSON.stringify(geo.regions));
for (const r of lc) fs.writeFileSync(path.join(WEB, 'lc', `${r.slug}.json`), JSON.stringify({ slug: r.slug, name: r.name, y2026: r.y2026, y2022: r.y2022 }));

// ---- reports
const csv = (rows) => rows.map((r) => r.map((c) => (/[",\n]/.test(String(c)) ? `"${String(c).replace(/"/g, '""')}"` : c)).join(',')).join('\n') + '\n';
fs.writeFileSync(path.join(OUT, 'booth_matches.csv'), csv(matchCsv));
fs.writeFileSync(
  path.join(OUT, 'unlocated_venues.csv'),
  csv([['venue', 'line1', 'line2', 'suburb'], ...venues.filter((v) => !v.loc).map((v) => [v.venue, v.line1, v.line2, v.suburb])])
);

console.log('\nUnmatched election-day booths per district (no 2022 comparison):');
console.log(unmatchedReport.filter((u) => u.unmatched).map((u) => `${u.slug} ${u.unmatched}/${u.booths}`).join(', '));
const methods = {};
matchCsv.slice(1).forEach((r) => (methods[r[6]] = (methods[r[6]] || 0) + 1));
console.log('Match methods:', methods);
console.log('Geocoding:', locStats);
console.log(`Booth points: ${boothFeatures.length}; located outside their (own-row) district: ${outsideDistrict.length} (joint voting centres)`);

const results = runChecks({ n26, o22, stateIdx, lc, state, districts: districtIndex, outDir: WEB });
console.timeEnd('build');
const errors = results.filter((r) => !r.ok && r.severity === 'error');
for (const r of results) console.log(`${r.ok ? '✔' : r.severity === 'error' ? '✘' : '⚠'} ${r.name}${r.detail ? ' — ' + r.detail : ''}`);
fs.writeFileSync(path.join(OUT, 'checks.json'), JSON.stringify(results, null, 1));
fs.writeFileSync(path.join(WEB, 'checks.json'), JSON.stringify({ generated_at: state.generated_at, results }));
if (errors.length) {
  console.error(`\n${errors.length} reconciliation check(s) failed.`);
  process.exit(1);
}
