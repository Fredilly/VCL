import test from 'node:test';
import assert from 'node:assert/strict';
import { aiGatewayEndpoint, aiGatewayHeaders, cloudflareGatewayCompatible } from '../dist/src/ai-gateway.js';
import { GroqVisionProvider } from '../dist/src/groq-vision.js';
import { GeminiVisionProvider } from '../dist/src/gemini-vision.js';

test('Cloudflare native provider compatibility is explicit', () => {
  assert.equal(cloudflareGatewayCompatible('groq'), true);
  assert.equal(cloudflareGatewayCompatible('google-ai-studio'), true);
  assert.equal(cloudflareGatewayCompatible('openrouter'), false);
  assert.equal(cloudflareGatewayCompatible('workers-ai'), false);
});

test('provider native gateway endpoints preserve model API paths', () => {
  const route = { accountId: 'account-id', gatewayId: 'scoop', provider: 'groq' };
  assert.equal(aiGatewayEndpoint(route, '/chat/completions'), 'https://gateway.ai.cloudflare.com/v1/account-id/scoop/groq/chat/completions');
  assert.equal(aiGatewayEndpoint({ ...route, provider: 'google-ai-studio' }, 'models/gemini-3.6-flash:generateContent'), 'https://gateway.ai.cloudflare.com/v1/account-id/scoop/google-ai-studio/models/gemini-3.6-flash:generateContent');
});

test('gateway request disables payload collection, cache and retries while retaining provider auth', () => {
  assert.deepEqual(aiGatewayHeaders('test-key'), {
    Authorization: 'Bearer test-key',
    'Content-Type': 'application/json',
    'cf-aig-collect-log-payload': 'false',
    'cf-aig-skip-cache': 'true',
    'cf-aig-max-attempts': '1',
  });
});

test('Groq vision request uses gateway with original model, key, and OpenAI-compatible response parsing', async () => {
  const originalFetch = globalThis.fetch;
  let request;
  globalThis.fetch = async (url, init) => {
    request = { url: String(url), init };
    return Response.json({ choices: [{ message: { content: '{"category":"shoe"}' } }], usage: { prompt_tokens: 2, completion_tokens: 3, total_tokens: 5 } });
  };
  try {
    const provider = new GroqVisionProvider('groq-secret', 'qwen/qwen3.8-27b', { accountId: 'acct', gatewayId: 'scoop', provider: 'groq' });
    const result = await provider.analyzeSelection('data:image/png;base64,aGVsbG8=');
    assert.equal(request.url, 'https://gateway.ai.cloudflare.com/v1/acct/scoop/groq/chat/completions');
    assert.equal(request.init.headers.Authorization, 'Bearer groq-secret');
    assert.equal(JSON.parse(request.init.body).model, 'qwen/qwen3.8-27b');
    assert.equal(result.category, 'shoe');
  } finally { globalThis.fetch = originalFetch; }
});

test('Gemini vision request uses gateway path with x-goog-api-key replaced by existing bearer key and parses native response', async () => {
  const originalFetch = globalThis.fetch;
  let request;
  globalThis.fetch = async (url, init) => {
    request = { url: String(url), init };
    return Response.json({ candidates: [{ content: { parts: [{ text: '{"category":"bag"}' }] } }], usageMetadata: { promptTokenCount: 1, candidatesTokenCount: 2, totalTokenCount: 3 } });
  };
  try {
    const provider = new GeminiVisionProvider('gemini-secret', 'gemini-3.6-flash', { accountId: 'acct', gatewayId: 'scoop', provider: 'google-ai-studio' });
    const result = await provider.analyzeSelection('data:image/png;base64,aGVsbG8=');
    assert.equal(request.url, 'https://gateway.ai.cloudflare.com/v1/acct/scoop/google-ai-studio/models/gemini-3.6-flash:generateContent');
    assert.equal(request.init.headers.Authorization, 'Bearer gemini-secret');
    assert.equal(request.init.headers['x-goog-api-key'], undefined);
    assert.equal(result.category, 'bag');
  } finally { globalThis.fetch = originalFetch; }
});
