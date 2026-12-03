// Shared normalisation helpers.

/** Lower-case, strip VEC location suffixes like (JVC) (HJVC) (JEVC), punctuation and extra spaces. */
export const norm = (s) =>
  String(s ?? '')
    .toLowerCase()
    .replace(/\([a-z]*vc\)/g, '')
    .replace(/&/g, ' and ')
    .replace(/[’']/g, '')
    .replace(/[^a-z0-9 ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

/** Venue name without generic words, for fuzzy venue comparison. */
export const venueNorm = (s) =>
  norm(s)
    .replace(/\b(evc|the|inc|hall|centre|center|voting)\b/g, ' ')
    .replace(/\bfishermens\b/g, 'fishermans')
    .replace(/\s+/g, ' ')
    .trim();

/** Address key: first street number + rest of line + suburb. "129-161 Ferrars St" -> "129 ferrars st|southbank". */
export const addrKey = (line, suburb) =>
  norm(line).replace(/^(\d+)[a-z]?( ?\d+[a-z]?)?\b/, '$1') + '|' + norm(suburb);

export const districtName = (s) => String(s ?? '').replace(/ District$/i, '').replace(/\s*\(.*\)$/, '').trim();
export const slugify = (s) => districtName(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
export const regionSlug = (s) => String(s).replace(/ Region$/i, '').toLowerCase().replace(/[^a-z0-9]+/g, '-');

/** Token-overlap similarity of two venue names (0..1, relative to the shorter name). */
export function venueSimilarity(a, b) {
  const A = new Set(venueNorm(a).split(' ').filter((t) => t.length > 2));
  const B = new Set(venueNorm(b).split(' ').filter((t) => t.length > 2));
  if (!A.size || !B.size) return 0;
  let n = 0;
  for (const t of A) if (B.has(t)) n++;
  return n / Math.min(A.size, B.size);
}

/** Great-circle distance in metres between [lon,lat] pairs. */
export function haversine(a, b) {
  const R = 6371000, r = Math.PI / 180;
  const dLat = (b[1] - a[1]) * r, dLon = (b[0] - a[0]) * r;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a[1] * r) * Math.cos(b[1] * r) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
