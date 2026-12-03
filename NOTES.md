# Notes: assumptions and data quirks

A running log. Newest items at the bottom of each section.

## Snapshot status

- 2026 data snapshot: VEC pages fetched 2026-12-03 ~00:20–00:35 UTC (11:20–11:35 AEDT). All 88 districts were
  "count in progress", 0 declared. Rechecking had started. Page "Last updated" stamps varied by a few seconds
  between districts, so the snapshot is not atomic; it is internally consistent per district.
- LC (upper house) 2026: nothing published yet. The VEC says regions will be declared 16–18 Dec 2026.

## Sources and formats

- The 2026 per-district XLS ("Primary results by voting centre") endpoint returned 404, so we parse the official HTML
  results pages instead (`scripts/lib/vec-html.mjs`). The pages are VEC output under CC BY 4.0.
- 2022 HTML tables use a two-row header (names / parties) and `<th>` row labels; 2026 uses a one-row header with
  name + party in one cell. The parser handles both.
- The 2026 2CP table calls its column "Miss-sorts"; 2022 calls it "Mis-sorts".
- 2022 has an odd declaration row label "All Votes votes" (always ~0). It is classed as a non-booth vote type.
- VEC blob store filenames (`public-files/State/Reports/<Name>.xls`) carry no year. A blob file with the same name could
  be replaced by a 2026 version, so check the "State Election 20xx" header line before using it.
- Neither year's files carry stable voting-centre IDs, so booth matching cannot use IDs.

## Totals and reconciliation (2026, provisional)

- Every district's primary table reconciles: itemised rows sum to the table total, and the table total equals the
  summary page's "Total votes".
- 2CP tables lag the primary count in ~30 districts mid-count (2CP total < primary total). This is expected while
  counting continues. The reconciliation tests must allow this for provisional data and require equality once final.
- The statewide LA page (3,398,048 total votes at 11:00 AEDT) does **not** equal the sum of the district pages
  (3,774,110). The statewide panel says it "reflect[s] the recheck count progress". So district→state reconciliation
  only holds against the state page once rechecking finishes.
- Absent votes are near zero in the 2026 snapshot (981), so they had not yet been counted.

## Vote types (2026 snapshot)

- Election-day booths 33.0%, fixed EVCs 50.5%, mobile EVCs (MEVC) 0.5%, other early 4.4%, postal 11.5%.
- EVC rows include EVCs *outside* the district (e.g. "Brunswick - EVC 2" in Melbourne District), so one EVC appears
  in many districts' tables.
- Many election-day booths are joint voting centres (suffix JVC/HJVC in the locations file), so one physical venue
  appears in several districts' tables.
- MEVCs have no fixed location, so they get no marker. They are counted in district totals.

## 2022 baseline quirks

- Narracan 2022 was a failed election (candidate death). Its 2022 baseline is the 28 Jan 2023 supplementary election,
  where ALP and Nationals did not stand. So: no 2PP, no ALP/NAT primary swing for Narracan.
- 2022 analyst file itemises only each district's *own* EVCs ("X - EVC", "X EO - EVC"); votes cast at other
  districts' EVCs are in "Other Early Votes". 2026 itemises out-of-district EVCs, so EVC-level comparability is poor.
- 2022 2CP-by-voting-centre pages show early votes as a single "Early votes" row, so there is **no EVC-level 2022 2CP**.

## Context claims verified

- Boundaries: Vicmap `state_assembly_2022` (88) and `state_council_2022` (8), created 2021-11-19. The EBC says the 2021
  redivision first applied in 2022, and a redivision is triggered after two elections, so 2026 used the same boundaries.
- GVTs abolished for 2026: confirmed on the VEC "How votes are counted" page (min. 5 above-the-line, partial preferential).
- LC quota: VEC page gives formal ÷ (5+1), + 1 (e.g. 60,000 → 10,001), i.e. floor(formal/6)+1.
- LC surplus method for 2026: **not stated** on the VEC page. Secondary sources conflict (the VEC said weighted inclusive
  Gregory could not be implemented in time for 2026). Resolve from the 2026 count sheets' transfer values when published.
