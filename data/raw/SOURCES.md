# Raw data sources

Files in `data/raw/` are stored exactly as downloaded. Never edit them; all
transformation happens in `scripts/` and writes to `data/processed/`.

All times are UTC. "VEC" = Victorian Electoral Commission.

## Licences

| Publisher | Licence | Attribution string |
|---|---|---|
| VEC (vec.vic.gov.au, including its Azure blob file store) | CC BY 4.0 International — per https://www.vec.vic.gov.au/legal ("All material provided on this website is provided under a Creative Commons Attribution 4.0 international license", excluding logos, images and third-party content) | © Victorian Electoral Commission, CC BY 4.0 |
| Vicmap Admin via DataVic / opendata.maps.vic.gov.au | CC BY 4.0 (data.vic.gov.au listing `cc-by`) | © State of Victoria (Department of Transport and Planning), Vicmap Admin, CC BY 4.0 |

## 2026 state election (28 Nov 2026) — PROVISIONAL, count in progress

| Local path | URL | Downloaded | Notes |
|---|---|---|---|
| `2026/vec_files/voting_locations_2026.xlsx` | https://www.vec.vic.gov.au/-/media/19326aa361284a49a69b08194421da96.xlsx | 2026-12-03T00:16Z | Sheets: VCs, EVCs, MEVCs, LSVCs, ISOS. "Information correct as at 28 Nov 12:00pm". **No coordinates.** |
| `2026/vec_files/candidates_2026.xls` | https://www.vec.vic.gov.au/-/media/f487c2abe7274ed4b5bb60daa2b001ad.xls | 2026-12-03T00:16Z | Candidate contact summary, as at 9 Nov 2026. |
| `2026/vec_files/postal_early_summary_2026.xlsx` | https://www.vec.vic.gov.au/-/media/f700d051774e42838d13284696b32d85.xlsx | 2026-12-03T00:16Z | Postal & early voting turnout summary, as at 3 Dec 2026 08:42. |
| `2026/vec_html/{district}/summary.html` | `https://www.vec.vic.gov.au/results/2026-results/district-election-page/results-by-district/{District}-District-results` | 2026-12-03 ~00:20–00:35Z (see `fetch_log.txt`, `_manifest.json`) | District summary: enrolment, formal/informal, first prefs, 2CP. |
| `2026/vec_html/{district}/primary_by_vc.html` | linked from each summary page ("Latest results by voting centre") | as above | First preferences by voting centre, EVC, other early, absent, postal, provisional, marked-as-voted. |
| `2026/vec_html/{district}/ncp_by_vc.html` | linked from each summary page ("Two candidate preferred results by voting centre") | as above | 2CP by voting centre. **Absent for Greenvale, Ivanhoe, Sunbury, Williamstown** at download time. |

| `2026/vec_files/3cp_ivanhoe_2026.xlsx` | https://www.vec.vic.gov.au/-/media/ca49d4e635004519badccec79306281e.xlsx | 2026-12-03T00:5xZ | Three-candidate-preferred summary by voting centre (ALP / LIB / GRN), printed 2/12/2026 8:00 PM. Linked from the Ivanhoe summary page. |
| `2026/vec_files/3cp_williamstown_2026.xlsx` | https://www.vec.vic.gov.au/-/media/6877fff415d3474d876f626aa03e74c8.xlsx | 2026-12-03T00:5xZ | As above for Williamstown (GRN / ALP / LIB). |

Greenvale and Sunbury: the VEC "removed the 2-candidate-preferred totals … It's not clear which candidates would have
the highest number of votes at the end of the distribution of preferences" (summary pages, 3 Dec 2026).

Why HTML: the official XLS links on the 2026 downloads page
(`/api/sitecore/Downloads/DownloadXls?fileName=… District-Results by Voting Centre.xls`)
returned HTTP 404 on 2026-12-03. Re-check before each refresh and switch to the XLS when it works.
No 2026 Legislative Council files were available ("No downloads available yet").

## 2022 state election (26 Nov 2022) — FINAL

