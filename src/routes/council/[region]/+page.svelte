<script>
  import { resolve } from '$app/paths';
  import QuotaBars from '#lib/components/QuotaBars.svelte';
  import CountStepper from '#lib/components/CountStepper.svelte';
  import { COLORS } from '#lib/parties.js';
  import { lcColor, lcLabel } from '#lib/lc.js';
  import { int, pct, pts, personName } from '#lib/format.js';

  let { data } = $props();
  const r = $derived(data.r);
  const y = $derived(r.y2026 ?? r.y2022);
  const prev = $derived(r.y2026 ? r.y2022 : null);
  const prevGroup = (g) => prev?.groups.find((p) => p.key === g.key) ?? null;
  const candInfo = $derived(new Map(y.groups.flatMap((g) => g.candidates.map((c) => [c.name, { party: lcLabel(g.code, g.party), color: lcColor(g) }]))));
  const seatNote = (k) => {
    const n = (y.projected ?? []).filter((m) => m.code === k);
    if (!n.length) return y.in_doubt ? 'None projected' : 'None';
    return n.map((m) => (m.status === 'likely' ? 'Likely' : 'Won') + ': ' + m.name).join(', ');
  };
  const minor = $derived(['GRN', 'VS'].map((k) => ({ k, now: y.groups.find((g) => g.key === k) ?? null, was: prev?.groups.find((g) => g.key === k) ?? null })));
</script>

<svelte:head><title>{r.name} — Legislative Council</title></svelte:head>

