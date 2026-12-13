import { isVideoLocalIdentity, normalizeVariantId, type CanonicalProductIdentity } from './canonical-product-memory.js';
import { canonical, phrase } from './verification-evidence.js';

export type IdentityEvidence = 'agreement' | 'partial_agreement' | 'unknown' | 'contradiction';

type CatalogModel = Pick<CanonicalProductIdentity, 'family' | 'model' | 'variant_id' | 'identity_scope'>;

// An opaque catalog code and a marketing name are different identifiers.
// They cannot corroborate each other without an explicit catalog relationship.
function code(value: string): boolean {
  return /\d/.test(value) && !value.split(' ').some(word => /^\p{L}{3,}$/u.test(word));
}

export function compareModelReadings(left?: string | null, right?: string | null): IdentityEvidence {
  const a = canonical('model', left), b = canonical('model', right);
  if (!a || !b) return 'unknown';
  if (a === b) return 'agreement';
  if (code(a) && code(b)) return 'contradiction';
  const [short, long] = a.length < b.length ? [a, b] : [b, a];
  if (phrase(long, short)) return 'partial_agreement';
  if (code(a) !== code(b)) {
    const name = code(a) ? b : a;
    // A name that includes a different alphanumeric code is comparable.
    const hasCode = name.split(' ').some(token => code(token) && /\p{L}/u.test(token));
    return hasCode ? 'contradiction' : 'unknown';
  }
  // Embedded names are inconclusive, never an agreement. In particular
  // substring matching must not collapse distinct numeric sizes or versions.
  if (!/\d/.test(long) && short.length >= 3 && long.endsWith(short)) return 'unknown';
  return 'contradiction';
}

export function catalogModelEvidence(observed: string | null | undefined, identity: CatalogModel): IdentityEvidence {
  const reading = canonical('model', observed);
  if (!reading) return 'unknown';
  const family = canonical('model', identity.family);
  const variant = !isVideoLocalIdentity(identity) && normalizeVariantId(identity.variant_id);
  if (variant && normalizeVariantId(observed) === variant) return 'agreement';
  if (family === reading) return 'partial_agreement';
  const modelState = compareModelReadings(observed, identity.model);
  if (modelState === 'unknown' && variant && code(reading) && code(variant)) return 'contradiction';
  return modelState;
}
