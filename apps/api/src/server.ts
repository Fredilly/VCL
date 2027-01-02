import uiConfig from './ui-config.json' with { type: 'json' };
import { GeminiVisionProvider, VisionProviderError } from './gemini-vision.js';
import { GroqVisionProvider } from './groq-vision.js';
import { CloudflareVisionProvider, type CloudflareVisionBinding } from './cloudflare-vision.js';
import { OpenRouterVisionProvider, DEFAULT_OPENROUTER_MODEL } from './openrouter-vision.js';
import { analyzeWithNearbyFrames, mergeFrameEvidence, parseEvidenceFrames } from './multi-frame-evidence.js';
import { normalizeObjectDescription } from './types.js';
import { mergeOcrEvidence, shouldRunOcrRecovery } from './ocr-evidence.js';
import { parseSelectionPoint, TargetLocalizationError, type SelectionPoint } from './selection-target.js';
import { CommerceNoResultsError, buildProductQueryVariants, type CommerceProvider, type ProductCandidate, type ProductContext, type ProductQuery } from './commerce.js';
import { classifyCanonicalRelationship, highConfidenceMetadataContradiction, verifyCandidate, rankVerified } from './candidate-verification.js';
import { canonical, compatible } from './verification-evidence.js';
import { candidateKey, compareCandidateImages, parseSourceImage, imageRequestBudget, safeImageUrl, type VerifierOptions } from './candidate-images.js';
import { createSubrequestLedger, ledgerFetch, type SubrequestLedger } from './subrequest-ledger.js';
import type { ImageComparison } from './verification-evidence.js';
import { EbayAuth } from './ebay-auth.js';
import { EbayCommerceProvider, ebayItemIdForLiveLookup } from './ebay-commerce.js';
import { resolveEbayCredentials, type EbayCredentials } from './ebay-credentials.js';
import { EtsyCommerceProvider } from './etsy-commerce.js';
import { resolveEtsyCredentials, type EtsyCredentials } from './etsy-credentials.js';
import { SerpApiCommerceProvider } from './serpapi-commerce.js';
import { BraveCommerceProvider } from './brave-commerce.js';
import { resolveBraveCredentials } from './brave-credentials.js';
import { runHourlyAnalysis } from './autonomous-loop.js';
import { routeWithJev, routerInput, type CanonicalRetrievalAction, type JevRouterTelemetry } from './jev-router.js';
import { routeWithJevFabric } from './jev-fabric.js';
import type { WorkersAiBinding } from './jev.js';
import { resolveJevBinding } from './jev-binding.js';
import { normalizeAlphaTelemetry, recordAlphaFeedback, recordAlphaScoop } from './alpha-telemetry.js';
import { applyFeedbackPenalties, fetchDecisionRecords, evidenceFingerprint, feedbackCandidateKey, feedbackFamily, feedbackPenalties, feedbackReport, feedbackReviewItem, persistFeedback, persistFeedbackContext, resolveFeedbackReview, FEEDBACK_RANKING_POLICY, type DurableObjectNamespaceLike } from './feedback-ledger.js';
export { FeedbackLedger } from './feedback-ledger.js';
import { persistAlphaLearning } from './alpha-learning.js';
import { creatorForContent, makeAttribution, makeCommerceClickRef, recordCommerceClick, verifyAttributionToken } from './commerce-attribution.js';
import { usageLimits, validUsageLimits, activateAlphaInvite, alphaInviteRequired, authorizeAlphaRequest, createAlphaInvite, finishAlphaScoop, startAlphaScoop, type DurableObjectNamespaceLike as AlphaAccessNamespaceLike } from './alpha-access.js';
import { lookupVerifiedProductMapping, parseVerifiedProductMappings, verifiedMappingProduct, type VerifiedProductMapping } from './verified-product-mapping.js';
import { backfillLegacyAdminCanonicalMappings, consolidateCanonicalProducts, durableCanonicalCandidates, durableCanonicalProductIdentity, durableVerifiedMappings, persistAdminVerifiedMapping, persistCanonicalProductIdentity, persistTrustedVpmObservation, revokeAdminVerifiedMapping, type VerifiedProductLedgerNamespaceLike } from './verified-product-ledger.js';
import { advancingRosterFamiliesCapped, interleaveFamilyRepresentatives, confirmHeadToHead, criticalContradictionKey, keepFamiliesWhole, probableRosterCandidates, rosterFamilyKey, ROSTER_VISUAL_CANDIDATE_LIMIT, selectFamilyRepresentatives, strictVisualOutcome } from './same-video-verified-reuse.js';
import { eligibleSameVideoCanonicalCandidates, resolveSameVideoReuse, identityWithTrustedVpmObservations, rankSameVideoRosterCandidates, retrieveSameVideoRosterCandidates, reuseVerifiedAppearance, unresolvedRosterCandidateKeys, type SameVideoCanonicalCandidate, type SameVideoReuseDecision } from './same-video-verified-reuse.js';
import { shortHash } from './roster-outline.js';
import { canonicalIdentityHasMerchantOffer, canonicalProductIdentity, preferredCanonicalReference, type CanonicalProductIdentity } from './canonical-product-memory.js';
import { confirmCrossVideoVisual, crossVideoCanonicalCandidates, type CrossVideoReuseDecision } from './cross-video-verified-reuse.js';
import { authorizeAdminSession, createAdminInvite, createBootstrapAdmin, redeemAdminInvite, auditAdminAction, type AdminAccessNamespaceLike } from './admin-access.js';
import { fetchProductPageMetadata } from './product-page-enrichment.js';
import { recoverVerifiedProductImage } from './verified-image-recovery.js';
import { ALPHA_VERIFIED_PRODUCT_SEEDS, alphaVerifiedCanonicalRowsForContent, alphaVerifiedCanonicalIdentitiesExcludingContent } from './alpha-verified-product-seeds.js';
import { quinceDanaPilotPage } from './quince-pilot-page.js';
import { descriptionProductsFor } from './description-products.js';
import { remoteConfigFromUiConfig, validateRemoteConfig, type RemoteConfig, type RemoteRosterProduct } from './remote-config.js';
import { buildRosterManifest, parseRosterIntake, parseVideoRef, renderIntakeCsv, renderIntakeReview, resolveRosterIntake, summarizeIntake, type IntakeDefaults, type IntakeDependencies, type IntakeItem, type IntakeSearchHit, type ResolvedIntakeItem } from './roster-intake.js';
import { fetchPartnerCatalogMetadata } from './partner-catalog.js';
import { fetchCatalogImage } from './candidate-images.js';
import { preparePartnerRoster, ingestPartnerRoster, buildCorrectionBundle, cacheLearningImage, learningImage, persistCorrectionBundle, assetDigest, type RosterOfferInput, type CorrectionBundle } from './partner-learning.js';
import { verifiedLedgerRequest } from './verified-product-ledger.js';
import { preserveTrackingParams } from './affiliate-url.js';
import { createBudgetedAiBinding, ledgerBudgetHooks, reservationFor } from './ai-budget.js';
import { routeRosterWithDecision, type DecisionRoute } from './decision-router.js';
import { rosterFallbackDescription, rosterFallbackRetrievalDescription, rosterVerifierDescription } from './roster-fallback.js';
import { scopedPartnerRosterCandidates, supersededProductIds, verifiedRosterCanonicalRowsForContent, withoutSuperseded } from './partner-roster.js';
import { isVideoLocalIdentity } from './canonical-product-memory.js';
export { AlphaAccessLedger } from './alpha-access.js';
export { VerifiedProductLedger } from './verified-product-ledger.js';
export { AdminAccessLedger } from './admin-access.js';

export interface Env {
  AUTONOMOUS_LOOP_ENABLED?: string;
  TELEGRAM_BOT_TOKEN?: string;
  TELEGRAM_CHAT_ID?: string;
  CLOUDFLARE_ACCOUNT_ID?: string;
  CLOUDFLARE_API_TOKEN?: string;
  /** Optional, least-purpose token with Cloudflare AI Gateway Run permission. */
  CLOUDFLARE_AI_GATEWAY_RUN_TOKEN?: string;
  GEMINI_API_KEY?: string;
  GROQ_API_KEY?: string;
  VISION_PROVIDER?: string;
  OPENROUTER_BASE_URL?: string;
  PRIVACY_FALLBACK_MODEL?: string;
  REFERENCE_ORIGIN?: string;
  GEMINI_MODEL?: string;
  OPENROUTER_API_KEY?: string;
  OPENROUTER_MODEL?: string;
  EBAY_SANDBOX_CLIENT_ID?: string;
  EBAY_SANDBOX_CLIENT_SECRET?: string;
  EBAY_PRODUCTION_CLIENT_ID?: string;
  EBAY_PRODUCTION_CLIENT_SECRET?: string;
  EBAY_DEV_ID?: string;
  EBAY_ENVIRONMENT?: string;
  EBAY_CLIENT_ID?: string;
  EBAY_CLIENT_SECRET?: string;
  EBAY_SANDBOX?: string;
  EBAY_AFFILIATE_CAMPAIGN_ID?: string;
  SERPAPI_API_KEY?: string;
  COMMERCE_PROVIDER?: string;
  ETSY_KEYSTRING?: string;
  ETSY_SHARED_SECRET?: string;
  BRAVE_SEARCH_API_KEY?: string;
  BRAVE_ENABLED?: string;
  JEV_DECISION_ROUTER?: string;
  JEV_MODE?: string;
  BENCHMARK_MODE?: string;
  VISIBLE_TEXT_QUERY_V2?: string;
  AI_GATEWAY_API_KEY?: string;
  SCOOP_AI_GATEWAY_ENABLED?: string;
  ALPHA_ENABLED?: string;
  ALPHA_ATTRIBUTION_SECRET?: string;
  ALPHA_FEEDBACK_ADMIN_TOKEN?: string;
  /** Read-only diagnostic credential: scoped to decision records, never the master. */
  SCOOP_DIAG_READ_TOKEN?: string;
  /** Opt-in: surface one SIMILAR roster candidate when no exact identity is verified. */
  SIMILAR_FALLBACK?: string;
  /** Calibration of the SIMILAR suggestion floor to the verifier's own scale. */
  PROBABLE_SIMILARITY?: string;
  /** Completion reservation per verification batch (default 3000). */
  VERIFIER_MAX_TOKENS?: string;
  /** Candidates per verification call (default 6). */
  VERIFIER_BATCH_SIZE?: string;
  PROBABLE_CONFIDENCE?: string;
  ALPHA_CREATOR_CONTENT_MAP?: string;
  VERIFIED_PRODUCT_MAPPINGS_JSON?: string;
  VERIFIED_PRODUCT_TEST_MODE?: string;
  VISUAL_PRODUCT_INDEX?: string;
  ALPHA_INSTALL_RATE_LIMITER?: { limit(input: { key: string }): Promise<{ success: boolean }> };
  ALPHA_GLOBAL_RATE_LIMITER?: { limit(input: { key: string }): Promise<{ success: boolean }> };
  AI?: WorkersAiBinding & CloudflareVisionBinding;
  FEEDBACK_LEDGER?: DurableObjectNamespaceLike;
  ALPHA_INVITE_REQUIRED?: string;
  ALPHA_INVITE_SECRET?: string;
  ALPHA_ACCESS_LEDGER?: AlphaAccessNamespaceLike;
  ALPHA_DAILY_SCOOP_LIMIT?: string;
  ALPHA_PILOT_BUDGET_USD?: string;
  GLOBAL_INFERENCE_BUDGET_USD?: string;
  GLOBAL_INFERENCE_LIFETIME_BUDGET_USD?: string;
  DECISION_ROUTER_MODE?: string;
  DECISION_ROUTER_TOP_K?: string;
  DECISION_ROUTER_MIN_CONFIDENCE?: string;
  DECISION_ROUTER_TIMEOUT_MS?: string;
  ALPHA_MAX_SCOOP_COST_USD?: string;
  ALPHA_PILOT_MODE?: string;
  VERIFIED_PRODUCT_LEDGER?: VerifiedProductLedgerNamespaceLike;
  AUTONOMOUS_LOOP_MAX_EXPERIMENT_USD?: string;
  AUTONOMOUS_LOOP_DAILY_BUDGET_USD?: string;
  ADMIN_ACCESS_LEDGER?: AdminAccessNamespaceLike;
  VERIFIER_CONCURRENCY?: string;
  VERIFIER_PACING_MS?: string;
  VERIFIER_MAX_ATTEMPTS?: string;
  FAMILY_STRICT_SIMILARITY?: string;
  /** 'false' turns off schema-enforced verifier output (OpenRouter). Default on. */
  VERIFIER_STRUCTURED_OUTPUT?: string;
  /** Alpha display policy: never label an item EXACT until independently measured. */
  SCOOP_SIMILAR_ONLY?: string;
}

/**
 * Verifier transport controls, read from the environment so a replay run can
 * pace provider calls without changing production defaults. Each value is
 * clamped in compareCandidateImages; an absent or invalid value falls back to
 * the built-in default rather than failing the request.
 */
/** Resolve the actual OpenAI-compatible endpoint and credential, including the
 * production AI Gateway which must not use the expired OpenRouter key. */
export function openAIVisionCredentials(env: Env): { key: string; model: string; endpoint?: string } | null {
  const base = env.OPENROUTER_BASE_URL ?? '';
  const viaGateway = Boolean(base) && !base.includes('openrouter.ai');
  const key = viaGateway ? (env.AI_GATEWAY_API_KEY ?? env.OPENROUTER_API_KEY) : env.OPENROUTER_API_KEY;
  if (!key) return null;
  return { key, model: env.OPENROUTER_MODEL || DEFAULT_OPENROUTER_MODEL, ...(base ? { endpoint: base } : {}) };
}

/**
 * Words that appear in nearly every listing for a brand and therefore carry no
 * identity: keeping a row because it says "Louis Vuitton" is how unrelated bags
 * end up in results with a price attached.
 */
const LISTING_STOPWORDS = new Set(['louis', 'vuitton', 'gucci', 'chanel', 'hermes', 'dior', 'prada',
  'bags', 'bag', 'women', 'womens', 'men', 'mens', 'the', 'and', 'with', 'for', 'from', 'new',
  'pre', 'owned', 'authentic', 'genuine', 'luxury', 'designer', 'sale', 'used', 'leather', 'canvas',
  // House patterns are shared by most of a brand's catalogue and so carry no identity.
  'monogram', 'damier', 'checkered', 'multicolor']);

export function identityTokens(value: string): string[] {
  return [...new Set((value || '').toLowerCase().match(/[a-z0-9]{4,}/g) ?? [])]
    .filter((token) => !LISTING_STOPWORDS.has(token));
}

/** Does an unverified marketplace row actually describe the identified product? */
export function sharesIdentity(product: { title?: string | null; model?: string | null; brand?: string | null }, tokens: string[]): boolean {
  if (!tokens.length) return true;
  const listingTokens = new Set(identityTokens(`${product.title ?? ''} ${product.model ?? ''} ${product.brand ?? ''}`));
  const shared = tokens.filter((token) => listingTokens.has(token)).length;
  return shared >= 2;
}

export function verifierOptions(env: Pick<Env, 'VERIFIER_CONCURRENCY' | 'VERIFIER_PACING_MS' | 'VERIFIER_MAX_ATTEMPTS' | 'VERIFIER_STRUCTURED_OUTPUT' | 'SCOOP_AI_GATEWAY_ENABLED' | 'CLOUDFLARE_ACCOUNT_ID' | 'CLOUDFLARE_AI_GATEWAY_RUN_TOKEN'> & { OPENROUTER_BASE_URL?: string; PRIVACY_FALLBACK_MODEL?: string; VERIFIER_TIME_BUDGET_MS?: string }, useOpenRouter: boolean): VerifierOptions {
  const concurrency = Number(env.VERIFIER_CONCURRENCY);
  const pacing = Number(env.VERIFIER_PACING_MS);
  const attempts = Number(env.VERIFIER_MAX_ATTEMPTS);
  return {
    provider: useOpenRouter ? 'openrouter' : 'gemini',
    ...(env.SCOOP_AI_GATEWAY_ENABLED === 'true' && env.CLOUDFLARE_ACCOUNT_ID && env.CLOUDFLARE_AI_GATEWAY_RUN_TOKEN ? { gateway: {
      accountId: env.CLOUDFLARE_ACCOUNT_ID, gatewayId: 'scoop' as const, provider: useOpenRouter ? 'openrouter' as const : 'google-ai-studio' as const,
      gatewayAuthToken: env.CLOUDFLARE_AI_GATEWAY_RUN_TOKEN,
    } } : {}),
    ...(env.OPENROUTER_BASE_URL ? { endpoint: env.OPENROUTER_BASE_URL } : {}),
    ...(env.PRIVACY_FALLBACK_MODEL ? { privacyFallbackModel: env.PRIVACY_FALLBACK_MODEL } : {}),
    ...(Number.isFinite(Number(env.VERIFIER_TIME_BUDGET_MS)) && Number(env.VERIFIER_TIME_BUDGET_MS) > 0
      ? { timeBudgetMs: Number(env.VERIFIER_TIME_BUDGET_MS) } : {}),
    ...(Number.isInteger(concurrency) && concurrency >= 1 && concurrency <= 4 ? { concurrency } : {}),
    ...(Number.isFinite(pacing) && pacing >= 0 && pacing <= 5000 ? { pacingMs: pacing } : {}),
    ...(Number.isInteger(attempts) && attempts >= 1 && attempts <= 3 ? { maxAttempts: attempts } : {}),
    ...(env.VERIFIER_STRUCTURED_OUTPUT === 'false' ? { structuredOutput: false } : {}),
  };
}

/** Presentation-only cap; evidence, identity and learning decisions are unchanged.
 * RELATED is not silently promoted into SIMILAR; only verified EXACT is demoted. */
export function alphaPresentationProducts<T extends ProductCandidate>(
  products: T[], env: Pick<Env, 'SCOOP_SIMILAR_ONLY'>,
): T[] {
  if (env.SCOOP_SIMILAR_ONLY !== 'true') return products;
  const presented = products.map(product => product.result_class !== 'EXACT' ? product : {
    ...product, result_class: 'SIMILAR' as const, relationship: 'SIMILAR' as const,
    verification_reasons: [...(product.verification_reasons ?? []), 'Exact label withheld during alpha validation'],
  });
  // The creator's own product is the primary result; marketplace rows are
  // alternatives. Keep this presentation-only and stable for equal ranks.
  const rank = (product: T) => product.result_class === 'EXACT' ? 0
    : product.provenance === 'creator_verified' || product.id.startsWith('roster-candidate:') ? 1 : 2;
  return presented.slice().sort((a, b) => rank(a) - rank(b));
}

/**
 * Alpha commerce display gate: when the verifier cannot establish a visual
 * similarity, generic marketplace results are NOT evidence of a match.
 * Strong matches always take precedence; RELATED results require a specific,
 * independently described product model to appear as clearly labelled leads.
 * Nothing here upgrades identity or changes verification thresholds.
 */
export function alphaCommerceRelevance<T extends ProductCandidate>(
  products: T[], modelCandidate: string | null | undefined,
): T[] {
  const verified = products.filter(p => p.result_class === 'EXACT' || p.result_class === 'SIMILAR');
  if (verified.length) return verified;
  const tokenize = (value: string) => value.normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '').toLowerCase().match(/[a-z0-9]+/g) ?? [];
  const generic = new Set(['bag','bags','tote','handbag','purse','shoulder','crossbody','clutch','hobo','small','large','mm','pm','leather','canvas']);
  const modelTokens = tokenize(modelCandidate ?? '').filter(token => !generic.has(token));
  if (!modelTokens.length) return [];
  return products.filter(p => {
    if (p.result_class !== 'RELATED') return false;
    const title = new Set(tokenize(p.title ?? ''));
    return modelTokens.every(token => title.has(token));
  }).slice(0, 3);
}

/**
 * Final commerce gate. When the response already contains an identified product
 * (EXACT/SIMILAR), an unverified marketplace row only belongs there if it shares
 * distinctive identity with it. Rows that share nothing are how a $14,180 lehenga
 * and a box of nitrile gloves end up priced next to a Louis Vuitton trunk.
 */
export function dropUnrelatedCommerce<T extends ProductCandidate>(products: T[]): T[] {
  const verified = products.filter((product) => product.result_class === 'EXACT' || product.result_class === 'SIMILAR');
  if (!verified.length) return products;
  const anchors = [...new Set(verified.flatMap((product) =>
    identityTokens(`${product.title ?? ''} ${product.model ?? ''}`)))];
  if (!anchors.length) return products;
  return products.filter((product) => product.result_class !== 'RELATED' || sharesIdentity(product, anchors));
}

/** A reference image this worker can actually read: a public https URL or our own store. */
function isUsableReferenceUrl(url: string | null | undefined): url is string {
  return Boolean(url && (safeImageUrl(url) || url.includes('/product-reference/')));
}

/** Reference-store rows were written before https was enforced; the store is https. */
function normaliseReferenceUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  if (!url.startsWith('http://') || !url.includes('/product-reference/')) return url;
  // A loopback worker serves that store over http; upgrading it would break it.
  return /^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?\//.test(url) ? url : url.replace('http://', 'https://');
}

/**
 * An Exact from a narrowed roster is not an Exact. The family round compares
 * representatives, so the clicked variant may never have been examined; the
 * identity is still useful, but presenting it as Exact would claim a coverage the
 * click did not have. Evidence, identity and learning are unchanged.
 */
export function narrowedRosterProducts<T extends ProductCandidate>(products: T[], narrowed: boolean): T[] {
  if (!narrowed) return products;
  return products.map(product => product.result_class !== 'EXACT' ? product : {
    ...product, result_class: 'SIMILAR' as const, relationship: 'SIMILAR' as const,
    verification_reasons: [...(product.verification_reasons ?? []), 'Exact withheld: the family round narrowed this roster, so not every variant was compared'],
  });
}

type NamedCommerceProvider = { name: string; provider: CommerceProvider; tier: 'primary' | 'fallback' };
/** Provider attempts per click, retries included: an outage must not multiply cost. */
const VISION_ATTEMPTS_PER_REQUEST = 4;
/** The family round's image count. A Workers invocation allows 50 subrequests;
 * 20 representatives need about 40 (primary image plus fallback, then one model
 * call per six). Measured: 24 representatives exhausted the invocation before any
 * comparison completed, and those clicks returned an empty panel with cost 0. */
const FAMILY_ROUND_CANDIDATE_LIMIT = 20;
/** Commerce candidates compared per click, across every query. Each query used to
 * compare eight of its own, so a click with four query groups paid for 32 image
 * comparisons to fill a panel of about five offers. The cap keeps the strongest
 * ranked offers and bounds the spend. */
export const MAX_COMMERCE_COMPARISONS = 12;
// A 429 needs patience, not another immediate call: the gateway throttles bursts.
const VISION_RETRY_BACKOFF_MS = 900;

const corsHeaders = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'content-type,x-scoop-install-id,x-scoop-admin-session,x-scoop-alpha-token,x-scoop-extension-version', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS' };

type VisionProviderName = 'openrouter' | 'gemini' | 'groq-3.8' | 'groq-3.6' | 'cloudflare';
const visionCooldownUntil = new Map<VisionProviderName, number>();
const visionFailureReason = new Map<VisionProviderName, string>();

function visionCooldownMs(error: unknown): number {
  const reason = error instanceof VisionProviderError ? error.reason : 'PROVIDER_ERROR';
  if (reason === 'QUOTA_EXHAUSTED' || reason === 'PROVIDER_AUTH') return 15 * 60_000;
  // A 429 is usually a burst, not a broken account: shed load briefly and let the
  // next click try again. Quota exhaustion and auth still get a long cooldown.
  if (reason === 'RATE_LIMITED') return 15_000;
  if (reason === 'PROVIDER_5XX' || reason === 'PROVIDER_TIMEOUT') return 15_000;
  return 10_000;
}

function visionCircuitOpen(name: VisionProviderName): boolean {
  return (visionCooldownUntil.get(name) ?? 0) > Date.now();
}

function markVisionFailure(name: VisionProviderName, error: unknown) {
  const reason = error instanceof VisionProviderError ? error.reason : 'PROVIDER_ERROR';
  if (reason === 'PROVIDER_ERROR') {
    visionCooldownUntil.delete(name);
    visionFailureReason.delete(name);
    return;
  }
  visionCooldownUntil.set(name, Date.now() + visionCooldownMs(error));
  visionFailureReason.set(name, reason);
}

function markVisionSuccess(name: VisionProviderName) {
  visionCooldownUntil.delete(name);
  visionFailureReason.delete(name);
}
const jsonResponse = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
function logSafeError(error: unknown) { console.error('VCL API error', error instanceof Error ? { name: error.name, message: error.message } : { name: typeof error, message: String(error) }); }
function recordFailureState(stage: 'localization' | 'vision' | 'commerce', reason: string, retryable: boolean) {
  console.warn?.('Scoop failure state', { stage, reason: reason.slice(0, 80), retryable });
}

async function readAnalysisBody(request: Request): Promise<unknown> {
  const limit = 8_500_000;
  if (Number(request.headers.get('content-length')) > limit || !request.body) throw new Error('Invalid analysis body');
  const reader = request.body.getReader();
  const decoder = new TextDecoder();
  let size = 0; let text = '';
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > limit) { await reader.cancel(); throw new Error('Analysis body too large'); }
      text += decoder.decode(value, { stream: true });
    }
    return JSON.parse(text + decoder.decode());
  } finally { reader.releaseLock(); }
}

function dedupeProducts(products: ProductCandidate[]) {
  const seen = new Set<string>(); const out: ProductCandidate[] = [];
  for (const product of products) {
    // Merchant item IDs are stable even when affiliate/canonical URLs differ.
    // Prefer the freshest row with price data when duplicate offers are present.
    const provider = (product.provider || product.provenance?.split(':')[0] || 'unknown').trim().toLowerCase();
    const itemId = product.id?.trim();
    let destinationKey = product.destination ?? '';
    if (destinationKey) {
      try {
        const url = new URL(destinationKey);
        url.search = '';
        url.hash = '';
        destinationKey = url.toString().replace(/\/$/, '');
      } catch {}
    }
    const key = itemId ? `${provider}:${itemId}` : destinationKey || `${product.provenance}:unknown`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(product);
    if (out.length >= 8) break;
  }
  return out;
}

function normalizeContext(value: unknown): ProductContext | undefined {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return undefined;
  const v = value as Record<string, unknown>;
  return {
    platform: typeof v.platform === 'string' ? v.platform.slice(0, 40) : null,
    title: typeof v.title === 'string' ? v.title.slice(0, 300) : null,
    content_ref: typeof v.content_ref === 'string' ? normaliseContentRef(platformOf(v), v.content_ref) : null,
    timestamp_ms: typeof v.timestamp_ms === 'number' && Number.isFinite(v.timestamp_ms) && v.timestamp_ms >= 0 ? Math.round(v.timestamp_ms) : null,
  };
}

/**
 * Clients differ on whether the content reference carries its platform prefix:
 * the extension sends "youtube:<id>" while a partner roster is imported as
 * "youtube" + "<id>". Left alone, the roster is invisible to every real click.
 */
export function normaliseContentRef(platform: string | null, value: string): string {
  const ref = value.trim().slice(0, 180);
  const prefix = platform ? `${platform.toLowerCase()}:` : '';
  return prefix && ref.toLowerCase().startsWith(prefix) ? ref.slice(prefix.length) : ref;
}

function platformOf(v: Record<string, unknown>): string | null {
  return typeof v.platform === 'string' ? v.platform.slice(0, 40) : null;
}

function makeEbayAuth(creds: EbayCredentials): EbayAuth {
  return new EbayAuth({ clientId: creds.clientId, clientSecret: creds.clientSecret, sandbox: creds.sandbox });
}

function activeBraveKey(env?: Env): string | undefined {
  return env?.BRAVE_ENABLED === 'false' ? undefined : env?.BRAVE_SEARCH_API_KEY;
}

function commerceProviders(env: Env): NamedCommerceProvider[] {
  let serpapi: NamedCommerceProvider | null = null;
  if (env.SERPAPI_API_KEY) serpapi = { name: 'serpapi', provider: new SerpApiCommerceProvider(env.SERPAPI_API_KEY), tier: 'fallback' };

  let ebay: NamedCommerceProvider | null = null;
  const ebayCreds = resolveEbayCredentials(env);
  if (ebayCreds) ebay = { name: 'ebay', provider: new EbayCommerceProvider(makeEbayAuth(ebayCreds), 2500, env.EBAY_AFFILIATE_CAMPAIGN_ID), tier: 'primary' };

  let etsy: NamedCommerceProvider | null = null;
  const etsyCreds = resolveEtsyCredentials(env);
  if (etsyCreds) etsy = { name: 'etsy', provider: new EtsyCommerceProvider(etsyCreds), tier: 'primary' };

  let brave: NamedCommerceProvider | null = null;
  const braveCreds = env.BRAVE_ENABLED === 'false' ? null : resolveBraveCredentials(env);
  if (braveCreds) brave = { name: 'brave', provider: new BraveCommerceProvider(braveCreds.apiKey), tier: 'fallback' };

  if (env.COMMERCE_PROVIDER === 'serpapi') return serpapi ? [serpapi] : [];
  if (env.COMMERCE_PROVIDER === 'ebay') return ebay ? [ebay] : [];
  if (env.COMMERCE_PROVIDER === 'etsy') return etsy ? [etsy] : [];
  if (env.COMMERCE_PROVIDER === 'brave') return brave ? [brave] : [];
  return [ebay, etsy, serpapi, brave].filter((entry): entry is NamedCommerceProvider => Boolean(entry));
}

function curatedCommerceProvider(products: readonly RemoteRosterProduct[]): NamedCommerceProvider {
  const candidates: ProductCandidate[] = products.map((product) => ({
    id: product.id,
    title: product.title,
    brand: product.brand ?? null,
    model: null,
    category: 'Apparel',
    image_reference: product.image ?? null,
    image_references: product.image ? [product.image] : [],
    provenance: 'description_roster',
    destination: product.destination,
    price: product.price ?? null,
    currency: product.currency ?? 'USD',
    result_class: 'RELATED',
    relationship: 'RELATED',
    metadata: { ...(product.brand ? { brand: product.brand } : {}), ...(product.colour ? { color: product.colour } : {}) },
    provider: product.brand ? product.brand.toLowerCase() : 'curated',
  }));
  return { name: 'curated', tier: 'primary', provider: { search: async () => candidates } };
}

/**
 * Roster intake looks up seller pages, marketplace listings and reference images.
 * Etsy is excluded: its API images/data must not become permanent catalog assets.
 */
