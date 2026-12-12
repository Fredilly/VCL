import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { ALPHA_VERIFIED_PRODUCT_SEEDS } from '../apps/api/dist/src/alpha-verified-product-seeds.js';
import { validateChaosManifest, validateChaosPrediction } from '../tests/benchmark/roster-outliers/chaos.mjs';
import { evaluateRosterAcceptance } from './sku-roster-acceptance.mjs';

const golden = JSON.parse(readFileSync(new URL('../tests/golden/cases.json', import.meta.url)));
const known = new Set([...ALPHA_VERIFIED_PRODUCT_SEEDS.map(x => x.content_ref),
  ...golden.cases.map(c => new URL(c.url_at_time).pathname.slice(1))]);
const hash = data => createHash('sha256').update(data).digest('hex');
const valid = n => Number.isFinite(n) && n >= 0;
function index(rows, keys) {
  const map = new Map(rows.map(row => [row.id, row]));
  if (map.size !== rows.length || map.size !== keys.size || [...keys.keys()].some(k => !map.has(k)))
    throw Error('Duplicate, missing or unmatched observations');
  return map;
}

// Private labels never go to the resolver. Each observation represents the top
// roster result, including explicit NONE when only open-world offers remain.
export function compareCreators(bytes, cold, warm) {
  const manifest = JSON.parse(bytes);
  validateChaosManifest(manifest);
  const split = name => manifest.cases.filter(c => c.split === name);
  const dev = split('development'), held = split('holdout');
  if (!dev.length || !held.length) throw Error('Both splits required');
  const creators = new Set(), videos = new Map(), frames = new Set();
  for (const c of [...dev,...held]) {
    for (const key of [c.creator_id,c.video_id,c.id,c.source_group,c.catalog_id])
      if (typeof key !== 'string' || !key.trim() || key !== key.trim()) throw Error('Canonical IDs required');
    if (c.split === 'development') {
      creators.add(c.creator_id);
      for (const f of c.input.frames) frames.add(f.sha256);
      continue;
    }
    if (known.has(c.video_id) || dev.some(d => d.video_id === c.video_id) || creators.has(c.creator_id)
        || c.input.frames.some(f => frames.has(f.sha256))) throw Error('Development leakage');
    const cases = videos.get(c.video_id) ?? [];
    if (cases.length && cases[0].creator_id !== c.creator_id) throw Error('Inconsistent creator');
    cases.push(c);
    videos.set(c.video_id,cases);
  }
  const digest = hash(bytes);
  const ids = new Set(held.map(c => c.id));
  function measure(run, mode) {
    if (run.manifest_sha256 !== digest || run.mode !== mode) throw Error('Wrong cohort or mode');
    const inputs = index(run.videos,videos);
    const results = index(run.cases,ids);
    const blockers = [];
    const rows = [];
    let spend = 0, hits = 0, verified = 0, priced = true;
    for (const [id,cases] of videos) {
      const v = inputs.get(id);
      const catalog = manifest.catalogs?.[id];
      if (!Array.isArray(catalog) || !catalog.length || new Set(catalog).size !== catalog.length ||
          catalog.some(k => typeof k !== 'string' || !k.trim()) ||
          cases.some(c => c.roster.some(r => !catalog.includes(r.canonical_key)))) throw Error('Missing frozen catalog');
      const usable = new Set(v.reviewed_reference_keys);
      if (!Array.isArray(v.reviewed_reference_keys) || usable.size !== v.reviewed_reference_keys.length ||
          [...usable].some(k => !catalog.includes(k))) throw Error('Invalid reviewed references');
      if (!valid(v.onboarding_cost_usd)) priced = false;
      else spend += v.onboarding_cost_usd;
      const coverage = usable.size/catalog.length;
      const score = evaluateRosterAcceptance({cases:cases.map(c => {
        const r = results.get(c.id);
        validateChaosPrediction(r,c.roster);
        if (!valid(r.cost_usd)) priced = false;
        else spend += r.cost_usd;
        if (typeof r.verified_memory_hit !== 'boolean') throw Error('Missing reuse trace');
        if (r.verified_memory_hit && mode === 'cold') throw Error('Contaminated cold run');
        const abstain = ['NONE','UNKNOWN'].includes(r.predicted_class);
        const canonical = abstain ? null : r.predicted_class;
        if (r.status === 'OK' && c.truth === 'IN_ROSTER' && canonical === c.expected_class &&
            ['SIMILAR','EXACT'].includes(r.result_class) && r.verified_keys.includes(canonical)) {
          verified++;
          if (r.verified_memory_hit) hits++;
        }
        return {id:c.id,truth:c.truth,reviewed_by:c.reviewed_by,true_sku:c.expected_class,
          result:{...r,canonical_sku:canonical,class:r.result_class ?? r.predicted_class}};
      })});
      if (score.status !== 'PASS' || !valid(v.onboarding_ms) || v.onboarding_ms >= 900000 ||
          v.product_specific_changes !== 0 || coverage < .90 || !score.ambiguous) blockers.push(id);
      rows.push({id,coverage,onboarding_ms:v.onboarding_ms,score});
    }
    return {rows,blockers,hits,verified,spend_usd:priced?spend:null,
      cost_per_verified_correct_usd:priced && verified ? spend/verified : null};
  }
  const baseline = measure(cold,'cold');
  if (!warm) return {manifest_sha256:digest,baseline,reasons:['BASELINE_ONLY'],objectives_met:false};
  const reuse = measure(warm,'reuse');
  const reasons = [];
  if (new Set(held.map(c => c.creator_id)).size < 3 || new Set(held.map(c => c.category)).size < 2)
    reasons.push('INSUFFICIENT_CREATORS_OR_CATEGORIES');
  if (baseline.blockers.length || reuse.blockers.length) reasons.push('VIDEO_GATE');
  if (baseline.hits || !reuse.hits || reuse.verified < baseline.verified ||
      !valid(baseline.cost_per_verified_correct_usd) || !valid(reuse.cost_per_verified_correct_usd) ||
      reuse.cost_per_verified_correct_usd >= baseline.cost_per_verified_correct_usd)
    reasons.push('SAVINGS_UNPROVEN');
  return {manifest_sha256:digest,baseline,reuse,reasons,objectives_met:!reasons.length};
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [labels,cold,warm,out] = process.argv.slice(2);
  if (!out) throw Error('Expected private-manifest.json cold.json reuse.json NEW-report.json');
  const report = compareCreators(readFileSync(labels),JSON.parse(readFileSync(cold)),warm === '-' ? null : JSON.parse(readFileSync(warm)));
  writeFileSync(out,JSON.stringify(report,null,2)+'\n',{flag:'wx',mode:0o600});
  if (!report.objectives_met) process.exitCode = 1;
}
