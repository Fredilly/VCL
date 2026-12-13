import assert from 'node:assert/strict';
import test from 'node:test';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadModule } from './helpers/load-ts.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const mod = loadModule(resolve(here, '../src/same-video-verified-reuse.ts'));

const mapping = {
  platform: 'youtube',
  content_ref: 'youtube:video-1',
  scope: 'time_window',
  timestamp_start_ms: 1000,
  timestamp_end_ms: 9000,
  object_type: 't-shirt',
  brand: '',
  product_id: 'merchant-item-1',
  title: 'Building is my Love Language Black Oversized Tee',
  destination: 'https://www.ebay.com/itm/merchant-item-1',
  provider: 'ebay',
  canonical_key: 'product:v1:shirt',
  provenance: 'admin_verified',
};

const identity = {
  canonical_key: 'product:v1:shirt',
  title: mapping.title,
  brand: null,
  model: null,
  object_type: 't-shirt',
  visible_text: ['BUILDING IS MY LOVE LANGUAGE'],
  color: 'black',
  material: 'cotton',
  style_attributes: ['oversized'],
  logos_markings: ['building is my love language text'],
  distinctive_features: ['embossed tonal text graphic'],
  shape_silhouette: ['short sleeve oversized tee'],
  normalized_fingerprint: 'test',
  provenance: 'admin_verified',
  verified_at: '2026-09-25T00:00:00.000Z',
  merchant_refs: [],
};

const description = {
  category: 'apparel',
  subcategory: 't-shirt',
  brand_candidate: null,
  model_candidate: null,
  color: 'black',
  material: 'cotton',
  style_attributes: ['oversized'],
  visible_text: ['BUILDING', 'IS MY LOVE', 'LANGUAGE'],
  logos_markings: ['building is my love language'],
  distinctive_features: ['embossed tonal text graphic'],
  hardware_details: [],
  shape_silhouette: ['short sleeve oversized tee'],
  search_terms: ['building is my love language shirt'],
  confidence: 0.9,
  identity_confidence: 0.1,
};

const visualMatch = {
  source: {
    subtype: { value: 't-shirt', confidence: 0.98, basis: 'image' },
    color: { value: 'black', confidence: 0.96, basis: 'image' },
    sleeve: { value: 'short', confidence: 0.94, basis: 'image' },
  },
  candidate: {
    subtype: { value: 't-shirt', confidence: 0.99, basis: 'image' },
    color: { value: 'black', confidence: 0.96, basis: 'image' },
    sleeve: { value: 'short', confidence: 0.93, basis: 'image' },
  },
  similarity: 0.96,
  confidence: 0.94,
  matching_details: ['same tonal chest lettering layout', 'same oversized short sleeve silhouette'],
};

test('same shirt later in same video becomes only a fingerprint candidate before visual confirmation', () => {
  const result = mod.chooseSameVideoVerifiedReuse({ description, candidates: [{ mapping, identity }] });
  assert.equal(result.mapping?.product_id, 'merchant-item-1');
  assert.equal(result.canonical_key, 'product:v1:shirt');
  assert.equal(result.reason, 'fingerprint_candidate');
  assert.equal(result.requires_visual, true);
});

test('high visual agreement confirms the canonical identity as reusable', () => {
  const candidate = mod.chooseSameVideoVerifiedReuse({ description, candidates: [{ mapping, identity }] });
  const result = mod.confirmSameVideoVisual(candidate, visualMatch);
  assert.equal(result.mapping?.product_id, 'merchant-item-1');
  assert.equal(result.reason, 'visual_confirmed');
  assert.ok(result.confidence >= 0.96);
  assert.equal(result.requires_visual, false);
});

test('same slogan with materially different pixels stays unverified', () => {
  const candidate = mod.chooseSameVideoVerifiedReuse({ description, candidates: [{ mapping, identity }] });
  const result = mod.confirmSameVideoVisual(candidate, {
    ...visualMatch,
    similarity: 0.74,
    confidence: 0.94,
    matching_details: ['same black t-shirt category'],
  });
  assert.equal(result.mapping, null);
  assert.equal(result.reason, 'visual_rejected');
});