| Local path | URL | Downloaded | Notes |
|---|---|---|---|
| `2022/vec_files/la_all_district_results_2022.xlsx` | https://www.vec.vic.gov.au/-/media/c4665365795d431e811d0ce818e373d4.xlsx | 2026-12-03T00:16Z | Analyst file: rechecked first preferences by polling place (incl. own-district EVCs) and vote type. 87 districts — **Narracan absent** (failed election; see below). |
| `2022/vec_files/la_2pp_all_districts_2022.xlsx` | https://www.vec.vic.gov.au/-/media/a8466a1794024583a2128ed431ca24f3.xlsx | 2026-12-03T00:16Z | ALP v Coalition 2PP **by district only**, with `Method` (Preference distribution / 2CP / 2PP). |
| `2022/vec_files/voting_centre_locations_2022.xlsx` | https://www.vec.vic.gov.au/-/media/d6faeb7027634194bf56150194ecd7f6.xlsx | 2026-12-03T00:16Z | Voting centres, EVCs, election offices **with VEC Lat/Long**. |
| `2022/vec_html/{district}/*.html` | `https://www.vec.vic.gov.au/results/state-election-results/2022-state-election-results/results-by-district/{district}-district-results` and pages it links | 2026-12-03 (see `fetch_log.txt`) | summary, primary_by_vc, ncp_by_vc (2CP by voting centre; early votes **not itemised by EVC**), distribution. |
| `2022/lc/{Region} Region-Distribution of Preferences.xls` | `https://itsitecoreblobvecprd01.blob.core.windows.net/public-files/State/Reports/{Region} Region-Distribution of Preferences.xls` | 2026-12-03T00:3xZ | Full LC count sheets, printed 14/12/2022. Header verified "State Election 2022". |
| `2022/lc/{Region} Region-Votes Received.xls` | same store, `… Region-Votes Received.xls` | 2026-12-03T00:3xZ | LC first preferences by group (ATL + each BTL candidate) by voting centre. |
| `2022/narracan_supplementary_2023/*.html` | https://www.vec.vic.gov.au/results/state-election-results/state-by-elections-timeline/narracan-district-supplementary-election-results (+ linked pages) | 2026-12-03 | Narracan's 2022 poll failed (candidate death); the supplementary election on 28 Jan 2023 is the 2022-term baseline. ALP and Nationals did not contest. |

⚠ The blob store uses generic filenames (`State/Reports/<Name>.xls`) that do not include the year.
Always check the "State Election 20xx" header inside a blob file before using it.

## Boundaries

| Local path | URL | Downloaded | Notes |
|---|---|---|---|
| `boundaries/state_assembly_2022.geojson` | `https://opendata.maps.vic.gov.au/geoserver/wfs?service=WFS&version=2.0.0&request=GetFeature&typeNames=open-data-platform:state_assembly_2022&outputFormat=application/json&srsName=EPSG:4326` | 2026-12-03T00:2xZ | Vicmap Admin, 88 districts, `ufi_created` 2021-11-19 (2021 redivision). |
| `boundaries/state_council_2022.geojson` | same, `typeNames=open-data-platform:state_council_2022` | 2026-12-03T00:2xZ | Vicmap Admin, 8 regions. |

## 2026 Legislative Council (provisional first preferences)

| Local path | URL | Downloaded | Notes |
|---|---|---|---|
| `2026/lc_html/{region}/summary.html` | `https://www.vec.vic.gov.au/results/2026-results/region-election-page/region-summary-page/{Region}-Region-results` | see `2026/lc_html/_manifest.json` | Region summary pages: first preferences by group (above/below the line), indicative quota. Provisional: 26–43% of enrolled voters counted at 3 Dec 2026 18:45 AEDT. The VEC's LC spreadsheets (distribution of preferences, votes received) were still "No downloads available yet". Re-fetch with `npm run fetch:lc`. |

## 2026 Legislative Council: ABC News (preferred source for the upper house)

| Local path | URL | Downloaded | Notes |
|---|---|---|---|
| `2026/abc_lc/{region}.json` | `https://www.abc.net.au/news/elections/vic/2026/guide/results-{wmet,nmet,neme,smet,seme,wvic,nvic,evic}` | `fetched_at` inside each file | **Facts extracted from the ABC page** by `scripts/lib/abc-lc.mjs`: votes and quotas by group, seats won per group, named members marked "won" or "likely", % counted, formal/informal/enrolment. Commentary is not kept. The "won"/"likely" labels are **the ABC's own projections**, not official results. No above/below-the-line split is published. |
| `2026/abc_lc_html/{region}.html` | same | same | The pages as downloaded. **Not committed** (`.gitignore`): ABC content is © ABC and is not licensed CC BY. |

**Licence:** unlike VEC and Vicmap data (CC BY 4.0), ABC News content is © Australian Broadcasting Corporation. This site republishes only extracted figures and names with attribution. Check the ABC's terms before public use, or ask the ABC for permission, and remove this source if it is not permitted. The VEC region pages (`2026/lc_html/`) remain as a fallback if the ABC files are removed.
