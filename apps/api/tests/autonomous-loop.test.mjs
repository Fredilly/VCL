import test from 'node:test';
import assert from 'node:assert/strict';
import { completedHour, correlateHour, detectAnomalies, evaluateRouting, buildLearningFindings, alertIncidentKey, fetchGatewayHourly, runHourlyAnalysis } from '../dist/src/autonomous-loop.js';

test('completedHour uses only the prior closed UTC hour', () => {
  assert.deepEqual(completedHour(Date.parse('2026-11-29T10:42:00Z')), {
    start: '2026-11-29T09:00:00.000Z', end: '2026-11-29T10:00:00.000Z', key: '2026-11-29T09:00:00.000Z',
  });
});

test('alert keys identify the incident, not the individual hourly sample', () => {
  assert.equal(alertIncidentKey('gateway-errors:2026-11-30T09:00:00.000Z'), 'gateway-errors');
  assert.equal(alertIncidentKey('gateway-errors:2026-11-30T09:00:00Z'), 'gateway-errors');
});

test('GraphQL analytics query is scoped to scoop and never requests payload fields', async () => {
  let req;
  const rows = [{ count: 3, sum: { cost: 0.03, tokensIn: 12, tokensOut: 7, erroredRequests: 1 }, dimensions: { gateway: 'scoop', model: 'gemini', provider: 'google-ai-studio', datetimeHour: '2026-11-29T09:00:00Z', durationMs: 1200, error: 0 } }];
  const got = await fetchGatewayHourly({ CLOUDFLARE_ACCOUNT_ID: 'acct', CLOUDFLARE_API_TOKEN: 'secret' }, '2026-11-29T09:00:00Z', '2026-11-29T10:00:00Z', async (url, init) => {
    req = { url, init, body: JSON.parse(init.body) };
    return Response.json({ data: { viewer: { accounts: [{ gateway: rows }] } } });
  });
  assert.deepEqual(got, rows);
  assert.equal(req.url, 'https://api.cloudflare.com/client/v4/graphql');
  assert.match(req.body.query, /gateway: "scoop"/);
  assert.doesNotMatch(req.body.query, /prompt|responseBody|requestBody|requestId|payload/i);
  assert.match(req.body.query, /sum \{ cost tokensIn tokensOut erroredRequests \}/);
  assert.match(req.body.query, /durationMs error/);
  assert.equal(req.body.variables.limit, 500);
});

test('correlation returns metadata aggregates and route summary without decision or payload text', async () => {
  let query;
  const routeSummary = [{ mode: 'router', commerce_action: 'SEARCH_NORMAL', verification_action: 'FULL', decisions: 50, wrong_feedback_count: 1, correct_feedback_count: 5, false_exact_feedback_count: 0, exact_decisions: 15 }];
  const learningEnv = { FEEDBACK_LEDGER: { idFromName: () => 'id', get: () => ({ fetch: async (_url, init) => { query = JSON.parse(init.body); return Response.json({ route_summary: routeSummary, decisions: [
    { created_at: '2026-11-29T09:10:00Z', feedback_count: 2, wrong_feedback_count: 1, correct_feedback_count: 1, false_exact_feedback_count: 1, state: 'RESULTS', latency_ms: 1400, verification_cost_usd: 0.04 },
    { created_at: '2026-11-29T08:10:00Z', feedback_count: 9 },
  ] }); } }) } };
  const metrics = [
    { count: 1, sum: { cost: 0.12, tokensIn: 11, tokensOut: 12, erroredRequests: 0 }, dimensions: { provider: 'google-ai-studio', model: 'gemini', durationMs: 100 } },
    { count: 3, sum: { cost: 0.03, tokensIn: 4, tokensOut: 6, erroredRequests: 1 }, dimensions: { provider: 'google-ai-studio', model: 'gemini', durationMs: 400 } },
  ];
  const result = await correlateHour(learningEnv, metrics, '2026-11-29T09:00:00.000Z');
  assert.deepEqual(query, { limit: 500, since: '2026-11-29T09:00:00.000Z', until: '2026-11-29T10:00:00.000Z', summary_only: true });
  assert.deepEqual(result.totals, { cost_usd: 0.15, cost_is_sampled_estimate: true, tokens_in: 15, tokens_out: 18, errors: 1, gateway_requests: 4, avg_latency_ms: 325, p95_latency_ms: 400 });
  assert.equal(result.scoop.decisions, 1);
  assert.equal(result.scoop.feedback_count, 2);
  assert.equal(result.scoop.false_exact_feedback_count, 1);
  assert.equal(result.scoop.feedback_accuracy_proxy, 0.5);
  assert.deepEqual(result.route_summary, routeSummary);
  assert.equal(JSON.stringify(result).includes('decision_json'), false);
  assert.deepEqual(result.by_provider_model['google-ai-studio:gemini'], { requests: 4, errors: 1, tokens_in: 15, tokens_out: 18, cost_usd: 0.15, avg_latency_ms: 325 });
});