function rosterIntakeDependencies(env: Env): IntakeDependencies {
  const providers = commerceProviders(env).filter(({ name }) => name !== 'etsy');
  return {
    metadata: (url) => fetchPartnerCatalogMetadata(url).catch(() => null),
    imageLoads: async (url) => Boolean(await fetchCatalogImage(url).catch(() => null)),
    search: async (query) => {
      const settled = await Promise.allSettled(providers.map(async ({ name, provider }) => {
        return (await provider.search(query)).map((hit): IntakeSearchHit => ({ ...hit, provider: hit.provider || name }));
      }));
      return settled.flatMap(result => result.status === 'fulfilled' ? result.value : []).slice(0, 40);
    },
  };
}

const ETSY_ELIGIBLE_CATEGORIES = new Set(['apparel', 'fashion', 'shoes', 'watches', 'bags', 'jewelry', 'accessories', 'vintage', 'handmade']);

function isEtsyEligible(query: ProductQuery): boolean {
  const category = (query.category ?? '').toLowerCase();
  const subcategory = (query.subcategory ?? '').toLowerCase();
  if (ETSY_ELIGIBLE_CATEGORIES.has(category) || ETSY_ELIGIBLE_CATEGORIES.has(subcategory)) return true;
  const normalized = [canonical('category', category), canonical('category', subcategory)];
  if (normalized.some(value => value && ['apparel', 'shoes', 'watch', 'bag'].includes(value))) return true;
  const text = `${category} ${subcategory} ${query.query}`.toLowerCase();
  for (const eligible of ETSY_ELIGIBLE_CATEGORIES) if (text.includes(eligible)) return true;
  return false;
}

function filterByCategory(providers: NamedCommerceProvider[], query: ProductQuery): NamedCommerceProvider[] {
  return providers.filter((p) => p.name !== 'etsy' || isEtsyEligible(query));
}

const SIMILAR_CANDIDATE_THRESHOLD = 3;
const SUFFICIENT_CANDIDATE_THRESHOLD = 3;

function verifiedIdentityKey(value: string | null | undefined): string {
  return (value ?? '').toLowerCase().replace(/[^a-z0-9]+/g, '');
}

function verifiedSourceProviderName(value: string | null | undefined, destination?: string | null): string {
  const raw = (value ?? '').trim().toLowerCase();
  const root = raw.split(':', 1)[0];
  if (root === 'ebay' || root === 'etsy' || root === 'serpapi' || root === 'brave') return root;

  // Older admin-verified rows can carry internal provenance (for example
  // "admin_verified") instead of the merchant provider. Recover the merchant
  // from the verified destination so exact-item hydration still runs.
  if (destination) {
    try {
      const host = new URL(destination).hostname.toLowerCase().replace(/^www\./, '');
      if (host === 'ebay.com' || host.endsWith('.ebay.com')) return 'ebay';
      if (host === 'etsy.com' || host.endsWith('.etsy.com')) return 'etsy';
    } catch {}
  }
  return '';
}

function verifiedOfferHasExactIdentity(mapping: VerifiedProductMapping, product: ProductCandidate): boolean {
  const expectedModel = verifiedIdentityKey(mapping.product_id);
  if (!expectedModel) return false;
  // A video-local handle can only match by being the very same listing.
  const comparable = mapping.identity_scope !== 'video_local';
  if (comparable && product.model && verifiedIdentityKey(product.model) === expectedModel) return true;
  if (comparable && product.id && verifiedIdentityKey(product.id) === expectedModel) return true;
  if (product.destination && mapping.destination) {
    try {
      const actual = new URL(product.destination);
      const expected = new URL(mapping.destination);
      if (actual.origin === expected.origin && actual.pathname.replace(/\/$/, '') === expected.pathname.replace(/\/$/, '')) return true;
    } catch {}
  }
  return false;
}

const verifiedSourceImageCache = new Map<string, { image: string | null; expires_at: number }>();

function safeVerifiedSourceUrl(value: string): URL | null {
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
    const host = url.hostname.toLowerCase();
    if (host === 'localhost' || host.endsWith('.local') || /^127\./.test(host) || /^10\./.test(host)
      || /^192\.168\./.test(host) || /^169\.254\./.test(host)
      || /^172\.(1[6-9]|2\d|3[01])\./.test(host) || host === '::1') return null;
    return url;
  } catch {
    return null;
  }
}

function sourceImageFromHtml(html: string, base: URL): string | null {
  const tags = html.match(/<meta\b[^>]*>/gi) ?? [];
  for (const tag of tags) {
    const property = tag.match(/\b(?:property|name)\s*=\s*["']([^"']+)["']/i)?.[1]?.toLowerCase();
    if (property !== 'og:image' && property !== 'og:image:secure_url' && property !== 'twitter:image') continue;
    const content = tag.match(/\bcontent\s*=\s*["']([^"']+)["']/i)?.[1];
    if (!content) continue;
    try {
      const image = new URL(content.replace(/&amp;/g, '&'), base);
      if (image.protocol === 'https:' || image.protocol === 'http:') return image.toString();
    } catch {}
  }

  // Some storefronts do not expose social image metadata early in the response.
  // Fall back to the first real product image in the page rather than leaving a
  // verified product visually blank. This remains source-backed, not hardcoded.
  const imageTags = html.match(/<img\b[^>]*>/gi) ?? [];
  const preferred = imageTags.find((tag) =>
    /cdn\.shopify\.com/i.test(tag)
    && /(?:product|shirt|dress|leeward|steel blue|tonal texture)/i.test(tag),
  ) ?? imageTags.find((tag) => /cdn\.shopify\.com/i.test(tag));
  if (preferred) {
    const src = preferred.match(/\b(?:src|data-src)\s*=\s*["']([^"']+)["']/i)?.[1]
      ?? preferred.match(/\bsrcset\s*=\s*["']([^"' ,]+)/i)?.[1];
    if (src) {
      try {
        const image = new URL(src.replace(/&amp;/g, '&'), base);
        if (image.protocol === 'https:' || image.protocol === 'http:') return image.toString();
      } catch {}
    }
  }
  return null;
}

async function sourceImageForVerifiedMapping(mapping: VerifiedProductMapping, ledger?: SubrequestLedger): Promise<string | null> {
  if (mapping.image_reference) return mapping.image_reference;
  const source = safeVerifiedSourceUrl(mapping.destination);
  if (!source) return null;
  const cached = verifiedSourceImageCache.get(source.toString());
  if (cached && cached.expires_at > Date.now()) return cached.image;

  if (ledger && !ledger.reserve('page')) return null;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 1800);
  try {
    const response = await fetch(source.toString(), {
      redirect: 'follow',
      signal: controller.signal,
      headers: { accept: 'text/html,application/xhtml+xml' },
    });
    if (!response.ok || !(response.headers.get('content-type') ?? '').toLowerCase().includes('text/html')) {
      verifiedSourceImageCache.set(source.toString(), { image: null, expires_at: Date.now() + 5 * 60_000 });
      return null;
    }
    const reader = response.body?.getReader();
    if (!reader) return null;
    const decoder = new TextDecoder();
    let html = '';
    let bytes = 0;
    while (bytes < 300_000) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      html += decoder.decode(value, { stream: true });
      if (/<meta\b[^>]*(?:og:image|twitter:image)/i.test(html) || /<img\b[^>]*cdn\.shopify\.com/i.test(html)) break;
    }
    try { await reader.cancel(); } catch {}
    html += decoder.decode();
    const image = sourceImageFromHtml(html, new URL(response.url || source.toString()));
    verifiedSourceImageCache.set(source.toString(), { image, expires_at: Date.now() + (image ? 30 * 60_000 : 5 * 60_000) });
    return image;
  } catch {
    verifiedSourceImageCache.set(source.toString(), { image: null, expires_at: Date.now() + 5 * 60_000 });
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

export async function refreshVerifiedOffers(
  providers: NamedCommerceProvider[],
  mapping: VerifiedProductMapping,
  visual?: {
    env: Env;
    description: ReturnType<typeof normalizeObjectDescription>;
    context?: ProductContext;
    sourceImage?: ReturnType<typeof parseSourceImage>;
  },
  ledger?: SubrequestLedger,
): Promise<{
  products: ProductCandidate[];
  providers_used: string[];
  commerce_calls: Record<string, number>;
  provider_retrieval_ms: number;
  verification_usage?: {
    provider: string;
    model: string;
    requests: number;
    prompt_tokens: number;
    completion_tokens: number;
    total_tokens: number;
    cost_usd?: number;
  };
  visual_compared?: number;
}> {
  const started = Date.now();
  const sourceProviderName = verifiedSourceProviderName(mapping.provider, mapping.destination);
  const sourceProviders = sourceProviderName
    ? providers.filter(({ name }) => name.toLowerCase() === sourceProviderName)
    : [];

  const providersUsed: string[] = [];
  const commerceCalls: Record<string, number> = {};

  let exactSource: ProductCandidate | null = null;
  let canonicalModel: string | null = null;

  const exactLookupSource = sourceProviders.find(({ provider }) =>
    typeof (provider as CommerceProvider & { getItemById?: unknown }).getItemById === 'function',
  );
  // A video-local roster handle is not a product code: never send it to a
  // merchant as a query or model, and never treat it as a merchant item id.
  const videoLocal = mapping.identity_scope === 'video_local';
  if (exactLookupSource && !(videoLocal && exactLookupSource.name !== 'ebay')) {
    const query: ProductQuery = {
      query: (videoLocal ? null : mapping.product_id) || mapping.title,
      category: mapping.object_type,
      subcategory: mapping.object_type,
      brand: mapping.brand || null,
      model: videoLocal ? null : mapping.product_id || null,
      attributes: [],
    };
    providersUsed.push(exactLookupSource.name);
    commerceCalls[exactLookupSource.name] = (commerceCalls[exactLookupSource.name] ?? 0) + 1;
    const exactLookup = (exactLookupSource.provider as CommerceProvider & {
      getItemById(itemId: string, query: ProductQuery): Promise<ProductCandidate | null>;
    }).getItemById.bind(exactLookupSource.provider);

    // Older promoted mappings may store a canonical SKU in product_id rather than
    // the merchant listing ID. Recover the eBay item ID from the saved URL first.
    let lookupItemId = mapping.product_id;
    if (exactLookupSource.name === 'ebay') {
      lookupItemId = ebayItemIdForLiveLookup(mapping.product_id, mapping.destination);
    }
    exactSource = ledger && !ledger.reserve('commerce') ? null : await exactLookup(lookupItemId, query).catch(() => null);
    if (exactSource?.model) canonicalModel = exactSource.model;
  }

  const merchantMetadata = exactSource?.price
    ? null
    : ledger && !ledger.reserve('page') ? null : await fetchProductPageMetadata(mapping.destination).catch(() => null);
  const sourceImage = exactSource?.image_reference
    ?? mapping.image_reference
    ?? merchantMetadata?.image_reference
    ?? await sourceImageForVerifiedMapping(mapping)
    ?? (ledger && !ledger.reserve('commerce') ? null : await recoverVerifiedProductImage(activeBraveKey(visual?.env), mapping));
  const hydratedMapping: VerifiedProductMapping = {
    ...mapping,
    ...(sourceImage ? { image_reference: sourceImage } : {}),
    ...(merchantMetadata?.price ? { price: merchantMetadata.price } : {}),
    ...(merchantMetadata?.currency ? { currency: merchantMetadata.currency } : {}),
  };

  // Older Product Memory rows may predate cached commerce metadata. As soon as a
  // later refresh successfully recovers image/price, persist it so future hits do
  // not depend on the merchant page being fetchable again.
  const metadataImproved = Boolean(
    (hydratedMapping.image_reference && hydratedMapping.image_reference !== mapping.image_reference)
    || (hydratedMapping.price && hydratedMapping.price !== mapping.price)
    || (hydratedMapping.currency && hydratedMapping.currency !== mapping.currency)
  );
  if (metadataImproved && visual?.env && mapping.provenance === 'admin_verified') {
    await persistAdminVerifiedMapping(visual.env, hydratedMapping).catch(() => hydratedMapping);
  }

  const fallback = verifiedMappingProduct(hydratedMapping);

  const identityKey = videoLocal
    ? `video-local:${verifiedIdentityKey(mapping.product_id)}`
    : `verified:${verifiedIdentityKey(canonicalModel) || verifiedIdentityKey(mapping.product_id)}`;
  const makeExact = (product: ProductCandidate, reason = videoLocal
    ? 'partner-listed variant for this video; same listing'
    : `${mapping.provenance} product identity; same verified SKU/model`): ProductCandidate => ({
    ...product,
    result_class: 'EXACT',
    relationship: 'EXACT',
    provenance: mapping.provenance,
    provider: product.provider || mapping.provider || undefined,
    identity_key: identityKey,
    verification_status: product.verification_status ?? 'metadata_only',
    verification_score: 100,
    verification_reasons: [...(product.verification_reasons ?? []), reason],
  });

  const canonicalProduct = exactSource
    ? makeExact({
        ...exactSource,
        title: mapping.title || exactSource.title,
        brand: mapping.brand || exactSource.brand,
        image_reference: exactSource.image_reference || sourceImage,
      })
    : fallback;

  if (!providers.length) {
    return { products: [canonicalProduct], providers_used: providersUsed, commerce_calls: commerceCalls, provider_retrieval_ms: Date.now() - started };
  }

  // A canonical product is the anchor. Search all configured commerce providers
  // with product-level identity evidence, not the original merchant item id.
  const searchIdentity = videoLocal ? null : canonicalModel || mapping.product_id || null;
  const searchQuery: ProductQuery = {
    query: searchIdentity || mapping.title,
    category: mapping.object_type,
    subcategory: mapping.object_type,
    brand: mapping.brand || null,
    model: searchIdentity,
    attributes: [],
  };

  const batches = await Promise.all(providers.map(async ({ name, provider }) => {
    if (ledger && !ledger.reserve('commerce')) return [];
    providersUsed.push(name);
    commerceCalls[name] = (commerceCalls[name] ?? 0) + 1;
    try {
      return await provider.search(searchQuery);
    } catch (error) {
      if (!(error instanceof CommerceNoResultsError)) logSafeError(error);
      return [];
    }
  }));

  const candidates = dedupeProducts(batches.flat());
  const expectedSku = videoLocal ? '' : verifiedIdentityKey(canonicalModel || mapping.product_id);
  const metadataExact: ProductCandidate[] = [];
  const needsVisual: ProductCandidate[] = [];

  for (const product of candidates) {
    if (exactSource?.id && product.id === exactSource.id) {
      metadataExact.push(makeExact(product));
      continue;
    }
    if (product.model && expectedSku && verifiedIdentityKey(product.model) === expectedSku) {
      metadataExact.push(makeExact(product));
      continue;
    }
    if (verifiedOfferHasExactIdentity(mapping, product)) {
      metadataExact.push(makeExact(product));
      continue;
    }
    if (!product.image_reference) continue;
    if (visual && !highConfidenceMetadataContradiction(visual.description, product)) needsVisual.push(product);
  }

  let visualExact: ProductCandidate[] = [];
  const offerComparisonsForRelationship = new Map<string, ImageComparison | undefined>();
  let verificationUsage: {
    provider: string;
    model: string;
    requests: number;
    prompt_tokens: number;
    completion_tokens: number;
    total_tokens: number;
    cost_usd?: number;
  } | undefined;
  let visualCompared = 0;

  if (visual?.sourceImage && needsVisual.length) {
    const visionRoute = visual.env.VISION_PROVIDER === 'openrouter' ? openAIVisionCredentials(visual.env) : null;
    const useOpenRouter = Boolean(visionRoute);
    const key = visionRoute?.key ?? visual.env.GEMINI_API_KEY;
    if (key) {
      const model = useOpenRouter
        ? (visual.env.OPENROUTER_MODEL || DEFAULT_OPENROUTER_MODEL)
        : (visual.env.GEMINI_MODEL || 'gemini-3.5-flash-lite');
      const images = await compareCandidateImages(
        key,
        model,
        visual.sourceImage,
        visual.description,
        needsVisual.slice(0, 8),
        visual.context,
        ledger ? { ...imageRequestBudget(), ledger } : imageRequestBudget(),
        verifierOptions(visual.env, useOpenRouter),
      ).catch(() => null);

      if (images) {
        verificationUsage = images.usage;
        visualCompared = images.compared;
        const comparedProducts = needsVisual.slice(0, 8);
        const offerComparisons = new Map<string, ImageComparison | undefined>(
          comparedProducts.map((product) => [product.id, images.comparisons.get(candidateKey(product))]),
        );
        for (const [id, comparison] of offerComparisons) offerComparisonsForRelationship.set(id, comparison);
        visualExact = comparedProducts.flatMap((product) => {
          const comparison = offerComparisons.get(product.id);
          if (!comparison || !visual) return [];
          const relationship = classifyCanonicalRelationship(visual.description, product, comparison);
          if (relationship !== 'EXACT') return [];
          return [makeExact({
            ...product,
            verification_status: 'multimodal',
            verification_image_similarity: comparison.similarity,
            verification_image_confidence: comparison.confidence,
          }, 'visual match to the verified canonical product')];
        });
      }
    }
  }

  const exactOfferIds = new Set(visualExact.map((product) => product.id));
  const visualAlternatives = needsVisual.slice(0, 8).flatMap((product): ProductCandidate[] => {
    if (exactOfferIds.has(product.id)) return [];
    const comparison = offerComparisonsForRelationship.get(product.id);
    if (!comparison || !visual) return [];
    const relationship = classifyCanonicalRelationship(visual.description, product, comparison);
    return [{
      ...product,
      result_class: relationship,
      relationship,
      verification_status: 'multimodal',
      verification_image_similarity: comparison.similarity,
      verification_image_confidence: comparison.confidence,
      verification_reasons: [
        ...(product.verification_reasons ?? []),
        relationship === 'SIMILAR'
          ? 'Same product idea/design family, but canonical identity was not confirmed'
          : 'Related product; canonical design identity was not confirmed',
      ],
    }];
  });

  // Canonical memory is also a durable pool of merchant offers that already
  // earned Exact. Read those refs back into results so a provider miss or a
  // previously deleted timestamp mapping cannot strand a verified offer.
  let rememberedExact: ProductCandidate[] = [];
  if (mapping.canonical_key && visual?.env) {
    const remembered = await durableCanonicalProductIdentity(visual.env, mapping.canonical_key).catch(() => null);
    if (remembered) {
      rememberedExact = remembered.merchant_refs
        .filter((ref) => Boolean(ref.destination))
        .map((ref) => makeExact({
          id: ref.item_id || ref.destination,
          title: remembered.title,
          brand: remembered.brand,
          model: remembered.model,
          category: remembered.object_type,
          image_reference: ref.image_reference,
          provenance: remembered.provenance,
          provider: ref.source || undefined,
          destination: ref.destination,
          price: null,
          currency: null,
          result_class: 'EXACT',
          metadata: {
            ...(remembered.brand ? { brand: remembered.brand } : {}),
            ...(remembered.model ? { model: remembered.model } : {}),
            category: remembered.object_type,
            ...(remembered.color ? { color: remembered.color } : {}),
            ...(remembered.material ? { material: remembered.material } : {}),
          },
        }, 'previously verified merchant offer from canonical memory'));
    }
  }

  // Provider rows carry current price/currency. Put them ahead of remembered
  // canonical rows so dedupe keeps live commerce data for the same seller/item.
  // Hydrate every remembered eBay Exact from Browse before rendering it.
  // Canonical memory intentionally does not own volatile price data, so a
  // remembered row must never be the final source of truth for price/currency.
  if (mapping.canonical_key && visual?.env && rememberedExact.length) {
    const ebay = providers.find(({ name, provider }) =>
      name === 'ebay' && typeof (provider as CommerceProvider & { getItemById?: unknown }).getItemById === 'function',
    );
    if (ebay) {
      const getItemById = (ebay.provider as CommerceProvider & {
        getItemById(itemId: string, query: ProductQuery): Promise<ProductCandidate | null>;
      }).getItemById.bind(ebay.provider);
      const query: ProductQuery = {
        query: mapping.title,
        category: mapping.object_type,
        subcategory: mapping.object_type,
        brand: mapping.brand || null,
        model: canonicalModel,
        attributes: [],
      };
      rememberedExact = await Promise.all(rememberedExact.map(async (product) => {
        const provider = verifiedSourceProviderName(product.provider || product.provenance, product.destination);
        if (provider !== 'ebay') return product;
        const itemId = ebayItemIdForLiveLookup(product.id, product.destination);
        if (!itemId) return product;
        if (ledger && !ledger.reserve('commerce')) return product;
        commerceCalls.ebay = (commerceCalls.ebay ?? 0) + 1;
        if (!providersUsed.includes('ebay')) providersUsed.push('ebay');
        const live = await getItemById(itemId, query).catch(() => null);
        return live ? makeExact({
          ...product,
          ...live,
          title: product.title || live.title,
          brand: product.brand || live.brand,
          image_reference: live.image_reference || product.image_reference,
        }, 'live eBay offer for previously verified canonical product') : product;
      }));
    }
  }

  // One canonical identity must render as one Exact product card.
  // Merchant rows and remembered offers are evidence/offers for that identity,
  // not additional Exact products. Preserve their freshest image/price on the
  // canonical card, then keep genuinely different products as Similar/Related.
  const exactEvidence = [...metadataExact, ...visualExact, ...rememberedExact];
  const pricedExact = exactEvidence.find((product) => Boolean(product.price));
  const imagedExact = exactEvidence.find((product) => Boolean(product.image_reference));
  const canonicalExact: ProductCandidate = {
    ...canonicalProduct,
    image_reference: canonicalProduct.image_reference
      || mapping.image_reference
      || imagedExact?.image_reference
      || sourceImage
      || null,
    price: canonicalProduct.price ?? pricedExact?.price ?? null,
    currency: canonicalProduct.currency ?? pricedExact?.currency ?? null,
  };

  // If exact-SKU commerce search recovered richer metadata than the original
  // merchant page fetch, write it back to Product Memory as well.
  if (visual?.env && mapping.provenance === 'admin_verified') {
    const enrichedFromOffers: VerifiedProductMapping = {
      ...mapping,
      ...(canonicalExact.image_reference ? { image_reference: canonicalExact.image_reference } : {}),
      ...(canonicalExact.price ? { price: canonicalExact.price } : {}),
      ...(canonicalExact.currency ? { currency: canonicalExact.currency } : {}),
    };
    const offerMetadataImproved = Boolean(
      (enrichedFromOffers.image_reference && enrichedFromOffers.image_reference !== mapping.image_reference)
      || (enrichedFromOffers.price && enrichedFromOffers.price !== mapping.price)
      || (enrichedFromOffers.currency && enrichedFromOffers.currency !== mapping.currency)
    );
    if (offerMetadataImproved) {
      await persistAdminVerifiedMapping(visual.env, enrichedFromOffers).catch(() => enrichedFromOffers);
    }
  }

  // The creator/roster card is the anchor. A resale offer must not outrank it by
  // claiming Exact while the roster identity itself is only Similar; when the
  // canonical card is not Exact, keep alternate offers in the Similar tier too.
  const canonicalIsExact = canonicalExact.result_class === 'EXACT';
  const offerProducts = visualAlternatives.map((product) =>
    !canonicalIsExact && product.result_class === 'EXACT'
      ? {
          ...product,
          result_class: 'SIMILAR' as const,
          relationship: 'SIMILAR' as const,
          verification_reasons: [
            ...(product.verification_reasons ?? []),
            'Resale offer cannot be Exact while the creator roster identity is only Similar',
          ],
        }
      : product,
  );
  const exactProducts = dedupeProducts([canonicalExact, ...offerProducts]).slice(0, 8);

  // Teach canonical memory which merchant offers have now independently passed.
  if (mapping.canonical_key && visual?.env && visualExact.length) {
    const existing = await durableCanonicalProductIdentity(visual.env, mapping.canonical_key).catch(() => null);
    if (existing) {
      const learned: CanonicalProductIdentity = {
        ...existing,
        verified_at: new Date().toISOString(),
        merchant_refs: visualExact.map((product) => ({
          source: product.provider || product.provenance || null,
          item_id: product.id || null,
          destination: product.destination ?? '',
          image_reference: product.image_reference ?? null,
        })).filter((ref) => Boolean(ref.destination)),
      };
      await persistCanonicalProductIdentity(visual.env, learned).catch(() => null);
    }
  }

  return {
    products: exactProducts,
    providers_used: [...new Set(providersUsed)],
    commerce_calls: commerceCalls,
    provider_retrieval_ms: Date.now() - started,
    ...(verificationUsage ? { verification_usage: verificationUsage } : {}),
    visual_compared: visualCompared,
  };
}

type SameVideoVisualCheck = {
  retrieval?: {
    roster_count: number; retrieved_keys: string[]; verified_keys: string[]; unresolved_keys: string[];
    truncated?: boolean;
    family_stage?: { families: number; compared: number; advancing: string[]; best_similarity?: number | null; best_confidence?: number | null };
    /** Why rows in play did not reach the verifier. Counts only. */
    coverage?: { shortlisted: number; comparable_rows: number; compared: number; skipped: Record<string, number>; preview?: { t: string; s: number | null }[] };
    /** What the SIMILAR suggestion gate admitted and which attribute vetoed the rest. Counts only. */
    suggestion_gate?: { compared: number; admitted: number; material_readings_differ: number; vetoed: Record<string, number> };
    /** Hash of the image input (primary URL + fallback order) per canonical key. */
    candidate_images?: Record<string, string>;
    image_hosts?: Record<string, number>;
  };
  comparisons?: Record<string, ImageComparison>;
  /** The ranked comparisons this click actually produced, for calibration. */
  top_scores?: { t: string; s: number; c: number }[];
  /** Rejections by reason, and how many rows the gates turned away. */
  rejected?: number;
  contradictions?: Record<string, number>;
  /** The head-to-head round, when one ran: how many rivals, and how it ended. */
  head_to_head?: { rivals: number; outcome: SameVideoReuseDecision['reason']; comparisons: Record<string, ImageComparison> };
  decision: SameVideoReuseDecision;
  compared: number;
  failures: number;
  failure_reasons: Record<string, number>;
  billing?: { status: number; model: string; provider: string | null; message: string | null; limit_source: string | null; max_tokens: number | null };
  usage?: {
    provider: string;
    model: string;
    requests: number;
    prompt_tokens: number;
    completion_tokens: number;
    total_tokens: number;
    cost_usd?: number;
  };
  timing?: {
    image_fetch_ms: number;
    model_ms: number;
    total_ms: number;
    batches: Array<{
      batch_index: number;
      candidates: number;
      images_loaded: number;
      comparisons: number;
      image_fetch_ms: number;
      model_ms: number;
      total_ms: number;
    }>;
  };
};

/** How much of the verifier actually ran, independent of whether anything matched.
 * A blocked provider is not a no-match, and a click with some failed batches is not
 * a clean result. */
export type ProviderOutcome = 'OK' | 'PARTIAL_FAILURE' | 'PROVIDER_BLOCKED' | 'NO_MATCH';
const BLOCKING_PROVIDER_REASONS = new Set(['billing_unavailable', 'model_http_401', 'model_http_403', 'model_privacy_unavailable']);
export function providerOutcome(input: {
  unavailable?: string | null;
  compared: number;
  visible: number;
  completed: boolean;
  sawFailure: boolean;
}): ProviderOutcome {
  if (input.unavailable && BLOCKING_PROVIDER_REASONS.has(input.unavailable)) {
    return input.compared > 0 || input.visible > 0 ? 'PARTIAL_FAILURE' : 'PROVIDER_BLOCKED';
  }
  if (input.unavailable) return input.compared > 0 || input.visible > 0 ? 'PARTIAL_FAILURE' : 'OK';
  if (input.visible === 0 && input.completed && !input.sawFailure) return 'NO_MATCH';
  return 'OK';
}

/** A family counts as identified only when a representative actually reached the
 * firm-reading bar. The advance list can contain families that were merely never
 * examined; on an out-of-roster crop that made the family gate admit a 0.65
 * likeness (Pochette Metis → Multipass). */
export const FAMILY_IDENTIFIED_SIMILARITY = 0.8;
export function rosterFamilyIdentified(stage: { advancing?: string[]; best_similarity?: number | null } | null | undefined): boolean {
  return Boolean(stage && (stage.advancing?.length ?? 0) > 0
    && (stage.best_similarity ?? 0) >= FAMILY_IDENTIFIED_SIMILARITY);
}

/** Variants whose declared colour contradicts the colour the verifier read from
 * the crop cannot pass the colour veto. Returns the rows still worth comparing:
 * unknown colours always stay, and a filter that would leave fewer than two rows
 * is not applied. */
export function rowsCompatibleWithObservedColor(
  rows: SameVideoCanonicalCandidate[],
  observed: string | null,
): { kept: SameVideoCanonicalCandidate[]; dropped: number } {
  if (!observed || rows.length <= 4) return { kept: rows, dropped: 0 };
  const kept = rows.filter((row) => {
    const declared = canonical('color', row.identity.color);
    return !declared || compatible('color', observed, declared);
  });
  if (kept.length < 2 || kept.length === rows.length) return { kept: rows, dropped: 0 };
  return { kept, dropped: rows.length - kept.length };
}

/** Stable, non-cryptographic hash of the image URLs a comparison was set up
 * with. Detects a different primary image or fallback order between runs without
 * storing the URLs themselves. */
export function imageUrlHash(value: string): string {
  let hash = 2166136261 >>> 0;
  for (let index = 0; index < value.length; index++) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619) >>> 0;
  }
  return hash.toString(16).padStart(8, '0');
}

/** Raw product-attribute readings for variance analysis: value, confidence and
 * basis only, plus the hash of the image input. No titles, destinations or URLs. */
export function candidateReadings(
  comparisons: Record<string, ImageComparison> | undefined,
  imageHashes?: Record<string, string> | null,
) {
  const observation = (value: ImageComparison['source']['material']) => value
    ? [String(value.value ?? '').slice(0, 40), Math.round(value.confidence * 100) / 100, value.basis] : null;
  return Object.entries(comparisons ?? {}).slice(0, 40).map(([key, comparison]) => ({
    k: key.slice(0, 120), s: comparison.similarity, c: comparison.confidence,
    img: imageHashes?.[key] ?? null,
    source: { material: observation(comparison.source?.material), color: observation(comparison.source?.color) },
    candidate: { material: observation(comparison.candidate?.material), color: observation(comparison.candidate?.color) },
    veto: criticalContradictionKey(comparison),
  }));
}

/**
 * A budget refusal is a reason to abstain from an identity claim, not a reason to
 * throw away comparisons that already succeeded. Dropping them here removed the
 * panel entirely: a candidate scored 0.92 and never reached assembly. Keep every
 * completed comparison (and the counts that explain what is missing) and abstain
 * with no mapping, so incomplete coverage can never become an EXACT.
 */
/** The image input a roster row's comparison was set up with: primary URL plus
 * fallback order, hashed. */
