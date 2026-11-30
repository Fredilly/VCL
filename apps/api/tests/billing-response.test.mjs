import assert from 'node:assert/strict';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { loadModule } from './helpers/load-ts.mjs';

const filename = fileURLToPath(new URL('../src/server.ts', import.meta.url));

test('ordinary resolve-products HTTP response preserves a roster verifier billing refusal', async () => {
  let modelCalls = 0;
  const message = 'Insufficient credits for verification';
  const { default: worker } = loadModule(filename, {
    fetch: async (input) => {
      const url = String(input);
      if (url.includes('openrouter.ai')) {
        modelCalls++;
        return Response.json({ error: { message, metadata: { limit_source: 'account_balance' } } }, { status: 402 });
      }
      if (url.startsWith('https://cdn.shopify.com/')) {
        return new Response(new Uint8Array([1, 2, 3]), { headers: { 'content-type': 'image/png' } });
      }
      throw new Error('Unexpected network request: ' + url);
    },
  });
  const mapping = {
    platform: 'youtube', content_ref: 'billing-fixture', scope: 'entire_video',
    object_type: 'bag', brand: 'Acme', product_id: 'ACME-100', variant_id: 'ACME-100',
    title: 'Acme Orbit Bag', destination: 'https://merchant.example/orbit',
    image_reference: 'https://cdn.shopify.com/orbit.png', provenance: 'creator_verified',
  };
  const env = {
    BENCHMARK_MODE: 'true', JEV_MODE: 'off', VISION_PROVIDER: 'openrouter',
    OPENROUTER_API_KEY: 'mock-key', OPENROUTER_MODEL: 'google/gemini-3.5-flash-lite',
    VERIFIER_CONCURRENCY: '1', VERIFIER_MAX_ATTEMPTS: '2',
    VERIFIED_PRODUCT_MAPPINGS_JSON: JSON.stringify([mapping]),
  };
  const response = await worker.fetch(new Request('https://api.example/resolve-products', {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      description: { category: 'bag', subcategory: 'handbag', brand_candidate: 'Acme',
        color: 'black', confidence: 0.9, search_terms: ['black handbag'] },
      context: { platform: 'youtube', content_ref: 'billing-fixture', timestamp_ms: 1000 },
      source_image: 'data:image/png;base64,AAAA',
    }),
  }), env);
  const body = await response.json();
  assert.equal(response.status, 200, JSON.stringify(body));
  assert.equal(modelCalls, 1, 'the fixture must reach the real verifier exactly once');
  assert.equal(body.verified_mapping.hit, false, 'exercise the ordinary response, not a verified hit');
  assert.equal(body.verification.billing.status, 402);
  assert.equal(body.verification.billing.message, message);
  assert.equal(body.verification.billing.limit_source, 'account_balance');
  assert.equal(body.verification.billing.max_tokens, 12000);
  assert.ok(body.verification.image_failure_reasons.billing_refused >= 1);
  assert.ok(body.products.every(product => product.result_class !== 'EXACT'));
});
