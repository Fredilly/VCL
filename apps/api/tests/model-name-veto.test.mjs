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
