# Phase 0 data report: Victorian state election 2026

Snapshot taken 3 Dec 2026, about 11:20–11:45 AEDT. The 2026 count is **provisional**: no seats declared, rechecking under way. Details: `data/raw/SOURCES.md` (files, URLs, licences) and `NOTES.md` (quirks).

## 1. What exists

| Need | 2026 | 2022 |
|---|---|---|
| LA first preferences by voting centre | ✅ VEC HTML pages, all 88 districts. Rows: booths, each EVC (including other districts' EVCs), mobile EVCs, "other early", postal, absent, provisional. **The official XLS link returns 404**, so we parse the HTML. | ✅ VEC analyst XLSX (rechecked, final). It itemises own-district EVCs only; Narracan is missing (see §5). |
| LA 2CP by voting centre | ⚠ HTML for 84 seats. Ivanhoe and Williamstown use an official **3-candidate-preferred** XLSX. Greenvale and Sunbury had their 2CP **withdrawn** by the VEC. 2CP lags primaries in ~30 seats mid-count. | ✅ HTML, but early votes are **one lump per district**, not itemised by EVC. |
| LA 2PP (ALP v Coalition) | ❌ None published: no statewide, district or booth 2PP. | ⚠ **District level only** (official XLSX, with a `Method` column). No booth-level 2PP file. |
| Voting-centre locations | ⚠ Official XLSX with addresses only, **no coordinates**. | ✅ Official XLSX **with VEC lat/long** (CC BY 4.0). |
| Boundaries | ✅ Vicmap Admin `state_assembly_2022` (88) and `state_council_2022` (8), CC BY 4.0, created 19 Nov 2021. Confirmed unchanged for 2026. | same |
| LC results | ❌ Nothing yet ("No downloads available yet"). Declarations due 16–18 Dec. | ✅ Count sheets (distribution of preferences) and votes received (ATL and BTL by voting centre) for all 8 regions. |

## 2. Reconciliation (2026 snapshot)

- **Booth → district: passes.** In all 88 districts the itemised primary rows sum exactly to the district total, and that total equals the summary page's total votes.
- **District → state: fails right now, as expected.** The 88 district totals sum to 3,774,110. The statewide page shows 3,398,048 and says it reflects "recheck count progress". The test will be strict for final data and report-only while the count is provisional.
- 2CP totals are below primary totals in ~30 seats. This is normal mid-count.

## 3. The 2PP question (needs your decision)

The VEC publishes **no 2PP for 2026**: none statewide, by district or by booth. A booth 2PP can only come from the booth 2CP, and only where the 2CP pair is ALP v LIB/NAT.

- **2026:** 47 of 88 seats have an ALP v Coalition 2CP. All 47 were also ALP v Coalition at booth level in 2022, so they have an official baseline.
- **41 seats have no 2PP:**
  - GRN v LIB (10): Albert Park, Brighton, Caulfield, Eltham, Evelyn, Malvern, Melbourne, Nepean, Polwarth, Prahran
  - NAT v ONP (9): Euroa, Gippsland East, Gippsland South, Lowan, Mildura, Morwell, Murray Plains, Ovens Valley, Shepparton
  - ALP v GRN (6): Brunswick, Footscray, Northcote, Pascoe Vale, Preston, Richmond
  - LIB v ONP (5): Bass, Eildon, Narracan, Pakenham, South-West Coast
  - IND v LIB (4): Benambra, Hawthorn, Kew, Mornington
  - ALP v ONP (3): Lara, Melton, Ripon
  - 3CP (2): Ivanhoe, Williamstown
  - 2CP withdrawn (2): Greenvale, Sunbury
- **2022 baseline:** 73 seats have an ALP v Coalition booth 2CP; 12 seats have a district-only 2PP. In Hawthorn and Kew the published 2022 booth 2CP is the indicative IND v LIB, so they have no booth 2PP even though the final count was LIB v ALP.
- **EVCs never get an official booth-level 2PP.** The 2022 2CP tables lump each district's early votes into one row.
- **Net effect under strict rules:** 2PP mode would draw **699 arrows covering 15.5% of all 2026 votes**. The headline statewide primaries were ALP 17.7%, LIB 31.6%, NAT 4.8%, ONP 20.3%, GRN 14.8% (provisional), so ALP v Coalition is not the main contest in much of the state.

Option (b), estimating 2PP from statewide flows, would mean modelling ALP-v-Coalition preferences in seats where one or both of those parties came third or fourth behind One Nation or the Greens. Those estimates would cover nearly half the seats and could not be checked against any official figure.

## 4. Booth matching (dry run)

No stable voting-centre IDs exist in either year's files, so matching uses tiers: normalised name, then same venue or address, then within 150 m with a similar venue name.

| 2026 rows (excluding mobile EVCs) | Matched | By name | By venue/address | Unmatched |
|---|---|---|---|---|
| Election-day booths (1,852) | 1,503 (81%) | 1,493 | 10 | 349 (35 are Narracan, fixed by the 2023 data) |
| EVCs (310) | **15 (5%)** | 2 | 13 | **295** |

364 booths and EVCs from 2022 have no 2026 counterpart.

**EVCs are the problem.** 2022 itemised only two EVCs per district ("X - EVC" and the election office), and lumped votes cast at other districts' EVCs into "Other early votes". 2026 itemises numbered EVCs ("X - EVC 1/2/3"), many at new venues, plus EVCs from other districts. Under strict matching:

| Share of 2026 votes | |
|---|---|
| Matched election-day booths | 29.4% |
| Unmatched booths | 3.5% |
| Matched EVCs | 3.4% |
| **Unmatched EVCs** | **47.1%** |
| Mobile EVCs | 0.5% |
| Postal, absent and other early (no location) | 16.0% |

So with strict matching, about two-thirds of the vote would be drawn as "new booth" dots. The full match list is in `data/processed/discovery/survey_matches.json`.

## 5. Other things you should know

- **Narracan's 2022 baseline** is the 28 Jan 2023 supplementary election (the 2022 poll failed). Labor and the Nationals didn't stand, so Narracan has no 2PP and no ALP/NAT primary swing. LIB, GRN, ONP and other swings are fine.
- **By-elections confirmed** (VEC timeline): Narracan supplementary (Jan 2023), Warrandyte (Aug 2023), Mulgrave (Nov 2023), Prahran and Werribee (Feb 2025), Nepean (May 2026). Swing stays vs the 2022 general election, with a note on each of these seat pages.
- **GVT abolition confirmed** by the VEC (minimum 5 above the line, partial preferential). **Surplus transfer method not stated** anywhere official I could find. A VEC submission said weighted inclusive Gregory couldn't be implemented in time for 2026. I'll take it from the 2026 count sheets' transfer values when they're published, and the explainer box will say only what the VEC documents.
- **Quota** confirmed: floor(formal ÷ 6) + 1.
- **Geocoding:** 1,336 of 1,661 distinct 2026 venues share an address or venue with a 2022 VEC coordinate (CC BY 4.0). The other ~313 would use **Vicmap Address** WFS (CC BY 4.0, State of Victoria). In a sample, 16 of 25 resolved on the first try. Misses are things like "Shop M2/…", "Corner X and Y" or "Ballam Park", which go to a fallback and then `manual_overrides.csv`.
- **Duplicated venues:** joint voting centres and EVCs appear in several districts' tables. Each (district, venue) row gets its own arrow. On the statewide booth view I'll show only rows for the district being viewed, or all rows weighted by votes, so the small out-of-district rows stay faint.
- **No Python** on this machine, so the pipeline is Node (allowed by the spec).
- **Raw data is 134 MB**, mostly HTML. That's fine for git; mentioned in case you'd rather not commit the HTML.
