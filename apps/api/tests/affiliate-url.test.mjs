import test from 'node:test';
import assert from 'node:assert/strict';
import { loadModule } from './helpers/load-ts.mjs';

const mod = loadModule(new URL('../src/affiliate-url.ts', import.meta.url).pathname, {});

test('affiliate parameters survive canonicalisation', () => {
  const out = mod.preserveTrackingParams(
    'https://merchant.example/products/bag?color=black',
    'https://merchant.example/products/bag?color=black&aff=steph&utm_source=creator&irclickid=abc',
  );
  const url = new URL(out);
  assert.equal(url.searchParams.get('color'), 'black');
  assert.equal(url.searchParams.get('aff'), 'steph');
  assert.equal(url.searchParams.get('utm_source'), 'creator');
  assert.equal(url.searchParams.get('irclickid'), 'abc');
});

test('non-tracking params are not copied from the supplied URL', () => {
  const out = mod.preserveTrackingParams(
    'https://merchant.example/products/bag',
    'https://merchant.example/products/bag?color=red&size=large&aff=steph',
  );
  const url = new URL(out);
  assert.equal(url.searchParams.get('color'), null);
  assert.equal(url.searchParams.get('size'), null);
  assert.equal(url.searchParams.get('aff'), 'steph');
});

test('an invalid supplied URL leaves the canonical URL untouched', () => {
  assert.equal(mod.preserveTrackingParams('https://merchant.example/bag', 'not a url'), 'https://merchant.example/bag');
});
