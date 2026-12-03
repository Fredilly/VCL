import test from 'node:test';
import assert from 'node:assert/strict';
import { loadModule } from './helpers/load-ts.mjs';

const server = loadModule(new URL('../src/server.ts', import.meta.url).pathname, { console: { error() {}, warn() {} } });

test('a family counts as identified only when a representative reached the firm bar', () => {
  assert.equal(server.rosterFamilyIdentified({ advancing: ['trunkie bag'], best_similarity: 0.65 }), false);
  assert.equal(server.rosterFamilyIdentified({ advancing: ['multipass'], best_similarity: 0.94 }), true);
  assert.equal(server.rosterFamilyIdentified({ advancing: [], best_similarity: 0.95 }), false);
  assert.equal(server.rosterFamilyIdentified(null), false);
  assert.equal(server.rosterFamilyIdentified({ advancing: ['x'], best_similarity: null }), false);
});
