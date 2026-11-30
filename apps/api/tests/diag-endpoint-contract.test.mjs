import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const source = readFileSync(new URL('../src/server.ts', import.meta.url), 'utf8');

test('every diagnostic read route requires the scoped token and fails closed', () => {
  for (const route of ["'/admin/decisions-read'", "'/admin/decisions-roster'", "'/admin/decisions'"]) {
    const at = source.indexOf(route);
    assert.ok(at > 0, `${route} must exist`);
    const block = source.slice(at, at + 900);
    assert.ok(/x-scoop-diag-token|x-scoop-admin-session/.test(block), `${route} must read a credential header`);
    assert.ok(/401/.test(block), `${route} must reject unauthorised callers`);
  }
});

test('no unauthenticated diagnostic or ledger route survives in the Worker', () => {
  for (const route of ['/__ledger/count', '/__ledger/recent', '/__diag/decisions', '/admin/decisions-sanitize']) {
    assert.equal(source.includes(route), false, `${route} must not be routed`);
  }
});
