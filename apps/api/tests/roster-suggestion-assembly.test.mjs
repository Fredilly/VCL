import assert from 'node:assert/strict';
import test from 'node:test';
import { loadModule } from './helpers/load-ts.mjs';

const learning = loadModule(new URL('../src/partner-learning.ts', import.meta.url).pathname);
const ledgerMod = loadModule(new URL('../src/verified-product-ledger.ts', import.meta.url).pathname);

function environment() {
  const values = new Map();
  const storage = {
    get: async (key) => values.get(key), put: async (key, value) => values.set(key, value),
    delete: async (key) => values.delete(key),
    list: async ({ prefix, limit } = {}) => new Map([...values].filter(([key]) => !prefix || key.startsWith(prefix)).slice(0, limit)),
    transaction: async (operation) => { const before = new Map(values); try { return await operation(storage); } catch (error) { values.clear(); for (const [key, value] of before) values.set(key, value); throw error; } },
  };
  const ledger = new ledgerMod.VerifiedProductLedger({ storage });
  return { values, env: { VERIFIED_PRODUCT_LEDGER: { idFromName: (x) => x, get: () => ({ fetch: (url, options) => ledger.fetch(new Request(url, options)) }) } } };
}

const catalog = { mimeType: 'image/png', data: btoa('catalog reference bytes') };
const crop = { mimeType: 'image/png', data: btoa('reviewed selected crop bytes') };
const deps = { metadata: async () => ({ title: null, sku: null, canonical_url: null, image_reference: null, price: null, currency: null }), image: async () => catalog };
const offer = (family, sku, color = 'brown', suffix = sku) => ({
  destination: `https://catalog.shop/products/${suffix}`, brand: 'Louis Vuitton',
  title: `Louis Vuitton ${family} ${color} ${sku}`, object_type: 'bag', sku, model: family, family, color,
  image_reference: `https://images.shop/${sku}.png`,
});
const input = (offers) => ({ platform: 'youtube', content_ref: 'video-A', offers });
// Production shape: the crop reads "monogram canvas"; the listing images read
// "canvas and leather" because every canvas bag has leather trim. Everything else
// agrees. That difference used to veto every candidate and empty the panel.
const sourceEvidence = {
  subtype: { value: 'bag', confidence: .98, basis: 'image' },
  color: { value: 'brown', confidence: .98, basis: 'image' },
  material: { value: 'monogram canvas', confidence: .95, basis: 'image' },
};
const candidateEvidence = {
  subtype: { value: 'bag', confidence: .98, basis: 'image' },
  color: { value: 'brown', confidence: .98, basis: 'image' },
  material: { value: 'canvas and leather', confidence: .95, basis: 'image' },
};
const description = { category: 'accessories', subcategory: 'bag', brand_candidate: 'Louis Vuitton', model_candidate: null, color: 'brown', material: 'canvas', visible_text: [], logos_markings: [], distinctive_features: [], shape_silhouette: [], style_attributes: [], hardware_details: [], search_terms: [], confidence: .9, identity_confidence: 0 };

test('a roster row the verifier scores 0.94 appears as a SIMILAR result, not commerce alone', async () => {
  const { env } = environment();
  env.BENCHMARK_MODE = 'true';
  env.GEMINI_API_KEY = 'test-only';
  env.BRAVE_SEARCH_API_KEY = 'test-only';
  env.SIMILAR_FALLBACK = '1';
  env.PROBABLE_SIMILARITY = '0.65';
  env.PROBABLE_CONFIDENCE = '0.8';
  // Production shape: 34 rows, one family holding 14 variants. The family round
  // narrows to that family, so the shortlist is 14 rows, none carries
  // matching_details, and the best scores 0.94.
  const offers = [];
  for (let i = 0; i < 14; i++) offers.push(offer('Orbit', `V${i}`, 'brown', `orbit-${i}`));
  for (let i = 0; i < 20; i++) offers.push(offer(`Family${i % 10}`, `SKU-${i}`, 'brown', `sku-${i}`));
  const rows = await learning.preparePartnerRoster(env, 'https://api.scoop.shop', input(offers), deps);
  await learning.ingestPartnerRoster(env, rows);

  let server;
  let scored = 0;
  server = loadModule(new URL('../src/server.ts', import.meta.url).pathname, {
    console: { error() {}, warn() {} },
    fetch: async (url, options) => {
      const host = new URL(String(url)).hostname;
      if (host === 'api.scoop.shop') return server.default.fetch(new Request(url, options), env);
      if (host === 'api.search.brave.com') return Response.json({ web: { results: [] } });
      if (host === 'generativelanguage.googleapis.com') {
        const request = JSON.parse(options.body);
        const products = request.contents[0].parts.flatMap((part) => {
          try { const value = JSON.parse(part.text); return typeof value.index === 'number' ? [value] : []; } catch { return []; }
        });
        scored += products.length;
        return Response.json({ candidates: [{ content: { parts: [{ text: JSON.stringify({
          source: sourceEvidence,
          candidates: products.map((row) => ({ index: row.index, attributes: candidateEvidence, confidence: .95,
            similarity: /Orbit/.test(String([row.title, row.metadata?.model].filter(Boolean).join(' '))) ? .94 : .3,
            matching_details: [] })),
        }) }] } }] });
      }
      return new Response(new Uint8Array([1, 2, 3]), { headers: { 'content-type': 'image/png' } });
    },
  });

  const response = await server.default.fetch(new Request('https://api.scoop.shop/resolve-products', {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ description, source_image: `data:${crop.mimeType};base64,${crop.data}`,
      context: { platform: 'youtube', content_ref: 'video-A', timestamp_ms: 9000 } }),
  }), env);
  const result = await response.json();
  assert.equal(response.status, 200, JSON.stringify(result).slice(0, 500));
  assert.equal(result.verified_mapping?.same_video_reason, 'incomplete_comparison',
    'no strict winner because the comparisons carry no matching_details');
  const rosterRows = (result.products ?? []).filter((product) => product.result_class === 'SIMILAR'
    && (product.provenance === 'creator_verified' || String(product.id ?? '').startsWith('roster-candidate:')));
  assert.ok(rosterRows.length > 0,
    `expected a SIMILAR roster row; panel was ${JSON.stringify((result.products ?? []).map((p) => `${p.result_class}:${p.provenance ?? p.id}`))}`);
  assert.ok(!(result.products ?? []).some((product) => product.result_class === 'EXACT'));
  const gate = result.verified_mapping?.roster_retrieval?.suggestion_gate;
  assert.ok(gate, 'the decision record carries the suggestion gate');
  assert.ok(gate.admitted > 0);
  assert.ok(gate.material_readings_differ > 0, 'the two readings differed in wording');
  assert.equal(gate.vetoed.material ?? 0, 0, 'a qualified material reading is not a veto');
  const coverage = result.verified_mapping?.roster_retrieval?.coverage;
  assert.equal(coverage?.shortlisted, 14);
  assert.equal(coverage?.reused, 2, 'the two family representatives are not paid for twice');
  assert.equal(coverage?.compared, 14, 'every shortlisted row has evidence');
  assert.equal(scored, 34, '22 family representatives + 12 new variant comparisons');
});