test('anomalies are thresholded for errors, latency, cost, volume, and user-reported false EXACT', () => {
  const baseline = Array.from({ length: 8 }, () => ({ totals: { cost_usd: 0.1, errors: 0, gateway_requests: 30, p95_latency_ms: 1_000 }, scoop: { decisions: 12, false_exact_feedback_count: 0 } }));
  const current = { hour: 'hour', totals: { cost_usd: 2, errors: 8, gateway_requests: 30, p95_latency_ms: 8_000 }, scoop: { decisions: 3, false_exact_feedback_count: 2 } };
  const anomalies = detectAnomalies(current, baseline);
  assert.equal(anomalies.filter((a) => a.severity === 'critical').length, 4);
  assert.equal(anomalies.some((a) => a.key.startsWith('gateway-latency:')), true);
  assert.equal(anomalies.some((a) => a.key.startsWith('gateway-cost:')), true);
  assert.equal(anomalies.some((a) => a.key.startsWith('false-exact-feedback:')), true);
});

test('routing evaluations compare observed feedback/cost only and never promote routes', () => {
  const result = evaluateRouting([
    { mode: 'router', commerce_action: 'SEARCH_NORMAL', verification_action: 'FULL', decisions: 60, wrong_feedback_count: 4, correct_feedback_count: 8, false_exact_feedback_count: 2, exact_decisions: 20, avg_cost_usd: 0.05 },
    { mode: 'router', commerce_action: 'SEARCH_NORMAL', verification_action: 'LIGHT', decisions: 60, wrong_feedback_count: 1, correct_feedback_count: 9, false_exact_feedback_count: 0, exact_decisions: 20, avg_cost_usd: 0.02 },
  ]);
  assert.equal(result.length, 1);
  assert.equal(result[0].result, 'eligible-for-controlled-test');
  assert.equal(result[0].promotion_allowed, false);
  assert.equal(result[0].observational_only, true);
  assert.equal(result[0].candidate_false_exact_rate, 0);
  assert.equal(evaluateRouting([{ mode: 'router', commerce_action: 'SEARCH_NORMAL', verification_action: 'LIGHT', decisions: 2 }]).length, 0);
});

test('learning findings use feedback as evidence and do not treat predictions as facts', () => {
  const findings = buildLearningFindings('2026-11-29T09:00:00.000Z', [{ severity: 'critical', key: 'false-exact-feedback:hour', text: 'two false exact reports' }], [], { decisions: 12, feedback_count: 4, wrong_feedback_count: 2, correct_feedback_count: 2, false_exact_feedback_count: 2 });
  assert.equal(findings[0].priority, 'P1');
  assert.equal(findings[0].issue_required, true);
  assert.equal(findings[1].status, 'validated');
  assert.match(findings[1].acceptance_criteria.join(' '), /Do not promote model predictions/);
});

test('hour is idempotent and no-op when autonomous loop is disabled', async () => {
  assert.deepEqual(await runHourlyAnalysis({ AUTONOMOUS_LOOP_ENABLED: 'false' }), { skipped: 'disabled' });
  const env = { AUTONOMOUS_LOOP_ENABLED: 'true', FEEDBACK_LEDGER: { idFromName: () => 'id', get: () => ({ fetch: async () => Response.json({ rows: [{ hour: completedHour().key }] }) }) } };
  const result = await runHourlyAnalysis(env);
  assert.equal(result.skipped, 'duplicate-hour');
});

