// Party classification. Names differ between years and sources:
// 2022 "Australian Labor Party - Victorian Branch", 2026 "Australian Labor Party";
// 2022 "Australian Greens"/"The Greens"; "Pauline Hanson's One Nation" / "One Nation Victoria".

/** Map a VEC party label to a code: ALP LIB NAT GRN ONP IND OTH. Blank party => independent. */
export function partyCode(name) {
  const p = String(name ?? '').trim();
  if (!p || /^independent$/i.test(p)) return 'IND';
  if (/labor party/i.test(p)) return 'ALP';
  if (/^liberal$/i.test(p)) return 'LIB';
  if (/nationals/i.test(p)) return 'NAT';
  if (/greens/i.test(p)) return 'GRN';
  if (/one nation/i.test(p)) return 'ONP';
  if (/^victorian socialists$/i.test(p)) return 'VS';
  return 'OTH';
}

/** Swing groups shown in the UI. COAL = LIB + NAT. */
export const GROUPS = ['ALP', 'LIB', 'NAT', 'COAL', 'GRN', 'VS', 'ONP', 'IND', 'OTH'];
export const GROUP_LABELS = {
  ALP: 'Labor', LIB: 'Liberal', NAT: 'Nationals', COAL: 'Coalition (Lib + Nat)', GRN: 'Greens',
  ONP: 'One Nation', IND: 'Independents (combined)', OTH: 'Others'
};
/** Groups that are a single party; for these "did not contest" is meaningful. */
export const PARTY_GROUPS = ['ALP', 'LIB', 'NAT', 'COAL', 'GRN', 'VS', 'ONP'];

/** Sum votes by group. `cands` = [{code}], `votes` = numbers aligned with cands. */
export function groupVotes(cands, votes) {
  const g = Object.fromEntries(GROUPS.map((k) => [k, 0]));
  cands.forEach((c, i) => {
    g[c.code] += votes[i] ?? 0;
    if (c.code === 'LIB' || c.code === 'NAT') g.COAL += votes[i] ?? 0;
  });
  return g;
}

export const isCoalition = (code) => code === 'LIB' || code === 'NAT';
