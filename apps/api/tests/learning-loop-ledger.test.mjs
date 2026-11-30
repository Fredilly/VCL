import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { FeedbackLedger } from '../dist/src/feedback-ledger.js';

function ledgerInMemory() {
  const db = new DatabaseSync(':memory:');
  const sql = { exec(query, ...bindings) {
    const statement = String(query).trim();
    if (!bindings.length && !/^(SELECT|WITH|PRAGMA)\b/i.test(statement) && !/\bRETURNING\b/i.test(statement)) {
      db.exec(statement); return [];
    }
    const prepared = db.prepare(statement);
    if (/^(SELECT|WITH|PRAGMA)\b/i.test(statement) || /\bRETURNING\b/i.test(statement)) return prepared.all(...bindings);
    prepared.run(...bindings); return [];
  } };
  return { db, ledger: new FeedbackLedger({ storage: { sql } }) };
}

const post = (ledger, path, body) => ledger.fetch(new Request(`https://feedback-ledger${path}`, { method: 'POST', body: JSON.stringify(body) }));

test('FeedbackLedger stores route telemetry and returns aggregate evaluation data only', async () => {
  const { db, ledger } = ledgerInMemory();
  try {
    await post(ledger, '/scoop', { event_id: 'event-1', session_id: 'session-1', state: 'RESULTS', evidence_key: 'evidence', category: 'bag', subcategory: 'handbag',
      latency_ms: 1200, verification_cost_usd: 0.04, commerce_calls: {}, created_at: '2026-11-29T09:10:00.000Z',
      decision: { routing: { mode: 'router', commerce_action: 'SEARCH_NORMAL', verification_action: 'LIGHT', multiframe_action: 'NO', canonical_retrieval_action: 'HYBRID', failed: false, latency_ms: 20 } } });
    await post(ledger, '/context', { event_id: 'event-1', session_id: 'session-1', result_id: 'product-1', candidate_key: 'candidate-1', provider: 'ebay', provenance: 'ebay:browse', result_class: 'EXACT', evidence_key: 'evidence', query: 'handbag', category: 'bag', subcategory: 'handbag', brand: null, model: null, vision_model: 'model', ranking_policy: 'v1', created_at: '2026-11-29T09:10:00.000Z' });
    await post(ledger, '/feedback', { event_id: 'event-1', result_id: 'product-1', feedback_type: 'wrong_item', created_at: '2026-11-29T09:20:00.000Z' });
    const response = await post(ledger, '/decisions', { limit: 500, since: '2026-11-29T09:00:00.000Z', until: '2026-11-29T10:00:00.000Z', summary_only: true });
    const data = await response.json();
    assert.equal(data.decisions.length, 1);
    assert.equal(data.decisions[0].wrong_feedback_count, 1);
    assert.equal(data.decisions[0].false_exact_feedback_count, 1);
    assert.equal(data.decisions[0].decision_json, undefined);
    assert.equal(data.route_summary.length, 1);
    assert.equal(data.route_summary[0].mode, 'router');
    assert.equal(data.route_summary[0].verification_action, 'LIGHT');
    assert.equal(data.route_summary[0].decisions, 1);
    assert.equal(data.route_summary[0].false_exact_feedback_count, 1);
    assert.equal(JSON.stringify(data).includes('handbag'), false);
  } finally { db.close(); }
});

test('automation findings persist in the existing hourly learning record and are idempotent', async () => {
  const { db, ledger } = ledgerInMemory();
  try {
    const record = { hour: '2026-11-29T09:00:00.000Z', snapshot: { hour: '2026-11-29T09:00:00.000Z', findings: [{ id: 'false-exact-feedback:hour', priority: 'P1', status: 'observed' }], evaluation: { paid_experiments: 'disabled' } }, anomalies: [], experiment: { allowed: false } };
    await post(ledger, '/automation-record', record);
    await post(ledger, '/automation-record', { ...record, snapshot: { ...record.snapshot, findings: [{ id: 'duplicate' }] } });
    const response = await post(ledger, '/automation-history', { limit: 24 });
    const data = await response.json();
    assert.equal(data.rows.length, 1);
    assert.equal(data.rows[0].findings[0].id, 'false-exact-feedback:hour');
    assert.equal(data.rows[0].evaluation.paid_experiments, 'disabled');
  } finally { db.close(); }
});

test('alert incidents deduplicate while active, reopen after recovery, and reclaim stale claims', async () => {
  const { db, ledger } = ledgerInMemory();
  try {
    const postJson = async (path, body) => (await post(ledger, path, body)).json();
    assert.deepEqual(await postJson('/automation-alert-reconcile', { active_keys: ['gateway-errors'] }), { resolved: 0 });
    assert.deepEqual(await postJson('/automation-alert-claim', { key: 'gateway-errors' }), { claimed: true });
    assert.deepEqual(await postJson('/automation-alert-claim', { key: 'gateway-errors' }), { claimed: false });
    assert.deepEqual(await postJson('/automation-alert-sent', { key: 'gateway-errors' }), { updated: true });
    assert.deepEqual(await postJson('/automation-alert-reconcile', { active_keys: [] }), { resolved: 1 });
    assert.deepEqual(await postJson('/automation-alert-claim', { key: 'gateway-errors' }), { claimed: true });

    db.prepare('UPDATE autonomous_alert SET claimed_at=? WHERE alert_key=?').run(new Date(Date.now() - 11 * 60 * 1000).toISOString(), 'gateway-errors');
    assert.deepEqual(await postJson('/automation-alert-claim', { key: 'gateway-errors' }), { claimed: true });
    assert.deepEqual(await postJson('/automation-alert-reconcile', { active_keys: 'invalid' }), { error: 'invalid active alert keys' });
  } finally { db.close(); }
});


test('hourly snapshot retention removes only old derived records in bounded batches', async () => {
  const { db, ledger } = ledgerInMemory();
  try {
    db.prepare('INSERT INTO autonomous_hourly VALUES (?,?,?,?,?)').run('2026-10-01T00:00:00.000Z','{}','[]','{}','2026-10-01T00:00:00.000Z');
    const hour = '2026-11-30T09:00:00.000Z';
    const response = await post(ledger, '/automation-record', { hour, snapshot: { hour } });
    assert.equal(response.status, 200);
    assert.equal(db.prepare('SELECT COUNT(*) AS n FROM autonomous_hourly').get().n, 1);
    const oversized = await post(ledger, '/automation-record', { hour, snapshot: { text: 'x'.repeat(100001) } });
    assert.equal(oversized.status, 413);
  } finally { db.close(); }
});
