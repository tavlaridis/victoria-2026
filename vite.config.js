import adapter from '@sveltejs/adapter-static';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vite';
import fs from 'node:fs';

// District and region slugs come from the processed data, so every page is prerendered.
const state = JSON.parse(fs.readFileSync('data/processed/web/state.json', 'utf8'));

export default defineConfig({
  plugins: [
    sveltekit({
      adapter: adapter({ pages: 'build', assets: 'build', strict: true }),
      // GitHub Pages project sites live under /<repo>; the workflow sets BASE_PATH.
      paths: { base: /** @type {'' | `/${string}`} */ (process.env.BASE_PATH ?? '') },
      prerender: {
        entries: [
          '*',
          ...state.districts.map((d) => /** @type {`/${string}`} */ (`/district/${d.slug}`)),
          ...state.lc.map((r) => /** @type {`/${string}`} */ (`/council/${r.slug}`))
        ]
      }
    })
  ],
  server: { fs: { allow: ['data'] } }
});
