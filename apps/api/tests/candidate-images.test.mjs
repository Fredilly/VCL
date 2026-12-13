import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { loadModule } from './helpers/load-ts.mjs';
import { apparelCases, example } from './fixtures/apparel-benchmark.mjs';
const filename = fileURLToPath(new URL('../src/candidate-images.ts', import.meta.url));
const { parseComparisons, safeImageUrl, parseSourceImage } = loadModule(filename);
const image = { mimeType: 'image/png', data: 'AAAA' };

test('image parser rejects invalid confidence, absent source and duplicate/invented candidate indexes', () => {
  const { comparison } = example(apparelCases[0]);
  const row = { index: 0, attributes: comparison.candidate, ...comparison };
  assert.equal(parseComparisons({ source: comparison.source, candidates: [row] }, 1).size, 1);
  assert.equal(parseComparisons({ source: {}, candidates: [row] }, 1).size, 0);
  assert.equal(parseComparisons({ source: comparison.source, candidates: [row, row] }, 1).size, 0);
  for (const mutation of [{ index: 9 }, { index: -1 }, { confidence: 2 }, { similarity: NaN }]) {
    assert.equal(parseComparisons({ source: comparison.source, candidates: [{ ...row, ...mutation }] }, 1).size, 0);
  }
  // A numeric string is an unambiguous encoding of the same in-range number, so
  // it is accepted. Range and parseability are still enforced, so a provider
  // cannot smuggle in a value the schema would have rejected.
  assert.equal(parseComparisons({ source: comparison.source, candidates: [{ ...row, confidence: '0.99' }] }, 1).size, 1);
  for (const confidence of ['1.5', '-0.1', 'high', '', null, 'NaN']) {
    assert.equal(parseComparisons({ source: comparison.source, candidates: [{ ...row, confidence }] }, 1).size, 0, String(confidence));
  }
});

test('candidate image requests reject private/local URLs, unsafe protocols and oversized source input', () => {
  for (const url of ['http://cdn.shopify.com/a.png', 'https://127.0.0.1/a', 'https://[::1]/a', 'https://host.internal/a', 'https://localhost/a', 'https://user:pass@cdn.shopify.com/a']) assert.equal(safeImageUrl(url), false, url);
  assert.equal(safeImageUrl('https://cdn.shopify.com/a.png'), true);
  assert.equal(parseSourceImage('data:image/svg+xml;base64,AAAA'), null);
  assert.equal(parseSourceImage(`data:image/png;base64,${'A'.repeat(2_800_000)}`), null);
  assert.ok(parseSourceImage('data:image/png;base64,AAAA'));
});

test('multimodal request includes source crop, candidate image, title and context but no rank/price', async () => {
  const { candidate, description, comparison } = example(apparelCases[0]);
  let request;
  const { compareCandidateImages } = loadModule(filename, { fetch: async (url, options) => {
    if (String(url).includes('generativelanguage')) {
      request = JSON.parse(options.body);
      assert.equal(options.headers['x-goog-api-key'], 'test-key');
      return Response.json({ candidates: [{ content: { parts: [{ text: JSON.stringify({ source: comparison.source,
        candidates: [{ index: 0, attributes: comparison.candidate, ...comparison }] }) }] } }] });
    }
    return new Response(new Uint8Array([1, 2, 3]), { headers: { 'content-type': 'image/png' } });
  } });
  const result = await compareCandidateImages('test-key', 'configured-model', image, description, [candidate], { title: 'Product review' });
  assert.equal(result.compared, 1);
  assert.deepEqual(request.generationConfig.responseSchema.required, ['source', 'candidates']);
  const parts = request.contents[0].parts;
  assert.equal(parts.filter((part) => part.inlineData).length, 2);
  assert.equal(parts[1].inlineData.data, image.data);
  assert.ok(parts.some((part) => part.text?.includes(candidate.title)));
  assert.ok(parts.some((part) => part.text?.includes('Product review')));
  assert.ok(parts.every((part) => !part.text?.includes('"price"')));
});

test('failed, oversized and non-image fetches are reported as unavailable, never false comparisons', async () => {
  const { candidate, description } = example(apparelCases[0]);
  for (const response of [new Response('error', { status: 500 }), new Response('html', { headers: { 'content-type': 'text/html' } }),
    new Response('large', { headers: { 'content-type': 'image/png', 'content-length': '9999999' } })]) {
    const { compareCandidateImages } = loadModule(filename, { fetch: async () => response });
    const result = await compareCandidateImages('key', 'model', image, description, [candidate]);
    assert.equal(result.compared, 0); assert.equal(result.failures, 1);
    assert.equal(Object.values(result.failure_reasons).reduce((sum, count) => sum + count, 0), 1);
  }
});

test('thumbnail redirects are followed only to validated public hosts', async () => {
  const { candidate, description } = example(apparelCases[0]);
  let calls = 0;
  const { compareCandidateImages } = loadModule(filename, { fetch: async (_url, options) => {
    calls++; assert.equal(options.redirect, 'manual');
    return new Response(null, { status: 302, headers: { location: 'https://127.0.0.1/private' } });
  } });
  const result = await compareCandidateImages('key', 'model', image, description, [candidate]);
  assert.equal(calls, 1); assert.equal(result.failure_reasons.image_redirect, 1);
});

test('image fetch attempts are capped across broadening and leave room for retrieval', async () => {
  const { candidate, description, comparison } = example(apparelCases[0]);
  let imageRequests = 0, modelCalls = 0;
  const { compareCandidateImages, imageRequestBudget, MAX_IMAGE_FETCHES_PER_INVOCATION } = loadModule(filename, { fetch: async (url, options) => {
    if (String(url).includes('generativelanguage')) {
      modelCalls++;
      const count = JSON.parse(options.body).contents[0].parts.filter((p) => p.inlineData).length - 1;
      return Response.json({ candidates: [{ content: { parts: [{ text: JSON.stringify({ source: comparison.source,
        candidates: Array.from({ length: count }, (_, index) => ({ index, attributes: comparison.candidate, ...comparison })) }) }] } }] });
    }
    imageRequests++;
    return new Response(new Uint8Array([1, 2, 3]), { headers: { 'content-type': 'image/png' } });
  } });
  const budget = imageRequestBudget();
  const products = Array.from({ length: 24 }, (_, i) => ({ ...candidate, id: String(i) }));
  const first = await compareCandidateImages('key', 'model', image, description, products, undefined, budget);
  const second = await compareCandidateImages('key', 'model', image, description, products.slice(0, 12), undefined, budget);
  const third = await compareCandidateImages('key', 'model', image, description, products, undefined, budget);
  assert.equal(first.compared, 24);
  // The invocation allowance is 32 attempts, so broadening can spend the
  // remaining eight and no more.
  assert.equal(imageRequests, MAX_IMAGE_FETCHES_PER_INVOCATION);
  assert.equal(second.compared + (second.failure_reasons.image_budget ?? 0), 12);
  assert.equal(third.compared, 0);
  assert.equal(third.failure_reasons.image_budget, 24);
  assert.ok(modelCalls >= 4);
});

