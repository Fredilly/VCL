import { catalogModelEvidence, compareModelReadings } from './identity-evidence.js';
import type { ObjectDescription } from './types.js';
import type { CanonicalProductIdentity } from './canonical-product-memory.js';
import type { ImageComparison } from './verification-evidence.js';
import { visualObservation, canonical, compatible } from './verification-evidence.js';
import { canonicalProductsEquivalent, isVideoLocalIdentity, normalizeIdentityText } from './canonical-product-memory.js';

export type CrossVideoReuseDecision = {
  identity: CanonicalProductIdentity | null;
  canonical_key: string | null;
  confidence: number;
  reason: 'family_candidate' | 'visual_candidate' | 'model_candidate' | 'distinctive_text_candidate' | 'visual_confirmed' | 'visual_rejected' | 'ambiguous' | 'no_candidate';
  suggestion_only?: boolean;
  visual_similarity?: number;
  visual_confidence?: number;
  equivalent_canonical_keys?: string[];
};

function words(values: Array<string | null | undefined>): string[] {
  return normalizeIdentityText(values.filter(Boolean).join(' '))
    .split(' ')
    .filter((token) => token.length >= 4);
}

function overlap(a: string[], b: string[]): { shared: number; ratio: number } {
  const left = new Set(a);
  const right = new Set(b);
  let shared = 0;
  for (const token of left) if (right.has(token)) shared += 1;
  return { shared, ratio: shared / Math.max(1, Math.min(left.size, right.size)) };
}

function objectCompatible(identity: CanonicalProductIdentity, description: ObjectDescription): boolean {
  const expected = canonical('subtype', identity.object_type) ?? normalizeIdentityText(identity.object_type);
  const actual = canonical('subtype', description.subcategory)
    ?? canonical('subtype', description.category)
    ?? normalizeIdentityText(`${description.category} ${description.subcategory}`);
  if (!expected || !actual) return false;
  if (expected === actual || actual.includes(expected) || expected.includes(actual)) return true;
  const shirtWords = ['shirt', 't shirt', 'tee', 'apparel'];
  return shirtWords.some((value) => expected.includes(value)) && shirtWords.some((value) => actual.includes(value));
}

export function crossVideoCanonicalCandidates(input: {
  description: ObjectDescription;
  identities: CanonicalProductIdentity[];
}): CrossVideoReuseDecision[] {
  const observedBrand = normalizeIdentityText(input.description.brand_candidate);
  const observedModel = normalizeIdentityText(input.description.model_candidate);
  const observedText = words([
    ...input.description.visible_text,
    ...input.description.logos_markings,
    ...input.description.search_terms,
  ]);

  return input.identities.flatMap((identity): CrossVideoReuseDecision[] => {
    if (!objectCompatible(identity, input.description)) return [];

    const expectedBrand = normalizeIdentityText(identity.brand);
    if (expectedBrand && observedBrand && expectedBrand !== observedBrand) return [];

    const expectedModel = normalizeIdentityText(identity.model);
    const modelState = catalogModelEvidence(input.description.model_candidate, identity);
    if (modelState === 'contradiction') return [];

    const expectedColor = canonical('color', identity.color);
    const observedColor = canonical('color', input.description.color);
    if (expectedColor && observedColor && expectedColor !== observedColor) return [];

    if (modelState === 'partial_agreement') {
      // A previously indexed model can itself name a family. Preserve its
      // existing verification path, but do not grant it variant authority.
      const indexed = Boolean(expectedModel && expectedModel === observedModel);
      return [{ identity, canonical_key: identity.canonical_key, confidence: 0, suggestion_only: true,
        reason: indexed ? 'model_candidate' : 'family_candidate' }];
    }
    if (expectedModel && observedModel && modelState !== 'agreement') return [];
    if (expectedModel && observedModel && expectedModel === observedModel) {
      return [{
        identity,
        canonical_key: identity.canonical_key,
        confidence: 0.95,
        reason: 'model_candidate',
      }];
    }

    const strongIdentityText = words([
      ...identity.visible_text,
      ...(identity.logos_markings ?? []),
    ]);
    const titleText = words([identity.title]);
    const strongText = overlap(strongIdentityText, observedText);
    const title = overlap(titleText, observedText);
    const strongEnough = strongText.shared >= 3 && strongText.ratio >= 0.8;
    const titleEnough = title.shared >= 3 && title.ratio >= 0.75;
    if (strongEnough || titleEnough) {
      return [{
        identity,
        canonical_key: identity.canonical_key,
        confidence: strongEnough ? 0.9 : 0.86,
        reason: 'distinctive_text_candidate',
      }];
    }
    return [];
  });
}