test('hourly findings persist, keep paid experiments disabled, and notify only on deduplicated critical signals', async () => {
  const hour = '2026-11-30T09:00:00.000Z';
  const history = Array.from({ length: 8 }, () => ({ hour: 'old', totals: { cost_usd: 0.1, errors: 0, gateway_requests: 20, p95_latency_ms: 500 }, scoop: { decisions: 10, false_exact_feedback_count: 0 } }));
  const stored = [];
  const claimed = new Set();
  const claimKeys = [];
  const reconciledKeys = [];
  const telegram = [];
  const ledger = { idFromName: () => 'id', get: () => ({ fetch: async (url, init) => {
    const path = new URL(url).pathname;
    const body = JSON.parse(init.body ?? '{}');
    if (path === '/automation-history') return Response.json({ rows: history });
    if (path === '/decisions') return Response.json({ decisions: [{ created_at: `${hour.slice(0, 14)}10:00.000Z`, feedback_count: 2, wrong_feedback_count: 2, false_exact_feedback_count: 2, correct_feedback_count: 0, state: 'RESULTS', latency_ms: 9000, verification_cost_usd: 0.03 }], route_summary: [] });
    if (path === '/automation-record') { stored.push(body); return Response.json({ accepted: true }); }
    if (path === '/automation-alert-reconcile') { reconciledKeys.push(body.active_keys); return Response.json({ resolved: 0 }); }
    if (path === '/automation-alert-claim') { claimKeys.push(body.key); const ok = !claimed.has(body.key); claimed.add(body.key); return Response.json({ claimed: ok }); }
    return Response.json({ updated: true });
  } }) };
  const env = { AUTONOMOUS_LOOP_ENABLED: 'true', CLOUDFLARE_ACCOUNT_ID: 'acct', CLOUDFLARE_API_TOKEN: 'analytics-token',
    TELEGRAM_BOT_TOKEN: 'bot-token', TELEGRAM_CHAT_ID: 'chat-id', FEEDBACK_LEDGER: ledger };
  const result = await runHourlyAnalysis(env, Date.parse('2026-11-30T10:30:00Z'), async (url, init) => {
    if (String(url) === 'https://api.cloudflare.com/client/v4/graphql') {
      const row = { count: 10, sum: { cost: 2, tokensIn: 100, tokensOut: 50, erroredRequests: 8 }, dimensions: { gateway: 'scoop', provider: 'google', model: 'vision', datetimeHour: hour, durationMs: 9000, error: 1 } };
      return Response.json({ data: { viewer: { accounts: [{ gateway: [row] }] } } });
    }
    if (String(url).includes('api.telegram.org')) { telegram.push(JSON.parse(init.body)); return Response.json({ ok: true }); }
    assert.fail(`unexpected request: ${url}`);
  });
  assert.equal(result.hour, hour);
  assert.equal(result.evaluation.paid_experiments, 'disabled');
  assert.equal(result.evaluation.external_calls, 0);
  assert.equal(stored.length, 1);
  assert.equal(stored[0].snapshot.findings.some((finding) => finding.github_issue_draft?.body.includes('Acceptance criteria')), true);
  assert.equal(telegram.length, result.anomalies.filter((anomaly) => anomaly.severity === 'critical').length);
  assert.equal(claimKeys.every((key) => !key.includes('2026-11-30')), true);
  assert.deepEqual(reconciledKeys[0], [...new Set(result.anomalies.filter((anomaly) => anomaly.severity === 'critical').map((anomaly) => alertIncidentKey(anomaly.key)))]);
  assert.equal(result.anomalies.some((anomaly) => anomaly.key.startsWith('gateway-cost:')), true);
  assert.equal(telegram.some((message) => message.text.includes('cost spike')), false);
});

test('missing notification credentials do not block hourly learning persistence', async () => {
  const hour = '2026-11-30T09:00:00.000Z';
  const stored = [];
  const ledger = { idFromName: () => 'id', get: () => ({ fetch: async (url, init) => {
    const path = new URL(url).pathname;
    if (path === '/automation-history') return Response.json({ rows: [] });
    if (path === '/decisions') return Response.json({ decisions: [], route_summary: [] });
    if (path === '/automation-record') { stored.push(JSON.parse(init.body)); return Response.json({ accepted: true }); }
    return Response.json({ updated: true });
  } }) };
  const result = await runHourlyAnalysis({ AUTONOMOUS_LOOP_ENABLED: 'true', CLOUDFLARE_ACCOUNT_ID: 'acct', CLOUDFLARE_API_TOKEN: 'analytics-token', FEEDBACK_LEDGER: ledger },
    Date.parse('2026-11-30T10:30:00Z'), async () => Response.json({ data: { viewer: { accounts: [{ gateway: [] }] } } }));
  assert.equal(result.hour, hour);
  assert.equal(stored.length, 1);
  assert.equal(stored[0].snapshot.evaluation.paid_experiments, 'disabled');
});