- By-elections since 2022 (VEC timeline): Narracan supplementary 28 Jan 2023, Warrandyte 26 Aug 2023, Mulgrave
  18 Nov 2023, Prahran 8 Feb 2025, Werribee 8 Feb 2025, Nepean 2 May 2026.
- Hawthorn and Kew 2022: the published booth 2CP is the indicative IND v LIB pair. The final distribution was LIB v ALP,
  and the VEC 2PP file has district-level ALP v Coalition figures for them, but there is no booth-level 2PP.
- The 2022 2PP xlsx headers have padding spaces (" ALP votes ", " Coalition votes "). Trim keys when reading.
- 2026 Ivanhoe and Williamstown use an official 3-candidate-preferred XLSX instead of a 2CP page. Greenvale and Sunbury
  had their 2CP withdrawn by the VEC (unclear final pair) at snapshot time.

## Repository

- `vic2026/` is its own git repo. The enclosing `Documents/code` repo has no commits and is unrelated.

## Decisions (user, 2026-12-03, after Phase 0 report)

1. **2PP where the 2026 2CP is not ALP v Coalition → N/A.** No arrow in 2PP mode. Primary-swing mode still works.
   No estimates anywhere. There is no statewide 2026 2PP, because the VEC has not published one.
2. **Default metric stays 2PP**, as specified. The empty state must make clear why 41 seats show no arrows.
3. **EVC baseline = the district's combined 2022 early vote.** Each 2026 EVC row (own- or out-of-district) is compared
   with the 2022 early votes for the same district: all itemised EVCs + "Other Early Votes" for primaries, and the
   2CP "Early votes" row for 2PP. Where a 2026 EVC is at the same venue/address as a 2022 EVC, the venue match is used
   instead. These are labelled "vs 2022 early votes in district" in the UI and `match_method = district_early`.
4. **Coordinates:** reuse VEC 2022 lat/long where the venue/address matches. Geocode the rest with Vicmap Address (WFS,
   CC BY 4.0). `data/raw/geocode/manual_overrides.csv` wins over both.

## Phase 1 findings

- **2022 Pakenham:** the VEC's published 2CP by voting centre has LIB ahead (19,558 v 19,468), but the final distribution
  elected ALP (19,587 v 19,280, per the VEC 2PP file). The 2CP-by-VC table is the *indicative* count. So booth-level
  2022 2PP comes from the indicative count, while the district 2PP baseline comes from the VEC 2PP file (final). Booth
  2PP values in a district therefore need not average exactly to the district figure.
- **2026 leaders** are the leading candidate on the VEC's provisional 2CP. They are labelled "leading" and never "won"
  until the VEC shows a successful candidate.
- **Party swings where a party did not stand in one year** (e.g. One Nation in most 2022 seats; ALP/NAT in Narracan's
  2023 supplementary) are computed from zero and flagged via `primaries.contested` ([2022, 2026] booleans). If a
  party stood in neither year, there is no swing.
- **Geocoding outcome:** 1,342 VEC 2022 coordinates, 213 exact Vicmap addresses, 79 nearest house number on the same
  road, 7 road intersections, 13 approximate (middle of the street, flagged `ap=1`), 7 unlocated (listed in
  `data/processed/unlocated_venues.csv`; add them to `data/raw/geocode/manual_overrides.csv`).
- **297 booth rows sit outside their row's district.** These are joint voting centres and out-of-district EVCs taking
  votes for a neighbouring district. This is expected and the arrow is still drawn at the venue.
- **LC regions layer** is dissolved from the simplified district layer (not the separate council file), so region
  and district borders coincide exactly. Regions are unions of districts in Victoria.

## Phase 2–4 notes (site)

