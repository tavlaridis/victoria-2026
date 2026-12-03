<script>
  import { resolve } from '$app/paths';
  import Chamber from '#lib/components/Chamber.svelte';
  import { COLORS } from '#lib/parties.js';
  import { lcColor, lcLabel, seatsByParty } from '#lib/lc.js';

  let { data } = $props();
  const lc = $derived(data.state.lc);
  const all22 = $derived(lc.flatMap((r) => r.elected2022));
  const all26 = $derived(lc.flatMap((r) => r.elected2026));
  const parties = $derived(seatsByParty(all22.length ? [...all22, ...all26] : all26).map((p) => p.party));
  const count = (members, party) => members.filter((e) => lcLabel(e.code, e.party) === party).length;
  const has26 = $derived(lc.some((r) => r.has2026));
</script>

<svelte:head><title>Upper house — Victorian state election 2026</title></svelte:head>

<div class="page">
  <h1>Legislative Council</h1>
  <p class="lede">Eight regions each elect five members by proportional representation (40 seats). The quota in each region is floor(formal votes ÷ 6) + 1.</p>

  {#if !has26}
    <p class="note warn">
      <strong>2026 results are not yet published.</strong> The VEC had released no upper-house results or count sheets when this data was taken.
      It plans to declare all eight regions between 16 and 18 December 2026. The 2022 results are shown for reference and the 2026 chamber will fill in when the data is refreshed.
    </p>
  {/if}

  <div class="explainer">
    <h2>What changed in 2026</h2>
    <p>Group voting tickets were abolished for 2026. Above-the-line votes now follow only the voter's own preferences: voters number at least five groups above the line (or at least five candidates below it), and a vote exhausts when its marked preferences run out.</p>
    <p class="small muted">Source: VEC, “How votes are counted”, 2026 state election. The method used to transfer surpluses in 2026 will be described here from the VEC's 2026 count sheets once they are published.</p>
  </div>

  <div class="grid-2 chambers">
    <Chamber members={all22} title="2022 (elected)" />
    <Chamber members={all26} title={has26 ? '2026 (elected)' : '2026 (awaiting VEC)'} />
  </div>

  <h2>Seats by party and region</h2>
  <div class="table-wrap">
    <table>
      <thead>
        <tr><th>Party</th>{#each lc as r}<th class="num"><a href={resolve('/council/[region]', { region: r.slug })}>{r.name.replace(' Region', '').replace('Metropolitan', 'Metro')}</a></th>{/each}<th class="num">Total</th></tr>
      </thead>
      <tbody>
        {#each parties as p}
          {@const code = all22.concat(all26).find((e) => lcLabel(e.code, e.party) === p)?.code}
          <tr>
            <td><span class="swatch" style="background:{lcColor({ code })}"></span>{p}</td>
            {#each lc as r}<td class="num">{count(r.elected2022, p) || ''}{#if has26}<span class="muted"> / {count(r.elected2026, p) || 0}</span>{/if}</td>{/each}
            <td class="num"><strong>{count(all22, p)}</strong>{#if has26}<span class="muted"> / {count(all26, p)}</span>{/if}</td>
          </tr>
        {/each}
      </tbody>
    </table>
  </div>
  <p class="small muted">{has26 ? 'Cells show 2022 / 2026.' : 'Cells show 2022 seats.'} Liberal and Nationals candidates ran on joint tickets in some country regions; those members are shown as a joint ticket because the VEC files list the ticket, not each member's party.</p>
</div>

<style>
  .chambers { margin: 20px 0; align-items: end; }
  .explainer { border: 1px solid var(--rule); border-radius: 8px; padding: 4px 16px 8px; margin: 16px 0; background: var(--surface-2); }
  .explainer h2 { font-size: 1rem; margin-top: 0.8em; }
  th a { color: inherit; }
  td:first-child { white-space: nowrap; }
  table { font-size: 0.84rem; }
</style>
