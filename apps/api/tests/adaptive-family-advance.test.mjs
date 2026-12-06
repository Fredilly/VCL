import test from 'node:test';
import assert from 'node:assert/strict';
import { loadModule } from './helpers/load-ts.mjs';

const mod = loadModule(new URL('../src/same-video-verified-reuse.ts', import.meta.url).pathname, {});
const row = (key, family) => ({ identity: { canonical_key: key, family, title: family, brand: 'Acme', object_type: 'bag' }, mapping: {} });
const cmp = (similarity) => ({ similarity, confidence: 0.95, source: {}, candidate: {}, matching_details: [] });

test('a dominant family advances alone when the next family is clearly behind', () => {
  const candidates = [row('a', 'Alpha'), row('b', 'Beta'), row('c', 'Gamma')];
  const comparisons = new Map([['a', cmp(0.95)], ['b', cmp(0.8)], ['c', cmp(0.7)]]);
  assert.deepEqual(JSON.parse(JSON.stringify(mod.advancingRosterFamiliesCapped({ candidates, comparisons }))), ['alpha']);
});

test('close evidence keeps the normal family cap instead of over-narrowing', () => {
  const candidates = [row('a', 'Alpha'), row('b', 'Beta'), row('c', 'Gamma'), row('d', 'Delta')];
  const comparisons = new Map([['a', cmp(0.95)], ['b', cmp(0.91)], ['c', cmp(0.90)], ['d', cmp(0.89)]]);
  assert.deepEqual(JSON.parse(JSON.stringify(mod.advancingRosterFamiliesCapped({ candidates, comparisons, limit: 3 }))), ['alpha', 'beta', 'gamma']);
});

test('an unexamined family still advances even when one family dominates', () => {
  const candidates = [row('a', 'Alpha'), row('b', 'Beta')];
  const comparisons = new Map([['a', cmp(0.95)]]);
  assert.deepEqual(JSON.parse(JSON.stringify(mod.advancingRosterFamiliesCapped({ candidates, comparisons }))), ['alpha', 'beta']);
});
