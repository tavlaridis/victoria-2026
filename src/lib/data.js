import { asset } from '$app/paths';

const cache = new Map();
/** Fetch a JSON file from static/data once per session. Pass SvelteKit's `fetch` during load. */
export function getJSON(path, f = fetch) {
  if (!cache.has(path)) {
    const p = f(asset(`data/${path}`)).then((r) => {
      if (!r.ok) throw new Error(`${r.status} ${path}`);
      return r.json();
    });
    p.catch(() => cache.delete(path));
    cache.set(path, p);
  }
  return cache.get(path);
}