test('visual attribute contradiction fails closed even at high similarity', () => {
  const candidate = mod.chooseSameVideoVerifiedReuse({ description, candidates: [{ mapping, identity }] });
  const result = mod.confirmSameVideoVisual(candidate, {
    ...visualMatch,
    candidate: {
      ...visualMatch.candidate,
      color: { value: 'white', confidence: 0.97, basis: 'image' },
    },
    similarity: 0.97,
  });
  assert.equal(result.mapping, null);
  assert.equal(result.reason, 'visual_rejected');
});

test('legacy identity with slogan but no rich fingerprint remains eligible for visual confirmation', () => {
  const legacy = {
    ...identity,
    color: undefined,
    material: undefined,
    style_attributes: undefined,
    logos_markings: undefined,
    distinctive_features: undefined,
    shape_silhouette: undefined,
  };
  const result = mod.chooseSameVideoVerifiedReuse({ description, candidates: [{ mapping, identity: legacy }] });
  assert.equal(result.mapping?.product_id, 'merchant-item-1');
  assert.equal(result.requires_visual, true);
});



test('weak OCR can still reach visual confirmation from strong structural agreement', () => {
  const result = mod.chooseSameVideoVerifiedReuse({
    description: {
      ...description,
      visible_text: [],
      logos_markings: [],
      search_terms: ['black t-shirt'],
    },
    candidates: [{ mapping, identity }],
  });
  assert.equal(result.mapping?.product_id, 'merchant-item-1');
  assert.equal(result.reason, 'fingerprint_candidate');
  assert.equal(result.requires_visual, true);

  const confirmed = mod.confirmSameVideoVisual(result, visualMatch);
  assert.equal(confirmed.mapping?.product_id, 'merchant-item-1');
  assert.equal(confirmed.reason, 'visual_confirmed');
});

test('generic same-category item does not become a reuse candidate', () => {
  const result = mod.chooseSameVideoVerifiedReuse({
    description: {
      ...description,
      visible_text: [],
      logos_markings: [],
      distinctive_features: ['graphic front'],
      shape_silhouette: ['short sleeve'],
      style_attributes: [],
      search_terms: ['black oversized t-shirt'],
    },
    candidates: [{ mapping, identity }],
  });
  assert.equal(result.mapping, null);
  assert.equal(result.reason, 'weak_evidence');
});

test('explicit brand contradiction blocks reuse before visual verification', () => {
  const brandedIdentity = { ...identity, brand: 'Nike' };
  const result = mod.chooseSameVideoVerifiedReuse({
    description: { ...description, brand_candidate: 'Adidas' },
    candidates: [{ mapping, identity: brandedIdentity }],
  });
  assert.equal(result.mapping, null);
  assert.equal(result.reason, 'brand_conflict');
});

test('explicit model contradiction blocks reuse before visual verification', () => {
  const modeledIdentity = { ...identity, model: 'MODEL-A' };
  const result = mod.chooseSameVideoVerifiedReuse({
    description: { ...description, model_candidate: 'MODEL-B' },
    candidates: [{ mapping, identity: modeledIdentity }],
  });
  assert.equal(result.mapping, null);
  assert.equal(result.reason, 'model_conflict');
});

test('two different canonical products matching the same evidence fail closed as ambiguous', () => {
  const secondMapping = { ...mapping, product_id: 'merchant-item-2', canonical_key: 'product:v1:shirt-2' };
  const secondIdentity = { ...identity, canonical_key: 'product:v1:shirt-2' };
  const result = mod.chooseSameVideoVerifiedReuse({
    description,
    candidates: [{ mapping, identity }, { mapping: secondMapping, identity: secondIdentity }],
  });
  assert.equal(result.mapping, null);
  assert.equal(result.reason, 'ambiguous');
});

test('exact stored and observed model is strong enough without extra visual call', () => {
  const modeledIdentity = { ...identity, model: 'SKU-123' };
  const result = mod.chooseSameVideoVerifiedReuse({
    description: { ...description, visible_text: [], model_candidate: 'SKU-123' },
    candidates: [{ mapping, identity: modeledIdentity }],
  });
  assert.equal(result.mapping?.product_id, 'merchant-item-1');
  assert.equal(result.reason, 'model_exact');
  assert.equal(result.confidence, 1);
  assert.equal(result.requires_visual, false);
});


