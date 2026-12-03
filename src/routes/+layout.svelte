<script>
  import '../app.css';
  import { page } from '$app/state';
  import { resolve } from '$app/paths';

  let { data, children } = $props();
  const nav = [
    { href: '/', label: 'Swing map' },
    { href: '/overview/', label: 'Overview' },
    { href: '/districts/', label: 'Districts' },
    { href: '/council/', label: 'Upper house' },
    { href: '/methodology/', label: 'Methodology' }
  ];
  const isMap = $derived(page.route.id === '/');
  const current = (href) => (href === '/' ? page.route.id === '/' : page.url.pathname.includes(href.slice(0, -1)));
  const snap = $derived(data.state.snapshot);
</script>

<div class="app" class:fill={isMap}>
<a class="skip" href="#main">Skip to content</a>
<header class="site">
  <a class="brand" href={resolve('/')}>Victoria 2026 <span>election analysis</span></a>
  <nav aria-label="Main">
    {#each nav as n}
      <a href={resolve(n.href)} aria-current={current(n.href) ? 'page' : undefined}>{n.label}</a>
    {/each}
  </nav>
</header>

{#if snap.provisional}
  <div class="banner" role="status">
    <strong>Provisional.</strong> The VEC count is still in progress. {snap.declared} of 88 seats declared. Data as at {snap.vec_last_updated} AEDT.
  </div>
{/if}

<main id="main" class:map-main={isMap}>
  {@render children()}
</main>

{#if !isMap}
  <footer class="site">
    <div class="page">
      <p>
        <strong>Sources.</strong> Results, candidates and voting-centre locations: © Victorian Electoral Commission,
        <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>. Boundaries and geocoding: Vicmap Admin and Vicmap Address,
        © State of Victoria (Department of Transport and Planning), CC BY 4.0. 2026 upper-house results and projections: <a href="https://www.abc.net.au/news/elections/vic/2026/guide/lc-results">ABC News</a> (© ABC). Basemap: © <a href="https://openfreemap.org">OpenFreeMap</a>,
        © <a href="https://www.openmaptiles.org/">OpenMapTiles</a>, data © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>.
      </p>
      <p class="muted small">
        VEC data last updated {snap.vec_last_updated} AEDT (fetched {snap.fetched_2026.slice(0, 16).replace('T', ' ')} UTC).
        This site is an independent analysis and is not affiliated with the VEC. See the <a href={resolve('/methodology/')}>methodology</a>.
      </p>
    </div>
  </footer>
{/if}
</div>

<style>
  .skip { position: absolute; left: -999px; top: 8px; z-index: 100; background: #fff; padding: 6px 10px; }
  .skip:focus { left: 8px; }
  header.site { height: var(--header-h); display: flex; align-items: center; gap: 20px; padding: 0 16px; border-bottom: 1px solid var(--rule); background: var(--surface); position: relative; z-index: 20; }
  .brand { font-weight: 800; color: var(--ink); text-decoration: none; white-space: nowrap; letter-spacing: -0.01em; }
  .brand span { font-weight: 400; color: var(--ink-2); }
  nav { display: flex; gap: 4px; overflow-x: auto; scrollbar-width: none; }
  nav a { color: var(--ink-2); text-decoration: none; padding: 6px 10px; border-radius: var(--radius); white-space: nowrap; font-size: 0.92rem; }
  nav a:hover { background: var(--surface-2); color: var(--ink); }
  nav a[aria-current='page'] { color: var(--ink); font-weight: 600; box-shadow: inset 0 -2px 0 var(--ink); border-radius: 0; }
  .banner { background: var(--warn-bg); color: var(--warn-ink); font-size: 0.84rem; padding: 6px 16px; border-bottom: 1px solid #f0dfb0; }
  .app.fill { display: flex; flex-direction: column; height: 100dvh; overflow: hidden; }
  main.map-main { position: relative; flex: 1; min-height: 0; }
  footer.site { border-top: 1px solid var(--rule); background: var(--surface-2); font-size: 0.85rem; }
  @media (max-width: 640px) {
    header.site { gap: 8px; padding: 0 10px; }
    .brand span { display: none; }
    nav a { padding: 6px 7px; font-size: 0.86rem; }
  }
</style>
