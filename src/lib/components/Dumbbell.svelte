<script>
  // 2022 -> 2026 change per party: hollow dot (2022) to filled dot (2026). One x-axis (% of formal vote).
  import { scaleLinear } from 'd3-scale';
  import { COLORS, LONG_LABELS } from '#lib/parties.js';
  import { pct, pts } from '#lib/format.js';
  /** rows: [{ k, a (2022), b (2026) }] */
  let { rows } = $props();
  let w = $state(640);
  const M = { l: 190, r: 70, t: 22, b: 26 };
  const rowH = 30;
  const max = $derived(Math.ceil(Math.max(...rows.flatMap((r) => [r.a, r.b])) / 10) * 10);
  const x = $derived(scaleLinear().domain([0, max]).range([M.l, Math.max(M.l + 100, w - M.r)]));
  const H = $derived(M.t + rows.length * rowH + M.b);
  let hover = $state(null);
</script>

<div class="dumbbell" bind:clientWidth={w}>
  <svg width={w} height={H} role="img" aria-label="Primary vote by party, 2022 and 2026">
    {#each x.ticks(5) as t}
      <line x1={x(t)} x2={x(t)} y1={M.t - 6} y2={H - M.b} stroke="#e6e6e3" />
      <text x={x(t)} y={H - 8} text-anchor="middle" class="tick">{t}%</text>
    {/each}
    <text x={M.l} y={12} class="tick">○ 2022 &nbsp; ● 2026</text>
    {#each rows as r, i}
      {@const y = M.t + i * rowH + rowH / 2}
      <g onmouseenter={() => (hover = i)} onmouseleave={() => (hover = null)} role="presentation">
        <rect x="0" y={y - rowH / 2} width={w} height={rowH} fill={hover === i ? '#f6f6f4' : 'transparent'} />
        <text x={M.l - 10} y={y + 4} text-anchor="end" class="lab">{LONG_LABELS[r.k]}</text>
        <line x1={x(r.a)} x2={x(r.b)} y1={y} y2={y} stroke={COLORS[r.k]} stroke-width="2" />
        <circle cx={x(r.a)} cy={y} r="5" fill="#fff" stroke={COLORS[r.k]} stroke-width="2" />
        <circle cx={x(r.b)} cy={y} r="6" fill={COLORS[r.k]} stroke="#fff" stroke-width="2" />
        <!-- value label sits beside the 2026 dot, on the side away from the 2022 dot -->
        <text x={r.b >= r.a ? x(r.b) + 12 : x(r.b) - 12} y={y + 4} text-anchor={r.b >= r.a ? 'start' : 'end'} class="val">{pct(r.b)} <tspan class="chg">({pts(r.b - r.a)})</tspan></text>
      </g>
    {/each}
  </svg>
</div>

<style>
  .dumbbell { width: 100%; }
  .tick { font-size: 11px; fill: var(--ink-3); }
  .lab { font-size: 13px; fill: var(--ink); }
  .val { font-size: 12px; fill: var(--ink); font-variant-numeric: tabular-nums; }
  .chg { fill: var(--ink-2); }
</style>
