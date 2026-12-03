<script>
  import { ARROW, arrowLength } from '#lib/arrows.js';
  import { COLORS, label } from '#lib/parties.js';

  let { metric, view, naCount = 0, mobile = false } = $props();
  const maxLen = $derived(mobile ? ARROW.MAX_LEN_MOBILE : ARROW.MAX_LEN);
  const ang = (ARROW.ANGLE_DEG * Math.PI) / 180;
  const samples = [5, ARROW.CAP / 2, ARROW.CAP];
  const pos = $derived(metric === '2pp' ? { c: COLORS.COAL, t: 'Swing to Coalition' } : { c: COLORS[metric] ?? '#444', t: `${label(metric)} gain` });
  const neg = $derived(metric === '2pp' ? { c: COLORS.ALP, t: 'Swing to Labor' } : { c: COLORS[metric] ?? '#444', t: `${label(metric)} loss`, a: ARROW.LOSS_ALPHA });
  const partyKeys = ['ALP', 'LIB', 'NAT', 'GRN', 'VS', 'ONP', 'IND', 'OTH'];

  function arrowPath(len, dir) {
    const x2 = 30 + dir * len * Math.cos(ang), y2 = 30 - len * Math.sin(ang);
    return { x2, y2 };
  }
</script>

<div class="legend" aria-label="Legend">
  {#if metric === 'top'}
    <div class="row small">Each arrow points right and is coloured by the party whose first-preference share rose most since 2022; its length is that rise.</div>
    <ul class="parties small">
      {#each partyKeys as k}<li><span class="sw" style="background:{COLORS[k]}"></span>{label(k)}</li>{/each}
    </ul>
  {:else}
    <div class="dirs">
      <span class="dir"><svg width="34" height="18" aria-hidden="true"><line x1="30" y1="15" x2="8" y2="3" stroke={neg.c} stroke-opacity={neg.a ?? 1} stroke-width="2.6" stroke-linecap="round" /><path d="M8 3 l6 0.5 l-3 4.5z" fill={neg.c} fill-opacity={neg.a ?? 1} /></svg>{neg.t}</span>
      <span class="dir"><svg width="34" height="18" aria-hidden="true"><line x1="4" y1="15" x2="26" y2="3" stroke={pos.c} stroke-width="2.6" stroke-linecap="round" /><path d="M26 3 l-6 0.5 l3 4.5z" fill={pos.c} /></svg>{pos.t}</span>
    </div>
  {/if}
  <div class="scale" aria-label="Arrow length scale">
    {#each samples as s}
      {@const a = arrowPath(arrowLength(s, maxLen), 1)}
      <span class="sample">
        <svg width={Math.ceil(a.x2) - 22} height="34" viewBox="26 0 {Math.ceil(a.x2) - 22} 34" aria-hidden="true"><line x1="30" y1="30" x2={a.x2} y2={a.y2} stroke="#444" stroke-width="2" stroke-linecap="round" /></svg>
        <span>{s}{s === ARROW.CAP ? '+' : ''} pts</span>
      </span>
    {/each}
  </div>
  <div class="row small"><span class="dot"></span><span>Dot = the 2026 booth, coloured by the party leading on first preferences. A dot with no arrow has no 2022 comparison (new booth in 2026) or no swing for this metric.</span></div>
  {#if view !== 'district'}<div class="row small muted">Thicker arrows = more formal votes. Early voting centres are drawn like booths.</div>{/if}
  {#if metric === '2pp' && naCount}
    <div class="row small muted">2PP is not available in {naCount} districts where the contest is not Labor v Coalition; their booths show as dots. Use “Largest swing to any party” or a party's primary vote to see swings there.</div>
  {/if}
</div>

<style>
  .legend { font-size: 0.8rem; display: grid; gap: 6px; }
  .dirs { display: flex; gap: 12px; flex-wrap: wrap; }
  .dir { display: inline-flex; align-items: center; gap: 4px; }
  .scale { display: flex; align-items: flex-end; gap: 10px; }
  .sample { display: inline-flex; flex-direction: column; align-items: flex-start; font-variant-numeric: tabular-nums; color: var(--ink-2); }
  .row { display: flex; align-items: flex-start; gap: 6px; }
  .dot { width: 8px; height: 8px; border-radius: 50%; background: #1c4f9c; border: 1.5px solid #fff; box-shadow: 0 0 0 1px #888; display: inline-block; flex: none; margin-top: 4px; }
  .parties { list-style: none; margin: 0; padding: 0; display: flex; flex-wrap: wrap; gap: 2px 10px; }
  .sw { display: inline-block; width: 10px; height: 10px; border-radius: 2px; margin-right: 4px; }
</style>
