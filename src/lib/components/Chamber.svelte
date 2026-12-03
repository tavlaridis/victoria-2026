<script>
  // Hemicycle of `total` seats. `members`: [{ code, party, likely? }], grouped left-to-right by SEAT_ORDER.
  // Likely (projected but not certain) seats are drawn lighter with a dashed ring; unfilled seats are hollow.
  import { COLORS, SEAT_ORDER } from '#lib/parties.js';
  let { members = [], total = 40, title } = $props();
  const ROWS = 4;
  const W = 320, H = 176, cx = 160, cy = 166, r0 = 70, r1 = 150;
  const seats = $derived.by(() => {
    const radii = Array.from({ length: ROWS }, (_, i) => r0 + ((r1 - r0) * i) / (ROWS - 1));
    const sum = radii.reduce((a, b) => a + b, 0);
    let counts = radii.map((r) => Math.round((total * r) / sum));
    counts[ROWS - 1] += total - counts.reduce((a, b) => a + b, 0);
    const pts = [];
    radii.forEach((r, i) => {
      for (let j = 0; j < counts[i]; j++) {
        const a = Math.PI - (Math.PI * (j + 0.5)) / counts[i];
        pts.push({ x: cx + r * Math.cos(a), y: cy - r * Math.sin(a), a });
      }
    });
    return pts.sort((p, q) => q.a - p.a);
  });
  const ordered = $derived(
    [...members].sort((a, b) => SEAT_ORDER.indexOf(a.code) - SEAT_ORDER.indexOf(b.code) || Number(!!a.likely) - Number(!!b.likely) || String(a.party).localeCompare(String(b.party)))
  );
  const nLikely = $derived(members.filter((m) => m.likely).length);
</script>

<figure class="chamber">
  <svg viewBox="0 0 {W} {H}" role="img" aria-label="{title}: {members.length} of {total} seats filled{nLikely ? `, ${nLikely} of them likely rather than won` : ''}">
    {#each seats as p, i}
      {@const m = ordered[i]}
      <circle
        cx={p.x} cy={p.y} r="8.2"
        fill={m ? COLORS[m.code] : '#fff'}
        fill-opacity={m?.likely ? 0.45 : 1}
        stroke={m ? (m.likely ? COLORS[m.code] : '#fff') : '#bdbdbd'}
        stroke-width={m ? (m.likely ? 1.6 : 2) : 1.2}
        stroke-dasharray={m ? (m.likely ? '2.5 2' : '') : '2 2'}
      >
        <title>{m ? `${m.party}${m.likely ? ' (likely)' : ''}` : 'Not yet determined'}</title>
      </circle>
    {/each}
    <text x={cx} y={cy - 8} text-anchor="middle" class="t">{members.length ? members.length : '—'}</text>
  </svg>
  <figcaption>{title}</figcaption>
</figure>

<style>
  .chamber { margin: 0; text-align: center; }
  svg { width: 100%; max-width: 360px; height: auto; }
  .t { font-size: 22px; font-weight: 700; fill: var(--ink); }
  figcaption { font-weight: 600; font-size: 0.9rem; }
</style>
