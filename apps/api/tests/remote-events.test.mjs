import assert from 'node:assert/strict';
import test from 'node:test';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadModule } from './helpers/load-ts.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const ledgerMod = loadModule(resolve(here, '../src/verified-product-ledger.ts'));

function makeLedger() {
  const data = new Map();
  const storage = {
    async get(key) { return data.get(key); },
    async put(key, value) { data.set(key, value); },
    async list({ prefix = '' } = {}) {
      return new Map([...data.entries()].filter(([key]) => key.startsWith(prefix)));
    },
    async transaction(operation) { return operation(storage); },
  };
  return { ledger: new ledgerMod.VerifiedProductLedger({ storage }), data };
}

async function send(ledger, body) {
  const response = await ledger.fetch(new Request('https://ledger/remote/event', {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body),
  }));
  return response.json();
}

test('campaign session dedupe is QA/live-specific and counters increment atomically', async () => {
  const { ledger } = makeLedger();
  const base = { campaign_id: 'camp-1', video_id: 'youtube:video', product_id: 'sku-1', event_type: 'session', session_hash: 'hash-1' };
  assert.equal((await send(ledger, { ...base, qa: true })).accepted, true);
  assert.equal((await send(ledger, { ...base, qa: true })).duplicate, true);
  assert.equal((await send(ledger, { ...base, qa: false })).accepted, true);
  const response = await ledger.fetch(new Request('https://ledger/remote/events/get', {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}',
  }));
  const { events } = await response.json();
  assert.equal(events['camp-1:youtube:video:sku-1:session:qa'], 1);
  assert.equal(events['camp-1:youtube:video:sku-1:session:live'], 1);
});
