import test from 'node:test';
import assert from 'node:assert/strict';
import { loadModule } from './helpers/load-ts.mjs';

const mod = loadModule(new URL('../src/same-video-verified-reuse.ts', import.meta.url).pathname, {});
const observation = (crop_hash, roster_revision) => ({
  observed_at: '2026-12-06T00:00:00.000Z', reason: 'visual_confirmed', confidence: 0.94,
  visible_text: [], logos_markings: [], distinctive_features: [], shape_silhouette: [],
  style_attributes: [], crop_hash, roster_revision,
});
const candidate = (key, obs) => ({ identity: { canonical_key: key }, mapping: { trusted_observations: obs } });
const lookup = (candidates, crop_hash, roster_revision = 'rev-1') => mod.reuseVerifiedAppearance({ candidates, crop_hash, roster_revision });

test('exact crop and roster revision reuse the verified identity', () => {
  const result = lookup([candidate('carryall', [observation('crop-1', 'rev-1')])], 'crop-1');
  assert.equal(result.canonical_key, 'carryall');
  assert.equal(result.reason, 'verified_evidence_reuse');
  assert.ok(result.confidence >= 0.8);
});

test('a changed frame, changed roster or missing digest is a miss', () => {
  const rows = [candidate('carryall', [observation('crop-1', 'rev-1')])];
  assert.equal(lookup(rows, 'crop-2').mapping, null);
  assert.equal(lookup(rows, 'crop-1', 'rev-2').mapping, null);
  assert.equal(lookup(rows, null).mapping, null);
});

test('evidence tying two identities to one crop is ambiguous and never reused', () => {
  const rows = [
    candidate('carryall', [observation('crop-1', 'rev-1')]),
    candidate('neverfull', [observation('crop-1', 'rev-1')]),
  ];
  const result = lookup(rows, 'crop-1');
  assert.equal(result.mapping, null);
  assert.equal(result.reason, 'ambiguous');
});

test('an observation without provenance fields cannot be reused', () => {
  const rows = [candidate('carryall', [{ ...observation('crop-1', 'rev-1'), crop_hash: undefined, roster_revision: undefined }])];
  assert.equal(lookup(rows, 'crop-1').mapping, null);
});

test('revoked or negatively reviewed identities are never reused', () => {
  const rows = [candidate('carryall', [observation('crop-1', 'rev-1')])];
  const result = mod.reuseVerifiedAppearance({ candidates: rows, crop_hash: 'crop-1', roster_revision: 'rev-1', revoked_canonical_keys: new Set(['carryall']) });
  assert.equal(result.mapping, null);
});
