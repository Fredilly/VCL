import { canonicalMerchantOfferKey, canonicalProductIdentity, mergeCanonicalProductIdentity, normalizeIdentityText, type CanonicalProductIdentity } from './canonical-product-memory.js';
import { fetchCatalogImage, parseSourceImage, safeImageUrl, type CatalogImage } from './candidate-images.js';
import { fetchPartnerCatalogMetadata, type PartnerCatalogMetadata } from './partner-catalog.js';
import { recoverVerifiedProductImage } from './verified-image-recovery.js';
import { persistAdminVerifiedMapping, persistCanonicalProductIdentity, verifiedLedgerRequest, type VerifiedProductLedgerEnv } from './verified-product-ledger.js';
import { confirmHeadToHead, resolveSameVideoReuse, type SameVideoCanonicalCandidate } from './same-video-verified-reuse.js';
import type { VerifiedProductMapping } from './verified-product-mapping.js';
import type { ObjectDescription } from './types.js';
import type { ImageComparison } from './verification-evidence.js';
import { isGroupVariantId, videoLocalIdBelongsTo } from './roster-outline.js';

export type RosterOfferInput = {
  destination: string;
  sku?: string;
  variant_id?: string;
  family?: string;
  title?: string;
  brand?: string;
  object_type?: string;
  model?: string;
  color?: string;
  material?: string;
  image_reference?: string;
  price?: string | number;
  currency?: string;
  merchant_item_id?: string;
  candidate_window_start_ms?: number;
  candidate_window_end_ms?: number;
  /** 'video_local': variant_id is a roster handle for this video (VR-<video>-...), not a manufacturer SKU. */
  identity_scope?: 'video_local';
  /** product_ids of earlier roster rows for this content that this row replaces. */
  supersedes?: string[];
};
export type LearningFixture = {
  id: string;
  scenario: 'reviewed_correction';
  timestamp_ms: number;
  candidates: SameVideoCanonicalCandidate[];
  description: ObjectDescription;
  comparisons: Record<string, ImageComparison>;
  expected_class: string;
  truth: 'IN_ROSTER';
};
export type CorrectionBundle = {
  promotion_id: string;
  event_id: string;
  result_id: string;
  action: 'verify_product' | 'hard_negative';
  reviewed_by: string;
  created_at: string;
  positive_observation: { crop_asset: string; canonical_key: string; provenance: 'admin_verified' };
  hard_negatives: string[];
  canonical_product: CanonicalProductIdentity;
  regression_case: LearningFixture;
  appearance: { platform: string; content_ref: string; timestamp_ms: number; track_id: string; nearby_crop_assets: string[] };
  metrics: { promoted_corrections: 1; newly_learned_identities: number; hard_negatives: number; repeat_failure_prevented: boolean };
};

export async function assetDigest(image: CatalogImage): Promise<string> {
  // Content address the decoded bytes; alternative base64 spellings cannot mint identities.
  const binary = atob(image.data);
  const bytes = Uint8Array.from(binary, c => c.charCodeAt(0));
  return [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))].map(x => x.toString(16).padStart(2, '0')).join('');
}
export async function cacheLearningImage(env: VerifiedProductLedgerEnv, image: CatalogImage, kind: 'catalog' | 'observation'): Promise<string> {
  const key = await assetDigest(image);
  await verifiedLedgerRequest(env, '/learning/asset-put', { key, image, kind });
  return key;
}
export async function learningImage(env: VerifiedProductLedgerEnv, key: string, publicOnly = false): Promise<CatalogImage | null> {
  return (await verifiedLedgerRequest<{ image: CatalogImage | null }>(env, '/learning/asset-get', { key, public_only: publicOnly }))?.image ?? null;
}

/**
 * One reader per click. Only catalog assets may enter a comparison. Share
 * in-flight reads and successful results across rounds, never across requests.
 * The retention cap affects caching only, not which candidates get compared.
 */
