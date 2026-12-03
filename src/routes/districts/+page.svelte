<script>
  import { resolve } from '$app/paths';
  import { COLORS, label } from '#lib/parties.js';
  import { pct, pts } from '#lib/format.js';
  import { Sorter } from '#lib/sort.svelte.js';
  import SortTh from '#lib/components/SortTh.svelte';

  let { data } = $props();
  const s = $derived(data.state);
  const sorter = new Sorter('name', 1);
  let filter = $state('');
  const regionName = (slug) => s.lc.find((r) => r.slug === slug)?.name.replace(' Region', '') ?? slug;
  const get = (d, k) =>
    ({ name: d.name, region: regionName(d.region), held: label(d.held22), lead: label(d.leader), change: d.change ? 1 : 0, margin: d.margin, tpp: d.tpp?.coal26, tppSwing: d.tpp?.swing, ALP: d.swing?.ALP, COAL: d.swing?.COAL, GRN: d.swing?.GRN, VS: d.swing?.VS, ONP: d.swing?.ONP })[k];
  const rows = $derived(sorter.apply(s.districts.filter((d) => (d.name + ' ' + regionName(d.region)).toLowerCase().includes(filter.toLowerCase())), get));
</script>

<svelte:head><title>All districts — Victorian state election 2026</title></svelte:head>

<div class="page wide">
  <h1>All 88 districts</h1>
  <p class="lede">Sort any column. Swings are changes in percentage points since the 2022 general election. 2PP figures exist only where the 2026 two-candidate contest is Labor v Coalition.</p>
  <label class="small">Filter <input type="search" bind:value={filter} placeholder="District or region" /></label>
  <div class="table-wrap">
    <table>
      <thead>
        <tr>
          <SortTh {sorter} key="name" defaultDir={1}>District</SortTh>
          <SortTh {sorter} key="region" defaultDir={1}>Region</SortTh>
          <SortTh {sorter} key="held" defaultDir={1}>2022</SortTh>
          <SortTh {sorter} key="lead" defaultDir={1}>2026 leading</SortTh>
          <SortTh {sorter} key="change">Change</SortTh>
          <SortTh {sorter} key="margin" num>Margin</SortTh>
          <SortTh {sorter} key="tpp" num>Coal. 2PP</SortTh>
          <SortTh {sorter} key="tppSwing" num>2PP swing</SortTh>
          <SortTh {sorter} key="ALP" num>ALP</SortTh>
          <SortTh {sorter} key="COAL" num>Coalition</SortTh>
          <SortTh {sorter} key="GRN" num>Greens</SortTh>
          <SortTh {sorter} key="VS" num>Vic. Socialists</SortTh>
          <SortTh {sorter} key="ONP" num>One Nation</SortTh>
        </tr>
      </thead>
      <tbody>
        {#each rows as d (d.slug)}
          <tr>
            <td><a href={resolve('/district/[slug]', { slug: d.slug })}>{d.name}</a>{#if d.byelection}<sup title="By-election since 2022"> b</sup>{/if}</td>
            <td class="small">{regionName(d.region)}</td>
            <td><span class="swatch" style="background:{COLORS[d.held22]}"></span>{label(d.held22)}</td>
            <td><span class="swatch" style="background:{COLORS[d.leader ?? 'undetermined']}"></span>{d.leader ? label(d.leader) : 'Undetermined'}</td>
            <td>{d.change ? 'Yes' : d.change === false ? '—' : ''}</td>
            <td class="num">{pts(d.margin)}</td>
            <td class="num">{pct(d.tpp?.coal26)}</td>
            <td class="num">{pts(d.tpp?.swing)}</td>
            <td class="num">{pts(d.swing?.ALP)}</td>
            <td class="num">{pts(d.swing?.COAL)}</td>
            <td class="num">{pts(d.swing?.GRN)}</td>
            <td class="num">{pts(d.swing?.VS)}</td>
            <td class="num">{pts(d.swing?.ONP)}</td>
          </tr>
        {/each}
      </tbody>
    </table>
  </div>
  <p class="small muted">b = by-election or supplementary election since 2022 (swing still measured against the 2022 general election). Margin = leader's 2CP share minus 50, provisional. Party swings where a party did not stand in 2022 are measured from zero.</p>
</div>

<style>
  .wide { max-width: 1280px; }
  input { margin-left: 6px; padding: 4px 8px; border: 1px solid var(--rule); border-radius: var(--radius); }
  td, th { font-size: 0.84rem; }
</style>
