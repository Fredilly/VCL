import type { DurableObjectNamespaceLike, LoopStateNamespaceLike } from './feedback-ledger.js';
import { experimentResultDisposition, generateOptimizationHypothesis, type ExperimentBenchmark, type ExperimentBudget } from './autonomous-optimization.js';

const SCOOP_BENCHMARK_CORPUS_SHA256 = '10b66d88d3d3f5c3392ce2e34308ce27c10eecd4fe86d0c251de9a0a1eea2d4d';
const HERMES_CALLBACK_URL = 'https://api.vcl.article6.org/internal/autonomous-loop/hermes-result';

export type GatewayMetricRow = {
  count?: number;
  sum?: { cost?: number; tokensIn?: number; tokensOut?: number; requests?: number; errors?: number };
  dimensions?: { gateway?: string; provider?: string; model?: string; statusCode?: number; datetimeHour?: string };
};
export type GatewayLogRow = { created_at?: string; duration?: number; tokens_in?: number; tokens_out?: number; cost?: number; success?: boolean; status_code?: number; provider?: string; model?: string; collect_log_payload?: boolean };

export type LoopState = {
  lastCompletedHour?: string;
  recentAlertKeys?: Array<{ key: string; sentAt: number }>;
  dailyExperimentSpendUsd?: number;
  budgetDay?: string;
  lastExperimentAt?: number;
};

export type LoopEnv = {
  CLOUDFLARE_ACCOUNT_ID?: string;
  CLOUDFLARE_API_TOKEN?: string;
  TELEGRAM_BOT_TOKEN?: string;
  TELEGRAM_CHAT_ID?: string;
  HERMES_AUTOMATION_ENDPOINT?: string;
  HERMES_AUTOMATION_TOKEN?: string;
  AUTONOMOUS_LOOP_EXPERIMENTS_ENABLED?: string;
  AUTONOMOUS_LOOP_BENCHMARK_READY?: string;
  FEEDBACK_LEDGER?: DurableObjectNamespaceLike;
  AUTONOMOUS_LOOP_ENABLED?: string;
  AUTONOMOUS_LOOP_MAX_EXPERIMENT_USD?: string;
  AUTONOMOUS_LOOP_DAILY_BUDGET_USD?: string;
  AUTONOMOUS_LOOP_STATE?: LoopStateNamespaceLike;
  AUTONOMOUS_LOOP_WORKFLOW?: { create(options: { id: string; params: unknown }): Promise<unknown> };
  AUTOMATION_TRIGGER_TOKEN?: string;
};

const GQL = `query GatewayHourly($accountTag: string!, $limit: uint64!, $start: Time!, $end: Time!) {
  viewer { accounts(filter: {accountTag: $accountTag}) {
    gateway: aiGatewayRequestsAdaptiveGroups(limit: $limit, filter: {
      datetimeHour_geq: $start, datetimeHour_leq: $end, gateway: "scoop"
    }, orderBy: [datetimeHour_ASC]) {
      count sum { cost }
      dimensions { gateway provider model datetimeHour }
    }
  } }
}`;

export function completedHour(now = Date.now()): { start: string; end: string; key: string } {
  const endMs = Math.floor(now / 3_600_000) * 3_600_000;
  const startMs = endMs - 3_600_000;
  return { start: new Date(startMs).toISOString(), end: new Date(endMs).toISOString(), key: new Date(startMs).toISOString() };
}

