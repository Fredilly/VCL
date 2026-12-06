import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadModule } from './helpers/load-ts.mjs';

const budget = loadModule(new URL('../src/ai-budget.ts', import.meta.url).pathname, {});
const model = '@cf/qwen/qwen3.8-27b';

function hooks({ reserveOk = true } = {}) {
  const calls = { reserved: 0, committed: [] };
  return {
    calls,
    reserve: async (neurons) => { calls.reserved = neurons; return { ok: reserveOk, day: '2026-12-06' }; },
    commit: async (input) => { calls.committed.push(input); },
  };
}

test('a blocked budget refuses before any model call', async () => {
  let called = false;
  const binding = budget.createBudgetedAiBinding({ async run() { called = true; return {}; } }, hooks({ reserveOk: false }));
  await assert.rejects(binding.run(model, {}), /NEURON_BUDGET_EXHAUSTED/);
  assert.equal(called, false);
});

test('reported usage is reconciled to actual neurons', async () => {
  const h = hooks();
  const binding = budget.createBudgetedAiBinding({ async run() { return { usage: { neurons: 32.4 } }; } }, h);
  await binding.run(model, {});
  assert.equal(h.calls.reserved, 500);
  assert.equal(h.calls.committed[0].day, '2026-12-06');
  assert.equal(h.calls.committed[0].reserved, 500);
  assert.equal(h.calls.committed[0].actual, 33);
});

test('missing usage commits the full reservation, never zero', async () => {
  const h = hooks();
  const binding = budget.createBudgetedAiBinding({ async run() { return { choices: [] }; } }, h);
  await binding.run(model, {});
  assert.equal(h.calls.committed[0].actual, 500);
});

test('a thrown or timed-out call commits the full reservation', async () => {
  const h = hooks();
  const binding = budget.createBudgetedAiBinding({ async run() { throw new Error('timeout'); } }, h);
  await assert.rejects(binding.run(model, {}));
  assert.equal(h.calls.committed[0].actual, 500);
});

test('unmeasured models keep a 1,500-neuron bound; measured chat models 500', () => {
  assert.equal(budget.reservationFor('@cf/moondream/moondream3.1-9B-A2B'), 1500);
  assert.equal(budget.reservationFor('@cf/meta/llama-3.2-11b-vision-instruct'), 1500);
  assert.equal(budget.reservationFor('@cf/qwen/qwen3.8-27b'), 500);
});

test('production call sites construct only the budgeted binding', () => {
  const server = readFileSync(new URL('../src/server.ts', import.meta.url), 'utf8');
  const jev = readFileSync(new URL('../src/jev-binding.ts', import.meta.url), 'utf8');
  assert.match(server, /new CloudflareVisionProvider\(createBudgetedAiBinding/);
  assert.doesNotMatch(server, /new CloudflareVisionProvider\(env\.AI/);
  assert.match(jev, /createBudgetedAiBinding\(env\.AI/);
  assert.doesNotMatch(jev, /return env\.AI;/);
});