test('same-video canonical candidate reaches visual selection even when OCR and structure are weak', () => {
  const weak = {
    ...description,
    visible_text: [],
    logos_markings: [],
    distinctive_features: [],
    shape_silhouette: [],
    style_attributes: [],
    search_terms: [],
  };
  const eligible = mod.eligibleSameVideoCanonicalCandidates({
    description: weak,
    candidates: [{ mapping, identity }],
  });
  assert.equal(eligible.length, 1);

  const winner = mod.selectSameVideoVisualWinner({
    candidates: eligible,
    comparisons: new Map([[identity.canonical_key, visualMatch]]),
  });
  assert.equal(winner.mapping?.product_id, 'merchant-item-1');
  assert.equal(winner.reason, 'visual_confirmed');
});

test('multiple visually confirmed canonical products fail closed as ambiguous', () => {
  const secondMapping = { ...mapping, product_id: 'merchant-item-2', canonical_key: 'product:v1:shirt-2' };
  const secondIdentity = { ...identity, canonical_key: 'product:v1:shirt-2' };
  const eligible = mod.eligibleSameVideoCanonicalCandidates({
    description,
    candidates: [{ mapping, identity }, { mapping: secondMapping, identity: secondIdentity }],
  });
  const winner = mod.selectSameVideoVisualWinner({
    candidates: eligible,
    comparisons: new Map([
      [identity.canonical_key, visualMatch],
      [secondIdentity.canonical_key, { ...visualMatch, similarity: 0.95 }],
    ]),
  });
  assert.equal(winner.mapping, null);
  assert.equal(winner.reason, 'ambiguous');
});

test('visually weak canonical candidate stays non-exact', () => {
  const eligible = mod.eligibleSameVideoCanonicalCandidates({
    description,
    candidates: [{ mapping, identity }],
  });
  const winner = mod.selectSameVideoVisualWinner({
    candidates: eligible,
    comparisons: new Map([[identity.canonical_key, { ...visualMatch, similarity: 0.8 }]]),
  });
  assert.equal(winner.mapping, null);
  assert.equal(winner.reason, 'visual_rejected');
});


test('unique same-video canonical match at 0.90/0.90 is visually confirmed', () => {
  const candidate = mod.chooseSameVideoVerifiedReuse({ description, candidates: [{ mapping, identity }] });
  const result = mod.confirmSameVideoVisual(candidate, {
    ...visualMatch,
    similarity: 0.90,
    confidence: 0.90,
  });
  assert.equal(result.mapping?.product_id, 'merchant-item-1');
  assert.equal(result.reason, 'visual_confirmed');
});

test('same-video visual confirmation still rejects below 0.90 confidence', () => {
  const candidate = mod.chooseSameVideoVerifiedReuse({ description, candidates: [{ mapping, identity }] });
  const result = mod.confirmSameVideoVisual(candidate, {
    ...visualMatch,
    similarity: 0.94,
    confidence: 0.89,
  });
  assert.equal(result.mapping, null);
  assert.equal(result.reason, 'visual_rejected');
});


test('multiple merchant offers can independently inherit the same canonical exact identity', () => {
  const offers = [{ id: 'offer-a' }, { id: 'offer-b' }, { id: 'lookalike' }];
  const comparisons = new Map([
    ['offer-a', { ...visualMatch, similarity: 0.94, confidence: 0.94 }],
    ['offer-b', { ...visualMatch, similarity: 0.91, confidence: 0.93 }],
    ['lookalike', { ...visualMatch, similarity: 0.79, confidence: 0.95 }],
  ]);

  const exact = mod.canonicalVisualExactOfferIds({ mapping, products: offers, comparisons });
  assert.equal(exact.has('offer-a'), true);
  assert.equal(exact.has('offer-b'), true);
  assert.equal(exact.has('lookalike'), false);
});