export function comparisonImageHashes(rows: Array<{ identity: { canonical_key: string }; product: ProductCandidate }>) {
  return Object.fromEntries(rows.map((row) => [
    row.identity.canonical_key,
    imageUrlHash((row.product.image_references ?? [row.product.image_reference ?? '']).join('|')),
  ]));
}

export function rosterBudgetAbstention(input: {
  retrieval: NonNullable<SameVideoVisualCheck['retrieval']>;
  shortlisted: SameVideoCanonicalCandidate[];
  comparisons: Map<string, ImageComparison>;
  comparable_rows: number;
  compared: number;
  failures: number;
  failure_reasons: Record<string, number>;
  skipped: Record<string, number>;
  usage?: SameVideoVisualCheck['usage'];
  timing?: SameVideoVisualCheck['timing'];
  candidate_images?: Record<string, string>;
}): SameVideoVisualCheck {
  return {
    decision: { mapping: null, canonical_key: null, confidence: 0, reason: 'roster_exceeds_visual_budget' },
    retrieval: {
      ...input.retrieval,
      truncated: true,
      ...(input.candidate_images ? { candidate_images: input.candidate_images } : {}),
      verified_keys: [...input.comparisons.keys()],
      unresolved_keys: unresolvedRosterCandidateKeys({ candidates: input.shortlisted, comparisons: input.comparisons }),
      coverage: {
        shortlisted: input.shortlisted.length,
        comparable_rows: input.comparable_rows,
        compared: input.compared,
        skipped: { ...input.skipped },
        preview: input.shortlisted.slice(0, 12).map((row) => ({
          t: String(row.identity.model ?? row.mapping.destination ?? '').slice(0, 64),
          s: input.comparisons.get(row.identity.canonical_key)?.similarity ?? null,
        })),
      },
    },
    comparisons: Object.fromEntries(input.comparisons),
    top_scores: [...input.comparisons].map(([key, comparison]) => ({
      k: key.slice(0, 120),
      t: String(input.shortlisted.find((row) => row.identity.canonical_key === key)?.identity.model ?? key).slice(0, 56),
      s: comparison.similarity, c: comparison.confidence,
    })).sort((a, b) => b.s - a.s).slice(0, 40),
    compared: input.compared,
    failures: input.failures,
    failure_reasons: { ...input.failure_reasons },
    ...(input.usage ? { usage: input.usage } : {}),
    ...(input.timing ? { timing: input.timing } : {}),
  };
}

async function confirmSameVideoReuseWithImage(
  env: Env,
  description: ReturnType<typeof normalizeObjectDescription>,
  context: ProductContext | undefined,
  sourceImage: ReturnType<typeof parseSourceImage>,
  candidates: SameVideoCanonicalCandidate[],
  ledger: SubrequestLedger = createSubrequestLedger(),
  localReferenceHost?: string,
): Promise<SameVideoVisualCheck> {
  const noDecision: SameVideoReuseDecision = {
    mapping: null,
    canonical_key: null,
    confidence: 0,
    reason: 'no_candidate',
  };
  // OCR/model matches nominate identities; they cannot bypass the visual check.
  // Unavailable comparison evidence keeps this production path fail-closed.
  const eligible = eligibleSameVideoCanonicalCandidates({ description, candidates });
  // Product Memory is evidence, not an exclusive answer set. A stale or previously
  // promoted sibling must never hide another canonical roster identity before
  // visual comparison. Rank the whole structurally valid roster instead.
  const visualCandidates = retrieveSameVideoRosterCandidates({
    description,
    candidates: eligible,
  });
  // The comparison ceiling is applied after the family round, to the candidates
  // that are actually compared. A roster larger than the ceiling is not a
  // retrieval failure: retrieval never drops a candidate on its own.
  const retrieval: NonNullable<SameVideoVisualCheck['retrieval']> = {
    roster_count: eligible.length, retrieved_keys: visualCandidates.map(row => row.identity.canonical_key),
    verified_keys: [], unresolved_keys: eligible.map(row => row.identity.canonical_key) };
  const empty = { decision: noDecision, compared: 0, failures: 0, failure_reasons: {}, retrieval };
  if (!visualCandidates.length || !sourceImage) {
    return { ...empty, decision: { ...noDecision, reason: visualCandidates.length ? 'visual_unavailable' : 'no_candidate' } };
  }

  const visionRoute = env.VISION_PROVIDER === 'openrouter' ? openAIVisionCredentials(env) : null;
  const useOpenRouter = Boolean(visionRoute);
  const key = visionRoute?.key ?? env.GEMINI_API_KEY;
  if (!key) return { ...empty, decision: { ...noDecision, reason: 'visual_unavailable' } };
  const model = useOpenRouter ? (env.OPENROUTER_MODEL || DEFAULT_OPENROUTER_MODEL) : (env.GEMINI_MODEL || 'gemini-3.5-flash-lite');

  const providers = commerceProviders(env);
  const budget = imageRequestBudget();
  budget.ledger = ledger;
  budget.localReferenceHost = localReferenceHost;
  // The verifier compares pixels with pixels. It is told which kind of object to
  // look at and nothing the upstream model guessed about it, and no page title:
  // it repeats those back as its own reading of the click, and that reading then
  // vetoes correctly matched roster products.
  const seen = rosterVerifierDescription(description);
  // Reference images live in this Worker's own asset store; reading them directly
  // avoids an HTTPS round-trip to ourselves, which is where roster rows were dying.
  const readAsset = (assetKey: string) => learningImage(env, assetKey, true);
  const verifierConfig = { ...verifierOptions(env, useOpenRouter), pixelOnlySource: true, readAsset,
    maxTokens: Number(env.VERIFIER_MAX_TOKENS ?? '') || 3000,
    batchSize: Number(env.VERIFIER_BATCH_SIZE ?? '') || 6 };

  // Family round, before any page is fetched. One representative per family is
  // compared using the image the roster already carries; only the families still
  // in play get their rows resolved and their variants compared. This is what
  // keeps a 41-variant roster inside the subrequest budget instead of resolving
  // 41 merchant pages to answer one click.
  const familyMap = new Map<string, SameVideoCanonicalCandidate[]>();
  for (const candidate of eligible) {
    const family = rosterFamilyKey(candidate.identity);
    const bucket = familyMap.get(family);
    if (bucket) bucket.push(candidate); else familyMap.set(family, [candidate]);
  }
  // The image the roster already carries, without fetching a page to find one.
  // Mirrors the row builder's preference order so the representative compared in
  // the family round is the same product that would be compared later.
  const storedImages = (candidate: SameVideoCanonicalCandidate): string[] => {
    const candidates = [
      normaliseReferenceUrl(preferredCanonicalReference(candidate.identity)),
      normaliseReferenceUrl(candidate.mapping.image_reference),
      ...(candidate.identity.visual_references ?? []).map((ref) => ref.image_url),
      ...candidate.identity.merchant_refs.map((ref) => normaliseReferenceUrl(ref.image_reference)),
      ...(candidate.mapping.reference_images ?? []),
    ].filter((url): url is string => Boolean(url && (safeImageUrl(url) || url.includes('/product-reference/'))));
    // Our own reference store first: merchant CDNs block datacenter egress and
    // rotate URLs, and a representative that cannot be fetched is not evidence.
    return [...new Set(candidates.sort((a, b) => Number(b.includes('/product-reference/')) - Number(a.includes('/product-reference/'))))];
  };
  const storedImage = (candidate: SameVideoCanonicalCandidate): string | null => storedImages(candidate)[0] ?? null;
  // Without a family round the entire roster has to be compared, or none of it:
  // a shortlist would leave the coverage gate unsatisfiable.
  let shortlisted = eligible;
  let familyStage: { families: number; compared: number; advancing: string[]; best_similarity?: number | null; best_confidence?: number | null } | null = null;
  let shortlistCost = 0;
  // Colour the independent verifier read from the crop in the family round. Used
  // only to skip variants whose declared colour already contradicts it.
  let familyObservedColor: string | null = null;
  // Best family evidence per family key, used to rank variants when the ledger
  // cannot pay for all of them.
  const familyScore = new Map<string, number>();
  if (familyMap.size > 1 && eligible.length > ROSTER_VISUAL_CANDIDATE_LIMIT) {
    // Two representatives per family, not one: a single stored image can be a
    // different colourway and would then stand in for variants it does not show.
    // Interleave them: every family gets its first representative before any family
    // gets a second, so a family can never drop out of the round entirely, and the
    // rest of the ceiling buys second colourways for as many families as fit.
    const representatives = interleaveFamilyRepresentatives([...familyMap].map(([family, list]) =>
      selectFamilyRepresentatives({ family, rows: list.filter((row) => Boolean(storedImage(row))), observedColor: description.color })), FAMILY_ROUND_CANDIDATE_LIMIT);
    // A family with no stored image has no representative to compare, but it might
    // be the clicked product: page recovery may resolve it later, so it must stay
    // in play rather than vanish with the families that were actually compared.
    const familiesWithoutImage = [...familyMap].filter(([, list]) => !list.some((row) => Boolean(storedImage(row)))).map(([family]) => family);
    const stageProducts = representatives.map(({ candidate }) => ({
      id: candidate.identity.canonical_key,
      title: candidate.identity.title,
      brand: candidate.identity.brand,
      model: candidate.identity.model,
      category: candidate.identity.object_type,
      image_reference: storedImage(candidate),
      image_references: storedImages(candidate),
      provenance: 'canonical_verified',
      destination: candidate.mapping.destination,
      price: null,
      currency: null,
      result_class: 'RELATED' as const,
      relationship: 'RELATED' as const,
      metadata: { category: candidate.identity.object_type },
    }));
    let familyError: string | null = null;
    const familyCall = stageProducts.length ? await compareCandidateImages(
      key, model, sourceImage, seen, stageProducts, undefined, budget, verifierConfig,
    ).catch((error) => { familyError = error instanceof Error ? error.message.slice(0, 140) : String(error).slice(0, 140); return null; }) : null;
    const familyComparisons = new Map<string, ImageComparison>();
    if (familyCall) {
      representatives.forEach(({ candidate }, index) => {
        const comparison = familyCall.comparisons.get(candidateKey(stageProducts[index]));
        if (comparison) familyComparisons.set(candidate.identity.canonical_key, comparison);
      });
      const confidentColors = new Set([...familyComparisons.values()]
        .map((comparison) => comparison.source?.color)
        .filter((observation) => observation?.basis === 'image' && observation.confidence >= .9)
        .map((observation) => canonical('color', observation!.value))
        .filter((value): value is string => Boolean(value)));
      if (confidentColors.size === 1) familyObservedColor = [...confidentColors][0];
    }
    // Narrow only when a representative actually identifies the object. A family
    // round that is merely "less unconfident" than the others is not evidence for
    // dropping the families it never looked at properly: in that case the whole
    // roster is compared, or the click abstains on the ceiling above.
    // The gate is a property of the verifier's scale, not of the product. Measured on
    // this roster: gemini-3.5-flash-lite tops out at 0.82 on a genuine match, so the
    // 0.9 default never fires and every click fell through to the no-narrowing path.
    // Keep 0.9 as the default and calibrate per model through the environment.
    const strictSimilarity = Number(env.FAMILY_STRICT_SIMILARITY ?? '') || .9;
    const strictFamily = [...familyComparisons.values()].some((comparison) =>
      Number.isFinite(comparison.similarity) && Number.isFinite(comparison.confidence)
      && comparison.similarity >= strictSimilarity && comparison.confidence >= .9);
    if (strictFamily) {
      const advancing = advancingRosterFamiliesCapped({ candidates: representatives.map(({ candidate }) => candidate), comparisons: familyComparisons });
      // Best evidence per family, used to rank the variants that survive the cap.
      const familyBest = familyScore;
      for (const { family, candidate } of representatives) {
        const similarity = familyComparisons.get(candidate.identity.canonical_key)?.similarity ?? 0;
        familyBest.set(family, Math.max(familyBest.get(family) ?? 0, similarity));
      }
      const advancingSet = new Set([
        ...advancing,
        ...representatives.filter(({ candidate }) => !familyComparisons.has(candidate.identity.canonical_key)).map(({ family }) => family),
        ...familiesWithoutImage,
      ]);
      familyStage = { families: familyMap.size, compared: familyCall?.compared ?? 0, advancing: [...advancingSet],
        best_similarity: Math.max(0, ...[...familyComparisons.values()].map((comparison) => comparison.similarity)),
        best_confidence: Math.max(0, ...[...familyComparisons.values()].map((comparison) => comparison.confidence)) };
      shortlistCost = familyCall?.compared ?? 0;
      // Variants of the families still in play, plus the already-compared
      // representative of any eliminated family that was close enough to matter:
      // it can still veto an Exact through the head-to-head round without paying
      // for families the family round ruled out clearly.
      const bestFamilyScore = Math.max(0, ...[...familyComparisons.values()].map((comparison) => comparison.similarity));
      const eliminatedReps = representatives.filter(({ family, candidate }) => {
        if (advancingSet.has(family)) return false;
        const comparison = familyComparisons.get(candidate.identity.canonical_key);
        return Boolean(comparison) && (comparison?.similarity ?? 0) >= bestFamilyScore - 0.45;
      });
      shortlisted = [
        ...eligible.filter((row) => advancingSet.has(rosterFamilyKey(row.identity))),
        ...eliminatedReps.map(({ candidate }) => candidate),
      ];
      // A family can hold more variants than one click can compare (a broad
      // "monogram" bucket absorbs half a roster). Keep the families with the
      // strongest evidence and the variants inside them, cap at the ceiling and
      // mark the result partial: it can still be useful, never Exact.
      if (shortlisted.length > ROSTER_VISUAL_CANDIDATE_LIMIT) {
        const score = (row: SameVideoCanonicalCandidate) => familyComparisons.get(row.identity.canonical_key)?.similarity
          ?? familyBest.get(rosterFamilyKey(row.identity)) ?? 0;
        shortlisted = [...shortlisted].sort((a, b) => score(b) - score(a)).slice(0, ROSTER_VISUAL_CANDIDATE_LIMIT);
        retrieval.truncated = true;
      }
    } else {
      // No family passed the strict check, so nothing can be eliminated. If the
      // roster cannot be covered in full, answer from the representatives that
      // were compared and label it a partial, SIMILAR-only result rather than
      // returning nothing: a useful near-miss beats an empty panel.
      familyStage = { families: familyMap.size, compared: familyCall?.compared ?? 0, advancing: [],
        best_similarity: familyComparisons.size ? Math.max(0, ...[...familyComparisons.values()].map((comparison) => comparison.similarity)) : null,
        best_confidence: familyComparisons.size ? Math.max(0, ...[...familyComparisons.values()].map((comparison) => comparison.confidence)) : null };
      (familyStage as Record<string, unknown>).representatives = representatives.length;
      (familyStage as Record<string, unknown>).rows_with_image = eligible.filter((row) => Boolean(storedImage(row))).length;
      (familyStage as Record<string, unknown>).sample_image = storedImage(eligible.find((row) => Boolean(storedImage(row))) ?? eligible[0])?.slice(0, 40) ?? null;
      if (familyError) (familyStage as Record<string, unknown>).error = familyError;
      shortlistCost = familyCall?.compared ?? 0;
      if (shortlisted.length > ROSTER_VISUAL_CANDIDATE_LIMIT && familyComparisons.size) {
        // No family identified the object, so similarity ranking is noise: measured
        // best_similarity 0.62 with 0.92 confidence, meaning the model never gets
        // near the 0.9 the strict gate wants. Keeping eight rows at that signal
        // threw the right SKU away before the verifier saw it. Order by the weak
        // evidence we have, but let the affordability pass below decide how many
        // the click can actually pay for.
        shortlisted = [...representatives]
          .sort((a, b) => (familyComparisons.get(b.candidate.identity.canonical_key)?.similarity ?? 0)
            - (familyComparisons.get(a.candidate.identity.canonical_key)?.similarity ?? 0))
          .map(({ candidate }) => candidate);
        retrieval.truncated = true;
      }
    }
  }
  if (familyStage) retrieval.family_stage = familyStage;
  // Coverage has to be affordable, not merely capped: one image per candidate plus
  // a model call per six is what a comparison really costs. Rank by the family
  // evidence already gathered, keep what the ledger can pay for, and mark the
  // result partial so no Exact can come from an uncompared row.
  if (shortlisted.length > 4 && familyStage) {
    // One candidate can cost two image fetches (primary and fallback) plus a
    // sixth of a model call, so a naive one-per-row estimate overruns the ledger
    // and ends in image_budget, which reads as an oversized roster.
    // Measured on a 34-row roster: the family round spends most of the ledger before
    // this runs, so sizing the shortlist from what is LEFT collapsed it to six rows and
    // dropped whole families before comparison. Plan the click's ceiling from the
    // invocation budget instead; the ledger still refuses excess requests and the click
    // still abstains honestly if it runs out.
    const affordable = Math.max(4, Math.min(ROSTER_VISUAL_CANDIDATE_LIMIT, Math.floor((ledger.limit - 12) / 1.6)));
    if (shortlisted.length > affordable) {
      const ranked = [...shortlisted].sort((a, b) =>
        (familyScore.get(rosterFamilyKey(b.identity)) ?? 0) - (familyScore.get(rosterFamilyKey(a.identity)) ?? 0));
      shortlisted = ranked.slice(0, affordable);
      retrieval.truncated = true;
    }
  }
  if (shortlisted.length > ROSTER_VISUAL_CANDIDATE_LIMIT) {
    // Measured regression: a 34-row roster tripped this ceiling on every click and the
    // click abstained before comparing anything, then answered from commerce. Within
    // twice the ceiling, comparing the strongest rows is honest as long as the result
    // is marked partial and can never be Exact. Far beyond it (the 73-row case), a
    // subset says little about the roster and the click still abstains.
    if (shortlisted.length <= ROSTER_VISUAL_CANDIDATE_LIMIT * 2) {
      // Keep families whole: a plain cut by family score lands between variants and
      // drops the one the crop shows.
      const rank = (row: SameVideoCanonicalCandidate) => familyScore.get(rosterFamilyKey(row.identity)) ?? 0;
      shortlisted = keepFamiliesWhole(shortlisted, ROSTER_VISUAL_CANDIDATE_LIMIT,
        (row) => rosterFamilyKey(row.identity), rank);
      retrieval.truncated = true;
    } else {
      return {
        ...empty,
        decision: { ...noDecision, reason: 'roster_exceeds_visual_budget' },
        retrieval: { ...retrieval, truncated: true,
          coverage: { shortlisted: shortlisted.length, comparable_rows: shortlisted.length, compared: 0, skipped: {},
            preview: shortlisted.slice(0, 12).map((row) => ({ t: String(row.identity.model ?? '').slice(0, 64), s: null })) },
      ...(familyStage ? { family_stage: familyStage } : {}) },
      };
    }
  }
  const neededSlots = shortlisted.length * 3 + Math.ceil(shortlisted.length / 6);
  if (budget.remaining < neededSlots) budget.remaining = neededSlots;

  const rows: Array<{ candidate: SameVideoCanonicalCandidate; identity: CanonicalProductIdentity; product: ProductCandidate }> = [];
  const skipReasons: Record<string, number> = {};
  // A variant whose declared colour contradicts the colour the verifier just read
  // from the crop cannot pass the colour veto; comparing it spends a model call to
  // learn nothing. Keep every row with an unknown colour and never let the filter
  // empty the shortlist. This removes only certain rejections, not a trust gate.
  const colourFiltered = rowsCompatibleWithObservedColor(shortlisted, familyObservedColor);
  if (colourFiltered.dropped) {
    skipReasons.color_prefilter = colourFiltered.dropped;
    shortlisted = colourFiltered.kept;
  }
  for (const candidate of shortlisted) {
    let identity = candidate.identity;
    // Trust SKU-bound visual memory ahead of volatile shopping-offer imagery.
    // This is a candidate reference, never an automatic Exact decision.
    const preferredImage = preferredCanonicalReference(identity);
    let merchantRef = preferredImage && candidate.mapping.destination
      ? { source: 'canonical_visual_reference', item_id: candidate.mapping.product_id,
          destination: candidate.mapping.destination, image_reference: preferredImage }
      : identity.merchant_refs.find((ref) => Boolean(ref.image_reference && ref.destination))
        ?? (candidate.mapping.image_reference && candidate.mapping.destination && safeImageUrl(candidate.mapping.image_reference)
          ? { source: 'verified_mapping_image', item_id: candidate.mapping.product_id,
              destination: candidate.mapping.destination, image_reference: candidate.mapping.image_reference }
          : undefined);

    // Use the linked SKU's own image before any broad shopping-offer refresh.
    // A search offer may be a visually similar sibling, not the listed variant.
    // The roster is the source of candidate identities. An expired or missing
    // listing image must not silently remove a known SKU before comparison.
    // Recovery is restricted to this verified mapping; never promote a search
    // lookalike to a new identity.
    // Resolve the verified SKU's own destination image before spending search quota.
    // This URL is attached to the saved mapping, not a visually similar search hit.
    // A recovered image is still only candidate evidence and must pass the visual gate.
    if (!merchantRef?.image_reference) {
      const sourceImageUrl = await sourceImageForVerifiedMapping(candidate.mapping, ledger).catch(() => null);
      if (sourceImageUrl && safeImageUrl(sourceImageUrl)) {
        const sourceRef = {
          source: 'verified_roster_destination_page',
          item_id: candidate.mapping.product_id,
          destination: candidate.mapping.destination,
          image_reference: sourceImageUrl,
        };
        identity = { ...identity, merchant_refs: [...identity.merchant_refs, sourceRef] };
        merchantRef = sourceRef;
      }
    }

    if (!merchantRef?.image_reference && ledger.reserve('commerce')) {
      const refreshed = await refreshVerifiedOffers(providers, candidate.mapping, undefined, ledger).catch(() => null);
      const hydrated = refreshed?.products.find((product) => Boolean(product.image_reference && product.destination)) ?? null;
      const hydratedDestination = hydrated?.destination ?? null;
      if (hydrated?.image_reference && hydratedDestination) {
        const hydratedIdentity: CanonicalProductIdentity = {
          ...identity,
          merchant_refs: [{
            source: hydrated.provider || hydrated.provenance || null,
            item_id: hydrated.id || candidate.mapping.product_id,
            destination: hydratedDestination,
            image_reference: hydrated.image_reference,
          }],
        };
        identity = await persistCanonicalProductIdentity(env, hydratedIdentity).catch(() => hydratedIdentity);
        merchantRef = identity.merchant_refs.find((ref) => Boolean(ref.image_reference && ref.destination))
          ?? hydratedIdentity.merchant_refs[0];
      }
    }

    if (!merchantRef?.image_reference && activeBraveKey(env)) {
      const recovered = await recoverVerifiedProductImage(
        activeBraveKey(env), { ...candidate.mapping, image_reference: null }, ledgerFetch(ledger, 'commerce'),
      ).catch(() => null);
      if (recovered) {
        const recoveredRef = {
          source: 'verified_roster_image_recovery',
          item_id: candidate.mapping.product_id,
          destination: candidate.mapping.destination,
          image_reference: recovered,
        };
        identity = { ...identity, merchant_refs: [...identity.merchant_refs, recoveredRef] };
        merchantRef = recoveredRef;
      }
    }
    if (!merchantRef?.image_reference) {
      // Observable, not silent: a row that never gets an image cannot be compared,
      // and the reason has to reach the response.
      skipReasons.no_reference = (skipReasons.no_reference ?? 0) + 1;
      continue;
    }

    // Roster-curated same-variant reference images are fallback evidence, never
    // primary identity evidence. They must not outrank the merchant/partner
    // reference: a mislabelled curated image would otherwise convert a blocked
    // official CDN into a false Exact. The verifier walks image_references in
    // order and only falls back when a fetch fails.
    const curatedReferences = (candidate.mapping.reference_images ?? [])
      .filter((url) => safeImageUrl(url));
    const imageReferences = [...new Set([
      preferredImage,
      normaliseReferenceUrl(candidate.mapping.image_reference),
      ...(identity.visual_references ?? []).map((ref) => ref.image_url),
      ...identity.merchant_refs.map((ref) => ref.image_reference),
      ...curatedReferences,
    ].filter(isUsableReferenceUrl))];

    rows.push({
      candidate,
      identity,
      product: {
        id: identity.canonical_key,
        title: identity.title,
        brand: identity.brand,
        model: identity.model,
        category: identity.object_type,
        image_reference: merchantRef.image_reference,
        image_references: imageReferences,
        provenance: 'canonical_verified',
        destination: merchantRef.destination,
        price: null,
        currency: null,
        result_class: 'RELATED',
        relationship: 'RELATED',
        metadata: {
          ...(identity.brand ? { brand: identity.brand } : {}),
          ...(identity.model ? { model: identity.model } : {}),
          category: identity.object_type,
          ...(identity.color ? { color: identity.color } : {}),
          ...(identity.material ? { material: identity.material } : {}),
        },
      },
    });
  }

  if (!rows.length) return { ...empty,
    // No candidate image could be resolved. If that is because the click ran out
    // of platform budget, say so instead of blaming a missing reference.
    decision: { ...noDecision, reason: ledger.exhausted() ? 'roster_exceeds_visual_budget' : 'visual_unavailable' },
    retrieval: { ...retrieval, ...(ledger.exhausted() ? { truncated: true } : {}) },
    failures: 1, failure_reasons: { ...skipReasons, missing_sku_image_reference: 1 },
  };

  // Recognition already degrades openrouter -> gemini. Verification used to have no
  // such path: a dead or privacy-blocked OpenRouter key meant every comparison
  // failed while the click itself still worked, which is exactly the production
  // signature (model_http_404 + model_privacy_reroute, zero products).
  let verifierKey = key;
  let verifierModel = model;
  let verifierConfigActive: VerifierOptions = verifierConfig;
  let images = await compareCandidateImages(
    verifierKey,
    verifierModel,
    sourceImage,
    seen,
    rows.map((row) => row.product),
    undefined,
    budget,
    verifierConfigActive,
  ).catch(() => null);

  const verifierBroken = Boolean(images) && images!.compared === 0 && (
    Boolean(images!.provider_unavailable)
    || (images!.failure_reasons?.model_privacy_unavailable ?? 0) > 0
    || (images!.failure_reasons?.model_privacy_reroute ?? 0) > 0
    || (images!.failure_reasons?.model_http_404 ?? 0) > 0
    || (images!.failure_reasons?.model_timeout ?? 0) > 0
  );
  if (verifierBroken && useOpenRouter && env.GEMINI_API_KEY) {
    const fallbackKey = env.GEMINI_API_KEY;
    const fallbackModel = env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
    const fallbackConfig: VerifierOptions = { ...verifierOptions(env, false), pixelOnlySource: true, readAsset };
    const retried = await compareCandidateImages(
      fallbackKey, fallbackModel, sourceImage, seen, rows.map((row) => row.product), undefined, budget, fallbackConfig,
    ).catch(() => null);
    if (retried && retried.compared > 0) {
      images = retried;
      verifierKey = fallbackKey;
      verifierModel = fallbackModel;
      verifierConfigActive = fallbackConfig;
      retried.failure_reasons = { ...(retried.failure_reasons ?? {}), verifier_fallback_gemini: 1 };
    }
  }

  if (!images) {
    return {
      ...empty,
      decision: { ...noDecision, reason: 'visual_unavailable' },
      failures: 1,
      failure_reasons: { visual_check_failed: 1 },
    };
  }

  const comparisons = new Map<string, ImageComparison>();
  for (const row of rows) {
    const comparison = images.comparisons.get(candidateKey(row.product));
    if (comparison) comparisons.set(row.identity.canonical_key, comparison);
  }

  // A verified roster entry must not disappear merely because its saved image URL
  // is stale or blocked. Recover another image only for that exact verified SKU,
  // then run the same strict visual verifier again. Missing or rejected evidence
  // still fails closed; no generic lookalike can inherit Exact.
  let retryVerification: typeof images | null = null;
  // Which product (image) each recovered candidate was actually compared with.
  const recoveredProducts = new Map<string, ProductCandidate>();
  // Recover missing reference images across a full verifier batch, rather than
  // silently dropping every missing roster identity after the first two.
  // The shared request budget still caps fetches; recovered images must pass
  // exactly the same independent visual verifier before becoming Exact.
  // An absent comparison is not necessarily a broken image. When the model
  // times out, rejects a schema, or returns no candidates after loading all
  // thumbnails, looking up more image URLs wastes quota and edge subrequests.
  // Keep these cases unknown/fail-closed instead of treating them as image errors.
  const hasMissingImageEvidence = images.timing.batches.some(
    (batch) => batch.images_loaded < batch.candidates,
  );
  const missingRows = hasMissingImageEvidence
    ? rows.filter((row) => !comparisons.has(row.identity.canonical_key)).slice(0, 6)
    : [];
  if (missingRows.length) {
    const recoveredRows = (await Promise.all(missingRows.map(async (row) => {
      // Reuse another verified image for this exact canonical identity before
      // spending search quota. A broken preferred URL does not invalidate the
      // other SKU-bound visual references or merchant images.
      const references = [
        ...(row.identity.visual_references ?? []).map(ref => ref.image_url),
        row.candidate.mapping.image_reference,
        ...row.identity.merchant_refs.map(ref => ref.image_reference),
        ...(row.candidate.mapping.reference_images ?? []),
      ].filter((url): url is string => Boolean(url && safeImageUrl(url) && url !== row.product.image_reference));
      const alternate = [...new Set(references)][0] ?? null;
      const recovered = alternate ?? await recoverVerifiedProductImage(
        activeBraveKey(env),
        { ...row.candidate.mapping, image_reference: null },
      ).catch(() => null);
      return recovered ? { ...row, product: { ...row.product, image_reference: recovered } } : null;
    }))).filter((row): row is NonNullable<typeof row> => Boolean(row));

    if (recoveredRows.length) {
      retryVerification = await compareCandidateImages(
        verifierKey,
        verifierModel,
        sourceImage,
        seen,
        recoveredRows.map((row) => row.product),
        undefined,
        budget,
        { ...verifierConfigActive, pixelOnlySource: true, ...(verifierConfigActive.headToHead ? { headToHead: false } : {}) },
      ).catch(() => null);

      if (retryVerification) {
        for (const row of recoveredRows) {
          const comparison = retryVerification.comparisons.get(candidateKey(row.product));
          if (comparison) { comparisons.set(row.identity.canonical_key, comparison); recoveredProducts.set(row.identity.canonical_key, row.product); }
        }
      }
    }
  }

  const retryFailures = retryVerification?.failure_reasons ?? {};
  const failureReasons = { ...skipReasons, ...(images.failure_reasons ?? {}) };
  for (const [reason, count] of Object.entries(retryFailures)) {
    failureReasons[reason] = (failureReasons[reason] ?? 0) + count;
  }
  const usage = retryVerification ? {
    ...images.usage,
    requests: images.usage.requests + retryVerification.usage.requests,
    prompt_tokens: images.usage.prompt_tokens + retryVerification.usage.prompt_tokens,
    completion_tokens: images.usage.completion_tokens + retryVerification.usage.completion_tokens,
    total_tokens: images.usage.total_tokens + retryVerification.usage.total_tokens,
    ...((images.usage.cost_usd != null || retryVerification.usage.cost_usd != null)
      ? { cost_usd: (images.usage.cost_usd ?? 0) + (retryVerification.usage.cost_usd ?? 0) }
      : {}),
  } : images.usage;
  const timing = retryVerification ? {
    image_fetch_ms: images.timing.image_fetch_ms + retryVerification.timing.image_fetch_ms,
    model_ms: images.timing.model_ms + retryVerification.timing.model_ms,
    total_ms: images.timing.total_ms + retryVerification.timing.total_ms,
    batches: [
      ...images.timing.batches,
      ...retryVerification.timing.batches.map((batch, index) => ({ ...batch, batch_index: images.timing.batches.length + index })),
    ],
  } : images.timing;

  // Missing/blocked image evidence is candidate-local. Keep every successful
  // comparison and let the existing strict visual threshold decide among them.
  // Uncompared roster identities remain visible in retrieval telemetry.
  // Dead primary URLs and fallbacks can exhaust the invocation's image budget
  // before every roster row is compared. That is the same user-visible situation
  // as an oversized roster, so it must not be reported as the verifier being
  // merely incomplete.
  const budgetFailures = (images.failure_reasons?.image_budget ?? 0) + (images.failure_reasons?.image_redirect_budget ?? 0)
    + (images.failure_reasons?.subrequest_budget ?? 0);
  if (budgetFailures && unresolvedRosterCandidateKeys({ candidates: shortlisted, comparisons }).length) {
    return rosterBudgetAbstention({
      retrieval,
      shortlisted,
      comparisons,
      comparable_rows: rows.length,
      compared: images.compared,
      failures: images.failures,
      failure_reasons: { ...skipReasons, ...(images.failure_reasons ?? {}) },
      skipped: { ...skipReasons },
      usage: images.usage,
      timing: images.timing,
      candidate_images: comparisonImageHashes(rows),
    });
  }

  // Coverage is judged over the candidates this click put in play. A family that
  // lost the family round was examined through its representative, and that
  // elimination is reported in `family_stage`; its variants are not compared.
  let decision = resolveSameVideoReuse({ description, candidates: shortlisted, comparisons, require_complete_comparisons: true });

  // Head-to-head round. One candidate passed the strict check and every roster
  // candidate was examined; it becomes Exact only if it wins again in a call
  // that sees just it and its closest rivals. The round spends what is left of
  // this interaction's shared budget and nothing more: no budget, no Exact.
  let headToHead: SameVideoVisualCheck['head_to_head'];
  let roundUsage: typeof images.usage | null = null;
  let roundTiming: typeof images.timing | null = null;
  let roundCompared = 0;
  if (decision.reason === 'head_to_head_required' && decision.front_runner) {
    const comparedProduct = new Map(rows.map(row => [row.identity.canonical_key, row.product]));
    for (const [canonicalKey, product] of recoveredProducts) comparedProduct.set(canonicalKey, product);
    const rivals = decision.head_to_head_rivals ?? [];
    // Rivals first, front-runner last, so list position cannot favour it.
    const order = [...rivals, decision.front_runner.canonical_key];
    const finalists = order.flatMap(canonicalKey => {
      const product = comparedProduct.get(canonicalKey);
      return product ? [{ canonicalKey, product }] : [];
    });
    const round = finalists.length === order.length ? await compareCandidateImages(
      verifierKey, verifierModel, sourceImage, seen, finalists.map(finalist => finalist.product), undefined, budget,
      { ...verifierConfigActive, pixelOnlySource: true, headToHead: true },
    ).catch(() => null) : null;
    const roundComparisons = new Map<string, ImageComparison>();
    if (round) {
      for (const finalist of finalists) {
        const comparison = round.comparisons.get(candidateKey(finalist.product));
        if (comparison) roundComparisons.set(finalist.canonicalKey, comparison);
      }
      roundUsage = round.usage;
      roundTiming = round.timing;
      roundCompared = round.compared;
      for (const [reason, count] of Object.entries(round.failure_reasons ?? {})) failureReasons[reason] = (failureReasons[reason] ?? 0) + count;
    }
    decision = confirmHeadToHead({ decision, comparisons: roundComparisons });
    headToHead = { rivals: rivals.length, outcome: decision.reason, comparisons: Object.fromEntries(roundComparisons) };
  }

  // A budget refusal during the second round is still a budget refusal: the click
  // did not fail because the verifier was unsure.
  const lateBudgetFailures = (failureReasons.subrequest_budget ?? 0) + (failureReasons.image_budget ?? 0)
    + (failureReasons.image_redirect_budget ?? 0) + (failureReasons.model_budget ?? 0);
  // A stray fallback fetch over budget is not a budget refusal when the round
  // actually compared its candidates. Only an empty comparison pass is budget.
  if (!decision.mapping && images.compared === 0 && lateBudgetFailures) {
    decision = { mapping: null, canonical_key: null, confidence: 0, reason: 'roster_exceeds_visual_budget' };
    retrieval.truncated = true;
  }

  // When the ceiling forced a partial shortlist, incompleteness is the roster's size
  // talking, not an uncertain verifier: keep the reason that says so.
  if (retrieval.truncated && decision.reason === 'incomplete_comparison') {
    decision = { ...decision, reason: 'roster_exceeds_visual_budget' };
  }
  return {
    decision,
    retrieval: { ...retrieval, verified_keys: [...comparisons.keys()],
      unresolved_keys: unresolvedRosterCandidateKeys({ candidates: shortlisted, comparisons }),
      coverage: { shortlisted: shortlisted.length, comparable_rows: rows.length, compared: images.compared, skipped: { ...skipReasons },
        // What actually reached verification, so recall can be measured separately
        // from whether the verifier accepted it. Without this, an empty panel cannot
        // be told apart from a shortlist that never held the right product.
        preview: shortlisted.slice(0, 12).map((row) => ({
          t: String(row.identity.model ?? row.mapping.destination ?? '').slice(0, 64),
          s: comparisons.get(row.identity.canonical_key)?.similarity ?? null,
        })) },
      candidate_images: comparisonImageHashes(rows),
      image_hosts: rows.reduce((acc, row) => {
        try {
          const url = row.product.image_reference ?? '';
          const host = new URL(url).hostname;
          const kind = /^(127\.0\.0\.1|localhost)$/.test(host) ? 'loopback' : safeImageUrl(url) ? 'public' : 'rejected';
          acc[kind] = (acc[kind] ?? 0) + 1;
        } catch { acc.missing = (acc.missing ?? 0) + 1; }
        return acc;
      }, {} as Record<string, number>),
      ...(familyStage ? { family_stage: familyStage } : {}) },
    ...(images.billing ? { billing: images.billing } : {}),
    comparisons: Object.fromEntries(comparisons),
    // Every compared row, with its canonical key: without the key a captured click
    // cannot be replayed offline, because scores cannot be attributed to a SKU.
    top_scores: [...comparisons].map(([key, comparison]) => ({
      k: key.slice(0, 120),
      t: String(shortlisted.find((row) => row.identity.canonical_key === key)?.identity.model ?? key).slice(0, 56),
      s: comparison.similarity, c: comparison.confidence,
    })).sort((a, b) => b.s - a.s).slice(0, 40),
    ...(headToHead ? { head_to_head: headToHead } : {}),
    compared: shortlistCost + images.compared + (retryVerification?.compared ?? 0) + roundCompared,
    failures: images.failures + (retryVerification?.failures ?? 0),
    failure_reasons: failureReasons,
    usage: roundUsage ? {
      ...usage,
      requests: usage.requests + roundUsage.requests,
      prompt_tokens: usage.prompt_tokens + roundUsage.prompt_tokens,
      completion_tokens: usage.completion_tokens + roundUsage.completion_tokens,
      total_tokens: usage.total_tokens + roundUsage.total_tokens,
      ...((usage.cost_usd != null || roundUsage.cost_usd != null) ? { cost_usd: (usage.cost_usd ?? 0) + (roundUsage.cost_usd ?? 0) } : {}),
    } : usage,
    timing: roundTiming ? {
      image_fetch_ms: timing.image_fetch_ms + roundTiming.image_fetch_ms,
      model_ms: timing.model_ms + roundTiming.model_ms,
      total_ms: timing.total_ms + roundTiming.total_ms,
      batches: [...timing.batches, ...roundTiming.batches.map((batch, index) => ({ ...batch, batch_index: timing.batches.length + index }))],
    } : timing,
  };
}


