<script>
  import { onMount, tick } from 'svelte';
  import { replaceState } from '$app/navigation';
  import { resolve } from '$app/paths';
  import SwingMap from '#lib/components/SwingMap.svelte';
  import ArrowLegend from '#lib/components/ArrowLegend.svelte';
  import DistrictPanel from '#lib/components/DistrictPanel.svelte';
  import { getJSON } from '#lib/data.js';
  import { METRICS, PARTY_METRICS, LONG_LABELS, metricLabel } from '#lib/parties.js';

  let { data } = $props();
  const summary = $derived(data.state);

  let metric = $state('top');
  let view = $state('auto');
  let selected = $state(null);
  let camera = $state(null);
  let ready = $state(false);
  let resolvedView = $state('district');
  let mapRef = $state();
  let district = $state(null);
  let sheetOpen = $state(true);
  let mobile = $state(false);

  const naCount = $derived(summary.districts.filter((d) => !d.tpp).length);

  onMount(() => {
    const q = new URLSearchParams(window.location.search);
    if (METRICS.includes(q.get('m'))) metric = q.get('m');
    if (['auto', 'district', 'booth'].includes(q.get('v'))) view = q.get('v');
    if (summary.districts.some((d) => d.slug === q.get('d'))) selected = q.get('d');
    const c = (q.get('c') || '').split(',').map(Number);
    if (c.length === 3 && c.every(Number.isFinite)) camera = { lng: c[0], lat: c[1], zoom: c[2] };
    const mq = window.matchMedia('(max-width: 760px)');
    mobile = mq.matches;
    mq.addEventListener('change', (e) => (mobile = e.matches));
    ready = true;
  });

  // URL reflects state, so views are shareable.
  function syncUrl() {
    if (!ready) return;
    const q = new URLSearchParams();
    if (metric !== 'top') q.set('m', metric);
    if (view !== 'auto') q.set('v', view);
    if (selected) q.set('d', selected);
    if (camera) q.set('c', `${camera.lng},${camera.lat},${camera.zoom}`);
    const s = q.toString();
    try { replaceState(s ? `?${s}` : window.location.pathname, {}); } catch { /* router not ready */ }
  }
  $effect(() => { metric; view; selected; camera; syncUrl(); });

  // Load the selected district's detail lazily.
  $effect(() => {
    const slug = selected;
    district = null;
    if (!slug) return;
    sheetOpen = true;
    getJSON(`districts/${slug}.json`).then((d) => { if (selected === slug) district = d; });
  });

  let firstSelect = true;
  function select(slug) {
    selected = slug;
    if (slug) mapRef?.fitDistrict(slug);
  }
  // Fit to a district given in the URL only if the URL had no camera.
  $effect(() => {
    if (ready && mapRef && selected && firstSelect) {
      firstSelect = false;
      if (!camera) setTimeout(() => mapRef?.fitDistrict(selected), 600);
    }
  });

  // ---- search
  let query = $state('');
  let results = $state([]);
  let active = $state(-1);
  let boothIndex = null;
  async function runSearch() {
    const q = query.trim().toLowerCase();
    active = -1;
    if (q.length < 2) { results = []; return; }
    if (!boothIndex) {
      const b = await getJSON('booths.geojson');
      boothIndex = b.features.map((f) => ({ id: f.properties.id, d: f.properties.d, name: f.properties.n, sub: f.properties.sb ?? '' }));
    }
    const ds = summary.districts.filter((d) => d.name.toLowerCase().includes(q)).slice(0, 5).map((d) => ({ kind: 'district', slug: d.slug, text: `${d.name} District` }));
    const seen = new Set();
    const bs = boothIndex
      .filter((b) => b.name.toLowerCase().includes(q) || b.sub.toLowerCase().includes(q))
      .filter((b) => (seen.has(b.name + b.sub) ? false : seen.add(b.name + b.sub)))
      .slice(0, 8)
      .map((b) => ({ kind: 'booth', id: b.id, slug: b.d, text: b.name, sub: `${b.sub ? b.sub + ' · ' : ''}${summary.districts.find((d) => d.slug === b.d)?.name}` }));
    results = [...ds, ...bs];
  }
  function pick(r) {
    query = '';
    results = [];
    if (r.kind === 'district') select(r.slug);
    else {
      selected = r.slug;
      if (view === 'district') view = 'auto';
      mapRef?.flyToBooth(r.id);
    }
  }
  function onKey(e) {
    if (!results.length) return;
    if (e.key === 'ArrowDown') { active = (active + 1) % results.length; e.preventDefault(); }
    else if (e.key === 'ArrowUp') { active = (active - 1 + results.length) % results.length; e.preventDefault(); }
    else if (e.key === 'Enter' && active >= 0) { pick(results[active]); e.preventDefault(); }
    else if (e.key === 'Escape') { results = []; }
  }
</script>

<svelte:head>
  <title>Swing map — Victorian state election 2026</title>
  <meta name="description" content="Booth-by-booth swing arrows for the 2026 Victorian state election compared with 2022, from official VEC results." />
</svelte:head>