test('same-slogan offer with a critical visual contradiction does not inherit exact', () => {
  const comparisons = new Map([
    ['offer-a', {
      ...visualMatch,
      similarity: 0.96,
      confidence: 0.96,
      candidate: {
        ...visualMatch.candidate,
        color: { value: 'white', confidence: 0.97, basis: 'image' },
      },
    }],
  ]);

  const exact = mod.canonicalVisualExactOfferIds({
    mapping,
    products: [{ id: 'offer-a' }],
    comparisons,
  });
  assert.equal(exact.has('offer-a'), false);
});


test('unique promoted track reconnects from distinctive fragmented slogan without visual comparison', () => {
  const promoted = { ...mapping, track_id: identity.canonical_key };
  const result = mod.distinctiveTextSameVideoReuse({
    description,
    candidates: [{ mapping: promoted, identity }],
  });
  assert.equal(result.mapping?.product_id, 'merchant-item-1');
  assert.equal(result.reason, 'distinctive_text_exact');
  assert.equal(result.requires_visual, false);
});

test('distinctive text shortcut does not apply to legacy non-track mappings', () => {
  const result = mod.distinctiveTextSameVideoReuse({
    description,
    candidates: [{ mapping, identity }],
  });
  assert.equal(result.mapping, null);
});

test('two promoted tracks matching the same distinctive text fail closed as ambiguous', () => {
  const promoted = { ...mapping, track_id: identity.canonical_key };
  const secondIdentity = { ...identity, canonical_key: 'product:v1:shirt-2' };
  const secondMapping = {
    ...mapping,
    product_id: 'merchant-item-2',
    canonical_key: secondIdentity.canonical_key,
    track_id: secondIdentity.canonical_key,
  };
  const result = mod.distinctiveTextSameVideoReuse({
    description,
    candidates: [
      { mapping: promoted, identity },
      { mapping: secondMapping, identity: secondIdentity },
    ],
  });
  assert.equal(result.mapping, null);
  assert.equal(result.reason, 'ambiguous');
});

test('different distinctive slogan does not reconnect to promoted track', () => {
  const promoted = { ...mapping, track_id: identity.canonical_key };
  const result = mod.distinctiveTextSameVideoReuse({
    description: {
      ...description,
      visible_text: ['EATING IS MY LOVE LANGUAGE'],
      logos_markings: ['eating is my love language'],
      search_terms: ['eating is my love language shirt'],
    },
    candidates: [{ mapping: promoted, identity }],
  });
  assert.equal(result.mapping, null);
});


test('VPM candidate set excludes legacy canonical mappings once explicit memories exist', () => {
  const promoted = { ...mapping, track_id: identity.canonical_key };
  const legacyIdentity = { ...identity, canonical_key: 'product:v1:legacy' };
  const legacyMapping = { ...mapping, product_id: 'legacy-item', canonical_key: legacyIdentity.canonical_key };
  const result = mod.verifiedProductMemoryCandidates({
    description,
    candidates: [
      { mapping: promoted, identity },
      { mapping: legacyMapping, identity: legacyIdentity },
    ],
  });
  assert.equal(result.length, 1);
  assert.equal(result[0].mapping.product_id, 'merchant-item-1');
});

test('occluded VPM product remains eligible from compatible object evidence without lowering Exact', () => {
  const promoted = { ...mapping, track_id: identity.canonical_key };
  const occluded = {
    ...description,
    visible_text: [],
    logos_markings: [],
    search_terms: ['black oversized t-shirt'],
  };
  const result = mod.verifiedProductMemoryCandidates({
    description: occluded,
    candidates: [{ mapping: promoted, identity }],
  });
  assert.equal(result.length, 1);

  const winner = mod.selectSameVideoVisualWinner({
    candidates: result,
    comparisons: new Map([[identity.canonical_key, visualMatch]]),
  });
  assert.equal(winner.mapping?.product_id, 'merchant-item-1');
  assert.equal(winner.reason, 'visual_confirmed');
});

