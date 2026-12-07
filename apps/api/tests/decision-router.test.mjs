import test from 'node:test';
import assert from 'node:assert/strict';
import { loadModule } from './helpers/load-ts.mjs';

const mod = loadModule(new URL('../src/decision-router.ts', import.meta.url).pathname);
const candidates = [
  { key: 'c0', title: 'Marais bag', brand: 'Fabrique', image_reference: '/product-reference/a' },
  { key: 'c1', title: 'Monti bag', brand: 'Fabrique', image_reference: '/product-reference/b' },
];
const input = {
  apiKey: 'test-key', baseUrl: 'https://openrouter.ai/api/v1',
  cropDataUrl: 'data:image/jpeg;base64,AAAA', candidates,
  origin: 'https://api.example.test',
};

test('builds one labelled choice over crop and every candidate image', () => {
  const request = mod.buildDecisionRequest(input);
  assert.equal(request.model, 'google/gemini-decision-1');
  assert.deepEqual(Object.keys(request.questions.roster.criteria), ['c0', 'c1', 'none']);
  assert.equal(request.state.filter((part) => part.type === 'image_url').length, 3);
  assert.match(JSON.stringify(request.state), /product-reference\/a/);
});

test('returns a ranked shortlist and never exposes none as a product', async () => {
  const route = await mod.routeRosterWithDecision({
    ...input,
    fetchImpl: async () => new Response(JSON.stringify({
      answers: { roster: { type: 'choice', choice: 'c1', confidence: 0.92, probabilities: { c0: 0.06, c1: 0.92, none: 0.02 } } },
      usage: { cost: 0.0004, total_input_tokens: 4000 },
    }), { status: 200 }),
  });
  assert.equal(route.choice, 'c1');
  assert.equal(route.confidence, 0.92);
  assert.equal(route.shortlist.join(','), 'c1,c0');
  assert.equal(route.cost_usd, 0.0004);
});

test('maps none to null and fails closed on provider errors', async () => {
  const none = await mod.routeRosterWithDecision({
    ...input,
    fetchImpl: async () => new Response(JSON.stringify({
      answers: { roster: { choice: 'none', confidence: 0.8, probabilities: { c0: 0.1, c1: 0.1, none: 0.8 } } },
    }), { status: 200 }),
  });
  assert.equal(none.choice, null);
  const failed = await mod.routeRosterWithDecision({
    ...input,
    fetchImpl: async () => new Response('{}', { status: 500 }),
  });
  assert.equal(failed, null);
});
