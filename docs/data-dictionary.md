# Data dictionary: `data/processed/web/`

All percentages are % of formal votes. All swings are percentage points (2026 − 2022). `null` = not available.

## `state.json`
| Field | Meaning |
|---|---|
| `snapshot` | `fetched_2026` (UTC), `vec_last_updated` (latest VEC page stamp, AEDT), `provisional`, `declared` (count of declared seats) |
| `primaries.y2026/y2022` | `pct`, `votes`, `formal`: sums of the 88 district totals, by group (ALP LIB NAT COAL GRN ONP IND OTH) |
| `primaries.swing` | statewide group swing |
| `tpp` | `y2026` is always `null` (the VEC published no statewide 2PP); `y2022` is from the VEC 2PP file; `seats_available` = districts with an ALP v Coalition 2CP |
| `seats.y2022` / `seats.leading2026` | seats by party code; `undetermined` = no 2CP published |
| `vec_state_page` | totals from the VEC statewide panel, kept for reconciliation |
| `districts[]` | index row per district: `slug`, `name`, `region`, `label` [lon,lat], `leader`, `leader_basis` (`provisional_2cp` or `declared`), `held22`, `change`, `margin`, `ncp` (e.g. `ALPvLIB`, `3cp`, `none`), `tpp` {`coal26`, `swing`}, `prim26`, `swing`, `formal`, `byelection` |
| `changed[]` | districts whose 2026 leader differs from the 2022 winner |
| `geocoding` | count of venues by location precision |
| `lc[]` | per region: elected members 2022/2026 (`code`, `party`) |

## `districts/{slug}.json`
District detail: `candidates` (2026) and `candidates22`; `primaries` {`y2026`, `y2022`, `swing`, `contested` [stood 2022, stood 2026]}; `ncp` (2CP/3CP); `tpp` {`available`, `reason`, `coal26`, `coal22`, `swing`}; `leader`, `margin`, `held22`, `change`; `byelection`; `booths[]`; `nonbooth[]`; `abolished22[]`.

`booths[]`: `id`, `label`, `type` (`booth`/`evc`), `venue`, `address`, `coord`, `precision`, `formal`, `prim26`, `prim22`, `swing`, `tpp26`, `tpp22`, `tpp_swing`, `tpp_flag`, `match_method`, `match22`, `match_flag`.

## `booths.geojson` (compact keys)
| Key | Meaning |
|---|---|
| `id` | `{district}:{normalised label}` |
| `d` | district slug |
| `n` | voting-centre label as published by the VEC |
| `sb` | suburb |
| `e` | 1 = early voting centre (absent = election-day booth) |
| `v` | formal votes (2026) |
| `m` | match method: `name`, `venue_address`, `coords_150m`, `district_early`, `unmatched` |
| `ap` | 1 = approximate location (middle of street) |
| `t`, `t6` | Coalition 2PP swing, and 2026 Coalition 2PP % |
| `pXXX`, `sXXX` | 2026 primary % and swing for group XXX (ALP LIB NAT COAL GRN ONP IND OTH) |

## `lc/{region}.json`
`y2026` (`null` until published) and `y2022`: `formal`, `informal`, `atl`, `btl`, `quota` (computed as floor(formal/6)+1), `quota_vec` (from the count sheet), `groups[]` (`letter`, `party`, `code`, `atl`, `btl`, `votes`, `pct`, `quotas`, `candidates`), `elected[]` (`order`, `name`, `count`, `group`, `party`), `steps[]` (`n`, `details`, `tv`, `exhausted`, `elected`, `leaders` = top 8 progressive totals).

## `data/processed/` (not served)
- `booth_matches.csv`: every 2026 centre row with its match method and 2022 counterpart.
- `unlocated_venues.csv`: venues with no coordinate (add to `data/raw/geocode/manual_overrides.csv`).
- `checks.json`: reconciliation results from the last build.
- `discovery/`: Phase 0 survey outputs.