export async function fetchGatewayHourly(env: Pick<LoopEnv, 'CLOUDFLARE_ACCOUNT_ID' | 'CLOUDFLARE_API_TOKEN'>, start: string, end: string, fetcher: typeof fetch = fetch): Promise<GatewayMetricRow[]> {
  if (!env.CLOUDFLARE_ACCOUNT_ID || !env.CLOUDFLARE_API_TOKEN) throw new Error('gateway analytics credentials unavailable');
  const response = await fetcher('https://api.cloudflare.com/client/v4/graphql', {
    method: 'POST', headers: { Authorization: `Bearer ${env.CLOUDFLARE_API_TOKEN}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ query: GQL, variables: { accountTag: env.CLOUDFLARE_ACCOUNT_ID, limit: 500, start, end: new Date(Date.parse(end) - 1).toISOString() } }),
    signal: AbortSignal.timeout(12_000),
  });
  if (!response.ok) throw new Error(`Cloudflare analytics HTTP ${response.status}`);
  const payload = await response.json() as any;
  if (payload.errors?.length) throw new Error('Cloudflare analytics query failed');
  return payload.data?.viewer?.accounts?.[0]?.gateway ?? [];
}

/** Only calls the metadata log listing endpoint. Never requests /{id}, /request, or /response. */
export async function fetchGatewayLogMetadata(env: Pick<LoopEnv, 'CLOUDFLARE_ACCOUNT_ID' | 'CLOUDFLARE_API_TOKEN'>, start: string, end: string, fetcher: typeof fetch = fetch): Promise<{ rows: GatewayLogRow[]; truncated: boolean }> {
  if (!env.CLOUDFLARE_ACCOUNT_ID || !env.CLOUDFLARE_API_TOKEN) throw new Error('gateway metadata credentials unavailable');
  const rows: GatewayLogRow[] = [];
  let page = 1;
  let truncated = false;
  while (page <= 10) {
    const filters = [
      { key: 'created_at', operator: 'gt', value: new Date(Date.parse(start) - 1).toISOString() },
      { key: 'created_at', operator: 'lt', value: end },
    ];
    const url = new URL(`https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(env.CLOUDFLARE_ACCOUNT_ID)}/ai-gateway/gateways/scoop/logs`);
    url.searchParams.set('filters', JSON.stringify(filters));
    url.searchParams.set('order_by', 'created_at'); url.searchParams.set('order_by_direction', 'asc');
    url.searchParams.set('per_page', '50'); url.searchParams.set('page', String(page));
    const response = await fetcher(url, { headers: { Authorization: `Bearer ${env.CLOUDFLARE_API_TOKEN}` }, signal: AbortSignal.timeout(12_000) });
    if (!response.ok) throw new Error(`Cloudflare gateway metadata HTTP ${response.status}`);
    const payload = await response.json() as any;
    if (!payload.success || !Array.isArray(payload.result)) throw new Error('Cloudflare gateway metadata query failed');
    rows.push(...payload.result.map((row: any): GatewayLogRow => ({ created_at: row.created_at, duration: Number(row.duration ?? 0), tokens_in: Number(row.tokens_in ?? 0), tokens_out: Number(row.tokens_out ?? 0), cost: row.cost == null ? undefined : Number(row.cost), success: row.success === true, status_code: Number(row.status_code ?? 0), provider: String(row.provider ?? ''), model: String(row.model ?? ''), collect_log_payload: row.collect_log_payload })));
    truncated = Boolean(payload.result_info?.truncated);
    if (payload.result.length < 50 || rows.length >= Number(payload.result_info?.total_count ?? 0) && !truncated) break;
    page++;
  }
  if (page > 10 && truncated) truncated = true;
  return { rows, truncated };
}

async function ledgerPost(env: Pick<LoopEnv, 'FEEDBACK_LEDGER'>, path: string, data: unknown): Promise<any> {
  if (!env.FEEDBACK_LEDGER) return null;
  const stub = env.FEEDBACK_LEDGER.get(env.FEEDBACK_LEDGER.idFromName('alpha-feedback-v1'));
  const response = await stub.fetch(`https://feedback-ledger${path}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(data) });
  if (!response.ok) throw new Error(`learning ledger HTTP ${response.status}`);
  return response.json();
}

export async function correlateHour(env: Pick<LoopEnv, 'FEEDBACK_LEDGER'>, metrics: GatewayMetricRow[], hour: string, logs: GatewayLogRow[] = [], logsTruncated = false) {
  const start = Date.parse(hour);
  const decisions = await ledgerPost(env, '/decisions', { limit: 500, since: new Date(start).toISOString(), until: new Date(start + 3_600_000).toISOString(), summary_only: true });
  const rows = Array.isArray(decisions?.decisions) ? decisions.decisions : [];
  const decisionsInWindow = rows.filter((row: any) => { const at = Date.parse(row.created_at ?? ''); return at >= start && at < start + 3_600_000; });
  const feedbackCount = decisionsInWindow.reduce((sum: number, row: any) => sum + Number(row.feedback_count ?? 0), 0);
  const wrongFeedbackCount = decisionsInWindow.reduce((sum: number, row: any) => sum + Number(row.wrong_feedback_count ?? 0), 0);
  const correctFeedbackCount = decisionsInWindow.reduce((sum: number, row: any) => sum + Number(row.correct_feedback_count ?? 0), 0);
  const applicationLatencies = decisionsInWindow.map((row: any) => Number(row.latency_ms ?? 0)).filter((value: number) => Number.isFinite(value) && value > 0);
  const applicationCosts = decisionsInWindow.map((row: any) => Number(row.verification_cost_usd ?? 0)).filter((value: number) => Number.isFinite(value) && value >= 0);
  const decisionStates: Record<string, number> = {};
  for (const row of decisionsInWindow) {
    const state = String(row.state ?? 'unknown').slice(0, 40);
    decisionStates[state] = (decisionStates[state] ?? 0) + 1;
  }
  const cost = metrics.reduce((sum, row) => sum + Number(row.sum?.cost ?? 0), 0);
  const tokensIn = logs.reduce((sum, row) => sum + Number(row.tokens_in ?? 0), 0);
  const tokensOut = logs.reduce((sum, row) => sum + Number(row.tokens_out ?? 0), 0);
  const durations = logs.map((row) => Number(row.duration ?? 0)).filter(Number.isFinite).sort((a, b) => a - b);
  const errors = logs.filter((row) => row.success === false || (row.status_code ?? 0) >= 400).length;
  const logCost = logs.reduce((sum, row) => sum + Number(row.cost ?? 0), 0);
  const gatewayRequests = logs.length || metrics.reduce((sum, row) => sum + Number(row.count ?? 0), 0);
  const avgLatencyMs = durations.length ? durations.reduce((a, b) => a + b, 0) / durations.length : 0;
  const p95LatencyMs = durations.length ? durations[Math.min(durations.length - 1, Math.ceil(durations.length * 0.95) - 1)] : 0;
  const byProviderModel: Record<string, { requests: number; errors: number; tokens_in: number; tokens_out: number; cost_usd: number; avg_latency_ms: number }> = {};
  for (const log of logs) {
    const key = `${String(log.provider ?? 'unknown').slice(0, 80)}:${String(log.model ?? 'unknown').slice(0, 120)}`;
    const group = byProviderModel[key] ??= { requests: 0, errors: 0, tokens_in: 0, tokens_out: 0, cost_usd: 0, avg_latency_ms: 0 };
    group.requests++; group.errors += Number(log.success === false || (log.status_code ?? 0) >= 400);
    group.tokens_in += Number(log.tokens_in ?? 0); group.tokens_out += Number(log.tokens_out ?? 0); group.cost_usd += Number(log.cost ?? 0);
    group.avg_latency_ms += Number(log.duration ?? 0);
  }
  for (const group of Object.values(byProviderModel)) group.avg_latency_ms = group.requests ? group.avg_latency_ms / group.requests : 0;
  return { hour, metrics, log_count: logs.length, logs_truncated: logsTruncated, scoop: { decisions: decisionsInWindow.length, feedback_count: feedbackCount, wrong_feedback_count: wrongFeedbackCount, correct_feedback_count: correctFeedbackCount, avg_latency_ms: applicationLatencies.length ? applicationLatencies.reduce((a: number, b: number) => a + b, 0) / applicationLatencies.length : 0, avg_verification_cost_usd: applicationCosts.length ? applicationCosts.reduce((a: number, b: number) => a + b, 0) / applicationCosts.length : 0, states: decisionStates }, by_provider_model: byProviderModel, totals: { cost_usd: logs.length && logCost > 0 ? logCost : cost, cost_is_sampled_estimate: !(logs.length && logCost > 0), tokens_in: tokensIn, tokens_out: tokensOut, errors, gateway_requests: gatewayRequests, avg_latency_ms: avgLatencyMs, p95_latency_ms: p95LatencyMs } };
}

export function detectAnomalies(current: { hour: string; totals: { cost_usd: number; errors: number; gateway_requests: number; p95_latency_ms?: number }; scoop: { decisions: number } }, history: Array<{ hour: string; totals: { cost_usd: number; errors: number; gateway_requests: number; p95_latency_ms?: number }; scoop: { decisions: number } }>) {
  const baseline = history.slice(-24);
  const avg = (fn: (row: typeof current) => number) => baseline.length ? baseline.reduce((sum, row) => sum + fn(row), 0) / baseline.length : 0;
  const out: Array<{ severity: 'critical' | 'notable'; key: string; text: string }> = [];
  if (current.totals.errors >= 5 && current.totals.errors >= Math.max(5, avg((r) => r.totals.errors) * 3)) out.push({ severity: 'critical', key: `gateway-errors:${current.hour}`, text: `Gateway errors spiked: ${current.totals.errors} errors across ${current.totals.gateway_requests} requests.` });
  if ((current.totals.p95_latency_ms ?? 0) >= Math.max(5_000, avg((r) => r.totals.p95_latency_ms ?? 0) * 3)) out.push({ severity: 'critical', key: `gateway-latency:${current.hour}`, text: `Gateway p95 latency spiked to ${Math.round(current.totals.p95_latency_ms ?? 0)} ms.` });
  if (current.totals.cost_usd > Math.max(1, avg((r) => r.totals.cost_usd) * 4) && current.totals.cost_usd >= 1) out.push({ severity: 'notable', key: `gateway-cost:${current.hour}`, text: `Gateway hourly cost spike: $${current.totals.cost_usd.toFixed(2)}.` });
  if (baseline.length >= 6 && avg((r) => r.scoop.decisions) >= 5 && current.scoop.decisions < avg((r) => r.scoop.decisions) * 0.4) out.push({ severity: 'critical', key: `decision-volume:${current.hour}`, text: `Scoop decision volume dropped to ${current.scoop.decisions}, below 40% of its recent hourly baseline.` });
  return out;
}

export async function runHourlyAnalysis(env: LoopEnv, now = Date.now(), fetcher: typeof fetch = fetch) {
  if (env.AUTONOMOUS_LOOP_ENABLED !== 'true') return { skipped: 'disabled' };
  const window = completedHour(now);
  const state = env.AUTONOMOUS_LOOP_STATE;
  let prior: LoopState = {};
  try { prior = JSON.parse((await loopStateRequest(state, 'GET', 'state'))?.value ?? '{}'); } catch { prior = {}; }
  if (prior.lastCompletedHour === window.key) return { skipped: 'duplicate-hour', hour: window.key };
  const [metrics, logResult] = await Promise.all([
    fetchGatewayHourly(env, window.start, window.end, fetcher),
    fetchGatewayLogMetadata(env, window.start, window.end, fetcher),
  ]);
  const current = { ...(await correlateHour(env, metrics, window.key, logResult.rows, logResult.truncated)), hour: window.key };
  const historyRows = await ledgerPost(env, '/automation-history', { limit: 24 });
  const history: Array<{ totals: { cost_usd: number; errors: number; gateway_requests: number }; scoop: { decisions: number } }> = Array.isArray(historyRows?.rows) ? historyRows.rows : [];
  const anomalies = detectAnomalies(current, history.map((r: any) => ({ ...r, hour: String(r.hour ?? '') })))
    .filter((item) => !current.logs_truncated || item.key.startsWith('decision-volume:'));
  const budget = Math.max(0, Number(env.AUTONOMOUS_LOOP_DAILY_BUDGET_USD ?? 5));
  const maxExperiment = Math.max(0, Number(env.AUTONOMOUS_LOOP_MAX_EXPERIMENT_USD ?? 0.5));
  const day = window.start.slice(0, 10);
  const spent = prior.budgetDay === day ? Number(prior.dailyExperimentSpendUsd ?? 0) : 0;
  const experimentStatus = await ledgerPost(env, '/automation-experiment-status', { day });
  const status = experimentStatus ?? { active_count: 0, submitted_today: false, spent_usd: spent };
  const experimentBudget: ExperimentBudget = { day, dailyRemainingUsd: Math.max(0, budget - Number(status.spent_usd ?? spent)), maxRunUsd: maxExperiment, activeCount: Number(status.active_count ?? 0), alreadySubmitted: Boolean(status.submitted_today) };
  const generated = generateOptimizationHypothesis({ day, anomalies, byProviderModel: current.by_provider_model, feedback: { wrong: current.scoop.wrong_feedback_count, correct: current.scoop.correct_feedback_count }, benchmarkCurrent: env.AUTONOMOUS_LOOP_BENCHMARK_READY === 'true', budget: experimentBudget });
  const experiment = { allowed: generated.allowed && env.AUTONOMOUS_LOOP_EXPERIMENTS_ENABLED === 'true' && Boolean(env.HERMES_AUTOMATION_ENDPOINT && env.HERMES_AUTOMATION_TOKEN), reason: generated.allowed ? env.AUTONOMOUS_LOOP_EXPERIMENTS_ENABLED === 'true' && env.HERMES_AUTOMATION_ENDPOINT && env.HERMES_AUTOMATION_TOKEN ? generated.reason : 'Hermes automation is not configured or enabled' : generated.reason, max_cost_usd: generated.reservedUsd, hypothesis: generated.hypothesis };
  await ledgerPost(env, '/automation-record', { hour: window.key, snapshot: current, anomalies, experiment });
  const seen = new Set((prior.recentAlertKeys ?? []).filter((item) => Date.now() - item.sentAt < 7 * 86400_000).map((item) => item.key));
  const alertsSent: string[] = [];
  if (env.TELEGRAM_BOT_TOKEN && env.TELEGRAM_CHAT_ID && env.FEEDBACK_LEDGER) {
    for (const alert of anomalies.filter((item) => item.severity === 'critical' && !seen.has(item.key))) {
      const claim = await ledgerPost(env, '/automation-alert-claim', { key: alert.key });
      if (!claim?.claimed) continue;
      try {
        await sendTelegram(env, alert);
        await ledgerPost(env, '/automation-alert-sent', { key: alert.key });
        alertsSent.push(alert.key);
      } catch (error) {
        await ledgerPost(env, '/automation-alert-release', { key: alert.key });
        throw error;
      }
    }
  }
  const updated: LoopState = {
    lastCompletedHour: window.key,
    budgetDay: day,
    dailyExperimentSpendUsd: spent,
    recentAlertKeys: [...(prior.recentAlertKeys ?? []).filter((item) => Date.now() - item.sentAt < 7 * 86400_000), ...alertsSent.map((key) => ({ key, sentAt: Date.now() }))].slice(-200),
  };
  await loopStateRequest(state, 'PUT', 'state', JSON.stringify(updated));
  return { hour: window.key, current, anomalies, alerts_sent: alertsSent.length, experiment };
}

export async function dispatchHermesExperiment(env: LoopEnv, experiment: { allowed: boolean; hypothesis?: unknown; max_cost_usd: number }, fetcher: typeof fetch = fetch) {
  if (!experiment.allowed || !experiment.hypothesis) return { dispatched: false, reason: 'experiment gate closed' };
  const endpoint = safeHermesEndpoint(env.HERMES_AUTOMATION_ENDPOINT);
  if (!endpoint || !env.HERMES_AUTOMATION_TOKEN || !env.FEEDBACK_LEDGER || env.AUTONOMOUS_LOOP_ENABLED !== 'true' || env.AUTONOMOUS_LOOP_EXPERIMENTS_ENABLED !== 'true') return { dispatched: false, reason: 'Hermes automation is not configured or enabled' };
  const hypothesis = experiment.hypothesis as { id?: string; day?: string };
  const dailyBudget = Math.max(0, Math.min(5, Number(env.AUTONOMOUS_LOOP_DAILY_BUDGET_USD ?? 0)));
  const maxCost = Math.max(0, Math.min(2, dailyBudget, Number(experiment.max_cost_usd ?? 0), Number(env.AUTONOMOUS_LOOP_MAX_EXPERIMENT_USD ?? 0)));
  if (!hypothesis.id || !hypothesis.day || maxCost <= 0) return { dispatched: false, reason: 'experiment budget is zero or hypothesis is invalid' };
  const reservation = await ledgerPost(env, '/automation-experiment-reserve', { experiment_id: hypothesis.id, day: hypothesis.day, reserved_usd: maxCost, daily_budget_usd: dailyBudget, hypothesis });
  if (!reservation?.reserved) return { dispatched: false, reason: reservation?.reason ?? 'experiment reservation unavailable' };
  const job = {
    id: hypothesis.id,
    hypothesis,
    budget: { maximum_usd: maxCost, enforced: true, wall_clock_seconds: 900, maximum_tool_calls: 30 },
    sandbox: { isolated_git_worktree: true, outbound_network: false, production_secrets: false, deployment_allowed: false },
    benchmark: { corpus_sha256: SCOOP_BENCHMARK_CORPUS_SHA256, paired_baseline_and_candidate: true, require_full_tests: true, require_outlier_gate: true, run_golden_if_required: true },
    result_callback: HERMES_CALLBACK_URL,
    create_pull_request_only_after_validation: true,
  };
  try {
    const response = await fetcher(`${endpoint}/v1/scoop/experiments`, { method: 'POST', headers: { Authorization: `Bearer ${env.HERMES_AUTOMATION_TOKEN}`, 'Content-Type': 'application/json', 'Idempotency-Key': hypothesis.id }, body: JSON.stringify(job), signal: AbortSignal.timeout(10_000) });
    if (!response.ok) throw new Error('Hermes did not accept the experiment');
    const accepted = await response.json() as { accepted?: unknown; job_id?: unknown; budget_enforced?: unknown; maximum_usd?: unknown };
    if (accepted.accepted !== true || accepted.budget_enforced !== true || Number(accepted.maximum_usd) > maxCost || typeof accepted.job_id !== 'string' || accepted.job_id.length > 160) throw new Error('Hermes returned an invalid or unbudgeted acknowledgement');
    await ledgerPost(env, '/automation-experiment-result', { experiment_id: hypothesis.id, status: 'running', result: { executor_job_id: accepted.job_id }, spend_usd: 0 });
    return { dispatched: true, experiment_id: hypothesis.id, executor_job_id: accepted.job_id };
  } catch {
    await ledgerPost(env, '/automation-experiment-result', { experiment_id: hypothesis.id, status: 'failed', result: { reason: 'executor dispatch failed' }, spend_usd: 0 });
    return { dispatched: false, experiment_id: hypothesis.id, reason: 'executor dispatch failed' };
  }
}

export async function processHermesExperimentCallback(env: LoopEnv, request: Request, fetcher: typeof fetch = fetch): Promise<Response> {
  if (env.AUTONOMOUS_LOOP_ENABLED !== 'true' || env.AUTONOMOUS_LOOP_EXPERIMENTS_ENABLED !== 'true' || !env.HERMES_AUTOMATION_TOKEN || !await bearerMatches(request, env.HERMES_AUTOMATION_TOKEN)) return Response.json({ error: 'Unauthorized' }, { status: 401 });
  const endpoint = safeHermesEndpoint(env.HERMES_AUTOMATION_ENDPOINT);
  if (!endpoint || !env.FEEDBACK_LEDGER) return Response.json({ error: 'Automation unavailable' }, { status: 503 });
  const body = await request.json().catch(() => null) as { experiment_id?: unknown; decision?: unknown; approval_reason?: unknown; spend_usd?: unknown; report?: ExperimentBenchmark } | null;
  if (!body || typeof body.experiment_id !== 'string' || !/^scoop-exp-\d{8}$/.test(body.experiment_id)) return Response.json({ error: 'Invalid experiment result' }, { status: 400 });
  const all = await ledgerPost(env, '/automation-experiment-status', { day: `${body.experiment_id.slice(-8, -4)}-${body.experiment_id.slice(-4, -2)}-${body.experiment_id.slice(-2)}` });
  const row = (all?.rows ?? []).find((item: any) => item.experiment_id === body.experiment_id);
  if (!row || row.status !== 'running') return Response.json({ error: 'Unknown or inactive experiment' }, { status: 409 });
  if (body.decision === 'approval_required') {
    const reason = String(body.approval_reason ?? '').replace(/[\r\n\t]/g, ' ').slice(0, 300);
    const spend = Number(body.spend_usd ?? 0);
    if (!reason || !Number.isFinite(spend) || spend < 0 || spend > Number(row.reserved_usd)) return Response.json({ error: 'Invalid approval request' }, { status: 400 });
    await ledgerPost(env, '/automation-experiment-result', { experiment_id: body.experiment_id, status: 'awaiting-approval', result: { approval_required: true, reason }, spend_usd: spend });
    await notifyHermes(env, { key: `approval:${body.experiment_id}`, kind: 'approval_required', text: `Scoop experiment ${body.experiment_id} needs a decision: ${reason}` }, fetcher);
    return Response.json({ accepted: true, awaiting_approval: true, deploy: false });
  }
  if (!body.report || typeof body.report !== 'object') return Response.json({ error: 'Invalid experiment result' }, { status: 400 });
  const report = body.report;
  const decision = experimentResultDisposition(report, Number(row.reserved_usd), SCOOP_BENCHMARK_CORPUS_SHA256);
  if (!decision.valid) {
    await ledgerPost(env, '/automation-experiment-result', { experiment_id: body.experiment_id, status: 'rejected', result: { validation_reasons: decision.reasons, baseline_commit: report.baseline_commit, candidate_commit: report.candidate_commit, corpus_sha256: report.corpus_sha256, spend_usd: report.spend_usd }, spend_usd: Number(report.spend_usd ?? 0) });
    return Response.json({ accepted: false, reasons: decision.reasons, deploy: false });
  }
  try {
    const response = await fetcher(`${endpoint}/v1/scoop/experiments/${encodeURIComponent(body.experiment_id)}/open-pull-request`, { method: 'POST', headers: { Authorization: `Bearer ${env.HERMES_AUTOMATION_TOKEN}`, 'Content-Type': 'application/json', 'Idempotency-Key': `pr:${body.experiment_id}` }, body: JSON.stringify({ report, deploy: false }), signal: AbortSignal.timeout(20_000) });
    if (!response.ok) throw new Error('PR request rejected');
    const result = await response.json() as { pull_request_url?: unknown };
    if (typeof result.pull_request_url !== 'string' || !/^https:\/\/github\.com\/Fredilly\/VCL\/pull\/\d+$/.test(result.pull_request_url)) throw new Error('invalid PR URL');
    await ledgerPost(env, '/automation-experiment-result', { experiment_id: body.experiment_id, status: 'pull-request', result: sanitizedBenchmarkSummary(report), pr_url: result.pull_request_url, spend_usd: report.spend_usd });
    await notifyHermes(env, { key: `breakthrough:${body.experiment_id}`, kind: 'validated_breakthrough', text: `Scoop optimization passed paired quality, latency and cost gates. PR: ${result.pull_request_url}` }, fetcher);
    return Response.json({ accepted: true, pull_request_url: result.pull_request_url, deploy: false });
  } catch {
    await ledgerPost(env, '/automation-experiment-result', { experiment_id: body.experiment_id, status: 'validated', result: sanitizedBenchmarkSummary(report), spend_usd: report.spend_usd });
    return Response.json({ accepted: false, validated: true, reason: 'PR creation unavailable', deploy: false }, { status: 503 });
  }
}

function sanitizedBenchmarkSummary(report: ExperimentBenchmark) {
  return { baseline_commit: report.baseline_commit, candidate_commit: report.candidate_commit, corpus_sha256: report.corpus_sha256, base_run_id: report.base_run_id, candidate_run_id: report.candidate_run_id, full_tests_pass: report.full_tests_pass, outlier_gate_pass: report.outlier_gate_pass, golden_required: report.golden_required, golden_pass: report.golden_pass, cost_usd: report.cost_usd, quality: report.quality, latency_ms: report.latency_ms, spend_usd: report.spend_usd, evidence_url: report.evidence_url };
}

function safeHermesEndpoint(value?: string): string | null {
  try { const url = new URL(value ?? ''); if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash) return null; return url.toString().replace(/\/$/, ''); } catch { return null; }
}

async function bearerMatches(request: Request, secret: string): Promise<boolean> {
  const supplied = request.headers.get('authorization') ?? '';
  const expected = `Bearer ${secret}`;
  const [a, b] = await Promise.all([crypto.subtle.digest('SHA-256', new TextEncoder().encode(supplied)), crypto.subtle.digest('SHA-256', new TextEncoder().encode(expected))]);
  const left = new Uint8Array(a); const right = new Uint8Array(b); let diff = 0;
  for (let i = 0; i < left.length; i++) diff |= left[i] ^ right[i];
  return diff === 0;
}

async function loopStateRequest(ns: LoopStateNamespaceLike | undefined, method: 'GET' | 'PUT', key: string, value?: string): Promise<{ value?: string } | null> {
  if (!ns) return null;
  const stub = ns.get(ns.idFromName('scoop-autonomous-loop-v1'));
  const response = await stub.fetch(`https://autonomous-loop/${key}`, {
    method, headers: { 'content-type': 'application/json' },
    ...(method === 'PUT' ? { body: JSON.stringify({ value, ttl: 14 * 86400 }) } : {}),
  });
  if (!response.ok) throw new Error('autonomous loop state unavailable');
  return response.json();
}

async function sendTelegram(env: LoopEnv, alert: { text: string }) {
  if (env.HERMES_AUTOMATION_ENDPOINT && env.HERMES_AUTOMATION_TOKEN) {
    await notifyHermes(env, { key: alert.text, kind: 'critical_regression', text: alert.text });
    return;
  }
  if (!env.TELEGRAM_BOT_TOKEN || !env.TELEGRAM_CHAT_ID) return;
  const response = await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ chat_id: env.TELEGRAM_CHAT_ID, text: `[Scoop] ${alert.text}`, disable_web_page_preview: true }),
  });
  if (!response.ok) throw new Error(`Telegram notification failed: ${response.status}`);
}

