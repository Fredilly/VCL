#!/usr/bin/env node
/**
 * Daily Workers AI component benchmark. Runs inside the included neuron
 * allocation, one pass per invocation, and resumes unfinished cases on later
 * days. Every call goes through /admin/ai-bench, which reserves and commits
 * through the account-wide ledger.
 *
 *   node tools/cloudflare-daily-bench.mjs            # run what fits today
 *   node tools/cloudflare-daily-bench.mjs --dry-run  # plan only
 */
import { readFileSync, writeFileSync, existsSync, mkdirSync, rmSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const fixtures = join(root, 'tests/benchmark/cloudflare-components');
const resultsPath = join(root, 'tests/benchmark/cloudflare-components/results.json');
const manifest = JSON.parse(readFileSync(join(fixtures, 'manifest.json'), 'utf8'));
const dryRun = process.argv.includes('--dry-run');
const retryFailed = process.argv.includes('--retry-failed');
const lockDir = '/tmp/scoop-cloudflare-bench.lock';
const LOCK_STALE_MS = 2 * 60 * 60 * 1000;
try {
  mkdirSync(lockDir);
} catch {
  const age = Date.now() - statSync(lockDir).mtimeMs;
  if (age < LOCK_STALE_MS) { console.log('another benchmark run is active'); process.exit(0); }
  rmSync(lockDir, { recursive: true, force: true });
  mkdirSync(lockDir);
}
process.on('exit', () => rmSync(lockDir, { recursive: true, force: true }));
const token = readFileSync(`${process.env.HOME}/.config/scoop-diag-token`, 'utf8').trim();
const base = process.env.SCOOP_API_URL ?? 'https://api.vcl.article6.org';
const RESERVATION = {
  '@cf/qwen/qwen3.8-27b': 500,
  '@cf/google/gemma-4-26b-a4b-it': 500,
  '@cf/moondream/moondream3.1-9B-A2B': 1500,
  '@cf/meta/llama-3.2-11b-vision-instruct': 1500,
};
const models = Object.keys(RESERVATION);
const results = existsSync(resultsPath) ? JSON.parse(readFileSync(resultsPath, 'utf8')) : { schema_version: 1, runs: [] };
const attempts = new Map();
for (const run of results.runs) {
  const key = `${run.model}|${run.case}`;
  attempts.set(key, (attempts.get(key) ?? 0) + 1);
}
const done = new Set(results.runs.filter((run) => run.status === 'ok').map((run) => `${run.model}|${run.case}`));
const abandoned = new Set(results.runs.filter((run) => run.status === 'failed').map((run) => `${run.model}|${run.case}`)
  .filter((key) => (attempts.get(key) ?? 0) >= 3));

const dataUrl = (file) => `data:image/jpeg;base64,${readFileSync(join(fixtures, file)).toString('base64')}`;
const parseJson = (text) => {
  if (typeof text !== 'string') return null;
  const cleaned = text.trim().replace(/^```json\s*/i, '').replace(/\s*```$/, '');
  try { return JSON.parse(cleaned); } catch { return null; }
};

function score(testCase, parsed) {
  if (!parsed) return 0;
  if (testCase.task === 'attribute_extraction') {
    const checks = [
      String(parsed.brand ?? '').toLowerCase().includes('louis vuitton'),
      String(parsed.category ?? '').toLowerCase().includes('bag'),
      String(parsed.material ?? '').toLowerCase().includes('canvas'),
    ];
    return checks.filter(Boolean).length / checks.length;
  }
  if (testCase.task === 'ocr') {
    const text = (Array.isArray(parsed.text) ? parsed.text.join(' ') : String(parsed.text ?? '')).toUpperCase();
    return text.includes('LOUIS VUITTON') ? 1 : 0;
  }
  if (testCase.task === 'localization') {
    const box = parsed.box;
    return Array.isArray(box) && box.length === 4 && box.every((n) => Number.isFinite(n) && n >= 0 && n <= 1) ? 1 : 0;
  }
  if (testCase.task === 'candidate_verification') {
    return parsed.same_product === testCase.expect_same ? 1 : 0;
  }
  return 0;
}

const budget = await fetch(`${base}/admin/ai-budget`, { headers: { 'x-scoop-diag-token': token } }).then((r) => r.json());
let remaining = Number(budget?.remaining ?? 0);
console.log(`budget: ${JSON.stringify(budget)}`);

for (const model of models) {
  const reservation = RESERVATION[model];
  for (const testCase of manifest.cases) {
    const key = `${model}|${testCase.id}`;
    if (done.has(key)) continue;
    if (abandoned.has(key) && !retryFailed) { console.log(`skip failed experiment ${key}`); continue; }
    if (remaining < reservation) { console.log(`stop: ${remaining} neurons < ${reservation} for ${model}`); writeResults(); process.exit(0); }
    if (dryRun) { console.log(`would run ${model} ${testCase.id} (${reservation})`); continue; }
    const started = Date.now();
    const body = {
      model, task: testCase.task, prompt: testCase.prompt,
      image: dataUrl(testCase.image),
      ...(testCase.image2 ? { image2: dataUrl(testCase.image2) } : {}),
    };
    let response, payload;
    try {
      response = await fetch(`${base}/admin/ai-bench`, {
        method: 'POST', headers: { 'content-type': 'application/json', 'x-scoop-diag-token': token }, body: JSON.stringify(body),
      });
      payload = await response.json();
    } catch (error) {
      payload = { failure: error instanceof Error ? error.message : String(error), committed_neurons: reservation };
    }
    const parsed = parseJson(payload?.text);
    const status = response?.ok && !payload?.failure ? 'ok' : 'failed';
    const run = {
      at: new Date().toISOString(), model, case: testCase.id, task: testCase.task, status,
      http: response?.status ?? 0, latency_ms: Date.now() - started,
      neurons: payload?.committed_neurons ?? payload?.usage?.neurons ?? reservation,
      usage: payload?.usage ?? null, score: status === 'ok' ? score(testCase, parsed) : 0,
      parsed: parsed ?? null, failure: payload?.failure ?? (status === 'failed' ? payload?.error ?? 'unknown' : null),
    };
    results.runs.push(run);
    remaining -= run.neurons;
    console.log(JSON.stringify(run));
    writeResults();
  }
}
updateLeaderboard();
writeResults();

function updateLeaderboard() {
  const per = new Map();
  for (const run of results.runs) {
    const key = `${run.model}|${run.task}`;
    const row = per.get(key) ?? { model: run.model, task: run.task, runs: 0, useful: 0, score: 0, neurons: 0, latency: 0, failures: 0 };
    row.runs++; row.score += run.score; row.neurons += run.neurons; row.latency += run.latency_ms;
    if (run.status === 'failed') row.failures++;
    if (run.score >= 0.5) row.useful++;
    per.set(key, row);
  }
  const board = [...per.values()].map((row) => ({
    model: row.model, task: row.task, runs: row.runs,
    accuracy: row.runs ? Number((row.score / row.runs).toFixed(3)) : 0,
    useful_decisions: row.useful,
    neurons_per_useful: row.useful ? Number((row.neurons / row.useful).toFixed(1)) : null,
    latency_ms: row.runs ? Math.round(row.latency / row.runs) : null,
    failure_rate: row.runs ? Number((row.failures / row.runs).toFixed(2)) : 0,
  })).sort((a, b) => a.task.localeCompare(b.task) || b.accuracy - a.accuracy || (a.neurons_per_useful ?? 1e9) - (b.neurons_per_useful ?? 1e9));
  writeFileSync(join(fixtures, 'leaderboard.json'), JSON.stringify({ schema_version: 1, updated_at: new Date().toISOString(), rows: board }, null, 1) + '\n');
  const lines = ['# Cloudflare component leaderboard', '', '| Task | Model | Accuracy | Useful | Neurons/useful | Latency | Failures |', '|---|---|---|---|---|---|---|'];
  for (const row of board) lines.push(`| ${row.task} | ${row.model} | ${row.accuracy} | ${row.useful_decisions}/${row.runs} | ${row.neurons_per_useful ?? '-'} | ${row.latency_ms ?? '-'} ms | ${row.failure_rate} |`);
  writeFileSync(join(root, 'docs/learning/cloudflare-leaderboard.md'), lines.join('\n') + '\n');
}

function writeResults() {
  mkdirSync(dirname(resultsPath), { recursive: true });
  writeFileSync(resultsPath, JSON.stringify(results, null, 1) + '\n');
}
