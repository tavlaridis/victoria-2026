import { getJSON } from '#lib/data.js';
export async function load({ params, fetch }) {
  return { r: await getJSON(`lc/${params.region}.json`, fetch) };
}
