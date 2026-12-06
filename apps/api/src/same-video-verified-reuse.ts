import type { ObjectDescription } from './types.js';
import type { CanonicalProductIdentity } from './canonical-product-memory.js';
import type { VerifiedProductMapping } from './verified-product-mapping.js';
import { normalizeIdentityText } from './canonical-product-memory.js';
import { canonical, colorToken, compatible, phrase, type ImageComparison } from './verification-evidence.js';

export type SameVideoReuseReason =
  | 'model_exact'
  | 'distinctive_text_exact'
  | 'fingerprint_candidate'
  | 'brand_conflict'
  | 'model_conflict'
  | 'color_conflict'
  | 'object_mismatch'
  | 'weak_evidence'
  | 'ambiguous'
  | 'visual_confirmed'
  | 'visual_rejected'
  | 'visual_unavailable'
  | 'incomplete_comparison'
  | 'head_to_head_required'
  | 'roster_exceeds_visual_budget'
  | 'verified_evidence_reuse'
  | 'no_candidate';

export type SameVideoReuseDecision = {
  mapping: VerifiedProductMapping | null;
  canonical_key: string | null;
  confidence: number;
  reason: SameVideoReuseReason;
  requires_visual?: boolean;
  visual_similarity?: number;
  visual_confidence?: number;
  /**
   * Reason 'head_to_head_required': the roster was fully examined and exactly
   * one candidate passed the strict visual check, but not every rejection was
   * itself high-confidence. That candidate is held here, NOT in `mapping`, so a
   * caller that never runs the head-to-head round has no match to act on.
   * It becomes an Exact only through confirmHeadToHead.
   */
  front_runner?: { mapping: VerifiedProductMapping; canonical_key: string; visual_similarity: number; visual_confidence: number };
  /** Rivals for that round. Canonical keys, closest first. */
  head_to_head_rivals?: string[];
  /** Roster candidates that stayed too close to call. Canonical keys, closest first. */
  rival_keys?: string[];
};

/**
 * How far below the winner every other roster candidate must score before the
 * winner can stand alone. Verifier scores come in steps of about 0.05, so this
 * is three steps: a rival one or two steps away is "too close to call".
 */
export const ROSTER_RIVAL_MARGIN = 0.15;
/** A rival exactly one margin below the winner is clear of it (scores are decimal steps; compare in hundredths). */
const withinRivalMargin = (rival: number, winner: number) => Math.round(rival * 100) > Math.round(winner * 100) - Math.round(ROSTER_RIVAL_MARGIN * 100);
/** Rivals taken into the head-to-head round with the winner. */
export const HEAD_TO_HEAD_RIVALS = 3;

const genericTokens = new Set([
  'black', 'white', 'shirt', 'shirts', 'tshirt', 'shirt', 'tee', 'tees', 'top', 'apparel',
  'short', 'long', 'sleeve', 'sleeves', 'oversized', 'cotton', 'graphic', 'design', 'printed',
  'print', 'embossed', 'unisex', 'men', 'women', 'adult', 'style', 'fashion', 'casual',
]);

function words(values: Array<string | null | undefined>): string[] {
  return normalizeIdentityText(values.filter(Boolean).join(' '))
    .split(' ')
    .filter((token) => token.length >= 3);
}

function distinctiveWords(values: Array<string | null | undefined>): string[] {
  return words(values).filter((token) => token.length >= 4 && !genericTokens.has(token));
}

function overlap(a: string[], b: string[]): { shared: number; ratio: number } {
  const left = new Set(a);
  const right = new Set(b);
  let shared = 0;
  for (const token of left) if (right.has(token)) shared += 1;
  const denominator = Math.max(1, Math.min(left.size, right.size));
  return { shared, ratio: shared / denominator };
}

function listOverlap(a: string[] | undefined, b: string[] | undefined): { shared: number; ratio: number } {
  return overlap(distinctiveWords(a ?? []), distinctiveWords(b ?? []));
}

function objectCompatible(identity: CanonicalProductIdentity, description: ObjectDescription): boolean {
  const expected = canonical('subtype', identity.object_type) ?? normalizeIdentityText(identity.object_type);
  const actual = canonical('subtype', description.subcategory) ?? canonical('subtype', description.category)
    ?? normalizeIdentityText(`${description.category} ${description.subcategory}`);
  if (!expected || !actual) return false;
  if (expected === actual || actual.includes(expected) || expected.includes(actual)) return true;
  const shirtWords = ['shirt', 't shirt', 'tee', 'apparel'];
  return shirtWords.some((value) => expected.includes(value)) && shirtWords.some((value) => actual.includes(value));
}

function sameColor(identity: CanonicalProductIdentity, description: ObjectDescription): boolean | null {
  const expected = canonical('color', identity.color);
  const actual = canonical('color', description.color);
  if (!expected || !actual) return null;
  return expected === actual;
}

function candidateSignals(identity: CanonicalProductIdentity, description: ObjectDescription) {
  const storedIdentityWords = distinctiveWords([
    ...identity.visible_text,
    ...(identity.logos_markings ?? []),
    identity.title,
  ]);
  const observedIdentityWords = distinctiveWords([
    ...description.visible_text,
    ...description.logos_markings,
    ...description.search_terms,
  ]);
  const identityOverlap = overlap(storedIdentityWords, observedIdentityWords);
  const visibleOverlap = overlap(distinctiveWords(identity.visible_text), distinctiveWords(description.visible_text));
  const markingOverlap = listOverlap(identity.logos_markings, description.logos_markings);
  const featureOverlap = listOverlap(identity.distinctive_features, description.distinctive_features);
  const shapeOverlap = listOverlap(identity.shape_silhouette, description.shape_silhouette);
  const styleOverlap = listOverlap(identity.style_attributes, description.style_attributes);
  const color = sameColor(identity, description);

  const secondarySignals = [
    color === true,
    markingOverlap.shared >= 1 && markingOverlap.ratio >= 0.5,
    featureOverlap.shared >= 1 && featureOverlap.ratio >= 0.5,
    shapeOverlap.shared >= 1 && shapeOverlap.ratio >= 0.5,
    styleOverlap.shared >= 1 && styleOverlap.ratio >= 0.5,
  ].filter(Boolean).length;

  const exactVisiblePhrase = Boolean(
    normalizeIdentityText(identity.visible_text.join(' '))
    && normalizeIdentityText(identity.visible_text.join(' ')) === normalizeIdentityText(description.visible_text.join(' ')),
  );

  return { identityOverlap, visibleOverlap, markingOverlap, featureOverlap, shapeOverlap, styleOverlap, color, secondarySignals, exactVisiblePhrase };
}

