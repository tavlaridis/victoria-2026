// Fetch ABC News' 2026 Legislative Council region results pages and keep the extracted facts.
//   data/raw/2026/abc_lc/{region}.json   facts parsed from the page (committed)
//   data/raw/2026/abc_lc_html/{region}.html  the page as downloaded (NOT committed: see .gitignore)
// The ABC's "won" / "likely" labels are the ABC's own projections, not official results.
// Usage: node scripts/fetch/fetch-abc-lc.mjs
import fs from 'node:fs';
import { ABC_REGIONS, abcUrl, parseAbcRegion } from '../lib/abc-lc.mjs';

const UA = 'Mozilla/5.0 (compatible; vic2026-results-analysis)';
fs.mkdirSync('data/raw/2026/abc_lc', { recursive: true });
fs.mkdirSync('data/raw/2026/abc_lc_html', { recursive: true });
for (const r of ABC_REGIONS) {
  const url = abcUrl(r.code);
  const res = await fetch(url, { headers: { 'User-Agent': UA } });
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  const html = await res.text();
  fs.writeFileSync(`data/raw/2026/abc_lc_html/${r.slug}.html`, html);
  const parsed = parseAbcRegion(html);
  fs.writeFileSync(`data/raw/2026/abc_lc/${r.slug}.json`, JSON.stringify({ source: url, fetched_at: new Date().toISOString(), ...parsed }, null, 1));
  console.log(r.slug.padEnd(28), `${parsed.counted_pct}% counted, updated ${parsed.abc_updated}, ${parsed.groups.length} groups, ${parsed.members.length} members named`);
  await new Promise((s) => setTimeout(s, 1000));
}