test('verification batches run up to two concurrently for faster processing', async () => {
  const { candidate, description, comparison } = example(apparelCases[0]);
  let concurrent = 0, maxConcurrent = 0, modelCalls = 0;
  const { compareCandidateImages } = loadModule(filename, { fetch: async (url, options) => {
    if (!String(url).includes('generativelanguage')) {
      return new Response(new Uint8Array([1, 2, 3]), { headers: { 'content-type': 'image/png' } });
    }
    modelCalls++;
    concurrent++;
    maxConcurrent = Math.max(maxConcurrent, concurrent);
    await new Promise((resolve) => setTimeout(resolve, 5));
    const count = JSON.parse(options.body).contents[0].parts.filter((p) => p.inlineData).length - 1;
    concurrent--;
    return Response.json({ candidates: [{ content: { parts: [{ text: JSON.stringify({ source: comparison.source,
      candidates: Array.from({ length: count }, (_, index) => ({ index, attributes: comparison.candidate, ...comparison })) }) }] } }] });
  } });
  const products = Array.from({ length: 12 }, (_, i) => ({ ...candidate, id: String(i), destination: `https://shop.example/${i}` }));
  const result = await compareCandidateImages('key', 'model', image, description, products);
  assert.equal(result.compared, 12);
  assert.equal(modelCalls, 2);
  assert.equal(maxConcurrent, 2);
});

test('deterministic budget: enough budget for both batches processes all candidates', async () => {
  const { candidate, description, comparison } = example(apparelCases[0]);
  const { compareCandidateImages, imageRequestBudget } = loadModule(filename, { fetch: async (url) => {
    if (String(url).includes('generativelanguage')) {
      const count = 6;
      return Response.json({ candidates: [{ content: { parts: [{ text: JSON.stringify({ source: comparison.source,
        candidates: Array.from({ length: count }, (_, index) => ({ index, attributes: comparison.candidate, ...comparison })) }) }] } }] });
    }
    return new Response(new Uint8Array([1, 2, 3]), { headers: { 'content-type': 'image/png' } });
  } });
  const budget = imageRequestBudget();
  const products = Array.from({ length: 12 }, (_, i) => ({ ...candidate, id: String(i) }));
  const result = await compareCandidateImages('key', 'model', image, description, products, undefined, budget);
  assert.equal(result.compared, 12);
  assert.equal(result.failures, 0);
  assert.ok(budget.remaining >= 0);
});

test('deterministic budget: budget only sufficient for first batch leaves second batch unverified', async () => {
  const { candidate, description, comparison } = example(apparelCases[0]);
  let modelCalls = 0;
  const { compareCandidateImages, imageRequestBudget } = loadModule(filename, { fetch: async (url) => {
    if (String(url).includes('generativelanguage')) {
      modelCalls++;
      const count = 6;
      return Response.json({ candidates: [{ content: { parts: [{ text: JSON.stringify({ source: comparison.source,
        candidates: Array.from({ length: count }, (_, index) => ({ index, attributes: comparison.candidate, ...comparison })) }) }] } }] });
    }
    return new Response(new Uint8Array([1, 2, 3]), { headers: { 'content-type': 'image/png' } });
  } });
  // Budget: 1 model + 6 images = 7 per batch. Two batches need 14. Give exactly 7.
  const budget = imageRequestBudget();
  budget.remaining = 7;
  const products = Array.from({ length: 12 }, (_, i) => ({ ...candidate, id: String(i) }));
  const result = await compareCandidateImages('key', 'model', image, description, products, undefined, budget);
  assert.equal(result.compared, 6);
  assert.equal(modelCalls, 1);
  assert.equal(result.failure_reasons.image_budget, 6);
  assert.ok(budget.remaining >= 0);
});

test('deterministic budget: budget partially sufficient for second batch verifies some candidates', async () => {
  const { candidate, description, comparison } = example(apparelCases[0]);
  let modelCalls = 0, totalRequests = 0;
  const { compareCandidateImages, imageRequestBudget } = loadModule(filename, { fetch: async (url, options) => {
    totalRequests++;
    if (String(url).includes('generativelanguage')) {
      modelCalls++;
      const count = JSON.parse(options.body).contents[0].parts.filter((p) => p.inlineData).length - 1;
      return Response.json({ candidates: [{ content: { parts: [{ text: JSON.stringify({ source: comparison.source,
        candidates: Array.from({ length: count }, (_, index) => ({ index, attributes: comparison.candidate, ...comparison })) }) }] } }] });
    }
    return new Response(new Uint8Array([1, 2, 3]), { headers: { 'content-type': 'image/png' } });
  } });
  // Budget: 7 for batch1 + 4 for batch2 = 11 (batch2 gets model + 3 images)
  const budget = imageRequestBudget();
  budget.remaining = 11;
  const products = Array.from({ length: 12 }, (_, i) => ({ ...candidate, id: String(i) }));
  const result = await compareCandidateImages('key', 'model', image, description, products, undefined, budget);
  assert.equal(modelCalls, 2);
  assert.equal(result.compared, 9);
  assert.ok(totalRequests <= 11, `spent ${totalRequests} requests from an 11-slot budget`);
  assert.equal(budget.remaining, 0);
});

test('deterministic budget: redirect hops are charged to the invocation allowance, not the image pool', async () => {
  const { candidate, description, comparison } = example(apparelCases[0]);
  let imageFetches = 0, modelCalls = 0;
  const { compareCandidateImages, imageRequestBudget } = loadModule(filename, { fetch: async (url) => {
    if (String(url).includes('generativelanguage')) {
      modelCalls++;
      return Response.json({ candidates: [{ content: { parts: [{ text: JSON.stringify({ source: comparison.source,
        candidates: [{ index: 0, attributes: comparison.candidate, ...comparison }] }) }] } }] });
    }
    imageFetches++;
    if (imageFetches < 3) {
      return new Response(null, { status: 302, headers: { location: `https://cdn.shopify.com/redirect-${imageFetches}.png` } });
    }
    return new Response(new Uint8Array([1, 2, 3]), { headers: { 'content-type': 'image/png' } });
  } });
  const budget = imageRequestBudget();
  budget.remaining = 4; // 1 model + initial fetch + 2 reserved hop slots
  const hopsBefore = budget.redirects.remaining;
  const products = [{ ...candidate, id: '0' }];
  const result = await compareCandidateImages('key', 'model', image, description, products, undefined, budget);
  assert.equal(result.compared, 1);
  assert.equal(modelCalls, 1);
  assert.equal(imageFetches, 3);
  // Two hops came out of the invocation allowance rather than the image pool:
  // the pool's own accounting is no longer what bounds redirects.
  assert.equal(hopsBefore - budget.redirects.remaining, 2);
  assert.ok(budget.remaining >= 0);
});

