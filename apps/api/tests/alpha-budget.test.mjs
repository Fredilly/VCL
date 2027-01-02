import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { loadModule } from './helpers/load-ts.mjs';

const mod = loadModule(new URL('../src/alpha-access.ts', import.meta.url).pathname, {});

function makeDb() {
  const db = new DatabaseSync(':memory:');
  const sql = {
    exec(query, ...bindings) {
      const statements = query.split(';').map((part) => part.trim()).filter(Boolean);
      let rows = [];
      for (const statement of statements) {
        const stmt = db.prepare(statement);
        if (/^(select|pragma)/i.test(statement)) rows = stmt.all(...bindings);
        else stmt.run(...bindings);
      }
      return { toArray: () => rows, [Symbol.iterator]: () => rows[Symbol.iterator]() };
    },
  };
  sql.db = db;
  return sql;
}

function envWith(db) {
  const instance = new mod.AlphaAccessLedger({ storage: { sql: db } });
  return { ALPHA_ACCESS_LEDGER: { idFromName: () => 1, get: () => ({ fetch: (url, init) => instance.fetch(new Request(url, init)) }) } };
}

const start = (env, eventId, day, limit = 100) => mod.startAlphaScoop(env, {
  installId: '11111111-1111-4111-8111-111111111111', eventId, day, limit, maxCostUsd: 0.05, budgetUsd: 0.5,
});

test('10 worst-case reservations fill $0.50; the 11th is denied before inference', async () => {
  const env = envWith(makeDb());
  for (let i = 1; i <= 10; i++) assert.equal((await start(env, `event-${i}`, '2026-12-06')).allowed, true);
  const denied = await start(env, 'event-11', '2026-12-06');
  assert.equal(denied.allowed, false);
  assert.equal(denied.reason, 'pilot_budget_exhausted');
});

test('concurrent requests cannot over-reserve the ceiling', async () => {
  const env = envWith(makeDb());
  const results = await Promise.all(Array.from({ length: 20 }, (_, i) => start(env, `event-${i}`, '2026-12-06')));
  assert.equal(results.filter((r) => r.allowed).length, 10);
});

test('daily limit is 3 per install, idempotent by event id', async () => {
  const env = envWith(makeDb());
  assert.equal((await start(env, 'a', '2026-12-06', 3)).allowed, true);
  assert.equal((await start(env, 'b', '2026-12-06', 3)).allowed, true);
  assert.equal((await start(env, 'c', '2026-12-06', 3)).allowed, true);
  assert.equal((await start(env, 'a', '2026-12-06', 3)).allowed, true, 'retry is idempotent');
  assert.equal((await start(env, 'd', '2026-12-06', 3)).allowed, false);
  assert.equal((await start(env, 'd', '2026-12-06', 3)).reason, 'daily_scoop_limit');
});

test('restart reuses persisted state; rollover resets the daily budget', async () => {
  const db = makeDb();
  const first = envWith(db);
  for (let i = 1; i <= 10; i++) await start(first, `event-${i}`, '2026-12-06');
  const restarted = envWith(db);
  assert.equal((await start(restarted, 'event-11', '2026-12-06')).allowed, false);
  assert.equal((await start(restarted, 'event-12', '2026-12-07')).allowed, true);
});

test('committing actual cost releases the unused reservation conservatively', async () => {
  const env = envWith(makeDb());
  await start(env, 'event-1', '2026-12-06');
  const done = await mod.finishAlphaScoop(env, { installId: '11111111-1111-4111-8111-111111111111', eventId: 'event-1', day: '2026-12-06', actualCostUsd: 0.01 });
  assert.equal(done, true);
  // 0.01 spent leaves 0.49; nine more max reservations fit, a tenth does not.
  let allowed = 0;
  for (let i = 2; i <= 12; i++) if ((await start(env, `event-${i}`, '2026-12-06')).allowed) allowed++;
  assert.equal(allowed, 9);
});

