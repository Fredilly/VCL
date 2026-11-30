import type { DurableObjectNamespaceLike } from './feedback-ledger.js';

export type GatewayMetricRow = {
  count?: number;
  sum?: { cost?: number; tokensIn?: number; tokensOut?: number; erroredRequests?: number; requests?: number; errors?: number };
  dimensions?: { gateway?: string; provider?: string; model?: string; error?: number; durationMs?: number; datetimeHour?: string };
};

export type LoopEnv = {
  CLOUDFLARE_ACCOUNT_ID?: string;
  CLOUDFLARE_API_TOKEN?: string;
  TELEGRAM_BOT_TOKEN?: string;
  TELEGRAM_CHAT_ID?: string;
  FEEDBACK_LEDGER?: DurableObjectNamespaceLike;
  AUTONOMOUS_LOOP_ENABLED?: string;
};

const GQL = `query GatewayHourly($accountTag: string!, $limit: uint64!, $start: Time!, $end: Time!) {
  viewer { accounts(filter: {accountTag: $accountTag}) {
    gateway: aiGatewayRequestsAdaptiveGroups(limit: $limit, filter: {
      datetimeHour_geq: $start, datetimeHour_leq: $end, gateway: "scoop"
    }, orderBy: [datetimeHour_ASC]) {
      count sum { cost tokensIn tokensOut erroredRequests }
      dimensions { gateway provider model datetimeHour durationMs error }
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

async function ledgerPost(env: Pick<LoopEnv, 'FEEDBACK_LEDGER'>, path: string, data: unknown): Promise<any> {
  if (!env.FEEDBACK_LEDGER) return null;
  const stub = env.FEEDBACK_LEDGER.get(env.FEEDBACK_LEDGER.idFromName('alpha-feedback-v1'));
  const response = await stub.fetch(`https://feedback-ledger${path}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(data) });
  if (!response.ok) throw new Error(`learning ledger HTTP ${response.status}`);
  return response.json();
}

export async function correlateHour(env: Pick<LoopEnv, 'FEEDBACK_LEDGER'>, metrics: GatewayMetricRow[], hour: string) {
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
  const tokensIn = metrics.reduce((sum, row) => sum + Number(row.sum?.tokensIn ?? 0), 0);
  const tokensOut = metrics.reduce((sum, row) => sum + Number(row.sum?.tokensOut ?? 0), 0);
  const errors = metrics.reduce((sum, row) => sum + Number(row.sum?.erroredRequests ?? row.sum?.errors ?? 0), 0);
  const gatewayRequests = metrics.reduce((sum, row) => sum + Number(row.count ?? 0), 0);
  const durationGroups = metrics.map((row) => ({ count: Number(row.count ?? 0), duration: Number(row.dimensions?.durationMs ?? 0) }))
    .filter((row) => row.count > 0 && Number.isFinite(row.duration)).sort((a, b) => a.duration - b.duration);
  const weightedCount = durationGroups.reduce((sum, row) => sum + row.count, 0);
  const avgLatencyMs = weightedCount ? durationGroups.reduce((sum, row) => sum + row.count * row.duration, 0) / weightedCount : 0;
  let accumulated = 0; let p95LatencyMs = 0;
  for (const row of durationGroups) { accumulated += row.count; if (accumulated >= weightedCount * 0.95) { p95LatencyMs = row.duration; break; } }
  const byProviderModel: Record<string, { requests: number; errors: number; tokens_in: number; tokens_out: number; cost_usd: number; avg_latency_ms: number }> = {};
  for (const row of metrics) {
    const key = `${String(row.dimensions?.provider ?? 'unknown').slice(0, 80)}:${String(row.dimensions?.model ?? 'unknown').slice(0, 120)}`;
    const group = byProviderModel[key] ??= { requests: 0, errors: 0, tokens_in: 0, tokens_out: 0, cost_usd: 0, avg_latency_ms: 0 };
    const count = Number(row.count ?? 0);
    group.requests += count; group.errors += Number(row.sum?.erroredRequests ?? row.sum?.errors ?? 0);
    group.tokens_in += Number(row.sum?.tokensIn ?? 0); group.tokens_out += Number(row.sum?.tokensOut ?? 0); group.cost_usd += Number(row.sum?.cost ?? 0);
    group.avg_latency_ms += Number(row.dimensions?.durationMs ?? 0) * count;
  }
  for (const group of Object.values(byProviderModel)) group.avg_latency_ms = group.requests ? group.avg_latency_ms / group.requests : 0;
  return {
    hour, analytics_sampled: true, decisions_truncated: rows.length >= 500,
    scoop: { decisions: decisionsInWindow.length, feedback_count: feedbackCount, wrong_feedback_count: wrongFeedbackCount, correct_feedback_count: correctFeedbackCount,
      feedback_accuracy_proxy: feedbackCount ? correctFeedbackCount / feedbackCount : null,
      avg_latency_ms: applicationLatencies.length ? applicationLatencies.reduce((a: number, b: number) => a + b, 0) / applicationLatencies.length : 0,
      p95_latency_ms: percentile(applicationLatencies, 0.95),
      avg_verification_cost_usd: applicationCosts.length ? applicationCosts.reduce((a: number, b: number) => a + b, 0) / applicationCosts.length : 0,
      false_exact_feedback_count: decisionsInWindow.reduce((sum: number, row: any) => sum + Number(row.false_exact_feedback_count ?? 0), 0), states: decisionStates },
    route_summary: Array.isArray(decisions?.route_summary) ? decisions.route_summary : [],
    totals: { cost_usd: cost, cost_is_sampled_estimate: true, tokens_in: tokensIn, tokens_out: tokensOut,
      errors, gateway_requests: gatewayRequests, avg_latency_ms: avgLatencyMs, p95_latency_ms: p95LatencyMs },
    by_provider_model: byProviderModel,
  };
}