test('occluded VPM product still fails closed on weak visual evidence', () => {
  const promoted = { ...mapping, track_id: identity.canonical_key };
  const occluded = { ...description, visible_text: [], logos_markings: [], search_terms: ['black t-shirt'] };
  const result = mod.verifiedProductMemoryCandidates({
    description: occluded,
    candidates: [{ mapping: promoted, identity }],
  });
  const winner = mod.selectSameVideoVisualWinner({
    candidates: result,
    comparisons: new Map([[identity.canonical_key, { ...visualMatch, similarity: 0.84, confidence: 0.96 }]]),
  });
  assert.equal(winner.mapping, null);
  assert.equal(winner.reason, 'visual_rejected');
});

test('VPM color drift stays eligible until strict visual verification', () => {
  const promoted = { ...mapping, track_id: identity.canonical_key };
  const result = mod.verifiedProductMemoryCandidates({
    description: { ...description, color: 'white', visible_text: [], logos_markings: [] },
    candidates: [{ mapping: promoted, identity }],
  });
  assert.equal(result.length, 1);

  const winner = mod.selectSameVideoVisualWinner({
    candidates: result,
    comparisons: new Map([[identity.canonical_key, {
      ...visualMatch,
      source: {
        ...visualMatch.source,
        color: { value: 'white', confidence: 0.97, basis: 'image' },
      },
      candidate: {
        ...visualMatch.candidate,
        color: { value: 'black', confidence: 0.97, basis: 'image' },
      },
    }]]),
  });
  assert.equal(winner.mapping, null);
  assert.equal(winner.reason, 'visual_rejected');
});

test('same promoted bag track survives handbag/shoulder-bag wording drift', () => {
  const bagIdentity = {
    ...identity,
    canonical_key: 'product:v1:multipass',
    object_type: 'Shoulder Bag',
    brand: 'Louis Vuitton',
    model: 'M3A285',
    color: 'burgundy',
  };
  const promoted = {
    ...mapping,
    canonical_key: bagIdentity.canonical_key,
    track_id: bagIdentity.canonical_key,
    object_type: 'Shoulder Bag',
    brand: 'Louis Vuitton',
    product_id: 'M3A285',
  };
  const laterFrame = {
    ...description,
    category: 'Bags',
    subcategory: 'Handbag',
    brand_candidate: 'Louis Vuitton',
    model_candidate: null,
    color: 'red',
    visible_text: [],
    logos_markings: ['Louis Vuitton Paris logo'],
    search_terms: ['Louis Vuitton red handbag'],
  };

  const result = mod.verifiedProductMemoryCandidates({
    description: laterFrame,
    candidates: [{ mapping: promoted, identity: bagIdentity }],
  });

  assert.equal(result.length, 1);
  assert.equal(result[0].identity.canonical_key, 'product:v1:multipass');
});

test('clear different-brand VPM track is still excluded before visual fallback', () => {
  const promoted = { ...mapping, track_id: identity.canonical_key };
  const branded = { ...identity, brand: 'Nike' };
  const result = mod.verifiedProductMemoryCandidates({
    description: { ...description, brand_candidate: 'Adidas' },
    candidates: [{ mapping: promoted, identity: branded }],
  });
  assert.equal(result.length, 0);
});


test('brand boilerplate alone cannot trigger distinctive-text Exact reuse', () => {
  const identity = {
    canonical_key: 'product:v1:pochette',
    title: 'Louis Vuitton Pochette Metis Monogram Canvas',
    brand: 'Louis Vuitton',
    model: null,
    object_type: 'bag',
    visible_text: ['LOUIS VUITTON PARIS'],
    color: null,
    material: null,
    style_attributes: [],
    logos_markings: ['LOUIS VUITTON PARIS'],
    distinctive_features: [],
    shape_silhouette: [],
    normalized_fingerprint: 'fixture',
    relationship: 'EXACT',
    provenance: 'admin_verified',
    verified_at: '2026-10-06T00:00:00.000Z',
    merchant_refs: [],
  };
  const mapping = {
    platform: 'youtube',
    content_ref: 'KbWTwHNR0_E',
    scope: 'entire_video',
    object_type: 'bag',
    brand: 'Louis Vuitton',
    product_id: 'wrong-pochette',
    title: identity.title,
    destination: 'https://example.com/pochette',
    canonical_key: identity.canonical_key,
    track_id: identity.canonical_key,
    provenance: 'admin_verified',
  };
  const description = {
    category: 'Handbags',
    subcategory: 'bag',
    brand_candidate: 'Louis Vuitton',
    model_candidate: 'Alma',
    color: 'White and Beige',
    material: 'Canvas and Leather',
    style_attributes: ['checkerboard'],
    visible_text: ['LOUIS VUITTON', 'PARIS'],
    logos_markings: ['Louis Vuitton'],
    distinctive_features: ['braided top handle'],
    hardware_details: [],
    shape_silhouette: ['dome satchel'],
    search_terms: ['Louis Vuitton Alma'],
    confidence: 0.95,
    identity_confidence: 0.95,
  };
  const result = mod.distinctiveTextSameVideoReuse({
    description,
    candidates: [{ mapping, identity }],
  });
  assert.equal(result.mapping, null);
  assert.notEqual(result.reason, 'distinctive_text_exact');
});