export function catalogAssetReader(env: VerifiedProductLedgerEnv) {
  const pending = new Map<string, Promise<CatalogImage | null>>();
  let retained = 0;
  return (key: string): Promise<CatalogImage | null> => {
    if (!/^[a-f0-9]{64}$/.test(key)) return Promise.resolve(null);
    const hit = pending.get(key);
    if (hit) return hit;
    const read = learningImage(env, key, true).catch(() => null);
    if (pending.size >= 24) return read;
    pending.set(key, read);
    void read.then(image => {
      if (!image || retained + image.data.length > 4 * 1024 * 1024) pending.delete(key);
      else retained += image.data.length;
    });
    return read;
  };
}

/** Fail the entire validation pass on missing SKU/reference; never silently compress or drop a link. */
export async function preparePartnerRoster(
  env: VerifiedProductLedgerEnv,
  origin: string,
  input: { platform: string; content_ref: string; offers: Array<RosterOfferInput | string> },
  dependencies: { metadata: (url: string) => Promise<PartnerCatalogMetadata>; image: typeof fetchCatalogImage; recover?: typeof recoverVerifiedProductImage }
    = { metadata: fetchPartnerCatalogMetadata, image: fetchCatalogImage },
  imageSearchApiKey?: string,
): Promise<SameVideoCanonicalCandidate[]> {
  if (!env.VERIFIED_PRODUCT_LEDGER) throw new Error('Durable product memory is required');
  if (!input.platform?.trim() || !input.content_ref?.trim() || !Array.isArray(input.offers) || !input.offers.length || input.offers.length > 100) throw new Error('Need source context and 1-100 offers');
  const groups = new Map<string, SameVideoCanonicalCandidate>();
  // Validate and hydrate all rows before publishing any roster membership.
  for (const [index, value] of input.offers.entries()) {
    const offer = typeof value === 'string' ? { destination: value } : value;
    if (!offer || typeof offer !== 'object') throw new Error(`Offer ${index + 1}: invalid offer`);
    if (!safeImageUrl(offer.destination)) throw new Error(`Offer ${index + 1}: invalid public HTTPS destination`);
    const explicit = Boolean((offer.variant_id || offer.sku) && offer.brand && offer.title && offer.object_type && offer.image_reference);
    const metadata = explicit ? {} as PartnerCatalogMetadata : await dependencies.metadata(offer.destination);
    const variant = (offer.variant_id || offer.sku || metadata.variant_id || metadata.sku || '').trim();
    const brand = (offer.brand || metadata.brand || '').trim();
    const title = (offer.title || metadata.title || '').trim();
    const objectType = (offer.object_type || metadata.object_type || '').trim();
    let imageUrl = offer.image_reference || metadata.image_reference;
    // The partner supplies SKU + retailer URL; missing merchant image markup is
    // our recovery responsibility. Only a SKU-supported image search hit may
    // nominate a reference, and the bytes still have to pass fetchCatalogImage.
    // Never promote image-search similarity into verified product identity.
    if (!imageUrl && imageSearchApiKey && (offer.sku || offer.variant_id || metadata.sku)) {
      imageUrl = await (dependencies.recover ?? recoverVerifiedProductImage)(imageSearchApiKey, {
        platform: input.platform.trim(), content_ref: input.content_ref.trim(), scope: 'entire_video',
        object_type: objectType, brand,
        product_id: offer.sku || metadata.sku || variant,
        title, destination: offer.destination, provider: new URL(offer.destination).hostname,
        provenance: 'admin_verified',
      });
    }
    if (metadata.resolution === 'ambiguous') throw new Error(`Offer ${index + 1}: linked variant is ambiguous; provide its catalog fields and reference`);
    if (!variant || variant.length > 160 || !brand || !title || !objectType) throw new Error(`Offer ${index + 1}: explicit variant/SKU, brand, title and object type required when catalog metadata is incomplete`);
    // A video-local handle has to be declared and has to belong to this video.
    // It can never arrive disguised as a SKU, or be attached to other content.
    const videoLocal = offer.identity_scope === 'video_local';
    if (isGroupVariantId(variant) !== videoLocal || isGroupVariantId(offer.sku)) throw new Error(`Offer ${index + 1}: a video-local variant id must be sent as variant_id with identity_scope "video_local", never as a SKU`);
    if (videoLocal && !videoLocalIdBelongsTo(variant, input.content_ref)) throw new Error(`Offer ${index + 1}: video-local variant id belongs to a different video`);
    const requestedVariant = offer.sku || offer.variant_id;
    if (!offer.image_reference && requestedVariant && metadata.sku && ![metadata.sku, metadata.variant_id].includes(requestedVariant.trim())) throw new Error(`Offer ${index + 1}: reference belongs to a different SKU`);
    if (!imageUrl) throw new Error(`Offer ${index + 1}: reference image missing`);
    const image = await dependencies.image(imageUrl);
    if (!image) throw new Error(`Offer ${index + 1}: reference image unavailable`);
    const asset = await cacheLearningImage(env, image, 'catalog');
    const reference = `${origin}/product-reference/${asset}`;
    const start = offer.candidate_window_start_ms;
    const end = offer.candidate_window_end_ms;
    if ((start != null || end != null) && !(Number.isFinite(start) && Number.isFinite(end) && start! >= 0 && end! >= start!)) throw new Error(`Offer ${index + 1}: invalid candidate window`);
    const mapping: VerifiedProductMapping = {
      platform: input.platform.trim(), content_ref: input.content_ref.trim(), scope: 'entire_video',
      object_type: objectType, brand, product_id: offer.sku || metadata.sku || variant, variant_id: variant,
      family: offer.family?.trim() || metadata.family || offer.model?.trim() || null,
      title, destination: offer.destination, image_reference: reference,
      price: offer.price != null && String(offer.price).trim() ? String(offer.price).trim().slice(0, 40) : metadata.price ?? null,
      currency: offer.currency?.trim().toUpperCase().slice(0, 8) || metadata.currency || null,
      provider: new URL(offer.destination).hostname, provenance: 'admin_verified',
      ...(start != null ? { candidate_window_start_ms: start, candidate_window_end_ms: end } : {}),
      ...(videoLocal ? { identity_scope: 'video_local' as const } : {}),
      ...(Array.isArray(offer.supersedes) && offer.supersedes.length
        ? { supersedes: offer.supersedes.filter(id => typeof id === 'string' && id.trim()).map(id => id.trim().slice(0, 160)).slice(0, 20) } : {}),
    };
    const identity = canonicalProductIdentity({ mapping, model: offer.model || metadata.model || null,
      merchantItemId: offer.merchant_item_id || null, color: offer.color || metadata.color || null, material: offer.material || metadata.material || null });
    // Canonical keys include the explicit variant, while each merchant URL remains an offer.
    const existing = groups.get(identity.canonical_key);
    if (existing && (existing.mapping.candidate_window_start_ms !== start || existing.mapping.candidate_window_end_ms !== end)) {
      // Multiple appearances must not be compressed into one narrower window.
      existing.mapping = { ...existing.mapping, candidate_window_start_ms: undefined, candidate_window_end_ms: undefined };
    }
    groups.set(identity.canonical_key, { mapping: existing?.mapping ?? mapping,
      identity: existing ? mergeCanonicalProductIdentity(existing.identity, identity) : identity });
  }
  return [...groups.values()].map(row => ({ ...row, mapping: { ...row.mapping, canonical_key: row.identity.canonical_key, track_id: row.identity.canonical_key } }));
}