function percentile(values: number[], p: number): number {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.ceil(sorted.length * p) - 1)];
}

export function detectAnomalies(current: { hour: string; totals: { cost_usd: number; errors: number; gateway_requests: number; p95_latency_ms?: number }; scoop: { decisions: number; false_exact_feedback_count?: number } }, history: Array<{ hour: string; totals: { cost_usd: number; errors: number; gateway_requests: number; p95_latency_ms?: number }; scoop: { decisions: number; false_exact_feedback_count?: number } }>) {
  const baseline = history.slice(-24);
  const avg = (fn: (row: typeof current) => number) => baseline.length ? baseline.reduce((sum, row) => sum + fn(row), 0) / baseline.length : 0;
  const out: Array<{ severity: 'critical' | 'notable'; key: string; text: string }> = [];
  if (current.totals.errors >= 5 && current.totals.errors >= Math.max(5, avg((r) => r.totals.errors) * 3)) out.push({ severity: 'critical', key: `gateway-errors:${current.hour}`, text: `Gateway errors spiked: ${current.totals.errors} errors across ${current.totals.gateway_requests} requests.` });
  if ((current.totals.p95_latency_ms ?? 0) >= Math.max(5_000, avg((r) => r.totals.p95_latency_ms ?? 0) * 3)) out.push({ severity: 'critical', key: `gateway-latency:${current.hour}`, text: `Gateway p95 latency spiked to ${Math.round(current.totals.p95_latency_ms ?? 0)} ms.` });
  if (current.totals.cost_usd > Math.max(1, avg((r) => r.totals.cost_usd) * 4) && current.totals.cost_usd >= 1) out.push({ severity: 'notable', key: `gateway-cost:${current.hour}`, text: `Gateway hourly cost spike: $${current.totals.cost_usd.toFixed(2)}.` });
  if (baseline.length >= 6 && avg((r) => r.scoop.decisions) >= 5 && current.scoop.decisions < avg((r) => r.scoop.decisions) * 0.4) out.push({ severity: 'critical', key: `decision-volume:${current.hour}`, text: `Scoop decision volume dropped to ${current.scoop.decisions}, below 40% of its recent hourly baseline.` });
  if ((current.scoop.false_exact_feedback_count ?? 0) >= 2) out.push({ severity: 'critical', key: `false-exact-feedback:${current.hour}`, text: `Users reported ${current.scoop.false_exact_feedback_count} incorrect EXACT results this hour.` });
  return out;
}

