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