export function chooseSameVideoVerifiedReuse(input: {
  description: ObjectDescription;
  candidates: Array<{ mapping: VerifiedProductMapping; identity: CanonicalProductIdentity }>;
}): SameVideoReuseDecision {
  const matches: SameVideoReuseDecision[] = [];
  let strongestMiss: SameVideoReuseDecision = { mapping: null, canonical_key: null, confidence: 0, reason: 'no_candidate' };

  for (const candidate of input.candidates) {
    const { mapping, identity } = candidate;
    if (!mapping.canonical_key || mapping.canonical_key !== identity.canonical_key) continue;
    if (!objectCompatible(identity, input.description)) {
      if (strongestMiss.reason === 'no_candidate') strongestMiss = { mapping: null, canonical_key: null, confidence: 0, reason: 'object_mismatch' };
      continue;
    }

    const expectedBrand = normalizeIdentityText(identity.brand);
    const observedBrand = normalizeIdentityText(input.description.brand_candidate);
    if (expectedBrand && observedBrand && expectedBrand !== observedBrand) {
      strongestMiss = { mapping: null, canonical_key: null, confidence: 0, reason: 'brand_conflict' };
      continue;
    }

    const expectedModel = normalizeIdentityText(identity.model);
    const observedModel = normalizeIdentityText(input.description.model_candidate);
    if (expectedModel && observedModel && expectedModel !== observedModel) {
      strongestMiss = { mapping: null, canonical_key: null, confidence: 0, reason: 'model_conflict' };
      continue;
    }

    const color = sameColor(identity, input.description);
    if (color === false) {
      strongestMiss = { mapping: null, canonical_key: null, confidence: 0, reason: 'color_conflict' };
      continue;
    }

    if (expectedModel && observedModel && expectedModel === observedModel) {
      matches.push({ mapping, canonical_key: identity.canonical_key, confidence: 1, reason: 'model_exact', requires_visual: false });
      continue;
    }

    const signals = candidateSignals(identity, input.description);
    const strongText = signals.exactVisiblePhrase
      || (signals.visibleOverlap.shared >= 3 && signals.visibleOverlap.ratio >= 0.75)
      || (signals.identityOverlap.shared >= 4 && signals.identityOverlap.ratio >= 0.65);
    const partialIdentity = signals.identityOverlap.shared >= 1 && signals.secondarySignals >= 3;
    const structuralCandidate = signals.identityOverlap.shared === 0
      && signals.color === true
      && signals.secondarySignals >= 2;

    if (strongText || partialIdentity || structuralCandidate) {
      const confidence = strongText ? 0.9 : partialIdentity ? 0.82 : 0.72;
      matches.push({
        mapping,
        canonical_key: identity.canonical_key,
        confidence,
        reason: 'fingerprint_candidate',
        requires_visual: true,
      });
      continue;
    }

    if (strongestMiss.reason === 'no_candidate' || strongestMiss.reason === 'object_mismatch') {
      strongestMiss = { mapping: null, canonical_key: null, confidence: 0.2, reason: 'weak_evidence' };
    }
  }

  const uniqueKeys = new Set(matches.map((match) => match.canonical_key));
  if (uniqueKeys.size > 1) return { mapping: null, canonical_key: null, confidence: 0, reason: 'ambiguous' };
  return matches.sort((a, b) => b.confidence - a.confidence)[0] ?? strongestMiss;
}


/** A model reference that is a code (M46197, II5381-417), as opposed to a name (Speedy 25). */
// Readings arrive normalised ("fp 1977706", "ii5381 417"): a code has digits and no real word in it.
const modelCode = (value: string) => /\d/.test(value) && !value.split(' ').some(token => /^\p{L}{3,}$/u.test(token));

/**
 * Do two model readings name different products?
 *
 * The verifier reports a model as free text: the roster's own wording for the
 * candidate ("Side Trunk PM") and whatever it could read for the click ("Side
 * Trunk"). Comparing those for string equality called every difference in
 * naming detail a contradiction, and vetoed the correct candidate on most
 * clicks. They contradict only when they cannot be the same thing:
 * - two names where neither is a whole-word part of the other
 *   ("Side Trunk" vs "Side Trunk PM" agree; "PM" vs "MM", "Speedy 25" vs
 *   "Speedy 30", "Neverfull" vs "CarryAll" do not);
 * - two codes that differ.
 * A code and a name are different kinds of reference and say nothing about
 * each other. This only ever removes a veto; it never counts as agreement.
 */
export function modelNamesContradict(a: string, b: string): boolean {
  if (a === b) return false;
  const [codeA, codeB] = [modelCode(a), modelCode(b)];
  if (codeA !== codeB) return false;
  if (codeA) return true;
  if (phrase(a, b) || phrase(b, a)) return false;
  // One name written inside the other is the same model described more fully:
  // "Noe" and "NeoNoe", "Speedy" and "Speedy Bandouliere 25". A contradiction
  // needs two different models, not a short and a long name for one.
  const [short, long] = [normalizeModelName(a), normalizeModelName(b)].sort((x, y) => x.length - y.length);
  return !(short.length >= 3 && long.includes(short));
}

function normalizeModelName(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]/g, '');
}

const CRITICAL_ATTRIBUTES = ['subtype', 'color', 'sleeve', 'brand', 'model', 'material'] as const;

/**
 * The first identity attribute on which firm readings of the click and of the
 * candidate disagree, or null. Material is variant identity evidence, not
 * merely commercial metadata: an independently observed contradiction vetoes
 * an Exact even when overall similarity looks convincing.
 */
export function criticalContradictionKey(comparison: ImageComparison): (typeof CRITICAL_ATTRIBUTES)[number] | null {
  for (const key of CRITICAL_ATTRIBUTES) {
    const source = comparison.source[key];
    const candidate = comparison.candidate[key];
    const a = canonical(key, source?.value);
    const b = canonical(key, candidate?.value);
    if (!a || !b || !source || !candidate) continue;
    if (source.confidence < 0.8 || candidate.confidence < 0.8) continue;
    if (key === 'model' ? modelNamesContradict(a, b) : !compatible(key, a, b)) return key;
  }
  return null;
}

export function confirmSameVideoVisual(
  decision: SameVideoReuseDecision,
  comparison: ImageComparison | null | undefined,
): SameVideoReuseDecision {
  if (!decision.mapping || !decision.requires_visual) return decision;
  if (!comparison || ![comparison.similarity, comparison.confidence].every(value => Number.isFinite(value) && value >= 0 && value <= 1)) {
    return { ...decision, mapping: null, canonical_key: null, confidence: 0, reason: 'visual_unavailable' };
  }

  if (criticalContradictionKey(comparison)) {
    return {
      ...decision,
      mapping: null,
      canonical_key: null,
      confidence: 0,
      reason: 'visual_rejected',
      visual_similarity: comparison.similarity,
      visual_confidence: comparison.confidence,
    };
  }

  const specificDetails = (comparison.matching_details ?? []).filter((detail) => {
    const useful = distinctiveWords([detail]);
    return useful.length >= 2;
  });

  if (comparison.confidence < 0.90 || comparison.similarity < 0.90 || specificDetails.length < 1) {
    return {
      ...decision,
      mapping: null,
      canonical_key: null,
      confidence: 0,
      reason: 'visual_rejected',
      visual_similarity: comparison.similarity,
      visual_confidence: comparison.confidence,
    };
  }

  return {
    ...decision,
    confidence: Math.min(0.99, Math.max(decision.confidence, comparison.similarity)),
    reason: 'visual_confirmed',
    requires_visual: false,
    visual_similarity: comparison.similarity,
    visual_confidence: comparison.confidence,
  };
}


