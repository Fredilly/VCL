# Repeat-Scoop latency — what existing mappings can and cannot save

Question: can existing verified roster mappings reduce repeat-Scoop latency without
new infrastructure or weaker trust gates?

## Implemented today

- A verified mapping enriches merchant metadata **once, when the mapping is created**
  (`server.ts`, "Enrich once when the verified mapping is created so repeated Scoops
  reuse canonical product metadata instead of scraping the merchant page every time").
  A repeat Scoop can skip that page fetch.
- Roster candidates are reused across frames within a video: the family round
  compares a small representative set, not every variant.
- Offers remain fresh; verified product memory deliberately does not cache volatile
  price/availability.

## Not implemented

- There is **no cache of a completed frame → result**. The verifier still compares
  candidate images on a new selection, even for the same video and timestamp.
- A family-round evidence-reuse experiment (PR #497) was measured, regressed the
  correct match from 0.95 to 0.80 and increased cost; it was reverted in #498.
- No measured repeat-Scoop latency improvement exists. Current evidence is 30–48 s
  per click, dominated by candidate comparison.

## Conclusion

Existing mappings save a metadata fetch, not the expensive comparison. A real
repeat-latency win needs a cache keyed by video + timestamp/crop hash, with offer
freshness handled separately; that is new logic, unproven, and not justified before
a pilot shows repeat demand. Do not promise faster repeat results in outreach.