/** An admin has independently confirmed this video's roster. Reuse only
 * identity and a public reference. Never replay a previous video's click,
 * appearance, price or verification outcome. Validate the batch before writes. */
export async function ingestCatalogRoster(
  env: VerifiedProductLedgerEnv, origin: string,
  input: { platform: string; content_ref: string; offers: Array<RosterOfferInput | string> },
): Promise<number> {
  const platform = input.platform?.trim(), content_ref = input.content_ref?.trim();
  if (!platform || platform.length > 40 || !content_ref || content_ref.length > 180 || !Array.isArray(input.offers) || !input.offers.length || input.offers.length > 8)
    throw new Error('Catalog reuse needs video context and 1-8 explicit SKU offers');
  const mappings = new Map<string, VerifiedProductMapping>();
  for (const offer of input.offers) {
    if (!offer || typeof offer !== 'object' || !safeImageUrl(offer.destination) ||
        Object.keys(offer).some(key => !['sku', 'brand', 'destination', 'merchant_item_id'].includes(key)) ||
        typeof offer.sku !== 'string' || !offer.sku.trim() || typeof offer.brand !== 'string' || !offer.brand.trim() ||
        isGroupVariantId(offer.sku) || (offer.merchant_item_id != null && !offer.merchant_item_id.trim()))
      throw new Error('Catalog reuse requires SKU, brand and destination only, with optional merchant item ID');
    const source = new URL(offer.destination).hostname;
    const item_id = offer.merchant_item_id?.trim() || null;
    const offer_key = canonicalMerchantOfferKey({ source, item_id, destination: offer.destination });
    const saved = await verifiedLedgerRequest<{ identity: CanonicalProductIdentity | null }>(
      env, '/canonical/by-offer', { offer_key });
    const identity = saved?.identity;
    if (!identity || identity.identity_scope === 'video_local' || identity.relationship !== 'EXACT' ||
        identity.provenance !== 'admin_verified' || identity.variant_id !== offer.sku ||
        !identity.brand || identity.brand !== offer.brand || !identity.title || !identity.object_type ||
        mappings.has(identity.canonical_key))
      throw new Error('No unique verified catalog variant matches this offer');
    // The lookup key folds case and tracking parameters. Require the original
    // URL and item ID too, so a different listing cannot inherit its image.
    const refs = identity.merchant_refs.filter(ref => ref.destination === offer.destination &&
      ref.item_id === item_id && ref.source === source);
    const url = refs.length === 1 && refs[0].image_reference;
    const prefix = origin + '/product-reference/';
    const key = url && url.startsWith(prefix) ? url.slice(prefix.length) : '';
    const image = /^[a-f0-9]{64}$/.test(key) && await learningImage(env, key, true);
    if (!url || !image || await assetDigest(image) !== key)
      throw new Error('Missing or invalid public catalog reference');
    mappings.set(identity.canonical_key, {
      platform, content_ref, scope: 'entire_video', product_id: offer.sku, variant_id: offer.sku,
      canonical_key: identity.canonical_key, track_id: identity.canonical_key,
      brand: identity.brand, title: identity.title, object_type: identity.object_type, family: identity.family,
      image_reference: url, destination: offer.destination, provider: source, provenance: 'admin_verified',
    });
  }
  for (const mapping of mappings.values()) await persistAdminVerifiedMapping(env, mapping);
  return mappings.size;
}

