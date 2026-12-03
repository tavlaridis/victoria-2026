<script>
  import { resolve } from '$app/paths';
  import { ARROW } from '#lib/arrows.js';
  import { int } from '#lib/format.js';
  let { data } = $props();
  const s = $derived(data.state);
  const checks = $derived(data.checks.results);
  const g = $derived(s.geocoding);
</script>

<svelte:head><title>Methodology — Victorian state election 2026</title></svelte:head>

<div class="page prose">
  <h1>Methodology</h1>
  <p class="lede">How the numbers on this site are produced, and what they can and cannot tell you.</p>

  <h2>Sources</h2>
  <ul>
    <li><strong>2026 lower house:</strong> the Victorian Electoral Commission's district results pages (first preferences by voting centre, and two-candidate-preferred by voting centre), plus the VEC's three-candidate-preferred spreadsheets for Ivanhoe and Williamstown. The VEC's per-district spreadsheets returned errors when this data was taken, so the official results pages were read directly. Snapshot: VEC pages last updated {s.snapshot.vec_last_updated} AEDT.</li>
    <li><strong>2022 lower house:</strong> the VEC's final (rechecked) results file by polling place; its 2CP-by-voting-centre pages; and its two-party-preferred file by district. Narracan's 2022 poll failed, so its baseline is the supplementary election of 28 January 2023.</li>
    <li><strong>Upper house 2026:</strong> the <a href="https://www.abc.net.au/news/elections/vic/2026/guide/lc-results">ABC News</a> region results pages (first preferences by group, quotas, the share of votes counted, and the ABC's projected members). The ABC's “won” and “likely” labels are its own projections; the VEC had not published preference distributions or declared any member, so no official result is shown. The ABC pages do not split above and below the line. The VEC's own provisional region pages agree with them to within the count timing. <strong>2022:</strong> the VEC's “votes received” and “distribution of preferences” files for each region. A 2026 group is compared with the 2022 group of the same party; parties that were renamed are matched by hand-written rules, and groups with no 2022 equivalent are marked “new”.</li>
    <li><strong>Boundaries:</strong> Vicmap Admin (State of Victoria). The 2021 redivision first applied in 2022 and a new one is triggered only after two general elections, so 2026 used the same 88 districts and 8 regions and booths can be compared directly.</li>
  </ul>
  <p>All VEC and Vicmap material is used under Creative Commons Attribution 4.0. No result, margin or seat outcome on this site is typed in by hand: every figure is computed from the source files, which are kept unchanged in the project repository.</p>

  <h2>Swing</h2>
  <p>A swing is the change in <em>share</em> of formal votes, in percentage points: 2026 % minus 2022 %. Raw vote counts are never compared, because turnout and vote types changed.</p>
  <ul>
    <li><strong>Primary-vote swing</strong> is calculated for Labor, Liberal, Nationals, the Coalition combined, Greens, One Nation, independents combined and all others. Where a party stood in only one of the two elections (One Nation stood in very few seats in 2022), its swing is measured from zero and the district page says so.</li>
    <li><strong>Two-party-preferred (2PP) swing</strong> is the change in the Coalition's share of the Labor v Coalition vote. A positive 2PP swing is a swing to the Coalition.</li>
  </ul>

  <h2>When a 2PP exists</h2>
  <p>The VEC published no 2PP for 2026: not statewide, not by district, not by booth. A booth-level 2PP is only available where the VEC's two-candidate count is Labor v Coalition, because then the 2CP <em>is</em> the 2PP. In 2026 that is {s.tpp.seats_available} of 88 districts. In the rest the final pair is Greens v Liberal, Nationals v One Nation, Labor v Greens and so on, or the VEC is running a three-candidate count or has withdrawn its 2CP. In those districts 2PP is shown as not available. <strong>This site does not estimate 2PP figures.</strong></p>
  <p>The 2022 district 2PP baseline is the VEC's own 2PP file. The 2022 booth-level baseline is the VEC's 2CP-by-voting-centre count, which is an indicative count: the VEC notes it can differ slightly from the final distribution of preferences (in 2022 Pakenham the indicative count had the Liberal ahead; Labor won).</p>
  <p>A booth's 2026 2PP is only used when its 2CP has been counted in full (2CP total equals the primary total for that booth). Mid-count, some booths are still waiting.</p>

  <h2>Matching 2026 booths to 2022</h2>
  <p>Within each district, each 2026 voting centre is matched to 2022 in order:</p>
  <ol>
    <li>the same voting-centre name (the VEC publishes no stable IDs);</li>
    <li>the same venue or street address;</li>
    <li>a 2022 centre within 150 m with a similar venue name.</li>
  </ol>
  <p>The map's base layer is the 2026 result: every voting centre is a dot coloured by the party leading on first preferences there. Election-day booths with no 2022 match (new in 2026) keep their dot and tooltip, with 2026 first preferences, but get no arrow because there is nothing to compare. 2022 booths with no 2026 counterpart are listed on each district page. The full match list is in <code>data/processed/booth_matches.csv</code>.</p>

  <h2>Early voting centres</h2>
  <p>About half of all 2026 votes were cast at early voting centres (EVCs). They are drawn exactly like election-day booths. 2022 data cannot support a like-for-like comparison: it itemised only each district's own EVCs, lumped votes from other districts' EVCs into one row, and gave no EVC-level 2CP at all. So, unless a 2026 EVC is at the same venue as a 2022 EVC, each 2026 EVC is compared with <strong>the district's combined 2022 early vote</strong>. Tooltips and tables label these “vs 2022 early votes in district”. For 2PP the comparison is always with the district's 2022 early-vote 2CP.</p>
  <p>EVCs take votes for several districts, so the same centre can appear in more than one district with different results. Each district's votes get their own arrow at the centre's location. Mobile EVCs (hospitals, aged care) have no fixed location and are not mapped. Postal, absent and other declaration votes are not mapped either, but they are included in every district total.</p>

  <h2>Arrows</h2>
  <p>The default view, “largest swing to any party”, draws one rightward arrow per booth, coloured by the party whose first-preference share rose most since 2022 and as long as that rise. Because One Nation stood in few seats in 2022, it is the largest gainer at most booths; choose a single party to see its gains and losses, or 2PP for Labor v Coalition.</p>
  <p>In the other views, each arrow starts at the voting centre. Direction shows the side the booth swung to (right = Coalition or a gain; left = Labor or a loss), tilted {ARROW.ANGLE_DEG}° upwards. Length is proportional to the size of the swing, capped at {ARROW.CAP} points, and uses the same pixel scale at every zoom level. The cap is higher than the usual 20 points because 2026 swings were unusually large. Stroke width grows gently with the number of formal votes. At statewide zoom there is one arrow per district, at the district's label point.</p>

  <h2>Locations</h2>
  <p>Voting-centre coordinates come from the VEC's 2022 location file where the 2026 venue is at the same address ({int(g.vec_2022)} venues), and otherwise from Vicmap Address: exact address {int(g.address)}, nearest house number on the same road {int(g.street_number)}, road intersection {int(g.intersection)}, approximate middle of street {int(g.street_approx)} (flagged in tooltips). {int(g.unlocated)} venues could not be located and are not drawn, but their votes are in every table.</p>

  <h2>By-elections</h2>
  <p>By-elections since 2022 (Warrandyte and Mulgrave 2023, Prahran and Werribee 2025, Nepean 2026) are noted on those district pages. Swings are always measured against the 2022 general election.</p>

  <h2>Seats</h2>
  <p>No seat had been declared when this data was taken. “Leading” means ahead on the VEC's provisional 2CP count, and the margin is the leader's 2CP share minus 50. These will change as counting finishes. Once the VEC declares a seat, the site shows the declared winner.</p>

  <h2>Automated checks</h2>
  <p>The data build fails if any of these checks fails. Warnings are expected while the count is provisional.</p>
  <ul class="checks">
    {#each checks as c}
      <li><span aria-hidden="true">{c.ok ? '✔' : c.severity === 'error' ? '✘' : '⚠'}</span> {c.name}{#if !c.ok}<br /><span class="small muted">{c.detail}</span>{/if}</li>
    {/each}
  </ul>

  <p><a href={resolve('/districts/')}>All districts as a table</a></p>
</div>

<style>
  .prose { max-width: 760px; }
  .prose li { margin: 4px 0; }
  .checks { list-style: none; padding: 0; }
  .checks li { padding: 4px 0; border-bottom: 1px solid var(--rule); }
</style>