test('recorded visual rejection vetoes distinctive OCR and model Exact nominations', () => {
  const candidate = { mapping: { ...mapping, track_id: identity.canonical_key }, identity: { ...identity, model: 'SKU-123' } };
  const observed = { ...description, model_candidate: 'SKU-123' };
  assert.ok(mod.exactModelSameVideoReuse({ description: observed, candidates: [candidate] }).mapping);
  const rejection = {
    source: {}, candidate: {}, similarity: .55, confidence: .96,
    matching_details: ['different chest print'],
  };
  for (const desc of [description, observed]) {
    const result = mod.resolveSameVideoReuse({ description: desc, candidates: [candidate],
      comparisons: new Map([[identity.canonical_key, rejection]]) });
    assert.equal(result.mapping, null);
    assert.equal(result.reason, 'visual_rejected');
  }
});

test('high-confidence attribute contradiction vetoes even high visual similarity', () => {
  const result = mod.resolveSameVideoReuse({ description, candidates: [{ mapping: { ...mapping, track_id: identity.canonical_key }, identity }],
    comparisons: new Map([[identity.canonical_key, {
      source: { color: { value: 'white', confidence: .96, basis: 'image' } },
      candidate: { color: { value: 'black', confidence: .96, basis: 'image' } },
      similarity: .99, confidence: .99, matching_details: ['same chest lettering'],
    }]]) });
  assert.equal(result.mapping, null);
  assert.equal(result.reason, 'visual_rejected');
});

test('visual verification preserves agreeing in-roster match and fails closed on missing comparison', () => {
  const input = { description, candidates: [{ mapping: { ...mapping, track_id: identity.canonical_key }, identity }] };
  const comparison = { source: {}, candidate: {}, similarity: .97, confidence: .96,
    matching_details: ['tonal embossed chest lettering'] };
  const agreed = mod.resolveSameVideoReuse({ ...input, comparisons: new Map([[identity.canonical_key, comparison]]) });
  assert.equal(agreed.canonical_key, identity.canonical_key);
  assert.equal(agreed.reason, 'visual_confirmed');
  const unavailable = mod.resolveSameVideoReuse({ ...input, comparisons: new Map() });
  assert.equal(unavailable.mapping, null);
  assert.equal(unavailable.reason, 'visual_unavailable');
});

test('a roster at the comparison ceiling is examined in full, not shortlisted', () => {
  // The retrieval budget used to stop at 24 candidates while the coverage gate
  // still demanded every eligible row, so every click ended incomplete_comparison.
  const rows = Array.from({ length: mod.ROSTER_VISUAL_CANDIDATE_LIMIT }, (_, i) => ({
    mapping: { ...mapping, canonical_key: `product:v1:tee-${i}`, product_id: `tee-${i}`, track_id: `product:v1:tee-${i}` },
    identity: {
      ...identity, canonical_key: `product:v1:tee-${i}`,
      family: `Family ${i % 10}`, variant_id: `V${i}`,
      title: `Building is my Love Language tee variant ${i}`,
    },
  }));
  const winner = rows[17].identity.canonical_key;
  const comparisons = new Map(rows.map((row, i) => [row.identity.canonical_key, {
    source: {}, candidate: {},
    similarity: row.identity.canonical_key === winner ? .97 : .4,
    confidence: row.identity.canonical_key === winner ? .96 : .92,
    matching_details: ['tonal embossed chest lettering'],
  }]));
  const selected = mod.retrieveSameVideoRosterCandidates({ description, candidates: rows });
  assert.equal(selected.length, rows.length, 'a roster under the ceiling must be examined in full');
  const decision = mod.resolveSameVideoReuse({ description, candidates: rows, comparisons, require_complete_comparisons: true });
  assert.equal(decision.reason, 'head_to_head_required');
  assert.equal(decision.front_runner?.canonical_key, winner);
});

