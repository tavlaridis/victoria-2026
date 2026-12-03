<script>
  import { COLORS, LABELS, LONG_LABELS, label } from '#lib/parties.js';
  import { int, pct, pts, tppWords, personName, typeLabel, methodLabel } from '#lib/format.js';
  import { Sorter } from '#lib/sort.svelte.js';
  import SortTh from './SortTh.svelte';

  /** @type {{ d: any, metric: string, onbooth?: (id: string) => void, headingLevel?: number }} */
  let { d, metric, onbooth = null } = $props();

  const GROUP_ROWS = ['ALP', 'LIB', 'NAT', 'COAL', 'GRN', 'VS', 'ONP', 'IND', 'OTH'];
  const partyMetric = $derived(metric === '2pp' || metric === 'top' ? 'COAL' : metric);
  const sorter = new Sorter('formal', -1);
  const boothVal = (b, k) =>
    k === 'label' ? b.label : k === 'type' ? b.type : k === 'formal' ? b.formal : k === 'tpp26' ? b.tpp26 : k === 'tppSwing' ? b.tpp_swing : k === 'p26' ? b.prim26?.[partyMetric] : k === 'pSwing' ? b.swing?.[partyMetric] : k === 'method' ? b.match_method : null;
  const boothRows = $derived(sorter.apply(d.booths, boothVal));
  const changeText = $derived.by(() => {
    if (!d.leader) return 'Result undetermined';
    const declared = d.leader.basis === 'declared';
    const who = label(d.leader.code);
    if (d.change == null) return `${who} ${declared ? 'won' : 'leading'}`;
    if (declared) return d.change ? `${who} gain from ${label(d.held22.code)}` : `${who} retain`;
    return d.change ? `${who} leading — held by ${label(d.held22.code)} in 2022` : `${who} leading — retaining the seat`;
  });
  const contestedNote = (k) => {
    const c = d.primaries.contested[k];
    if (!c) return '';
    if (!c[0] && c[1]) return 'did not stand in 2022';
    if (c[0] && !c[1]) return 'did not stand in 2026';
    return '';
  };
</script>

