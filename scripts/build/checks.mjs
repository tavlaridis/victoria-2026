// Reconciliation and integrity checks. Used by the build (fails on any error) and by `npm test`.
// severity 'error' fails the build; 'warn' is reported (e.g. expected mid-count gaps).
import fs from 'node:fs';
import path from 'node:path';

const sumCols = (rows, n) => rows.reduce((a, r) => a.map((x, i) => x + (r.votes[i] ?? 0)), Array(n).fill(0));

export function runChecks({ n26, o22, stateIdx, lc, districts, outDir }) {
  const res = [];
  const check = (name, ok, detail = '', severity = 'error') => res.push({ name, ok: !!ok, severity, detail: ok ? '' : detail });
  const final26 = Object.values(n26.districts).every((d) => d.elected);

  // 1. 2026 booth -> district, every district
  const bad1 = [];
  for (const d of Object.values(n26.districts)) {
    const n = d.candidates.length;
    const s = sumCols(d.rows, n);
    const inf = d.rows.reduce((a, r) => a + r.informal, 0);
    const tot = d.rows.reduce((a, r) => a + r.total, 0);
    if (s.some((v, i) => v !== d.grand.votes[i]) || inf !== d.grand.informal || tot !== d.grand.total) bad1.push(`${d.slug}: itemised rows ≠ table total`);
    if (d.grand.total !== d.total || s.reduce((a, b) => a + b, 0) !== d.formal || d.grand.informal !== d.informal) bad1.push(`${d.slug}: table ≠ summary (${d.grand.total} vs ${d.total})`);
  }
  check('2026: booth/EVC/postal/absent/other rows sum to each district total (88 districts)', !bad1.length, bad1.slice(0, 5).join('; '));

  // 1b. Candidate identity: every 2CP/3CP candidate must be a first-preference candidate with the same party,
  //     and no first-preference candidate name may contain a stray party-like fragment (VEC hyphen-split bug).
  const badId = [];
  for (const d of Object.values(n26.districts)) {
    for (const c of d.ncp.candidates ?? []) {
      const p = d.candidates.find((x) => x.name === c.name);
      if (!p) badId.push(`${d.slug}: ${c.name} is in the 2CP but not in first preferences`);
      else if (p.code !== c.code) badId.push(`${d.slug}: ${c.name} is ${p.code} in first preferences but ${c.code} in the 2CP`);
    }
    for (const x of d.candidates) if (!x.name.includes(',')) if (!/^[A-Z' -]+$/.test(x.name)) badId.push(`${d.slug}: odd name "${x.name}"`);
  }
  check('2026: candidate names and parties agree between first-preference and 2CP tables', !badId.length, badId.slice(0, 6).join('; '));

  // 2. 2026 district -> state. Strict once every seat is declared; until then the VEC state page reflects recheck progress.
  const sumTot = Object.values(n26.districts).reduce((a, d) => a + d.total, 0);
  const sumFormal = Object.values(n26.districts).reduce((a, d) => a + d.formal, 0);
  check(
    '2026: district totals sum to the VEC statewide totals',
    sumTot === stateIdx.total && sumFormal === stateIdx.formal,
    `districts ${sumTot.toLocaleString()} total / ${sumFormal.toLocaleString()} formal vs state page ${stateIdx.total?.toLocaleString()} / ${stateIdx.formal?.toLocaleString()}` +
      (final26 ? '' : ' — expected while provisional: the state page "reflect[s] the recheck count progress"'),
    final26 ? 'error' : 'warn'
  );
  check('2026: all 88 districts present', Object.keys(n26.districts).length === 88, `${Object.keys(n26.districts).length} districts`);

  // 3. 2026 2CP completeness (warn mid-count; error once final)
  const lag = Object.values(n26.districts).filter((d) => d.ncp.kind === '2cp' && d.ncp.grand.total !== d.total);
  check('2026: 2CP count covers all votes counted', !lag.length, `${lag.length} districts where the 2CP count lags the primary count`, final26 ? 'error' : 'warn');

  // 4. 2022 baseline
  const bad4 = [];
  for (const d of Object.values(o22.districts)) {
    const formal = d.grand.votes.reduce((a, b) => a + b, 0);
    if (d.slug !== 'narracan') {
      const s = sumCols(d.rows, d.candidates.length);
      if (s.some((v, i) => v !== d.grand.votes[i])) bad4.push(`${d.slug}: rows ≠ total`);
    }
    if (formal !== d.formal || d.grand.total !== d.total) bad4.push(`${d.slug}: analyst file ${d.grand.total}/${formal} vs VEC page ${d.total}/${d.formal}`);
    if (!d.elected?.code) bad4.push(`${d.slug}: no elected member`);
  }
  check('2022: polling-place rows reconcile to VEC district totals; elected member known (88)', !bad4.length && Object.keys(o22.districts).length === 88, bad4.slice(0, 5).join('; '));

  const tppRows = Object.values(o22.districts).filter((d) => d.tpp);
  const badTpp = tppRows.filter((d) => d.tpp.alp + d.tpp.coal !== d.tpp.formal).map((d) => d.slug);
  const sumAlp = tppRows.reduce((a, d) => a + d.tpp.alp, 0), sumCoal = tppRows.reduce((a, d) => a + d.tpp.coal, 0);
  check('2022: VEC 2PP file — ALP + Coalition = formal in every row, and rows sum to the TOTAL row', !badTpp.length && sumAlp === o22.stateTpp.alp && sumCoal === o22.stateTpp.coal, `bad rows ${badTpp}; sums ${sumAlp}/${sumCoal} vs ${o22.stateTpp.alp}/${o22.stateTpp.coal}`);

  // 5. Winners: our seat holder / leader must equal the VEC's declared member where one exists.
  const badW = [];
  for (const x of districts) {
    const d = n26.districts[x.slug];
    const e22 = o22.districts[x.slug].elected;
    if (!e22 || x.held22 !== e22.code) badW.push(`2022 ${x.slug}: held ${x.held22} ≠ VEC elected ${e22?.name}`);
    if (d.elected && x.leader_name !== d.elected) badW.push(`2026 ${x.slug}: ${x.leader_name} ≠ declared ${d.elected}`);
  }
  check('Seat winners match VEC declared/elected members (2022 all; 2026 where declared)', !badW.length, badW.join('; '));
  // The published 2CP-by-voting-centre count is indicative; the VEC notes it can differ from the distribution.
  const ind = [];
  for (const d of Object.values(o22.districts)) {
    const ncp = d.ncp?.candidates;
    if (ncp?.length === 2 && d.ncp.grand && ncp.some((c) => c.name === d.elected.name)) {
      const lead = ncp[0].votes >= ncp[1].votes ? ncp[0] : ncp[1];
      if (lead.name !== d.elected.name) ind.push(`${d.slug} (2CP leader ${lead.name}, elected ${d.elected.name})`);
    }
  }
  check('2022: indicative 2CP leader is the elected member', !ind.length, ind.join('; ') + ' — VEC: "There may be minor variations between 2CP results and the distribution of preferences"', 'warn');
  check('2026: seats declared by the VEC so far', Object.values(n26.districts).some((d) => d.elected), '0 of 88 declared — 2026 winners shown as "leading (provisional 2CP)"', 'warn');

  // 6. Processed outputs: every booth has a district; every swing finite when both years exist.
  const badB = [];
  let nb = 0;
  for (const x of districts) {
    const dj = JSON.parse(fs.readFileSync(path.join(outDir, 'districts', `${x.slug}.json`), 'utf8'));
    for (const b of dj.booths) {
      nb++;
      if (!b.id.startsWith(x.slug + ':')) badB.push(`${b.id}: no district`);
      if (b.prim22 && b.prim26) for (const [k, v] of Object.entries(b.swing ?? {})) if (v != null && !Number.isFinite(v)) badB.push(`${b.id} ${k}=${v}`);
      if (b.tpp26 != null && b.tpp22 != null && !Number.isFinite(b.tpp_swing)) badB.push(`${b.id} tpp`);
      if (b.coord && !(b.coord[0] > 140.9 && b.coord[0] < 150.1 && b.coord[1] > -39.3 && b.coord[1] < -33.9)) badB.push(`${b.id} outside Victoria`);
    }
  }
  check(`Booths: all ${nb} have a district, a coordinate inside Victoria (if located), and finite swings`, !badB.length, badB.slice(0, 5).join('; '));
  const gj = JSON.parse(fs.readFileSync(path.join(outDir, 'booths.geojson'), 'utf8'));
  const badG = gj.features.filter((f) => !districts.some((x) => x.slug === f.properties.d));
  check('booths.geojson: every point has a known district', !badG.length, `${badG.length} points`);

  // 7. Legislative Council
  const badL = [];
  for (const r of lc) for (const y of [r.y2022, r.y2026].filter(Boolean)) {
    const sum = y.groups.reduce((a, g) => a + g.votes, 0);
    if (sum !== y.formal) badL.push(`${y.year} ${r.slug}: groups ${sum} ≠ formal ${y.formal}`);
    if (y.atl != null && y.atl + y.btl !== y.formal) badL.push(`${y.year} ${r.slug}: ATL+BTL ≠ formal`);
    if (y.quota_vec != null && y.quota !== y.quota_vec) badL.push(`${y.year} ${r.slug}: quota ${y.quota} ≠ VEC ${y.quota_vec}`);
    if (y.dop_formal != null && y.dop_formal !== y.formal) badL.push(`${y.year} ${r.slug}: count-sheet formal ≠ votes received`);
    if (y.distribution_status === 'complete' && y.elected.length !== 5) badL.push(`${y.year} ${r.slug}: ${y.elected.length} elected`);
  }
  check('LC: group votes, ATL+BTL, quota and 5 elected reconcile with VEC files', !badL.length, badL.join('; '));
  const q26 = [];
  for (const r of lc) {
    const y = r.y2026;
    if (!y) continue;
    if (y.quota_abc != null && Math.abs(y.quota - y.quota_abc) > 1) q26.push(`${r.slug}: quota ${y.quota} vs ABC ${y.quota_abc}`);
    for (const g of y.groups) {
      const ref = g.vec_quotas ?? g.abc_quotas;
      if (ref != null && Math.abs(g.quotas - ref) > 0.011) q26.push(`${r.slug} ${g.party}: ${g.quotas} vs source ${ref}`);
    }
    // ABC's seats-won per group must agree with its named members (won + likely)
    if (y.projected) {
      const seatsFromGroups = y.groups.reduce((a, g) => a + (g.abc_seats ?? 0), 0);
      if (seatsFromGroups !== y.projected.length) q26.push(`${r.slug}: ABC group seats ${seatsFromGroups} ≠ named members ${y.projected.length}`);
      if (y.projected.length + y.in_doubt !== 5) q26.push(`${r.slug}: projected + in doubt ≠ 5`);
    }
  }
  check('LC 2026: quotas match the source, and ABC seats agree with named members', !q26.length, q26.slice(0, 5).join('; '));
  check('LC 2026: region results published', lc.every((r) => r.y2026), 'Some regions have no 2026 data');
  check('LC 2026: distribution of preferences and elected members published', lc.every((r) => r.y2026?.distribution_status === 'complete'), 'Only provisional first preferences so far (VEC declarations due 16–18 Dec 2026)', 'warn');
  return res;
}
