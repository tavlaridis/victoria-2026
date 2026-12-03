<script>
  import { resolve } from '$app/paths';
  import { median } from 'd3-array';
  import SeatBars from '#lib/components/SeatBars.svelte';
  import Dumbbell from '#lib/components/Dumbbell.svelte';
  import Beeswarm from '#lib/components/Beeswarm.svelte';
  import { COLORS, LONG_LABELS, METRICS, label } from '#lib/parties.js';
  import { int, pct, pts, tppWords } from '#lib/format.js';

  let { data } = $props();
  const s = $derived(data.state);
  const order = ['ALP', 'COAL', 'LIB', 'NAT', 'GRN', 'ONP', 'IND', 'OTH'];
  const prim = $derived(order.map((k) => ({ k, a: s.primaries.y2022.pct[k], b: s.primaries.y2026.pct[k] })).sort((x, y) => y.b - x.b));
  const tppSeats = $derived(s.districts.filter((d) => d.tpp));
  const medTpp = $derived(median(tppSeats, (d) => d.tpp.swing));
  let metric = $state('2pp');
  const bee = $derived(
    s.districts
      .map((d) => ({ slug: d.slug, name: d.name, leader: d.leader, v: metric === '2pp' ? d.tpp?.swing : d.swing?.[metric] }))
      .filter((d) => d.v != null)
  );
  const changed = $derived([...s.changed].sort((a, b) => a.name.localeCompare(b.name)));
  const marginOf = (slug) => s.districts.find((d) => d.slug === slug)?.margin;
</script>

<svelte:head><title>Overview — Victorian state election 2026</title></svelte:head>

<div class="page">
  <h1>2026 Victorian state election: overview</h1>
  <p class="lede">
    Results compared with the 2022 general election. The count is provisional: no seat had been declared when this data was taken, so “leading” means
    ahead on the VEC's provisional two-candidate-preferred count.
  </p>

  <h2>Seats</h2>
  <SeatBars
    total={88}
    majority={45}
    rows={[
      { label: '2022 elected', seats: s.seats.y2022 },
      { label: '2026 leading', note: '(provisional)', seats: s.seats.leading2026 }
    ]}
  />
  <p class="small muted">“Undetermined” is the {s.seats.leading2026.undetermined ?? 0} seats where the VEC has not published a two-candidate count (three-candidate counts, or a withdrawn 2CP).</p>

  <h2>Statewide primary vote</h2>
  <Dumbbell rows={prim} />
  <div class="table-wrap">
    <table>
      <caption class="visually-hidden">Statewide primary vote, 2026 and 2022</caption>
      <thead><tr><th>Party</th><th class="num">2026 votes</th><th class="num">2026 %</th><th class="num">2022 %</th><th class="num">Swing</th></tr></thead>
      <tbody>
        {#each prim as r}
          <tr><td><span class="swatch" style="background:{COLORS[r.k]}"></span>{LONG_LABELS[r.k]}</td><td class="num">{int(s.primaries.y2026.votes[r.k])}</td><td class="num">{pct(r.b, 2)}</td><td class="num">{pct(r.a, 2)}</td><td class="num">{pts(s.primaries.swing[r.k], 2)}</td></tr>
        {/each}
      </tbody>
    </table>
  </div>
  <p class="small muted">
    Sum of the 88 district totals: {int(s.primaries.y2026.formal)} formal votes counted (2026, provisional) and {int(s.primaries.y2022.formal)} (2022; Narracan from the 2023 supplementary election).
    The VEC's own statewide panel ({int(s.vec_state_page.formal)} formal) lags the district pages while rechecking is under way.
  </p>

  <h2>Two-party preferred</h2>
  <p>
    The VEC has not published a statewide Labor v Coalition two-party-preferred figure for 2026, and this site does not estimate one.
    In 2022 the Coalition's statewide 2PP was {pct(s.tpp.y2022.coal_pct)}.
    In the <strong>{tppSeats.length}</strong> districts where the 2026 two-candidate contest is Labor v Coalition, the median district swing is
    <strong>{tppWords(medTpp)}</strong>. The other {88 - tppSeats.length} districts have a different final pair, so no 2PP exists for them.
  </p>

  <h2>Distribution of district swings</h2>
  <label class="small">Metric
    <select bind:value={metric}>
      <option value="2pp">2PP (Labor v Coalition)</option>
      {#each METRICS.filter((m) => m !== '2pp') as m}<option value={m}>{LONG_LABELS[m]} primary</option>{/each}
    </select>
  </label>
  <Beeswarm
    items={bee}
    axisLabel={metric === '2pp' ? `District 2PP swing, percentage points (${bee.length} districts with a Labor v Coalition contest)` : `District ${LONG_LABELS[metric]} primary-vote swing, percentage points`}
    negLabel={metric === '2pp' ? '← to Labor' : '← loss'}
    posLabel={metric === '2pp' ? 'to Coalition →' : 'gain →'}
  />

  <h2>Seats changing hands (provisional)</h2>
  <p class="small muted">{changed.length} districts where the party leading in 2026 differs from the party elected in 2022.</p>
  <div class="table-wrap">
    <table>
      <thead><tr><th>District</th><th>2022</th><th>2026 leading</th><th class="num">Margin</th></tr></thead>
      <tbody>
        {#each changed as c}
          <tr>
            <td><a href={resolve('/district/[slug]', { slug: c.slug })}>{c.name}</a></td>
            <td><span class="swatch" style="background:{COLORS[c.from]}"></span>{label(c.from)}</td>
            <td><span class="swatch" style="background:{COLORS[c.to]}"></span>{label(c.to)}</td>
            <td class="num">{pts(marginOf(c.slug))}</td>
          </tr>
        {/each}
      </tbody>
    </table>
  </div>
</div>

<style>
  select { margin-left: 6px; padding: 3px 6px; }
</style>