type CrossVideoVisualCheck = {
  decision: CrossVideoReuseDecision;
  compared: number;
  failures: number;
  failure_reasons: Record<string, number>;
  billing?: { status: number; model: string; provider: string | null; message: string | null; limit_source: string | null; max_tokens: number | null };
  usage?: {
    provider: string;
    model: string;
    requests: number;
    prompt_tokens: number;
    completion_tokens: number;
    total_tokens: number;
    cost_usd?: number;
  };
  timing?: {
    image_fetch_ms: number;
    model_ms: number;
    total_ms: number;
    batches: Array<{
      batch_index: number;
      candidates: number;
      images_loaded: number;
      comparisons: number;
      image_fetch_ms: number;
      model_ms: number;
      total_ms: number;
    }>;
  };
};

async function confirmCrossVideoReuseWithImage(
  env: Env,
  description: ReturnType<typeof normalizeObjectDescription>,
  context: ProductContext | undefined,
  sourceImage: ReturnType<typeof parseSourceImage>,
  excludeCanonicalKeys: Set<string> = new Set(),
  retrievalAction: CanonicalRetrievalAction = 'HYBRID',
): Promise<CrossVideoVisualCheck> {
  const noDecision: CrossVideoReuseDecision = {
    identity: null,
    canonical_key: null,
    confidence: 0,
    reason: 'no_candidate',
  };
  const empty = { decision: noDecision, compared: 0, failures: 0, failure_reasons: {} };
  if (!sourceImage) return empty;

  const paths = retrievalAction === 'SKIP'
    ? []
    : retrievalAction === 'HYBRID'
      ? ['MODEL', 'TEXT', 'STRUCTURED'] as const
      : [retrievalAction] as const;
  if (!paths.length) return empty;

  const durableIdentities = (await durableCanonicalCandidates(env, {
    paths: [...paths],
    brand: description.brand_candidate,
    model: description.model_candidate,
    object_type: description.subcategory || description.category,
    color: description.color,
    visible_text: description.visible_text,
    logos_markings: description.logos_markings,
    limit: 24,
  }).catch(() => []))
    .filter((identity) => !excludeCanonicalKeys.has(identity.canonical_key))
    // A video-local identity exists for one video only. It is never a candidate anywhere else.
    .filter((identity) => !isVideoLocalIdentity(identity));

  // During alpha, verified creator/admin roster entries must also be reusable
  // across videos. They are candidates only: cross-video Exact still requires
  // the existing strict image verification below.
  const seedIdentities = alphaVerifiedCanonicalIdentitiesExcludingContent(
    context?.platform ?? null,
    context?.content_ref ?? null,
  ).filter((identity) => !excludeCanonicalKeys.has(identity.canonical_key));
  const identityMap = new Map<string, CanonicalProductIdentity>();
  for (const identity of [...durableIdentities, ...seedIdentities]) {
    if (!identityMap.has(identity.canonical_key)) identityMap.set(identity.canonical_key, identity);
  }
  const identities = [...identityMap.values()];
  const candidates = crossVideoCanonicalCandidates({ description, identities });
  if (!candidates.length) return empty;

  const rows = candidates.slice(0, 8).flatMap((candidate) => {
    const identity = candidate.identity;
    if (!identity) return [];
    const merchant = identity.merchant_refs.find((ref) => Boolean(ref.image_reference && ref.destination));
    if (!merchant?.image_reference) return [];
    return [{
      candidate,
      product: {
        id: identity.canonical_key,
        title: identity.title,
        brand: identity.brand,
        model: identity.model,
        category: identity.object_type,
        image_reference: merchant.image_reference,
        provenance: 'canonical_verified',
        destination: merchant.destination,
        price: null,
        currency: null,
        result_class: 'RELATED',
        relationship: 'RELATED',
      } as ProductCandidate,
    }];
  });
  if (!rows.length) return { ...empty, decision: { ...noDecision, reason: 'visual_rejected' } };

  const visionRoute = env.VISION_PROVIDER === 'openrouter' ? openAIVisionCredentials(env) : null;
  const useOpenRouter = Boolean(visionRoute);
  const key = visionRoute?.key ?? env.GEMINI_API_KEY;
  if (!key) return empty;
  const model = useOpenRouter
    ? (env.OPENROUTER_MODEL || DEFAULT_OPENROUTER_MODEL)
    : (env.GEMINI_MODEL || 'gemini-3.5-flash-lite');
  const images = await compareCandidateImages(
    key,
    model,
    sourceImage,
    description,
    rows.map((row) => row.product),
    context,
    imageRequestBudget(),
    verifierOptions(env, useOpenRouter),
  ).catch(() => null);
  if (!images) {
    return {
      ...empty,
      decision: { ...noDecision, reason: 'visual_rejected' },
      failures: 1,
      failure_reasons: { visual_check_failed: 1 },
    };
  }

  const comparisons = new Map<string, ImageComparison>();
  for (const row of rows) {
    const comparison = images.comparisons.get(candidateKey(row.product));
    if (comparison) comparisons.set(row.candidate.canonical_key!, comparison);
  }
  return {
    decision: confirmCrossVideoVisual(rows.map((row) => row.candidate), comparisons),
    compared: images.compared,
    failures: images.failures,
    failure_reasons: images.failure_reasons ?? {},
    usage: images.usage,
    timing: images.timing,
  };
}

function crossVideoMapping(
  identity: CanonicalProductIdentity,
  context: ProductContext | undefined,
): VerifiedProductMapping | null {
  if (!context?.platform || !context.content_ref) return null;
  const merchant = identity.merchant_refs.find((ref) => Boolean(ref.destination));
  if (!merchant) return null;
  const timestamp = context.timestamp_ms ?? 0;
  return {
    platform: context.platform,
    content_ref: context.content_ref,
    scope: 'time_window',
    timestamp_start_ms: Math.max(0, timestamp - 5000),
    timestamp_end_ms: timestamp + 5000,
    object_type: identity.object_type,
    brand: identity.brand ?? '',
    product_id: merchant.item_id || identity.model || identity.canonical_key,
    title: identity.title,
    destination: merchant.destination,
    image_reference: merchant.image_reference,
    provider: merchant.source,
    canonical_key: identity.canonical_key,
    track_id: identity.canonical_key,
    provenance: identity.provenance,
  };
}

export async function resolveProducts(providers: NamedCommerceProvider[], queries: ProductQuery[], description: ReturnType<typeof normalizeObjectDescription>, env: Env, context?: ProductContext, sourceImage?: ReturnType<typeof parseSourceImage>, imageVerifier = compareCandidateImages, routing?: { commerce_action: 'SKIP' | 'SEARCH_NORMAL' | 'SEARCH_BROAD'; verification_action: 'LIGHT' | 'FULL'; telemetry: JevRouterTelemetry; broad_search_on_miss?: boolean }, useMarkingEvidence = false, ledger?: SubrequestLedger) {
  const routingActive = Boolean(routing && !routing.telemetry.failed);
  let attempts = 0;
  let sawProviderFailure = false;
  let completedProviderAttempt = false;
  let verifierUnavailable: string | null = null;
  let activeProviders = [...providers];
  const providersUsed = new Set<string>();
  const accepted: ProductCandidate[] = [];
  const seen = new Set<string>();
  const imageEvidence = new Map<string, ImageComparison>();
  const imageBudget = imageRequestBudget();
  if (ledger) imageBudget.ledger = ledger;
  const verification = { retrieved: 0, metadata_prefiltered: 0, light_escalations: 0, compared: 0, image_failures: 0, image_failure_reasons: {} as Record<string, number>, rejected: 0, contradictions: {} as Record<string, number> };
  let commerceCompared = 0;
  const timing = {
    provider_retrieval_ms: 0,
    candidate_verification_ms: 0,
    candidate_image_fetch_ms: 0,
    candidate_model_verification_ms: 0,
    verification_batches: [] as Array<{
      batch_index: number;
      candidates: number;
      images_loaded: number;
      comparisons: number;
      image_fetch_ms: number;
      model_ms: number;
      total_ms: number;
    }>,
  };
  const commerceCalls: Record<string, number> = {};
  const commerceVisionRoute = env.VISION_PROVIDER === 'openrouter' ? openAIVisionCredentials(env) : null;
  const useOpenRouterVerification = Boolean(commerceVisionRoute);
  const verificationUsage = {
    provider: useOpenRouterVerification ? 'openrouter' : 'gemini',
    model: useOpenRouterVerification ? (env.OPENROUTER_MODEL || DEFAULT_OPENROUTER_MODEL) : (env.GEMINI_MODEL || 'gemini-3.5-flash-lite'),
    requests: 0,
    prompt_tokens: 0,
    completion_tokens: 0,
    total_tokens: 0,
    cost_usd: 0,
  };
  const noteCommerceCall = (name: string) => { commerceCalls[name] = (commerceCalls[name] ?? 0) + 1; };

  const serpapiProvider = providers.find((p) => p.name === 'serpapi') ?? null;
  const braveProvider = providers.find((p) => p.name === 'brave') ?? null;
  let skipSerpApi = false;
  const serpapiTelemetry: { invoked: boolean; skipped: boolean; skip_reason?: string; success: boolean; no_result: boolean; timeout_or_failure: boolean; quota_exhausted: boolean; remaining_quota?: number } = { invoked: false, skipped: false, success: false, no_result: false, timeout_or_failure: false, quota_exhausted: false };
  const braveTelemetry: { invoked: boolean; skipped: boolean; skip_reason?: string; success: boolean; no_result: boolean; timeout_or_failure: boolean } = { invoked: false, skipped: false, success: false, no_result: false, timeout_or_failure: false };

  const respond = (query: ProductQuery) => {
    if (serpapiProvider && serpapiProvider.provider instanceof SerpApiCommerceProvider) {
      const quota = serpapiProvider.provider.getQuotaInfo();
      serpapiTelemetry.remaining_quota = quota.total_searches_left;
      if (serpapiProvider.provider.isQuotaExhausted()) {
        serpapiTelemetry.quota_exhausted = true;
        serpapiTelemetry.skipped = true;
        serpapiTelemetry.skip_reason = 'quota_exhausted';
      }
    }
    // When every model endpoint is unavailable, metadata-only shopping hits
    // are not evidence of a product match. Do not display them as successes.
    const visible = verifierUnavailable && sourceImage
      ? accepted.filter(product => product.verification_status === 'multimodal')
      : accepted;
    const outcome = providerOutcome({
      unavailable: verifierUnavailable,
      compared: verification.compared,
      visible: visible.length,
      completed: completedProviderAttempt,
      sawFailure: sawProviderFailure,
    });
    const state = verifierUnavailable && !visible.length
      ? 'TEMPORARILY_UNAVAILABLE' as const
      : visible.length
      ? 'RESULTS' as const
      : completedProviderAttempt
        ? 'NO_RESULTS' as const
        : sawProviderFailure
          ? 'TEMPORARILY_UNAVAILABLE' as const
          : 'NO_RESULTS' as const;
    const ranked = env.SCOOP_SIMILAR_ONLY === 'true' && sourceImage
      ? alphaCommerceRelevance(dedupeProducts(rankVerified(visible)), description.model_candidate)
      : dedupeProducts(rankVerified(visible));
    // Some batches never ran: a candidate that could not be compared must not be
    // presented as Exact. Similar is still useful; identity is not established.
    const products = outcome === 'PARTIAL_FAILURE'
      ? ranked.map((product) => product.result_class === 'EXACT'
        ? { ...product, result_class: 'SIMILAR' as const, relationship: 'SIMILAR' as const,
            verification_reasons: [...(product.verification_reasons ?? []), 'provider batches failed; identity not complete'] }
        : product)
      : ranked;
    return {
      query,
      products,
      state,
      provider_outcome: outcome,
      providers_configured: providers.map((p) => p.name),
      providers_used: [...providersUsed],
      attempts,
      verification,
      timing,
      serpapi: serpapiTelemetry,
      brave: braveTelemetry,
      cost_usage: { commerce_calls: { ...commerceCalls }, verification_usage: { ...verificationUsage } },
      jev_router: routing?.telemetry,
    };
  };

  if (routingActive && routing?.commerce_action === 'SKIP') return respond(queries[0] ?? { query: '', category: description.category, subcategory: description.subcategory, brand: null, model: null, attributes: [] });

  const verifyFresh = async (products: ProductCandidate[]) => {
    const remaining = Math.max(0, MAX_COMMERCE_COMPARISONS - commerceCompared);
    const fresh = products.slice(0, Math.min(8, remaining)).filter((product) => {
      const key = candidateKey(product); if (seen.has(key)) return false; seen.add(key); return true;
    });
    verification.retrieved += fresh.length;
    const verificationStarted = Date.now();
    const viable = fresh.filter((product) => {
      const contradiction = highConfidenceMetadataContradiction(description, product);
      if (!contradiction) return true;
      verification.metadata_prefiltered++;
      verification.rejected++;
      const reason = contradiction.split(':')[0];
      verification.contradictions[reason] = (verification.contradictions[reason] ?? 0) + 1;
      return false;
    });

    const runImageVerification = async () => {
      const verificationKey = commerceVisionRoute?.key ?? env.GEMINI_API_KEY;
      if (!sourceImage || !verificationKey || !viable.length) return;
      const verificationModel = useOpenRouterVerification ? (env.OPENROUTER_MODEL || DEFAULT_OPENROUTER_MODEL) : (env.GEMINI_MODEL || 'gemini-3.5-flash-lite');
      commerceCompared += viable.length;
      let images = await imageVerifier(
        verificationKey,
        verificationModel,
        sourceImage,
        description,
        viable,
        context,
        imageBudget,
        verifierOptions(env, useOpenRouterVerification),
      );
      // A blocked OpenRouter key must not take the click down while the
      // independently configured Gemini credential is healthy. One fallback call
      // per round, same budget, same trust contract; the marker is telemetry only.
      if (images.compared === 0 && images.provider_unavailable && useOpenRouterVerification && env.GEMINI_API_KEY) {
        const retried = await imageVerifier(
          env.GEMINI_API_KEY,
          env.GEMINI_MODEL || 'gemini-3.5-flash-lite',
          sourceImage,
          description,
          viable,
          context,
          imageBudget,
          verifierOptions(env, false),
        ).catch(() => null);
        if (retried && (retried.compared > 0 || !retried.provider_unavailable)) {
          images = { ...retried, failure_reasons: { ...(retried.failure_reasons ?? {}), verifier_fallback_gemini: 1 } };
        }
      }
      if (images.provider_unavailable) verifierUnavailable = images.provider_unavailable;
      verification.compared += images.compared;
      verification.image_failures += images.failures;
      verificationUsage.requests += images.usage?.requests ?? 0;
      verificationUsage.prompt_tokens += images.usage?.prompt_tokens ?? 0;
      verificationUsage.completion_tokens += images.usage?.completion_tokens ?? 0;
      verificationUsage.total_tokens += images.usage?.total_tokens ?? 0;
      verificationUsage.cost_usd += images.usage?.cost_usd ?? 0;
      timing.candidate_image_fetch_ms += images.timing?.image_fetch_ms ?? 0;
      timing.candidate_model_verification_ms += images.timing?.model_ms ?? 0;
      timing.verification_batches.push(...(images.timing?.batches ?? []));
      for (const [reason, count] of Object.entries(images.failure_reasons ?? {})) verification.image_failure_reasons[reason] = (verification.image_failure_reasons[reason] ?? 0) + count;
      for (const [key, value] of images.comparisons) imageEvidence.set(key, value);
    };

    const lightMode = routingActive && routing?.verification_action === 'LIGHT';
    if (!lightMode) await runImageVerification();

    let decisions = viable.map((product) => ({ product, decision: verifyCandidate(description, product, imageEvidence.get(candidateKey(product)), context, useMarkingEvidence) }));
    if (lightMode && viable.length && !decisions.some(({ decision }) => decision.product) && sourceImage && (commerceVisionRoute?.key ?? env.GEMINI_API_KEY)) {
      verification.light_escalations++;
      await runImageVerification();
      decisions = viable.map((product) => ({ product, decision: verifyCandidate(description, product, imageEvidence.get(candidateKey(product)), context, useMarkingEvidence) }));
    }

    for (const { decision } of decisions) {
      if (decision.product) {
        // Open-world model/design agreement is not a binding to a verified
        // catalog variant. Preserve the independent canonical identity gate;
        // changing the label enum must not promote old uncertain search hits.
        accepted.push(decision.product.result_class === 'EXACT' ? {
          ...decision.product, result_class: 'SIMILAR', relationship: 'SIMILAR',
          verification_reasons: [...(decision.product.verification_reasons ?? []), 'canonical variant identity is not independently verified'],
        } : decision.product);
      }
      else {
        verification.rejected++;
        const reason = decision.reasons[0].split(':')[0];
        verification.contradictions[reason] = (verification.contradictions[reason] ?? 0) + 1;
      }
    }
    timing.candidate_verification_ms += Date.now() - verificationStarted;
  };

  for (const query of queries) {
    if (!activeProviders.length) break;
    attempts++;
    const eligibleProviders = filterByCategory(activeProviders, query);
    const activePrimary = eligibleProviders.filter((p) => p.tier === 'primary');

    if (activePrimary.length) {
      const retrievalStarted = Date.now();
      const settled = await Promise.allSettled(activePrimary.map(async ({ name, provider }) => {
        if (ledger && !ledger.reserve('commerce')) return [] as ProductCandidate[];
        providersUsed.add(name); noteCommerceCall(name); return provider.search(query);
      }));
      timing.provider_retrieval_ms += Date.now() - retrievalStarted;
      const products: ProductCandidate[] = [];
      const failedProviders = new Set<string>();
      settled.forEach((result, index) => {
        const providerName = activePrimary[index].name;
        if (result.status === 'fulfilled') {
          completedProviderAttempt = true;
          products.push(...result.value);
          return;
        }
        if (result.reason instanceof CommerceNoResultsError) {
          completedProviderAttempt = true;
          return;
        }
        sawProviderFailure = true;
        failedProviders.add(providerName);
        logSafeError(result.reason);
      });
      if (failedProviders.size) activeProviders = activeProviders.filter(({ name }) => !failedProviders.has(name));
      await verifyFresh(products);
      if (verifierUnavailable) return respond(query);
    }

    if (accepted.length >= SUFFICIENT_CANDIDATE_THRESHOLD) {
      braveTelemetry.skipped = true;
      braveTelemetry.skip_reason ??= 'upstream_sufficient';
      serpapiTelemetry.skipped = true;
      serpapiTelemetry.skip_reason ??= 'upstream_sufficient';
      skipSerpApi = true;
    }

    if (accepted.filter((product) => product.result_class === 'SIMILAR').length >= SIMILAR_CANDIDATE_THRESHOLD) return respond(query);

    const shouldSkipBrave = accepted.length >= SUFFICIENT_CANDIDATE_THRESHOLD;
    if (!shouldSkipBrave && braveProvider && eligibleProviders.some((a) => a.name === 'brave')) {
      braveTelemetry.invoked = true;
      let result;
      const retrievalStarted = Date.now();
      try {
        providersUsed.add('brave');
        noteCommerceCall('brave');
        result = ledger && !ledger.reserve('commerce') ? [] : await braveProvider.provider.search(query);
        completedProviderAttempt = true;
        braveTelemetry.success = true;
      } catch (error) {
        if (error instanceof CommerceNoResultsError) {
          completedProviderAttempt = true;
          braveTelemetry.no_result = true;
        } else {
          sawProviderFailure = true;
          braveTelemetry.timeout_or_failure = true;
          logSafeError(error);
          activeProviders = activeProviders.filter(({ name }) => name !== 'brave');
        }
      } finally { timing.provider_retrieval_ms += Date.now() - retrievalStarted; }
      if (result) await verifyFresh(result);
      if (verifierUnavailable) return respond(query);
    } else if (!braveProvider && !braveTelemetry.skip_reason) {
      braveTelemetry.skipped = true;
      braveTelemetry.skip_reason = 'not_configured';
    }

    const shouldSkipSerpApi = skipSerpApi || accepted.length >= SUFFICIENT_CANDIDATE_THRESHOLD;
    if (shouldSkipSerpApi && !serpapiTelemetry.skip_reason) {
      serpapiTelemetry.skipped = true;
      serpapiTelemetry.skip_reason = 'upstream_sufficient';
    }

    if (!shouldSkipSerpApi && serpapiProvider && eligibleProviders.some((a) => a.name === 'serpapi')) {
      serpapiTelemetry.invoked = true;
      let result;
      const retrievalStarted = Date.now();
      try {
        providersUsed.add('serpapi');
        noteCommerceCall('serpapi');
        result = ledger && !ledger.reserve('commerce') ? [] : await serpapiProvider.provider.search(query);
        completedProviderAttempt = true;
        serpapiTelemetry.success = true;
      } catch (error) {
        if (error instanceof CommerceNoResultsError) {
          completedProviderAttempt = true;
          serpapiTelemetry.no_result = true;
        } else {
          const msg = error instanceof Error ? error.message : '';
          const quotaExhausted = msg.includes('quota exhausted') || msg.includes('HTTP 429');
          serpapiTelemetry.timeout_or_failure = !quotaExhausted;
          if (quotaExhausted) {
            serpapiTelemetry.quota_exhausted = true;
            serpapiTelemetry.skipped = true;
            serpapiTelemetry.skip_reason = 'quota_exhausted';
            skipSerpApi = true;
          } else {
            sawProviderFailure = true;
          }
          logSafeError(error);
          activeProviders = activeProviders.filter(({ name }) => name !== 'serpapi');
        }
      } finally { timing.provider_retrieval_ms += Date.now() - retrievalStarted; }
      if (result) await verifyFresh(result);
      if (verifierUnavailable) return respond(query);
    } else if (!serpapiProvider && !serpapiTelemetry.skip_reason) {
      serpapiTelemetry.skipped = true;
      serpapiTelemetry.skip_reason = 'not_configured';
    }

    if (accepted.filter((product) => product.result_class === 'SIMILAR').length >= 3) return respond(query);

    // SEARCH_NORMAL means normal-first, not normal-only. Stop after the first query
    // when it produces an acceptable candidate; otherwise continue to broader variants.
    if (routingActive && routing?.commerce_action === 'SEARCH_NORMAL' && attempts === 1 && accepted.length > 0) return respond(query);
  }

  return respond(queries[Math.max(0, Math.min(attempts - 1, queries.length - 1))]);
}

