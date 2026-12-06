import test from 'node:test';
import assert from 'node:assert/strict';
import { loadModule } from './helpers/load-ts.mjs';

const budget = loadModule(new URL('../src/neuron-budget.ts', import.meta.url).pathname, {});
const ledgerMod = loadModule(new URL('../src/verified-product-ledger.ts', import.meta.url).pathname, {});

function store() {
  const map = new Map();
  return { map, read: async (k) => map.get(`neuron:${k}`), write: async (v) => { map.set(`neuron:${v.day}`, v); } };
}

test('UTC day and the 9,500 target', () => {
  assert.equal(budget.utcDay(Date.UTC(2026, 11, 5, 23, 59)), '2026-12-05');
  assert.equal(budget.utcDay(Date.UTC(2026, 11, 6, 0, 0)), '2026-12-06');
  assert.equal(budget.NEURON_TARGET, 9500);
});

test('reservations include in-flight work and fail closed at the target', async () => {
  const fake = store();
  const a = await budget.reserveNeurons(fake, { neurons: 5000, now: Date.UTC(2026, 11, 5, 10) });
  assert.equal(a.ok, true);
  const b = await budget.reserveNeurons(fake, { neurons: 4600, now: Date.UTC(2026, 11, 5, 11) });
  assert.equal(b.ok, false);
  assert.equal(b.reason, 'budget_exhausted');
  const c = await budget.reserveNeurons(fake, { neurons: 4500, now: Date.UTC(2026, 11, 5, 12) });
  assert.equal(c.ok, true);
});

test('a commit charges actual use and releases the rest', async () => {
  const fake = store();
  const r = await budget.reserveNeurons(fake, { neurons: 3000, now: Date.UTC(2026, 11, 5, 10) });
  await budget.commitNeurons(fake, { day: r.day, reserved: 3000, actual: 1200 });
  const status = await budget.neuronStatus(fake, Date.UTC(2026, 11, 5, 12));
  assert.equal(status.used, 1200);
  assert.equal(status.reserved, 0);
  assert.equal(status.remaining, 8300);
});

test('a released reservation costs nothing and the UTC day resets', async () => {
  const fake = store();
  const r = await budget.reserveNeurons(fake, { neurons: 9000, now: Date.UTC(2026, 11, 5, 23) });
  await budget.releaseNeurons(fake, { day: r.day, reserved: 9000 });
  assert.equal((await budget.neuronStatus(fake, Date.UTC(2026, 11, 5, 23, 30))).remaining, 9500);
  const next = await budget.reserveNeurons(fake, { neurons: 9000, now: Date.UTC(2026, 11, 6, 0, 1) });
  assert.equal(next.ok, true);
});

test('invalid estimates are refused rather than treated as zero', async () => {
  const fake = store();
  for (const neurons of [0, -1, NaN, 1.5]) {
    const result = await budget.reserveNeurons(fake, { neurons });
    if (neurons === 1.5) { assert.equal(result.ok, true); continue; }
    assert.equal(result.ok, false);
    assert.equal(result.reason, 'invalid_estimate');
  }
});

test('the existing ledger serialises account-wide reserve/commit', async () => {
  const map = new Map();
  const ledger = new ledgerMod.VerifiedProductLedger({ storage: { get: async (k) => map.get(k), put: async (k, v) => { map.set(k, v); } } });
  const post = (path, body) => ledger.fetch(new Request(`https://ledger${path}`, { method: 'POST', body: JSON.stringify(body) }));
  const reserved = await (await post('/neuron/reserve', { neurons: 4000 })).json();
  assert.equal(reserved.ok, true);
  const second = await post('/neuron/reserve', { neurons: 6000 });
  assert.equal(second.status, 429);
  const committed = await (await post('/neuron/commit', { day: reserved.day, reserved: 4000, actual: 2500 })).json();
  assert.equal(committed.used, 2500);
  const status = await (await post('/neuron/status', {})).json();
  assert.equal(status.remaining, 7000);
});
