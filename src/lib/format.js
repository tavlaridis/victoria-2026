import { format } from 'd3-format';
const f1 = format('.1f');
const f2 = format('.2f');
const fint = format(',d');
export const int = (n) => (n == null ? '—' : fint(n));
export const pct = (n, d = 1) => (n == null ? '—' : (d === 2 ? f2(n) : f1(n)) + '%');
/** Signed percentage-point change: "+3.2" / "−3.2" (true minus sign). */
export const pts = (n, d = 1) => (n == null ? '—' : (n > 0 ? '+' : n < 0 ? '−' : '±') + (d === 2 ? f2(Math.abs(n)) : f1(Math.abs(n))));
/** 2PP swing described in words. */
export const tppWords = (s) => (s == null ? '—' : s === 0 ? 'No swing' : `${f1(Math.abs(s))} pts to ${s > 0 ? 'Coalition' : 'Labor'}`);
export const titleCase = (s) => String(s ?? '').toLowerCase().replace(/(^|[\s'’-])([a-z])/g, (m, a, b) => a + b.toUpperCase()).replace(/\bMc([a-z])/g, (m, c) => 'Mc' + c.toUpperCase());
/** "SURNAME, Given" -> "Given Surname" */
export const personName = (s) => {
  if (!s) return '—';
  const [sur, given] = String(s).split(/,\s*/);
  return given ? `${given} ${titleCase(sur)}` : titleCase(sur);
};
export const typeLabel = (t) => ({ booth: 'Election-day booth', evc: 'Early voting centre (EVC)', early_other: 'Other early votes', absent: 'Absent', postal: 'Postal', provisional: 'Provisional', marked: 'Marked as voted', other: 'Other declaration' })[t] ?? t;
export const methodLabel = (m) => ({ name: 'Same name', venue_address: 'Same venue/address', coords_150m: 'Within 150 m', district_early: 'vs 2022 early votes in district', unmatched: 'New booth — no 2022 comparison' })[m] ?? m;
