<script>
  import { onMount } from 'svelte';
  import 'maplibre-gl/dist/maplibre-gl.css';
  // MapLibre 6 derives its worker URL in a way Vite cannot see, so emit and register it explicitly.
  import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
  import { getJSON } from '#lib/data.js';
  import { COLORS, label, metricLabel } from '#lib/parties.js';
  import { ARROW, boothValue, districtValue, boothParty, districtParty, drawArrow, strokeWidth } from '#lib/arrows.js';
  import { pct, pts, int, tppWords, methodLabel } from '#lib/format.js';

  /** @type {{ summary: any, metric: string, view: 'auto'|'district'|'booth', selected: string|null, camera: any, onselect: (slug: string|null) => void, oncamera: (c: any) => void, onviewresolved?: (v: string) => void }} */
  let { summary, metric, view, selected, camera, onselect, oncamera, onviewresolved = () => {} } = $props();

  let container, canvas;
  let map = $state(null);
  let booths = $state(null);
  let districtsGeo = null;
  let hovered = $state(null); // { kind: 'booth'|'district', x, y, props }
  let resolvedView = $state('district');
  let failedBasemap = $state(false);
  const districtBySlug = $derived(Object.fromEntries(summary.districts.map((d) => [d.slug, d])));
  let drawn = []; // per-frame hit list

  const BASEMAP = 'https://tiles.openfreemap.org/styles/positron';
  const BLANK = { version: 8, sources: {}, layers: [{ id: 'bg', type: 'background', paint: { 'background-color': '#f3f3f0' } }] };
  const VIC = [[140.96, -39.2], [149.98, -33.98]];

  export function flyToBooth(id) {
    const f = booths?.features.find((x) => x.properties.id === id);
    if (f && map) map.flyTo({ center: f.geometry.coordinates, zoom: Math.max(map.getZoom(), 13) });
  }
  export function fitDistrict(slug) {
    const f = districtsGeo?.features.find((x) => x.properties.slug === slug);
    if (!f || !map) return;
    let b = [[180, 90], [-180, -90]];
    const walk = (c) => (typeof c[0] === 'number' ? (b = [[Math.min(b[0][0], c[0]), Math.min(b[0][1], c[1])], [Math.max(b[1][0], c[0]), Math.max(b[1][1], c[1])]]) : c.forEach(walk));
    walk(f.geometry.coordinates);
    const mobile = container.clientWidth < 760;
    map.fitBounds(b, { padding: mobile ? { top: 30, bottom: container.clientHeight * 0.45, left: 20, right: 20 } : { top: 40, bottom: 40, left: 40, right: 420 }, maxZoom: 14, duration: 700 });
  }
  export function resetView() {
    map?.fitBounds(VIC, { padding: container.clientWidth < 760 ? { top: 150, bottom: 20, left: 10, right: 10 } : { top: 20, bottom: 20, left: 340, right: 20 }, duration: 600 });
  }

  function fillExpr() {
    const m = ['match', ['get', 'slug']];
    for (const d of summary.districts) m.push(d.slug, COLORS[d.leader ?? 'undetermined'] ?? COLORS.OTH);
    m.push('#cccccc');
    return m;
  }

  onMount(() => {
    let destroyed = false;
    let ro;
    (async () => {
      const { Map, NavigationControl, AttributionControl, setWorkerUrl } = await import('maplibre-gl');
      setWorkerUrl(workerUrl);
      const [b, dg] = await Promise.all([getJSON('booths.geojson'), getJSON('districts.geojson')]);
      if (destroyed) return;
      booths = b;
      districtsGeo = dg;
      // Big booths first so small ones stay visible on top.
      booths.features.sort((p, q) => q.properties.v - p.properties.v);
      const pad = container.clientWidth < 760 ? { top: 150, bottom: 20, left: 10, right: 10 } : { top: 20, bottom: 20, left: 340, right: 20 };
      const init = camera ? { center: [camera.lng, camera.lat], zoom: camera.zoom } : { bounds: VIC, fitBoundsOptions: { padding: pad } };
      map = new Map({
        container,
        style: BASEMAP,
        ...init,
        minZoom: 5,
        maxZoom: 16,
        attributionControl: false,
        dragRotate: false,
        pitchWithRotate: false,
        touchPitch: false
      });
      map.touchZoomRotate.disableRotation();
      map.addControl(new NavigationControl({ showCompass: false }), 'top-right');
      map.addControl(new AttributionControl({ compact: true, customAttribution: 'Boundaries: Vicmap © State of Victoria, CC BY 4.0 · Results: VEC, CC BY 4.0' }), 'bottom-right');
      map.on('error', (e) => {
        if (!failedBasemap && !map.isStyleLoaded()) {
          failedBasemap = true;
          map.setStyle(BLANK);
        }
      });
      map.on('style.load', () => addLayers());
      map.on('render', draw);
      map.on('moveend', () => {
        const c = map.getCenter();
        oncamera({ lng: +c.lng.toFixed(4), lat: +c.lat.toFixed(4), zoom: +map.getZoom().toFixed(2) });
      });
      map.on('mousemove', onMove);
      map.on('mouseout', () => (hovered = null));
      map.on('click', onClick);
      ro = new ResizeObserver(sizeCanvas);
      ro.observe(container);
      sizeCanvas();
    })();
    return () => {
      destroyed = true;
      ro?.disconnect();
      map?.remove();
    };
  });

  function addLayers() {
    if (map.getSource('districts')) return;
    map.addSource('districts', { type: 'geojson', data: districtsGeo, promoteId: 'slug' });
    const firstSymbol = map.getStyle().layers.find((l) => l.type === 'symbol')?.id;
    map.addLayer({ id: 'district-fill', type: 'fill', source: 'districts', paint: { 'fill-color': fillExpr(), 'fill-opacity': ['case', ['boolean', ['feature-state', 'hover'], false], 0.22, 0.1] } }, firstSymbol);
    map.addLayer({ id: 'district-line', type: 'line', source: 'districts', paint: { 'line-color': '#555', 'line-width': ['interpolate', ['linear'], ['zoom'], 5, 0.4, 10, 1], 'line-opacity': 0.55 } }, firstSymbol);
    map.addLayer({ id: 'district-selected', type: 'line', source: 'districts', filter: ['==', ['get', 'slug'], selected ?? ''], paint: { 'line-color': '#111', 'line-width': 2.5 } });
    map.triggerRepaint();
  }

  // keep selected outline + fills in sync with props
  $effect(() => {
    const sel = selected;
    if (map?.getLayer('district-selected')) map.setFilter('district-selected', ['==', ['get', 'slug'], sel ?? '']);
  });
  $effect(() => {
    metric; view; selected; booths;
    map?.triggerRepaint();
  });

  function sizeCanvas() {
    if (!canvas || !container) return;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = container.clientWidth * dpr;
    canvas.height = container.clientHeight * dpr;
    canvas.style.width = container.clientWidth + 'px';
    canvas.style.height = container.clientHeight + 'px';
    map?.triggerRepaint();
  }

  function currentView() {
    if (view !== 'auto') return view;
    return map.getZoom() >= ARROW.AUTO_BOOTH_ZOOM ? 'booth' : 'district';
  }

  function draw() {
    if (!canvas || !map || !booths) return;
    const ctx = canvas.getContext('2d');
    const dpr = window.devicePixelRatio || 1;
    const W = canvas.width / dpr, H = canvas.height / dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const v = currentView();
    if (v !== resolvedView) {
      resolvedView = v;
      onviewresolved(v);
    }
    const maxLen = W < 640 ? ARROW.MAX_LEN_MOBILE : ARROW.MAX_LEN;
    drawn = [];
    const hid = hovered?.props?.id;
    if (v === 'district') {
      for (const d of summary.districts) {
        const val = districtValue(d, metric);
        if (!d.label) continue;
        const p = map.project(d.label);
        if (p.x < -60 || p.y < -60 || p.x > W + 60 || p.y > H + 60) continue;
        const hl = hovered?.props?.slug === d.slug && hovered.kind === 'district';
        // 2026 result underneath: a dot in the leading party's colour, then the swing arrow from it.
        dot(ctx, p.x, p.y, val == null ? 6 : 4, COLORS[d.leader ?? 'undetermined'] ?? COLORS.OTH, hl);
        let tip = [p.x, p.y];
        if (val != null) tip = drawArrow(ctx, p.x, p.y, val, metric, 2.6, maxLen, hl, districtParty(d, metric));
        drawn.push({ kind: 'district', x: p.x, y: p.y, tx: tip[0], ty: tip[1], props: d });
      }
      return;
    }
    // booth view: optionally only the selected district's booths when one is selected and zoomed in
    let hiItem = null;
    for (const f of booths.features) {
      const pr = f.properties;
      const p = map.project(f.geometry.coordinates);
      if (p.x < -60 || p.y < -60 || p.x > W + 60 || p.y > H + 60) continue;
      const dim = selected && pr.d !== selected;
      const val = boothValue(pr, metric);
      const col = COLORS[pr.w] ?? COLORS.OTH;
      if (dim) ctx.globalAlpha = 0.3;
      if (val == null) {
        // No swing for this booth (new in 2026, or this metric is unavailable): show the 2026 booth itself,
        // a dot in the colour of its first-preference leader, larger for bigger booths.
        dot(ctx, p.x, p.y, 3 + Math.min(3, Math.sqrt(pr.v / 12000) * 3), col, pr.id === hid);
        ctx.globalAlpha = 1;
        drawn.push({ kind: 'booth', x: p.x, y: p.y, tx: p.x, ty: p.y, props: pr });
        continue;
      }
      if (pr.id === hid) { hiItem = { p, val, pr, col }; ctx.globalAlpha = 1; continue; }
      dot(ctx, p.x, p.y, 2.4, col, false);
      const tip = drawArrow(ctx, p.x, p.y, val, metric, strokeWidth(pr.v), maxLen, false, boothParty(pr, metric));
      ctx.globalAlpha = 1;
      drawn.push({ kind: 'booth', x: p.x, y: p.y, tx: tip[0], ty: tip[1], props: pr });
    }
    if (hiItem) {
      dot(ctx, hiItem.p.x, hiItem.p.y, 3, hiItem.col, true);
      const tip = drawArrow(ctx, hiItem.p.x, hiItem.p.y, hiItem.val, metric, strokeWidth(hiItem.pr.v), maxLen, true, boothParty(hiItem.pr, metric));
      drawn.push({ kind: 'booth', x: hiItem.p.x, y: hiItem.p.y, tx: tip[0], ty: tip[1], props: hiItem.pr });
    }
  }

  function dot(ctx, x, y, r, fill, highlight) {
    ctx.fillStyle = fill;
    ctx.strokeStyle = highlight ? '#111' : '#fff';
    ctx.lineWidth = highlight ? 1.6 : 1.1;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  /** Top three first-preference shares at a booth (2026), from the compact feature props. */
  const GROUPS = ['ALP', 'LIB', 'NAT', 'GRN', 'VS', 'ONP', 'IND', 'OTH'];
  const top3 = (p) => GROUPS.map((k) => [k, p['p' + k]]).filter(([, v]) => v != null).sort((a, b) => b[1] - a[1]).slice(0, 3);

  // distance from point to the arrow's shaft
  function segDist(px, py, a) {
    const dx = a.tx - a.x, dy = a.ty - a.y;
    const L = dx * dx + dy * dy;
    const t = L ? Math.max(0, Math.min(1, ((px - a.x) * dx + (py - a.y) * dy) / L)) : 0;
    return Math.hypot(px - (a.x + t * dx), py - (a.y + t * dy));
  }

  let hoverDistrict = null;
  function onMove(e) {
    const { x, y } = e.point;
    let best = null, bd = 9;
    for (let i = drawn.length - 1; i >= 0; i--) {
      const d = segDist(x, y, drawn[i]);
      if (d < bd) { bd = d; best = drawn[i]; }
    }
    if (best) {
      hovered = { kind: best.kind, x, y, props: best.props };
      setHoverDistrict(null);
      map.getCanvas().style.cursor = 'pointer';
      map.triggerRepaint();
      return;
    }
    const f = map.queryRenderedFeatures(e.point, { layers: ['district-fill'] })[0];
    if (f) {
      const d = districtBySlug[f.properties.slug];
      hovered = { kind: 'district', x, y, props: d, area: true };
      setHoverDistrict(d.slug);
      map.getCanvas().style.cursor = 'pointer';
    } else {
      hovered = null;
      setHoverDistrict(null);
      map.getCanvas().style.cursor = '';
    }
  }
  function setHoverDistrict(slug) {
    if (hoverDistrict === slug || !map.getSource('districts')) return;
    if (hoverDistrict) map.setFeatureState({ source: 'districts', id: hoverDistrict }, { hover: false });
    hoverDistrict = slug;
    if (slug) map.setFeatureState({ source: 'districts', id: slug }, { hover: true });
  }
  function onClick(e) {
    onMove(e);
    if (hovered?.kind === 'booth') onselect(hovered.props.d);
    else if (hovered?.kind === 'district') onselect(hovered.props.slug);
    else onselect(null);
  }

  const dname = (slug) => districtBySlug[slug]?.name ?? slug;
</script>

<div class="map-wrap" bind:this={container} role="application" aria-label="Swing map of Victoria. Use the district table on the Districts page for a text alternative.">
  <canvas bind:this={canvas} class="arrows" aria-hidden="true"></canvas>
  {#if hovered}
    {@const p = hovered.props}
    <div class="tooltip" style="left:{Math.min(hovered.x + 14, (container?.clientWidth ?? 400) - 290)}px; top:{hovered.y + 14}px">
      {#if hovered.kind === 'booth'}
        {@const val = boothValue(p, metric)}
        <h4>{p.n}</h4>
        <div class="muted">{p.e ? 'Early voting centre (EVC)' : 'Election-day booth'} · {dname(p.d)} District{p.sb ? ` · ${p.sb}` : ''}</div>
        <dl>
          <dt>2026 first preferences</dt><dd></dd>
          {#each top3(p) as [k, v]}<dt>{label(k)}</dt><dd>{pct(v)}</dd>{/each}
          <dt>Formal votes</dt><dd>{int(p.v)}</dd>
        </dl>
        <dl>
          {#if metric === 'top'}
            {#if p.ts != null}<dt>Largest swing</dt><dd>{label(p.tc)} {pts(p.ts)} pts</dd>{/if}
          {:else if metric === '2pp'}
            {#if p.t6 != null && p.t != null}
              <dt>Coalition 2PP 2026</dt><dd>{pct(p.t6)}</dd>
              <dt>Coalition 2PP 2022</dt><dd>{pct(p.t6 - p.t)}</dd>
              <dt>Swing</dt><dd>{tppWords(p.t)}</dd>
            {/if}
          {:else}
            <dt>{label(metric)} swing</dt><dd>{p['s' + metric] != null ? `${pts(p['s' + metric])} pts` : '—'}</dd>
          {/if}
        </dl>
        {#if val == null}
          <p class="small muted" style="margin:6px 0 0">
            {#if p.m === 'unmatched'}New booth in 2026 — no 2022 comparison, so no swing. The dot shows the 2026 leader.
            {:else if metric === '2pp'}No 2PP swing here (the final contest is not Labor v Coalition, or the 2CP count is incomplete). The dot shows the 2026 leader.
            {:else}No swing to show for this metric. The dot shows the 2026 leader.{/if}
          </p>
        {:else if p.m === 'district_early'}
          <p class="small muted" style="margin:6px 0 0">Compared with 2022 early votes across the district.</p>
        {/if}
        {#if p.ap}<p class="small muted" style="margin:6px 0 0">Location approximate.</p>{/if}
      {:else}
        <h4>{p.name}</h4>
        <div class="muted">{p.leader ? `${label(p.leader)} ${p.leader_basis === 'declared' ? 'won' : 'leading'}` : 'Undetermined'} · 2022: {label(p.held22)}</div>
        <dl>
          {#if metric === 'top'}
            {#if p.top}<dt>Largest swing</dt><dd>{label(p.top.code)} {pts(p.top.swing)} pts</dd>{/if}
          {:else if metric === '2pp'}
            {#if p.tpp}
              <dt>Coalition 2PP 2026</dt><dd>{pct(p.tpp.coal26)}</dd>
              <dt>Swing</dt><dd>{tppWords(p.tpp.swing)}</dd>
            {:else}
              <dt>2PP</dt><dd>Not available ({p.ncp === 'none' ? 'no 2CP' : p.ncp === '3cp' ? '3CP count' : p.ncp.replace('v', ' v ')})</dd>
            {/if}
          {:else}
            <dt>{label(metric)} 2026</dt><dd>{pct(p.prim26?.[metric])}</dd>
            <dt>Swing</dt><dd>{pts(p.swing?.[metric])} pts</dd>
          {/if}
        </dl>
        <p class="small muted" style="margin:6px 0 0">Click for district results.</p>
      {/if}
    </div>
  {/if}
  {#if failedBasemap}<div class="basemap-note small">Basemap unavailable — showing boundaries only.</div>{/if}
  <span class="visually-hidden" aria-live="polite">{metricLabel(metric)}; showing {resolvedView} arrows.</span>
</div>

<style>
  .map-wrap { position: absolute; inset: 0; }
  .arrows { position: absolute; inset: 0; pointer-events: none; z-index: 2; }
  .map-wrap :global(.maplibregl-canvas-container) { z-index: 1; }
  .map-wrap :global(.maplibregl-control-container) { position: relative; z-index: 3; }
  .basemap-note { position: absolute; left: 10px; bottom: 10px; z-index: 3; background: #fff; padding: 4px 8px; border-radius: 4px; }
</style>
