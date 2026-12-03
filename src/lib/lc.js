// Legislative Council helpers. Minor parties are drawn in neutral grey and always labelled by name.
import { COLORS } from './parties.js';
export const lcColor = (g) => (g.code === 'COAL' ? COLORS.LIB : COLORS[g.code] ?? COLORS.OTH);
export const lcLabel = (code, party) => (code === 'COAL' ? 'Liberal/Nationals (joint ticket)' : party || 'Independent');
/** Group elected members by party label for tables: [{ party, code, n }]. */
export function seatsByParty(members) {
  const m = new Map();
  for (const e of members) {
    const k = lcLabel(e.code, e.party);
    m.set(k, { party: k, code: e.code, n: (m.get(k)?.n ?? 0) + 1 });
  }
  return [...m.values()].sort((a, b) => b.n - a.n);
}

/** One label per party across years and sources (the VEC lists joint tickets, the ABC lists "Liberal"/"Nationals"). */
export function seatLabel(m) {
  return { ALP: 'Labor', LIB: 'Coalition (Liberal / Nationals)', NAT: 'Coalition (Liberal / Nationals)', COAL: 'Coalition (Liberal / Nationals)', GRN: 'Greens', VS: 'Victorian Socialists', ONP: 'One Nation' }[m.code] ?? m.party ?? 'Independent';
}
export const seatCode = (m) => (m.code === 'LIB' || m.code === 'NAT' ? 'COAL' : m.code);