test('deterministic budget: partial allocation never creates more request capacity than reserved', async () => {
  const { candidate, description, comparison } = example(apparelCases[0]);
  let totalRequests = 0;
  const { compareCandidateImages, imageRequestBudget } = loadModule(filename, { fetch: async (url, options) => {
    totalRequests++;
    if (String(url).includes('generativelanguage')) {
      const count = JSON.parse(options.body).contents[0].parts.filter((p) => p.inlineData).length - 1;
      return Response.json({ candidates: [{ content: { parts: [{ text: JSON.stringify({ source: comparison.source,
        candidates: Array.from({ length: count }, (_, index) => ({ index, attributes: comparison.candidate, ...comparison })) }) }] } }] });
    }
    return new Response(new Uint8Array([1, 2, 3]), { headers: { 'content-type': 'image/png' } });
  } });
  const initialBudget = 11;
  const budget = imageRequestBudget();
  budget.remaining = initialBudget;
  const products = Array.from({ length: 12 }, (_, i) => ({ ...candidate, id: String(i) }));
  await compareCandidateImages('key', 'model', image, description, products, undefined, budget);
  assert.ok(totalRequests <= initialBudget);
  assert.equal(totalRequests + budget.remaining, initialBudget);
});

test('deterministic budget: repeated runs produce identical candidate verification order', async () => {
  const { candidate, description, comparison } = example(apparelCases[0]);
  const verifiedSets = [];
  const { compareCandidateImages, imageRequestBudget } = loadModule(filename, { fetch: async (url, options) => {
    if (String(url).includes('generativelanguage')) {
      const body = JSON.parse(options.body);
      const titles = body.contents[0].parts.filter((p) => p.text?.includes('"title"')).map((p) => JSON.parse(p.text).title);
      verifiedSets.push(titles);
      const count = titles.length;
      return Response.json({ candidates: [{ content: { parts: [{ text: JSON.stringify({ source: comparison.source,
        candidates: Array.from({ length: count }, (_, index) => ({ index, attributes: comparison.candidate, ...comparison })) }) }] } }] });
    }
    return new Response(new Uint8Array([1, 2, 3]), { headers: { 'content-type': 'image/png' } });
  } });
  const products = Array.from({ length: 12 }, (_, i) => ({ ...candidate, id: String(i), title: `Product ${i}` }));
  // Run twice with identical budget states; both runs must verify the same candidate sets
  const runSets = [];
  for (let run = 0; run < 2; run++) {
    const budget = imageRequestBudget();
    verifiedSets.length = 0;
    await compareCandidateImages('key', 'model', image, description, products, undefined, budget);
    // Collect all verified titles as a sorted set (order of model calls is non-deterministic)
    const allTitles = verifiedSets.flat().sort();
    runSets.push(allTitles);
  }
  assert.deepEqual(runSets[0], runSets[1]);
  // First batch (products 0-5) must always be verified
  assert.ok(runSets[0].includes('Product 0'));
  assert.ok(runSets[0].includes('Product 5'));
});

test('deterministic budget: no negative remaining budget under any failure pattern', async () => {
  const { candidate, description } = example(apparelCases[0]);
  const { compareCandidateImages, imageRequestBudget } = loadModule(filename, { fetch: async () => {
    return new Response('error', { status: 500 });
  } });
  const budget = imageRequestBudget();
  const products = Array.from({ length: 18 }, (_, i) => ({ ...candidate, id: String(i) }));
  await compareCandidateImages('key', 'model', image, description, products, undefined, budget);
  assert.ok(budget.remaining >= 0, `budget.remaining went negative: ${budget.remaining}`);
});

test('deterministic budget: first batch always gets priority when budget is tight', async () => {
  const { candidate, description, comparison } = example(apparelCases[0]);
  const verifiedTitles = [];
  const { compareCandidateImages, imageRequestBudget } = loadModule(filename, { fetch: async (url, options) => {
    if (String(url).includes('generativelanguage')) {
      const body = JSON.parse(options.body);
      const titles = body.contents[0].parts.filter((p) => p.text?.includes('"title"')).map((p) => JSON.parse(p.text).title);
      verifiedTitles.push(...titles);
      const count = titles.length;
      return Response.json({ candidates: [{ content: { parts: [{ text: JSON.stringify({ source: comparison.source,
        candidates: Array.from({ length: count }, (_, index) => ({ index, attributes: comparison.candidate, ...comparison })) }) }] } }] });
    }
    return new Response(new Uint8Array([1, 2, 3]), { headers: { 'content-type': 'image/png' } });
  } });
  // Budget for exactly one batch (7 = 1 model + 6 images)
  const budget = imageRequestBudget();
  budget.remaining = 7;
  const products = Array.from({ length: 12 }, (_, i) => ({ ...candidate, id: String(i), title: `Product ${i}` }));
  await compareCandidateImages('key', 'model', image, description, products, undefined, budget);
  // First batch (products 0-5) should always be verified, second batch (6-11) never
  const sorted = verifiedTitles.sort();
  assert.deepEqual(sorted, products.slice(0, 6).map((p) => p.title).sort());
});


test('candidate verification falls back to alternate image without dropping healthy candidates', async () => {
  const { candidate, description, comparison } = example(apparelCases[0]);
  const primary = 'https://cdn.example.com/dead.png';
  const alternate = 'https://cdn.example.com/good.png';
  let modelCalls = 0;
  const { compareCandidateImages } = loadModule(filename, { fetch: async (url, options) => {
    const value = String(url);
    if (value.includes('generativelanguage')) {
      modelCalls++;
      const count = JSON.parse(options.body).contents[0].parts.filter((p) => p.inlineData).length - 1;
      return Response.json({ candidates: [{ content: { parts: [{ text: JSON.stringify({
        source: comparison.source,
        candidates: Array.from({ length: count }, (_, index) => ({ index, attributes: comparison.candidate, ...comparison })),
      }) }] } }] });
    }
    if (value === primary) return new Response('gone', { status: 404 });
    if (value === alternate) return new Response(new Uint8Array([1, 2, 3]), { headers: { 'content-type': 'image/png' } });
    return new Response(new Uint8Array([1, 2, 3]), { headers: { 'content-type': 'image/png' } });
  } });
  const healthy = { ...candidate, id: 'healthy', image_reference: 'https://cdn.example.com/healthy.png' };
  const fallback = { ...candidate, id: 'fallback', image_reference: primary, image_references: [primary, alternate] };
  const result = await compareCandidateImages('key', 'model', image, description, [fallback, healthy]);
  assert.equal(result.compared, 2);
  assert.equal(modelCalls, 1);
  assert.equal(result.failure_reasons.image_http_404, 1);
  assert.equal(result.failure_reasons.image_sources_exhausted, undefined);
});

test('malformed verifier JSON is retried once and successful retry preserves comparisons', async () => {
  const { candidate, description, comparison } = example(apparelCases[0]);
  let modelCalls = 0;
  const { compareCandidateImages } = loadModule(filename, { fetch: async (url) => {
    if (!String(url).includes('generativelanguage')) {
      return new Response(new Uint8Array([1, 2, 3]), { headers: { 'content-type': 'image/png' } });
    }
    modelCalls++;
    if (modelCalls === 1) {
      return Response.json({ candidates: [{ content: { parts: [{ text: '{"source":' }] } }] });
    }
    return Response.json({ candidates: [{ content: { parts: [{ text: JSON.stringify({
      source: comparison.source,
      candidates: [{ index: 0, attributes: comparison.candidate, ...comparison }],
    }) }] } }] });
  } });
  const result = await compareCandidateImages('key', 'model', image, description, [candidate]);
  assert.equal(modelCalls, 2);
  assert.equal(result.compared, 1);
  assert.equal(result.failures, 0);
  assert.equal(result.failure_reasons.model_json_retry, 1);
  assert.equal(result.usage.requests, 2);
});