export type LearningFinding = {
  id: string;
  priority: 'P1' | 'P2';
  kind: 'critical-regression' | 'routing-evaluation' | 'cost-opportunity' | 'feedback-learning';
  title: string;
  evidence: Record<string, number | string | null>;
  acceptance_criteria: string[];
  issue_required: boolean;
  github_issue_draft?: { title: string; body: string };
  status: 'observed' | 'validated';
};

/** Use an incident key for alert delivery; the hourly anomaly key stays in evidence. */
export function alertIncidentKey(hourlyKey: string): string {
  return hourlyKey.replace(/:\d{4}-\d{2}-\d{2}T\d{2}:00:00(?:\.000)?Z$/, '');
}

export function evaluateRouting(routes: Array<Record<string, unknown>>) {
  const eligible: Array<Record<string, any>> = routes.map((route) => ({
    ...route,
    decisions: Number(route.decisions ?? 0),
    feedback: Number(route.wrong_feedback_count ?? 0) + Number(route.correct_feedback_count ?? 0),
    false_exact_rate: Number(route.exact_decisions ?? 0) > 0 ? Number(route.false_exact_feedback_count ?? 0) / Number(route.exact_decisions) : null,
    correction_rate: Number(route.wrong_feedback_count ?? 0) + Number(route.correct_feedback_count ?? 0) > 0
      ? Number(route.wrong_feedback_count ?? 0) / (Number(route.wrong_feedback_count ?? 0) + Number(route.correct_feedback_count ?? 0)) : null,
  }));
  const comparisons: Array<Record<string, unknown>> = [];
  for (const candidate of eligible.filter((row) => row.verification_action === 'LIGHT')) {
    const baseline = eligible.find((row) => row.verification_action === 'FULL' && row.mode === candidate.mode && row.commerce_action === candidate.commerce_action);
    if (!baseline) continue;
    const enoughEvidence = candidate.decisions >= 30 && baseline.decisions >= 30 && candidate.feedback >= 5 && baseline.feedback >= 5
      && candidate.false_exact_rate !== null && baseline.false_exact_rate !== null;
    const noObservedRegression = enoughEvidence && Number(candidate.false_exact_rate) <= Number(baseline.false_exact_rate)
      && Number(candidate.correction_rate) <= Number(baseline.correction_rate);
    comparisons.push({ mode: candidate.mode, commerce_action: candidate.commerce_action, candidate_decisions: candidate.decisions,
      baseline_decisions: baseline.decisions, candidate_wrong_feedback: Number(candidate.wrong_feedback_count ?? 0),
      baseline_wrong_feedback: Number(baseline.wrong_feedback_count ?? 0), candidate_false_exact_rate: candidate.false_exact_rate,
      baseline_false_exact_rate: baseline.false_exact_rate, candidate_cost_usd: candidate.avg_cost_usd ?? null,
      baseline_cost_usd: baseline.avg_cost_usd ?? null, evidence_sufficient: enoughEvidence,
      observational_only: true, promotion_allowed: false, result: noObservedRegression ? 'eligible-for-controlled-test' : enoughEvidence ? 'do-not-promote' : 'insufficient-evidence' });
  }
  return comparisons;
}