/**
 * Why one comparison did or did not pass the strict visual check, as a fixed
 * code. Diagnostics only (benchmark replays); it decides nothing.
 */
export function strictVisualOutcome(comparison: ImageComparison | null | undefined): string {
  if (!comparison || ![comparison.similarity, comparison.confidence].every(value => Number.isFinite(value) && value >= 0 && value <= 1)) return 'no_comparison';
  const contradiction = criticalContradictionKey(comparison);
  if (contradiction) return `contradiction_${contradiction}`;
  if (comparison.similarity < 0.90) return 'below_similarity';
  if (comparison.confidence < 0.90) return 'below_confidence';
  if (!(comparison.matching_details ?? []).some(detail => distinctiveWords([detail]).length >= 2)) return 'no_specific_detail';
  return 'confirmed';
}

export type SameVideoCanonicalCandidate = {
  mapping: VerifiedProductMapping;
  identity: CanonicalProductIdentity;
};

function mergeUnique(values: Array<string | null | undefined>, maxItems = 24): string[] {
  return [...new Set(values.map((value) => value?.trim()).filter((value): value is string => Boolean(value)))].slice(0, maxItems);
}

export function identityWithTrustedVpmObservations(
  identity: CanonicalProductIdentity,
  mapping: VerifiedProductMapping,
): CanonicalProductIdentity {
  const observations = mapping.trusted_observations ?? [];
  if (!observations.length) return identity;
  return {
    ...identity,
    visible_text: mergeUnique([...(identity.visible_text ?? []), ...observations.flatMap((o) => o.visible_text ?? [])]),
    logos_markings: mergeUnique([...(identity.logos_markings ?? []), ...observations.flatMap((o) => o.logos_markings ?? [])]),
    distinctive_features: mergeUnique([...(identity.distinctive_features ?? []), ...observations.flatMap((o) => o.distinctive_features ?? [])]),
    shape_silhouette: mergeUnique([...(identity.shape_silhouette ?? []), ...observations.flatMap((o) => o.shape_silhouette ?? [])]),
    style_attributes: mergeUnique([...(identity.style_attributes ?? []), ...observations.flatMap((o) => o.style_attributes ?? [])]),
  };
}

function objectFamily(value: string | null | undefined): string {
  const normalized = normalizeIdentityText(value);
  if (!normalized) return '';
  const families: Array<[string, string[]]> = [
    ['bag', ['bag', 'handbag', 'shoulder bag', 'crossbody', 'purse', 'tote', 'clutch', 'satchel']],
    ['shoe', ['shoe', 'shoes', 'sneaker', 'sneakers', 'trainer', 'trainers', 'boot', 'boots', 'loafer', 'loafers']],
    ['shirt', ['shirt', 't shirt', 'tee', 'top', 'apparel']],
    ['outerwear', ['jacket', 'coat', 'blazer', 'outerwear']],
    ['watch', ['watch', 'wristwatch', 'timepiece']],
    ['eyewear', ['glasses', 'sunglasses', 'eyewear', 'frames']],
    ['fragrance', ['fragrance', 'perfume', 'cologne', 'eau de parfum', 'eau de toilette']],
  ];
  for (const [family, values] of families) {
    if (values.some((candidate) => normalized === candidate || normalized.includes(candidate))) return family;
  }
  return normalized;
}

function vpmTrackCompatible(identity: CanonicalProductIdentity, description: ObjectDescription): boolean {
  const expectedBrand = normalizeIdentityText(identity.brand);
  const observedBrand = normalizeIdentityText(description.brand_candidate);
  if (expectedBrand && observedBrand && expectedBrand !== observedBrand) return false;

  const expectedFamily = objectFamily(identity.object_type);
  const observedFamily = objectFamily(description.subcategory || description.category);
  if (expectedFamily && observedFamily && expectedFamily !== observedFamily) return false;

  return true;
}

/**
 * Order a chaotic roster by retrieval evidence without changing identity truth.
 *
 * This is candidate retrieval only. No score here can produce EXACT. The normal
 * multimodal verifier still decides whether a candidate is Exact, Similar, Related,
 * or rejected. Stable canonical-key tie breaking makes results independent of the
 * partner's input order.
 */
export function rankSameVideoRosterCandidates(input: {
  description: ObjectDescription;
  candidates: SameVideoCanonicalCandidate[];
}): SameVideoCanonicalCandidate[] {
  const observedBrand = normalizeIdentityText(input.description.brand_candidate);
  const observedFamily = objectFamily(input.description.subcategory || input.description.category);
  const groundedContext = (input.description.evidence_confidence?.contextual_text ?? 0) >= 0.8
    ? (input.description.contextual_text ?? [])
    : [];
  const retrievalWords = distinctiveWords([
    input.description.model_candidate,
    ...input.description.visible_text,
    ...groundedContext,
    ...input.description.logos_markings,
    ...input.description.distinctive_features,
    ...input.description.style_attributes,
    ...input.description.shape_silhouette,
    ...input.description.search_terms,
  ]);

  return input.candidates
    .map((candidate) => {
      const { identity } = candidate;
      let score = 0;
      const candidateBrand = normalizeIdentityText(identity.brand);
      const candidateFamily = objectFamily(identity.object_type);

      if (observedBrand && candidateBrand) score += observedBrand === candidateBrand ? 40 : -500;
      if (observedFamily && candidateFamily) score += observedFamily === candidateFamily ? 45 : -500;

      const signals = candidateSignals(identity, input.description);
      score += Math.min(signals.identityOverlap.shared, 6) * 12;
      score += signals.secondarySignals * 8;
      if (signals.color === true) score += 16;
      else if (signals.color === false) score -= 8;

      const familyWords = distinctiveWords([identity.family, identity.model, identity.title]);
      const familyOverlap = overlap(familyWords, retrievalWords);
      score += Math.min(familyOverlap.shared, 6) * 10;
      if (familyOverlap.shared >= 2 && familyOverlap.ratio >= 0.5) score += 20;

      const observedModel = normalizeIdentityText(input.description.model_candidate);
      const candidateModel = normalizeIdentityText(identity.model);
      if (observedModel && candidateModel && observedModel === candidateModel) score += 60;

      const variant = normalizeIdentityText(identity.variant_id);
      const readable = normalizeIdentityText([
        ...input.description.visible_text,
        ...groundedContext,
      ].join(' '));
      if (variant && readable.includes(variant)) score += 100;

      return { candidate, score };
    })
    .sort((a, b) => b.score - a.score
      || a.candidate.identity.canonical_key.localeCompare(b.candidate.identity.canonical_key))
    .map(({ candidate }) => candidate);
}