export function confirmCrossVideoVisual(
  candidates: CrossVideoReuseDecision[],
  comparisons: Map<string, ImageComparison>,
): CrossVideoReuseDecision {
  const confirmed: CrossVideoReuseDecision[] = [];

  for (const candidate of candidates) {
    if (!candidate.identity || !candidate.canonical_key) continue;
    const comparison = comparisons.get(candidate.canonical_key);
    if (!comparison) continue;

    const critical = ['subtype', 'color', 'sleeve', 'brand', 'model', 'material'] as const;
    let contradicted = false;
    for (const key of critical) {
      const source = comparison.source[key];
      const target = comparison.candidate[key];
      const a = visualObservation(key, source?.value);
      const b = visualObservation(key, target?.value);
      if (!a || !b || !source || !target) continue;
      const conflict = key === 'model' ? compareModelReadings(a, b) === 'contradiction' : !compatible(key, a, b);
      if (source.confidence >= 0.85 && target.confidence >= 0.85 && conflict) {
        contradicted = true;
        break;
      }
    }
    if (contradicted) continue;

    const specificDetails = (comparison.matching_details ?? [])
      .filter((detail) => words([detail]).length >= 2);

    if (comparison.similarity < 0.94 || comparison.confidence < 0.94 || specificDetails.length < 1) continue;

    const modelState = compareModelReadings(comparison.source.model?.value, comparison.candidate.model?.value);
    const limited = candidate.suggestion_only || candidate.reason === 'family_candidate' || candidate.reason === 'visual_candidate'
      || modelState === 'partial_agreement'
      || (modelState === 'unknown' && Boolean(comparison.source.model?.value && comparison.candidate.model?.value));
    confirmed.push({
      ...candidate,
      ...(limited ? { suggestion_only: true } : {}),
      confidence: Math.min(0.99, Math.max(candidate.confidence, comparison.similarity)),
      reason: 'visual_confirmed',
      visual_similarity: comparison.similarity,
      visual_confidence: comparison.confidence,
    });
  }

  if (confirmed.length === 1) return confirmed[0];
  if (confirmed.length > 1) {
    const identities = confirmed
      .map((candidate) => candidate.identity)
      .filter((identity): identity is CanonicalProductIdentity => Boolean(identity));
    const equivalent = identities.length === confirmed.length
      && identities.every((identity, index) =>
        index === 0 || canonicalProductsEquivalent(identities[0]!, identity));
    if (equivalent) {
      const winner = [...confirmed]
        .sort((a, b) => String(a.canonical_key).localeCompare(String(b.canonical_key)))[0]!;
      const merchantRefs = confirmed.flatMap((candidate) => candidate.identity?.merchant_refs ?? []);
      const seenOffers = new Set<string>();
      const mergedRefs = merchantRefs.filter((ref) => {
        const offerKey = ref.offer_key ?? `${ref.source ?? ''}:${ref.item_id ?? ref.destination}`;
        if (seenOffers.has(offerKey)) return false;
        seenOffers.add(offerKey);
        return true;
      });
      return {
        ...winner,
        ...(confirmed.some(row => row.suggestion_only) ? { suggestion_only: true } : {}),
        identity: winner.identity ? { ...winner.identity, merchant_refs: mergedRefs.slice(0, 25) } : null,
        reason: 'visual_confirmed',
        equivalent_canonical_keys: confirmed
          .map((candidate) => candidate.canonical_key)
          .filter((key): key is string => Boolean(key)),
      };
    }
    return { identity: null, canonical_key: null, confidence: 0, reason: 'ambiguous' };
  }
  return { identity: null, canonical_key: null, confidence: 0, reason: candidates.length ? 'visual_rejected' : 'no_candidate' };
}


// Distance orders the comparison queue only. It cannot establish identity.
export function visualShortlist(ranked: CanonicalProductIdentity[], excluded: Set<string>): CrossVideoReuseDecision[] {
  const seen = new Set(excluded);
  const rows: CrossVideoReuseDecision[] = [];
  for (const identity of ranked.slice(0, 24)) {
    if (!identity.canonical_key || seen.has(identity.canonical_key) || isVideoLocalIdentity(identity)
      || identity.provenance !== 'admin_verified' || identity.relationship !== 'EXACT') continue;
    seen.add(identity.canonical_key);
    rows.push({ identity, canonical_key: identity.canonical_key, confidence: 0, reason: 'visual_candidate' });
    if (rows.length === 3) break;
  }
  return rows;
}

export function catalogConflict(description: ObjectDescription, identity: CanonicalProductIdentity): boolean {
  for (const field of ['brand', 'model', 'color'] as const) {
    const raw = field === 'color' ? description.color : description[field === 'brand' ? 'brand_candidate' : 'model_candidate'];
    const observed = canonical(field, raw);
    const known = canonical(field, identity[field]);
    if (field === 'model') {
      if (catalogModelEvidence(raw, identity) === 'contradiction') return true;
    } else if (observed && known && observed !== known) return true;
  }
  return false;
}
