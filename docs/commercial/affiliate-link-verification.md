# Affiliate link preservation — verification

Question: can Scoop keep a creator's existing affiliate link and attribution?

## Verified

- **Roster intake preserves the supplied destination exactly.** `buildRosterManifest`
  copies `offer.destination` unchanged, including query parameters. A synthetic
  import of `https://shop.example/bag?aff=steph&utm_source=creator` returned the
  same string in the import manifest (run 2026-12-06).
- **Identity comparison ignores tracking parameters** (`verifiedOfferHasExactIdentity`
  compares origin and path, not query), so two links for one product still resolve
  as the same product even when their tags differ.
- **Attribution telemetry exists** (`affiliate_network`, `click_ref`) for click
  accounting, but it does not rewrite the outbound link.
- The eBay provider can add its own campaign/reference parameters. The roster path
  does not add or replace affiliate tags.

## Not verified / risk

- The admin verification path used to replace the destination with a canonical URL
  and could drop `aff`, `utm_` or network parameters. **Fixed:** `preserveTrackingParams`
  now merges known tracking parameters from the supplied URL onto the canonical URL;
  tests cover affiliate/UTM/Impact parameters and reject non-tracking query params.
- No live affiliate network (Awin, Impact, CJ, Rakuten) has been tested end to end,
  and the fix is not deployed yet.
- Honest customer claim remains: **roster-supplied links are kept as supplied and
  known tracking parameters survive canonicalisation in tests; end-to-end network
  attribution is verified in the pilot, not promised.**

## Decision

Do not make affiliate preservation a headline promise in the first outreach. Ask
the creator to supply her tracked links, preserve them at intake, and verify the
outbound URL in the pilot before claiming it. The canonicalisation fix is covered
by unit tests but needs a deployed click check before any stronger claim.