export function verifiedProductMemoryCandidates(input: {
  description: ObjectDescription;
  candidates: SameVideoCanonicalCandidate[];
}): SameVideoCanonicalCandidate[] {
  // Explicit Product Memory tracks belong to this video, so later frames should not
  // be discarded because the vision description drifted on color/model/subtype.
  // Keep only clear brand/object-family contradictions here; the existing strict
  // visual verifier remains authoritative for Exact.
  const unique = new Map<string, SameVideoCanonicalCandidate>();
  for (const candidate of input.candidates) {
    const { mapping, identity } = candidate;
    if (!mapping.canonical_key || mapping.canonical_key !== identity.canonical_key) continue;
    if (!mapping.track_id || mapping.track_id !== identity.canonical_key) continue;
    if (!vpmTrackCompatible(identity, input.description)) continue;
    if (!unique.has(identity.canonical_key)) unique.set(identity.canonical_key, candidate);
  }
  return [...unique.values()];
}

/**
 * Most roster candidates one click can compare. The platform allows 50
 * subrequests per invocation and the resolver needs about eight for retrieval,
 * offers and the head-to-head round. Worst case is: one image attempt per
 * candidate, up to eight fallback attempts when a primary image is dead (32
 * attempts total, capped in candidate-images), four model calls for 24
 * candidates, and three redirect hops — 47, inside the limit. A larger roster
 * cannot be covered honestly and abstains (`roster_exceeds_visual_budget`).
 */
export const ROSTER_VISUAL_CANDIDATE_LIMIT = 24;

/**
 * One roster row per variant of one product family (Side Trunk, Neverfull, ...).
 * Variants of a family are siblings that genuinely compete for the same click;
 * rows from different families almost never do. Retrieval uses this grouping to
 * spend a bounded comparison budget on breadth first, so a cut costs siblings of
 * a family already seen rather than an entire family nobody looked at.
 */
/** Trim a shortlist to a ceiling without splitting a family. Ranking rows by family
 * score gives every variant of a family the same score, so a plain cut lands between
 * variants and silently drops the one the crop shows. Whole families are kept until
 * the ceiling is reached; families that do not fit are dropped whole. */
export function keepFamiliesWhole<T>(rows: T[], limit: number, familyOf: (row: T) => string, scoreOf: (row: T) => number): T[] {
  const groups = new Map<string, T[]>();
  for (const row of rows) {
    const key = familyOf(row);
    const list = groups.get(key) ?? [];
    list.push(row);
    groups.set(key, list);
  }
  const ordered = [...groups.values()].sort((a, b) => Math.max(...b.map(scoreOf)) - Math.max(...a.map(scoreOf)));
  const kept: T[] = [];
  for (const group of ordered) {
    if (group.length > limit) continue;
    if (kept.length && kept.length + group.length > limit) continue;
    kept.push(...group);
  }
  return kept.length ? kept : [...rows].sort((a, b) => scoreOf(b) - scoreOf(a)).slice(0, limit);
}

export function rosterFamilyKey(identity: CanonicalProductIdentity): string {
  const family = normalizeIdentityText(identity.family ?? '');
  if (family) return family;
  const model = normalizeIdentityText(identity.model ?? '');
  if (model) return model;
  return distinctiveWords([identity.title]).slice(0, 3).join(' ') || normalizeIdentityText(identity.title);
}

/** The colour a roster row declares, from its structured colour or its readable title. */
export function rosterRowColor(identity: CanonicalProductIdentity): string | null {
  return colorToken(identity.color) ?? colorToken(identity.title);
}

/**
 * Up to two rows per family for the family round. Prefer a row whose declared
 * colour matches the colour the click itself reported, then a different
 * colourway. Choosing the first two rows in storage order compared two brown
 * Speedy variants against a yellow click and never put either yellow variant in
 * play, so the correct row could not be found no matter how the scores fell.
 * Colour here is a retrieval hint only; the pixel verifier still decides.
 */
export function selectFamilyRepresentatives<T extends { identity: CanonicalProductIdentity }>(input: {
  family: string;
  rows: T[];
  observedColor?: string | null;
  /** One representative when the roster has more families than two per family
   * would fit: every family must be seen at least once before any family is seen
   * twice. Two otherwise. */
  limit?: number;
}): Array<{ family: string; candidate: T }> {
  const observed = canonical('color', input.observedColor);
  const picks: T[] = [];
  if (observed) {
    const matching = input.rows.find((row) => rosterRowColor(row.identity) === observed);
    // No row declares the observed colour: an undeclared row is a better stand-in
    // than one that declares a different colour, which the colour veto will reject.
    const undeclared = input.rows.find((row) => !rosterRowColor(row.identity));
    if (matching ?? undeclared) picks.push((matching ?? undeclared)!);
  }
  if (!picks.length && input.rows.length) picks.push(input.rows[0]);
  if ((input.limit ?? 2) > 1) {
    const firstColor = picks[0] ? rosterRowColor(picks[0].identity) : null;
    const second = input.rows.find((row) => row !== picks[0] && rosterRowColor(row.identity) !== firstColor)
      ?? input.rows.find((row) => row !== picks[0]);
    if (second) picks.push(second);
  }
  return picks.map((candidate) => ({ family: input.family, candidate }));
}

/** One representative of every family before any family gets a second, up to the
 * ceiling. A plain per-family cap either compares every variant or skips whole
 * families; this keeps every family in play and spends what is left on a second
 * colourway of the largest families. */
export function interleaveFamilyRepresentatives<T>(groups: Array<Array<T>>, limit: number): T[] {
  const selected: T[] = [];
  const deepest = Math.max(0, ...groups.map((group) => group.length));
  for (let round = 0; round < deepest && selected.length < limit; round++) {
    for (const group of groups) {
      if (group[round] && selected.length < limit) selected.push(group[round]);
    }
  }
  return selected;
}

/** Two independent retrieval views prevent a guessed model/brand from consuming
 * every slot. Scores order work only; all unexamined identities remain visible
 * to the coverage gate. No creator, product or timestamp rules belong here. */
export function retrieveSameVideoRosterCandidates(input: {
  description: ObjectDescription;
  candidates: SameVideoCanonicalCandidate[];
  /** Explicit budget, for tests and callers that need a smaller shortlist. */
  limit?: number;
}): SameVideoCanonicalCandidate[] {
  const candidates = eligibleSameVideoCanonicalCandidates(input);
  const hypotheses = rankSameVideoRosterCandidates({ ...input, candidates });
  const observations = rankSameVideoRosterCandidates({ candidates, description: {
    ...input.description, brand_candidate: null, model_candidate: null, search_terms: [],
  } });
  // A third independent retrieval view uses only physical appearance. OCR,
  // brand/model guesses and search terms must not monopolize the visual budget.
  // This view only nominates candidates; strict image verification still decides.
  const structural = rankSameVideoRosterCandidates({ candidates, description: {
    ...input.description, brand_candidate: null, model_candidate: null,
    visible_text: [], contextual_text: [], logos_markings: [], search_terms: [],
  } });
  const ordered = new Map<string, SameVideoCanonicalCandidate>();
  for (let i = 0; i < candidates.length; i++) {
    for (const row of [hypotheses[i], observations[i], structural[i]]) {
      if (row && !ordered.has(row.identity.canonical_key)) ordered.set(row.identity.canonical_key, row);
    }
  }
  if (ordered.size <= (input.limit ?? ROSTER_VISUAL_CANDIDATE_LIMIT)) return [...ordered.values()];

  // Family round-robin: each family's best candidate is taken before any family
  // contributes a second. Order is deterministic for a given rank order.
  const byFamily = new Map<string, SameVideoCanonicalCandidate[]>();
  for (const row of ordered.values()) {
    const key = rosterFamilyKey(row.identity);
    const bucket = byFamily.get(key);
    if (bucket) bucket.push(row); else byFamily.set(key, [row]);
  }
  const limit = Math.max(0, input.limit ?? ROSTER_VISUAL_CANDIDATE_LIMIT);
  const selected: SameVideoCanonicalCandidate[] = [];
  for (let round = 0; selected.length < limit; round++) {
    let added = false;
    for (const bucket of byFamily.values()) {
      const row = bucket[round];
      if (!row) continue;
      selected.push(row);
      added = true;
      if (selected.length >= limit) break;
    }
    if (!added) break;
  }
  return selected;
}

