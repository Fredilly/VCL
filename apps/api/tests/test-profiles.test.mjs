import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveProfile, requireCredentials, estimateCostUsd, PROFILES } from '../../../tools/test-profiles.mjs';

test('MOCK is the default and never asks for a credential', () => {
  assert.equal(resolveProfile(undefined), PROFILES.MOCK);
  assert.equal(resolveProfile('mock').live, false);
  assert.deepEqual(requireCredentials(PROFILES.MOCK, {}), []);
});

test('CHEAP tries included capacity first and is isolated from production selection', () => {
  const cheap = resolveProfile('CHEAP');
  assert.equal(cheap.live, true);
  assert.equal(cheap.order[0].provider, 'cloudflare');
  assert.ok(cheap.order.some((candidate) => candidate.model === 'gemini-2.5-flash-lite'));
  assert.ok(cheap.order.some((candidate) => candidate.model === 'qwen/qwen3.7-flash'));
  assert.ok(cheap.order.some((candidate) => candidate.model === 'openai/gpt-5-nano'));
  assert.ok(!cheap.order.some((candidate) => candidate.model === 'google/gemini-3.5-flash-lite'));
});

test('REFERENCE is the validated production model', () => {
  assert.deepEqual(resolveProfile('REFERENCE').order, [{ provider: 'openrouter', model: 'google/gemini-3.5-flash-lite' }]);
});

test('live profiles report missing credentials without inventing them', () => {
  assert.deepEqual(requireCredentials(PROFILES.CHEAP, {}), ['GEMINI_API_KEY', 'OPENROUTER_API_KEY', 'OPENROUTER_API_KEY']);
  assert.deepEqual(requireCredentials(PROFILES.REFERENCE, { OPENROUTER_API_KEY: 'x' }), []);
});

test('cost estimate follows list prices', () => {
  const cost = estimateCostUsd('google/gemini-3.5-flash-lite', 1_000_000, 100_000);
  assert.ok(Math.abs(cost - (0.30 + 0.25)) < 1e-9);
});
