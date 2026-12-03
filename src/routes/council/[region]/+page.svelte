<script>
  import { resolve } from '$app/paths';
  import QuotaBars from '#lib/components/QuotaBars.svelte';
  import CountStepper from '#lib/components/CountStepper.svelte';
  import { lcColor, lcLabel } from '#lib/lc.js';
  import { int, pct, pts, personName } from '#lib/format.js';

  let { data } = $props();
  const r = $derived(data.r);
  const y = $derived(r.y2026 ?? r.y2022);
  const prev = $derived(r.y2026 ? r.y2022 : null);
  const prevPct = (g) => prev?.groups.find((p) => p.party === g.party)?.pct ?? null;
  const candInfo = $derived(new Map(y.groups.flatMap((g) => g.candidates.map((c) => [c.name, { party: lcLabel(g.code, g.party), color: lcColor(g) }]))));
</script>

<svelte:head><title>{r.name} — Legislative Council</title></svelte:head>

<div class="page">
  <p class="small"><a href={resolve('/council/')}>← Upper house</a></p>
  <h1>{r.name}</h1>
  {#if !r.y2026}
    <p class="note warn"><strong>2026 results are not yet published by the VEC</strong> (declarations are due 16–18 December 2026). Everything below is the <strong>2022</strong> result, for reference.</p>
  {/if}
  <p class="lede">
    {y.year}: {int(y.formal)} formal votes, {int(y.informal)} informal. Quota {int(y.quota)}.
    Above the line {pct((100 * y.atl) / y.formal)}, below the line {pct((100 * y.btl) / y.formal)}.
  </p>

  <h2>Elected members ({y.year})</h2>
  {#if y.elected.length}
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
      <thead><tr><th>Group</th><th>Party</th><th class="num">Votes</th><th class="num">%</th><th class="num">Quotas</th>{#if prev}<th class="num">Change</th>{/if}<th class="num">ATL</th><th class="num">BTL</th></tr></thead>
      <tbody>
        {#each y.groups as g}
          <tr>
            <td>{g.letter}</td>
            <td><span class="swatch" style="background:{lcColor(g)}"></span>{lcLabel(g.code, g.party)}</td>
            <td class="num">{int(g.votes)}</td>
            <td class="num">{pct(g.pct, 2)}</td>
            <td class="num">{g.quotas.toFixed(2)}</td>
            {#if prev}<td class="num">{prevPct(g) != null ? pts(g.pct - prevPct(g), 2) : 'new'}</td>{/if}
            <td class="num">{int(g.atl)}</td>
            <td class="num">{int(g.btl)}</td>
          </tr>
        {/each}
      </tbody>
    </table>
  </div>

  <h2>Distribution of preferences</h2>
  {#if y.steps}
    <CountStepper steps={y.steps} quota={y.quota} {candInfo} />
  {:else}
    <p class="muted">Full distribution pending.</p>
  {/if}

  {#if y.year === 2022}
    <p class="note small">In 2022, above-the-line votes followed the group voting ticket lodged by the group. Group voting tickets were abolished for 2026: above-the-line votes now follow only the voter's own preferences.</p>
  {/if}
</div>

<style>
  .elected { padding-left: 1.4em; }
  .elected li { margin: 4px 0; }
</style>