test('a roster above the comparison ceiling is detectable, never silently dropped', () => {
  const rows = Array.from({ length: mod.ROSTER_VISUAL_CANDIDATE_LIMIT + 1 }, (_, i) => ({
    mapping: { ...mapping, canonical_key: `product:v1:over-${i}`, product_id: `over-${i}`, track_id: `product:v1:over-${i}` },
    identity: { ...identity, canonical_key: `product:v1:over-${i}`, family: `Family ${i % 12}`, variant_id: `V${i}` },
  }));
  const selected = mod.retrieveSameVideoRosterCandidates({ description, candidates: rows });
  assert.equal(selected.length, mod.ROSTER_VISUAL_CANDIDATE_LIMIT);
  assert.ok(rows.length > selected.length, 'the caller can see the roster was truncated and must abstain');
});

test('a bounded shortlist spends its budget on families before siblings', () => {
  const rows = Array.from({ length: 40 }, (_, i) => ({
    mapping: { ...mapping, canonical_key: `product:v1:fam-${i}`, product_id: `fam-${i}`, track_id: `product:v1:fam-${i}` },
    identity: { ...identity, canonical_key: `product:v1:fam-${i}`, family: `Family ${i % 10}`, variant_id: `V${i}` },
  }));
  const selected = mod.retrieveSameVideoRosterCandidates({ description, candidates: rows, limit: 10 });
  assert.equal(selected.length, 10);
  const families = new Set(selected.map(row => mod.rosterFamilyKey(row.identity)));
  assert.equal(families.size, 10, 'ten slots must cover ten families, not one family ten times');
});

test('structural roster retrieval keeps true SKU despite misleading model and OCR among 40 items', () => {
  const rows=Array.from({length:40},(_,i)=>({
    mapping:{...mapping,canonical_key:'product:v1:bag-'+i,product_id:'bag-'+i},
    identity:{...identity,canonical_key:'product:v1:bag-'+i,
      object_type:'handbag',title:'Model '+i,model:'Model '+i,
      visible_text:['model '+i],shape_silhouette:['ordinary tote'],
      distinctive_features:['standard top handle'],style_attributes:[],
      logos_markings:[],color:null,material:null}
  }));
  rows[39].identity={
    ...rows[39].identity,model:'True model',title:'True model',
    shape_silhouette:['arched double handles and tapered body'],
    distinctive_features:['diagonal front zipper and side buckle']
  };
  const selected=mod.retrieveSameVideoRosterCandidates({candidates:rows,
    description:{...description,category:'accessories',subcategory:'handbag',
      model_candidate:'Model 0',visible_text:['model 0'],search_terms:['model 0'],
      distinctive_features:['diagonal front zipper and side buckle'],
      shape_silhouette:['arched double handles and tapered body'],
      style_attributes:[],logos_markings:[],color:null,material:null}});
  assert.ok(selected.length<=mod.ROSTER_VISUAL_CANDIDATE_LIMIT);
  assert.ok(selected.some(row=>row.identity.canonical_key==='product:v1:bag-39'));
});


