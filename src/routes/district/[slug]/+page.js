import { getJSON } from '#lib/data.js';
export async function load({ params, fetch }) {
  return { d: await getJSON(`districts/${params.slug}.json`, fetch) };
}
