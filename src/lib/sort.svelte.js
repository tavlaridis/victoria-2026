// Sort state shared by the sortable tables.
export class Sorter {
  key = $state('');
  dir = $state(-1);
  constructor(key, dir = -1) {
    this.key = key;
    this.dir = dir;
  }
  toggle(key, defaultDir = -1) {
    if (this.key === key) this.dir = -this.dir;
    else { this.key = key; this.dir = defaultDir; }
  }
  /** `get` maps (row, key) to a sortable value; nulls always sort last. */
  apply(rows, get) {
    const k = this.key, d = this.dir;
    return [...rows].sort((a, b) => {
      const x = get(a, k), y = get(b, k);
      if (x == null && y == null) return 0;
      if (x == null) return 1;
      if (y == null) return -1;
      return (typeof x === 'string' ? x.localeCompare(y) : x - y) * d;
    });
  }
  aria(key) {
    return this.key === key ? (this.dir > 0 ? 'ascending' : 'descending') : 'none';
  }
}
