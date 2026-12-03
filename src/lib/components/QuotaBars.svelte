<script>
  // Horizontal bars in quotas with reference lines at 1, 2, 3 quotas.
  import { scaleLinear } from 'd3-scale';
  import { lcColor, lcLabel } from '#lib/lc.js';
  /** groups: [{ letter, party, code, quotas, votes }] */
  let { groups, limit = 14 } = $props();
  let w = $state(640);
  const M = { l: 200, r: 56, t: 22, b: 10 };
  const rowH = 24;
  const shown = $derived(groups.slice(0, limit));
  const max = $derived(Math.max(3, Math.ceil(Math.max(...groups.map((g) => g.quotas)))));
  const x = $derived(scaleLinear().domain([0, max]).range([M.l, Math.max(M.l + 120, w - M.r)]));
  const H = $derived(M.t + shown.length * rowH + M.b);
</script>

<div bind:clientWidth={w}>
  <svg width={w} height={H} role="img" aria-label="First-preference votes in quotas">
    {#each Array.from({ length: max }, (_, i) => i + 1) as q}
      <line x1={x(q)} x2={x(q)} y1={M.t - 6} y2={H - M.b} stroke={q <= 3 ? '#555' : '#ddd'} stroke-dasharray={q <= 3 ? '' : '3 3'} />
      <text x={x(q)} y={M.t - 9} text-anchor="middle" class="tick">{q} quota{q > 1 ? 's' : ''}</text>
    {/each}
    {#each shown as g, i}
      {@const y = M.t + i * rowH}
      <text x={M.l - 8} y={y + rowH / 2 + 4} text-anchor="end" class="lab">{lcLabel(g.code, g.party).length > 30 ? lcLabel(g.code, g.party).slice(0, 29) + '…' : lcLabel(g.code, g.party)}</text>
      <rect x={M.l} y={y + 4} width={Math.max(2, x(g.quotas) - M.l)} height={rowH - 8} rx="3" fill={lcColor(g)} />
      <text x={x(g.quotas) + 6} y={y + rowH / 2 + 4} class="val">{g.quotas.toFixed(2)}</text>
    {/each}
  </svg>
  {#if groups.length > limit}<p class="small muted">{groups.length - limit} smaller groups not shown (see table).</p>{/if}
</div>

<style>
  .tick { font-size: 11px; fill: var(--ink-2); }
  .lab { font-size: 12.5px; fill: var(--ink); }
  .val { font-size: 12px; fill: var(--ink); font-variant-numeric: tabular-nums; }
</style>
