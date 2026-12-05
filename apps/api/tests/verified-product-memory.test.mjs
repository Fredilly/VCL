import test from 'node:test';
import assert from 'node:assert/strict';
import { loadModule } from './helpers/load-ts.mjs';

const memory = loadModule(new URL('../src/verified-product-memory.ts', import.meta.url).pathname, {});
const base = (overrides = {}) => ({
  contentRef: 'youtube:video-a', timestampMs: 1000, cropHash: 'crop-1', canonicalKey: 'product:v1:sku-1',
  similarity: 0.95, confidence: 0.95, verified: true, contradictions: [], rosterRevision: 4,
  model: 'reference-model', createdAt: 1, ...overrides,
});

test('memory is disabled unless explicitly enabled', () => {
  assert.equal(memory.memoryEnabled(undefined), false);
  assert.equal(memory.memoryEnabled({}), false);
  assert.equal(memory.memoryEnabled({ VERIFIED_PRODUCT_MEMORY: 'false' }), false);
  assert.equal(memory.memoryEnabled({ VERIFIED_PRODUCT_MEMORY: 'true' }), true);
});

test('only verified, non-contradictory evidence above the trust bar is admitted', () => {
  const store = memory.createMemoryStore();
  assert.equal(memory.admitAppearance(store, base({ verified: false })).reason, 'unverified');
  assert.equal(memory.admitAppearance(store, base({ contradictions: ['colour contradiction'] })).reason, 'contradicted');
  assert.equal(memory.admitAppearance(store, base({ similarity: 0.79 })).reason, 'below_trust_bar');
  assert.equal(memory.admitAppearance(store, base({ cropHash: '' })).reason, 'incomplete');
  assert.equal(memory.admitAppearance(store, base()).admitted, true);
});

test('an exact crop hit returns identity evidence, not an offer', () => {
  const store = memory.createMemoryStore();
  memory.admitAppearance(store, base());
  const hit = memory.lookupAppearance(store, { contentRef: 'youtube:video-a', cropHash: 'crop-1', rosterRevision: 4 });
  assert.equal(hit.status, 'hit');
  assert.equal(hit.canonicalKey, 'product:v1:sku-1');
  assert.equal(memory.offersFromMemory(), null, 'offers are never served from memory');
});

test('a different selection of the same frame is unseen, not a false hit', () => {
  const store = memory.createMemoryStore();
  memory.admitAppearance(store, base());
  const miss = memory.lookupAppearance(store, { contentRef: 'youtube:video-a', cropHash: 'crop-2', rosterRevision: 4 });
  assert.equal(miss.status, 'miss');
  assert.equal(miss.reason, 'unseen_selection');
});

test('a roster revision revokes older mappings and they stay revoked', () => {
  const store = memory.createMemoryStore();
  memory.admitAppearance(store, base());
  assert.equal(memory.applyRosterRevision(store, 5), 1);
  const lookup = memory.lookupAppearance(store, { contentRef: 'youtube:video-a', cropHash: 'crop-1', rosterRevision: 5 });
  assert.equal(lookup.status, 'revoked');
  // Re-admitting under the new revision is required; the revoked record is not resurrected.
  memory.admitAppearance(store, base({ rosterRevision: 5 }));
  assert.equal(memory.lookupAppearance(store, { contentRef: 'youtube:video-a', cropHash: 'crop-1', rosterRevision: 5 }).status, 'hit');
});

test('a correction revokes every mapping for that canonical key', () => {
  const store = memory.createMemoryStore();
  memory.admitAppearance(store, base());
  memory.admitAppearance(store, base({ cropHash: 'crop-3', timestampMs: 2000 }));
  assert.equal(memory.revokeCanonical(store, 'product:v1:sku-1'), 2);
  assert.equal(memory.lookupAppearance(store, { contentRef: 'youtube:video-a', cropHash: 'crop-1', rosterRevision: 4 }).status, 'revoked');
});