<article class="district">
  <header>
    <p class="eyebrow">{d.region_name} · {d.status.declared ? 'Declared' : 'Provisional'}</p>
    <h2 class="title">{d.name} District</h2>
    <p class="result">
      <span class="swatch" style="background:{COLORS[d.leader?.code ?? 'undetermined']}"></span>
      <strong>{changeText}</strong>
      {#if d.change}<span class="chip warn">Change</span>{/if}
    </p>
    {#if d.leader}
      <p class="muted small">
        {personName(d.leader.name)} ({d.leader.party || 'Independent'}){d.margin != null ? ` · margin ${pts(d.margin)} pts on the ${d.leader.basis === 'declared' ? 'final' : 'provisional'} 2CP` : ''}.
        2022: {personName(d.held22.name)} ({label(d.held22.code)}).
      </p>
    {:else}
      <p class="muted small">2022: {personName(d.held22.name)} ({label(d.held22.code)}).</p>
    {/if}
  </header>

  {#if d.byelection}
    <p class="note">A {d.byelection.kind} was held here on {d.byelection.date} (<a href={d.byelection.url}>VEC results</a>). Swings on this site are measured against the 2022 general election, not the {d.byelection.kind}.</p>
  {/if}
  {#if d.slug === 'narracan'}
    <p class="note">Narracan's 2022 poll failed after a candidate died. The baseline is the supplementary election of 28 January 2023, where Labor and the Nationals did not stand.</p>
  {/if}

  <h3>Two-party preferred (Labor v Coalition)</h3>
  {#if d.tpp.available}
    <div class="tpp">
      <div class="tppbar" role="img" aria-label="Coalition {pct(d.tpp.coal26)}, Labor {pct(100 - d.tpp.coal26)}">
        <span style="width:{100 - d.tpp.coal26}%;background:{COLORS.ALP}"></span><span style="width:{d.tpp.coal26}%;background:{COLORS.COAL}"></span>
      </div>
      <div class="tpplabels small"><span>Labor {pct(100 - d.tpp.coal26)}</span><span>Coalition {pct(d.tpp.coal26)}</span></div>
      <p class="small">Swing: <strong>{tppWords(d.tpp.swing)}</strong> (2022 Coalition 2PP {pct(d.tpp.coal22)}).</p>
    </div>
  {:else}
    <p class="note small">Not available. {d.tpp.reason}</p>
  {/if}

  <h3>{d.ncp.kind === '3cp' ? 'Three' : 'Two'}-candidate preferred</h3>
  {#if d.ncp.candidates.length}
    <table>
      <thead><tr><th>Candidate</th><th class="num">Votes</th><th class="num">%</th></tr></thead>
      <tbody>
        {#each d.ncp.candidates as c}
          <tr><td><span class="swatch" style="background:{COLORS[c.code]}"></span>{personName(c.name)} <span class="muted">{c.party || 'Independent'}</span></td><td class="num">{int(c.votes)}</td><td class="num">{pct(c.pct, 2)}</td></tr>
        {/each}
      </tbody>
    </table>
    {#if d.ncp.counted_pct_of_primary != null && d.ncp.counted_pct_of_primary < 99.95}
      <p class="small muted">The 2CP count covers {pct(d.ncp.counted_pct_of_primary)} of votes counted so far.</p>
    {/if}
    {#if d.ncp.note}<p class="small muted">VEC: “{d.ncp.note}”</p>{/if}
  {:else}
    <p class="note small">{d.ncp.note ? `VEC: “${d.ncp.note}”` : 'No preferred count published.'}</p>
  {/if}

  <h3>First preferences</h3>
  <div class="table-wrap">
    <table>
      <thead><tr><th>Candidate</th><th class="num">Votes</th><th class="num">%</th></tr></thead>
      <tbody>
        {#each d.candidates as c}
          <tr><td><span class="swatch" style="background:{COLORS[c.code]}"></span>{personName(c.name)} <span class="muted">{c.party || 'Independent'}</span></td><td class="num">{int(c.votes)}</td><td class="num">{pct(c.pct, 2)}</td></tr>
        {/each}
      </tbody>
    </table>
  </div>
  <p class="small muted">Formal {int(d.formal)} · informal {int(d.informal)} · total {int(d.total)}{d.turnout_pct ? ` · ${pct(d.turnout_pct)} of enrolment counted` : ''}.</p>

  <h4>Primary vote by party, 2026 v 2022</h4>
  <table>
    <thead><tr><th>Party</th><th class="num">2026</th><th class="num">2022</th><th class="num">Swing</th></tr></thead>
    <tbody>
      {#each GROUP_ROWS as k}
        {#if d.primaries.y2026[k] || d.primaries.y2022[k]}
          <tr class:sub={k === 'COAL'}>
            <td><span class="swatch" style="background:{COLORS[k]}"></span>{LONG_LABELS[k]}{#if contestedNote(k)}&nbsp;<span class="muted small">({contestedNote(k)})</span>{/if}</td>
            <td class="num">{pct(d.primaries.y2026[k], 2)}</td>
            <td class="num">{pct(d.primaries.y2022[k], 2)}</td>
            <td class="num">{pts(d.primaries.swing?.[k], 2)}</td>
          </tr>
        {/if}
      {/each}
    </tbody>
  </table>
  <p class="small muted">Baseline: {d.baseline}.</p>

  <h3>Voting centres</h3>
  <p class="small muted">Election-day booths and early voting centres, including centres in other districts that took votes for {d.name}. Swings are percentage-point changes in vote share.</p>
  <div class="table-wrap booths">
    <table>
      <thead>
        <tr>
          <SortTh {sorter} key="label" defaultDir={1}>Centre</SortTh>
          <SortTh {sorter} key="formal" num>Formal</SortTh>
          <SortTh {sorter} key="tpp26" num>Coal. 2PP</SortTh>
          <SortTh {sorter} key="tppSwing" num>2PP swing</SortTh>
          <SortTh {sorter} key="p26" num>{LABELS[partyMetric]} %</SortTh>
          <SortTh {sorter} key="pSwing" num>{LABELS[partyMetric]} swing</SortTh>
          <SortTh {sorter} key="method" defaultDir={1}>2022 comparison</SortTh>
        </tr>
      </thead>
      <tbody>
        {#each boothRows as b (b.id)}
          <tr>
            <td>
              {#if onbooth && b.coord}<button class="linkish" onclick={() => onbooth(b.id)}>{b.label}</button>{:else}{b.label}{/if}
              {#if b.is_evc}<span class="chip">EVC</span>{/if}
            </td>
            <td class="num">{int(b.formal)}</td>
            <td class="num">{pct(b.tpp26)}</td>
            <td class="num">{pts(b.tpp_swing)}</td>
            <td class="num">{pct(b.prim26?.[partyMetric])}</td>
            <td class="num">{pts(b.swing?.[partyMetric])}</td>
            <td class="small muted">{methodLabel(b.match_method)}{b.match22 && b.match_method !== 'name' && b.match_method !== 'district_early' ? `: ${b.match22}` : ''}</td>
          </tr>
        {/each}
      </tbody>
    </table>
  </div>

  <h4>Votes not cast at a mapped centre</h4>
  <table>
    <thead><tr><th>Type</th><th class="num">Formal</th><th class="num">{LABELS[partyMetric]} %</th></tr></thead>
    <tbody>
      {#each d.nonbooth as r}
        <tr><td>{r.label}{r.type === 'evc' ? ' (mobile)' : ''}</td><td class="num">{int(r.formal)}</td><td class="num">{pct(r.prim26?.[partyMetric])}</td></tr>
      {/each}
    </tbody>
  </table>

  {#if d.abolished22.length}
    <h4>2022 centres with no 2026 counterpart</h4>
    <p class="small">{d.abolished22.map((a) => a.label + (a.type === 'evc' ? ' (EVC)' : '')).join(', ')}.</p>
  {/if}
</article>

<style>
  .district :global(h3) { font-size: 0.98rem; margin-top: 1.4em; border-top: 1px solid var(--rule); padding-top: 0.9em; }
  h4 { font-size: 0.9rem; margin: 1.1em 0 0.4em; }
  .eyebrow { font-size: 0.78rem; color: var(--ink-2); margin: 0 0 2px; text-transform: uppercase; letter-spacing: 0.04em; }
  .title { margin: 0 0 6px; font-size: 1.45rem; }
  .result { display: flex; align-items: center; gap: 4px; margin: 0 0 4px; flex-wrap: wrap; }
  .tppbar { display: flex; height: 14px; border-radius: 3px; overflow: hidden; gap: 2px; }
  .tppbar span { display: block; height: 100%; }
  .tpplabels { display: flex; justify-content: space-between; margin: 4px 0 6px; font-variant-numeric: tabular-nums; }
  tr.sub td:first-child { padding-left: 22px; }
  .booths table { font-size: 0.82rem; }
  .booths th, .booths td { padding: 5px 6px; }
  .linkish { all: unset; color: var(--focus); cursor: pointer; text-decoration: underline; text-decoration-thickness: 1px; }
  .linkish:focus-visible { outline: 3px solid var(--focus); }
  .chip { margin-left: 4px; font-size: 0.68rem; }
</style>
