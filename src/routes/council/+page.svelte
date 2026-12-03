<script>
  import { resolve } from '$app/paths';
  import Chamber from '#lib/components/Chamber.svelte';
  import { lcColor, seatLabel, seatCode } from '#lib/lc.js';
  import { pct, pts } from '#lib/format.js';

  let { data } = $props();
  const lc = $derived(data.state.lc);
  const all22 = $derived(lc.flatMap((r) => r.elected2022));
  const proj = $derived(lc.flatMap((r) => r.projected2026));
  const inDoubt = $derived(lc.reduce((a, r) => a + (r.in_doubt2026 ?? 0), 0));
  const has26 = $derived(lc.some((r) => r.has2026));
  const chamber26 = $derived(proj.map((m) => ({ code: seatCode(m), party: m.party, likely: m.status === 'likely' })));
  const labels = $derived([...new Map([...all22, ...proj].map((m) => [seatLabel(m), seatCode(m)])).entries()].map(([label, code]) => ({ label, code })));
  const n = (list, label, status = null) => list.filter((m) => seatLabel(m) === label && (status == null || m.status === status)).length;
  const sorted = $derived([...labels].sort((a, b) => n(proj, b.label) + n(all22, b.label) / 100 - (n(proj, a.label) + n(all22, a.label) / 100)));
  const regionShort = (r) => r.name.replace(' Region', '').replace('Metropolitan', 'Metro');
  const counted = $derived(lc.map((r) => r.counted_pct_of_enrolment).filter((x) => x != null));
  const seatsOf = (r, code) => r.projected2026.filter((m) => seatCode(m) === code).length;
</script>

<svelte:head><title>Upper house — Victorian state election 2026</title></svelte:head>

<div class="page">
  <h1>Legislative Council</h1>
  <p class="lede">Eight regions each elect five members by proportional representation (40 seats). The quota in each region is floor(formal votes ÷ 6) + 1.</p>

  {#if has26}
    <p class="note warn">
      <strong>Provisional, and projected rather than declared.</strong> 2026 figures are from the <a href="https://www.abc.net.au/news/elections/vic/2026/guide/lc-results">ABC News results pages</a>
      with {Math.min(...counted)}–{Math.max(...counted)}% of enrolled voters counted (ABC pages updated {lc[0].last_updated}). “Won” and “likely” are the <strong>ABC's projections</strong>, not official results:
      the VEC distributes preferences by computer once all votes are in, and plans to declare all eight regions between 16 and 18 December 2026.
    </p>
  {/if}

  <div class="explainer">
    <h2>What changed in 2026</h2>
    <p>Group voting tickets were abolished for 2026. Above-the-line votes now follow only the voter's own preferences: voters number at least five groups above the line (or at least five candidates below it), and a vote exhausts when its marked preferences run out.</p>
    <p class="small muted">Source: VEC, “How votes are counted”, 2026 state election. The method used to transfer surpluses in 2026 will be described here from the VEC's 2026 count sheets once they are published.</p>
  </div>

  <div class="grid-2 chambers">
    <Chamber members={all22.map((m) => ({ code: seatCode(m), party: m.party }))} title="2022 (elected)" />
    <Chamber members={chamber26} title="2026 (ABC projection)" />
  </div>
  <p class="small muted">2026: solid = won, faded with a dashed ring = likely, hollow = {inDoubt} seats still in doubt (to be decided on preferences).</p>

  <h2>Projected seats by party</h2>
  <div class="table-wrap">
    <table>
      <thead><tr><th>Party</th><th class="num">2022 elected</th><th class="num">2026 won</th><th class="num">2026 likely</th><th class="num">2026 total</th></tr></thead>
      <tbody>
        {#each sorted as p}
          <tr>
            <td><span class="swatch" style="background:{lcColor({ code: p.code })}"></span>{p.label}</td>
            <td class="num">{n(all22, p.label) || ''}</td>
            <td class="num">{n(proj, p.label, 'won') || ''}</td>
            <td class="num">{n(proj, p.label, 'likely') || ''}</td>
            <td class="num"><strong>{n(proj, p.label) || ''}</strong></td>
          </tr>
        {/each}
        <tr><td class="muted">In doubt</td><td></td><td></td><td></td><td class="num"><strong>{inDoubt}</strong></td></tr>
      </tbody>
    </table>
  </div>

  <h2>Greens and Victorian Socialists</h2>
  <div class="table-wrap">
    <table>
      <thead>
        <tr><th rowspan="2">Region</th><th colspan="4" class="grp">The Greens</th><th colspan="4" class="grp">Victorian Socialists</th></tr>
        <tr><th class="num">2026 %</th><th class="num">Quotas</th><th class="num">vs 2022</th><th class="num">Seats</th><th class="num">2026 %</th><th class="num">Quotas</th><th class="num">vs 2022</th><th class="num">Seats</th></tr>
      </thead>
      <tbody>
        {#each lc as r}
          <tr>
            <td><a href={resolve('/council/[region]', { region: r.slug })}>{regionShort(r)}</a></td>
            {#each ['GRN', 'VS'] as k}
              {@const m = r.minor[k]}
              <td class="num">{m.y2026 ? pct(m.y2026.pct, 2) : '—'}</td>
              <td class="num">{m.y2026 ? m.y2026.quotas.toFixed(2) : '—'}</td>
              <td class="num">{m.y2026 && m.y2022 ? pts(m.y2026.pct - m.y2022.pct, 2) : m.y2026 ? 'new' : ''}</td>
              <td class="num">{seatsOf(r, k) || ''}</td>
            {/each}
          </tr>
        {/each}
      </tbody>
    </table>
  </div>
  <p class="small muted">Shares are of the votes counted so far. “Quotas” = votes ÷ quota (quota on votes counted so far). “Seats” = seats the ABC projects as won or likely; a blank means none projected, including seats still in doubt. 2022 figures are the final result.</p>

  <h2>Seats by region</h2>
  <div class="table-wrap">
    <table>
      <thead>
        <tr><th>Party</th>{#each lc as r}<th class="num"><a href={resolve('/council/[region]', { region: r.slug })}>{regionShort(r)}</a></th>{/each}</tr>
      </thead>
      <tbody>
        {#each sorted as p}
          <tr>
            <td><span class="swatch" style="background:{lcColor({ code: p.code })}"></span>{p.label}</td>
            {#each lc as r}
              <td class="num">{r.elected2022.filter((m) => seatLabel(m) === p.label).length || ''}<span class="muted"> / {r.projected2026.filter((m) => seatLabel(m) === p.label).length || ''}</span></td>
            {/each}
          </tr>
        {/each}
        <tr><td class="muted">In doubt</td>{#each lc as r}<td class="num"><span class="muted">/ </span>{r.in_doubt2026 || ''}</td>{/each}</tr>
      </tbody>
    </table>
  </div>
  <p class="small muted">Cells show 2022 elected / 2026 projected (won + likely). Liberal and Nationals are combined: the VEC's 2022 files list joint tickets in some regions, the ABC's 2026 pages list each member's party.</p>
</div>

<style>
  .chambers { margin: 20px 0 4px; align-items: end; }
  .explainer { border: 1px solid var(--rule); border-radius: 8px; padding: 4px 16px 8px; margin: 16px 0; background: var(--surface-2); }
  .explainer h2 { font-size: 1rem; margin-top: 0.8em; }
  th a { color: inherit; }
  th.grp { text-align: center; border-bottom: 1px solid var(--rule); }
  td:first-child { white-space: nowrap; }
  table { font-size: 0.84rem; }
</style>
