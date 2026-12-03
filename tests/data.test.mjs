// npm test — data reconciliation and integrity tests against data/processed (run `npm run data` first).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { load2026 } from '../scripts/build/la-2026.mjs';
import { load2022 } from '../scripts/build/la-2022.mjs';
import { loadLC } from '../scripts/build/lc.mjs';
import { runChecks } from '../scripts/build/checks.mjs';
import { parseStateIndex } from '../scripts/lib/vec-html.mjs';
import { parseAddressLine } from '../scripts/lib/address.mjs';
import { partyCode } from '../scripts/lib/parties.mjs';

const WEB = 'data/processed/web';
const state = JSON.parse(fs.readFileSync(`${WEB}/state.json`, 'utf8'));
const results = runChecks({
  n26: load2026(),
  o22: load2022(),
  stateIdx: parseStateIndex(fs.readFileSync('data/raw/2026/vec_html/_index.html', 'utf8')),
  lc: loadLC(),
  state,
  districts: state.districts,
  outDir: WEB
});

for (const r of results) {
  test(r.name, { skip: !r.ok && r.severity === 'warn' ? `warning: ${r.detail}` : false }, () => {
    assert.ok(r.ok, r.detail);
  });
}

test('state.json has 88 districts and a seat holder for each in 2022', () => {
  assert.equal(state.districts.length, 88);
  assert.equal(Object.values(state.seats.y2022).reduce((a, b) => a + b, 0), 88);
});

test('2PP is only present where the 2026 2CP is ALP v Coalition', () => {
  for (const d of state.districts) {
    if (d.tpp) assert.match(d.ncp, /^(ALPv(LIB|NAT)|(LIB|NAT)vALP)$/, d.slug);
  }
});

test('No statewide 2026 2PP is invented', () => assert.equal(state.tpp.y2026, null));

test('address parser', () => {
  assert.deepEqual(parseAddressLine('Shop M2/324-328 Hampshire Road').road, 'HAMPSHIRE');
  assert.equal(parseAddressLine('Corner of Bent Street and Queen Street').kind, 'corner');
  assert.equal(parseAddressLine('204A Doveton Street South').suffix, 'SOUTH');
});

test('party codes', () => {
  assert.equal(partyCode('Australian Labor Party - Victorian Branch'), 'ALP');
  assert.equal(partyCode('One Nation Victoria'), 'ONP');
  assert.equal(partyCode("Pauline Hanson's One Nation"), 'ONP');
  assert.equal(partyCode('The Nationals'), 'NAT');
  assert.equal(partyCode(''), 'IND');
});
