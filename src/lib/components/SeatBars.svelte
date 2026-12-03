<script>
  // Segmented horizontal seat bars (one per row), direct-labelled, 2px surface gaps.
  import { COLORS, LABELS, SEAT_ORDER } from '#lib/parties.js';
  /** rows: [{ label, note?, seats: {code: n} }], total: seats in chamber */
  let { rows, total, majority = null } = $props();
  const segs = (seats) => SEAT_ORDER.filter((k) => seats[k]).map((k) => ({ k, n: seats[k] }));
  let hover = $state(null);
</script>

<div class="seatbars">
  {#each rows as r}
    <div class="row">
      <div class="rlabel"><strong>{r.label}</strong>{#if r.note}<span class="small muted"> {r.note}</span>{/if}</div>
      <div class="bar" role="img" aria-label="{r.label}: {segs(r.seats).map((s) => `${LABELS[s.k]} ${s.n}`).join(', ')}">
        {#each segs(r.seats) as s}
          <div class="seg" style="flex:{s.n} 0 0; background:{COLORS[s.k]}" onmouseenter={() => (hover = { r: r.label, ...s })} onmouseleave={() => (hover = null)} role="presentation">
            {#if s.n / total > 0.09}<span class="in" class:dark={s.k === 'undetermined'}>{LABELS[s.k]} {s.n}</span>{:else if s.n / total > 0.025}<span class="in" class:dark={s.k === 'undetermined'}>{s.n}</span>{/if}
          </div>
        {/each}
        {#if majority}<div class="maj" style="left:{(100 * majority) / total}%" aria-hidden="true"></div>{/if}
      </div>
    </div>
  {/each}
  {#if majority}<p class="small muted">Line marks a majority ({majority} of {total} seats).</p>{/if}
  <ul class="legend small" aria-label="Legend">
    {#each SEAT_ORDER.filter((k) => rows.some((r) => r.seats[k])) as k}
      <li><span class="swatch" style="background:{COLORS[k]}"></span>{LABELS[k]}</li>
    {/each}
  </ul>
  {#if hover}<p class="small hoverline" aria-live="polite">{hover.r}: {LABELS[hover.k]} {hover.n} seats</p>{/if}
</div>

<style>
  .row { display: grid; grid-template-columns: 190px 1fr; gap: 12px; align-items: center; margin-bottom: 10px; }
  .bar { position: relative; display: flex; gap: 2px; height: 30px; }
  .seg { display: flex; align-items: center; justify-content: center; min-width: 2px; overflow: hidden; }
  .seg:first-child { border-radius: 4px 0 0 4px; }
  .seg:last-of-type { border-radius: 0 4px 4px 0; }
  .in { color: #fff; font-size: 0.78rem; font-weight: 600; white-space: nowrap; padding: 0 4px; }
  .in.dark { color: var(--ink); }
  .maj { position: absolute; top: -4px; bottom: -4px; width: 2px; background: var(--ink); }
  .legend { list-style: none; padding: 0; margin: 6px 0 0; display: flex; flex-wrap: wrap; gap: 4px 14px; }
  .hoverline { margin: 4px 0 0; }
  @media (max-width: 640px) { .row { grid-template-columns: 1fr; gap: 4px; } }
</style>
