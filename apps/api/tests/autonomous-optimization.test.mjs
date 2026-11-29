import test from 'node:test';
import assert from 'node:assert/strict';
import { experimentResultDisposition, generateOptimizationHypothesis, validateExperimentBenchmark } from '../dist/src/autonomous-optimization.js';
import { dispatchHermesExperiment, processHermesExperimentCallback } from '../dist/src/autonomous-loop.js';

const corpusSha = '10b66d88d3d3f5c3392ce2e34308ce27c10eecd4fe86d0c251de9a0a1eea2d4d';
const budget = { day: '2026-11-30', dailyRemainingUsd: 0.5, maxRunUsd: 0.25, activeCount: 0, alreadySubmitted: false };
const report = () => ({
  baseline_ref: 'main', based_on_baseline: true,
  baseline_commit: 'a'.repeat(40), candidate_commit: 'b'.repeat(40), corpus_sha256: corpusSha,
  base_run_id: 'baseline-run', candidate_run_id: 'candidate-run', environment_sha256: { baseline: 'e'.repeat(64), candidate: 'e'.repeat(64) }, full_tests_pass: true, outlier_gate_pass: true,
  golden_required: false, working_tree_clean: true, production_secrets_used: false, deployment_attempted: false,
  cost_usd: { baseline: 0.1, candidate: 0.09 }, quality: { baseline_useful_rate: 0.8, candidate_useful_rate: 0.82, baseline_false_exact: 0, candidate_false_exact: 0, baseline_false_likely: 0, candidate_false_likely: 0 },
  latency_ms: { baseline_p50: 100, candidate_p50: 90, baseline_p95: 200, candidate_p95: 190 }, spend_usd: 0.2, budget_enforced: true,
  changed_paths: ['apps/api/src/autonomous-optimization.ts'],
  evidence_url: 'https://github.com/Fredilly/VCL/actions/runs/123',
});

test('hypotheses are generated from aggregated evidence and constrained to one daily budgeted isolated run', () => {
  const input = { day: '2026-11-30', anomalies: [{ key: 'gateway-errors:2026-11-30T09:00:00Z', severity: 'critical' }], byProviderModel: { 'provider:model': { requests: 20, errors: 8, cost_usd: 0.2, avg_latency_ms: 300 } }, feedback: { wrong: 0, correct: 0 }, benchmarkCurrent: true, budget };
  const decision = generateOptimizationHypothesis(input);
  assert.equal(decision.allowed, true);
  assert.equal(decision.reservedUsd, 0.25);
  assert.equal(decision.hypothesis.signal, 'gateway-errors');
  assert.equal(decision.hypothesis.target.provider, 'provider');
  assert.ok(decision.hypothesis.constraints.some((item) => item.includes('Do not deploy')));
  assert.equal(generateOptimizationHypothesis({ ...input, budget: { ...budget, alreadySubmitted: true } }).allowed, false);
  assert.equal(generateOptimizationHypothesis({ ...input, benchmarkCurrent: false }).allowed, false);
  assert.equal(generateOptimizationHypothesis({ ...input, budget: { ...budget, activeCount: 1 } }).allowed, false);
});

test('evidence validator allows a measured improvement but never permits deploy', () => {
  const result = experimentResultDisposition(report(), 0.25, corpusSha);
  assert.equal(result.valid, true);
  assert.equal(result.openPullRequest, true);
  assert.equal(result.deploy, false);
});

test('benchmark contamination, quality regressions, secret access, deployment and budget overruns fail closed', () => {
  const bad = report();
  bad.corpus_sha256 = 'd'.repeat(64); bad.production_secrets_used = true; bad.deployment_attempted = true;
  bad.quality.candidate_false_exact = 1; bad.latency_ms.candidate_p95 = 300; bad.cost_usd.candidate = 0.2; bad.spend_usd = 0.3;
  const result = validateExperimentBenchmark(bad, 0.25, corpusSha);
  assert.equal(result.valid, false);
  assert.ok(result.reasons.length >= 6);
});

test('a required Golden regression gate must pass before PR creation', () => {
  const candidate = report(); candidate.golden_required = true; candidate.golden_pass = false;
  assert.equal(experimentResultDisposition(candidate, 0.25, corpusSha).openPullRequest, false);
});

test('non-main, cross-environment, empty-diff and benchmark-input changes fail closed', () => {
  const candidate = report(); candidate.based_on_baseline = false; candidate.environment_sha256.candidate = 'f'.repeat(64); candidate.changed_paths = ['tests/golden/frames/new-case.jpg'];
  const result = validateExperimentBenchmark(candidate, 0.25, corpusSha);
  assert.equal(result.valid, false);
  assert.ok(result.reasons.some((reason) => reason.includes('main baseline')));
  assert.ok(result.reasons.some((reason) => reason.includes('same runner environment')));
  assert.ok(result.reasons.some((reason) => reason.includes('frozen benchmark')));
});

