/**
 * Testing profiles. These are test-run configuration only; they never change the
 * deployed Worker, its wrangler vars or the production model.
 *
 * MOCK      recorded comparisons and fixtures; no network, no inference
 * CHEAP     live integration testing on the cheapest credible vision models,
 *           tried in order until one answers
 * REFERENCE the current validated production model; required for Golden and any
 *           recognition-quality promotion
 */
export const PROFILES = {
  MOCK: {
    live: false,
    vision: null,
    note: 'Recorded responses and deterministic fixtures. Default for engineering and regression tests.',
  },
  CHEAP: {
    live: true,
    // Cloudflare included capacity first, then the cheapest hosted vision models.
    order: [
      { provider: 'cloudflare', model: '@cf/meta/llama-3.2-11b-vision-instruct' },
      { provider: 'gemini', model: 'gemini-2.5-flash-lite' },
      { provider: 'openrouter', model: 'qwen/qwen3.7-flash' },
      { provider: 'openrouter', model: 'openai/gpt-5-nano' },
    ],
    note: 'Transport and integration only. Never a promotion source.',
  },
  REFERENCE: {
    live: true,
    order: [{ provider: 'openrouter', model: 'google/gemini-3.5-flash-lite' }],
    note: 'Current validated production model. Golden and recognition promotion use this.',
  },
};

/** Prices in USD per million tokens, the public list price at the time of writing. */
export const PRICES = {
  'google/gemini-3.5-flash-lite': { input: 0.30, output: 2.50 },
  'google/gemini-2.5-flash-lite': { input: 0.10, output: 0.40 },
  'qwen/qwen3.7-flash': { input: 0.03, output: 0.13 },
  'openai/gpt-5-nano': { input: 0.025, output: 0.20 },
};

export function resolveProfile(name = process.env.SCOOP_TEST_PROFILE ?? 'MOCK') {
  const profile = PROFILES[String(name).toUpperCase()];
  if (!profile) throw new Error(`Unknown test profile: ${name}. Use MOCK, CHEAP or REFERENCE.`);
  return profile;
}

/** Refuse a live profile without the credential its first candidate needs. */
export function requireCredentials(profile, env = process.env) {
  if (!profile.live) return [];
  const missing = [];
  for (const candidate of profile.order) {
    if (candidate.provider === 'gemini' && !env.GEMINI_API_KEY) missing.push('GEMINI_API_KEY');
    if (candidate.provider === 'openrouter' && !env.OPENROUTER_API_KEY) missing.push('OPENROUTER_API_KEY');
  }
  return missing;
}

/** Workers AI's included capacity is not exposed by the binding. Never run the
 * Cloudflare candidate on an assumption: require an explicit confirmation and a
 * positive remaining-neuron count supplied by the account owner. */
export function cloudflareCapacity(env = process.env) {
  if (env.CLOUDFLARE_AI_FREE_CAPACITY_CONFIRMED !== 'true') {
    return { allowed: false, reason: 'included_capacity_unverified' };
  }
  const remaining = Number(env.CLOUDFLARE_AI_NEURONS_REMAINING ?? NaN);
  if (!Number.isFinite(remaining) || remaining <= 0) return { allowed: false, reason: 'no_included_capacity' };
  return { allowed: true, remaining };
}

export function estimateCostUsd(model, promptTokens, completionTokens) {
  const price = PRICES[model];
  if (!price) return null;
  return (promptTokens / 1e6) * price.input + (completionTokens / 1e6) * price.output;
}
