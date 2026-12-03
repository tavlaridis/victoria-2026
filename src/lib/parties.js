// Party colours. Validated with the dataviz palette checker (light surface):
// ALP/LIB/NAT/GRN/ONP pass lightness, chroma, CVD (adjacent, in SEAT_ORDER) and contrast gates.
// The ALP v Coalition pair used by 2PP arrows: CVD ΔE 18.4, normal-vision ΔE 34.5.
// Identity is never colour-only: every chart and table also prints the party name.
export const COLORS = {
  ALP: '#E13940',
  LIB: '#1C4F9C',
  NAT: '#00704A',
  COAL: '#1C4F9C',
  GRN: '#2BA388',
  ONP: '#E8741A',
  VS: '#8B3A8F',
  IND: '#6B7785',
  OTH: '#9A9A9A',
  undetermined: '#D4D4D4'
};
export const LABELS = {
  ALP: 'Labor', LIB: 'Liberal', NAT: 'Nationals', COAL: 'Coalition', GRN: 'Greens', ONP: 'One Nation',
  VS: 'Victorian Socialists', IND: 'Independents', OTH: 'Others', undetermined: 'Undetermined'
};
export const LONG_LABELS = { ...LABELS, COAL: 'Coalition (Liberal + Nationals)', IND: 'Independents (combined)' };
/** Order for segmented bars / chamber diagrams (an order that passes the adjacent-pair CVD check). */
export const SEAT_ORDER = ['ALP', 'LIB', 'NAT', 'COAL', 'GRN', 'VS', 'ONP', 'IND', 'OTH', 'undetermined'];
/** 'top' = largest swing to any party (the default); '2pp' = Labor v Coalition where the VEC has a 2PP. */
export const PARTY_METRICS = ['ALP', 'LIB', 'NAT', 'COAL', 'GRN', 'VS', 'ONP', 'IND', 'OTH'];
export const METRICS = ['top', '2pp', ...PARTY_METRICS];
export const metricLabel = (m) => (m === 'top' ? 'Largest primary-vote swing to any party' : m === '2pp' ? 'Two-party preferred (Labor v Coalition)' : `${LONG_LABELS[m]} primary vote`);
export const color = (code) => COLORS[code] ?? COLORS.OTH;
export const label = (code) => LABELS[code] ?? code ?? '—';
