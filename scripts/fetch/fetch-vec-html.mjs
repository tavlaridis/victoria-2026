// Fetches VEC Legislative Assembly result pages (HTML) for every district and
// stores them untouched under data/raw/{year}/vec_html/{slug}/.
//
// Why HTML: as at 2026-12-03 the VEC's 2026 "Primary results by voting centre"
// XLS endpoint (/api/sitecore/Downloads/DownloadXls) returns 404, and 2CP by
// voting centre is only published as HTML. The pages are official VEC output.
//
// Usage: node scripts/fetch/fetch-vec-html.mjs [2026|2022] [--only=slug,slug]
import fs from 'node:fs';
import path from 'node:path';

const BASE = 'https://www.vec.vic.gov.au';
const UA = 'Mozilla/5.0 (compatible; vic2026-results-analysis)';
const DELAY_MS = 700;

const INDEX = {
  2026: '/results/2026-results/district-election-page',
  2022: '/results/state-election-results/2022-state-election-results'
};
const DISTRICT_LINK = {
  2026: /href="(\/results\/2026-results\/district-election-page\/results-by-district\/[^"\/]+-District-results)"/gi,
  2022: /href="(\/results\/state-election-results\/2022-state-election-results\/results-by-district\/[^"\/]+-district-results)"/gi
};

const year = process.argv[2] || '2026';
const only = (process.argv.find((a) => a.startsWith('--only=')) || '').slice(7).split(',').filter(Boolean);
const outRoot = path.resolve('data/raw', year, 'vec_html');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function get(url) {
  for (let attempt = 1; attempt <= 3; attempt++) {
    const res = await fetch(url, { headers: { 'User-Agent': UA } });
    if (res.ok) return res.text();
    console.warn(`  ${res.status} ${url} (attempt ${attempt})`);
    await sleep(2000 * attempt);
  }
  throw new Error(`failed: ${url}`);
}

const slugOf = (href) =>
  href.split('/').pop().replace(/-district-results$/i, '').toLowerCase();

const index = await get(BASE + INDEX[year]);
fs.mkdirSync(outRoot, { recursive: true });
if (!only.length) fs.writeFileSync(path.join(outRoot, '_index.html'), index); // statewide totals page
const districts = [...new Set([...index.matchAll(DISTRICT_LINK[year])].map((m) => m[1]))];
console.log(`${year}: ${districts.length} district pages found`);

const manifest = [];
for (const href of districts) {
  const slug = slugOf(href);
  if (only.length && !only.includes(slug)) continue;
  const dir = path.join(outRoot, slug);
  fs.mkdirSync(dir, { recursive: true });

  const summary = await get(BASE + href);
  fs.writeFileSync(path.join(dir, 'summary.html'), summary);
  const files = [{ kind: 'summary', url: BASE + href }];

  // Follow the page's own links rather than guessing URL patterns.
  const sub = [...summary.matchAll(/href="([^"]+)"/g)]
    .map((m) => m[1])
    .filter((u) => u.toLowerCase().startsWith(href.toLowerCase() + '/'));
  for (const u of [...new Set(sub)]) {
    const leaf = u.split('/').pop().toLowerCase();
    const kind = /2cp|3cp/.test(leaf) ? 'ncp_by_vc' : /by-voting-centre/.test(leaf) ? 'primary_by_vc' : /distribution/.test(leaf) ? 'distribution' : leaf;
    await sleep(DELAY_MS);
    const html = await get(BASE + u);
    fs.writeFileSync(path.join(dir, `${kind}.html`), html);
    files.push({ kind, url: BASE + u });
  }
  manifest.push({ slug, files });
  console.log(`  ${slug}: ${files.map((f) => f.kind).join(', ')}`);
  await sleep(DELAY_MS);
}

if (!only.length) fs.writeFileSync(
  path.join(outRoot, '_manifest.json'),
  JSON.stringify({ fetched_at: new Date().toISOString(), year, index_url: BASE + INDEX[year], districts: manifest }, null, 1)
);