<div class="map-page" class:has-panel={!!selected}>
  {#if ready}
    <SwingMap bind:this={mapRef} {summary} {metric} {view} {selected} {camera} onselect={select} oncamera={(c) => (camera = c)} onviewresolved={(v) => (resolvedView = v)} />
  {/if}

  <section class="controls" aria-label="Map controls">
    <h1 class="visually-hidden">Swing map</h1>
    <div class="ctl-row">
      <label class="visually-hidden" for="metric">Metric</label>
      <select id="metric" bind:value={metric}>
        <option value="top">Largest swing to any party</option>
        <option value="2pp">2PP swing — Labor v Coalition</option>
        <optgroup label="Primary vote swing, one party">
          {#each PARTY_METRICS as m}<option value={m}>{LONG_LABELS[m]}</option>{/each}
        </optgroup>
      </select>
    </div>
    <div class="ctl-row">
      <div class="seg" role="group" aria-label="Arrows per">
        {#each [['auto', 'Auto'], ['district', 'Districts'], ['booth', 'Booths']] as [v, t]}
          <button class="btn" aria-pressed={view === v} onclick={() => (view = v)}>{t}</button>
        {/each}
      </div>
      <span class="small muted showing">{view === 'auto' ? `Showing ${resolvedView === 'booth' ? 'booths' : 'districts'}` : ''}</span>
    </div>
    <div class="search">
      <label class="visually-hidden" for="search">Search districts, suburbs or voting centres</label>
      <input id="search" type="search" placeholder="Search district, suburb or booth" bind:value={query} oninput={runSearch} onkeydown={onKey} role="combobox" aria-expanded={results.length > 0} aria-controls="search-results" aria-autocomplete="list" autocomplete="off" />
      {#if results.length}
        <ul id="search-results" role="listbox">
          {#each results as r, i}
            <li role="option" aria-selected={i === active}>
              <button class:active={i === active} onclick={() => pick(r)}>
                <span>{r.text}</span>{#if r.sub}<span class="small muted"> · {r.sub}</span>{/if}
              </button>
            </li>
          {/each}
        </ul>
      {/if}
    </div>
    <details class="legend-box" open={!mobile}>
      <summary>Legend</summary>
      <p class="small metric-name">{metricLabel(metric)}, change since 2022</p>
      <ArrowLegend {metric} view={resolvedView} {naCount} {mobile} />
      <p class="small"><a href={resolve('/districts/')}>Table of all districts</a> · <a href={resolve('/methodology/')}>How this works</a></p>
    </details>
  </section>

  {#if selected}
    <aside class="panel" class:collapsed={!sheetOpen} aria-label="District results">
      <div class="panel-bar">
        <button class="handle" onclick={() => (sheetOpen = !sheetOpen)} aria-expanded={sheetOpen} aria-label={sheetOpen ? 'Collapse panel' : 'Expand panel'}><span></span></button>
        <a class="small" href={resolve('/district/[slug]', { slug: selected })}>Full page</a>
        <button class="btn close" onclick={() => (selected = null)} aria-label="Close district panel">✕</button>
      </div>
      <div class="panel-body">
        {#if district}
          <DistrictPanel d={district} {metric} onbooth={(id) => { if (view === 'district') view = 'auto'; mapRef?.flyToBooth(id); }} />
        {:else}
          <p class="muted">Loading…</p>
        {/if}
      </div>
    </aside>
  {/if}
</div>

<style>
  .map-page { position: absolute; inset: 0; }
  .controls { position: absolute; top: 10px; left: 10px; z-index: 10; width: 320px; display: grid; gap: 8px; background: rgb(255 255 255 / 0.96); border: 1px solid var(--rule); border-radius: 8px; padding: 10px; box-shadow: 0 2px 10px rgb(0 0 0 / 0.08); max-height: calc(100% - 20px); overflow: auto; }
  .ctl-row { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; }
  select { width: 100%; padding: 6px 8px; border: 1px solid var(--rule); border-radius: var(--radius); background: #fff; }
  .showing { white-space: nowrap; }
  .search { position: relative; }
  .search input { width: 100%; padding: 6px 8px; border: 1px solid var(--rule); border-radius: var(--radius); }
  .search ul { list-style: none; margin: 4px 0 0; padding: 4px; position: absolute; left: 0; right: 0; background: #fff; border: 1px solid var(--rule); border-radius: var(--radius); box-shadow: 0 6px 18px rgb(0 0 0 / 0.12); z-index: 20; max-height: 280px; overflow: auto; }
  .search li button { all: unset; display: block; width: 100%; box-sizing: border-box; padding: 5px 6px; border-radius: 4px; cursor: pointer; font-size: 0.88rem; }
  .search li button:hover, .search li button.active { background: var(--surface-2); }
  .search li button:focus-visible { outline: 2px solid var(--focus); }
  .legend-box summary { cursor: pointer; font-size: 0.85rem; font-weight: 600; }
  .metric-name { margin: 6px 0; font-weight: 600; }

  .panel { position: absolute; top: 0; right: 0; bottom: 0; width: 400px; z-index: 12; background: var(--surface); border-left: 1px solid var(--rule); display: flex; flex-direction: column; box-shadow: -4px 0 16px rgb(0 0 0 / 0.06); }
  .panel-bar { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 6px 10px; border-bottom: 1px solid var(--rule); }
  .handle { display: none; }
  .panel-body { overflow: auto; padding: 12px 16px 28px; flex: 1; }
  .close { padding: 2px 8px; }

  @media (max-width: 760px) {
    .controls { left: 8px; right: 8px; top: 8px; width: auto; padding: 8px; gap: 6px; }
    .panel { top: auto; left: 0; width: auto; height: 58%; border-left: 0; border-top: 1px solid var(--rule); border-radius: 12px 12px 0 0; box-shadow: 0 -6px 20px rgb(0 0 0 / 0.12); transition: height 0.2s; }
    .panel.collapsed { height: 64px; }
    .panel.collapsed .panel-body { display: none; }
    .handle { all: unset; display: block; cursor: pointer; padding: 6px 30px; }
    .handle span { display: block; width: 40px; height: 4px; border-radius: 2px; background: #bbb; }
    .handle:focus-visible { outline: 3px solid var(--focus); }
  }
</style>
