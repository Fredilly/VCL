# Verifier call and image audit (Bagholic session)

Source: one 45-click production session (`youtube:n9u8ynhBdSo`), 2.04M prompt /
0.51M completion tokens, $1.8748, 0 EXACT, 23 roster similarities ≥0.90.

## Where the calls go

- Family round: 13 families, interleaved to 20 representatives (13 firsts + 7
  seconds). One model call per four images, so about 5 calls.
- Variant round: 6–20 compared candidates after narrowing; about 2–5 calls.
- Commerce verification: capped at 12 comparisons per click; about 3 calls.
- Total ≈ 10–13 model calls and 40–60 image comparisons per click.
- 56,582 tokens per click on average; latency 30–50 s with concurrency 4.

Family and variant rounds are roughly equal in comparison count; commerce is the
smallest share. The dominant cost is the number of candidates compared, not the
number of calls per candidate.

## Failure spend

- `model_truncated` 56: a valid JSON prefix was billed but the candidates in it
  were never scored. This was pure waste; the 3k ceiling is now 6k and three
  post-fix frames recorded zero truncations.
- `image_budget` 45: fallback image fetches over the 32-per-invocation cap.
  Primary comparisons still ran; this is a coverage loss, not duplicate work.
- `model_http_403` 34: provider refusals, counted per candidate. No tokens, but
  they produced empty panels. Fixed to fail fast and to share provider-down state.

## Redundancy checks

- Decoded images are cached on the invocation ledger and reused when the same
  roster row appears in the family and variant rounds.
- Fallback URLs are fetched only when the primary reference fails; they are not
  sent alongside the primary.
- Commerce candidates are capped at 12 and deduped by candidate key.
- No evidence of the same image being sent twice in one call.

## Tested or considered savings

- **One family representative instead of two:** saves ~7 comparisons (~12% of the
  roster path) but measured a precision regression (0.95 → 0.85) and higher cost
  from wider narrowing. Reverted; not approved.
- **Skip the family round when the description names a model:** untested; the
  description is frequently wrong (the Bagholic frames were labelled
  "Neverfull"/"Capucines" on Non-Neverfull crops), so it is not safe evidence.
- **Larger batches:** the 3k truncation showed batch size is already at the reply
  budget; 6k removes the truncation failure without changing batch size.
- **Progressive verification / embeddings:** outside the approved roadmap; no
  measured saving in this corpus.

Conclusion: no safe duplicate-image or duplicate-call saving remains in the
current path. The measurable wins were truncation (paid but unscored work), the
commerce cap, and colour/pattern prefilters already shipped.