/**
 * How far below the best family a family may score and still be compared in
 * full. The family round exists to fit a click inside a bounded number of
 * subrequests, not to decide identity: the band is wide, and a family whose
 * representative could not be compared always advances.
 */
export const ROSTER_FAMILY_ADVANCE_MARGIN = 0.2;

/** Families still in play after the family round. Empty only when no family
 * comparison succeeded, which the caller treats as "compare everything". */
export function advancingRosterFamilies(input: {
  candidates: SameVideoCanonicalCandidate[];
  comparisons: Map<string, ImageComparison>;
  margin?: number;
}): string[] {
  const scores = new Map<string, number>();
  const unexamined = new Set<string>();
  for (const { identity } of input.candidates) {
    const family = rosterFamilyKey(identity);
    const comparison = input.comparisons.get(identity.canonical_key);
    if (!comparison || !Number.isFinite(comparison.similarity)) { unexamined.add(family); continue; }
    scores.set(family, Math.max(scores.get(family) ?? 0, comparison.similarity));
  }
  if (!scores.size) return [];
  const best = Math.max(...scores.values());
  const margin = input.margin ?? ROSTER_FAMILY_ADVANCE_MARGIN;
  const advancing = [...scores].filter(([, score]) => score >= best - margin).map(([family]) => family);
  return [...new Set([...advancing, ...unexamined])];
}

/** How many families can advance to the variant round. A fixed rank is stable
 * under score noise: a margin makes the shortlist grow and shrink as one
 * representative's score drifts a few hundredths, which changes cost and recall
 * between identical clicks. Rank order only changes when two families actually
 * swap, and unexamined families still always advance. */
export const ROSTER_FAMILY_ADVANCE_LIMIT = 3;

/**
 * Families within the evidence margin, capped at a fixed count. The margin alone
 * grew and shrank the shortlist by whole families as representative scores
 * drifted a few hundredths; a bare top-K adds families the evidence never
 * supported when one family dominates. Keep the families that are actually close
 * and bound how many can advance.
 */
export function advancingRosterFamiliesCapped(input: {
  candidates: SameVideoCanonicalCandidate[];
  comparisons: Map<string, ImageComparison>;
  margin?: number;
  limit?: number;
  /** A dominant family may advance alone; close evidence keeps the usual cap. */
  clearWinnerScore?: number;
  clearWinnerGap?: number;
}): string[] {
  const scores = new Map<string, number>();
  const unexamined = new Set<string>();
  for (const { identity } of input.candidates) {
    const family = rosterFamilyKey(identity);
    const comparison = input.comparisons.get(identity.canonical_key);
    if (!comparison || !Number.isFinite(comparison.similarity)) { unexamined.add(family); continue; }
    scores.set(family, Math.max(scores.get(family) ?? 0, comparison.similarity));
  }
  if (!scores.size) return [];
  const best = Math.max(...scores.values());
  const margin = input.margin ?? ROSTER_FAMILY_ADVANCE_MARGIN;
  const limit = Math.max(1, input.limit ?? ROSTER_FAMILY_ADVANCE_LIMIT);
  const ranked = [...scores].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  const clearWinner = best >= (input.clearWinnerScore ?? 0.9)
    && (ranked[1]?.[1] ?? 0) <= best - (input.clearWinnerGap ?? 0.12);
  const close = ranked
    .filter(([, score]) => clearWinner ? score === best : score >= best - margin)
    .slice(0, clearWinner ? 1 : limit)
    .map(([family]) => family);
  return [...new Set([...close, ...unexamined])];
}

/** Missing comparison is uncertainty, not a negative. Only consistent, strong
 * source-pixel attributes from the independent verifier can rule out an unseen
 * roster entry. Description/model guesses and retrieval scores cannot do it. */
export function unresolvedRosterCandidateKeys(input: {
  candidates: SameVideoCanonicalCandidate[];
  comparisons: Map<string, ImageComparison>;
}): string[] {
  const keys = new Set(input.candidates.map(row => row.identity.canonical_key));
  const comparisons = [...input.comparisons].filter(([key, comparison]) => keys.has(key)
    && [comparison.similarity, comparison.confidence].every(value => Number.isFinite(value) && value >= 0 && value <= 1))
    .map(([, comparison]) => comparison);
  const sourceValue = (attribute: 'category' | 'brand' | 'color'): string | null => {
    const values = comparisons.map(comparison => {
      const observation = comparison.source[attribute]
        ?? (attribute === 'category' ? comparison.source.subtype : undefined);
      return observation?.basis === 'image' && observation.confidence >= .9 && observation.confidence <= 1
        ? canonical(attribute, observation.value) : null;
    }).filter((value): value is string => Boolean(value));
    const unique = [...new Set(values)];
    return unique.length === 1 ? unique[0] : null;
  };
  const observed = { category: sourceValue('category'), brand: sourceValue('brand'), color: sourceValue('color') };
  return input.candidates.filter(({ identity }) => {
    const comparison = input.comparisons.get(identity.canonical_key);
    // A low-confidence comparison also leaves identity unresolved. A confident
    // rejection or confirmation counts as examined, without changing thresholds.
    if (comparison && comparison.confidence >= .9 && comparison.confidence <= 1
      && Number.isFinite(comparison.similarity) && comparison.similarity >= 0 && comparison.similarity <= 1) return false;
    const expected = { category: canonical('category', identity.object_type),
      brand: canonical('brand', identity.brand), color: canonical('color', identity.color) };
    return !(['category', 'brand', 'color'] as const).some(attribute => observed[attribute] && expected[attribute]
      && !compatible(attribute, observed[attribute]!, expected[attribute]!));
  }).map(row => row.identity.canonical_key);
}

/**
 * A roster candidate the verifier found strongly alike without it reaching the
 * Exact bar. Shown as SIMILAR ("likely one of these from this video"), never
 * as Exact. 0.8 is the level the Exact check already treats as a firm reading
 * of a single attribute.
 */