export function buildLearningFindings(hour: string, anomalies: ReturnType<typeof detectAnomalies>, routeEvaluations: Array<Record<string, unknown>>, scoop: Record<string, any>): LearningFinding[] {
  const findings: LearningFinding[] = anomalies.map((anomaly) => {
    const priority = anomaly.severity === 'critical' ? 'P1' as const : 'P2' as const;
    const issueRequired = anomaly.key.startsWith('false-exact-feedback:') || anomaly.key.startsWith('gateway-errors:') || anomaly.key.startsWith('gateway-latency:');
    const acceptance = anomaly.key.startsWith('false-exact-feedback:')
      ? ['Reduce user-reported false EXACT rate without lowering verified useful-result rate.', 'Re-run frozen Golden and quality benchmarks before promoting behavior changes.']
      : ['Return the signal to its 24-hour baseline for three consecutive completed hours.', 'Keep existing model, commerce fallbacks and truthful NO_RESULT behavior intact.'];
    return {
    id: anomaly.key, priority: anomaly.severity === 'critical' ? 'P1' : 'P2', kind: anomaly.severity === 'critical' ? 'critical-regression' : 'cost-opportunity',
    title: anomaly.text, evidence: { hour, signal: anomaly.key, decisions: Number(scoop.decisions ?? 0), correction_count: Number(scoop.feedback_count ?? 0),
      false_exact_feedback_count: Number(scoop.false_exact_feedback_count ?? 0) },
    acceptance_criteria: acceptance, issue_required: issueRequired,
    ...(issueRequired ? { github_issue_draft: { title: `[${priority}] Scoop: ${anomaly.text.slice(0, 140)}`,
      body: `## Evidence\n\n- Hour: ${hour}\n- Signal: ${anomaly.key}\n- Decisions: ${Number(scoop.decisions ?? 0)}\n- Feedback events: ${Number(scoop.feedback_count ?? 0)}\n- User-reported false EXACT: ${Number(scoop.false_exact_feedback_count ?? 0)}\n\n## Acceptance criteria\n\n${acceptance.map((item) => `- [ ] ${item}`).join('\n')}\n\nNo model prediction is treated as ground truth. Preserve configured fallbacks and user-correction safeguards.` } } : {}),
    status: 'observed' as const,
  };
  });
  for (const [index, evaluation] of routeEvaluations.entries()) findings.push({
    id: `routing-evaluation:${hour}:${index}`, priority: evaluation.result === 'do-not-promote' ? 'P1' : 'P2', kind: 'routing-evaluation',
    title: `Routing ${String(evaluation.mode)} ${String(evaluation.commerce_action)}: ${String(evaluation.result)}`,
    evidence: Object.fromEntries(Object.entries(evaluation).filter(([, value]) => ['string','number','boolean'].includes(typeof value) || value === null).map(([key, value]) => [key, value as string | number | null])),
    acceptance_criteria: ['Use paired, isolated evaluations before changing Jev/Workers AI routing.', 'Do not increase false EXACT or user correction rate; compare latency and cost on the same frozen corpus.'], issue_required: false, status: 'observed',
  });
  if (Number(scoop.feedback_count ?? 0) > 0) findings.push({
    id: `feedback-learning:${hour}`, priority: 'P2', kind: 'feedback-learning', title: 'User-correction learning is active through Scoop feedback penalties.',
    evidence: { hour, feedback_count: Number(scoop.feedback_count), wrong_feedback_count: Number(scoop.wrong_feedback_count ?? 0), correct_feedback_count: Number(scoop.correct_feedback_count ?? 0),
      false_exact_feedback_count: Number(scoop.false_exact_feedback_count ?? 0) },
    acceptance_criteria: ['Only explicit user feedback and reviewed product corrections may change Product Memory.', 'Do not promote model predictions or observational routing comparisons to product identity facts.'], issue_required: false, status: 'validated',
  });
  return findings;
}

