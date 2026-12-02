import test from 'node:test';
import assert from 'node:assert/strict';
import { loadModule } from './helpers/load-ts.mjs';

const server = loadModule(new URL('../src/server.ts', import.meta.url).pathname, { console: { error() {}, warn() {} } });
const row = (key, color) => ({ identity: { canonical_key: `product:v1:${key}`, color, model: null, family: 'side trunk', variant_id: null, visual_references: [], merchant_refs: [] }, mapping: { product_id: key, destination: `https://shop/${key}` } });

test('variants whose declared colour contradicts the crop are not compared', () => {
  const rows = [row('brown', 'Brown'), row('tan', 'Tan'), row('black', 'Black'), row('silver', 'Silver'), row('unknown', null)];
  const { kept, dropped } = server.rowsCompatibleWithObservedColor(rows, 'brown');
  assert.equal(dropped, 2);
  assert.equal(kept.map((item) => item.identity.canonical_key).join(','), 'product:v1:brown,product:v1:tan,product:v1:unknown');
});

test('no observed colour, or a filter that would empty the shortlist, changes nothing', () => {
  const rows = Array.from({ length: 6 }, (_, index) => row(`black-${index}`, 'Black'));
  assert.equal(server.rowsCompatibleWithObservedColor(rows, null).dropped, 0);
  assert.equal(server.rowsCompatibleWithObservedColor(rows, 'brown').dropped, 0, 'never reduce below two rows');
});

test('commerce comparison cap is twelve per click', () => {
  assert.equal(server.MAX_COMMERCE_COMPARISONS, 12);
});