export const PROBABLE_ROSTER_SIMILARITY = 0.8;
/** The floor is a property of the verifier's scale, not of the product: measured on a
 * real roster this model's best genuine match scores 0.70-0.75, so a hard 0.8 meant a
 * SIMILAR suggestion could never be shown. Callers may calibrate it; the default is
 * unchanged. */
export const PROBABLE_ROSTER_CONFIDENCE = 0.8;
export const PROBABLE_ROSTER_LIMIT = 3;

/**
 * Two roster handles for one product (a creator-verified row and an imported
 * duplicate) are one suggestion, not two. Titles are the comparison: model codes
 * and family keys differ between handles for the same listing. A colour or size
 * word changes the title set, so "Yellow 25" / "Yellow 40" and "Side Trunk MM"
 * / "Silver" stay separate — those are variants the crop cannot tell apart.
 */
const SUGGESTION_TITLE_NOISE = new Set([
  'louis', 'vuitton', 'bag', 'bags', 'handbag', 'handbags', 'purse', 'tote',
  'monogram', 'canvas', 'leather', 'the', 'with', 'and',
]);
function suggestionTitleWords(candidate: SameVideoCanonicalCandidate): Set<string> {
  return new Set(normalizeIdentityText(candidate.identity.title ?? '').split(' ')
    .filter((word: string) => word && !SUGGESTION_TITLE_NOISE.has(word)));
}
export function duplicateRosterSuggestion(a: SameVideoCanonicalCandidate, b: SameVideoCanonicalCandidate): boolean {
  const wordsA = suggestionTitleWords(a);
  const wordsB = suggestionTitleWords(b);
  if (!wordsA.size || wordsA.size !== wordsB.size) return false;
  return [...wordsA].every((word) => wordsB.has(word));
}

/**
 * When the roster has no Exact for this click, the candidates worth showing
 * anyway: strongly alike, with a specific shared detail, and nothing the
 * verifier saw that contradicts them. Ordered best first. This never asserts
 * identity; it is the honest answer when the crop cannot settle the variant.
 */
export function probableRosterCandidates(input: {
  candidates: SameVideoCanonicalCandidate[];
  comparisons: Map<string, ImageComparison>;
  /** What the crop itself showed. A matching detail that shares nothing with it
   * is the model's own guess, not evidence about this object. */
  description?: ObjectDescription;
  /** Opt-in: when nothing is specific enough, still surface the single strongest
   * uncontradicted candidate as SIMILAR. Off by default so the stricter reading
   * stays the default for every existing caller. */
  allowDetailLess?: boolean;
  /** Similarity floor for a SIMILAR suggestion. Defaults to PROBABLE_ROSTER_SIMILARITY. */
  similarityFloor?: number;
  confidenceFloor?: number;
  /** False when the family round identified no roster family. The object is then
   * out of roster: no roster row, however alike, is a candidate for this crop, so
   * neither a detailed nor a detail-less likeness is surfaced. Undefined leaves the
   * previous behaviour for callers that do not run a family round. */
  familyIdentified?: boolean;
}): Array<{ candidate: SameVideoCanonicalCandidate; similarity: number; confidence: number; corroborated?: boolean }> {
  if (input.familyIdentified === false) return [];
  // The vocabulary the click itself supports. Title overlap is deliberately
  // absent: a shared word in a listing title neither qualifies a candidate nor
  // disqualifies one. What counts is a visual detail the comparison claims AND
  // the crop can corroborate.
  const source = input.description ? new Set(distinctiveWords([
    input.description.subcategory,
    input.description.brand_candidate,
    input.description.model_candidate,
    input.description.color,
    input.description.material,
    input.description.shape_silhouette,
    input.description.hardware_details,
    input.description.logos_markings,
    ...(input.description.distinctive_features ?? []),
    ...(input.description.visible_text ?? []),
    ...(input.description.style_attributes ?? []),
  ].flatMap((value) => Array.isArray(value) ? value : [value]))) : null;
  const admitted = input.candidates.flatMap((candidate) => {
    const comparison = input.comparisons.get(candidate.identity.canonical_key);
    if (!validComparison(comparison)) return [];
    if (comparison.similarity < (input.similarityFloor ?? PROBABLE_ROSTER_SIMILARITY)
      || comparison.confidence < (input.confidenceFloor ?? PROBABLE_ROSTER_CONFIDENCE)) return [];
    // Matching details are a ranking signal, never an admission ticket: a model that
    // reports a strong similarity without enumerating parts still found the listing.
    // Contradictions and the similarity/confidence floors below still exclude a
    // candidate; absence of detail only means it cannot be preferred.
    const details = (comparison.matching_details ?? []).filter((detail) => distinctiveWords([detail]).length >= 2);
    if (!details.length && !input.allowDetailLess) return [];
    // Corroboration is a ranking signal, not a gate: the crop description does
    // not enumerate every visible part, so requiring a shared word rejected
    // honest matches ('rolled handles and front padlock' against a description
    // that never mentioned a padlock). A detail that shares the crop's evidence is
    // preferred below, and title overlap is never consulted.
    const corroborated = Boolean(source && details.some((detail) => distinctiveWords([detail]).some((word) => source!.has(word))));
    if (criticalContradictionKey(comparison)) return [];
    return [{ candidate, similarity: comparison.similarity, confidence: comparison.confidence, corroborated }];
  }).sort((a, b) => Number(b.corroborated) - Number(a.corroborated) || b.similarity - a.similarity || b.confidence - a.confidence
    || a.candidate.identity.canonical_key.localeCompare(b.candidate.identity.canonical_key));
  const unique = admitted.filter((item, index) =>
    !admitted.slice(0, index).some((previous) => duplicateRosterSuggestion(previous.candidate, item.candidate)))
    .slice(0, PROBABLE_ROSTER_LIMIT);
  if (unique.length || !input.allowDetailLess) return unique;
  // Nothing was specific enough to prefer. Rather than answer with commerce alone, show
  // the single strongest uncontradicted candidate as SIMILAR — likeness, not identity.
  // This never fires while a detailed candidate exists, so the stricter reading wins
  // whenever it is available.
  const fallback = input.candidates.flatMap((candidate) => {
    const comparison = input.comparisons.get(candidate.identity.canonical_key);
    if (!validComparison(comparison)) return [];
    if (comparison!.similarity < PROBABLE_ROSTER_SIMILARITY || comparison!.confidence < PROBABLE_ROSTER_CONFIDENCE) return [];
    if (criticalContradictionKey(comparison!)) return [];
    return [{ candidate, similarity: comparison!.similarity, confidence: comparison!.confidence, corroborated: false }];
  }).sort((a, b) => b.similarity - a.similarity || b.confidence - a.confidence).slice(0, 1);
  return fallback;
}

function validComparison(comparison: ImageComparison | undefined): comparison is ImageComparison {
  return Boolean(comparison) && [comparison!.similarity, comparison!.confidence]
    .every(value => Number.isFinite(value) && value >= 0 && value <= 1);
}