export async function ingestPartnerRoster(env: VerifiedProductLedgerEnv, rows: SameVideoCanonicalCandidate[]): Promise<void> {
  for (const row of rows) {
    const saved = await persistCanonicalProductIdentity(env, row.identity);
    await persistAdminVerifiedMapping(env, { ...row.mapping, canonical_key: saved.canonical_key, track_id: saved.canonical_key });
  }
}

export function buildCorrectionBundle(input: {
  event_id: string; result_id: string; action: CorrectionBundle['action']; reviewed_by: string;
  crop_asset: string; platform: string; content_ref: string; timestamp_ms: number;
  canonical_product: CanonicalProductIdentity; candidates: SameVideoCanonicalCandidate[];
  description: ObjectDescription; comparisons: Record<string, ImageComparison>;
  /** Independent second-round comparisons, required before asserting a learned Exact. */
  head_to_head_comparisons?: Record<string, ImageComparison>;
  before?: LearningFixture; newly_learned: boolean;
}): CorrectionBundle {
  if (!input.event_id || !input.result_id || !input.reviewed_by || !/^[a-f0-9]{64}$/.test(input.crop_asset)
    || !input.platform || !input.content_ref || !Number.isFinite(input.timestamp_ms) || input.timestamp_ms < 0) throw new Error('Correction needs reviewed provenance, crop and exact appearance context');
  const canonical = input.canonical_product;
  if (!canonical.variant_id || !canonical.merchant_refs.length || !canonical.normalized_fingerprint || !canonical.visual_references?.length) throw new Error('Correction needs canonical variant and durable reference');
  const selected = input.candidates.find(row => row.identity.canonical_key === canonical.canonical_key);
  if (!selected) throw new Error('Corrected SKU is absent from the replay roster');
  const family = normalizeIdentityText(canonical.family);
  const siblings = input.candidates.filter(({ identity }) => identity.canonical_key !== canonical.canonical_key
    && normalizeIdentityText(identity.brand) === normalizeIdentityText(canonical.brand)
    && normalizeIdentityText(identity.object_type) === normalizeIdentityText(canonical.object_type)
    && (!family || !identity.family || normalizeIdentityText(identity.family) === family));
  const firstPass = resolveSameVideoReuse({ description: input.description, candidates: input.candidates, comparisons: new Map(Object.entries(input.comparisons)), require_complete_comparisons: true });
  const replay = firstPass.reason === 'head_to_head_required' && input.head_to_head_comparisons
    ? confirmHeadToHead({ decision: firstPass, comparisons: new Map(Object.entries(input.head_to_head_comparisons)) })
    : firstPass.reason === 'head_to_head_required' ? null : firstPass;
  if (replay?.canonical_key !== canonical.canonical_key || !replay.mapping || replay.reason !== 'visual_confirmed') throw new Error('Correction replay did not pass the production trust gate');
  if (siblings.some(row => !input.comparisons[row.identity.canonical_key])) throw new Error('Missing sibling comparisons; correction remains unlearned');
  const prior = input.before ? resolveSameVideoReuse({ description: input.before.description, candidates: input.before.candidates, comparisons: new Map(Object.entries(input.before.comparisons)) }) : null;
  const id = `correction:${encodeURIComponent(input.event_id)}:${encodeURIComponent(input.result_id)}`;
  return {
    promotion_id: id, event_id: input.event_id, result_id: input.result_id, action: input.action,
    reviewed_by: input.reviewed_by, created_at: new Date().toISOString(),
    positive_observation: { crop_asset: input.crop_asset, canonical_key: canonical.canonical_key, provenance: 'admin_verified' },
    hard_negatives: siblings.map(row => row.identity.canonical_key), canonical_product: canonical,
    regression_case: { id, scenario: 'reviewed_correction', timestamp_ms: input.timestamp_ms,
      candidates: input.candidates, description: input.description, comparisons: input.comparisons,
      expected_class: canonical.canonical_key, truth: 'IN_ROSTER' },
    appearance: { platform: input.platform, content_ref: input.content_ref, timestamp_ms: input.timestamp_ms, track_id: canonical.canonical_key, nearby_crop_assets: [] },
    metrics: { promoted_corrections: 1, newly_learned_identities: input.newly_learned ? 1 : 0,
      hard_negatives: siblings.length, repeat_failure_prevented: Boolean(prior && prior.canonical_key !== canonical.canonical_key) },
  };
}

export async function persistCorrectionBundle(env: VerifiedProductLedgerEnv, bundle: CorrectionBundle): Promise<CorrectionBundle> {
  const result = await verifiedLedgerRequest<{ bundle: CorrectionBundle }>(env, '/learning/commit', bundle);
  if (!result?.bundle) throw new Error('Correction assets were not committed');
  return result.bundle;
}