function timingSafeEqualStr(a: string, b: string): boolean {
  let diff = a.length ^ b.length;
  for (let index = 0; index < Math.max(a.length, b.length); index++) {
    diff |= (a.charCodeAt(index) || 0) ^ (b.charCodeAt(index) || 0);
  }
  return diff === 0;
}

function fallbackUiConfig() {
  if (uiConfig && Array.isArray(uiConfig.loading_remarks)) return uiConfig;
  return {
    version: 1,
    loading_remarks: Array.from({ length: 10 }, (_, index) => `Scoop loading message ${index + 1}…`),
    discovery_percent: 5,
  };
}

async function readRemoteConfig(env: Env): Promise<RemoteConfig> {
  const response = await verifiedLedgerRequest<{ config?: unknown }>(env, '/remote/config/get', {}).catch(() => null);
  if (response?.config && validateRemoteConfig(response.config)) return response.config;
  return remoteConfigFromUiConfig(fallbackUiConfig());
}

async function writeRemoteConfig(env: Env, config: RemoteConfig): Promise<void> {
  if (!validateRemoteConfig(config)) throw new Error('Invalid remote config');
  await verifiedLedgerRequest(env, '/remote/config/put', { config });
}

async function recordCampaignEvent(env: Env, body: unknown): Promise<{ accepted?: boolean } | null> {
  return verifiedLedgerRequest<{ accepted?: boolean }>(env, '/remote/event', body).catch(() => null);
}

async function hashAnonymousSession(sessionId: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(sessionId));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