- **Arrow length cap raised from 20 to 30 points.** At 20, 24% of booth 2PP arrows, 43% of Labor and 52% of One Nation
  primary arrows were saturated (all drawn the same length). At 30, 2PP saturation is about 3%. One cap is used for every
  metric so arrows stay comparable. The constants are in `src/lib/arrows.js`.
- **Party palette** (ALP #E13940, LIB/COAL #1C4F9C, NAT #00704A, GRN #2BA388, ONP #E8741A) was checked with the dataviz
  palette validator. It passes every gate in seat-bar order ALP>LIB>NAT>GRN>ONP; the 2PP pair passes CVD ΔE 18.4. No full
  conventional 7-party palette can pass all-pairs CVD checks, so every chart and table also prints party names.
  IND/OTH are neutral greys by design. Upper-house minor parties are grey and always named.
- **Light theme only** for v1. The base map is a light style; a dark theme would need its own validated palette steps
  and a dark base map.
- **SvelteKit 3:** config lives in `vite.config.js` (`sveltekit({...})`); `$lib` is replaced by the `#lib/*` subpath
  import declared in `package.json`. MapLibre 6's worker URL is not visible to Vite, so it is imported with `?url` and
  registered with `setWorkerUrl`.
- **Basemap:** OpenFreeMap "positron" (no API key). If it fails to load, the map falls back to a blank background with
  boundaries.
- Joint voting centres and out-of-district EVCs are drawn per (district, centre) row at the venue. When a district is
  selected, other districts' arrows are dimmed.

## Changes requested after first deploy (2026-12-03, evening)

- **Default map metric is now "Largest swing to any party"** (previously 2PP). Each booth's arrow is coloured by the
  party whose primary share rose most (ALP, LIB, NAT, GRN, ONP, IND, OTH; COAL excluded to avoid double counting).
  One Nation is the biggest gainer at ~1,460 of ~1,830 booths with a swing, because it contested few seats in 2022.
- **2026 is the base layer.** Every booth gets a dot in its 2026 first-preference leader's colour. Booths with no
  2022 comparison (new in 2026) or no swing for the chosen metric (e.g. 2PP in non-ALP/LNP seats) keep the dot and a
  tooltip with 2026 first preferences instead of disappearing.
- **LC 2026**: the VEC's region pages carry provisional first preferences, so they are used. Quotas computed here match the
  VEC "indicative quota" column exactly. No distribution of preferences yet, so no elected members and no count stepper.
  Shares are of a partial count (26–43% of enrolment), and early/postal votes are not spread evenly, so they will move.
- **Greens and Victorian Socialists** have their own highlighted table on each region page and a comparison table on the
  upper-house summary. VS has its own colour (#8B3A8F, validated against ALP/LIB/GRN/ONP). In the lower house VS is a party in its own right: its own booth/district/statewide primary and swing, a metric in the map selector, and a candidate in the "largest swing" view.
- Cross-year LC party matching (`lcKey`) handles renames: Family First (Victoria), Libertarian / Liberal Democrats,
  Shooters Fishers & Farmers, Sustainable Australia, Legalise Cannabis. Anything else unmatched is shown as "new".

## Bug: hyphenated surnames lost their party (fixed 2026-12-03)

The VEC's 2026 first-preference page splits a hyphenated surname across the candidate and party cells
(name "MATTHEWS", party "WARD, Kathleen" for MATTHEWS-WARD, Kathleen), which dropped the party. It affected 12 districts
(Broadmeadows, Bundoora, Clarinda, Eureka, Gippsland South, Melton, Ovens Valley, Richmond, Ripon, Sandringham, Shepparton,
Sunbury) and classed those candidates as independents or others in first-preference swings, tables and booth leaders.
`la-2026.mjs` now repairs these columns from the VEC candidate list (`candidates_2026.xls`) and the 2CP table, and a build
check fails if a 2CP candidate's name or party differs from their first-preference entry.
