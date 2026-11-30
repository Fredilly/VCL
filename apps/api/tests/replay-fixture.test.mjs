import test from 'node:test';
import assert from 'node:assert/strict';
import { validateReplayFixture } from '../../../tools/replay-fixture.mjs';

const valid = () => ({
  captured_at: '2026-11-30T00:00:00.000Z',
  request: { description: { category: 'bag', model_candidate: null }, context: { platform: 'youtube', content_ref: 'abc', timestamp_ms: 1000 }, has_source_image: true },
  response: {
    products: [],
    verification: { top_scores: [{ k: 'product:v1:abc', t: 'Side Trunk', s: .7, c: .9 }] },
  },
  meta: { ms: 1000, cost_usd: .01 },
});

test('a complete capture is a valid replay fixture', () => {
  assert.deepEqual(validateReplayFixture(valid()), { ok: true, problems: [] });
});

test('scores without a canonical key cannot be replayed and are rejected', () => {
  const fixture = valid();
  delete fixture.response.verification.top_scores[0].k;
  const result = validateReplayFixture(fixture);
  assert.equal(result.ok, false);
  assert.ok(result.problems.some(p => p.includes('cannot be attributed')));
});

test('frames, credentials and headers are refused outright', () => {
  const withImage = valid();
  withImage.request.source_image = 'data:image/jpeg;base64,AAAA';
  assert.equal(validateReplayFixture(withImage).ok, false);
  const withHeader = valid();
  withHeader.request.headers = { authorization: 'Bearer secret' };
  assert.equal(validateReplayFixture(withHeader).ok, false);
});