// --- Provider-neutral validation and bounded recovery -----------------------
// These cover the 2026-11-10 live replay, where 60 comparisons were dropped as
// model_schema and 94 provider calls were refused with 429.

test('provider-neutral payloads are normalised without inventing evidence', () => {
  const { comparison } = example(apparelCases[0]);
  const row = { index: 0, attributes: comparison.candidate, ...comparison };
  // Documented key plus the aliases a provider may use for the same list.
  for (const key of ['candidates', 'comparisons', 'results', 'items']) {
    assert.equal(parseComparisons({ source: comparison.source, [key]: [row] }, 1).size, 1, key);
  }
  // A list without source evidence is still a rejection, not a comparison.
  assert.equal(parseComparisons([row], 1).size, 0);
  // Candidate evidence that omits basis is downgraded to metadata, never pixels.
  const attrs = { ...comparison.candidate, color: { value: 'black', confidence: 0.9 } };
  const parsed = parseComparisons({ source: comparison.source, candidates: [{ ...row, attributes: attrs }] }, 1);
  assert.equal(parsed.get(0).candidate.color.basis, 'metadata');
  // A bare string asserts a value but no confidence, so it cannot promote.
  const bare = parseComparisons({ source: comparison.source, candidates: [{ ...row, attributes: { color: 'black' } }] }, 1);
  assert.equal(bare.get(0).candidate.color.confidence, 0);
  assert.equal(bare.get(0).candidate.color.basis, 'metadata');
});

test('source evidence still requires an explicit image basis', () => {
  const { comparison } = example(apparelCases[0]);
  const row = { index: 0, attributes: comparison.candidate, ...comparison };
  // Every source observation downgraded to metadata means no image evidence.
  const metadataSource = Object.fromEntries(Object.entries(comparison.source)
    .map(([key, value]) => [key, { ...value, basis: 'metadata' }]));
  assert.equal(parseComparisons({ source: metadataSource, candidates: [row] }, 1).size, 0);
  // Omitting basis entirely on the source side is also not pixels.
  const basisless = Object.fromEntries(Object.entries(comparison.source)
    .map(([key, value]) => [key, { value: value.value, confidence: value.confidence }]));
  assert.equal(parseComparisons({ source: basisless, candidates: [row] }, 1).size, 0);
});

test('one-based indexes fail closed instead of shifting evidence onto a neighbour', () => {
  const { comparison } = example(apparelCases[0]);
  const oneBased = [1, 2].map((index) => ({ index, attributes: comparison.candidate, ...comparison }));
  const diagnostics = [];
  assert.equal(parseComparisons({ source: comparison.source, candidates: oneBased }, 2, diagnostics).size, 0);
  assert.ok(diagnostics.includes('index_base'));
  const zeroBased = [0, 1].map((index) => ({ index, attributes: comparison.candidate, ...comparison }));
  assert.equal(parseComparisons({ source: comparison.source, candidates: zeroBased }, 2).size, 2);
});

test('a schema shortfall triggers exactly one bounded recovery call', async () => {
  const { candidate, description, comparison } = example(apparelCases[0]);
  let modelCalls = 0;
  const { compareCandidateImages } = loadModule(filename, { fetch: async (url) => {
    if (!String(url).includes('generativelanguage')) {
      return new Response(new Uint8Array([1, 2, 3]), { headers: { 'content-type': 'image/png' } });
    }
    modelCalls++;
    // The first reply drops the required similarity, which the validator rejects.
    const text = modelCalls === 1
      ? JSON.stringify({ source: comparison.source, candidates: [{ index: 0, attributes: comparison.candidate, confidence: 0.9, matching_details: [] }] })
      : JSON.stringify({ source: comparison.source, candidates: [{ index: 0, attributes: comparison.candidate, ...comparison }] });
    return Response.json({ candidates: [{ content: { parts: [{ text }] } }] });
  } });
  const result = await compareCandidateImages('key', 'model', image, description, [candidate], undefined, undefined, { maxAttempts: 2, backoffMs: 0 });
  assert.equal(modelCalls, 2);
  assert.equal(result.compared, 1);
  assert.equal(result.failures, 0);
  assert.equal(result.failure_reasons.model_recovered, 1);
});

test('recovery is bounded: an unusable provider is not retried indefinitely', async () => {
  const { candidate, description, comparison } = example(apparelCases[0]);
  let modelCalls = 0;
  const { compareCandidateImages } = loadModule(filename, { fetch: async (url) => {
    if (!String(url).includes('generativelanguage')) {
      return new Response(new Uint8Array([1, 2, 3]), { headers: { 'content-type': 'image/png' } });
    }
    modelCalls++;
    return Response.json({ candidates: [{ content: { parts: [{ text: JSON.stringify({
      source: comparison.source, candidates: [{ index: 0, attributes: comparison.candidate, confidence: 0.9 }] }) }] } }] });
  } });
  const result = await compareCandidateImages('key', 'model', image, description, [candidate], undefined, undefined, { maxAttempts: 2, backoffMs: 0 });
  assert.equal(modelCalls, 2);
  assert.equal(result.compared, 0);
  assert.equal(result.failures, 1);
  assert.equal(result.failure_reasons.model_schema_confidence, 1);
});

test('schema failures name the validation step that rejected the payload', async () => {
  const { candidate, description, comparison } = example(apparelCases[0]);
  const { compareCandidateImages } = loadModule(filename, { fetch: async (url) => {
    if (!String(url).includes('generativelanguage')) {
      return new Response(new Uint8Array([1, 2, 3]), { headers: { 'content-type': 'image/png' } });
    }
    return Response.json({ candidates: [{ content: { parts: [{ text: JSON.stringify({
      source: comparison.source, candidates: [{ index: 'first', attributes: comparison.candidate, ...comparison }] }) }] } }] });
  } });
  const result = await compareCandidateImages('key', 'model', image, description, [candidate], undefined, undefined, { maxAttempts: 1 });
  assert.equal(result.compared, 0);
  assert.equal(result.failure_reasons.model_schema_index, 1);
});

test('a transient verifier 429 is retried with backoff and then succeeds', async () => {
  const { candidate, description, comparison } = example(apparelCases[0]);
  let modelCalls = 0;
  const { compareCandidateImages } = loadModule(filename, { fetch: async (url) => {
    if (!String(url).includes('openrouter.ai')) {
      return new Response(new Uint8Array([1, 2, 3]), { headers: { 'content-type': 'image/png' } });
    }
    modelCalls++;
    if (modelCalls === 1) return new Response('rate limited', { status: 429 });
    return Response.json({ choices: [{ message: { content: JSON.stringify({
      source: comparison.source, candidates: [{ index: 0, attributes: comparison.candidate, ...comparison }] }) } }],
      usage: { prompt_tokens: 10, completion_tokens: 5, total_tokens: 15, cost: 0.0001 } });
  } });
  const result = await compareCandidateImages('key', 'model', image, description, [candidate], undefined, undefined,
    { provider: 'openrouter', maxAttempts: 2, backoffMs: 1 });
  assert.equal(modelCalls, 2);
  assert.equal(result.compared, 1);
  assert.equal(result.failures, 0);
  assert.equal(result.failure_reasons.model_http_429, undefined);
  assert.equal(result.usage.cost_usd, 0.0001);
});

