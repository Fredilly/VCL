/**
 * A replay fixture is a captured click reduced to normalised evidence: request
 * description and context, the normalised response, and per-click cost/latency.
 * It must be sufficient to re-run response assembly without inference, and it must
 * never contain frames, keys or headers.
 */
const FORBIDDEN = ['source_image', 'authorization', 'x-scoop-install-id', 'api_key', 'apiKey', 'cookie'];

export function validateReplayFixture(fixture) {
  const problems = [];
  if (!fixture || typeof fixture !== 'object') return { ok: false, problems: ['fixture is not an object'] };
  const { request, response } = fixture;
  if (!request || typeof request !== 'object') problems.push('missing request');
  if (!response || typeof response !== 'object') problems.push('missing response');
  if (request?.description == null) problems.push('request.description missing: the resolver needs the click evidence');
  if (request?.context == null) problems.push('request.context missing: content_ref/timestamp scope the roster');
  if (request?.has_source_image !== true) problems.push('request.has_source_image must record that a crop was used');
  const products = Array.isArray(response?.products) ? response.products : null;
  if (!products) problems.push('response.products missing');
  const scores = response?.verification?.top_scores;
  if (!Array.isArray(scores)) problems.push('response.verification.top_scores missing');
  else {
    for (const [index, score] of scores.entries()) {
      if (!score || typeof score.k !== 'string' || !score.k.length) problems.push(`top_scores[${index}].k missing: scores cannot be attributed to a SKU`);
      if (!Number.isFinite(score.s) || !Number.isFinite(score.c)) problems.push(`top_scores[${index}] needs numeric s and c`);
    }
  }
  const serialised = JSON.stringify(fixture).toLowerCase();
  for (const key of FORBIDDEN) {
    if (serialised.includes(`"${key.toLowerCase()}"`)) problems.push(`fixture contains forbidden field: ${key}`);
  }
  if (/(data:image\/|base64,)/i.test(serialised)) problems.push('fixture contains image bytes');
  return { ok: problems.length === 0, problems };
}
