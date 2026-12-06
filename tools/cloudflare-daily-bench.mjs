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
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const fixtures = join(root, 'tests/benchmark/cloudflare-components');
const resultsPath = join(root, 'tests/benchmark/cloudflare-components/results.json');
const manifest = JSON.parse(readFileSync(join(fixtures, 'manifest.json'), 'utf8'));
const dryRun = process.argv.includes('--dry-run');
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
const done = new Set(results.runs.filter((run) => run.status === 'ok').map((run) => `${run.model}|${run.case}`));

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
    if (done.has(`${model}|${testCase.id}`)) continue;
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
writeResults();

function writeResults() {
  mkdirSync(dirname(resultsPath), { recursive: true });
  writeFileSync(resultsPath, JSON.stringify(results, null, 1) + '\n');
}
