<script>
  // Step through the distribution of preferences: progressive totals of the leading candidates at each count.
  import { scaleLinear } from 'd3-scale';
  import { int, personName } from '#lib/format.js';
  /** steps: [{ n, details, tv, exhausted, elected[], leaders[{name, votes}]}], quota, candParty: Map name->{party,color} */
  let { steps, quota, candInfo } = $props();
  let i = $state(0);
  const step = $derived(steps[i]);
  const electedSoFar = $derived(steps.slice(0, i + 1).flatMap((s) => s.elected));
  let w = $state(600);
  const x = $derived(scaleLinear().domain([0, Math.max(quota * 1.15, ...step.leaders.map((l) => l.votes))]).range([0, Math.max(100, w - 300)]));
  // jump points: counts where someone is elected, plus first and last
  const keyCounts = $derived([0, ...steps.map((s, k) => (s.elected.length ? k : -1)).filter((k) => k > 0), steps.length - 1].filter((v, k, a) => a.indexOf(v) === k));
</script>

<div class="stepper" bind:clientWidth={w}>
  <div class="ctl">
    <button class="btn" onclick={() => (i = Math.max(0, i - 1))} disabled={i === 0} aria-label="Previous count">‹</button>
    <label class="visually-hidden" for="count-slider">Count number</label>
    <input id="count-slider" type="range" min="0" max={steps.length - 1} bind:value={i} />
    <button class="btn" onclick={() => (i = Math.min(steps.length - 1, i + 1))} disabled={i === steps.length - 1} aria-label="Next count">›</button>
    <span class="small num">Count {step.n} of {steps[steps.length - 1].n}</span>
  </div>
  <div class="jumps small">Jump to: {#each keyCounts as k}<button class="linkish" onclick={() => (i = k)}>count {steps[k].n}</button>{' '}{/each}</div>
  <p class="detail" aria-live="polite"><strong>{step.details}</strong>{step.tv != null && step.n > 1 ? ` · transfer value ${step.tv.toFixed(4)}` : ''}{step.elected.length ? ` · elected: ${step.elected.map(personName).join(', ')}` : ''}</p>
  <table class="leaders">
    <thead><tr><th>Candidate (leading 8 at this count)</th><th class="num">Progressive total</th><th aria-hidden="true"></th></tr></thead>
    <tbody>
      {#each step.leaders as l}
        {@const c = candInfo.get(l.name)}
        <tr>
          <td>{personName(l.name)} <span class="muted small">{c?.party ?? ''}</span>{#if electedSoFar.includes(l.name)} <span class="chip">elected</span>{/if}</td>
          <td class="num">{int(l.votes)}</td>
          <td class="barcell"><svg width={x.range()[1] + 4} height="14" aria-hidden="true"><rect x="0" y="2" width={x(l.votes)} height="10" rx="2" fill={c?.color ?? '#999'} /><line x1={x(quota)} x2={x(quota)} y1="0" y2="14" stroke="#111" stroke-width="1.5" /></svg></td>
        </tr>
      {/each}
    </tbody>
  </table>
  <p class="small muted">Black line = quota ({int(quota)}). Exhausted so far: {int(step.exhausted ?? 0)}.</p>
</div>

<style>
  .ctl { display: flex; align-items: center; gap: 8px; }
  input[type='range'] { flex: 1; }
  .jumps { margin: 6px 0; }
  .linkish { all: unset; color: var(--focus); cursor: pointer; text-decoration: underline; margin-right: 4px; }
  .linkish:focus-visible { outline: 3px solid var(--focus); }
  .detail { margin: 8px 0; font-size: 0.9rem; min-height: 2.6em; }
  .barcell { width: 1%; }
  .leaders td { padding: 4px 8px; }
</style>
