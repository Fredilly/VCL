import assert from 'node:assert/strict';
import { test } from 'node:test';
import { OpenRouterVisionProvider } from '../dist/src/openrouter-vision.js';

const image = 'data:image/png;base64,aGVsbG8=';
const expected = {
  category: 'shoes', subcategory: 'sneaker', brand_candidate: 'Adidas', model_candidate: 'Samba OG',
  color: 'white', material: 'leather', style_attributes: [], visible_text: [], logos_markings: ['three stripes'],
  distinctive_features: [], hardware_details: ['laces'], shape_silhouette: ['low top'], search_terms: ['Adidas Samba OG white'],
  confidence: 0.95, identity_confidence: 0.92,
};

test('uses OpenRouter Gemini Flash Lite with image input and reports cost', async (t) => {
  let request;
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    request = { url: String(url), options };
    return Response.json({
      model: 'google/gemini-2.5-flash-lite',
      choices: [{ message: { content: JSON.stringify(expected) } }],
      usage: { prompt_tokens: 1200, completion_tokens: 200, total_tokens: 1400, cost: 0.0002 },
    });
  });

  const detail = 'data:image/png;base64,ZGV0YWls';
  const result = await new OpenRouterVisionProvider('test-key').analyzeSelection(image, undefined, detail);
  assert.equal(request.url, 'https://openrouter.ai/api/v1/chat/completions');
  assert.equal(request.options.headers.Authorization, 'Bearer test-key');
  const body = JSON.parse(request.options.body);
  assert.equal(body.model, 'google/gemini-2.5-flash-lite');
  assert.deepEqual(body.provider, { data_collection: 'deny', zdr: true });
  assert.equal(body.messages[0].content[1].image_url.url, image);
  assert.equal(body.messages[0].content[2].image_url.url, detail);
  const prompt = body.messages[0].content[0].text;
  assert.match(prompt, /visible_text should contain readable words\/letters\/numbers actually visible/);
  assert.match(prompt, /logos_markings should describe visible logos, emblems, monograms, patches, labels, or symbols/);
  assert.match(prompt, /distinctive_features should capture unusual graphics, patterns, construction details/);
  assert.match(prompt, /search_terms should be 1-4 concise purchase-search queries that use the strongest visible identity evidence first/);
  assert.match(prompt, /IMAGE 2 is a magnified detail around the user click/);
  assert.equal(result.brand_candidate, 'Adidas');
  assert.equal(result.provider_usage.provider, 'openrouter');
  assert.equal(result.provider_usage.cost_usd, 0.0002);
});

test('Cloudflare OpenRouter gateway keeps upstream zero-retention controls and metadata-only headers', async (t) => {
  let request;
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    request = { url: String(url), options };
    return Response.json({ choices: [{ message: { content: JSON.stringify(expected) } }], usage: { total_tokens: 2 } });
  });
  const endpoint = 'https://gateway.ai.cloudflare.com/v1/account/scoop/openrouter/chat/completions';
  await new OpenRouterVisionProvider('test-key', 'google/gemini-3.5-flash-lite', endpoint, 'gateway-run-token').analyzeSelection(image);
  assert.equal(request.url, endpoint);
  assert.deepEqual(JSON.parse(request.options.body).provider, { data_collection: 'deny', zdr: true });
  assert.equal(request.options.headers['cf-aig-authorization'], 'Bearer gateway-run-token');
  assert.equal(request.options.headers['cf-aig-collect-log-payload'], 'false');
  assert.equal(request.options.headers['cf-aig-skip-cache'], 'true');
  assert.equal(request.options.headers['cf-aig-max-attempts'], '1');
});

test('generic OpenAI-compatible gateways do not receive OpenRouter-specific controls', async (t) => {
  let request;
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    request = { url: String(url), options };
    return Response.json({ choices: [{ message: { content: JSON.stringify(expected) } }], usage: { total_tokens: 2 } });
  });
  await new OpenRouterVisionProvider('test-key', 'vision-model', 'https://ai-gateway.example/v1/chat/completions').analyzeSelection(image);
  assert.equal(JSON.parse(request.options.body).provider, undefined);
});

test('classifies exhausted OpenRouter credits as quota exhaustion', async (t) => {
  t.mock.method(globalThis, 'fetch', async () =>
    Response.json({ error: { message: 'Insufficient credits or balance' } }, { status: 429 }));
  await assert.rejects(new OpenRouterVisionProvider('test-key').analyzeSelection(image), { reason: 'QUOTA_EXHAUSTED' });
});