test('a 12-cent worst-case reservation covers the measured maximum and bounds $0.50', async () => {
  const env = envWith(makeDb());
  for (let i = 1; i <= 4; i++) assert.equal((await mod.startAlphaScoop(env, {
    installId: '11111111-1111-4111-8111-111111111111', eventId: `big-${i}`, day: '2026-12-06', limit: 100, maxCostUsd: 0.12, budgetUsd: 0.5,
  })).allowed, true);
  const denied = await mod.startAlphaScoop(env, {
    installId: '11111111-1111-4111-8111-111111111111', eventId: 'big-5', day: '2026-12-06', limit: 100, maxCostUsd: 0.12, budgetUsd: 0.5,
  });
  assert.equal(denied.allowed, false);
});

test('the $1.00 lifetime ceiling survives daily rollover', async () => {
  const env = envWith(makeDb());
  for (let i = 1; i <= 8; i++) {
    assert.equal((await mod.startAlphaScoop(env, {
      installId: '11111111-1111-4111-8111-111111111111', eventId: `life-${i}`, day: '2026-12-06', limit: 100, maxCostUsd: 0.12, budgetUsd: 100, lifetimeBudgetUsd: 1.0,
    })).allowed, true);
  }
  const nextDay = await mod.startAlphaScoop(env, {
    installId: '11111111-1111-4111-8111-111111111111', eventId: 'life-next', day: '2026-12-07', limit: 100, maxCostUsd: 0.12, budgetUsd: 100, lifetimeBudgetUsd: 1.0,
  });
  assert.equal(nextDay.allowed, false);
  assert.equal(nextDay.reason, 'lifetime_budget_exhausted');
});

test('stale reserved attempts are released before the next Scoop', async () => {
  const db = makeDb();
  const env = envWith(db);
  await start(env, 'stale-event', '2026-12-06');
  db.db.prepare("UPDATE alpha_scoop SET created_at = '2026-12-06T00:00:00.000Z' WHERE event_id = 'stale-event'").run();
  const allowed = await start(env, 'fresh-event', '2026-12-06');
  assert.equal(allowed.allowed, true);
  assert.equal(db.db.prepare("SELECT status FROM alpha_scoop WHERE event_id = 'stale-event'").get().status, 'abandoned');
});

const policy = { enabled: true, daily_search_limit: 1, rate_limit_per_minute: 3, daily_inference_budget_usd: 0.5, overrides: {} };
test('usage policy persists, applies overrides and reverts without resetting counts', async () => {
  const db = makeDb();
  const env = envWith(db);
  const day = '2027-01-02';
  assert.equal((await mod.usageLimits(env)).limits, null);
  await mod.usageLimits(env, policy);
  assert.deepEqual((await mod.usageLimits(envWith(db))).limits, policy);
  assert.equal((await start(env, 'first', day)).allowed, true);
  assert.equal((await start(env, 'second', day)).reason, 'daily_scoop_limit');
  await mod.usageLimits(env, { ...policy, overrides: { '11111111-1111-4111-8111-111111111111': 2 } });
  assert.equal((await start(env, 'second', day)).allowed, true);
  assert.equal((await start(env, 'third', day)).reason, 'daily_scoop_limit');
  await mod.usageLimits(env, { ...policy, enabled: false });
  assert.equal((await start(env, 'third', day)).allowed, true);
});
test('minute and service limits apply to new events', async () => {
  const env = envWith(makeDb());
  const day = '2027-01-02';
  await mod.usageLimits(env, { ...policy, daily_search_limit: 5, rate_limit_per_minute: 1 });
  assert.equal((await start(env, 'one', day)).allowed, true);
  assert.equal((await start(env, 'one', day)).allowed, true);
  assert.equal((await start(env, 'two', day)).reason, 'search_rate_limit');
  await mod.usageLimits(env, { ...policy, daily_search_limit: 5, daily_inference_budget_usd: 0 });
  assert.equal((await start(env, 'two', day)).reason, 'pilot_budget_exhausted');
  for (const bad of [{ enabled: 1 }, { daily_search_limit: -1 }, { overrides: { test: 1 } }, { rate_limit_per_minute: 0.5 }])
    assert.equal(mod.validUsageLimits({ ...policy, ...bad }), false);
});