async function notifyHermes(env: LoopEnv, notification: { key: string; kind: 'critical_regression' | 'validated_breakthrough' | 'approval_required'; text: string }, fetcher: typeof fetch = fetch) {
  if (!env.FEEDBACK_LEDGER || !env.HERMES_AUTOMATION_ENDPOINT || !env.HERMES_AUTOMATION_TOKEN) return;
  const claim = await ledgerPost(env, '/automation-alert-claim', { key: notification.key });
  if (!claim?.claimed) return;
  try {
    const endpoint = safeHermesEndpoint(env.HERMES_AUTOMATION_ENDPOINT);
    if (!endpoint) throw new Error('Hermes endpoint unavailable');
    const response = await fetcher(`${endpoint}/v1/scoop/notifications`, { method: 'POST', headers: { Authorization: `Bearer ${env.HERMES_AUTOMATION_TOKEN}`, 'Content-Type': 'application/json', 'Idempotency-Key': notification.key }, body: JSON.stringify({ kind: notification.kind, text: notification.text }), signal: AbortSignal.timeout(8_000) });
    if (!response.ok) throw new Error('Hermes notification unavailable');
    await ledgerPost(env, '/automation-alert-sent', { key: notification.key });
  } catch (error) {
    await ledgerPost(env, '/automation-alert-release', { key: notification.key });
    throw error;
  }
}
