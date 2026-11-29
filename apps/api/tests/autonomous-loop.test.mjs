import test from 'node:test';
import assert from 'node:assert/strict';
import { chooseExperiment, completedHour, correlateHour, detectAnomalies, fetchGatewayHourly, fetchGatewayLogMetadata, runHourlyAnalysis } from '../dist/src/autonomous-loop.js';

test('completedHour uses only the prior closed UTC hour', () => {
  assert.deepEqual(completedHour(Date.parse('2026-11-29T10:42:00Z')), {
    start: '2026-11-29T09:00:00.000Z', end: '2026-11-29T10:00:00.000Z', key: '2026-11-29T09:00:00.000Z',
  });
});

test('GraphQL analytics query is scoped to scoop and never requests payload fields', async () => {
  let req;
  const rows = [{ count: 3, sum: { cost: 0.03 }, dimensions: { gateway: 'scoop', model: 'gemini', provider: 'google-ai-studio' } }];
  const got = await fetchGatewayHourly({ CLOUDFLARE_ACCOUNT_ID: 'acct', CLOUDFLARE_API_TOKEN: 'secret' }, '2026-11-29T09:00:00Z', '2026-11-29T10:00:00Z', async (url, init) => {
    req = { url, init, body: JSON.parse(init.body) };
    return Response.json({ data: { viewer: { accounts: [{ gateway: rows }] } } });
  });
  assert.deepEqual(got, rows);
  assert.equal(req.url, 'https://api.cloudflare.com/client/v4/graphql');
  assert.match(req.body.query, /gateway: "scoop"/);
  assert.doesNotMatch(req.body.query, /prompt|responseBody|requestBody|tokensIn|tokensOut|errors/i);
  assert.equal(req.body.variables.limit, 500);
});

test('correlation aggregates decisions, feedback, gateway cost, tokens and errors', async () => {
  let query;
  const learningEnv = { FEEDBACK_LEDGER: { idFromName: () => 'id', get: () => ({ fetch: async (_url, init) => { query = JSON.parse(init.body); return Response.json({ decisions: [
    { created_at: '2026-11-29T09:10:00Z', feedback_count: 2 }, { created_at: '2026-11-29T08:10:00Z', feedback_count: 9 },
  ] }); } }) } };
  const logs = [
    { provider: 'google-ai-studio', model: 'gemini', duration: 100, tokens_in: 11, tokens_out: 12, cost: 0.12, success: true },
    { provider: 'google-ai-studio', model: 'gemini', duration: 400, tokens_in: 4, tokens_out: 6, cost: 0.03, success: false, status_code: 500 },
  ];
  const result = await correlateHour(learningEnv, [{ count: 4, sum: { cost: 0.12 } }], '2026-11-29T09:00:00.000Z', logs);
  assert.deepEqual(query, { limit: 500, since: '2026-11-29T09:00:00.000Z', until: '2026-11-29T10:00:00.000Z', summary_only: true });
  assert.deepEqual(result.totals, { cost_usd: 0.15, cost_is_sampled_estimate: false, tokens_in: 15, tokens_out: 18, errors: 1, gateway_requests: 2, avg_latency_ms: 250, p95_latency_ms: 400 });
  assert.equal(result.scoop.decisions, 1);
  assert.equal(result.scoop.feedback_count, 2);
  assert.deepEqual(result.by_provider_model['google-ai-studio:gemini'], { requests: 2, errors: 1, tokens_in: 15, tokens_out: 18, cost_usd: 0.15, avg_latency_ms: 250 });
});

test('gateway log collector is bounded and only calls metadata list endpoint', async () => {
  let request;
  const result = await fetchGatewayLogMetadata({ CLOUDFLARE_ACCOUNT_ID: 'acct', CLOUDFLARE_API_TOKEN: 'secret' }, '2026-11-29T09:00:00Z', '2026-11-29T10:00:00Z', async (url, init) => {
    request = { url: new URL(url), init };
    return Response.json({ success: true, result: [{ created_at: '2026-11-29T09:30:00Z', duration: 210, tokens_in: 12, tokens_out: 30, success: true, cost: 0.01, collect_log_payload: false }], result_info: { truncated: false, total_count: 1 } });
  });
  assert.equal(result.rows.length, 1);
  assert.match(request.url.pathname, /\/gateways\/scoop\/logs$/);
  assert.doesNotMatch(request.url.pathname, /request|response/);
  assert.equal(request.url.searchParams.get('per_page'), '50');
  assert.equal(request.url.searchParams.get('filters').includes('created_at'), true);
});

test('anomalies are thresholded and experiments fail closed without budget, feedback, or benchmark pass', () => {
  const baseline = Array.from({ length: 8 }, () => ({ totals: { cost_usd: 0.1, errors: 0, gateway_requests: 30, p95_latency_ms: 1_000 }, scoop: { decisions: 12 } }));
  const current = { hour: 'hour', totals: { cost_usd: 2, errors: 8, gateway_requests: 30, p95_latency_ms: 8_000 }, scoop: { decisions: 3 } };
  const anomalies = detectAnomalies(current, baseline);
  assert.equal(anomalies.some((a) => a.severity === 'critical'), true);
  assert.equal(anomalies.some((a) => a.key.startsWith('gateway-latency:')), true);
  assert.equal(chooseExperiment({ anomalies, feedbackCount: 40, benchmarkPass: false, dailyBudgetRemaining: 2, maxExperimentUsd: 0.5 }).allowed, false);
  assert.equal(chooseExperiment({ anomalies, feedbackCount: 40, benchmarkPass: true, dailyBudgetRemaining: 0, maxExperimentUsd: 0.5 }).allowed, false);
  assert.equal(chooseExperiment({ anomalies, feedbackCount: 2, benchmarkPass: true, dailyBudgetRemaining: 2, maxExperimentUsd: 0.5 }).allowed, false);
});

test('hour is idempotent and no-op when autonomous loop is disabled', async () => {
  assert.deepEqual(await runHourlyAnalysis({ AUTONOMOUS_LOOP_ENABLED: 'false' }), { skipped: 'disabled' });
  const state = { value: JSON.stringify({ lastCompletedHour: completedHour().key }), get: async () => Response.json({ value: state.value }), put: async () => assert.fail('duplicate hour must not mutate state') };
  const env = { AUTONOMOUS_LOOP_ENABLED: 'true', AUTONOMOUS_LOOP_STATE: { idFromName: () => 'id', get: () => ({ fetch: async (_url, init) => init.method === 'GET' ? Response.json({ value: state.value }) : assert.fail('duplicate state write') }) } };
  const result = await runHourlyAnalysis(env);
  assert.equal(result.skipped, 'duplicate-hour');
});
