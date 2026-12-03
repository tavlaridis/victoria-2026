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
