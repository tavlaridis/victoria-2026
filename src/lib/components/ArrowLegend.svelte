<script>
  import { ARROW, arrowLength } from '#lib/arrows.js';
  import { COLORS, label } from '#lib/parties.js';

  let { metric, view, naCount = 0, mobile = false } = $props();
  const maxLen = $derived(mobile ? ARROW.MAX_LEN_MOBILE : ARROW.MAX_LEN);
  const ang = (ARROW.ANGLE_DEG * Math.PI) / 180;
  const samples = [5, ARROW.CAP / 2, ARROW.CAP];
  const pos = $derived(metric === '2pp' ? { c: COLORS.COAL, t: 'Swing to Coalition' } : { c: COLORS[metric], t: `${label(metric)} gain` });
  const neg = $derived(metric === '2pp' ? { c: COLORS.ALP, t: 'Swing to Labor' } : { c: COLORS[metric], t: `${label(metric)} loss`, a: ARROW.LOSS_ALPHA });

  function arrowPath(len, dir) {
    const x2 = 30 + dir * len * Math.cos(ang), y2 = 30 - len * Math.sin(ang);
    return { x2, y2 };
  }
</script>

<div class="legend" aria-label="Legend">
  <div class="dirs">
    <span class="dir"><svg width="34" height="18" aria-hidden="true"><line x1="30" y1="15" x2="8" y2="3" stroke={neg.c} stroke-opacity={neg.a ?? 1} stroke-width="2.6" stroke-linecap="round" /><path d="M8 3 l6 0.5 l-3 4.5z" fill={neg.c} fill-opacity={neg.a ?? 1} /></svg>{neg.t}</span>
    <span class="dir"><svg width="34" height="18" aria-hidden="true"><line x1="4" y1="15" x2="26" y2="3" stroke={pos.c} stroke-width="2.6" stroke-linecap="round" /><path d="M26 3 l-6 0.5 l3 4.5z" fill={pos.c} /></svg>{pos.t}</span>
  </div>
  <div class="scale" aria-label="Arrow length scale">
    {#each samples as s}
      {@const a = arrowPath(arrowLength(s, maxLen), 1)}
      <span class="sample">
        <svg width={Math.ceil(a.x2) - 22} height="34" viewBox="26 0 {Math.ceil(a.x2) - 22} 34" aria-hidden="true"><line x1="30" y1="30" x2={a.x2} y2={a.y2} stroke="#444" stroke-width="2" stroke-linecap="round" /></svg>
        <span>{s}{s === ARROW.CAP ? '+' : ''} pts</span>
      </span>
    {/each}
  </div>
  {#if view !== 'district'}
    <div class="row small"><span class="dot"></span>New booth — no 2022 comparison</div>
    <div class="row small muted">Thicker arrows = more formal votes. Early voting centres are drawn like booths.</div>
  {/if}
  {#if metric === '2pp' && naCount}
    <div class="row small muted">2PP is not available in {naCount} districts where the contest is not Labor v Coalition. Switch to a party's primary vote to see swings there.</div>
  {/if}
</div>

<style>
  .legend { font-size: 0.8rem; display: grid; gap: 6px; }
  .dirs { display: flex; gap: 12px; flex-wrap: wrap; }
  .dir { display: inline-flex; align-items: center; gap: 4px; }
  .scale { display: flex; align-items: flex-end; gap: 10px; }
  .sample { display: inline-flex; flex-direction: column; align-items: flex-start; font-variant-numeric: tabular-nums; color: var(--ink-2); }
  .row { display: flex; align-items: center; gap: 6px; }
  .dot { width: 7px; height: 7px; border-radius: 50%; background: #7a7a7a; display: inline-block; }
</style>