<div class="page">
  <p class="small"><a href={resolve('/council/')}>← Upper house</a></p>
  <h1>{r.name}</h1>

  {#if y.provisional}
    <p class="note warn">
      <strong>Provisional.</strong> About {y.counted_pct_of_enrolment}% of enrolled voters had been counted when the {y.source === 'abc' ? 'ABC' : 'VEC'} page was last updated ({y.last_updated}).
      Early and postal votes are not evenly spread through the count, so these shares will move. The VEC has not yet published the distribution of preferences or the elected members.
      Declaration is due 16–18 December 2026.{#if y.source === 'abc'}{' '}Source: <a href={y.abc_url}>ABC News results</a>. “Won” and “likely” are the ABC's projections, not official results.{/if}
    </p>
  {/if}
  <p class="lede">
    {y.year}: {int(y.formal)} formal votes counted, {int(y.informal)} informal. Quota {int(y.quota)}{y.provisional ? ' (on the votes counted so far)' : ''}.
    {#if y.atl != null}Above the line {pct((100 * y.atl) / y.formal)}, below the line {pct((100 * y.btl) / y.formal)}.{/if}
  </p>

  <h2>Greens and Victorian Socialists</h2>
  <div class="table-wrap">
    <table>
      <thead><tr><th>Group</th><th class="num">{y.year} votes</th><th class="num">%</th><th class="num">Quotas</th>{#if prev}<th class="num">2022 %</th><th class="num">Change</th>{/if}{#if y.atl != null}<th class="num">Above the line</th><th class="num">Below the line</th>{/if}{#if y.projected}<th>Seat</th>{/if}</tr></thead>
      <tbody>
        {#each minor as m}
          <tr>
            <td><span class="swatch" style="background:{COLORS[m.k]}"></span>{m.k === 'GRN' ? 'The Greens' : 'Victorian Socialists'}</td>
            {#if m.now}
              <td class="num">{int(m.now.votes)}</td><td class="num">{pct(m.now.pct, 2)}</td><td class="num">{m.now.quotas.toFixed(2)}</td>
              {#if prev}<td class="num">{m.was ? pct(m.was.pct, 2) : 'did not stand'}</td><td class="num">{m.was ? pts(m.now.pct - m.was.pct, 2) : '—'}</td>{/if}
              {#if y.atl != null}<td class="num">{int(m.now.atl)}</td><td class="num">{int(m.now.btl)}</td>{/if}
              {#if y.projected}<td>{seatNote(m.k)}</td>{/if}
            {:else}
              <td colspan={prev ? 7 : 5} class="muted">Did not stand a ticket in this region.</td>
            {/if}
          </tr>
        {/each}
      </tbody>
    </table>
  </div>

  <h2>Elected members{y.provisional ? '' : ` (${y.year})`}</h2>
  {#if y.provisional}
    {#if y.projected}
      <ol class="elected">
        {#each y.projected as e}
          <li><span class="swatch" style="background:{lcColor(e)}"></span><strong>{e.name}</strong> — {lcLabel(e.code, e.party)} <span class="chip" class:warn={e.status === 'likely'}>{e.status === 'won' ? e.label : 'Likely'}</span></li>
        {/each}
        {#if y.in_doubt}<li class="muted">{y.in_doubt} {y.in_doubt === 1 ? 'seat' : 'seats'} still in doubt, to be decided on preferences</li>{/if}
      </ol>
      <p class="small muted">Projected by the ABC, not declared. Order is the ABC's listing, not order of election.</p>
    {:else}
      <p class="muted">Not yet determined. The VEC distributes preferences by computer once all votes are counted, and has not yet published the result.</p>
    {/if}
    <details>
      <summary>2022 members, for reference</summary>
      <ol class="elected">
        {#each prev?.elected ?? [] as e}
          <li><span class="swatch" style="background:{lcColor(e)}"></span><strong>{personName(e.name)}</strong> — {lcLabel(e.code, e.party)}</li>
        {/each}
      </ol>
    </details>
  {:else if y.elected.length}
    <ol class="elected">
      {#each y.elected as e}
        <li><span class="swatch" style="background:{lcColor(e)}"></span><strong>{personName(e.name)}</strong> — {lcLabel(e.code, e.party)} <span class="muted small">(elected at count {e.count})</span></li>
      {/each}
    </ol>
  {:else}
    <p class="muted">Full distribution pending.</p>
  {/if}

  <h2>First preferences in quotas</h2>
  <QuotaBars groups={y.groups} />

  <h2>First preferences by group</h2>
  <div class="table-wrap">
    <table>
      <thead><tr><th>Group</th><th>Party</th><th class="num">Votes</th><th class="num">%</th><th class="num">Quotas</th>{#if prev}<th class="num">Change</th>{/if}{#if y.atl != null}<th class="num">ATL</th><th class="num">BTL</th>{/if}{#if y.projected}<th class="num">Seats (ABC)</th>{/if}</tr></thead>
      <tbody>
        {#each y.groups as g}
          {@const p = prevGroup(g)}
          <tr class:hi={g.key === 'GRN' || g.key === 'VS'}>
            <td>{g.letter}</td>
            <td><span class="swatch" style="background:{lcColor(g)}"></span>{lcLabel(g.code, g.party)}</td>
            <td class="num">{int(g.votes)}</td>
            <td class="num">{pct(g.pct, 2)}</td>
            <td class="num">{g.quotas.toFixed(2)}</td>
            {#if prev}<td class="num">{p ? pts(g.pct - p.pct, 2) : 'new'}</td>{/if}
            {#if y.atl != null}<td class="num">{int(g.atl)}</td>
            <td class="num">{int(g.btl)}</td>{/if}
            {#if y.projected}<td class="num">{g.abc_seats || ""}</td>{/if}
          </tr>
        {/each}
      </tbody>
    </table>
  </div>
  {#if prev}<p class="small muted">Change is against the 2022 share for the same party (matched by name; “new” = no group under that name in 2022). 2022 ticket names differ in places (“Australian Greens”, “Australian Labor Party - Victorian Branch”).</p>{/if}

  <h2>Distribution of preferences</h2>
  {#if y.steps}
    <CountStepper steps={y.steps} quota={y.quota} {candInfo} />
  {:else}
    <p class="muted">Full distribution pending: the VEC has not published the count sheets for 2026.</p>
  {/if}

  {#if prev}
    <p class="note small">In 2022, above-the-line votes followed the group voting ticket lodged by the group. Group voting tickets were abolished for 2026: above-the-line votes now follow only the voter's own preferences, so 2022 and 2026 preference flows are not comparable.</p>
  {/if}
</div>

<style>
  .elected { padding-left: 1.4em; }
  .elected li { margin: 4px 0; }
  tr.hi td { background: var(--surface-2); }
  details { margin-top: 6px; }
  summary { cursor: pointer; font-size: 0.9rem; }
</style>
