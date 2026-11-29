import type { DurableObjectNamespaceLike, LoopStateNamespaceLike } from './feedback-ledger.js';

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
  return { hour, metrics, log_count: logs.length, logs_truncated: logsTruncated, scoop: { decisions: decisionsInWindow.length, feedback_count: feedbackCount, avg_latency_ms: applicationLatencies.length ? applicationLatencies.reduce((a: number, b: number) => a + b, 0) / applicationLatencies.length : 0, avg_verification_cost_usd: applicationCosts.length ? applicationCosts.reduce((a: number, b: number) => a + b, 0) / applicationCosts.length : 0, states: decisionStates }, by_provider_model: byProviderModel, totals: { cost_usd: logs.length && logCost > 0 ? logCost : cost, cost_is_sampled_estimate: !(logs.length && logCost > 0), tokens_in: tokensIn, tokens_out: tokensOut, errors, gateway_requests: gatewayRequests, avg_latency_ms: avgLatencyMs, p95_latency_ms: p95LatencyMs } };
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

export function chooseExperiment(input: { anomalies: ReturnType<typeof detectAnomalies>; feedbackCount: number; benchmarkPass: boolean; dailyBudgetRemaining: number; maxExperimentUsd: number }): { allowed: boolean; reason: string; max_cost_usd: number } {
  const maxCost = Math.max(0, Math.min(input.maxExperimentUsd, input.dailyBudgetRemaining));
  if (!input.benchmarkPass) return { allowed: false, reason: 'latest benchmark gate is not passing', max_cost_usd: 0 };
  if (maxCost <= 0) return { allowed: false, reason: 'experiment budget exhausted', max_cost_usd: 0 };
  if (input.feedbackCount < 10) return { allowed: false, reason: 'insufficient feedback evidence for an experiment', max_cost_usd: 0 };
  return { allowed: false, reason: input.anomalies.some((item) => item.severity === 'notable') ? 'automated experiments require an isolated runner and approval; no production mutations are permitted' : 'no measured optimization signal', max_cost_usd: 0 };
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
  const experiment = chooseExperiment({ anomalies, feedbackCount: current.scoop.feedback_count, benchmarkPass: true, dailyBudgetRemaining: Math.max(0, budget - spent), maxExperimentUsd: maxExperiment });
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
  if (!env.TELEGRAM_BOT_TOKEN || !env.TELEGRAM_CHAT_ID) return;
  const response = await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ chat_id: env.TELEGRAM_CHAT_ID, text: `[Scoop] ${alert.text}`, disable_web_page_preview: true }),
  });
  if (!response.ok) throw new Error(`Telegram notification failed: ${response.status}`);
}
