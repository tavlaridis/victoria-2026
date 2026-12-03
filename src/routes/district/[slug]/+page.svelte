<script>
  import { resolve } from '$app/paths';
  import DistrictPanel from '#lib/components/DistrictPanel.svelte';
  import { METRICS, LONG_LABELS } from '#lib/parties.js';
  let { data } = $props();
  let metric = $state('COAL');
</script>

<svelte:head><title>{data.d.name} District — Victorian state election 2026</title></svelte:head>

<div class="page narrow">
  <p class="small"><a href={resolve('/districts/')}>← All districts</a> · <a href={resolve('/') + `?d=${data.d.slug}`}>Show on map</a></p>
  <label class="small">Party shown in the voting-centre table:
    <select bind:value={metric}>{#each METRICS.filter((m) => m !== '2pp') as m}<option value={m}>{LONG_LABELS[m]}</option>{/each}</select>
  </label>
  <DistrictPanel d={data.d} {metric} />
</div>

<style>
  .narrow { max-width: 860px; }
  select { margin-left: 6px; padding: 3px 6px; }
</style>
