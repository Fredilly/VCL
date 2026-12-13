import test from 'node:test';
import assert from 'node:assert/strict';
import { loadModule } from './helpers/load-ts.mjs';

const reuse = loadModule(new URL('../src/same-video-verified-reuse.ts', import.meta.url).pathname);

test('a short model name inside a longer one is the same model', () => {
  assert.equal(reuse.modelNamesContradict('noe', 'neonoe'), false);
  assert.equal(reuse.modelNamesContradict('speedy', 'speedy bandouliere 25'), false);
  assert.equal(reuse.modelNamesContradict('pochette metis', 'pochette'), false);
});

test('different models still contradict', () => {
  assert.equal(reuse.modelNamesContradict('neverfull', 'speedy'), true);
  assert.equal(reuse.modelNamesContradict('side trunk', 'keepall'), true);
});

test('a numeric model code still contradicts a different code and agrees with itself', () => {
  assert.equal(reuse.modelNamesContradict('M14526', 'M14526'), false);
  assert.equal(reuse.modelNamesContradict('M14526', 'M14527'), true);
});

const { compareModelReadings, catalogModelEvidence } = loadModule(new URL('../src/identity-evidence.ts', import.meta.url).pathname);

test('four states distinguish model, family, absent evidence and competing variants', () => {
  for (const [a, b, state] of [
    ['Studio Max', 'studio max', 'agreement'],
    ['Studio', 'Studio Max 15', 'partial_agreement'],
    ['Trail 20', 'Trail 20 Plus', 'partial_agreement'],
    [null, 'Trail 20', 'unknown'],
    ['A1901', 'Studio', 'unknown'],
    ['Trail 20', 'Trail 200', 'contradiction'],
    ['Studio 7 Pro', 'Studio 7 Mini', 'contradiction'],
    ['VX-7', 'VX-70', 'contradiction'],
    ['VX-7', 'VX-7-2', 'contradiction'],
  ]) {
    assert.equal(compareModelReadings(a,b), state);
    assert.equal(compareModelReadings(b,a), state);
  }
  const identity = { family: 'Field Camera', model: 'VX-7', variant_id: 'X0701' };
  assert.equal(catalogModelEvidence('Field Camera', identity), 'partial_agreement');
  assert.equal(catalogModelEvidence('VX-8', identity), 'contradiction');
  assert.equal(catalogModelEvidence('X0701', identity), 'agreement');
});
