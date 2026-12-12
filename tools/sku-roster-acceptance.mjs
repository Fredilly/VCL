#!/usr/bin/env node
/**
 * SKU-roster acceptance gate for ANY creator/video/roster.
 * Input is a PRIVATE, reviewer-signed evaluation with independently identified
 * clicked objects, canonical SKU ids, return class, destination and latency.
 *
 * Never infer truth from title overlap, model similarity or API status.
 *
 * Example case:
 * { "id":"click-01", "reviewed_by":"reviewer", "truth":"IN_ROSTER",
 *   "true_sku":"sku-123", "result":{ "canonical_sku":"sku-123",
 *   "class":"SIMILAR", "destination":"https://merchant.example/item", "latency_ms":19000 } }
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const clean = value => typeof value === 'string' ? value.trim() : '';
const rate = (n, total) => total ? n / total : null;
const measured = value => Number.isFinite(value) && value >= 0;

export function evaluateRosterAcceptance(manifest) {
  if (!Array.isArray(manifest?.cases)) throw Error('cases array required');
  const seen = new Set(), latency = [], failures = [];
  let positive = 0, negative = 0, ambiguous = 0, rejected = 0, abstained = 0;
  let correct = 0, useful = 0, missing = 0, wrong = 0, falseExact = 0, noDestination = 0;
  let providerBlocked = 0, systemFail = 0, cost = 0, priced = 0;
  for (const item of manifest.cases) {
    const id = clean(item.id);
    if (!id || seen.has(id)) throw Error('missing or duplicate case ID');
    seen.add(id);
    if (!clean(item.reviewed_by) || !['IN_ROSTER','OUT_OF_ROSTER','AMBIGUOUS'].includes(item.truth)) continue;
    const result = item.result ?? {};
    const kind = clean(result.class).toUpperCase();
    const sku = clean(result.canonical_sku);
    const expected = clean(item.true_sku);
    const status = result.status === undefined ? 'OK' : result.status;
    const ok = status === 'OK';
    if (status === 'PROVIDER_BLOCKED') providerBlocked++;
    else if (!ok) systemFail++;
    if (measured(result.latency_ms)) latency.push(result.latency_ms);
    if (measured(result.cost_usd)) { cost += result.cost_usd; priced++; }
    const match = item.truth === 'IN_ROSTER' && expected && sku === expected;
    if (kind === 'EXACT' && !match) {
      falseExact++;
      failures.push({ id, reason: 'FALSE_EXACT' });
    }
    const empty = ok && !result.canonical_sku && !result.destination;
    if (item.truth === 'IN_ROSTER') {
      positive++;
      if (!expected) throw Error('reviewed IN_ROSTER case missing canonical SKU');
      if (!ok || !sku) missing++;
      else if (match && ['EXACT','SIMILAR'].includes(kind)) {
        correct++;
        const link = clean(result.destination);
        if (URL.canParse(link) && new URL(link).protocol === 'https:') useful++;
        else noDestination++;
      } else wrong++;
    } else if (item.truth === 'OUT_OF_ROSTER') {
      negative++;
      if (empty && kind === 'NONE') rejected++;
      else if (ok) wrong++;
    } else {
      ambiguous++;
      if (empty && ['UNKNOWN','NONE'].includes(kind)) abstained++;
      else if (ok) wrong++;
    }
  }
  const reviewed = positive + negative + ambiguous;
  latency.sort((a,b) => a-b);
  const p = q => latency[Math.ceil(q*latency.length)-1] ?? null;
  const completeCost = reviewed && priced === reviewed;
  return {
    total: seen.size, reviewed, min_reviewed: 20, positive, negative, ambiguous, rejected, abstained,
    correct, wrong, missing, false_exact: falseExact, missing_destination: noDestination,
    provider_blocked: providerBlocked, system_fail: systemFail,
    in_roster_accuracy: rate(correct, positive), out_of_roster_rejection: rate(rejected, negative),
    useful_rate: rate(useful, positive), useful,
    cost_usd: completeCost ? cost : null,
    cost_per_useful_usd: completeCost ? rate(cost, useful) : null,
    latency_ms: { count: latency.length, p50:p(.5), p95:p(.95) },
    status: falseExact ? 'FAIL_FALSE_EXACT'
      : reviewed < 20 || reviewed !== seen.size ? 'INSUFFICIENT_REVIEWED_CLICKS'
      : !positive || !negative ? 'INSUFFICIENT_TRUTH_COVERAGE'
      : providerBlocked || systemFail ? 'INCOMPLETE_RUN'
      : wrong || missing || noDestination ? 'MEASURED_WITH_PRODUCT_FAILURES'
      : latency.length !== reviewed ? 'MISSING_LATENCY'
      : p(.5) >= 8000 || p(.95) >= 15000 ? 'LATENCY_TARGET_MISSED'
      : 'PASS',
    failures,
  };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const input = process.argv[2];
  if (!input) throw Error('Usage: node tools/sku-roster-acceptance.mjs private-reviewed-cases.json');
  const result = evaluateRosterAcceptance(JSON.parse(readFileSync(input,'utf8')));
  console.log(JSON.stringify(result, null, 2));
  process.exitCode = result.status === 'PASS' ? 0 : 1;
}
