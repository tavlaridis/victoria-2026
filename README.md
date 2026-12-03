# Victoria 2026: election analysis

A static site analysing the **2026 Victorian state election** (28 November 2026):

- **Lower house swing map.** Every voting centre is drawn as a swing arrow against its 2022 result: Labor v Coalition two-party preferred, or any party's primary vote. Arrows are per district at statewide zoom and per booth when zoomed in.
- **Lower house pages.** An overview, a sortable index of all 88 districts, and a page per district.
- **Upper house.** Region results, quotas, elected members and a count-by-count step-through for each of the 8 regions.

Every figure comes from official files (VEC; Vicmap). Nothing is typed in by hand. See [`data/raw/SOURCES.md`](data/raw/SOURCES.md) for sources and licences, [`NOTES.md`](NOTES.md) for data quirks and decisions, and the site's Methodology page.

## Quick start

```bash
npm ci
npm run data     # rebuild data/processed from data/raw (offline); fails if reconciliation fails
npm test         # reconciliation and integrity tests
npm run dev      # local dev server
npm run build    # static site in build/
```

Requires Node 22.17 or later. There is no Python and no database.

## Refreshing the data when the VEC publishes updates or final results

The count is provisional until the writs are returned (on or before 19 December 2026). To refresh:

1. **Lower house results (2026).**
   ```bash
   npm run fetch:vec          # re-downloads every district's VEC results pages into data/raw/2026/vec_html/
   ```
   - The VEC's per-district XLS links returned 404 on 3 Dec 2026, so the fetcher stores the official HTML pages. If the XLS files start working, download them into `data/raw/2026/` and note it in `SOURCES.md`.
   - If the VEC publishes more three-candidate-preferred spreadsheets (linked from a district page), save them as `data/raw/2026/vec_files/3cp_<district>_2026.xlsx` and add the district to `THREE_CP` in `scripts/build/la-2026.mjs`.
2. **Upper house results (2026).** The site uses ABC News' region pages: run `npm run fetch:abc-lc` (extracts facts into `data/raw/2026/abc_lc/*.json`; the ABC page copies are git-ignored). The VEC's own region pages are a fallback (`npm run fetch:lc`). When the VEC publishes the region files, download each region's
   *Votes Received* and *Distribution of Preferences* XLS into `data/raw/2026/lc/`, using the 2022 file names:
   `"<Region> Region-Votes Received.xls"` and `"<Region> Region-Distribution of Preferences.xls"`.
   - The VEC file store reuses names across elections. The build refuses a file whose header doesn't say "State Election 2026".
   - Then check the 2026 count sheets' transfer values to see how surpluses were transferred, and update the upper-house explainer.
3. **New voting venues.** Run `npm run fetch:geocode` to geocode any new venues (Vicmap Address, cached in `data/raw/geocode/`). Add anything left in `data/processed/unlocated_venues.csv` to `data/raw/geocode/manual_overrides.csv`.
4. Record the download date in `data/raw/SOURCES.md`, then:
   ```bash
   npm run data && npm test
   git add data && git commit -m "Refresh VEC data (YYYY-MM-DD)"
   ```
   Pushing to `main` runs the GitHub Actions workflow. It rebuilds the data, runs the tests, builds the site and deploys to GitHub Pages.

While the count is provisional, some checks are **warnings**: district totals v the VEC statewide panel (which lags during rechecking), 2CP counts that lag the primary count, and seats not yet declared. Once every seat is declared, these checks become **errors**.

## Deployment

`.github/workflows/deploy.yml` builds and deploys to GitHub Pages. In the repository settings, set **Pages → Source** to **GitHub Actions**. The base path comes from the repository name automatically. The output in `build/` is plain static files, so Netlify or Vercel also work (build command `npm run data && npm run build`, output directory `build`).

## Layout

```
data/raw/            untouched downloads (VEC HTML/XLS, Vicmap GeoJSON, geocoder cache) + SOURCES.md
data/processed/      pipeline output; web/ is copied into the site at build time
scripts/fetch/       network steps (VEC pages, Vicmap geocoding)
scripts/build/       offline pipeline: loaders, matching, geo, LC, checks, index.mjs
scripts/lib/         parsers and helpers shared by fetch and build
scripts/site/        copy data into static/, local server, screenshots
src/                 SvelteKit site (routes/, lib/components/)
tests/               node:test data tests
docs/                Phase 0 report, data dictionary, screenshots
```

## Licences

- Code: MIT.
- Data: © Victorian Electoral Commission, CC BY 4.0; Vicmap © State of Victoria (Department of Transport and Planning), CC BY 4.0.
- Basemap: © OpenFreeMap, © OpenMapTiles, data © OpenStreetMap contributors (ODbL).
