// Fetch the VEC's 2026 Legislative Council region result pages (HTML) into data/raw/2026/lc_html/.
// The VEC's LC spreadsheets ("Votes received", "Distributions of preferences") were not yet published when
// this was written; the region summary pages carry provisional first preferences by group (ATL / BTL).
// Usage: node scripts/fetch/fetch-vec-lc.mjs
import fs from 'node:fs';
import path from 'node:path';

const BASE = 'https://www.vec.vic.gov.au';
const UA = 'Mozilla/5.0 (compatible; vic2026-results-analysis)';
const REGIONS = ['Eastern Victoria', 'North-Eastern Metropolitan', 'Northern Metropolitan', 'Northern Victoria', 'South-Eastern Metropolitan', 'Southern Metropolitan', 'Western Metropolitan', 'Western Victoria'];
const out = 'data/raw/2026/lc_html';
fs.mkdirSync(out, { recursive: true });
const manifest = [];
for (const r of REGIONS) {
  const slug = r.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  const url = `${BASE}/results/2026-results/region-election-page/region-summary-page/${r.replace(/ /g, '-')}-Region-results`;
  const res = await fetch(url, { headers: { 'User-Agent': UA } });
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  fs.mkdirSync(path.join(out, slug), { recursive: true });
  fs.writeFileSync(path.join(out, slug, 'summary.html'), await res.text());
  manifest.push({ slug, url });
  console.log(slug);
  await new Promise((r) => setTimeout(r, 700));
}
fs.writeFileSync(path.join(out, '_manifest.json'), JSON.stringify({ fetched_at: new Date().toISOString(), regions: manifest }, null, 1));
