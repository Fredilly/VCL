import test from 'node:test';
import assert from 'node:assert/strict';
import { aiGatewayEndpoint, aiGatewayHeaders } from '../dist/src/ai-gateway.js';
import { GroqVisionProvider } from '../dist/src/groq-vision.js';
import { GeminiVisionProvider } from '../dist/src/gemini-vision.js';
import { OpenRouterVisionProvider } from '../dist/src/openrouter-vision.js';

test('provider-specific endpoint paths are preserved', () => {
  const route = { accountId: 'acct', gatewayId: 'scoop', provider: 'groq' };
  assert.equal(aiGatewayEndpoint(route, 'chat/completions'), 'https://gateway.ai.cloudflare.com/v1/acct/scoop/groq/chat/completions');
  assert.equal(aiGatewayEndpoint({ ...route, provider: 'google-ai-studio' }, 'v1/models/gemini-3.6-flash:generateContent'), 'https://gateway.ai.cloudflare.com/v1/acct/scoop/google-ai-studio/v1/models/gemini-3.6-flash:generateContent');
});

test('metadata-only, cache bypass and no-gateway-retry headers retain provider and optional gateway authentication', () => {
  const headers = aiGatewayHeaders('groq-key', 'groq', 'gateway-run-token');
  assert.equal(headers.Authorization, 'Bearer groq-key');
  assert.equal(headers['cf-aig-authorization'], 'Bearer gateway-run-token');
  assert.equal(headers['cf-aig-collect-log-payload'], 'false');
  assert.equal(headers['cf-aig-skip-cache'], 'true');
  assert.equal(headers['cf-aig-max-attempts'], '1');
  const google = aiGatewayHeaders('google-key', 'google-ai-studio', 'gateway-run-token');
  assert.equal(google['x-goog-api-key'], 'google-key');
  assert.equal(google.Authorization, undefined);
  assert.equal(google['cf-aig-authorization'], 'Bearer gateway-run-token');
});

test('Groq vision request uses documented gateway with original model and native parsing', async () => {
  const originalFetch = globalThis.fetch; let request;
  globalThis.fetch = async (url, init) => { request = { url: String(url), init }; return Response.json({ choices: [{ message: { content: '{"category":"shoe"}' } }], usage: { prompt_tokens: 2, completion_tokens: 3, total_tokens: 5 } }); };
  try {
    const provider = new GroqVisionProvider('groq-secret', 'qwen/qwen3.8-27b', { accountId: 'acct', gatewayId: 'scoop', provider: 'groq' });
    const result = await provider.analyzeSelection('data:image/png;base64,aGVsbG8=');
    assert.equal(request.url, 'https://gateway.ai.cloudflare.com/v1/acct/scoop/groq/chat/completions');
    assert.equal(request.init.headers.Authorization, 'Bearer groq-secret');
    assert.equal(JSON.parse(request.init.body).model, 'qwen/qwen3.8-27b');
    assert.equal(result.category, 'shoe');
  } finally { globalThis.fetch = originalFetch; }
});

test('Gemini vision request uses documented v1 path, x-goog-api-key and native parsing', async () => {
  const originalFetch = globalThis.fetch; let request;
  globalThis.fetch = async (url, init) => { request = { url: String(url), init }; return Response.json({ candidates: [{ content: { parts: [{ text: '{"category":"bag"}' }] } }], usageMetadata: { promptTokenCount: 1, candidatesTokenCount: 2, totalTokenCount: 3 } }); };
  try {
    const provider = new GeminiVisionProvider('gemini-secret', 'gemini-3.6-flash', { accountId: 'acct', gatewayId: 'scoop', provider: 'google-ai-studio' });
    const result = await provider.analyzeSelection('data:image/png;base64,aGVsbG8=');
    assert.equal(request.url, 'https://gateway.ai.cloudflare.com/v1/acct/scoop/google-ai-studio/v1/models/gemini-3.6-flash:generateContent');
    assert.equal(request.init.headers['x-goog-api-key'], 'gemini-secret');
    assert.equal(result.category, 'bag');
  } finally { globalThis.fetch = originalFetch; }
});

test('OpenRouter gateway uses the documented chat endpoint and retains bearer authentication and response parsing', async () => {
  const originalFetch = globalThis.fetch; let request;
  globalThis.fetch = async (url, init) => { request = { url: String(url), init }; return Response.json({ choices: [{ message: { content: '{"category":"shoe"}' } }], usage: { prompt_tokens: 1, completion_tokens: 1, total_tokens: 2 } }); };
  try {
    const provider = new OpenRouterVisionProvider('or-secret', 'google/gemini-2.5-flash-lite', 'https://gateway.ai.cloudflare.com/v1/acct/scoop/openrouter/chat/completions', 'gateway-run-token');
    const result = await provider.analyzeSelection('data:image/png;base64,aGVsbG8=');
    assert.equal(request.url, 'https://gateway.ai.cloudflare.com/v1/acct/scoop/openrouter/chat/completions');
    assert.equal(request.init.headers.Authorization, 'Bearer or-secret');
    assert.equal(request.init.headers['cf-aig-authorization'], 'Bearer gateway-run-token');
    assert.equal(request.init.headers['cf-aig-collect-log-payload'], 'false');
    assert.deepEqual(JSON.parse(request.init.body).provider, { data_collection: 'deny', zdr: true });
    assert.equal(result.category, 'shoe');
  } finally { globalThis.fetch = originalFetch; }
});
