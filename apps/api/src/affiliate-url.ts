/**
 * Canonical seller URLs often drop the creator's tracking parameters. When a
 * verified mapping is created we keep the canonical product path but carry the
 * supplied affiliate/attribution parameters onto it, so a creator's existing
 * link keeps working.
 */
const TRACKING = /^(utm_.+|gclid|fbclid|msclkid|mkcid|mkevt|mkrid|campid|customid|campaign|aff|affiliate|affid|irclickid|clickid|cjevent|ranmid|raneaid|ransiteid|awc|tag)$/i;

export function preserveTrackingParams(canonicalUrl: string, suppliedUrl: string): string {
  try {
    const canonical = new URL(canonicalUrl);
    const supplied = new URL(suppliedUrl);
    supplied.searchParams.forEach((value, key) => {
      if (TRACKING.test(key)) canonical.searchParams.set(key, value);
    });
    return canonical.toString();
  } catch {
    return canonicalUrl;
  }
}
