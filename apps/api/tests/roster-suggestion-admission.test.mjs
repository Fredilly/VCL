import test from 'node:test';
import assert from 'node:assert/strict';
import { loadModule } from './helpers/load-ts.mjs';

const reuse = loadModule(new URL('../src/same-video-verified-reuse.ts', import.meta.url).pathname, {});

const candidate = (key, model) => ({
  identity: { canonical_key: `product:v1:${key}`, model, family: 'side trunk', variant_id: model, visual_references: [], merchant_refs: [] },
  mapping: { product_id: key, destination: 'https://www.fashionphile.com/products/x', title: model, image_reference: `https://api.vcl.article6.org/product-reference/${'a'.repeat(64)}` },
});
const comparison = (similarity, confidence) => ({
  source: { subtype: { value: 'bag', confidence: .95, basis: 'image' }, color: { value: 'brown', confidence: .95, basis: 'image' } },
  candidate: { subtype: { value: 'bag', confidence: .95, basis: 'image' }, color: { value: 'brown', confidence: .95, basis: 'image' } },
  similarity, confidence, matching_details: [],
});

test('a 0.94 roster comparison with no matching_details still qualifies as a SIMILAR suggestion', () => {
  const candidates = [candidate('1p2jw6h15hbudp', 'Side Trunk - MM'), candidate('1mqbfvl1kcy33h', 'Side Trunk - Silver')];
  const comparisons = new Map([
    ['product:v1:1p2jw6h15hbudp', comparison(.94, .95)],
    ['product:v1:1mqbfvl1kcy33h', comparison(.92, .95)],
  ]);
  const out = reuse.probableRosterCandidates({ candidates, comparisons, allowDetailLess: true, similarityFloor: .65, confidenceFloor: .8 });
  assert.equal(out.length, 2, 'both clear the floors');
  assert.equal(out[0].candidate.identity.model, 'Side Trunk - MM', 'best first');
});

test('qualified material readings do not empty the suggestion panel', () => {
  // Production shape: the crop reads "monogram canvas", the listing image reads
  // "canvas and leather" (leather trim). Treating those as a contradiction vetoed
  // every 0.75-0.94 candidate, so the panel held commerce alone.
  const candidates = [candidate('1p2jw6h15hbudp', 'Side Trunk - MM'), candidate('1mqbfvl1kcy33h', 'Side Trunk - Silver')];
  const withMaterial = (similarity) => ({
    ...comparison(similarity, .95),
    source: { ...comparison(similarity, .95).source, material: { value: 'monogram canvas', confidence: .95, basis: 'image' } },
    candidate: { ...comparison(similarity, .95).candidate, material: { value: 'canvas and leather', confidence: .95, basis: 'image' } },
  });
  const comparisons = new Map([
    ['product:v1:1p2jw6h15hbudp', withMaterial(.94)],
    ['product:v1:1mqbfvl1kcy33h', withMaterial(.92)],
  ]);
  const out = reuse.probableRosterCandidates({ candidates, comparisons, allowDetailLess: true, similarityFloor: .65, confidenceFloor: .8 });
  assert.equal(out.length, 2);
});

test('a genuinely different material still withholds the suggestion', () => {
  const candidates = [candidate('1p2jw6h15hbudp', 'Side Trunk - MM')];
  const different = {
    ...comparison(.94, .95),
    source: { ...comparison(.94, .95).source, material: { value: 'canvas', confidence: .95, basis: 'image' } },
    candidate: { ...comparison(.94, .95).candidate, material: { value: 'leather', confidence: .95, basis: 'image' } },
  };
  const out = reuse.probableRosterCandidates({
    candidates, comparisons: new Map([['product:v1:1p2jw6h15hbudp', different]]),
    allowDetailLess: true, similarityFloor: .65, confidenceFloor: .8,
  });
  assert.equal(out.length, 0);
});

test('two roster handles for one product collapse to one suggestion', () => {
  const candidate = (key, title, model = null) => ({
    identity: { canonical_key: `product:v1:${key}`, model, family: 'trunkie', variant_id: model, visual_references: [], merchant_refs: [], title },
    mapping: { product_id: key, destination: `https://shop/${key}`, title, image_reference: `https://api.vcl.article6.org/product-reference/${'a'.repeat(64)}` },
  });
  const candidates = [candidate('m14526', 'Louis Vuitton Trunkie Bag Monogram', 'M14526'), candidate('imported', 'Trunkie Bag')];
  const comparisons = new Map([
    ['product:v1:m14526', comparison(.72, .88)],
    ['product:v1:imported', comparison(.72, .88)],
  ]);
  const out = reuse.probableRosterCandidates({ candidates, comparisons, allowDetailLess: true, similarityFloor: .65, confidenceFloor: .8 });
  assert.equal(out.length, 1, 'one product, one suggestion');
  assert.equal(reuse.duplicateRosterSuggestion(candidates[0], candidates[1]), true);
});

test('genuine size variants stay separate suggestions', () => {
  const candidate = (key, title) => ({
    identity: { canonical_key: `product:v1:${key}`, model: null, family: 'speedy', variant_id: null, visual_references: [], merchant_refs: [], title },
    mapping: { product_id: key, destination: `https://shop/${key}`, title, image_reference: `https://api.vcl.article6.org/product-reference/${'a'.repeat(64)}` },
  });
  const candidates = [candidate('y25', 'Speedy Bag Bandouliere - Yellow 25'), candidate('y40', 'Speedy Bag Bandouliere - Yellow 40')];
  const comparisons = new Map([
    ['product:v1:y25', comparison(.92, .95)],
    ['product:v1:y40', comparison(.92, .95)],
  ]);
  const out = reuse.probableRosterCandidates({ candidates, comparisons, allowDetailLess: true, similarityFloor: .65, confidenceFloor: .8 });
  assert.equal(out.length, 2);
  assert.equal(reuse.duplicateRosterSuggestion(candidates[0], candidates[1]), false);
});