/**
 * Roster candidates the verifier never actually looked at: no usable comparison
 * came back (failed batch, missing image), and no confident source-pixel
 * attribute rules them out. One of these could be the true product, so their
 * existence always blocks an Exact. A comparison the model was merely
 * unenthusiastic about is NOT in this set: it was examined.
 */
export function unexaminedRosterCandidateKeys(input: {
  candidates: SameVideoCanonicalCandidate[];
  comparisons: Map<string, ImageComparison>;
}): string[] {
  const stillOpen = new Set(unresolvedRosterCandidateKeys(input));
  return input.candidates
    .filter(({ identity }) => stillOpen.has(identity.canonical_key) && !validComparison(input.comparisons.get(identity.canonical_key)))
    .map(row => row.identity.canonical_key);
}

/**
 * The head-to-head round. `comparisons` are from one verifier call that saw
 * only the winner and its closest rivals. The winner stands only if it passes
 * the same strict visual check again, on its own, and every rival in the round
 * scores clearly below it. A rival missing from the round is not a win.
 */
export function confirmHeadToHead(input: {
  decision: SameVideoReuseDecision;
  comparisons: Map<string, ImageComparison>;
}): SameVideoReuseDecision {
  const front = input.decision.front_runner;
  const rivals = input.decision.head_to_head_rivals ?? [];
  const none = (reason: SameVideoReuseReason, rivalKeys: string[] = rivals): SameVideoReuseDecision => ({
    mapping: null, canonical_key: null, confidence: 0, reason, ...(front ? { rival_keys: [front.canonical_key, ...rivalKeys] } : {}),
  });
  if (input.decision.reason !== 'head_to_head_required' || !front) return none('incomplete_comparison');
  const winner = input.comparisons.get(front.canonical_key);
  if (!validComparison(winner) || rivals.some(key => !validComparison(input.comparisons.get(key)))) return none('incomplete_comparison');
  const again = confirmSameVideoVisual({
    mapping: front.mapping, canonical_key: front.canonical_key, confidence: 0.7, reason: 'fingerprint_candidate', requires_visual: true,
  }, winner);
  if (!again.mapping || again.reason !== 'visual_confirmed') return none('ambiguous');
  const close = rivals.filter(key => withinRivalMargin(input.comparisons.get(key)!.similarity, winner.similarity));
  if (close.length) return none('ambiguous', close);
  return {
    ...again,
    // Report the weaker of the two looks: an Exact is only as good as its worst round.
    visual_similarity: Math.min(winner.similarity, front.visual_similarity),
    visual_confidence: Math.min(winner.confidence, front.visual_confidence),
    confidence: Math.min(0.99, Math.min(winner.similarity, front.visual_similarity)),
  };
}

export function eligibleSameVideoCanonicalCandidates(input: {
  description: ObjectDescription;
  candidates: SameVideoCanonicalCandidate[];
}): SameVideoCanonicalCandidate[] {
  const unique = new Map<string, SameVideoCanonicalCandidate>();

  // Roster retrieval is recall-first. Model-produced brand/model/color/type
  // observations may rank candidates, but they must not delete a canonical SKU
  // before the independent visual verifier sees it. This prevents one wrong
  // family guess (for example a sibling model) from making the correct roster
  // identity unreachable.
  for (const candidate of input.candidates) {
    const { mapping, identity } = candidate;
    if (!mapping.canonical_key || mapping.canonical_key !== identity.canonical_key) continue;
    // A creator-verified SKU with no loadable same-variant pixels cannot be
    // visually compared. Keep it out of every reuse path, including the
    // distinctive-text and exact-model shortcuts, instead of promoting it from
    // text evidence alone.
    if (mapping.reference_image_status === 'pending_partner_image') continue;
    if (!unique.has(identity.canonical_key)) unique.set(identity.canonical_key, candidate);
  }

  return [...unique.values()];
}

export function distinctiveTextSameVideoReuse(input: {
  description: ObjectDescription;
  candidates: SameVideoCanonicalCandidate[];
}): SameVideoReuseDecision {
  const eligible = eligibleSameVideoCanonicalCandidates(input);
  const matches = eligible.filter(({ mapping, identity }) => {
    // This shortcut is only authoritative for explicitly promoted product tracks.
    if (!mapping.track_id || mapping.track_id !== identity.canonical_key) return false;

    // Brand markings such as "LOUIS VUITTON PARIS" are not product identity.
    // Remove brand/location/authenticity boilerplate before deciding whether OCR
    // is distinctive enough to bypass image verification.
    const brandTokens = new Set(distinctiveWords([identity.brand]));
    const genericMarkingTokens = new Set([
      'paris', 'france', 'italy', 'spain', 'london', 'tokyo',
      'made', 'authentic', 'original', 'official', 'brand',
    ]);
    const stored = distinctiveWords(identity.visible_text)
      .filter((token) => !brandTokens.has(token) && !genericMarkingTokens.has(token));
    const observed = distinctiveWords(input.description.visible_text)
      .filter((token) => !brandTokens.has(token) && !genericMarkingTokens.has(token));
    if (stored.length < 3 || observed.length < 3) return false;

    const direct = overlap(stored, observed);
    const storedPhrase = stored.join(' ');
    const observedPhrase = observed.join(' ');
    return storedPhrase === observedPhrase
      || (direct.shared >= 3 && direct.ratio >= 0.75);
  });

  const keys = new Set(matches.map(({ identity }) => identity.canonical_key));
  if (keys.size !== 1 || matches.length !== 1) {
    return {
      mapping: null,
      canonical_key: null,
      confidence: 0,
      reason: matches.length > 1 ? 'ambiguous' : 'no_candidate',
    };
  }

  return {
    mapping: matches[0].mapping,
    canonical_key: matches[0].identity.canonical_key,
    confidence: 0.96,
    reason: 'distinctive_text_exact',
    requires_visual: false,
  };
}

export function exactModelSameVideoReuse(input: {
  description: ObjectDescription;
  candidates: SameVideoCanonicalCandidate[];
}): SameVideoReuseDecision {
  const observedModel = normalizeIdentityText(input.description.model_candidate);
  if (!observedModel) return { mapping: null, canonical_key: null, confidence: 0, reason: 'no_candidate' };

  const matches = eligibleSameVideoCanonicalCandidates(input).filter(({ identity }) =>
    Boolean(identity.model) && normalizeIdentityText(identity.model) === observedModel);

  if (matches.length !== 1) {
    return {
      mapping: null,
      canonical_key: null,
      confidence: 0,
      reason: matches.length > 1 ? 'ambiguous' : 'no_candidate',
    };
  }

  return {
    mapping: matches[0].mapping,
    canonical_key: matches[0].identity.canonical_key,
    confidence: 1,
    reason: 'model_exact',
    requires_visual: false,
  };
}