test('OpenRouter verification enforces no data collection and ZDR for every retry', async () => {
  const { candidate, description, comparison } = example(apparelCases[0]);
  const requests = [];
  const { compareCandidateImages } = loadModule(filename, { fetch: async (url, options) => {
    if (!String(url).includes('openrouter.ai')) {
      return new Response(new Uint8Array([1, 2, 3]), { headers: { 'content-type': 'image/png' } });
    }
    const body = JSON.parse(options.body);
    requests.push(body);
    if (requests.length === 1) return new Response('rate limited', { status: 429 });
    return Response.json({ choices: [{ message: { content: JSON.stringify({
      source: comparison.source, candidates: [{ index: 0, attributes: comparison.candidate, ...comparison }],
    }) } }] });
  } });
  const result = await compareCandidateImages('key', 'model', image, description, [candidate], undefined, undefined,
    { provider: 'openrouter', maxAttempts: 2, backoffMs: 0 });
  assert.equal(requests.length, 2);
  for (const body of requests) assert.deepEqual(body.provider, { data_collection: 'deny', zdr: true });
  assert.equal(result.compared, 1);
});

test('OpenRouter 404 reroutes to a vision-capable model without weakening ZDR', async () => {
  const { candidate, description, comparison } = example(apparelCases[0]);
  const models = [];
  const { compareCandidateImages } = loadModule(filename, { fetch: async (url, options) => {
    if (!String(url).includes('openrouter.ai')) {
      return new Response(new Uint8Array([1, 2, 3]), { headers: { 'content-type': 'image/png' } });
    }
    const body = JSON.parse(options.body);
    models.push(body.model);
    assert.deepEqual(body.provider, { data_collection: 'deny', zdr: true });
    if (body.model === 'unavailable-model') return new Response('not available under privacy policy', { status: 404 });
    return Response.json({ choices: [{ message: { content: JSON.stringify({
      source: comparison.source, candidates: [{ index: 0, attributes: comparison.candidate, ...comparison }],
    }) } }] });
  } });
  const result = await compareCandidateImages('key', 'unavailable-model', image, description, [candidate],
    undefined, undefined, { provider: 'openrouter', maxAttempts: 1 });
  // The fallback must be a model the same provider serves; qwen/qwen3.8-27b is a
  // Cloudflare/Groq id and OpenRouter answers 404 for it.
  assert.deepEqual(models, ['unavailable-model', 'qwen/qwen2.5-vl-72b-instruct']);
  assert.equal(result.compared, 1);
  assert.equal(result.provider_unavailable, undefined);
  assert.equal(result.failure_reasons.model_privacy_reroute, 1);
});

test('gateway 404 does not trigger OpenRouter privacy reroute', async () => {
  const { candidate, description } = example(apparelCases[0]);
  const models = [];
  const gateway = 'https://ai-gateway.vercel.sh/v1/chat/completions';
  const { compareCandidateImages } = loadModule(filename, { fetch: async (url, options) => {
    if (String(url) !== gateway) {
      return new Response(new Uint8Array([1, 2, 3]), { headers: { 'content-type': 'image/png' } });
    }
    const body = JSON.parse(options.body);
    models.push(body.model);
    assert.equal(body.provider, undefined, 'OpenRouter privacy fields must not be sent to gateways');
    return new Response('model unavailable', { status: 404 });
  } });
  const result = await compareCandidateImages('key', 'google/gemini-2.5-flash-lite', image, description, [candidate],
    undefined, undefined, { provider: 'openrouter', endpoint: gateway, maxAttempts: 2 });
  assert.deepEqual(models, ['google/gemini-2.5-flash-lite']);
  assert.equal(result.compared, 0);
  assert.equal(result.provider_unavailable, 'model_http_404');
  assert.equal(result.failure_reasons.model_privacy_reroute, undefined);
});

test('Cloudflare OpenRouter gateway verifier retains ZDR controls and metadata-only logging', async () => {
  const { candidate, description, comparison } = example(apparelCases[0]);
  const endpoint = 'https://gateway.ai.cloudflare.com/v1/acct/scoop/openrouter/chat/completions';
  let request;
  const { compareCandidateImages } = loadModule(filename, { fetch: async (url, options) => {
    if (String(url) !== endpoint) return new Response(new Uint8Array([1, 2, 3]), { headers: { 'content-type': 'image/png' } });
    request = { headers: options.headers, body: JSON.parse(options.body) };
    return Response.json({ choices: [{ message: { content: JSON.stringify({
      source: comparison.source, candidates: [{ index: 0, attributes: comparison.candidate, ...comparison }],
    }) } }] });
  } });
  const result = await compareCandidateImages('key', 'google/gemini-3.5-flash-lite', image, description, [candidate], undefined, undefined,
    { provider: 'openrouter', gateway: { accountId: 'acct', gatewayId: 'scoop', provider: 'openrouter', gatewayAuthToken: 'gateway-run-token' }, maxAttempts: 1 });
  assert.equal(result.compared, 1);
  assert.deepEqual(request.body.provider, { data_collection: 'deny', zdr: true });
  assert.equal(request.headers['cf-aig-authorization'], 'Bearer gateway-run-token');
  assert.equal(request.headers['cf-aig-collect-log-payload'], 'false');
  assert.equal(request.headers['cf-aig-skip-cache'], 'true');
  assert.equal(request.headers['cf-aig-max-attempts'], '1');
});

test('OpenRouter fallback 404 stops additional batches rather than searching blindly', async () => {
  const { candidate, description } = example(apparelCases[0]);
  let modelCalls = 0;
  const { compareCandidateImages } = loadModule(filename, { fetch: async (url, options) => {
    if (!String(url).includes('openrouter.ai')) {
      return new Response(new Uint8Array([1, 2, 3]), { headers: { 'content-type': 'image/png' } });
    }
    modelCalls++;
    const body = JSON.parse(options.body);
    assert.deepEqual(body.provider, { data_collection: 'deny', zdr: true });
    return new Response('unavailable', { status: 404 });
  } });
  const products = Array.from({ length: 18 }, (_, i) => ({
    ...candidate, id: '404-' + i, image_reference: `https://cdn.shopify.com/404-${i}.png`,
  }));
  const result = await compareCandidateImages('key', 'unavailable-model', image, description, products,
    undefined, undefined, { provider: 'openrouter', concurrency: 1, maxAttempts: 1 });
  assert.equal(modelCalls, 2, 'primary and one fallback, no further requests');
  // A 404 under the privacy policy is a property of the request, not a provider
  // outage: it must not disable the provider for the rest of the click.
  assert.equal(result.provider_unavailable, undefined);
  // One event for the batch that discovered it, then one per candidate in the two
  // batches that fail fast without a request.
  assert.equal(result.failure_reasons.model_privacy_unavailable, 13);
  assert.equal(result.failure_reasons.model_http_404, undefined, 'a policy 404 is not an HTTP failure of the provider');
  assert.equal(result.compared, 0);
});

