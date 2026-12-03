<script>
  /** Sortable column header. */
  let { sorter, key, num = false, defaultDir = -1, children } = $props();
</script>

<th aria-sort={sorter.aria(key)} class:num>
  <button class="sort" onclick={() => sorter.toggle(key, defaultDir)}>
    {@render children()}
    <span aria-hidden="true" class="arrow">{sorter.key === key ? (sorter.dir > 0 ? '▲' : '▼') : '↕'}</span>
  </button>
</th>

<style>
  .arrow { font-size: 0.65rem; color: var(--ink-3); }
  th.num { text-align: right; }
</style>