export function selectSameVideoVisualWinner(input: {
  candidates: SameVideoCanonicalCandidate[];
  comparisons: Map<string, ImageComparison>;
}): SameVideoReuseDecision {
  const confirmed: SameVideoReuseDecision[] = [];
  let sawComparison = false;

  for (const { mapping, identity } of input.candidates) {
    const comparison = input.comparisons.get(identity.canonical_key);
    if (!comparison) continue;
    sawComparison = true;
    const decision: SameVideoReuseDecision = {
      mapping,
      canonical_key: identity.canonical_key,
      confidence: 0.7,
      reason: 'fingerprint_candidate',
      requires_visual: true,
    };
    const result = confirmSameVideoVisual(decision, comparison);
    if (result.mapping && result.reason === 'visual_confirmed') confirmed.push(result);
  }

  if (confirmed.length === 1) return confirmed[0];
  if (confirmed.length > 1) {
    return { mapping: null, canonical_key: null, confidence: 0, reason: 'ambiguous' };
  }

  const observed = [...input.comparisons.values()]
    .filter((comparison) => Number.isFinite(comparison.similarity) && Number.isFinite(comparison.confidence))
    .sort((a, b) => (b.similarity * b.confidence) - (a.similarity * a.confidence))[0];

  return {
    mapping: null,
    canonical_key: null,
    confidence: 0,
    reason: sawComparison ? 'visual_rejected' : 'visual_unavailable',
    ...(observed ? {
      visual_similarity: observed.similarity,
      visual_confidence: observed.confidence,
    } : {}),
  };
}


export function canonicalVisualExactOfferIds(input: {
  mapping: VerifiedProductMapping;
  products: Array<{ id: string }>;
  comparisons: Map<string, ImageComparison | undefined>;
}): Set<string> {
  const exact = new Set<string>();
  for (const product of input.products) {
    const comparison = input.comparisons.get(product.id);
    const confirmed = confirmSameVideoVisual({
      mapping: input.mapping,
      canonical_key: input.mapping.canonical_key ?? null,
      confidence: 0.7,
      reason: 'fingerprint_candidate',
      requires_visual: true,
    }, comparison);
    if (confirmed.mapping && confirmed.reason === 'visual_confirmed') exact.add(product.id);
  }
  return exact;
}

/** Resolve recorded evidence in one place. Once image verification has been
 * attempted, text/model nomination cannot override rejection or missing images.
 * Omitted comparisons retain the evidence-only shortcut API for legacy callers.
 */
export function resolveSameVideoReuse(input: {
  description: ObjectDescription;
  candidates: SameVideoCanonicalCandidate[];
  comparisons?: Map<string, ImageComparison>;
  /** Live bounded retrieval must account for missing candidates. Frozen legacy
   * evidence fixtures may omit the upstream comparison coverage contract. */
  require_complete_comparisons?: boolean;
}): SameVideoReuseDecision {
  if (input.comparisons !== undefined) {
    // A previously promoted track is evidence, not an exclusive answer set.
    // Compare every canonical roster candidate that survived structural validity;
    // the visual winner decides identity.
    const comparisons = input.comparisons;
    const eligible = eligibleSameVideoCanonicalCandidates(input);
    const decision = selectSameVideoVisualWinner({ candidates: eligible, comparisons });
    if (!input.require_complete_comparisons) return decision;
    const coverage = { candidates: eligible, comparisons };
    // Coverage only determines whether we can proceed to confirmation; it
    // never grants EXACT. Even when every comparison is high confidence, the
    // single winner must survive an independent head-to-head verification.
    const incomplete: SameVideoReuseDecision = { mapping: null, canonical_key: null, confidence: 0, reason: 'incomplete_comparison' };
    // Without a single strictly confirmed winner nothing below can produce one.
    if (!decision.mapping || !decision.canonical_key || decision.reason !== 'visual_confirmed') return incomplete;
    // A candidate nobody looked at could be the real product.
    if (unexaminedRosterCandidateKeys(coverage).length) return incomplete;
    // Everything was examined and exactly one candidate passed the strict check.
    // What is left is that the model was not itself 0.9-sure of every rejection,
    // which on a roster of lookalikes it never is. Demanding that made the
    // resolver abstain on every click. The question that matters is whether any
    // rival is close to the winner, and that is settled by a head-to-head round.
    const winner = comparisons.get(decision.canonical_key)!;
    const others = eligible
      .filter(row => row.identity.canonical_key !== decision.canonical_key && validComparison(comparisons.get(row.identity.canonical_key)))
      .map(row => ({ key: row.identity.canonical_key, similarity: comparisons.get(row.identity.canonical_key)!.similarity }))
      .sort((a, b) => b.similarity - a.similarity || a.key.localeCompare(b.key));
    const close = others.filter(other => withinRivalMargin(other.similarity, winner.similarity));
    // More close rivals than one round can hold: too crowded to call.
    if (close.length > HEAD_TO_HEAD_RIVALS) {
      return { mapping: null, canonical_key: null, confidence: 0, reason: 'ambiguous', rival_keys: [decision.canonical_key, ...close.map(other => other.key)] };
    }
    // A lone candidate has no rival to be confused with, but it still gets a
    // second, independent look before it can be called Exact.
    return {
      mapping: null, canonical_key: null, confidence: 0, reason: 'head_to_head_required',
      front_runner: { mapping: decision.mapping, canonical_key: decision.canonical_key, visual_similarity: winner.similarity, visual_confidence: winner.confidence },
      head_to_head_rivals: others.slice(0, HEAD_TO_HEAD_RIVALS).map(other => other.key),
    };
  }
  const model = exactModelSameVideoReuse(input);
  if (model.mapping) return model;
  return distinctiveTextSameVideoReuse(input);
}


/**
 * Versioned verified-evidence reuse. Only an observation recorded for the same
 * exact crop and the same roster revision may answer a click; a changed frame,
 * changed roster or missing digest is a miss. Revocation is handled by the
 * caller's reviewed-negative filter before this lookup.
 */
export function reuseVerifiedAppearance(input: {
  candidates: SameVideoCanonicalCandidate[];
  crop_hash: string | null | undefined;
  roster_revision: string;
  revoked_canonical_keys?: Set<string>;
}): SameVideoReuseDecision {
  if (!input.crop_hash) return { mapping: null, canonical_key: null, confidence: 0, reason: 'no_candidate' };
  const hits = new Map<string, SameVideoCanonicalCandidate>();
  let confidence = 0;
  for (const candidate of input.candidates) {
    if (input.revoked_canonical_keys?.has(candidate.identity.canonical_key)) continue;
    for (const observation of candidate.mapping.trusted_observations ?? []) {
      if (observation.crop_hash !== input.crop_hash) continue;
      if (observation.roster_revision !== input.roster_revision) continue;
      hits.set(candidate.identity.canonical_key, candidate);
      confidence = Math.max(confidence, observation.confidence);
    }
  }
  if (hits.size === 0) return { mapping: null, canonical_key: null, confidence: 0, reason: 'no_candidate' };
  if (hits.size > 1) return { mapping: null, canonical_key: null, confidence: 0, reason: 'ambiguous' };
  const [canonicalKey, candidate] = [...hits][0];
  return {
    mapping: candidate.mapping,
    canonical_key: canonicalKey,
    confidence: Math.max(0.8, Math.min(1, confidence)),
    reason: 'verified_evidence_reuse',
  };
}