export async function runHourlyAnalysis(env: LoopEnv, now = Date.now(), fetcher: typeof fetch = fetch) {
  if (env.AUTONOMOUS_LOOP_ENABLED !== 'true') return { skipped: 'disabled' };
  const window = completedHour(now);
  const priorRows = await ledgerPost(env, '/automation-history', { limit: 24 });
  if ((priorRows?.rows ?? []).some((row: any) => row?.hour === window.key)) return { skipped: 'duplicate-hour', hour: window.key };
  const metrics = await fetchGatewayHourly(env, window.start, window.end, fetcher);
  const current = { ...(await correlateHour(env, metrics, window.key)), hour: window.key };
  const history: Array<{ totals: { cost_usd: number; errors: number; gateway_requests: number; p95_latency_ms?: number }; scoop: { decisions: number; false_exact_feedback_count?: number } }> = Array.isArray(priorRows?.rows) ? priorRows.rows : [];
  const anomalies = detectAnomalies(current, history.map((r: any) => ({ ...r, hour: String(r.hour ?? '') })));
  // Merge bounded hourly aggregates rather than rescanning raw decisions. Older
  // snapshots may contain overlapping 30-day summaries and must not be reused.
  const hourlyRouteRows = [...history.filter((row: any) => row.route_window === 'hourly-v1' && !row.decisions_truncated), current.decisions_truncated ? null : current].filter(Boolean);
  const combined = new Map<string, Record<string, any>>();
  for (const row of hourlyRouteRows as any[]) for (const route of (row.route_summary ?? [])) {
    const key = JSON.stringify([route.mode, route.commerce_action, route.verification_action, route.multiframe_action, route.canonical_retrieval_action]);
    const group = combined.get(key) ?? { ...route, decisions: 0, avg_cost_usd: 0, avg_latency_ms: 0, exact_decisions: 0, wrong_feedback_count: 0, correct_feedback_count: 0, false_exact_feedback_count: 0 };
    const n = Number(route.decisions ?? 0), old = Number(group.decisions);
    for (const field of ['avg_cost_usd', 'avg_latency_ms']) group[field] = old + n ? (Number(group[field] ?? 0) * old + Number(route[field] ?? 0) * n) / (old + n) : 0;
    for (const field of ['decisions', 'exact_decisions', 'wrong_feedback_count', 'correct_feedback_count', 'false_exact_feedback_count']) group[field] += Number(route[field] ?? 0);
    combined.set(key, group);
  }
  const routingEvaluations = evaluateRouting([...combined.values()]);
  const findings = buildLearningFindings(window.key, anomalies, routingEvaluations, current.scoop);
  const routeEvidence = current.route_summary.reduce((sum: number, row: any) => sum + Number(row.decisions ?? 0), 0);
  const evaluation = { paid_experiments: 'disabled', external_calls: 0, route_comparisons: routingEvaluations.length, route_observations: routeEvidence,
    promotion_allowed: false, note: 'observational routing comparisons never promote model routes' };
  await ledgerPost(env, '/automation-record', { hour: window.key, snapshot: { ...current, route_window: 'hourly-v1', routing_evaluations: routingEvaluations, findings, evaluation }, anomalies, experiment: { allowed: false, reason: 'paid experiments disabled by policy' } });
  console.info('Scoop hourly learning snapshot persisted', {
    hour: window.key,
    gateway_requests: current.totals.gateway_requests,
    gateway_errors: current.totals.errors,
    tokens_in: current.totals.tokens_in,
    tokens_out: current.totals.tokens_out,
    cost_usd: current.totals.cost_usd,
    decisions: current.scoop.decisions,
    finding_count: findings.length,
    paid_experiments: false,
    persistence: 'success',
  });
  const critical = anomalies.filter((item) => item.severity === 'critical');
  const activeAlertKeys = [...new Set(critical.map((item) => alertIncidentKey(item.key)))];
  await ledgerPost(env, '/automation-alert-reconcile', { active_keys: activeAlertKeys });
  let alertsSent = 0;
  if (critical.length) {
    console.error('Scoop critical learning-loop findings', critical.map(({ key, text }) => ({ key, text })));
    if (env.TELEGRAM_BOT_TOKEN && env.TELEGRAM_CHAT_ID && env.FEEDBACK_LEDGER) {
      for (const alert of critical) {
        const key = alertIncidentKey(alert.key);
        const claim = await ledgerPost(env, '/automation-alert-claim', { key });
        if (!claim?.claimed) continue;
        let delivered = false;
        try {
          await sendTelegram(env, alert, fetcher);
          delivered = true;
          await ledgerPost(env, '/automation-alert-sent', { key });
          alertsSent++;
        } catch {
          // A delivery may have succeeded even when the ledger acknowledgement
          // failed. Keep the lease in that ambiguous case to avoid duplicating it.
          if (!delivered) await ledgerPost(env, '/automation-alert-release', { key }).catch(() => null);
          console.error('Scoop critical Telegram notification failed; learning record is retained.');
        }
      }
    }
  }
  return { hour: window.key, current, anomalies, alerts_sent: alertsSent, findings_count: findings.length, routing_evaluations: routingEvaluations, evaluation };
}

async function sendTelegram(env: Pick<LoopEnv, 'TELEGRAM_BOT_TOKEN' | 'TELEGRAM_CHAT_ID'>, alert: { text: string }, fetcher: typeof fetch) {
  const response = await fetcher(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ chat_id: env.TELEGRAM_CHAT_ID, text: `[Scoop] ${alert.text}`, disable_web_page_preview: true }),
    signal: AbortSignal.timeout(8_000),
  });
  if (!response.ok) throw new Error('Telegram critical notification failed');
}
