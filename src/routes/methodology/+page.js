import { getJSON } from '#lib/data.js';
export async function load({ fetch }) {
  return { checks: await getJSON('checks.json', fetch) };
}
