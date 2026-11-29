export type OptimizationHypothesis = {
  id: string;
  day: string;
  signal: 'gateway-errors' | 'gateway-latency' | 'gateway-cost' | 'user-corrections';
  target: { provider?: string; model?: string };
  evidence: Record<string, number | string>;
  objective: string;
  constraints: string[];
};

export type ExperimentBudget = { day: string; dailyRemainingUsd: number; maxRunUsd: number; activeCount: number; alreadySubmitted: boolean };
export type ExperimentDecision = { allowed: boolean; reason: string; reservedUsd: number; hypothesis?: OptimizationHypothesis };
export type ExperimentBenchmark = {
  baseline_ref: string;
  based_on_baseline: boolean;
  baseline_commit: string;
  candidate_commit: string;
  corpus_sha256: string;
  base_run_id: string;
  candidate_run_id: string;
  environment_sha256: { baseline: string; candidate: string };
  full_tests_pass: boolean;
  outlier_gate_pass: boolean;
  golden_required: boolean;
  golden_pass?: boolean;
  working_tree_clean: boolean;
  production_secrets_used: boolean;
  deployment_attempted: boolean;
  cost_usd: { baseline: number; candidate: number };
  quality: { baseline_useful_rate: number; candidate_useful_rate: number; baseline_false_exact: number; candidate_false_exact: number; baseline_false_likely: number; candidate_false_likely: number };
  latency_ms: { baseline_p50: number; candidate_p50: number; baseline_p95: number; candidate_p95: number };
  spend_usd: number;
  budget_enforced: boolean;
  evidence_url: string;
  changed_paths?: string[];
};

const clean = (value: unknown, max = 120) => String(value ?? '').replace(/[^a-z0-9._:/ -]/gi, '').trim().slice(0, max);
const sha = (value: unknown) => typeof value === 'string' && /^[a-f0-9]{40}$/i.test(value);
const sha256 = (value: unknown) => typeof value === 'string' && /^[a-f0-9]{64}$/i.test(value);

export function generateOptimizationHypothesis(input: {
  day: string;
  anomalies: Array<{ key: string; severity: string }>;
  byProviderModel: Record<string, { requests: number; errors: number; cost_usd: number; avg_latency_ms: number }>;
  feedback: { wrong: number; correct: number };
  benchmarkCurrent: boolean;
  budget: ExperimentBudget;
}): ExperimentDecision {
  if (!input.benchmarkCurrent) return { allowed: false, reason: 'no current uncontaminated baseline benchmark', reservedUsd: 0 };
  if (input.budget.alreadySubmitted) return { allowed: false, reason: 'an experiment was already submitted today', reservedUsd: 0 };
  if (input.budget.activeCount > 0) return { allowed: false, reason: 'another experiment is active', reservedUsd: 0 };
  const cap = Math.max(0, Math.min(input.budget.dailyRemainingUsd, input.budget.maxRunUsd));
  if (!(cap > 0)) return { allowed: false, reason: 'experiment budget exhausted', reservedUsd: 0 };

  const gateway = input.anomalies.find((item) => ['critical', 'notable'].includes(item.severity));
  let signal: OptimizationHypothesis['signal'] | null = null;
  let objective = '';
  let target: OptimizationHypothesis['target'] = {};
  const groups = Object.entries(input.byProviderModel).sort((a, b) => (b[1].errors / Math.max(1, b[1].requests)) - (a[1].errors / Math.max(1, a[1].requests)));
  if (gateway?.key.startsWith('gateway-errors:')) {
    signal = 'gateway-errors'; objective = 'Identify and test the smallest code-level change that lowers the observed gateway failure rate while preserving configured provider ordering and fallbacks.';
    const [provider, model] = (groups[0]?.[0] ?? '').split(':'); target = { provider: clean(provider), model: clean(model) };
  } else if (gateway?.key.startsWith('gateway-latency:')) {
    signal = 'gateway-latency'; objective = 'Find a benchmark-backed code change that reduces request latency without reducing useful-result quality or changing production routing.';
    const [provider, model] = (groups.sort((a, b) => b[1].avg_latency_ms - a[1].avg_latency_ms)[0]?.[0] ?? '').split(':'); target = { provider: clean(provider), model: clean(model) };
  } else if (gateway?.key.startsWith('gateway-cost:')) {
    signal = 'gateway-cost'; objective = 'Find an offline-testable code change that lowers measured per-selection cost without degrading identification quality.';
  } else if (input.feedback.wrong >= 5 && input.feedback.wrong >= input.feedback.correct * 2) {
    signal = 'user-corrections'; objective = 'Trace the observed user-correction signal to its decision path and test a narrowly scoped calibration change without using corrections as ground-truth identity.';
  }
  if (!signal) return { allowed: false, reason: 'no sufficiently strong optimization signal', reservedUsd: 0 };

  const id = `scoop-exp-${input.day.replace(/-/g, '')}`;
  return { allowed: true, reason: `evidence-backed ${signal} hypothesis`, reservedUsd: cap, hypothesis: {
    id, day: input.day, signal, target,
    evidence: { signal_key: gateway?.key ?? signal, wrong_feedback: input.feedback.wrong, correct_feedback: input.feedback.correct },
    objective,
    constraints: [
      'Use a new isolated git worktree based on the current main commit; do not edit or reset another worktree.',
      'Use only frozen benchmark inputs and the existing learning aggregates. Never add experimental outcomes to training or Golden data.',
      'Run baseline and candidate benchmarks on the same runner, corpus hash, and environment; report quality, latency, and cost deltas.',
      'Do not read, copy, or transmit production API credentials or user payloads. External provider requests are forbidden unless a separately enforced run budget is available.',
      'Do not deploy, change production configuration, model routing, or secrets. Open a PR only after server-side evidence validation.',
    ],
  } };
}

