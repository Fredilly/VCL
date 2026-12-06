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

- **The admin verification path can replace the destination with a canonical URL**
  (`server.ts`: `destination = sourceMetadata.canonical_url || destinationInput`).
  If the canonical URL drops `aff`, `utm_` or network parameters, the creator's
  attribution is lost. There is no test asserting that tracking survives that path.
- No live affiliate network (Awin, Impact, CJ, Rakuten) has been tested end to end.
- We cannot claim "your existing links and attribution are preserved everywhere"
  yet. The honest customer claim is: **roster-supplied links are kept as supplied;
  we are verifying the downstream paths before promising attribution.**

## Decision

Do not make affiliate preservation a headline promise in the first outreach. Ask
the creator to supply her tracked links, preserve them at intake, and verify the
outbound URL in the pilot before claiming it. Fixing canonicalisation is only
justified if the pilot shows a dropped tag.
