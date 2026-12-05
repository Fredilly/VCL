/**
 * Verified product memory — contracts only, feature-flagged off.
 *
 * Three layers, never collapsed:
 *   identity   canonical product facts (long-lived)
 *   appearance video frame + crop -> canonical key (reusable evidence)
 *   offer      merchant destination/price/availability (always fresh)
 *
 * Nothing here is wired into resolution yet. `memoryEnabled` gates any future
 * caller; the default is disabled. Only verified, non-contradictory evidence is
 * admitted. A roster revision revokes older appearance mappings. Offers are never
 * returned from memory.
 */

export type MemoryIdentity = {
  canonicalKey: string;
  brand?: string | null;
  model?: string | null;
  title?: string | null;
  rosterRevision: number;
};

export type AppearanceEvidence = {
  contentRef: string;
  timestampMs: number;
  cropHash: string;
  canonicalKey: string;
  similarity: number;
  confidence: number;
  verified: boolean;
  contradictions: string[];
  rosterRevision: number;
  model?: string | null;
  createdAt: number;
};

export type MemoryStore = {
  identities: Map<string, MemoryIdentity>;
  appearances: Map<string, AppearanceEvidence & { revoked?: boolean }>;
};

export type AppearanceLookup =
  | { status: 'hit'; canonicalKey: string; similarity: number; confidence: number }
  | { status: 'miss'; reason: 'no_mapping' | 'unseen_selection' }
  | { status: 'revoked'; reason: 'roster_revision' };

export function createMemoryStore(): MemoryStore {
  return { identities: new Map(), appearances: new Map() };
}

/** Feature flag. Off unless explicitly enabled in the environment. */
export function memoryEnabled(env: { VERIFIED_PRODUCT_MEMORY?: string } | null | undefined): boolean {
  return env?.VERIFIED_PRODUCT_MEMORY === 'true';
}

export function appearanceKey(contentRef: string, cropHash: string): string {
  return `${contentRef}::${cropHash}`;
}

/** Admit evidence only when the verifier established it and saw no contradiction. */
export function admitAppearance(
  store: MemoryStore,
  evidence: AppearanceEvidence,
): { admitted: true } | { admitted: false; reason: 'unverified' | 'contradicted' | 'below_trust_bar' | 'incomplete' } {
  if (!evidence.verified) return { admitted: false, reason: 'unverified' };
  if (evidence.contradictions.length) return { admitted: false, reason: 'contradicted' };
  if (!evidence.canonicalKey || !evidence.cropHash || !evidence.contentRef) return { admitted: false, reason: 'incomplete' };
  if (evidence.similarity < 0.8 || evidence.confidence < 0.8) return { admitted: false, reason: 'below_trust_bar' };
  store.appearances.set(appearanceKey(evidence.contentRef, evidence.cropHash), { ...evidence, revoked: false });
  return { admitted: true };
}

/** A roster edit or correction revokes every mapping built on the old revision. */
export function applyRosterRevision(store: MemoryStore, rosterRevision: number): number {
  let revoked = 0;
  for (const [key, appearance] of store.appearances) {
    if (appearance.rosterRevision !== rosterRevision && !appearance.revoked) {
      store.appearances.set(key, { ...appearance, revoked: true });
      revoked++;
    }
  }
  return revoked;
}

/** Exact crop replay only. A different crop of the same frame is unseen evidence
 * and must go through normal resolution; memory does not extrapolate. */
export function lookupAppearance(
  store: MemoryStore,
  input: { contentRef: string; cropHash: string; rosterRevision: number },
): AppearanceLookup {
  const appearance = store.appearances.get(appearanceKey(input.contentRef, input.cropHash));
  if (!appearance) {
    const sameFrame = [...store.appearances.values()].some((record) => record.contentRef === input.contentRef);
    return { status: 'miss', reason: sameFrame ? 'unseen_selection' : 'no_mapping' };
  }
  if (appearance.revoked) return { status: 'revoked', reason: 'roster_revision' };
  if (appearance.rosterRevision !== input.rosterRevision) {
    store.appearances.set(appearanceKey(input.contentRef, input.cropHash), { ...appearance, revoked: true });
    return { status: 'revoked', reason: 'roster_revision' };
  }
  return { status: 'hit', canonicalKey: appearance.canonicalKey, similarity: appearance.similarity, confidence: appearance.confidence };
}

/** A correction to a canonical identity revokes its appearance mappings. */
export function revokeCanonical(store: MemoryStore, canonicalKey: string): number {
  let revoked = 0;
  for (const [key, appearance] of store.appearances) {
    if (appearance.canonicalKey === canonicalKey && !appearance.revoked) {
      store.appearances.set(key, { ...appearance, revoked: true });
      revoked++;
    }
  }
  return revoked;
}

/** Offers are always fresh. This exists so a caller cannot "cache" them by accident. */
export function offersFromMemory(): null {
  return null;
}
