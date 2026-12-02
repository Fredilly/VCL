import test from 'node:test';
import assert from 'node:assert/strict';
import { loadModule } from './helpers/load-ts.mjs';

const server = loadModule(new URL('../src/server.ts', import.meta.url).pathname, { console: { error() {}, warn() {} } });
const reuse = loadModule(new URL('../src/same-video-verified-reuse.ts', import.meta.url).pathname, {});

const candidate = (key, title) => ({
  identity: { canonical_key: `product:v1:${key}`, model: null, family: title, variant_id: null, visual_references: [], merchant_refs: [], title },
  mapping: { product_id: key, canonical_key: `product:v1:${key}`, destination: `https://catalog.shop/${key}`, title, image_reference: 'https://catalog.shop/x.png' },
});
const comparison = (similarity, confidence) => ({
  source: { subtype: { value: 'bag', confidence: .95, basis: 'image' } },
  candidate: { subtype: { value: 'bag', confidence: .95, basis: 'image' } },
  similarity, confidence, matching_details: [],
});

test('a budget refusal keeps completed comparisons and still abstains from identity', () => {
  const rows = [candidate('a', 'Side Trunk - MM'), candidate('b', 'Speedy Bandouliere'), candidate('c', 'Neverfull Tote')];
  const comparisons = new Map([
    ['product:v1:a', comparison(.94, .95)],
    ['product:v1:b', comparison(.5, .9)],
  ]);
  const result = server.rosterBudgetAbstention({
    retrieval: { roster_count: 3, retrieved_keys: rows.map((row) => row.identity.canonical_key), verified_keys: [], unresolved_keys: [] },
    shortlisted: rows, comparisons, comparable_rows: 2, compared: 2, failures: 3,
    failure_reasons: { image_budget: 3 }, skipped: {},
    usage: { provider: 'test', model: 'test', requests: 1, prompt_tokens: 10, completion_tokens: 5, total_tokens: 15 },
    timing: { image_fetch_ms: 1, model_ms: 2, total_ms: 3, batches: [] },
  });
  // Incomplete coverage can never be an identity claim.
  assert.equal(result.decision.reason, 'roster_exceeds_visual_budget');
  assert.equal(result.decision.mapping, null);
  assert.equal(result.decision.canonical_key, null);
  // Evidence survives.
  assert.equal(result.retrieval.truncated, true);
  assert.equal([...result.retrieval.verified_keys].join(','), 'product:v1:a,product:v1:b');
  assert.equal([...result.retrieval.unresolved_keys].join(','), 'product:v1:c');
  assert.equal(result.comparisons['product:v1:a'].similarity, .94);
  assert.equal(result.top_scores[0].k, 'product:v1:a');
  assert.equal(result.retrieval.coverage.shortlisted, 3);
  assert.equal(result.retrieval.coverage.compared, 2);
  assert.equal(result.retrieval.coverage.preview[0].s, .94);
  assert.equal(result.failure_reasons.image_budget, 3);
  // A completed comparison above the calibrated floors still makes an honest SIMILAR.
  const suggestions = reuse.probableRosterCandidates({
    candidates: rows, comparisons: new Map(Object.entries(result.comparisons)),
    allowDetailLess: true, similarityFloor: .65, confidenceFloor: .8,
  });
  assert.equal(suggestions.length, 1);
  assert.equal(suggestions[0].candidate.identity.canonical_key, 'product:v1:a');
});

test('a budget refusal with no completed comparison still reports the coverage gap', () => {
  const rows = [candidate('a', 'Side Trunk - MM')];
  const result = server.rosterBudgetAbstention({
    retrieval: { roster_count: 1, retrieved_keys: ['product:v1:a'], verified_keys: [], unresolved_keys: [] },
    shortlisted: rows, comparisons: new Map(), comparable_rows: 0, compared: 0, failures: 1,
    failure_reasons: { image_budget: 1 }, skipped: { no_reference: 1 },
  });
  assert.equal(result.decision.mapping, null);
  assert.equal([...result.retrieval.verified_keys].length, 0);
  assert.equal([...result.retrieval.unresolved_keys].join(','), 'product:v1:a');
  assert.equal(result.retrieval.coverage.skipped.no_reference, 1);
  assert.equal(result.top_scores.length, 0);
});