test('pending partner image candidates never enter any same-video reuse path', () => {
  const pendingMapping = {
    ...mapping,
    canonical_key: identity.canonical_key,
    track_id: identity.canonical_key,
    reference_image_status: 'pending_partner_image',
  };
  const candidate = { mapping: pendingMapping, identity: { ...identity, model: 'SKU-123' } };

  assert.equal(mod.eligibleSameVideoCanonicalCandidates({ description, candidates: [candidate] }).length, 0);
  assert.equal(mod.distinctiveTextSameVideoReuse({ description, candidates: [candidate] }).mapping, null);
  assert.equal(mod.exactModelSameVideoReuse({
    description: { ...description, model_candidate: 'SKU-123' },
    candidates: [candidate],
  }).mapping, null);
  assert.equal(mod.resolveSameVideoReuse({ description, candidates: [candidate] }).mapping, null);
});

test('missing comparison does not erase a separately verified roster winner when coverage fail-closed is disabled', () => {
  const secondMapping = { ...mapping, product_id: 'merchant-item-2', canonical_key: 'product:v1:shirt-2' };
  const secondIdentity = { ...identity, canonical_key: 'product:v1:shirt-2' };
  const candidates = [
    { mapping: { ...mapping, track_id: identity.canonical_key }, identity },
    { mapping: secondMapping, identity: secondIdentity },
  ];
  const comparisons = new Map([[identity.canonical_key, {
    source: {}, candidate: {}, similarity: .97, confidence: .96,
    matching_details: ['tonal embossed chest lettering'],
  }]]);
  const resilient = mod.resolveSameVideoReuse({
    description, candidates, comparisons, require_complete_comparisons: false,
  });
  assert.equal(resilient.canonical_key, identity.canonical_key);
  assert.equal(resilient.reason, 'visual_confirmed');

  const strictCoverage = mod.resolveSameVideoReuse({
    description, candidates, comparisons, require_complete_comparisons: true,
  });
  assert.equal(strictCoverage.mapping, null);
  assert.equal(strictCoverage.reason, 'incomplete_comparison');
});

test('a ceiling cut never splits a family', () => {
  const { keepFamiliesWhole } = loadModule(new URL('../src/same-video-verified-reuse.ts', import.meta.url).pathname, {});
  // 6 variants of one family plus 20 singletons, all sharing a family score of 0.8:
  // a plain cut to 24 would drop variants arbitrarily. The family must survive whole.
  const rows = [
    ...Array.from({ length: 6 }, (_, i) => ({ family: 'side trunk', id: `st-${i}`, score: 0.8 })),
    ...Array.from({ length: 20 }, (_, i) => ({ family: `other ${i}`, id: `o-${i}`, score: 0.8 })),
  ];
  const kept = keepFamiliesWhole(rows, 24, (row) => row.family, (row) => row.score);
  assert.equal(kept.length, 24);
  assert.equal(kept.filter((row) => row.family === 'side trunk').length, 6, 'every variant survives with its family');
});

test('a family that cannot fit is dropped whole, never partially', () => {
  const { keepFamiliesWhole } = loadModule(new URL('../src/same-video-verified-reuse.ts', import.meta.url).pathname, {});
  const rows = [
    { family: 'big', id: 'b1', score: 0.9 }, { family: 'big', id: 'b2', score: 0.9 },
    { family: 'big', id: 'b3', score: 0.9 }, { family: 'big', id: 'b4', score: 0.9 },
    { family: 'small', id: 's1', score: 0.8 }, { family: 'small', id: 's2', score: 0.8 },
  ];
  const kept = keepFamiliesWhole(rows, 3, (row) => row.family, (row) => row.score);
  assert.equal(kept.filter((row) => row.family === 'big').length, 0, 'four variants do not fit in three slots, so none is kept');
  assert.equal(kept.filter((row) => row.family === 'small').length, 2);
});

test('a family used as the model of a variant cannot take a text-only identity shortcut', () => {
  const item = { ...identity, model: 'Ridge', family: 'Ridge', variant_id: 'R-10' };
  const input = { description: { ...description, model_candidate: 'Ridge' },
    candidates: [{ identity: item, mapping: { ...mapping, track_id: item.canonical_key } }] };
  assert.equal(mod.exactModelSameVideoReuse(input).mapping, null);
  assert.equal(mod.resolveSameVideoReuse(input).mapping, null);
  assert.equal(mod.chooseSameVideoVerifiedReuse(input).requires_visual, true);
});