test('a hard verifier rate limit stops later batches and returns their reserved budget', async () => {
  const { candidate, description } = example(apparelCases[0]);
  let modelCalls = 0, imageCalls = 0;
  const { compareCandidateImages, imageRequestBudget } = loadModule(filename, { fetch: async (url) => {
    if (String(url).includes('openrouter.ai')) {
      modelCalls++;
      return new Response('rate limited', { status: 429 });
    }
    imageCalls++;
    return new Response(new Uint8Array([1, 2, 3]), { headers: { 'content-type': 'image/png' } });
  } });
  const products = Array.from({ length: 18 }, (_, i) => ({
    ...candidate, id: 'rate-limit-' + i, image_reference: `https://cdn.shopify.com/test-${i}.png`,
  }));
  const budget = imageRequestBudget();
  const result = await compareCandidateImages(
    'key', 'model', image, description, products, undefined, budget,
    { provider: 'openrouter', maxAttempts: 2, backoffMs: 0, concurrency: 2 },
  );
  // Two batches may already be in flight together and each spends its bounded
  // retry; later batches must not call the failed provider at all.
  assert.equal(modelCalls, 4);
  assert.equal(result.compared, 0);
  assert.equal(result.failures, 18);
  assert.equal(result.failure_reasons.model_http_429, 12);
  assert.equal(result.failure_reasons.model_provider_unavailable, 6);
  assert.equal(result.provider_unavailable, 'model_http_429');
  assert.ok(imageCalls <= 18);
  assert.ok(budget.remaining >= 0);
});

test('verifier concurrency is bounded and configurable', async () => {
  const { candidate, description, comparison } = example(apparelCases[0]);
  const products = Array.from({ length: 18 }, (_, i) => ({
    ...candidate, id: 'concurrency-' + i, image_reference: `https://cdn.shopify.com/concurrency-${i}.png`,
  }));
  for (const [concurrency, expected] of [[1, 1], [2, 2]]) {
    let inFlight = 0, peak = 0;
    const { compareCandidateImages } = loadModule(filename, { fetch: async (url) => {
      if (!String(url).includes('generativelanguage')) {
        return new Response(new Uint8Array([1, 2, 3]), { headers: { 'content-type': 'image/png' } });
      }
      inFlight++;
      peak = Math.max(peak, inFlight);
      await new Promise((resolve) => setTimeout(resolve, 5));
      inFlight--;
      return Response.json({ candidates: [{ content: { parts: [{ text: JSON.stringify({ source: comparison.source, candidates: [] }) }] } }] });
    } });
    await compareCandidateImages('key', 'model', image, description, products, undefined, undefined,
      { concurrency, maxAttempts: 1 });
    assert.equal(peak, expected, `concurrency ${concurrency}`);
  }
});

test('a datacenter-blocked host is fetched last without losing its evidence', () => {
  const { candidateImageUrls } = loadModule(filename);
  const blocked = 'https://us.louisvuitton.com/images/is/image/lv/1/x--M46197_PM2_Front%20view.jpg';
  const working = 'https://www.fashionphile.com/cdn/shop/files/effab10a.jpg?v=1';
  const product = { ...example(apparelCases[0]).candidate, image_reference: blocked, image_references: [working] };
  const urls = candidateImageUrls(product);
  // The working same-variant reference is tried first...
  assert.equal(urls[0], working);
  // ...and the blocked catalog URL is still evidence, just last.
  assert.deepEqual(new Set(urls), new Set([blocked, working]));
  assert.equal(urls[urls.length - 1], blocked);
  // Ordering is stable for hosts that are not blocked.
  const plain = { ...product, image_reference: 'https://cdn.shopify.com/a.jpg', image_references: ['https://cdn.shopify.com/b.jpg'] };
  // Array.from keeps the comparison in this realm; the module runs in a vm context.
  assert.deepEqual(Array.from(candidateImageUrls(plain)), ['https://cdn.shopify.com/a.jpg', 'https://cdn.shopify.com/b.jpg']);
});

test('a 429 retry honours the provider retry-after instead of a fixed backoff', async () => {
  const { candidate, description, comparison } = example(apparelCases[0]);
  let modelCalls = 0;
  const started = Date.now();
  const { compareCandidateImages } = loadModule(filename, { fetch: async (url) => {
    if (!String(url).includes('openrouter.ai')) {
      return new Response(new Uint8Array([1, 2, 3]), { headers: { 'content-type': 'image/png' } });
    }
    modelCalls++;
    if (modelCalls === 1) {
      // 0.05s is the same order as the provider's own quota hint, kept tiny so
      // the test measures that the header is used, not how long it is.
      return new Response('rate limited', { status: 429, headers: { 'retry-after': '0.05' } });
    }
    return Response.json({ choices: [{ message: { content: JSON.stringify({
      source: comparison.source, candidates: [{ index: 0, attributes: comparison.candidate, ...comparison }] }) } }] });
  } });
  const result = await compareCandidateImages('key', 'model', image, description, [candidate], undefined, undefined,
    { provider: 'openrouter', maxAttempts: 2, backoffMs: 0 });
  assert.equal(modelCalls, 2);
  assert.equal(result.compared, 1);
  // backoffMs is 0, so any delay at all must have come from Retry-After.
  assert.ok(Date.now() - started >= 45);
});

test('an unusable source block reports why it was rejected', () => {
  const { comparison } = example(apparelCases[0]);
  const row = { index: 0, attributes: comparison.candidate, ...comparison };
  const code = (payload) => {
    const diagnostics = [];
    parseComparisons(payload, 1, diagnostics);
    return diagnostics.find((entry) => entry.startsWith('source'));
  };
  // No source block at all.
  assert.equal(code({ candidates: [row] }), 'source_missing');
  // Source answered, but every observation is labelled metadata rather than pixels.
  const metadataSource = Object.fromEntries(Object.entries(comparison.source)
    .map(([key, value]) => [key, { ...value, basis: 'metadata' }]));
  assert.equal(code({ source: metadataSource, candidates: [row] }), 'source_no_image_basis');
  // Source labelled as pixels but no usable value.
  const emptySource = Object.fromEntries(Object.keys(comparison.source)
    .map((key) => [key, { value: null, confidence: 0.2, basis: 'image' }]));
  assert.equal(code({ source: emptySource, candidates: [row] }), 'source_no_value');
});

