import test from 'node:test';
import assert from 'node:assert/strict';
import { loadModule } from './helpers/load-ts.mjs';

const server = loadModule(new URL('../src/server.ts', import.meta.url).pathname, { console: { error() {}, warn() {} } });
const o = (value, confidence = .95) => ({ value, confidence, basis: 'image' });
const comparison = (source, candidate) => ({ source, candidate, similarity: .9, confidence: .95, matching_details: [] });

test('candidate readings expose the attribute evidence and the applied veto', () => {
  const readings = server.candidateReadings({
    'product:v1:a': comparison({ material: o('monogram canvas'), color: o('brown') }, { material: o('canvas and leather', .9), color: o('brown') }),
    'product:v1:b': comparison({ material: o('leather'), color: o('brown') }, { material: o('canvas'), color: o('brown') }),
  });
  assert.equal(readings.length, 2);
  assert.deepEqual([...readings[0].source.material], ['monogram canvas', 0.95, 'image']);
  assert.deepEqual([...readings[0].candidate.material], ['canvas and leather', 0.9, 'image']);
  assert.equal(readings[0].veto, null);
  assert.equal(readings[1].veto, 'material');
  assert.ok(readings.every((reading) => !('title' in reading) && !('destination' in reading) && !('image' in reading)));
});

test('missing comparisons produce an empty reading set, not an error', () => {
  assert.equal(server.candidateReadings(undefined).length, 0);
  assert.equal(server.candidateReadings({}).length, 0);
});