test('end-to-end dry run dispatches a budgeted payload, validates results, creates an evidence PR, and notifies Hermes', async () => {
  const row = { experiment_id: 'scoop-exp-20261130', status: 'reserved', reserved_usd: 0.25 };
  const ledgerCalls = [];
  const ledger = { idFromName: () => 'id', get: () => ({ fetch: async (url, init) => {
    const path = new URL(url).pathname;
    const body = JSON.parse(init.body ?? '{}'); ledgerCalls.push({ path, body });
    if (path === '/automation-experiment-reserve') return Response.json({ reserved: true, reserved_usd: 0.25 });
    if (path === '/automation-experiment-result') { row.status = body.status; return Response.json({ updated: true }); }
    if (path === '/automation-experiment-status') return Response.json({ rows: [{ ...row, status: 'running' }], active_count: 1, submitted_today: true, spent_usd: 0.25 });
    if (path === '/automation-alert-claim') return Response.json({ claimed: true });
    return Response.json({ updated: true });
  } }) };
  const env = { AUTONOMOUS_LOOP_ENABLED: 'true', AUTONOMOUS_LOOP_EXPERIMENTS_ENABLED: 'true',
    AUTONOMOUS_LOOP_DAILY_BUDGET_USD: '0.5', AUTONOMOUS_LOOP_MAX_EXPERIMENT_USD: '0.25',
    HERMES_AUTOMATION_ENDPOINT: 'https://hermes.example', HERMES_AUTOMATION_TOKEN: 'test-token', FEEDBACK_LEDGER: ledger };
  let dispatched;
  const hypothesis = { id: row.experiment_id, day: '2026-11-30', signal: 'gateway-errors', objective: 'test', constraints: ['no deploy'] };
  const sent = await dispatchHermesExperiment(env, { allowed: true, hypothesis, max_cost_usd: 0.25 }, async (url, init) => {
    dispatched = { url, init, body: JSON.parse(init.body) };
    return Response.json({ accepted: true, job_id: 'hermes-job-1', budget_enforced: true, maximum_usd: 0.25 }, { status: 202 });
  });
  assert.equal(sent.dispatched, true);
  assert.equal(dispatched.body.budget.maximum_usd, 0.25);
  assert.equal(dispatched.body.sandbox.outbound_network, false);
  assert.equal(dispatched.body.sandbox.production_secrets, false);
  assert.equal(dispatched.body.sandbox.deployment_allowed, false);
  assert.equal(JSON.stringify(dispatched.body).includes('test-token'), false);
  assert.equal(row.status, 'running');

  const callback = new Request('https://api.vcl.article6.org/internal/autonomous-loop/hermes-result', { method: 'POST', headers: { Authorization: 'Bearer test-token', 'Content-Type': 'application/json' }, body: JSON.stringify({ experiment_id: row.experiment_id, report: report() }) });
  const fetched = [];
  const response = await processHermesExperimentCallback(env, callback, async (url, init) => {
    fetched.push({ url: String(url), body: JSON.parse(init.body) });
    return String(url).endsWith('/open-pull-request') ? Response.json({ pull_request_url: 'https://github.com/Fredilly/VCL/pull/999' }) : Response.json({ accepted: true });
  });
  assert.equal(response.status, 200);
  assert.equal((await response.json()).deploy, false);
  assert.equal(fetched.length, 2);
  assert.match(fetched[0].url, /open-pull-request$/);
  assert.equal(fetched[0].body.deploy, false);
  assert.match(fetched[1].url, /notifications$/);
  assert.equal(fetched[1].body.kind, 'validated_breakthrough');
  assert.equal(row.status, 'pull-request');
  assert.ok(ledgerCalls.some((call) => call.path === '/automation-experiment-result' && call.body.status === 'pull-request'));
});

test('end-to-end dry run blocks PR creation for benchmark regressions and invalid executor credentials', async () => {
  const row = { experiment_id: 'scoop-exp-20261130', status: 'running', reserved_usd: 0.25 };
  const env = { AUTONOMOUS_LOOP_ENABLED: 'true', AUTONOMOUS_LOOP_EXPERIMENTS_ENABLED: 'true', HERMES_AUTOMATION_ENDPOINT: 'https://hermes.example', HERMES_AUTOMATION_TOKEN: 'test-token', FEEDBACK_LEDGER: { idFromName: () => 'id', get: () => ({ fetch: async (url) => new URL(url).pathname === '/automation-experiment-status' ? Response.json({ rows: [row] }) : Response.json({ updated: true }) }) } };
  const bad = report(); bad.cost_usd.candidate = 0.5; bad.deployment_attempted = true;
  const callback = (auth) => new Request('https://api.vcl.article6.org/internal/autonomous-loop/hermes-result', { method: 'POST', headers: { Authorization: auth, 'Content-Type': 'application/json' }, body: JSON.stringify({ experiment_id: row.experiment_id, report: bad }) });
  let executorCalls = 0;
  const unauthorized = await processHermesExperimentCallback(env, callback('Bearer wrong'), async () => { executorCalls++; return Response.json({}); });
  assert.equal(unauthorized.status, 401);
  const rejected = await processHermesExperimentCallback(env, callback('Bearer test-token'), async () => { executorCalls++; return Response.json({}); });
  assert.equal(rejected.status, 200);
  assert.equal((await rejected.json()).accepted, false);
  assert.equal(executorCalls, 0);
});