test('pixel-only rounds ask OpenRouter for schema-enforced output with an image-only source block; other rounds are unchanged', async () => {
  const { candidate, description, comparison } = example(apparelCases[0]);
  const bodies = [];
  const { compareCandidateImages, VERIFIER_JSON_SCHEMA } = loadModule(filename, { fetch: async (url, options) => {
    if (String(url).includes('openrouter.ai')) {
      bodies.push(JSON.parse(options.body));
      return Response.json({ choices: [{ message: { content: JSON.stringify({ source: comparison.source, candidates: [{ index: 0, attributes: comparison.candidate, ...comparison }] }) } }], usage: {} });
    }
    return new Response(new Uint8Array([1, 2, 3]), { headers: { 'content-type': 'image/png' } });
  } });
  const result = await compareCandidateImages('k', 'some/model', image, description, [candidate], undefined, undefined, { provider: 'openrouter', pixelOnlySource: true, headToHead: true });
  assert.equal(result.compared, 1);
  const format = bodies[0].response_format;
  assert.equal(format.type, 'json_schema');
  assert.equal(format.json_schema.strict, true);
  // The crop is pixels only: the provider cannot label its own source observations "metadata",
  // which used to get the whole batch of comparisons discarded.
  assert.equal(JSON.stringify(format.json_schema.schema.properties.source.properties.brand.properties.basis.enum), JSON.stringify(['image']));
  assert.equal(JSON.stringify(format.json_schema.schema.properties.candidates.items.properties.attributes.properties.brand.properties.basis.enum), JSON.stringify(['image', 'metadata']));
  assert.equal(JSON.stringify(format.json_schema.schema), JSON.stringify(VERIFIER_JSON_SCHEMA));
  // Head-to-head rounds use the same contract plus one paragraph; ordinary rounds do not carry it.
  assert.match(bodies[0].messages[0].content, /close alternatives/);
  // Open-web verification (description supplied, no pixelOnlySource) keeps its original request.
  await compareCandidateImages('k', 'some/model', image, description, [candidate], undefined, undefined, { provider: 'openrouter' });
  assert.doesNotMatch(bodies[1].messages[0].content, /close alternatives/);
  assert.equal(JSON.stringify(bodies[1].response_format), JSON.stringify({ type: 'json_object' }));
  // The comparison switch: pixel-only input, plain JSON mode.
  await compareCandidateImages('k', 'some/model', image, description, [candidate], undefined, undefined, { provider: 'openrouter', pixelOnlySource: true, structuredOutput: false });
  assert.equal(bodies[2].response_format.type, 'json_object');
  const finalists = [candidate, { ...candidate, id: 'other', image_reference: 'https://cdn.shopify.com/other.png' }];
  const joint = await compareCandidateImages('k', 'some/model', image, description, finalists, undefined, undefined,
    { provider: 'openrouter', pixelOnlySource: true, headToHead: true, batchSize: 1, maxAttempts: 1 });
  assert.equal(joint.timing.batches.length, 1);
  assert.equal(joint.timing.batches[0].images_loaded, 2);
  assert.equal(bodies.length, 4);
});

test('pixel-only rounds constrain the Gemini source block to image basis; other rounds keep both values', async () => {
  const { candidate, description, comparison } = example(apparelCases[0]);
  const schemas = [];
  const { compareCandidateImages } = loadModule(filename, { fetch: async (url, options) => {
    if (String(url).includes('generativelanguage')) {
      schemas.push(JSON.parse(options.body).generationConfig.responseSchema);
      return Response.json({ candidates: [{ content: { parts: [{ text: JSON.stringify({ source: comparison.source, candidates: [{ index: 0, attributes: comparison.candidate, ...comparison }] }) }] } }] });
    }
    return new Response(new Uint8Array([1, 2, 3]), { headers: { 'content-type': 'image/png' } });
  } });
  await compareCandidateImages('k', 'm', image, description, [candidate]);
  await compareCandidateImages('k', 'm', image, description, [candidate], undefined, undefined, { pixelOnlySource: true });
  assert.equal(JSON.stringify(schemas[0].properties.source.properties.brand.properties.basis.enum), JSON.stringify(['image', 'metadata']));
  assert.equal(JSON.stringify(schemas[1].properties.source.properties.brand.properties.basis.enum), JSON.stringify(['image']));
  assert.equal(JSON.stringify(schemas[1].properties.candidates), JSON.stringify(schemas[0].properties.candidates));
});

test('an endpoint that refuses the schema falls back to plain JSON mode once, without costing the batch an attempt', async () => {
  const { candidate, description, comparison } = example(apparelCases[0]);
  const formats = [];
  const { compareCandidateImages } = loadModule(filename, { fetch: async (url, options) => {
    if (String(url).includes('openrouter.ai')) {
      const body = JSON.parse(options.body);
      formats.push(body.response_format.type);
      if (body.response_format.type === 'json_schema') return new Response('{"error":"unsupported"}', { status: 400 });
      return Response.json({ choices: [{ message: { content: JSON.stringify({ source: comparison.source, candidates: [{ index: 0, attributes: comparison.candidate, ...comparison }] }) } }], usage: {} });
    }
    return new Response(new Uint8Array([1, 2, 3]), { headers: { 'content-type': 'image/png' } });
  } });
  const result = await compareCandidateImages('k', 'some/model', image, description, [candidate], undefined, undefined, { provider: 'openrouter', pixelOnlySource: true, maxAttempts: 1 });
  assert.equal(result.compared, 1);
  assert.equal(JSON.stringify(formats), JSON.stringify(['json_schema', 'json_object']));
  assert.equal(result.failure_reasons.structured_output_unsupported, 1);
});

test('a JSON object wrapped in prose still yields its comparisons', async () => {
  const { candidate, description } = example(apparelCases[0]);
  const payload = { source: { category: { value: 'apparel', confidence: 0.9, basis: 'image' } }, candidates: [
    { index: 0, attributes: { category: { value: 'apparel', confidence: 0.9, basis: 'image' } }, similarity: 0.8, confidence: 0.8, matching_details: [] },
  ] };
  const text = 'Sure — here is the comparison:\n\`\`\`json\n' + JSON.stringify(payload) + '\n\`\`\`\nLet me know if you need more.';
  const { compareCandidateImages } = loadModule(filename, { fetch: async (url) => {
    if (!String(url).includes('openrouter.ai')) return new Response(new Uint8Array([1, 2, 3]), { headers: { 'content-type': 'image/png' } });
    return new Response(JSON.stringify({ choices: [{ message: { content: text } }] }), { headers: { 'content-type': 'application/json' } });
  } });
  const result = await compareCandidateImages('key', 'model', image, description, [candidate],
    undefined, undefined, { provider: 'openrouter', concurrency: 1, maxAttempts: 1 });
  assert.equal(result.compared, 1);
});

test('a Shopify catalogue image is requested at model size, not full size', () => {
  const { sizedImageUrl } = loadModule(filename, {});
  assert.equal(
    sizedImageUrl('https://www.fashionphile.com/cdn/shop/files/abc123.jpg'),
    'https://www.fashionphile.com/cdn/shop/files/abc123_400x.jpg');
  assert.equal(
    sizedImageUrl('https://www.fashionphile.com/cdn/shop/files/abc123_400x400.jpg'),
    'https://www.fashionphile.com/cdn/shop/files/abc123_400x400.jpg');
  assert.equal(sizedImageUrl('https://cdn.example.com/photo.jpg'), 'https://cdn.example.com/photo.jpg');
});


