<script>
  // District swing distribution: one dot per district, dodged vertically, coloured by 2026 leader.
  import { scaleLinear } from 'd3-scale';
  import { extent } from 'd3-array';
  import { COLORS, label } from '#lib/parties.js';
  import { pts } from '#lib/format.js';
  import { resolve } from '$app/paths';
  /** items: [{ slug, name, v, leader }]; axisLabel: text; negLabel/posLabel for the ends */
  let { items, axisLabel, negLabel = '', posLabel = '' } = $props();
  let w = $state(640);
  const R = 5.5;
  const M = { l: 16, r: 16, t: 28, b: 40 };
  const dom = $derived.by(() => {
    const [a, b] = extent(items, (d) => d.v);
    const m = Math.max(Math.abs(a ?? 0), Math.abs(b ?? 0), 5);
    return (a ?? 0) < 0 && (b ?? 0) > 0 ? [-m, m] : [Math.min(0, a ?? 0), Math.max(0, b ?? 0)];
  });
  const x = $derived(scaleLinear().domain(dom).nice().range([M.l, w - M.r]));
  // simple dodge: place each dot at the lowest free row
  const placed = $derived.by(() => {
    const out = [];
    for (const d of [...items].sort((a, b) => a.v - b.v)) {
      const cx = x(d.v);
      let row = 0;
      while (out.some((p) => p.row === row && Math.abs(p.cx - cx) < R * 2 + 1)) row++;
      out.push({ ...d, cx, row });
    }
    return out;
  });
  const rows = $derived(Math.max(1, ...placed.map((p) => p.row + 1)));
  const H = $derived(M.t + rows * (R * 2 + 1) + M.b);
  let hover = $state(null);
</script>

<div class="bee" bind:clientWidth={w}>
  <svg width={w} height={H} role="img" aria-label="{axisLabel}: {items.length} districts">
    {#each x.ticks(8) as t}
      <line x1={x(t)} x2={x(t)} y1={M.t - 8} y2={H - M.b + 6} stroke={t === 0 ? '#999' : '#ececea'} />
      <text x={x(t)} y={H - M.b + 20} text-anchor="middle" class="tick">{t > 0 ? '+' : ''}{t}</text>
    {/each}
    <text x={x(dom[0])} y={H - 4} class="tick">{negLabel}</text>
    <text x={x(dom[1])} y={H - 4} text-anchor="end" class="tick">{posLabel}</text>
    {#each placed as p}
      <a href={resolve('/district/[slug]', { slug: p.slug })} aria-label="{p.name}: {pts(p.v)}">
        <circle cx={p.cx} cy={H - M.b - R - p.row * (R * 2 + 1)} r={R} fill={COLORS[p.leader ?? 'undetermined']} stroke={hover?.slug === p.slug ? '#111' : '#fff'} stroke-width="1.5"
          onmouseenter={() => (hover = p)} onmouseleave={() => (hover = null)} role="presentation" />
      </a>
    {/each}
  </svg>
  {#if hover}
    <div class="tooltip" style="left:{Math.min(hover.cx + 10, w - 220)}px; top:{H - M.b - hover.row * (R * 2 + 1) - 70}px">
      <h4>{hover.name}</h4>
      <div>{pts(hover.v)} pts · {label(hover.leader)} {hover.leader ? 'leading' : ''}</div>
    </div>
  {/if}
  <p class="small muted">{axisLabel}. Each dot is a district, coloured by the party leading in 2026 (provisional). Select a dot for the district page.</p>
</div>

<style>
  .bee { position: relative; width: 100%; }
  .tick { font-size: 11px; fill: var(--ink-3); }
</style>