export default { async scheduled(_controller: { scheduledTime: number; cron: string }, env: Env, ctx: { waitUntil(promise: Promise<unknown>): void }) {
  if (env.AUTONOMOUS_LOOP_ENABLED !== 'true') return;
  ctx.waitUntil(runHourlyAnalysis(env).catch((error) => {
    console.error('Scoop hourly learning analysis failed.', error instanceof Error ? error.message : 'unknown error');
  }));
}, async fetch(request: Request, env: Env, ctx?: { waitUntil(promise: Promise<unknown>): void }): Promise<Response> {
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: corsHeaders });
  const path = new URL(request.url).pathname;
  if (request.method === 'GET' && path === '/health') {
    return jsonResponse({ service: 'vcl-api', status: 'ok' });
  }
  if (request.method === 'GET' && path === '/description-products') {
    const url = new URL(request.url);
    const contentRef = url.searchParams.get('content_ref')?.trim() || null;
    const requestedTimestamp = Number(url.searchParams.get('timestamp_ms'));
    const remote = await readRemoteConfig(env);
    const roster = contentRef ? remote.rosters[contentRef] : undefined;
    const fallback = descriptionProductsFor(contentRef);
    let products: RemoteRosterProduct[] = roster
      ? (roster.disabled ? [] : roster.products)
      : fallback.map((product) => ({ ...product, brand: 'Quince', description_only: true, campaign_id: 'quince-dana' }));
    products = products.filter((product) => !product.campaign_id || remote.campaigns[product.campaign_id]?.enabled !== false);
    let timedFallback = false;
    if (Number.isFinite(requestedTimestamp) && products.some((product) => product.start_ms !== undefined || product.end_ms !== undefined)) {
      const timed = products.filter((product) => (product.start_ms === undefined || requestedTimestamp >= product.start_ms)
        && (product.end_ms === undefined || requestedTimestamp <= product.end_ms));
      if (timed.length) products = timed;
      else timedFallback = true;
    }
    return new Response(JSON.stringify({
      content_ref: contentRef,
      config_version: remote.schema_version,
      fallback: timedFallback,
      products,
    }), {
      status: 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'public, max-age=60' },
    });
  }
  if (request.method === 'GET' && path === '/pilot/quince-dana') {
    return new Response(quinceDanaPilotPage(), {
      status: 200,
      headers: {
        ...corsHeaders,
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-store',
      },
    });
  }
  if (request.method === 'GET' && path === '/alpha/status') {
    const remote = await readRemoteConfig(env);
    const uiConfigResponse = {
      version: remote.loading.version,
      loading_remarks: remote.loading.loading_remarks,
      discovery_percent: remote.loading.discovery_percent,
      rotation_ms: remote.loading.rotation_ms,
    };
    const control = {
      config_version: remote.schema_version,
      min_supported_extension_version: remote.min_supported_extension_version,
      emergency_inference_disabled: remote.emergency_inference_disabled,
    };
    if (!alphaInviteRequired(env)) return jsonResponse({ required: false, active: true, ui_config: uiConfigResponse, ...control });
    const active = await authorizeAlphaRequest(env, request);
    return jsonResponse({ required: true, active, ui_config: uiConfigResponse, ...control });
  }
  if (request.method === 'GET' && path === '/admin/status') {
    return jsonResponse(await authorizeAdminSession(env, request.headers.get('x-scoop-admin-session') ?? ''));
  }
  if (path === '/admin/usage-limits' && (request.method === 'GET' || request.method === 'POST')) {
    const authorized = await authorizeAdminSession(env, request.headers.get('x-scoop-admin-session') ?? '');
    if (!authorized.admin) return jsonResponse({ error: 'Unauthorized' }, 401);
    const value = request.method === 'POST' ? await request.json().catch(() => null) : undefined;
    if (request.method === 'POST' && !validUsageLimits(value)) return jsonResponse({ error: 'Invalid usage limits' }, 400);
    const result = await usageLimits(env, value).catch(() => null);
    return result ? jsonResponse(result) : jsonResponse({ error: 'Usage ledger unavailable' }, 503);
  }
  if (request.method === 'GET' && path === '/admin/remote-config') {
    const authorized = await authorizeAdminSession(env, request.headers.get('x-scoop-admin-session') ?? '');
    if (!authorized.admin) return jsonResponse({ error: 'Unauthorized' }, 401);
    return jsonResponse({ config: await readRemoteConfig(env) });
  }
  if (request.method === 'GET' && path === '/admin/campaign-report') {
    const authorized = await authorizeAdminSession(env, request.headers.get('x-scoop-admin-session') ?? '');
    if (!authorized.admin) return jsonResponse({ error: 'Unauthorized' }, 401);
    const events = await verifiedLedgerRequest<{ events?: Record<string, number> }>(env, '/remote/events/get', {}).catch(() => null);
    return jsonResponse({ events: events?.events ?? {} });
  }
  if (request.method === 'GET' && path === '/admin/learning-loop/report') {
    const authorized = await authorizeAdminSession(env, request.headers.get('x-scoop-admin-session') ?? '');
    if (!authorized.admin) return jsonResponse({ error: 'Unauthorized' }, 401);
    const stub = env.FEEDBACK_LEDGER?.get(env.FEEDBACK_LEDGER.idFromName('alpha-feedback-v1'));
    if (!stub) return jsonResponse({ error: 'Learning ledger unavailable' }, 503);
    const response = await stub.fetch('https://feedback-ledger/automation-history', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ limit: 24 }) });
    if (!response.ok) return jsonResponse({ error: 'Learning report unavailable' }, 503);
    return jsonResponse(await response.json());
  }
  if (request.method === 'GET' && /^\/product-reference\/[a-f0-9]{64}$/.test(path)) {
    const image = await learningImage(env, path.split('/').pop()!, true).catch(() => null);
    if (!image) return jsonResponse({ error: 'Reference unavailable' }, 404);
    return new Response(Uint8Array.from(atob(image.data), c => c.charCodeAt(0)), { headers: { ...corsHeaders, 'content-type': image.mimeType, 'cache-control': 'public, max-age=31536000, immutable', 'x-content-type-options': 'nosniff' } });
  }
  if (request.method === 'GET' && path === '/admin/decisions-roster') {
    // Read-only: the roster a click actually held, so a decision's canonical ids can
    // be resolved to the SKUs they name. Same scoped credential as the decisions read.
    const presented = request.headers.get('x-scoop-diag-token') ?? '';
    const expected = env.SCOOP_DIAG_READ_TOKEN ?? '';
    if (!expected || !timingSafeEqualStr(presented, expected)) return jsonResponse({ error: 'Unauthorized' }, 401);
    const url = new URL(request.url);
    const ref = (url.searchParams.get('ref') ?? '').slice(0, 180);
    const platform = (url.searchParams.get('platform') ?? 'youtube').slice(0, 40);
    if (!ref) return jsonResponse({ error: 'ref required' }, 400);
    const lookup = await verifiedLedgerRequest<{ mappings?: Array<Record<string, unknown>> }>(env, '/lookup', { platform, content_ref: ref });
    const mappings = (lookup?.mappings ?? []).slice(0, 60);
    const rows = [];
    for (const mapping of mappings) {
      const canonicalKey = String(mapping.canonical_key ?? '');
      const identity = canonicalKey
        ? await verifiedLedgerRequest<{ identity?: Record<string, unknown> | null }>(env, '/canonical/get', { canonical_key: canonicalKey }).catch(() => null)
        : null;
      rows.push({ id: mapping.product_id ?? null, canonical_key: canonicalKey,
        model: identity?.identity?.model ?? mapping.model ?? null,
        title: identity?.identity?.title ?? mapping.title ?? null,
        destination: mapping.destination ?? null });
    }
    return jsonResponse({ count: rows.length, rows });
  }
  if (request.method === 'GET' && path === '/admin/ai-budget') {
    const presented = request.headers.get('x-scoop-diag-token') ?? '';
    const expected = env.SCOOP_DIAG_READ_TOKEN ?? '';
    if (!expected || presented.length !== expected.length || !timingSafeEqualStr(presented, expected)) {
      return jsonResponse({ error: 'Unauthorized' }, 401);
    }
    const status = await verifiedLedgerRequest<Record<string, unknown>>(env, '/neuron/status', {});
    return jsonResponse(status ?? { error: 'Budget ledger unavailable' });
  }
  if (request.method === 'GET' && path === '/admin/provider-check') {
    // Read-only credential diagnostic. Returns status, limits and a sanitized
    // provider message; never the key or a request header.
    const presented = request.headers.get('x-scoop-diag-token') ?? '';
    const expected = env.SCOOP_DIAG_READ_TOKEN ?? '';
    if (!expected || presented.length !== expected.length || !timingSafeEqualStr(presented, expected)) {
      return jsonResponse({ error: 'Unauthorized' }, 401);
    }
    const route = openAIVisionCredentials(env);
    const report: Record<string, unknown> = {
      openrouter: route ? { configured: true, base: route.endpoint ?? 'https://openrouter.ai/api/v1/chat/completions', model: route.model } : { configured: false },
      gemini: { configured: Boolean(env.GEMINI_API_KEY) },
    };
    if (route) {
      const base = route.endpoint ?? 'https://openrouter.ai/api/v1/chat/completions';
      const keyUrl = base.replace(/\/chat\/completions.*$/, '/key');
      try {
        const response = await fetch(keyUrl, { headers: { authorization: `Bearer ${route.key}` }, signal: AbortSignal.timeout(8000) });
        const body = await response.json().catch(() => null) as { data?: Record<string, unknown>; error?: { message?: string } | string } | null;
        const data = body?.data ?? {};
        (report.openrouter as Record<string, unknown>).key_status = response.status;
        (report.openrouter as Record<string, unknown>).key = {
          label: data.label ?? null,
          limit: data.limit ?? null,
          usage: data.usage ?? null,
          limit_remaining: data.limit_remaining ?? null,
          is_free_tier: data.is_free_tier ?? null,
        };
        const message = typeof body?.error === 'string' ? body.error : body?.error?.message ?? null;
        if (message) (report.openrouter as Record<string, unknown>).error = String(message).replace(/sk-[A-Za-z0-9_-]+/g, '[redacted]').slice(0, 200);
      } catch (error) {
        (report.openrouter as Record<string, unknown>).key_status = 0;
        (report.openrouter as Record<string, unknown>).error = (error instanceof Error ? error.name : 'fetch_failed').slice(0, 80);
      }
    }
    if (env.GEMINI_API_KEY) {
      try {
        const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(env.GEMINI_API_KEY)}`, { signal: AbortSignal.timeout(8000) });
        const body = await response.json().catch(() => null) as { error?: { message?: string } } | null;
        (report.gemini as Record<string, unknown>).status = response.status;
        if (body?.error?.message) (report.gemini as Record<string, unknown>).error = String(body.error.message).slice(0, 200);
      } catch (error) {
        (report.gemini as Record<string, unknown>).status = 0;
        (report.gemini as Record<string, unknown>).error = (error instanceof Error ? error.name : 'fetch_failed').slice(0, 80);
      }
    }
    return jsonResponse(report);
  }
  if (request.method === 'GET' && path === '/admin/decisions-read') {
      // Read-only, scoped: a dedicated token that can list decision records and
      // nothing else. Deliberately separate from the admin master token.
      const presented = request.headers.get('x-scoop-diag-token') ?? '';
      const expected = env.SCOOP_DIAG_READ_TOKEN ?? '';
      if (!expected || presented.length !== expected.length || !timingSafeEqualStr(presented, expected)) {
        return jsonResponse({ error: 'Unauthorized' }, 401);
      }
      const url = new URL(request.url);
      const limit = Number(url.searchParams.get('limit') ?? '40');
      const decisions = await fetchDecisionRecords(env, Number.isFinite(limit) ? Math.min(100, Math.max(1, limit)) : 40);
      if (url.searchParams.get('summary') === '1') {
        const byState: Record<string, number> = {};
        const byContent: Record<string, number> = {};
        const byFailure: Record<string, number> = {};
        let cost = 0, compared = 0, latency = 0, feedback = 0, earliest: string | null = null, latest: string | null = null;
        const installs = new Map<string, number>();
        const stateCounts: Record<string, number> = {};
        let attributed = 0;
        for (const row of decisions) {
          const state = String(row.state ?? 'UNKNOWN'); stateCounts[state] = (stateCounts[state] ?? 0) + 1; byState[state] = (byState[state] ?? 0) + 1;
          const ref = String(row.content_ref ?? 'unknown'); byContent[ref] = (byContent[ref] ?? 0) + 1;
          cost += Number(row.verification_cost_usd ?? 0) || 0;
          latency += Number(row.latency_ms ?? 0) || 0;
          feedback += Number(row.feedback_count ?? 0) || 0;
          const created = typeof row.created_at === 'string' ? row.created_at : null;
          if (created && (!earliest || created < earliest)) earliest = created;
          if (created && (!latest || created > latest)) latest = created;
          try {
            const decision = JSON.parse(String(row.decision_json ?? '{}')) as Record<string, unknown>;
            const reason = String(decision.reason ?? 'unknown'); byFailure[reason] = (byFailure[reason] ?? 0) + 1;
            compared += Number(decision.compared ?? 0) || 0;
            const installHash = typeof decision.install_hash === 'string' ? decision.install_hash : '';
            if (installHash) { installs.set(installHash, (installs.get(installHash) ?? 0) + 1); attributed++; }
          } catch { byFailure.unparseable = (byFailure.unparseable ?? 0) + 1; }
        }
        return jsonResponse({
          summary: {
            decisions: decisions.length,
            distinct_events: new Set(decisions.map((row) => row.event_id)).size,
            states: byState,
            successful_scoops: stateCounts.RESULTS ?? 0,
            no_result_scoops: stateCounts.NO_RESULTS ?? 0,
            unavailable_scoops: stateCounts.TEMPORARILY_UNAVAILABLE ?? 0,
            content_refs: byContent, failure_reasons: byFailure,
            verification_cost_usd: Number(cost.toFixed(6)), comparisons: compared,
            feedback_count: feedback, average_latency_ms: decisions.length ? Math.round(latency / decisions.length) : 0,
            earliest_decision: earliest, latest_decision: latest,
            distinct_installs: installs.size,
            repeat_installs: [...installs.values()].filter((count) => count > 1).length,
            single_scoop_installs: [...installs.values()].filter((count) => count === 1).length,
            attributed_decisions: attributed,
            unattributed_decisions: decisions.length - attributed,
            install_attribution: installs.size ? 'hashed_install_id_partial' : 'not_recorded_for_these_rows',
            note: 'Install ids are stored only as SHA-256 hashes on deliberate Scoop decisions. Rows created before this field have no attribution; commercial clicks remain logs only.',
          },
          decisions,
        });
      }
      return jsonResponse({ count: decisions.length, decisions });
    }

  if (request.method === 'POST' && path === '/admin/ai-bench') {
    // Experimental, admin-only Workers AI probe. Reserves a conservative neuron
    // budget before the call and always commits it: Workers AI reports no reliable
    // per-call neuron usage, so nothing is released on a timeout or missing report.
    const presented = request.headers.get('x-scoop-diag-token') ?? '';
    const expected = env.SCOOP_DIAG_READ_TOKEN ?? '';
    if (!expected || presented.length !== expected.length || !timingSafeEqualStr(presented, expected)) {
      return jsonResponse({ error: 'Unauthorized' }, 401);
    }
    const body = await request.json().catch(() => null) as { model?: string; task?: string; image?: string; image2?: string; prompt?: string } | null;
    const models = ['@cf/qwen/qwen3.8-27b', '@cf/google/gemma-4-26b-a4b-it', '@cf/meta/llama-3.2-11b-vision-instruct', '@cf/moondream/moondream3.1-9B-A2B'];
    if (!body || !body.model || !models.includes(body.model)) return jsonResponse({ error: 'Unknown model' }, 400);
    const validImage = (value: unknown) => typeof value === 'string' && /^data:image\/(jpeg|png|webp);base64,/.test(value) && value.length <= 700_000;
    if (!validImage(body.image) || (body.image2 !== undefined && !validImage(body.image2))) {
      return jsonResponse({ error: 'image data URL required (under 700k chars)' }, 400);
    }
    const prompt = String(body.prompt ?? '').slice(0, 2000) || 'Describe this product crop as JSON: category, subcategory, brand, model, color, material, visible_text, confidence.';
    const reservation = await verifiedLedgerRequest<{ ok: boolean; day: string; reserved: number; remaining: number; reason?: string }>(env, '/neuron/reserve', { neurons: reservationFor(body.model) });
    if (!reservation?.ok) return jsonResponse({ error: 'Neuron budget exhausted', ...reservation }, 429);
    const started = Date.now();
    let output: unknown = null; let failure: string | null = null;
    try {
      const input = body.model === '@cf/moondream/moondream3.1-9B-A2B'
        ? { task: 'query', image: body.image!, question: prompt, reasoning: false, max_tokens: 256 }
        : body.model === '@cf/meta/llama-3.2-11b-vision-instruct'
          ? { prompt, image: Array.from(Uint8Array.from(atob(body.image!.split(',')[1]), (c) => c.charCodeAt(0))), max_tokens: 256 }
          : { messages: [{ role: 'user', content: [
            { type: 'text', text: prompt },
            { type: 'image_url', image_url: { url: body.image! } },
            ...(body.image2 ? [{ type: 'image_url', image_url: { url: body.image2 } }] : []),
          ] }], max_tokens: 256, chat_template_kwargs: { enable_thinking: false } };
      output = await (env.AI as unknown as { run(model: string, input: unknown, options?: unknown): Promise<unknown> })
        .run(body.model, input, { rejectIfBusy: true });
    } catch (error) {
      failure = (error instanceof Error ? error.message : String(error)).slice(0, 300);
    }
    // Reconcile only when the provider reports neurons; otherwise commit the whole
    // reservation. A timeout or missing usage is never treated as free.
    const reported = Number((output as { usage?: { neurons?: number } } | null)?.usage?.neurons);
    const actual = Number.isFinite(reported) && reported >= 0 ? Math.min(reservationFor(body.model), Math.ceil(reported)) : reservationFor(body.model);
    await verifiedLedgerRequest(env, '/neuron/commit', { day: reservation.day, reserved: 1500, actual }).catch(() => null);
    const shaped = output as { response?: string; result?: { response?: string }; choices?: Array<{ message?: { content?: string } }>; usage?: unknown } | null;
    const text = typeof output === 'string' ? output
      : shaped?.response ?? (shaped as { answer?: string } | null)?.answer
        ?? (shaped?.result as { answer?: string } | undefined)?.answer
        ?? shaped?.result?.response ?? shaped?.choices?.[0]?.message?.content ?? null;
    return jsonResponse({ model: body.model, task: body.task ?? null, latency_ms: Date.now() - started,
      failure, text: typeof text === 'string' ? text.slice(0, 2000) : null,
      usage: shaped?.usage ?? null,
      outcome_keys: output && typeof output === 'object' ? Object.keys(output as object).slice(0, 12) : [],
      raw: output && typeof output === 'object' ? JSON.stringify(output).slice(0, 2000) : null,
      reserved_neurons: reservationFor(body.model), committed_neurons: actual, day: reservation.day });
  }

  if (request.method === 'POST' && path === '/campaign-event') {
    const body = await request.json().catch(() => null) as { campaign_id?: unknown; video_id?: unknown; product_id?: unknown; event_type?: unknown; qa?: unknown; session_id?: unknown } | null;
    if (!body || typeof body.campaign_id !== 'string' || typeof body.video_id !== 'string' || typeof body.event_type !== 'string'
        || body.campaign_id.length > 120 || body.video_id.length > 160 || body.event_type.length > 60) {
      return jsonResponse({ error: 'Invalid campaign event' }, 400);
    }
    if (body.product_id !== undefined && body.product_id !== null && (typeof body.product_id !== 'string' || body.product_id.length > 220)) {
      return jsonResponse({ error: 'Invalid product_id' }, 400);
    }
    if (body.session_id !== undefined && body.session_id !== null && (typeof body.session_id !== 'string' || body.session_id.length > 160)) {
      return jsonResponse({ error: 'Invalid session_id' }, 400);
    }
    const remote = await readRemoteConfig(env);
    const campaign = remote.campaigns[body.campaign_id];
    if (campaign && campaign.enabled === false) return jsonResponse({ accepted: false, reason: 'CAMPAIGN_DISABLED' });
    const sessionHash = typeof body.session_id === 'string' ? await hashAnonymousSession(body.session_id) : null;
    const recorded = await recordCampaignEvent(env, {
      campaign_id: body.campaign_id,
      video_id: body.video_id,
      product_id: typeof body.product_id === 'string' ? body.product_id : null,
      event_type: body.event_type,
      session_hash: sessionHash,
      qa: body.qa === true,
    });
    if (!recorded?.accepted) return jsonResponse({ error: 'Event persistence failed' }, 503);
    return jsonResponse({ accepted: true });
  }
  if (request.method === 'POST' && path === '/admin/remote-config') {
    const authorized = await authorizeAdminSession(env, request.headers.get('x-scoop-admin-session') ?? '');
    if (!authorized.admin) return jsonResponse({ error: 'Unauthorized' }, 401);
    const body = await request.json().catch(() => null) as Record<string, unknown> | null;
    if (!body || typeof body.action !== 'string') return jsonResponse({ error: 'action required' }, 400);
    const config = await readRemoteConfig(env);
    const now = new Date().toISOString();
    try {
      const action = body.action;
      if (action === 'put_config') {
        if (!validateRemoteConfig(body.config)) return jsonResponse({ error: 'Invalid remote config' }, 400);
        await writeRemoteConfig(env, body.config as RemoteConfig);
        return jsonResponse({ accepted: true });
      } else if (action === 'put_roster') {
        const contentRef = typeof body.content_ref === 'string' ? body.content_ref.trim() : '';
        if (!contentRef || !Array.isArray(body.products)) return jsonResponse({ error: 'content_ref and products required' }, 400);
        config.rosters[contentRef] = { products: body.products as RemoteRosterProduct[], disabled: body.disabled === true, updated_at: now };
      } else if (action === 'disable_roster') {
        const contentRef = typeof body.content_ref === 'string' ? body.content_ref.trim() : '';
        if (!contentRef || !config.rosters[contentRef]) return jsonResponse({ error: 'Roster not found' }, 404);
        config.rosters[contentRef] = { ...config.rosters[contentRef], disabled: true, updated_at: now };
      } else if (action === 'remove_roster') {
        const contentRef = typeof body.content_ref === 'string' ? body.content_ref.trim() : '';
        if (!contentRef || !config.rosters[contentRef]) return jsonResponse({ error: 'Roster not found' }, 404);
        delete config.rosters[contentRef];
      } else if (action === 'put_campaign') {
        const campaignId = typeof body.campaign_id === 'string' ? body.campaign_id.trim() : '';
        const contentRef = typeof body.content_ref === 'string' ? body.content_ref.trim() : '';
        if (!campaignId || !contentRef || typeof body.enabled !== 'boolean') return jsonResponse({ error: 'campaign_id, content_ref and enabled required' }, 400);
        config.campaigns[campaignId] = { enabled: body.enabled, content_ref: contentRef,
          product_ids: Array.isArray(body.product_ids) ? body.product_ids.filter((id): id is string => typeof id === 'string') : [], updated_at: now };
      } else if (action === 'disable_campaign') {
        const campaignId = typeof body.campaign_id === 'string' ? body.campaign_id.trim() : '';
        if (!campaignId || !config.campaigns[campaignId]) return jsonResponse({ error: 'Campaign not found' }, 404);
        config.campaigns[campaignId] = { ...config.campaigns[campaignId], enabled: false, updated_at: now };
      } else if (action === 'set_loading') {
        if (!Array.isArray(body.loading_remarks) || !Number.isInteger(body.discovery_percent) || !Number.isInteger(body.rotation_ms)) {
          return jsonResponse({ error: 'loading_remarks, discovery_percent and rotation_ms required' }, 400);
        }
        config.loading = { version: 1, loading_remarks: body.loading_remarks as string[], discovery_percent: body.discovery_percent as number, rotation_ms: body.rotation_ms as number };
      } else if (action === 'set_controls') {
        if (typeof body.min_supported_extension_version === 'string') config.min_supported_extension_version = body.min_supported_extension_version;
        if (typeof body.emergency_inference_disabled === 'boolean') config.emergency_inference_disabled = body.emergency_inference_disabled;
      } else {
        return jsonResponse({ error: 'Unknown action' }, 400);
      }
      config.updated_at = now;
      if (!validateRemoteConfig(config)) return jsonResponse({ error: 'Invalid resulting config' }, 400);
      await writeRemoteConfig(env, config);
      return jsonResponse({ accepted: true, config });
    } catch (error) {
      logSafeError(error);
      return jsonResponse({ error: 'Remote config unavailable' }, 503);
    }
  }

  if (request.method !== 'POST') return jsonResponse({ error: 'Not found' }, 404);
  if (path === '/alpha/waitlist') {
    try {
      const body = await request.text();
      const upstream = await fetch('https://article6.org/api/scoop-waitlist', {
        method: 'POST',
        headers: { 'content-type': request.headers.get('content-type') || 'application/json' },
        body,
        redirect: 'follow',
      });
      const text = await upstream.text();
      return new Response(text || null, {
        status: upstream.status,
        headers: {
          ...corsHeaders,
          'Content-Type': upstream.headers.get('content-type') || 'application/json',
          'Cache-Control': 'no-store',
        },
      });
    } catch (error) {
      logSafeError(error);
      return jsonResponse({ error: 'Could not join the Founding 100. Please try again.' }, 502);
    }
  }
  if (env.ALPHA_ENABLED === 'false' && path !== '/feedback' && path !== '/commerce-click') {
    return jsonResponse({ error: 'Scoop alpha is temporarily paused', reason: 'ALPHA_DISABLED', failure_state: 'TEMPORARILY_UNAVAILABLE', retryable: false }, 503);
  }
  try {
    if (path === '/admin/auth') {
      const body = await request.json() as Record<string, unknown>;
      const credential = typeof body.credential === 'string' ? body.credential.trim() : '';
      const label = typeof body.label === 'string' ? body.label.trim().slice(0, 80) : 'Admin';
      if (!credential) return jsonResponse({ error: 'Admin credential required' }, 400);
      const master = env.ALPHA_FEEDBACK_ADMIN_TOKEN || env.ALPHA_ATTRIBUTION_SECRET;
      const session = master && credential === master
        ? await createBootstrapAdmin(env, label || 'Owner')
        : await redeemAdminInvite(env, credential, label || 'Admin');
      return session ? jsonResponse({ admin: true, ...session }) : jsonResponse({ error: 'Invalid or expired admin credential' }, 403);
    }
    if (path === '/admin/decisions') {
      const sessionToken = request.headers.get('x-scoop-admin-session') ?? '';
      const authorized = await authorizeAdminSession(env, sessionToken);
      if (!authorized.admin) return jsonResponse({ error: 'Unauthorized' }, 401);
      const url = new URL(request.url);
      const limit = Number(url.searchParams.get('limit') ?? '100');
      const decisions = await fetchDecisionRecords(env, Number.isFinite(limit) ? limit : 100);
      return jsonResponse({ count: decisions.length, decisions });
    }
    if (path === '/admin/invite') {
      const sessionToken = request.headers.get('x-scoop-admin-session') ?? '';
      const authorized = await authorizeAdminSession(env, sessionToken);
      if (!authorized.admin || !authorized.admin_id) return jsonResponse({ error: 'Unauthorized' }, 401);
      const invite = await createAdminInvite(env, sessionToken);
      if (!invite) return jsonResponse({ error: 'Could not create admin invite' }, 500);
      await auditAdminAction(env, authorized.admin_id, 'admin_invite_created');
      return jsonResponse(invite);
    }
    if (path === '/alpha/activate') {
      const body = await request.json() as Record<string, unknown>;
      const token = typeof body.token === 'string' ? body.token : '';
      const installId = typeof body.install_id === 'string' ? body.install_id : '';
      const activated = await activateAlphaInvite(env, token, installId);
      return activated.accepted
        ? jsonResponse({ accepted: true, invite_id: activated.invite_id, expires_at: activated.expires_at })
        : jsonResponse({ error: 'Invalid, expired, or already-used invite', reason: 'ALPHA_INVITE_REJECTED' }, 403);
    }
    if (path === '/admin/verified-product') {
      const authorized = await authorizeAdminSession(env, request.headers.get('x-scoop-admin-session') ?? '');
      if (!authorized.admin || !authorized.admin_id) return jsonResponse({ error: 'Unauthorized' }, 401);
      try {
        const body = await request.json() as Record<string, unknown>;
        const action = body.action === 'revoke' || body.action === 'demote'
          ? 'revoke'
          : body.action === 'producer_seed'
            ? 'producer_seed'
            : 'verify';
        const platform = typeof body.platform === 'string' ? body.platform.slice(0, 40) : '';
        const contentRef = typeof body.content_ref === 'string' ? body.content_ref.slice(0, 180) : '';
        if (!platform || !contentRef) return jsonResponse({ error: 'Missing content identity' }, 400);

        // Generic creator/producer SKU ingestion. This is the durable path for
        // partner-supplied product truth and does not require a code change per video.
        if (action === 'producer_seed') {
          const destinationInput = typeof body.destination === 'string' ? body.destination.trim() : '';
          try { new URL(destinationInput); } catch { return jsonResponse({ error: 'Producer mapping needs a valid product URL' }, 400); }

          const objectType = typeof body.object_type === 'string' ? body.object_type.trim().slice(0, 100) : '';
          if (!objectType) return jsonResponse({ error: 'Producer mapping needs object_type' }, 400);

          const sourceMetadata = await fetchProductPageMetadata(destinationInput);
          const destination = (sourceMetadata.canonical_url ? preserveTrackingParams(sourceMetadata.canonical_url, destinationInput) : destinationInput).slice(0, 1200);
          const suppliedSku = typeof body.product_id === 'string' && body.product_id.trim()
            ? body.product_id.trim()
            : typeof body.sku === 'string' ? body.sku.trim() : '';
          const productId = (suppliedSku || sourceMetadata.sku || '').slice(0, 160);
          if (!productId) return jsonResponse({ error: 'Producer mapping needs a SKU/product_id' }, 400);

          const suppliedTitle = typeof body.title === 'string' ? body.title.trim() : '';
          const title = (sourceMetadata.title || suppliedTitle || productId).slice(0, 300);
          const suppliedImage = typeof body.image_reference === 'string' ? body.image_reference.trim() : '';
          const imageReference = (sourceMetadata.image_reference || suppliedImage || '').slice(0, 1200) || null;
          const brand = typeof body.brand === 'string' ? body.brand.trim().slice(0, 120) : '';
          const requestedProvenance = body.provenance;
          const provenance: VerifiedProductMapping['provenance'] =
            requestedProvenance === 'creator_verified' || requestedProvenance === 'brand_verified'
              ? requestedProvenance
              : 'admin_verified';

          const mapping: VerifiedProductMapping = {
            platform,
            content_ref: contentRef,
            scope: 'entire_video',
            object_type: objectType,
            brand,
            product_id: productId,
            title,
            destination,
            image_reference: imageReference,
            provider: verifiedSourceProviderName(null, destination) || null,
            provenance,
          };

          const saved = await persistAdminVerifiedMapping(env, mapping);
          await auditAdminAction(env, authorized.admin_id!, 'producer_verified_product_saved', {
            platform,
            content_ref: contentRef,
            product_id: productId,
            provenance,
          });
          return jsonResponse({ accepted: true, mapping: saved });
        }

        if (action === 'revoke') {
          const product = body.product && typeof body.product === 'object' && !Array.isArray(body.product) ? body.product as Record<string, unknown> : {};
          const canonicalKey = typeof body.canonical_key === 'string' ? body.canonical_key.slice(0, 220) : '';
          const productId = typeof body.product_id === 'string' && body.product_id.trim()
            ? body.product_id.trim().slice(0, 160)
            : typeof product.model === 'string' && product.model.trim()
              ? product.model.trim().slice(0, 160)
              : typeof product.id === 'string' ? product.id.trim().slice(0, 160) : '';
          if (!productId && !canonicalKey) return jsonResponse({ error: 'Missing product identity' }, 400);
          const revoked = await revokeAdminVerifiedMapping(env, {
            platform,
            content_ref: contentRef,
            ...(productId ? { product_id: productId } : {}),
            ...(canonicalKey ? { canonical_key: canonicalKey } : {}),
          });
          if (revoked) await auditAdminAction(env, authorized.admin_id!, 'verified_product_revoked', {
            platform,
            content_ref: contentRef,
            ...(productId ? { product_id: productId } : {}),
            ...(canonicalKey ? { canonical_key: canonicalKey } : {}),
          });
          return jsonResponse({ revoked });
        }
        const product = body.product && typeof body.product === 'object' && !Array.isArray(body.product) ? body.product as Record<string, unknown> : {};
        const description = normalizeObjectDescription(body.description);
        const timestampMs = typeof body.timestamp_ms === 'number' && Number.isFinite(body.timestamp_ms) && body.timestamp_ms >= 0 ? Math.round(body.timestamp_ms) : null;
        if (timestampMs === null) return jsonResponse({ error: 'Missing timestamp' }, 400);
        const destinationInput = typeof product.destination === 'string' ? product.destination.trim() : '';
        try { new URL(destinationInput); } catch { return jsonResponse({ error: 'Verified result needs a valid destination' }, 400); }

        // Enrich once when the verified mapping is created so repeated Scoops reuse
        // canonical product metadata instead of scraping the merchant page every time.
        // Source-page metadata wins; supplied fields remain a graceful fallback.
        const sourceMetadata = await fetchProductPageMetadata(destinationInput);
        const destination = (sourceMetadata.canonical_url ? preserveTrackingParams(sourceMetadata.canonical_url, destinationInput) : destinationInput).slice(0, 1200);
        const suppliedProductId = typeof product.model === 'string' && product.model.trim()
          ? product.model.trim()
          : typeof product.id === 'string' ? product.id.trim() : '';
        const productId = (suppliedProductId || sourceMetadata.sku || '').slice(0, 160);
        const suppliedTitle = typeof product.title === 'string' ? product.title.trim() : '';
        const title = (sourceMetadata.title || suppliedTitle).slice(0, 300);
        const suppliedImage = typeof product.image_reference === 'string' && product.image_reference.trim()
          ? product.image_reference.trim()
          : '';
        const imageReference = (sourceMetadata.image_reference || suppliedImage || '').slice(0, 1200) || null;
        if (!productId || !title) return jsonResponse({ error: 'Verified result is missing product identity' }, 400);
        const mappingBase: VerifiedProductMapping = {
          platform,
          content_ref: contentRef,
          scope: 'time_window',
          timestamp_start_ms: Math.max(0, timestampMs - 5000),
          timestamp_end_ms: timestampMs + 5000,
          object_type: (description.subcategory || description.category).slice(0, 100),
          brand: typeof product.brand === 'string' && product.brand.trim()
            ? product.brand.trim().slice(0, 120)
            : (description.brand_candidate ?? '').slice(0, 120),
          product_id: productId,
          title,
          destination,
          image_reference: imageReference,
          provider: typeof product.provider === 'string' && product.provider.trim()
            ? verifiedSourceProviderName(product.provider, destination).slice(0, 80) || null
            : typeof product.provenance === 'string' && product.provenance.trim()
              ? verifiedSourceProviderName(product.provenance, destination).slice(0, 80) || null
              : verifiedSourceProviderName(null, destination) || null,
          provenance: 'admin_verified',
        };
        const canonicalKeyHint = typeof body.canonical_key_hint === 'string' ? body.canonical_key_hint.slice(0, 220) : '';
        const sameVideoMappings = await durableVerifiedMappings(env, platform, contentRef);
        const hintedMapping = sameVideoMappings.find((entry) => entry.canonical_key === canonicalKeyHint);
        const hintedIdentity = hintedMapping && canonicalKeyHint
          ? await durableCanonicalProductIdentity(env, canonicalKeyHint)
          : null;

        const incomingOfferRef = {
          source: mappingBase.provider ?? 'unknown',
          item_id: typeof product.id === 'string' ? product.id.trim().slice(0, 180) || null : null,
          destination: mappingBase.destination,
          image_reference: mappingBase.image_reference ?? null,
        };
        const canonicalKeys = [...new Set(sameVideoMappings
          .map((entry) => entry.canonical_key)
          .filter((key): key is string => Boolean(key)))];
        const sameVideoIdentities = (await Promise.all(canonicalKeys.map((key) =>
          durableCanonicalProductIdentity(env, key).catch(() => null))))
          .filter((identity): identity is CanonicalProductIdentity => Boolean(identity));
        const offerMatchedIdentities = hintedIdentity ? [] : sameVideoIdentities.filter((identity) =>
          canonicalIdentityHasMerchantOffer(identity, incomingOfferRef));
        const rememberedOfferIdentity = offerMatchedIdentities.length === 1 ? offerMatchedIdentities[0] : null;

        let canonical: CanonicalProductIdentity;
        const existingIdentity = hintedIdentity ?? rememberedOfferIdentity;
        if (existingIdentity) {
          canonical = await persistCanonicalProductIdentity(env, {
            ...existingIdentity,
            verified_at: new Date().toISOString(),
            merchant_refs: [incomingOfferRef],
          });
        } else {
          const identity = canonicalProductIdentity({
            mapping: mappingBase,
            model: typeof product.model === 'string' ? product.model : null,
            merchantItemId: typeof product.id === 'string' ? product.id : null,
            visibleText: description.visible_text,
            color: description.color,
            material: description.material,
            styleAttributes: description.style_attributes,
            logosMarkings: description.logos_markings,
            distinctiveFeatures: description.distinctive_features,
            shapeSilhouette: description.shape_silhouette,
          });
          canonical = await persistCanonicalProductIdentity(env, identity);
        }
        // Promotion anchors a persistent product track for this video. The original
        // time window remains useful as an observation, but later frames can rejoin
        // this track through the canonical identity instead of inheriting Exact by time.
        const mapping: VerifiedProductMapping = {
          ...mappingBase,
          canonical_key: canonical.canonical_key,
          track_id: canonical.canonical_key,
          trusted_observations: [{
            observed_at: new Date().toISOString(),
            timestamp_ms: timestampMs,
            reason: 'promotion',
            confidence: 1,
            visible_text: description.visible_text,
            logos_markings: description.logos_markings,
            distinctive_features: description.distinctive_features,
            shape_silhouette: description.shape_silhouette,
            style_attributes: description.style_attributes,
            color: description.color || null,
            material: description.material || null,
          }],
        };
        const saved = await persistAdminVerifiedMapping(env, mapping);
        await auditAdminAction(env, authorized.admin_id!, 'verified_product_saved', {
          platform,
          content_ref: contentRef,
          product_id: productId,
          canonical_key: canonical.canonical_key,
          timestamp_ms: timestampMs,
        });
        return jsonResponse({ accepted: true, mapping: saved, canonical_key: canonical.canonical_key });
      } catch (error) {
        logSafeError(error);
        return jsonResponse({ error: 'Could not verify exact product' }, 400);
      }
    }
    if (path === '/alpha/admin/invite') {
      const authorized = await authorizeAdminSession(env, request.headers.get('x-scoop-admin-session') ?? '');
      if (!authorized.admin || !authorized.admin_id) return jsonResponse({ error: 'Unauthorized' }, 401);
      const body = await request.json() as Record<string, unknown>;
      const inviteId = typeof body.invite_id === 'string' ? body.invite_id : '';
      const ttlDays = Number(body.ttl_days ?? 7);
      const maxInstalls = Number(body.max_installs ?? 2);
      try {
        const invite = await createAlphaInvite(env, inviteId, ttlDays, maxInstalls);
        await auditAdminAction(env, authorized.admin_id!, 'alpha_invite_created', { invite_id: inviteId, ttl_days: ttlDays, max_installs: maxInstalls });
        return jsonResponse({ ...invite, invite_url: `https://scoop.article6.org/alpha?code=${encodeURIComponent(invite.token)}` });
      } catch (error) {
        return jsonResponse({ error: error instanceof Error ? error.message : 'Could not create invite' }, 400);
      }
    }
    if (alphaInviteRequired(env)) {
      const allowed = await authorizeAlphaRequest(env, request);
      if (!allowed) return jsonResponse({ error: 'This Scoop alpha install needs a valid invite', reason: 'ALPHA_INVITE_REQUIRED', failure_state: 'ALPHA_INVITE_REQUIRED', retryable: false }, 401);
    }
    if (path === '/analyze-selection' || path === '/locate-selection') {
      let parsed: unknown;
      try { parsed = await readAnalysisBody(request); }
      catch { return jsonResponse({ error: 'Invalid or oversized analysis body' }, 400); }
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return jsonResponse({ error: 'dataUrl image is required' }, 400);
      const record = parsed as Record<string, unknown>;
      const dataUrl = record.dataUrl;
      if (typeof dataUrl !== 'string' || !parseSourceImage(dataUrl)) return jsonResponse({ error: 'dataUrl must be an image crop under 2 MB' }, 400);
      let point: SelectionPoint | undefined;
      if (path === '/locate-selection' || record.point !== undefined) {
        try { point = parseSelectionPoint(record.point); }
        catch { return jsonResponse({ error: 'A normalized click point is required' }, 400); }
        if (path === '/locate-selection' && !parseSourceImage(record.focusDataUrl)) return jsonResponse({ error: 'A bounded focus crop is required' }, 400);
      }
      const focusDataUrl = typeof record.focusDataUrl === 'string' && parseSourceImage(record.focusDataUrl)
        ? record.focusDataUrl
        : undefined;
      const timestamp = record.timestamp;
      if (timestamp !== undefined && (typeof timestamp !== 'number' || !Number.isFinite(timestamp) || timestamp < 0)) return jsonResponse({ error: 'Invalid primary timestamp' }, 400);
      const scoopEventId = typeof record.event_id === 'string' ? record.event_id.slice(0, 120) : '';
      const scoopInstallId = request.headers.get('x-scoop-install-id') ?? '';
      const budgetDay = new Date().toISOString().slice(0, 10);
      let budgetEventId = '';
      if (env.ALPHA_ACCESS_LEDGER && env.BENCHMARK_MODE !== 'true' && !/^[a-f0-9-]{36}$/.test(scoopInstallId)) {
        return jsonResponse({ error: 'Installation ID required' }, 400);
      }
      if (scoopInstallId) {
        budgetEventId = scoopEventId || crypto.randomUUID();
        const pilot = env.ALPHA_PILOT_MODE === 'true';
        // Localization is a cheap preflight, not a full Scoop. Reserving the
        // full verifier cost here leaked budget on every locate call.
        const maxCostUsd = path === '/locate-selection' ? 0.01
          : Number(env.ALPHA_MAX_SCOOP_COST_USD ?? '') || 0.12;
        const quota = await startAlphaScoop(env, {
          installId: scoopInstallId, eventId: budgetEventId, day: budgetDay,
          limit: pilot ? (Number(env.ALPHA_DAILY_SCOOP_LIMIT ?? '') || 3) : 100000,
          maxCostUsd,
          budgetUsd: Number(env.GLOBAL_INFERENCE_BUDGET_USD ?? '') || 0.5,
          lifetimeBudgetUsd: Number(env.GLOBAL_INFERENCE_LIFETIME_BUDGET_USD ?? '') || 1.0,
        });
        if (!quota.allowed) {
          return jsonResponse({ error: 'Scoop inference budget unavailable', reason: quota.reason ?? 'GLOBAL_INFERENCE_BUDGET', failure_state: 'BUDGET_UNAVAILABLE', retryable: false, remaining: quota.remaining, budget_remaining: quota.budget_remaining }, 429);
        }
      }
      let nearby;
      let primary;
      if (record.nearby_frames !== undefined) {
        try {
          if (typeof timestamp !== 'number') throw new Error('Primary timestamp required');
          nearby = parseEvidenceFrames(record.nearby_frames, timestamp);
          primary = normalizeObjectDescription(record.primary_description);
        } catch { return jsonResponse({ error: 'Invalid multi-frame evidence request' }, 400); }
      }
      type ActiveVisionProvider = OpenRouterVisionProvider | GeminiVisionProvider | GroqVisionProvider | CloudflareVisionProvider;
      type NamedVisionProvider = { name: VisionProviderName; provider: ActiveVisionProvider };
      const gatewayEnabled = env.SCOOP_AI_GATEWAY_ENABLED === 'true' && Boolean(env.CLOUDFLARE_ACCOUNT_ID && env.CLOUDFLARE_AI_GATEWAY_RUN_TOKEN);
      const openaiVision = env.VISION_PROVIDER === 'openrouter' ? openAIVisionCredentials(env) : null;
      const gatewayOpenRouterEndpoint = gatewayEnabled && env.CLOUDFLARE_ACCOUNT_ID && env.OPENROUTER_API_KEY
        ? `https://gateway.ai.cloudflare.com/v1/${encodeURIComponent(env.CLOUDFLARE_ACCOUNT_ID)}/scoop/openrouter/chat/completions`
        : undefined;
      const openrouter = openaiVision
        ? { name: 'openrouter' as const, provider: new OpenRouterVisionProvider(openaiVision.key, openaiVision.model, gatewayOpenRouterEndpoint ?? openaiVision.endpoint, gatewayEnabled ? env.CLOUDFLARE_AI_GATEWAY_RUN_TOKEN : undefined) }
        : null;
      const gemini = env.GEMINI_API_KEY ? { name: 'gemini' as const, provider: new GeminiVisionProvider(env.GEMINI_API_KEY, env.GEMINI_MODEL, gatewayEnabled ? {
        accountId: env.CLOUDFLARE_ACCOUNT_ID!, gatewayId: 'scoop', provider: 'google-ai-studio', gatewayAuthToken: env.CLOUDFLARE_AI_GATEWAY_RUN_TOKEN,
      } : undefined) } : null;
      const groq38 = env.GROQ_API_KEY ? { name: 'groq-3.8' as const, provider: new GroqVisionProvider(env.GROQ_API_KEY, 'qwen/qwen3.8-27b', gatewayEnabled ? {
        accountId: env.CLOUDFLARE_ACCOUNT_ID!, gatewayId: 'scoop', provider: 'groq', gatewayAuthToken: env.CLOUDFLARE_AI_GATEWAY_RUN_TOKEN,
      } : undefined) } : null;
      const groq36 = env.GROQ_API_KEY ? { name: 'groq-3.6' as const, provider: new GroqVisionProvider(env.GROQ_API_KEY, 'qwen/qwen3.6-27b', gatewayEnabled ? {
        accountId: env.CLOUDFLARE_ACCOUNT_ID!, gatewayId: 'scoop', provider: 'groq', gatewayAuthToken: env.CLOUDFLARE_AI_GATEWAY_RUN_TOKEN,
      } : undefined) } : null;
      const cloudflare = env.AI ? { name: 'cloudflare' as const, provider: new CloudflareVisionProvider(createBudgetedAiBinding(env.AI, ledgerBudgetHooks(env))) } : null;
      const preferred: Array<NamedVisionProvider | null> = env.VISION_PROVIDER === 'openrouter'
        ? [openrouter, gemini, cloudflare, groq38, groq36]
        : env.VISION_PROVIDER === 'cloudflare'
          ? [cloudflare, openrouter, gemini, groq38, groq36]
          : env.VISION_PROVIDER === 'groq'
            ? [groq38, groq36, openrouter, gemini, cloudflare]
            : [gemini, openrouter, groq38, groq36, cloudflare];
      const visionProviders: NamedVisionProvider[] = preferred.filter((entry): entry is NamedVisionProvider => entry !== null);
      if (!visionProviders.length) {
        recordFailureState('vision', 'NO_CONFIGURED_PROVIDER', false);
        return jsonResponse({ error: 'Object analysis is temporarily unavailable', reason: 'NO_CONFIGURED_PROVIDER', failure_state: 'TEMPORARILY_UNAVAILABLE', retryable: false }, 503);
      }

      const visionRouting: Array<{ provider: VisionProviderName; status: 'SUCCESS' | 'FAILED' | 'SKIPPED'; reason?: string }> = [];
      const tryVision = async <T>(operation: (provider: ActiveVisionProvider) => Promise<T>) => {
        let lastError: unknown;
        let attempted = 0;
        // One click spends at most this many provider attempts, retries included.
        let visionAttempts = 0;
        for (const { name, provider } of visionProviders) {
          if (visionCircuitOpen(name)) {
            visionRouting.push({ provider: name, status: 'SKIPPED', reason: visionFailureReason.get(name) ?? 'COOLDOWN' });
            continue;
          }
          // A transient 5xx, a timeout or a rate-limit is an outage, not a
          // matching failure: retry it once with backoff before moving on. Auth
          // and schema refusals are not retried — they will fail the same way.
          const maxAttempts = name === 'cloudflare' ? 2 : 2;
          for (let providerAttempt = 1; providerAttempt <= maxAttempts; providerAttempt++) {
            if (visionAttempts >= VISION_ATTEMPTS_PER_REQUEST) break;
            visionAttempts++;
            attempted++;
            try {
              const value = await operation(provider);
              markVisionSuccess(name);
              visionRouting.push({ provider: name, status: 'SUCCESS' });
              return value;
            } catch (error) {
              lastError = error;
              const reason = error instanceof VisionProviderError ? error.reason : 'PROVIDER_ERROR';
              visionRouting.push({ provider: name, status: 'FAILED', reason });
              logSafeError(error);
              const retryable = reason === 'PROVIDER_5XX' || reason === 'RATE_LIMITED' || reason === 'PROVIDER_ERROR';
              if (retryable && providerAttempt < maxAttempts && visionAttempts < VISION_ATTEMPTS_PER_REQUEST) {
                await new Promise((resolve) => setTimeout(resolve, VISION_RETRY_BACKOFF_MS * providerAttempt));
                continue;
              }
              markVisionFailure(name, error);
              break;
            }
          }
        }
        if (!attempted) {
          const reasons = visionProviders.map(({ name }) => visionFailureReason.get(name)).filter(Boolean);
          const reason = reasons.includes('QUOTA_EXHAUSTED') ? 'QUOTA_EXHAUSTED' : 'PROVIDER_ERROR';
          throw new VisionProviderError(reason as any, 'All configured vision providers are temporarily cooling down.');
        }
        throw lastError ?? new Error('Vision providers unavailable');
      };

      if (point && path === '/locate-selection') {
        try {
          const localized = await tryVision((provider) => provider.locateSelection(dataUrl, record.focusDataUrl as string, point));
          if (scoopInstallId && budgetEventId) {
            const actual = Math.max(0.0005, Number((localized as { provider_usage?: { cost_usd?: number } }).provider_usage?.cost_usd ?? 0));
            await finishAlphaScoop(env, { installId: scoopInstallId, eventId: budgetEventId, day: budgetDay, actualCostUsd: actual }).catch(() => false);
          }
          return jsonResponse({ ...(localized as object), vision_routing: visionRouting });
        }
        catch (error) {
          if (scoopInstallId && budgetEventId) {
            await finishAlphaScoop(env, { installId: scoopInstallId, eventId: budgetEventId, day: budgetDay, actualCostUsd: 0.0005 }).catch(() => false);
          }
          const reason = error instanceof TargetLocalizationError ? error.reason : error instanceof VisionProviderError ? error.reason : 'localization_unavailable';
          recordFailureState('localization', String(reason), true);
          return jsonResponse({ error: 'Could not isolate the clicked object. Adjust the crop and try again.', reason, failure_state: 'UNSUPPORTED_SELECTION', retryable: true, vision_routing: visionRouting }, 422);
        }
      }
      if (nearby && primary && typeof timestamp === 'number') {
        try {
          const analyzed = await tryVision((provider) => analyzeWithNearbyFrames(provider, dataUrl, primary, timestamp, nearby, point));
          return jsonResponse({ ...(analyzed as object), vision_routing: visionRouting });
        }
        catch (error) {
          const reason = error instanceof VisionProviderError ? error.reason : 'PROVIDER_ERROR';
          recordFailureState('vision', String(reason), true);
          return jsonResponse({ error: 'Object analysis is temporarily unavailable', reason, failure_state: 'TEMPORARILY_UNAVAILABLE', retryable: true, vision_routing: visionRouting }, 502);
        }
      }
      let description;
      try {
        description = normalizeObjectDescription(await tryVision((provider) =>
          provider instanceof OpenRouterVisionProvider || provider instanceof GeminiVisionProvider
            ? provider.analyzeSelection(dataUrl, point, focusDataUrl)
            : provider.analyzeSelection(dataUrl, point)));
      }
      catch (error) {
        const reason = error instanceof VisionProviderError ? error.reason : 'PROVIDER_ERROR';
        recordFailureState('vision', String(reason), true);
        return jsonResponse({ error: 'Object analysis is temporarily unavailable', reason, failure_state: 'TEMPORARILY_UNAVAILABLE', retryable: true, vision_routing: visionRouting }, 502);
      }

      const textRecovery = { attempted: false, applied: false };
      if (shouldRunOcrRecovery(description)) {
        textRecovery.attempted = true;
        const recoveryImage = focusDataUrl || dataUrl;
        for (const { provider } of visionProviders) {
          if (!(provider instanceof OpenRouterVisionProvider || provider instanceof GeminiVisionProvider)) continue;
          try {
            const evidence = await provider.readTextEvidence(recoveryImage);
            const enriched = mergeOcrEvidence(description, evidence);
            textRecovery.applied = enriched.visible_text.length > description.visible_text.length
              || enriched.logos_markings.length > description.logos_markings.length;
            description = enriched;
            if (textRecovery.applied) break;
          } catch (error) {
            logSafeError(error);
          }
        }
      }

      const analyzed = timestamp === undefined ? description : mergeFrameEvidence(description, timestamp as number, []);
      return jsonResponse({ ...(analyzed as object), vision_routing: visionRouting });
    }
    if (path === '/commerce-click') {
      if (!env.ALPHA_ATTRIBUTION_SECRET) return jsonResponse({ error: 'Commerce attribution is not configured' }, 503);
      try {
        const body = await request.json() as Record<string, unknown>;
        const context = await verifyAttributionToken(env.ALPHA_ATTRIBUTION_SECRET, body?.attribution_token);
        recordCommerceClick(context);
        return jsonResponse({ accepted: true, click_ref: context.click_ref });
      } catch {
        return jsonResponse({ error: 'Invalid commerce attribution' }, 400);
      }
    }
    if (path === '/feedback') {
      try {
        const feedback = recordAlphaFeedback(await request.json());
        const persisted = await persistFeedback(env, feedback);
        return jsonResponse({ accepted: true, durable: Boolean(env.FEEDBACK_LEDGER), event_id: persisted.event_id });
      } catch (error) {
        logSafeError(error);
        return jsonResponse({ error: 'Invalid feedback' }, 400);
      }
    }
    if (path === '/feedback-report') {
      const authorized = await authorizeAdminSession(env, request.headers.get('x-scoop-admin-session') ?? '');
      if (!authorized.admin) return jsonResponse({ error: 'Unauthorized' }, 401);
      try {
        const body = await request.json().catch(() => ({})) as { session_id?: unknown };
        const sessionId = typeof body.session_id === 'string' ? body.session_id : null;
        return jsonResponse(await feedbackReport(env, sessionId));
      } catch (error) {
        logSafeError(error);
        return jsonResponse({ error: 'Feedback report unavailable' }, 500);
      }
    }
    if (path === '/roster-intake') {
      // Partner list -> reviewed roster rows. Admin only: it spends merchant
      // search quota and its READY output feeds /partner-roster.
      const authorized = await authorizeAdminSession(env, request.headers.get('x-scoop-admin-session') ?? '');
      if (!authorized.admin || !authorized.admin_id) return jsonResponse({ error: 'Unauthorized' }, 401);
      try {
        const body = await request.json().catch(() => ({})) as {
          action?: unknown; video?: unknown; list?: unknown; items?: unknown; defaults?: IntakeDefaults; warnings?: unknown;
        };
        const defaults: IntakeDefaults = body.defaults && typeof body.defaults === 'object' ? body.defaults : {};
        const statedVideo = typeof body.video === 'string' && body.video.trim() ? parseVideoRef(body.video, defaults) : null;
        if (body.action === 'parse') {
          if (typeof body.list !== 'string' && (typeof body.list !== 'object' || body.list === null)) return jsonResponse({ error: 'list is required' }, 400);
          // A list that opens with its own video link does not need the video repeated.
          const parsed = parseRosterIntake(body.list, defaults, statedVideo);
          const video = statedVideo ?? (parsed.video_url ? parseVideoRef(parsed.video_url, defaults) : null);
          if (!video) return jsonResponse({ error: 'A video URL or ID is required (none given and none found in the list)' }, 422);
          return jsonResponse({ video, ...parsed });
        }
        const video = statedVideo ?? parseVideoRef('', defaults);
        if (body.action === 'resolve') {
          const items = Array.isArray(body.items) ? body.items as IntakeItem[] : [];
          if (!items.length) return jsonResponse({ error: 'items are required' }, 400);
          const resolved = await resolveRosterIntake(items, rosterIntakeDependencies(env));
          await auditAdminAction(env, authorized.admin_id, 'roster_intake_resolved', { content_ref: video.content_ref, products: resolved.length });
          return jsonResponse({ video, items: resolved });
        }
        if (body.action === 'manifest') {
          const items = Array.isArray(body.items) ? body.items as ResolvedIntakeItem[] : [];
          const warnings = Array.isArray(body.warnings) ? body.warnings.filter((w): w is string => typeof w === 'string').slice(0, 50) : [];
          return jsonResponse({
            video,
            summary: summarizeIntake(items),
            manifest: buildRosterManifest(video, items),
            review_markdown: renderIntakeReview(video, items, warnings),
            roster_csv: renderIntakeCsv(items),
          });
        }
        return jsonResponse({ error: 'action must be parse, resolve or manifest' }, 400);
      } catch (error) {
        logSafeError(error);
        return jsonResponse({ error: error instanceof Error ? error.message : 'Roster intake failed' }, 422);
      }
    }
    if (path === '/partner-roster' || path === '/learning-export') {
      const authorized = await authorizeAdminSession(env, request.headers.get('x-scoop-admin-session') ?? '');
      if (!authorized.admin || !authorized.admin_id) return jsonResponse({ error: 'Unauthorized' }, 401);
      try {
        if (path === '/learning-export') return jsonResponse(await verifiedLedgerRequest(env, '/learning/export', {}));
        const input = await request.json() as { platform: string; content_ref: string; offers: Array<RosterOfferInput | string> };
        // Reference images are served by this worker, so the origin baked into the
        // roster must be one this worker answers for. A deployment whose public
        // origin differs from the request URL (local dev, CI, preview) sets it
        // explicitly; production keeps using the request origin.
        const rows = await preparePartnerRoster(env, env.REFERENCE_ORIGIN || new URL(request.url).origin, input, undefined, activeBraveKey(env));
        await ingestPartnerRoster(env, rows);
        await auditAdminAction(env, authorized.admin_id, 'partner_roster_ingested', { identities: rows.length, offers: input.offers.length, content_ref: input.content_ref });
        return jsonResponse({ accepted: true, distinct_variants: rows.length, merchant_offers: input.offers.length, reference_ready: rows.length });
      } catch (error) {
        logSafeError(error);
        return jsonResponse({ error: error instanceof Error ? error.message : 'Roster ingestion failed' }, 422);
      }
    }
    if (path === '/feedback-review' || path === '/feedback-promote') {
      const authorized = await authorizeAdminSession(env, request.headers.get('x-scoop-admin-session') ?? '');
      if (!authorized.admin || !authorized.admin_id) return jsonResponse({ error: 'Unauthorized' }, 401);
      try {
        const body = await request.json() as Record<string, unknown>;
        const eventId = typeof body.event_id === 'string' ? body.event_id.slice(0, 160) : '';
        const resultId = typeof body.result_id === 'string' ? body.result_id.slice(0, 180) : '';
        let action = body.action;
        if (!eventId || !resultId || (path !== '/feedback-promote' && action !== 'dismiss' && action !== 'hard_negative' && action !== 'verify_product')) {
          return jsonResponse({ error: 'Invalid review action' }, 400);
        }
        const item = await feedbackReviewItem(env, eventId, resultId);
        if (!item) return jsonResponse({ error: 'Review item not found' }, 404);

        if (path === '/feedback-promote') {
          action = item.review_action;
          if (action !== 'verify_product' && action !== 'hard_negative') return jsonResponse({ error: 'Record must be reviewed before promotion' }, 409);
        }
        let canonicalKey: string | null = null;
        let learned: CorrectionBundle | null = null;
        if (action === 'verify_product' || (action === 'hard_negative' && body.product)) {
          const product = body.product && typeof body.product === 'object' && !Array.isArray(body.product)
            ? body.product as Record<string, unknown>
            : {};
          if (!item.platform || !item.content_ref || item.timestamp_ms == null) return jsonResponse({ error: 'Correction requires source video and exact timestamp' }, 422);
          const crop = parseSourceImage(body.source_image);
          if (path === '/feedback-promote' && !crop) return jsonResponse({ error: 'Promotion requires the reviewed selected crop (under 2 MB)' }, 422);
          const baselineMappings = await durableVerifiedMappings(env, item.platform, item.content_ref);
          const baselineRows = (await Promise.all(baselineMappings.map(async mapping => {
            const identity = mapping.canonical_key ? await durableCanonicalProductIdentity(env, mapping.canonical_key) : null;
            return identity ? { mapping, identity } : null;
          }))).filter((row): row is NonNullable<typeof row> => Boolean(row));
          const rosterRows = [
            ...verifiedRosterCanonicalRowsForContent(parseVerifiedProductMappings(env.VERIFIED_PRODUCT_MAPPINGS_JSON), item.platform, item.content_ref),
            ...alphaVerifiedCanonicalRowsForContent(item.platform, item.content_ref),
            ...baselineRows,
          ];
          const description = normalizeObjectDescription({
            category: item.category, subcategory: item.subcategory, brand_candidate: item.brand,
            model_candidate: item.model, color: item.color, material: item.material,
            visible_text: item.visible_text, logos_markings: item.logos_markings,
            distinctive_features: item.distinctive_features, shape_silhouette: item.shape_silhouette,
            style_attributes: item.style_attributes, search_terms: [], confidence: 0,
          });
          const prepared = await preparePartnerRoster(env, new URL(request.url).origin, {
            platform: item.platform, content_ref: item.content_ref,
            offers: [{ ...product, sku: product.sku || product.variant_id || product.id,
              brand: product.brand || item.brand, object_type: product.object_type || item.subcategory || item.category,
            } as RosterOfferInput],
          });
          const corrected = prepared[0]!;
          const wasKnown = Boolean(await durableCanonicalProductIdentity(env, corrected.identity.canonical_key));
          const saved = await persistCanonicalProductIdentity(env, corrected.identity);
          canonicalKey = saved.canonical_key;
          corrected.identity = saved;
          corrected.mapping = { ...corrected.mapping, canonical_key: canonicalKey, track_id: canonicalKey };
          // Admin review may safely add the corrected SKU to canonical Product Memory
          // without the old crop. This is candidate membership only: PR #357 prevents
          // variant roster rows from becoming Exact without independent visual proof.
          await persistAdminVerifiedMapping(env, corrected.mapping);

          if (crop) {
            // Promotion is the stronger operation. It freezes the reviewed crop,
            // reruns the production visual trust gate, and only then records an
            // appearance assertion / hard-negative bundle.
            corrected.mapping = { ...corrected.mapping,
              trusted_observations: [{ observed_at: new Date().toISOString(), timestamp_ms: item.timestamp_ms, reason: 'promotion', confidence: 1,
                visible_text: item.visible_text, logos_markings: item.logos_markings, distinctive_features: item.distinctive_features,
                shape_silhouette: item.shape_silhouette, style_attributes: item.style_attributes, color: item.color, material: item.material }] };
            const unique = new Map(rosterRows.map(row => [row.identity.canonical_key, row]));
            unique.set(canonicalKey, corrected);
            const rows = [...unique.values()];
            const check = await confirmSameVideoReuseWithImage(env, description, { platform: item.platform, content_ref: item.content_ref, timestamp_ms: item.timestamp_ms }, crop, rows);
            if (check.decision.canonical_key !== canonicalKey) return jsonResponse({ error: 'Correction replay did not pass visual trust gate', learned: false, reason: check.decision.reason }, 422);
            const cropAsset = await cacheLearningImage(env, crop, 'observation');
            const bundle = buildCorrectionBundle({ event_id: eventId, result_id: resultId,
              action: action as 'hard_negative' | 'verify_product', reviewed_by: authorized.admin_id,
              crop_asset: cropAsset, platform: item.platform, content_ref: item.content_ref, timestamp_ms: item.timestamp_ms,
              canonical_product: saved, candidates: rows, description, comparisons: check.comparisons ?? {},
              head_to_head_comparisons: check.head_to_head?.comparisons,
              before: { id: 'before', scenario: 'reviewed_correction', timestamp_ms: item.timestamp_ms, candidates: rosterRows, description,
                comparisons: check.comparisons ?? {}, expected_class: canonicalKey, truth: 'IN_ROSTER' }, newly_learned: !wasKnown });
            learned = await persistCorrectionBundle(env, bundle);
          }

        }

        await resolveFeedbackReview(env, {
          event_id: eventId,
          result_id: resultId,
          action: action as 'dismiss' | 'hard_negative' | 'verify_product',
          canonical_key: canonicalKey,
          note: typeof body.note === 'string' ? body.note : null,
        });
        await auditAdminAction(env, authorized.admin_id, 'feedback_review_resolved', {
          event_id: eventId,
          result_id: resultId,
          action: String(action),
          ...(canonicalKey ? { canonical_key: canonicalKey } : {}),
        });
        return jsonResponse({ accepted: true, action, canonical_key: canonicalKey, learned: Boolean(learned),
          product_memory_saved: Boolean(canonicalKey),
          ...(learned ? { metrics: learned.metrics, promotion_id: learned.promotion_id } : {}) });
      } catch (error) {
        logSafeError(error);
        return jsonResponse({ error: 'Could not resolve feedback review' }, 400);
      }
    }
    if (path === '/resolve-products') {
      const installId = request.headers.get('x-scoop-install-id') ?? '';
      const benchmarkMode = env.BENCHMARK_MODE === 'true';
      const alphaGuardrailsEnabled = !benchmarkMode && Boolean(env.ALPHA_INSTALL_RATE_LIMITER || env.ALPHA_GLOBAL_RATE_LIMITER);
      if (alphaGuardrailsEnabled && !/^[a-f0-9-]{36}$/i.test(installId)) {
        return jsonResponse({ error: 'Missing alpha install identifier', reason: 'ALPHA_INSTALL_ID_REQUIRED' }, 400);
      }
      if (!benchmarkMode && env.ALPHA_INSTALL_RATE_LIMITER) {
        const { success } = await env.ALPHA_INSTALL_RATE_LIMITER.limit({ key: installId });
        if (!success) return jsonResponse({ error: 'Too many Scoop requests. Try again shortly.', reason: 'ALPHA_INSTALL_RATE_LIMIT', failure_state: 'TEMPORARILY_UNAVAILABLE', retryable: true }, 429);
      }
      if (!benchmarkMode && env.ALPHA_GLOBAL_RATE_LIMITER) {
        const { success } = await env.ALPHA_GLOBAL_RATE_LIMITER.limit({ key: 'alpha-global' });
        if (!success) return jsonResponse({ error: 'Scoop alpha is at its temporary usage limit. Try again shortly.', reason: 'ALPHA_GLOBAL_RATE_LIMIT', failure_state: 'TEMPORARILY_UNAVAILABLE', retryable: true }, 429);
      }
      const parsed: unknown = await request.json();
      const wrapped = Boolean(parsed && typeof parsed === 'object' && !Array.isArray(parsed) && 'description' in parsed);
      const record = wrapped ? parsed as { description: unknown; context?: unknown; source_image?: unknown; multi_frame_available?: unknown; telemetry?: unknown; benchmark_visible_text_query_v2?: unknown; benchmark_marking_verify_v1?: unknown; vpm_observation_mode?: unknown } : { description: parsed, context: undefined, source_image: undefined, multi_frame_available: undefined, telemetry: undefined, benchmark_visible_text_query_v2: undefined, benchmark_marking_verify_v1: undefined, vpm_observation_mode: undefined };
      let alphaTelemetry = null;
      try { alphaTelemetry = normalizeAlphaTelemetry(record.telemetry); }
      catch { return jsonResponse({ error: 'Invalid telemetry envelope' }, 400); }
      // A click with a verified install but no telemetry envelope used to persist
      // nothing at all, so the product learned from none of its own traffic. Record
      // it anyway — but with an ephemeral session id, never the install identifier:
      // Scoop learns about products, not people, and a stable device id in a learning
      // table is exactly the kind of persistent identifier we promise not to keep.
      if (!alphaTelemetry && request.headers.get('x-scoop-install-id')?.trim()) {
        alphaTelemetry = { event_id: crypto.randomUUID(), session_id: crypto.randomUUID(), interaction_started_at: Date.now() };
      }
      if (alphaTelemetry && installId) {
        const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(installId));
        alphaTelemetry.install_hash = [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
      }
      const rawDescription = record.description as Record<string, unknown> | null;
      const sourceImage = parseSourceImage(record.source_image);
      if (record.source_image != null && !sourceImage) return jsonResponse({ error: 'source_image must be a base64 JPEG, PNG, WebP or GIF crop under 2 MB' }, 400);
      const description = normalizeObjectDescription(record.description);
      const context = normalizeContext(record.context);
      const contentRef = context?.content_ref ?? null;
      if (env.ALPHA_ACCESS_LEDGER && env.BENCHMARK_MODE !== 'true' && !/^[a-f0-9-]{36}$/.test(installId)) {
        return jsonResponse({ error: 'Installation ID required' }, 400);
      }
      if (installId) {
        const budgetEventId = alphaTelemetry?.event_id || crypto.randomUUID();
        const balance = await startAlphaScoop(env, {
          installId, eventId: budgetEventId, day: new Date().toISOString().slice(0, 10),
          limit: env.ALPHA_PILOT_MODE === 'true' ? (Number(env.ALPHA_DAILY_SCOOP_LIMIT ?? '') || 3) : 100000,
          maxCostUsd: Number(env.ALPHA_MAX_SCOOP_COST_USD ?? '') || 0.12,
          budgetUsd: Number(env.GLOBAL_INFERENCE_BUDGET_USD ?? '') || 0.5,
          lifetimeBudgetUsd: Number(env.GLOBAL_INFERENCE_LIFETIME_BUDGET_USD ?? '') || 1.0,
        });
        if (!balance.allowed) {
          return jsonResponse({ error: 'Scoop inference budget unavailable', reason: balance.reason ?? 'GLOBAL_INFERENCE_BUDGET', failure_state: 'BUDGET_UNAVAILABLE', retryable: false, budget_remaining: balance.budget_remaining }, 429);
        }
      }

      // Route once, before canonical-memory lookup, then reuse the same Jev
      // decision for commerce and verification. Jev chooses retrieval paths;
      // indexed storage and the verifier remain authoritative.
      let routing: (Parameters<typeof resolveProducts>[7] & { canonical_retrieval_action?: CanonicalRetrievalAction }) | undefined;
      const jevMode = env.JEV_MODE === 'off' || env.JEV_MODE === 'router' || env.JEV_MODE === 'fabric'
        ? env.JEV_MODE
        : env.JEV_DECISION_ROUTER === 'true' ? 'router' : 'off';
      if (jevMode !== 'off') {
        const jevBinding = resolveJevBinding(env);
        if (jevBinding) {
          const input = routerInput(description, Boolean(record.multi_frame_available), commerceProviders(env).length);
          const routed = jevMode === 'fabric'
            ? await routeWithJevFabric(input, jevBinding)
            : await routeWithJev(input, jevBinding);
          const broadSearchOnMiss = jevMode === 'fabric'
            && 'broad_search_on_miss' in routed.telemetry
            && routed.telemetry.broad_search_on_miss === true;
          routing = {
            ...routed.decision,
            telemetry: routed.telemetry,
            ...(broadSearchOnMiss ? { broad_search_on_miss: true } : {}),
          };
        }
      }
      const canonicalRetrievalAction: CanonicalRetrievalAction =
        routing && !routing.telemetry.failed
          ? routing.canonical_retrieval_action ?? 'HYBRID'
          : 'HYBRID';

      // One ledger for this click: every outbound page, image, redirect, model
      // and commerce request draws from it, so the roster cannot quietly cost more
      // subrequests than the platform allows.
      const ledger = createSubrequestLedger();
      const verifiedResolutionStarted = Date.now();
      let durableMappings = await durableVerifiedMappings(env, context?.platform ?? null, contentRef).catch(() => []);
      if (durableMappings.some((mapping) => mapping.provenance === 'admin_verified' && !mapping.canonical_key)) {
        durableMappings = await backfillLegacyAdminCanonicalMappings(env, durableMappings).catch(() => durableMappings);
      }
      const cropAsset = sourceImage && context?.platform && contentRef ? await assetDigest(sourceImage) : null;
      const reviewedNegatives = cropAsset && context?.platform && contentRef
        ? (await verifiedLedgerRequest<{ canonical_keys: string[] }>(env, '/learning/negatives', {
          crop_asset: cropAsset, platform: context.platform, content_ref: contentRef,
        }).catch(() => null))?.canonical_keys ?? [] : [];
      const reviewedNegativeKeys = new Set(reviewedNegatives);
      durableMappings = durableMappings.filter(mapping => !mapping.canonical_key || !reviewedNegativeKeys.has(mapping.canonical_key));
      // A timestamp window is a retrieval hint, not source-pixel identity proof.
      // A saved window can overlap a different bag in the same video. Never
      // expose a legacy window hit as EXACT without independent visual
      // verification through the canonical roster resolver below.
      // Canonical-backed entries remain eligible for that verifier.
      let verifiedMapping = lookupVerifiedProductMapping({
        // Durable/admin mappings win. Alpha seed data is only the fallback until
        // a creator/brand-confirmed mapping is persisted for the same content.
        mappings: [...parseVerifiedProductMappings(env.VERIFIED_PRODUCT_MAPPINGS_JSON), ...durableMappings, ...ALPHA_VERIFIED_PRODUCT_SEEDS]
          // A roster entry, even the only matching entry, is a candidate. Only
          // legacy explicit appearance assertions can use the direct lookup.
          .filter(mapping => mapping.scope === 'time_window' && !mapping.variant_id)
          .filter(mapping => !mapping.canonical_key || !reviewedNegativeKeys.has(mapping.canonical_key)),
        allowTestFixtures: benchmarkMode || env.VERIFIED_PRODUCT_TEST_MODE === 'true',
        platform: context?.platform ?? null,
        contentRef,
        timestampMs: context?.timestamp_ms ?? null,
        description,
      });
      if (verifiedMapping?.scope === 'time_window' && verifiedMapping.provenance !== 'test_fixture') verifiedMapping = null;
      let decisionRoute: DecisionRoute | null = null;
      let decisionPick: SameVideoCanonicalCandidate | null = null;
      let sameVideoReuse: SameVideoReuseDecision = {
        mapping: null,
        canonical_key: null,
        confidence: 0,
        reason: 'no_candidate',
      };
      let sameVideoVisualCheck: SameVideoVisualCheck = {
        decision: sameVideoReuse,
        compared: 0,
        failures: 0,
        failure_reasons: {},
      };
      let crossVideoReuse: CrossVideoReuseDecision = {
        identity: null,
        canonical_key: null,
        confidence: 0,
        reason: 'no_candidate',
      };
      let crossVideoVisualCheck: CrossVideoVisualCheck = {
        decision: crossVideoReuse,
        compared: 0,
        failures: 0,
        failure_reasons: {},
      };
      const configuredRosterMappings = parseVerifiedProductMappings(env.VERIFIED_PRODUCT_MAPPINGS_JSON);
      // Seeds that an imported or configured row explicitly replaces are not
      // active candidates: one product must not appear twice in the roster.
      const supersededSeedIds = supersededProductIds(
        [...configuredRosterMappings, ...durableMappings], context?.platform ?? null, contentRef);
      const allAlphaCanonicalRows = alphaVerifiedCanonicalRowsForContent(
        context?.platform ?? null,
        contentRef,
        context?.timestamp_ms ?? null,
      );
      const alphaCanonicalRows = withoutSuperseded(allAlphaCanonicalRows, supersededSeedIds);
      const configuredCanonicalRows = verifiedRosterCanonicalRowsForContent(
        configuredRosterMappings,
        context?.platform ?? null,
        contentRef,
        context?.timestamp_ms ?? null,
      );
      const partnerCanonicalRows = [...configuredCanonicalRows, ...alphaCanonicalRows].filter(row => !reviewedNegativeKeys.has(row.identity.canonical_key));
      let canonicalRows: SameVideoCanonicalCandidate[] = partnerCanonicalRows;
      const normalizedBrand = (value: string | null | undefined) => (value ?? '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
      const rosterBrands = new Set(canonicalRows.map((row) => normalizedBrand(row.mapping.brand || row.identity.brand)).filter(Boolean));
      const detectedBrand = normalizedBrand(description.brand_candidate);
      // A grounded brand the roster does not contain is an open-world item. Running
      // ten irrelevant roster comparisons only delays the commerce query (the LV
      // Pochette case spent ~34s doing exactly that).
      const outsideRosterBrand = Boolean(env.DECISION_ROUTER_MODE === 'on' && detectedBrand && !rosterBrands.has(detectedBrand));
      const rosterRevision = shortHash(canonicalRows.map((row) => row.identity.canonical_key).sort().join('|'));
      // A verified observation for this exact crop and roster revision answers
      // without re-comparing every candidate. Anything else is a miss.
      if (!verifiedMapping && cropAsset && canonicalRows.length) {
        const reusedEvidence = reuseVerifiedAppearance({ candidates: canonicalRows, crop_hash: cropAsset, roster_revision: rosterRevision, revoked_canonical_keys: reviewedNegativeKeys });
        if (reusedEvidence.mapping) {
          verifiedMapping = reusedEvidence.mapping;
          sameVideoReuse = reusedEvidence;
        }
      }
      if (!verifiedMapping && (durableMappings.length || partnerCanonicalRows.length)) {
        const canonicalMappings = durableMappings.filter((mapping) => Boolean(mapping.canonical_key));
        const durableCanonicalRows = (await Promise.all(canonicalMappings.map(async (mapping) => {
          const identity = mapping.canonical_key
            ? await durableCanonicalProductIdentity(env, mapping.canonical_key).catch(() => null)
            : null;
          return identity ? { mapping, identity: identityWithTrustedVpmObservations(identity, mapping) } : null;
        }))).filter((row): row is NonNullable<typeof row> => Boolean(row));

        canonicalRows = scopedPartnerRosterCandidates({
          partner: partnerCanonicalRows, durable: durableCanonicalRows, timestamp_ms: context?.timestamp_ms,
        }).filter(row => !reviewedNegativeKeys.has(row.identity.canonical_key));

        const decisionMode = env.DECISION_ROUTER_MODE === 'on' || env.DECISION_ROUTER_MODE === 'shadow'
          ? env.DECISION_ROUTER_MODE : 'off';
        if (decisionMode !== 'off' && sourceImage && canonicalRows.length >= 2) {
          const decisionEntries = canonicalRows.slice(0, 12).map((row, index) => ({
            key: `c${index}`,
            canonical_key: row.identity.canonical_key,
            title: row.mapping.title || row.identity.model || row.mapping.product_id,
            brand: row.mapping.brand || row.identity.brand,
            image_reference: row.mapping.image_reference,
          })).filter((candidate): candidate is { key: string; canonical_key: string; title: string; brand: string | null; image_reference: string } => Boolean(candidate.image_reference));
          const decisionCandidates = decisionEntries.map(({ canonical_key: _canonical, ...candidate }) => candidate);
          if (decisionCandidates.length >= 2) {
            try {
              decisionRoute = await routeRosterWithDecision({
                apiKey: env.OPENROUTER_API_KEY ?? '',
                baseUrl: env.OPENROUTER_BASE_URL,
                cropDataUrl: `data:${sourceImage.mimeType};base64,${sourceImage.data}`,
                candidates: decisionCandidates,
                origin: env.REFERENCE_ORIGIN || new URL(request.url).origin,
                timeoutMs: Number(env.DECISION_ROUTER_TIMEOUT_MS ?? '') || 8000,
              });
              if (decisionMode === 'on' && decisionRoute) {
                const minConfidence = Math.max(0, Math.min(1, Number(env.DECISION_ROUTER_MIN_CONFIDENCE ?? '') || 0.55));
                const choiceIndex = decisionRoute.choice ? Number(decisionRoute.choice.slice(1)) : -1;
                if (decisionRoute.choice && decisionRoute.confidence >= minConfidence && Number.isInteger(choiceIndex) && decisionCandidates[choiceIndex]) {
                  decisionPick = canonicalRows[choiceIndex] ?? null;
                  const topK = Math.max(1, Math.min(5, Number(env.DECISION_ROUTER_TOP_K ?? '') || 3));
                  const keys = new Set<string>([decisionCandidates[choiceIndex].key]);
                  for (const key of decisionRoute.shortlist.slice(0, topK - 1)) keys.add(key);
                  const allowed = new Set([...keys].map((key) => decisionEntries[Number(key.slice(1))]?.canonical_key).filter(Boolean));
                  const narrowed = canonicalRows.filter((row) => allowed.has(row.identity.canonical_key));
                  if (narrowed.length) canonicalRows = narrowed;
                }
              }
            } catch (error) {
              logSafeError(error);
            }
          }
        }

        const skipRosterVisual = Boolean(env.DECISION_ROUTER_MODE === 'on' && outsideRosterBrand
          && decisionRoute !== null && decisionRoute.choice == null && !decisionPick);
        if (skipRosterVisual) {
          // A brand outside the roster plus a high-confidence NONE means there
          // is nothing useful to compare. Keep the roster out of the commerce
          // query as well; this is the LV/Chanel open-world path.
          canonicalRows = [];
        } else {
          sameVideoVisualCheck = await confirmSameVideoReuseWithImage(
            env,
            description,
            context,
            sourceImage,
            canonicalRows,
            ledger,
            // wrangler rewrites the request URL to the configured route, so the host
            // the client used is not necessarily the host this worker answers for.
            // The reference origin, when set, is the one that serves the images.
            env.REFERENCE_ORIGIN ? new URL(env.REFERENCE_ORIGIN).host : new URL(request.url).host,
          );
        }
        sameVideoReuse = sameVideoVisualCheck.decision;
        if (sameVideoReuse.mapping) {
          verifiedMapping = sameVideoReuse.mapping;
          const trustedReason = sameVideoReuse.reason === 'model_exact'
            || sameVideoReuse.reason === 'distinctive_text_exact'
            || sameVideoReuse.reason === 'visual_confirmed';
          if (trustedReason && verifiedMapping.canonical_key && context?.platform && contentRef) {
            const learned = await persistTrustedVpmObservation(env, {
              platform: context.platform,
              content_ref: contentRef,
              canonical_key: verifiedMapping.canonical_key,
              observation: {
                observed_at: new Date().toISOString(),
                timestamp_ms: context.timestamp_ms ?? null,
                reason: sameVideoReuse.reason as 'model_exact' | 'distinctive_text_exact' | 'visual_confirmed',
                confidence: sameVideoReuse.confidence,
                crop_hash: cropAsset,
                roster_revision: rosterRevision,
                visible_text: description.visible_text,
                logos_markings: description.logos_markings,
                distinctive_features: description.distinctive_features,
                shape_silhouette: description.shape_silhouette,
                style_attributes: description.style_attributes,
                color: description.color || null,
                material: description.material || null,
              },
            }).catch(() => null);
            if (learned) verifiedMapping = learned;
          }
        }
      }
      // Unresolved roster evidence is not an open-set miss. A different memory
      // candidate must not acquire Exact while roster rivals remain unchecked.
      if (!verifiedMapping && !['incomplete_comparison', 'ambiguous', 'visual_unavailable', 'roster_exceeds_visual_budget'].includes(sameVideoReuse.reason)) {
        const sameVideoCanonicalKeys = new Set(
          [...reviewedNegativeKeys, ...canonicalRows.map(row => row.identity.canonical_key),
            ...durableMappings.map((mapping) => mapping.canonical_key).filter((key): key is string => Boolean(key))],
        );
        crossVideoVisualCheck = await confirmCrossVideoReuseWithImage(
          env,
          description,
          context,
          sourceImage,
          sameVideoCanonicalKeys,
          canonicalRetrievalAction,
        );
        crossVideoReuse = crossVideoVisualCheck.decision;
        if (crossVideoReuse.identity && (crossVideoReuse.equivalent_canonical_keys?.length ?? 0) > 1) {
          const consolidated = await consolidateCanonicalProducts(
            env,
            crossVideoReuse.equivalent_canonical_keys!,
          ).catch(() => null);
          if (consolidated) {
            crossVideoReuse = {
              ...crossVideoReuse,
              identity: consolidated,
              canonical_key: consolidated.canonical_key,
            };
          }
        }
        if (crossVideoReuse.identity) {
          const reused = crossVideoMapping(crossVideoReuse.identity, context);
          if (reused) {
            verifiedMapping = reused;
            if (reused.provenance === 'admin_verified') {
              verifiedMapping = await persistAdminVerifiedMapping(env, reused).catch(() => reused);
            }
          }
        }
      }

      if (verifiedMapping) {
        const configuredProviders = commerceProviders(env);
        const refreshed = await refreshVerifiedOffers(configuredProviders, verifiedMapping, {
          env,
          description,
          context,
          sourceImage,
        }, ledger);
        const total_ms = Date.now() - verifiedResolutionStarted;
        recordAlphaScoop({
          telemetry: alphaTelemetry,
          state: 'RESULTS',
          totalMs: total_ms,
          providersUsed: refreshed.providers_used,
          resultRows: refreshed.products.map((product) => ({ id: product.id, result_class: product.result_class })),
          verificationUsage: sameVideoVisualCheck.usage ?? crossVideoVisualCheck.usage,
          commerceCalls: refreshed.commerce_calls,
          visionUsage: rawDescription?.provider_usage,
        });
        const verifiedLearning = persistAlphaLearning({
          env,
          telemetry: alphaTelemetry,
          description,
          state: 'RESULTS',
          total_ms,
          products: refreshed.products,
          query: {
            query: verifiedMapping.title,
            category: verifiedMapping.object_type,
            subcategory: verifiedMapping.object_type,
            brand: verifiedMapping.brand || null,
            model: verifiedMapping.product_id || null,
            attributes: [],
          },
          verification_usage: sameVideoVisualCheck.usage ?? crossVideoVisualCheck.usage,
          commerce_calls: refreshed.commerce_calls,
          verified_canonical_key: verifiedMapping.canonical_key ?? null,
          // A confirmed mapping is still a decision: keep the same telemetry the
          // no-mapping path records, so a hit can be compared with a miss.
          decision: sameVideoVisualCheck ? {
            reason: sameVideoVisualCheck.decision?.reason ?? null,
            canonical_key: sameVideoVisualCheck.decision?.canonical_key ?? verifiedMapping.canonical_key ?? null,
            compared: sameVideoVisualCheck.compared,
            family: sameVideoVisualCheck.retrieval?.family_stage ?? null,
            shortlist: sameVideoVisualCheck.retrieval?.coverage?.preview ?? null,
            coverage: sameVideoVisualCheck.retrieval?.coverage
              ? { shortlisted: sameVideoVisualCheck.retrieval.coverage.shortlisted,
                compared: sameVideoVisualCheck.retrieval.coverage.compared,
                skipped: sameVideoVisualCheck.retrieval.coverage.skipped,
                preview: (sameVideoVisualCheck.retrieval.coverage.preview ?? []).slice(0, 40) }
              : null,
            unresolved: (sameVideoVisualCheck.retrieval?.unresolved_keys ?? []).slice(0, 40),
            verified: (sameVideoVisualCheck.retrieval?.verified_keys ?? []).slice(0, 40),
            top_scores: sameVideoVisualCheck.top_scores ?? null,
            candidate_readings: candidateReadings(sameVideoVisualCheck.comparisons, sameVideoVisualCheck.retrieval?.candidate_images),
            suggestion_gate: sameVideoVisualCheck.retrieval?.suggestion_gate ?? null,
            rejected: sameVideoVisualCheck.rejected ?? null,
            contradictions: sameVideoVisualCheck.contradictions ?? null,
            returned: refreshed.products.slice(0, 12).map((product) => ({
              id: product.id, class: product.result_class, provenance: product.provenance ?? null, price: product.price ?? null,
            })),
          } : undefined,
          routing: routing && routing.telemetry ? {
            mode: routing.telemetry.request_schema_version === 'jev-fabric-v1' ? 'fabric' : 'router',
            commerce_action: routing.commerce_action,
            verification_action: routing.verification_action,
            multiframe_action: routing.telemetry.multiframe_action,
            canonical_retrieval_action: routing.canonical_retrieval_action ?? 'HYBRID',
            failed: routing.telemetry.failed,
            latency_ms: routing.telemetry.latency_ms,
          } : null,
          context: {
            platform: context?.platform ?? null,
            content_ref: contentRef,
            timestamp_ms: context?.timestamp_ms ?? null,
          },
        }).catch((error) => { logSafeError(error); });
        if (ctx?.waitUntil) ctx.waitUntil(verifiedLearning);
        else await verifiedLearning;
        return jsonResponse({
          query: {
            query: verifiedMapping.title,
            category: verifiedMapping.object_type,
            subcategory: verifiedMapping.object_type,
            brand: verifiedMapping.brand || null,
            model: verifiedMapping.product_id || null,
            attributes: [],
          },
          products: alphaPresentationProducts(dropUnrelatedCommerce(narrowedRosterProducts(refreshed.products, Boolean(sameVideoVisualCheck.retrieval?.family_stage?.advancing?.length))), env),
          state: 'RESULTS',
          providers_configured: configuredProviders.map(({ name }) => name),
          providers_used: refreshed.providers_used,
          attempts: refreshed.providers_used.length,
          verification: {
            retrieved: refreshed.products.length,
            metadata_prefiltered: 0,
            light_escalations: 0,
            compared: sameVideoVisualCheck.compared + crossVideoVisualCheck.compared,
            image_failures: sameVideoVisualCheck.failures + crossVideoVisualCheck.failures,
            image_failure_reasons: { ...sameVideoVisualCheck.failure_reasons, ...crossVideoVisualCheck.failure_reasons },
            ...(sameVideoVisualCheck.billing ?? crossVideoVisualCheck.billing
              ? { billing: sameVideoVisualCheck.billing ?? crossVideoVisualCheck.billing }
              : {}),
            rejected: sameVideoVisualCheck.rejected ?? 0,
            contradictions: sameVideoVisualCheck.contradictions ?? {},
            top_scores: sameVideoVisualCheck.top_scores ?? [],
          },
          cost_usage: {
            commerce_calls: refreshed.commerce_calls,
            verification_usage: sameVideoVisualCheck.usage ?? crossVideoVisualCheck.usage ?? {
              provider: 'none',
              model: 'none',
              requests: 0,
              prompt_tokens: 0,
              completion_tokens: 0,
              total_tokens: 0,
              cost_usd: 0,
            },
          },
          feedback_learning: { penalized: 0, suppressed: 0, signal_levels: { exact: 0, candidate_global: 0, family: 0 }, reviewed_roster_suppressed: reviewedNegatives.length },
          verified_mapping: {
            // A narrowed roster never claims a verified hit: the extension badges
            // "Exact match" from this flag, and the clicked variant may not have
            // been compared. The products are still returned as useful results.
            hit: !Boolean(sameVideoVisualCheck.retrieval?.family_stage?.advancing?.length),
            ...(sameVideoVisualCheck.retrieval?.family_stage?.advancing?.length ? { narrowed: true } : {}),
            roster_retrieval: sameVideoVisualCheck.retrieval,
            subrequests: ledger.snapshot(),
          // Counts only: establish whether a replay is using imported variants
          // or falling back to alpha seeds, without disclosing catalog content.
          // Benchmark worker only: per-candidate verifier scores keyed by roster
          // handle, so a replay can show how the verifier ranked the roster.
          // Numbers and roster ids, never images, titles or model text.
          ...(benchmarkMode ? { roster_comparison_scores: canonicalRows.map((row) => {
            const comparison = sameVideoVisualCheck.comparisons?.[row.identity.canonical_key];
            const round = sameVideoVisualCheck.head_to_head?.comparisons[row.identity.canonical_key];
            return {
              id: row.mapping.product_id,
              similarity: comparison?.similarity ?? null,
              confidence: comparison?.confidence ?? null,
              details: comparison?.matching_details?.length ?? 0,
              strict: strictVisualOutcome(comparison),
              ...(round ? { round_similarity: round.similarity, round_confidence: round.confidence, round_strict: strictVisualOutcome(round) } : {}),
            };
          }) } : {}),
          ...(sameVideoVisualCheck.head_to_head ? { head_to_head: { rivals: sameVideoVisualCheck.head_to_head.rivals, outcome: sameVideoVisualCheck.head_to_head.outcome } } : {}),
          roster_sources: {
            configured: configuredCanonicalRows.length,
            alpha_seed: alphaCanonicalRows.length,
            superseded_seed: allAlphaCanonicalRows.length - alphaCanonicalRows.length,
            durable: durableMappings.length,
            canonical_candidates: canonicalRows.length,
          },
            provenance: verifiedMapping.provenance,
            product_id: verifiedMapping.product_id,
            ...(verifiedMapping.canonical_key ? { canonical_key: verifiedMapping.canonical_key } : {}),
            ...(verifiedMapping.track_id ? { track_id: verifiedMapping.track_id } : {}),
            track_diagnostics: {
              outcome: crossVideoReuse.identity ? 'CROSS_VIDEO_REUSED' : sameVideoReuse.mapping ? 'TRACK_REUSED' : 'TIME_WINDOW_HIT',
              candidate_count: durableMappings.filter((mapping) => Boolean(mapping.track_id)).length,
              decision_reason: crossVideoReuse.identity ? crossVideoReuse.reason : sameVideoReuse.reason,
              confidence: crossVideoReuse.identity ? crossVideoReuse.confidence : sameVideoReuse.confidence,
              visual_compared: sameVideoVisualCheck.compared + crossVideoVisualCheck.compared,
              visual_failures: sameVideoVisualCheck.failures + crossVideoVisualCheck.failures,
              ...(sameVideoReuse.mapping?.track_id ? { selected_track_id: sameVideoReuse.mapping.track_id } : {}),
              ...(crossVideoReuse.canonical_key ? { selected_cross_video_canonical_key: crossVideoReuse.canonical_key } : {}),
              ...(context?.timestamp_ms != null ? { observation_timestamp_ms: context.timestamp_ms } : {}),
              promotion_window_start_ms: verifiedMapping.timestamp_start_ms,
              promotion_window_end_ms: verifiedMapping.timestamp_end_ms,
              ...(record.vpm_observation_mode === 'nearby_frame_recovery' ? { observation_mode: 'nearby_frame_recovery' } : {}),
              trusted_observation_count: verifiedMapping.trusted_observations?.length ?? 0,
            },
            ...(crossVideoReuse.identity ? {
              reuse: 'cross_video',
              canonical_key: crossVideoReuse.canonical_key,
              confidence: crossVideoReuse.confidence,
              reason: crossVideoReuse.reason,
              visual_similarity: crossVideoReuse.visual_similarity,
              visual_confidence: crossVideoReuse.visual_confidence,
            } : sameVideoReuse.mapping ? {
              reuse: 'same_video',
              canonical_key: sameVideoReuse.canonical_key,
              confidence: sameVideoReuse.confidence,
              reason: sameVideoReuse.reason,
            } : {}),
          },
          latency_ms: total_ms,
          timing: {
            provider_retrieval_ms: refreshed.provider_retrieval_ms,
            candidate_verification_ms: (sameVideoVisualCheck.timing?.total_ms ?? 0) + (crossVideoVisualCheck.timing?.total_ms ?? 0),
            candidate_image_fetch_ms: (sameVideoVisualCheck.timing?.image_fetch_ms ?? 0) + (crossVideoVisualCheck.timing?.image_fetch_ms ?? 0),
            candidate_model_verification_ms: (sameVideoVisualCheck.timing?.model_ms ?? 0) + (crossVideoVisualCheck.timing?.model_ms ?? 0),
            verification_batches: [...(sameVideoVisualCheck.timing?.batches ?? []), ...(crossVideoVisualCheck.timing?.batches ?? [])],
            total_ms,
          },
        });
      }
      // No Exact from this video's roster, but the verifier found one or more
      // roster products strongly alike. Show those, as SIMILAR, ahead of open-web
      // results: the partner's own listing of the likely product is more useful
      // than a web search, and it claims likeness, not identity.
      const rosterComparisons = new Map(Object.entries(sameVideoVisualCheck.comparisons ?? {}));
      // The detail-less fallback exists for a known family whose variant the crop
      // cannot settle. When the family round identified no roster family at all,
      // the object is not in this roster; surfacing the least-bad likeness then is
      // a wrong-family guess, not an honest alternative. Keep the fallback only
      // when a family advanced.
      const familyStage = sameVideoVisualCheck.retrieval?.family_stage;
      const familyIdentified = rosterFamilyIdentified(familyStage);
      const rosterSuggestions: ProductCandidate[] = probableRosterCandidates({
        candidates: canonicalRows,
        comparisons: rosterComparisons,
        description,
        allowDetailLess: env.SIMILAR_FALLBACK === '1' && familyIdentified,
        ...(familyStage ? { familyIdentified } : {}),
        similarityFloor: Number(env.PROBABLE_SIMILARITY ?? '') || undefined,
        confidenceFloor: Number(env.PROBABLE_CONFIDENCE ?? '') || undefined,
      }).map(({ candidate, similarity, confidence }) => {
        const base = verifiedMappingProduct(candidate.mapping);
        return {
          ...base,
          id: `roster-candidate:${base.id}`,
          result_class: 'SIMILAR' as const,
          relationship: 'SIMILAR' as const,
          identity_key: `roster-candidate:${verifiedIdentityKey(candidate.mapping.product_id)}`,
          verification_status: 'multimodal' as const,
          verification_image_similarity: similarity,
          verification_image_confidence: confidence,
          verification_score: Math.round(similarity * 100),
          verification_reasons: ['strong visual match to a product in this video; not confirmed as the exact item'],
        };
      });
      const curatedRemote = await readRemoteConfig(env);
      const curatedContentRef = context?.platform && contentRef ? `${context.platform}:${contentRef}` : contentRef;
      const curatedRoster = curatedContentRef ? curatedRemote.rosters[curatedContentRef] : undefined;
      const curatedProducts: readonly RemoteRosterProduct[] = curatedRoster
        ? (curatedRoster.disabled ? [] : curatedRoster.products)
        : (curatedContentRef ? descriptionProductsFor(curatedContentRef).map((product) => ({ ...product, brand: 'Quince', campaign_id: 'quince-dana', description_only: true })) : []);
      const curated = curatedProducts.length ? curatedCommerceProvider(curatedProducts) : null;
      const providers = commerceProviders(env);
      if (curated) providers.unshift(curated);
      if (!providers.length && !benchmarkMode && !rosterSuggestions.length) {
        recordFailureState('commerce', 'NO_CONFIGURED_PROVIDER', false);
        // The shopping layer being unconfigured must not hide why identification
        // abstained: a caller that only sees NO_CONFIGURED_PROVIDER cannot tell a
        // missing key from a roster too large to cover.
        return jsonResponse({
          error: 'Shopping sources are temporarily unavailable',
          reason: 'NO_CONFIGURED_PROVIDER',
          failure_state: 'TEMPORARILY_UNAVAILABLE',
          retryable: false,
          identification_reason: sameVideoReuse.reason,
          roster_retrieval: sameVideoVisualCheck.retrieval,
        }, 503);
      }
      const creatorId = creatorForContent(env.ALPHA_CREATOR_CONTENT_MAP, contentRef);
      const affiliateClickRef = env.ALPHA_ATTRIBUTION_SECRET && creatorId && contentRef && alphaTelemetry
        ? await makeCommerceClickRef({
            secret: env.ALPHA_ATTRIBUTION_SECRET,
            creator_id: creatorId,
            content_ref: contentRef,
            event_id: alphaTelemetry.event_id,
          })
        : null;
      const visibleTextQueryV2 = env.VISIBLE_TEXT_QUERY_V2 === 'true' || record.benchmark_visible_text_query_v2 === true;
      // Keep identity proof conservative after a roster miss, but do not throw away
      // useful family/subtype hypotheses before retrieval. Retrieval and verification
      // are deliberately different evidence roles.
      const pickedDescription = decisionPick ? {
        ...description,
        brand_candidate: decisionPick.mapping.brand,
        model_candidate: decisionPick.mapping.title,
        category: decisionPick.mapping.object_type,
        subcategory: decisionPick.mapping.object_type,
        identity_confidence: Math.max(description.identity_confidence, decisionRoute?.confidence ?? 0),
      } : null;
      const fallbackDescription = pickedDescription
        ?? (canonicalRows.length && !outsideRosterBrand ? rosterFallbackDescription(description) : description);
      // An unresolved roster is not evidence for the model's guessed family.
      // Retaining that guess in commerce queries can promote an unrelated sibling
      // offer ahead of the unverified roster candidates. Keep physical evidence,
      // but suppress unsupported model names until the comparison is complete.
      const retrievalDescription = pickedDescription
        ?? (canonicalRows.length && !outsideRosterBrand
          ? (['incomplete_comparison', 'ambiguous', 'visual_unavailable', 'roster_exceeds_visual_budget'].includes(sameVideoReuse.reason)
            ? fallbackDescription
            : rosterFallbackRetrievalDescription(description))
          : description);
      const baseQueries = buildProductQueryVariants(retrievalDescription, context, visibleTextQueryV2);
      // Rank the entire roster independent of partner input order, then spend the
      // bounded open-world query budget on the strongest roster hypotheses.
      // These queries nominate candidates only and never assert identity.
      const rankedRosterRows = rankSameVideoRosterCandidates({ description, candidates: canonicalRows })
        // A rejected roster reference is not a useful commerce hypothesis.
        .filter(row => {
          const comparison = sameVideoVisualCheck.comparisons?.[row.identity.canonical_key];
          if (!comparison || comparison.confidence < .9) return true;
          return Boolean(resolveSameVideoReuse({ description, candidates: [row],
            comparisons: new Map([[row.identity.canonical_key, comparison]]) }).mapping);
        });
      const rosterQueries = rankedRosterRows.slice(0, 4).map(row => ({
        ...baseQueries[0], query: row.identity.title, model: null,
      }));
      const queries = [baseQueries[0], ...rosterQueries, ...baseQueries.slice(1)].filter((query, index, all) =>
        all.findIndex(other => other.query === query.query) === index).map((query) => affiliateClickRef
        ? { ...query, affiliate_reference_id: affiliateClickRef }
        : query);
      const routingActive = Boolean(routing && !routing.telemetry.failed);
      const routedProviders = routingActive && routing?.commerce_action === 'SKIP' ? [] : providers;
      if (curated && !routedProviders.some((provider) => provider.name === 'curated')) routedProviders.unshift(curated);
      const routedQueries = !routingActive
        ? queries
        : routing?.commerce_action === 'SKIP'
          ? queries.slice(0, 1)
          : queries;
      const started = Date.now();
      const markingVerifyV1 = record.benchmark_marking_verify_v1 === true;
      const resolved = await resolveProducts(routedProviders, routedQueries, fallbackDescription, env, context, sourceImage, compareCandidateImages, routing, markingVerifyV1, ledger);
      if (alphaTelemetry?.event_id && installId) {
        const actualCost = Math.max(0.005,
          Number(resolved.cost_usage.verification_usage.cost_usd ?? 0)
          + Number((description.provider_usage as { cost_usd?: number } | undefined)?.cost_usd ?? 0)
          + Number(decisionRoute?.cost_usd ?? 0));
        await finishAlphaScoop(env, {
          installId, eventId: alphaTelemetry.event_id, day: new Date().toISOString().slice(0, 10), actualCostUsd: actualCost,
        }).catch(() => false);
      }
      if (sameVideoVisualCheck.usage) {
        const usage = resolved.cost_usage.verification_usage;
        usage.requests += sameVideoVisualCheck.usage.requests ?? 0;
        usage.prompt_tokens += sameVideoVisualCheck.usage.prompt_tokens ?? 0;
        usage.completion_tokens += sameVideoVisualCheck.usage.completion_tokens ?? 0;
        usage.total_tokens += sameVideoVisualCheck.usage.total_tokens ?? 0;
        usage.cost_usd += sameVideoVisualCheck.usage.cost_usd ?? 0;
        resolved.verification.compared += sameVideoVisualCheck.compared;
        resolved.verification.image_failures += sameVideoVisualCheck.failures;
        for (const [reason, count] of Object.entries(sameVideoVisualCheck.failure_reasons)) {
          resolved.verification.image_failure_reasons[reason] = (resolved.verification.image_failure_reasons[reason] ?? 0) + count;
        }
        if (sameVideoVisualCheck.timing) {
          resolved.timing.candidate_verification_ms += sameVideoVisualCheck.timing.total_ms;
          resolved.timing.candidate_image_fetch_ms += sameVideoVisualCheck.timing.image_fetch_ms;
          resolved.timing.candidate_model_verification_ms += sameVideoVisualCheck.timing.model_ms;
          resolved.timing.verification_batches.push(...sameVideoVisualCheck.timing.batches);
        }
      }
      // Counts only, never model text: what the suggestion gate saw, so an empty
      // roster panel can be explained from the decision record instead of another
      // paid run. `material_readings_differ` counts comparisons where the two
      // independent readings disagreed only in wording before compatibility.
      const suggestionVetoes: Record<string, number> = {};
      for (const comparison of rosterComparisons.values()) {
        const attribute = criticalContradictionKey(comparison);
        if (attribute) suggestionVetoes[attribute] = (suggestionVetoes[attribute] ?? 0) + 1;
      }
      const materialReadingsDiffer = [...rosterComparisons.values()].filter((comparison) => {
        const source = comparison.source?.material;
        const candidate = comparison.candidate?.material;
        if (!source?.value || !candidate?.value || source.confidence < .8 || candidate.confidence < .8) return false;
        return source.value.trim().toLowerCase() !== candidate.value.trim().toLowerCase();
      }).length;
      sameVideoVisualCheck.retrieval = {
        ...(sameVideoVisualCheck.retrieval ?? { roster_count: canonicalRows.length, retrieved_keys: [], verified_keys: [], unresolved_keys: [] }),
        suggestion_gate: { compared: rosterComparisons.size, admitted: rosterSuggestions.length,
          material_readings_differ: materialReadingsDiffer, vetoed: suggestionVetoes },
      };
      // An unverified marketplace row has to describe the identified product. A
      // price on an unrelated bag is worse than no row: it reads as an offer for
      // the thing the user clicked.
      const anchorTokens = identityTokens([
        rosterSuggestions[0]?.title,
        rosterSuggestions[0]?.model,
        // No roster suggestion means no identity anchor: fall back to the model the
        // recognition step actually named, never to a brand alone.
        resolved.query?.model ?? description.model_candidate ?? '',
      ].filter(Boolean).join(' '));
      // With no identity anchor there is nothing an unverified marketplace row can be
      // checked against, so every RELATED row is an unrelated listing wearing the
      // click's timestamp. Measured on an out-of-roster frame: five commerce rows
      // survived, including a bag from a different family.
      const beforeAnchor = resolved.products.length;
      resolved.products = resolved.products.filter((product) => product.result_class !== 'RELATED'
        || (anchorTokens.length > 0 && sharesIdentity(product, anchorTokens)));
      const dropped = beforeAnchor - resolved.products.length;
      if (dropped > 0) {
        resolved.verification.contradictions['related_without_identity_evidence'] =
          (resolved.verification.contradictions['related_without_identity_evidence'] ?? 0) + dropped;
      }
      if (rosterSuggestions.length) {
        const suggested = new Set(rosterSuggestions.map(product => product.destination));
        const rest = resolved.products.filter(product => !product.destination || !suggested.has(product.destination));
        const exactCount = rest.filter(product => product.result_class === 'EXACT').length;
        // Anything already Exact stays on top; suggestions lead everything else.
        resolved.products = [...rest.slice(0, exactCount), ...rosterSuggestions, ...rest.slice(exactCount)];
      }
      const feedbackEvidenceKey = evidenceFingerprint(description);
      const feedbackFamilyKey = feedbackFamily({
        category: resolved.query.category,
        subcategory: resolved.query.subcategory,
        brand: resolved.query.brand,
        model: resolved.query.model,
      });
      let feedbackLearning = {
        penalized: 0,
        suppressed: 0,
        signal_levels: { exact: 0, candidate_global: 0, family: 0 },
        reviewed_roster_suppressed: reviewedNegatives.length,
      };
      if (env.FEEDBACK_LEDGER && resolved.products.length) {
        try {
          const penalties = await feedbackPenalties(env, feedbackEvidenceKey, resolved.products, feedbackFamilyKey);
          const adjusted = applyFeedbackPenalties(resolved.products, penalties);
          resolved.products = adjusted.products;
          feedbackLearning = {
            penalized: adjusted.penalized,
            suppressed: adjusted.suppressed,
            signal_levels: adjusted.signal_levels,
            reviewed_roster_suppressed: reviewedNegatives.length,
          };
        } catch (error) {
          logSafeError(error);
        }
      }
      // Creator offers stand on their own. Only a surviving, visually supported
      // roster result can rescue a failed marketplace lookup after suppression.
      if (resolved.products.some(product => rosterSuggestions.some(row => row.id === product.id))) {
        const degraded = resolved.state === 'TEMPORARILY_UNAVAILABLE'
          || resolved.provider_outcome === 'PROVIDER_BLOCKED' || (!providers.length && !benchmarkMode);
        resolved.state = 'RESULTS';
        if (degraded) resolved.provider_outcome = 'PARTIAL_FAILURE';
        else if (resolved.provider_outcome === 'NO_MATCH') resolved.provider_outcome = 'OK';
      }
      const total_ms = Date.now() - started + (sameVideoVisualCheck.timing?.total_ms ?? 0);
      const failureState = resolved.state === 'TEMPORARILY_UNAVAILABLE' ? 'TEMPORARILY_UNAVAILABLE' : resolved.state === 'NO_RESULTS' ? 'NO_RESULTS' : undefined;
      if (resolved.state === 'TEMPORARILY_UNAVAILABLE') recordFailureState('commerce', 'PROVIDER_UNAVAILABLE', true);
      else if (resolved.state === 'NO_RESULTS') recordFailureState('commerce', 'NO_RESULTS', false);
      recordAlphaScoop({
        telemetry: alphaTelemetry,
        state: resolved.state,
        totalMs: total_ms,
        providersUsed: resolved.providers_used,
        resultRows: resolved.products.map((product) => ({ id: product.id, result_class: product.result_class })),
        verificationUsage: resolved.cost_usage?.verification_usage,
        commerceCalls: resolved.cost_usage?.commerce_calls,
        visionUsage: rawDescription?.provider_usage,
        failureState,
      });
      const learningWrite = persistAlphaLearning({
        env,
        telemetry: alphaTelemetry,
        description,
        state: resolved.state,
        total_ms,
        products: resolved.products,
        query: resolved.query,
        verification_usage: resolved.cost_usage?.verification_usage,
        commerce_calls: resolved.cost_usage?.commerce_calls,
        decision: sameVideoVisualCheck ? {
          reason: sameVideoVisualCheck.decision?.reason ?? null,
          canonical_key: sameVideoVisualCheck.decision?.canonical_key ?? null,
          compared: sameVideoVisualCheck.compared,
          family: sameVideoVisualCheck.retrieval?.family_stage ?? null,
          shortlist: sameVideoVisualCheck.retrieval?.coverage?.preview ?? null,
          coverage: sameVideoVisualCheck.retrieval?.coverage
            ? { shortlisted: sameVideoVisualCheck.retrieval.coverage.shortlisted,
              compared: sameVideoVisualCheck.retrieval.coverage.compared,
              skipped: sameVideoVisualCheck.retrieval.coverage.skipped,
              preview: (sameVideoVisualCheck.retrieval.coverage.preview ?? []).slice(0, 40) }
            : null,
          unresolved: (sameVideoVisualCheck.retrieval?.unresolved_keys ?? []).slice(0, 40),
          verified: (sameVideoVisualCheck.retrieval?.verified_keys ?? []).slice(0, 40),
          top_scores: sameVideoVisualCheck.top_scores ?? null,
          candidate_readings: candidateReadings(sameVideoVisualCheck.comparisons, sameVideoVisualCheck.retrieval?.candidate_images),
          suggestion_gate: sameVideoVisualCheck.retrieval?.suggestion_gate ?? null,
          rejected: sameVideoVisualCheck.rejected ?? null,
          contradictions: sameVideoVisualCheck.contradictions ?? null,
          returned: resolved.products.slice(0, 12).map((product) => ({
            id: product.id,
            class: product.result_class,
            provenance: product.provenance ?? null,
            price: product.price ?? null,
          })),
        } : undefined,
        routing: routing && routing.telemetry ? {
          mode: routing.telemetry.request_schema_version === 'jev-fabric-v1' ? 'fabric' : 'router',
          commerce_action: routing.commerce_action,
          verification_action: routing.verification_action,
          multiframe_action: routing.telemetry.multiframe_action,
          canonical_retrieval_action: routing.canonical_retrieval_action ?? 'HYBRID',
          failed: routing.telemetry.failed,
          latency_ms: routing.telemetry.latency_ms,
        } : null,
        context: {
          platform: context?.platform ?? null,
          content_ref: contentRef,
          timestamp_ms: context?.timestamp_ms ?? null,
        },
      }).catch((error) => { logSafeError(error); });
      if (ctx?.waitUntil) ctx.waitUntil(learningWrite);
      else await learningWrite;
      if (alphaTelemetry && env.FEEDBACK_LEDGER && resolved.products.length) {
        const feedbackWrites = resolved.products.map((product) => persistFeedbackContext(env, {
          event_id: alphaTelemetry!.event_id,
          session_id: alphaTelemetry!.session_id,
          result_id: product.id,
          candidate_key: feedbackCandidateKey(product),
          provider: product.provider || product.provenance || 'unknown',
          provenance: product.provenance || 'unknown',
          result_class: product.result_class,
          evidence_key: feedbackEvidenceKey,
          query: resolved.query.query,
          category: resolved.query.category,
          subcategory: resolved.query.subcategory,
          brand: resolved.query.brand,
          model: resolved.query.model,
          vision_model: env.OPENROUTER_MODEL || env.GEMINI_MODEL || env.VISION_PROVIDER || null,
          ranking_policy: FEEDBACK_RANKING_POLICY,
          created_at: new Date().toISOString(),
        }));
        const writeTask = Promise.all(feedbackWrites).then(() => undefined).catch((error) => { logSafeError(error); });
        if (ctx?.waitUntil) ctx.waitUntil(writeTask);
        else await writeTask;
      }
      let attributedProducts = resolved.products;
      if (env.ALPHA_ATTRIBUTION_SECRET && creatorId && contentRef && alphaTelemetry) {
        attributedProducts = await Promise.all(resolved.products.map(async (product) => {
          const merchant = product.provider || product.provenance || 'unknown';
          const attribution = await makeAttribution({
            secret: env.ALPHA_ATTRIBUTION_SECRET as string,
            creator_id: creatorId,
            content_ref: contentRef,
            event_id: alphaTelemetry!.event_id,
            result_id: product.id,
            merchant,
            affiliate_network: product.provider === 'ebay' && env.EBAY_AFFILIATE_CAMPAIGN_ID ? 'ebay-epn' : null,
            click_ref: affiliateClickRef,
          });
          return { ...product, attribution_token: attribution.attribution_token, click_ref: attribution.click_ref };
        }));
      }
      return jsonResponse({
        ...resolved,
        verification: {
          ...resolved.verification,
          ...(sameVideoVisualCheck.billing ?? crossVideoVisualCheck.billing
            ? { billing: sameVideoVisualCheck.billing ?? crossVideoVisualCheck.billing }
            : {}),
        },
        products: alphaPresentationProducts(dropUnrelatedCommerce(narrowedRosterProducts(attributedProducts, Boolean(sameVideoVisualCheck.retrieval?.family_stage?.advancing?.length))), env),
        feedback_learning: feedbackLearning,
        decision_router: decisionRoute ? {
          mode: env.DECISION_ROUTER_MODE === 'on' ? 'on' : env.DECISION_ROUTER_MODE === 'shadow' ? 'shadow' : 'off',
          choice: decisionRoute.choice,
          confidence: decisionRoute.confidence,
          shortlist: decisionRoute.shortlist.slice(0, 5),
          cost_usd: decisionRoute.cost_usd,
          input_tokens: decisionRoute.input_tokens,
          latency_ms: decisionRoute.latency_ms,
        } : undefined,
        verified_mapping: {
          hit: false,
          roster_retrieval: sameVideoVisualCheck.retrieval,
          // Counts only, same as the hit response. Without them a replay that
          // returns no Exact cannot show which roster the resolver actually used.
          // Benchmark worker only: per-candidate verifier scores keyed by roster
          // handle, so a replay can show how the verifier ranked the roster.
          // Numbers and roster ids, never images, titles or model text.
          ...(benchmarkMode ? { roster_comparison_scores: canonicalRows.map((row) => {
            const comparison = sameVideoVisualCheck.comparisons?.[row.identity.canonical_key];
            const round = sameVideoVisualCheck.head_to_head?.comparisons[row.identity.canonical_key];
            return {
              id: row.mapping.product_id,
              similarity: comparison?.similarity ?? null,
              confidence: comparison?.confidence ?? null,
              details: comparison?.matching_details?.length ?? 0,
              strict: strictVisualOutcome(comparison),
              ...(round ? { round_similarity: round.similarity, round_confidence: round.confidence, round_strict: strictVisualOutcome(round) } : {}),
            };
          }) } : {}),
          ...(sameVideoVisualCheck.head_to_head ? { head_to_head: { rivals: sameVideoVisualCheck.head_to_head.rivals, outcome: sameVideoVisualCheck.head_to_head.outcome } } : {}),
          roster_sources: {
            configured: configuredCanonicalRows.length,
            alpha_seed: alphaCanonicalRows.length,
            superseded_seed: allAlphaCanonicalRows.length - alphaCanonicalRows.length,
            durable: durableMappings.length,
            canonical_candidates: canonicalRows.length,
          },
          reuse: crossVideoReuse.reason !== 'no_candidate' ? 'cross_video' : 'same_video',
          confidence: crossVideoReuse.reason !== 'no_candidate' ? crossVideoReuse.confidence : sameVideoReuse.confidence,
          reason: crossVideoReuse.reason !== 'no_candidate' ? crossVideoReuse.reason : sameVideoReuse.reason,
          same_video_reason: sameVideoReuse.reason,
          subrequests: ledger.snapshot(),
          cross_video_reason: crossVideoReuse.reason,
          ...(typeof crossVideoReuse.visual_similarity === 'number'
            ? { visual_similarity: crossVideoReuse.visual_similarity }
            : typeof sameVideoReuse.visual_similarity === 'number'
              ? { visual_similarity: sameVideoReuse.visual_similarity }
              : {}),
          ...(typeof crossVideoReuse.visual_confidence === 'number'
            ? { visual_confidence: crossVideoReuse.visual_confidence }
            : typeof sameVideoReuse.visual_confidence === 'number'
              ? { visual_confidence: sameVideoReuse.visual_confidence }
              : {}),
          candidates_compared: sameVideoVisualCheck.compared + crossVideoVisualCheck.compared,
          visual_failures: sameVideoVisualCheck.failures + crossVideoVisualCheck.failures,
          // Bounded reason counts only: never expose images, candidate titles or credentials.
          visual_failure_reasons: sameVideoVisualCheck.failure_reasons,
        },
        latency_ms: total_ms,
        provider_outcome: resolved.provider_outcome,
        timing: { ...resolved.timing, total_ms },
        ...(resolved.provider_outcome === 'PROVIDER_BLOCKED' ? { failure_state: 'PROVIDER_BLOCKED', retryable: false } :
          resolved.provider_outcome === 'PARTIAL_FAILURE' ? { failure_state: 'PARTIAL_FAILURE', retryable: true } :
          resolved.provider_outcome === 'NO_MATCH' ? { failure_state: 'NO_MATCH', retryable: false } :
          resolved.state === 'TEMPORARILY_UNAVAILABLE' ? { failure_state: 'TEMPORARILY_UNAVAILABLE', retryable: true } :
          resolved.state === 'NO_RESULTS' ? { failure_state: 'NO_RESULTS', retryable: false } : {}) }, resolved.provider_outcome === 'PROVIDER_BLOCKED' ? 503 : 200);
    }
    return jsonResponse({ error: 'Not found' }, 404);
  } catch (error) {
    logSafeError(error);
    return jsonResponse({ error: error instanceof Error ? error.message : 'Unknown API error' }, 500);
  }
} };