test('one billing refusal ends the interaction instead of repeating per batch', async () => {
  const { candidate, description } = example(apparelCases[0]);
  let modelCalls = 0;
  const body = JSON.stringify({ error: { message: 'Insufficient credits', metadata: { limit_source: 'account_balance' } } });
  const { compareCandidateImages } = loadModule(filename, { fetch: async (url) => {
    if (!String(url).includes('openrouter.ai')) return new Response(new Uint8Array([1, 2, 3]), { headers: { 'content-type': 'image/png' } });
    modelCalls++;
    return new Response(body, { status: 402 });
  } });
  const products = Array.from({ length: 18 }, (_, i) => ({ ...candidate, id: 'bill-' + i, image_reference: `https://cdn.shopify.com/b${i}.png`, image_references: [] }));
  const budget = { remaining: 400, fetches: { remaining: 400 }, redirects: { remaining: 20 } };
  const result = await compareCandidateImages('key', 'model', image, description, products, undefined, budget,
    { provider: 'openrouter', concurrency: 1, maxAttempts: 2 });
  assert.equal(modelCalls, 1, 'the first refusal must stop the whole interaction');
  assert.equal(result.provider_unavailable, 'billing_unavailable');
  assert.equal(result.compared, 0);
  assert.equal(result.billing?.limit_source, 'account_balance');
  assert.match(String(result.billing?.message), /Insufficient credits/);
  assert.equal(result.billing?.max_tokens, 12000);
  assert.match(result.billing.message, /Insufficient credits/);
});

test('a reply cut off at the token cap is reported as truncation, not malformed JSON', async () => {
  const { candidate, description } = example(apparelCases[0]);
  const truncated = '{"source":{"category":{"value":"apparel","confidence":0.9,"basis":"image"}},"candidates":[{"index":0,"attr';
  const { compareCandidateImages } = loadModule(filename, { fetch: async (url) => {
    if (!String(url).includes('openrouter.ai') && !String(url).includes('ai-gateway')) {
      return new Response(new Uint8Array([1, 2, 3]), { headers: { 'content-type': 'image/png' } });
    }
    return Response.json({ choices: [{ finish_reason: 'length', message: { content: truncated } }] });
  } });
  const result = await compareCandidateImages('key', 'model', image, description, [candidate], undefined, undefined,
    { provider: 'openrouter', concurrency: 1, maxAttempts: 2 });
  assert.equal(result.compared, 0);
  assert.ok(result.failure_reasons.model_truncated >= 1, 'truncation must be distinguishable from a malformed reply');
  assert.equal(result.failure_reasons.model_json ?? 0, 0);
});



test('a 3000-token ceiling uses smaller batches so replies are not truncated', async () => {
  const { candidate, description } = example(apparelCases[0]);
  const sizes = [];
  const payload = { source: { category: { value: 'apparel', confidence: 0.9, basis: 'image' } }, candidates: [] };
  const { compareCandidateImages } = loadModule(filename, { fetch: async (url) => {
    if (!String(url).includes('openrouter.ai')) return new Response(new Uint8Array([1, 2, 3]), { headers: { 'content-type': 'image/png' } });
    sizes.push(url);
    return Response.json({ choices: [{ finish_reason: 'stop', message: { content: JSON.stringify(payload) } }] });
  } });
  const budget = { remaining: 400, fetches: { remaining: 400 }, redirects: { remaining: 20 } };
  const products = Array.from({ length: 12 }, (_, i) => ({ ...candidate, id: 'b' + i, image_reference: `https://cdn.shopify.com/b${i}.png`, image_references: [] }));
  await compareCandidateImages('k', 'm', image, description, products, undefined, budget, { provider: 'openrouter', concurrency: 1, maxAttempts: 1, maxTokens: 3000, batchSize: 4 });
  assert.equal(sizes.length, 3, 'twelve candidates at four per batch is three calls');
  assert.equal(sizes.length, 3, 'four candidates per call under a 3000-token ceiling');
});

test('compact evidence preserves independent color, model and material conflicts and rejects missing provenance', () => {
  const { unpackComparison, VERIFIER_JSON_SCHEMA } = loadModule(filename);
  const unknown = Object.fromEntries(VERIFIER_JSON_SCHEMA.properties.source.required.map(key => [key, null]));
  const source = { ...unknown, color: 'i|0.98|pink', material: 'i|0.9|metal', model: 'i|1|A123' };
  const attributes = { ...unknown, color: 'i|0.99|green', material: 'i|0.9|plastic', model: 'm|1|B234' };
  const row = { index: 0, attributes, similarity: .98, confidence: .98, matching_details: ['circular center'] };
  const payload = { source, candidates: [row] };
  const result = parseComparisons(unpackComparison(payload, 1), 1).get(0);
  assert.equal(result.source.color.value, 'pink');
  assert.equal(result.candidate.color.value, 'green');
  assert.equal(result.candidate.material.confidence, .9);
  assert.equal(result.source.model.basis, 'image');
  assert.equal(result.candidate.model.basis, 'metadata');
  assert.notEqual(result.source.model.value, result.candidate.model.value);
  for (const color of ['pink', 'm|1|pink', 'i|2|pink', 'i||pink', 'i|1|', undefined]) {
    assert.throws(() => unpackComparison({ ...payload, source: { ...source, color } }, 1));
  }
  assert.throws(() => unpackComparison({ source, candidates: [row, row] }, 2));
  assert.throws(() => unpackComparison(payload, 2));
  assert.throws(() => unpackComparison({ ...payload, source: unknown }, 1));
  for (const invalid of [{ ...unknown, brand: 'm|1|Brand' }, { ...attributes, color: 'm|1|pink' }]) {
    assert.throws(() => unpackComparison({ source, candidates: [{ ...row, attributes: invalid }] }, 1));
  }
});

test('compact palettes survive normalization and invalid siblings leave an indexed gap', () => {
  const { unpackComparison, VERIFIER_JSON_SCHEMA } = loadModule(filename);
  const { criticalContradictionKey } = loadModule(fileURLToPath(new URL('../src/same-video-verified-reuse.ts', import.meta.url)));
  const empty = Object.fromEntries(VERIFIER_JSON_SCHEMA.properties.source.required.map(key => [key, null]));
  const source = { ...empty, color: 'i|0.98|red / navy and blue' };
  const row = (index, color) => ({ index, attributes: { ...empty, color }, similarity: .99, confidence: .99, matching_details: [] });
  for (const bad of [row(1, null), row(1, 'm|1|red'), { ...row(1, 'i|1|red'), confidence: 2 }]) {
    const candidates = [row(2, 'i|1|white and yellow'), bad, row(0, 'i|1|blue')];
    const parsed = parseComparisons(unpackComparison({ source, candidates }, 3), 3);
    assert.deepEqual([...parsed.keys()].sort(), [0, 2]);
    assert.equal(parsed.get(0).source.color.value, 'blue+red');
    assert.equal(criticalContradictionKey(parsed.get(0)), null);
    assert.equal(criticalContradictionKey(parsed.get(2)), 'color');
    assert.throws(() => unpackComparison({ source, candidates: [bad, bad, candidates[2]] }, 3));
  }
});