export function validateExperimentBenchmark(report: ExperimentBenchmark, reservedUsd: number, expectedCorpusSha256: string): { valid: boolean; reasons: string[] } {
  const reasons: string[] = [];
  if (!sha(report.baseline_commit) || !sha(report.candidate_commit) || report.baseline_commit === report.candidate_commit) reasons.push('invalid or identical baseline/candidate commits');
  if (report.baseline_ref !== 'main' || !report.based_on_baseline) reasons.push('candidate is not based on the current main baseline');
  if (!sha256(report.corpus_sha256) || report.corpus_sha256 !== expectedCorpusSha256) reasons.push('benchmark corpus changed or does not match the frozen corpus');
  if (!report.base_run_id || report.base_run_id === report.candidate_run_id) reasons.push('baseline and candidate runs are not independent');
  if (!sha256(report.environment_sha256?.baseline) || report.environment_sha256.baseline !== report.environment_sha256?.candidate) reasons.push('baseline and candidate were not measured in the same runner environment');
  if (!report.full_tests_pass || !report.outlier_gate_pass) reasons.push('required regression benchmark failed');
  if (report.golden_required && !report.golden_pass) reasons.push('Golden gate is required and did not pass');
  if (!report.working_tree_clean) reasons.push('benchmark was run with a dirty worktree');
  const changedPaths = report.changed_paths ?? [];
  if (!changedPaths.length) reasons.push('experiment has no changed-file manifest');
  if (changedPaths.some((path) => /^(tests\/(golden|benchmark)\/|apps\/api\/tests\/fixtures\/)/.test(path))) reasons.push('experiment modified frozen benchmark or Golden inputs');
  if (changedPaths.length > 100 || changedPaths.some((path) => typeof path !== 'string' || path.length > 240 || path.includes('..') || path.startsWith('/'))) reasons.push('changed path manifest is invalid');
  const behaviorChange = changedPaths.some((path) => /^apps\/api\/src\/.*(vision|candidate|selection|frame|identity|product|ranking|jev|provider|prompt|server|commerce)/i.test(path) || /candidate-verification|verification-evidence|same-video|cross-video/.test(path));
  if (behaviorChange && !report.golden_required) reasons.push('behavior-changing source paths require the Golden gate');
  if (report.production_secrets_used) reasons.push('experiment accessed production credentials');
  if (report.deployment_attempted) reasons.push('experiment attempted a deployment');
  if (!report.budget_enforced || !Number.isFinite(report.spend_usd) || report.spend_usd < 0 || report.spend_usd > reservedUsd) reasons.push('experiment budget was absent or exceeded');
  const q = report.quality;
  if (q.candidate_false_exact > q.baseline_false_exact || q.candidate_false_likely > q.baseline_false_likely) reasons.push('quality safety metric regressed');
  if (q.candidate_useful_rate < q.baseline_useful_rate) reasons.push('useful-result rate regressed');
  const l = report.latency_ms;
  if (![l.baseline_p50, l.candidate_p50, l.baseline_p95, l.candidate_p95].every((value) => Number.isFinite(value) && value > 0)) reasons.push('latency comparison is incomplete');
  else if (l.candidate_p95 > l.baseline_p95 * 1.2 || l.candidate_p50 > l.baseline_p50 * 1.2) reasons.push('p50 or p95 latency regressed by more than 20%');
  const c = report.cost_usd;
  if (![c.baseline, c.candidate].every((value) => Number.isFinite(value) && value >= 0)) reasons.push('cost comparison is incomplete');
  else if (c.candidate > c.baseline * 1.2 + 0.0001) reasons.push('candidate cost regressed by more than 20%');
  try { const url = new URL(report.evidence_url); if (url.protocol !== 'https:' || url.hostname !== 'github.com' || !/^\/Fredilly\/VCL\/actions\/runs\/\d+/.test(url.pathname)) reasons.push('evidence URL must be a GitHub Actions run for this repository'); } catch { reasons.push('evidence URL is invalid'); }
  return { valid: reasons.length === 0, reasons };
}

export function experimentResultDisposition(report: ExperimentBenchmark, reservedUsd: number, corpusSha: string) {
  const validation = validateExperimentBenchmark(report, reservedUsd, corpusSha);
  return { ...validation, openPullRequest: validation.valid, deploy: false };
}
