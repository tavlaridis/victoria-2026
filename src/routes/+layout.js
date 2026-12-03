import { getJSON } from '#lib/data.js';
export const prerender = true;
export const trailingSlash = 'always';
export async function load({ fetch }) {
  return { state: await getJSON('state.json', fetch) };
}
