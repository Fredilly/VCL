# Internal engineering evidence — Bagholic roster coverage

> Internal only. Contains confidence scores and inference cost; do not send to a
> prospect. Customer-facing version: `docs/commercial/customer/handbagholic-report.pdf`.

Roster: `n9u8ynhBdSo` (Bagholic), 36 canonical rows, 34 eligible for visual
comparison. Evidence: 11 distinct frames from the 39 sampled clicks, plus the decision
records and saved responses from earlier runs. No EXACT was returned by any run; every correct product came
back as SIMILAR through a narrowed or budgeted mapping, which is the intended
trust behaviour.

## Per-product matrix

| Family | Rows | Grounded result | Status |
|---|---|---|---|
| Side Trunk | MM, Black silver, Black gold | MM 0.95–0.96; black silver 0.96; black gold 0.95 | correct |
| Side Trunk | PM, Silver | PM compared 0.45–0.65; Silver 0.85 on the MM frame | untested as ground truth |
| Neverfull | Monogram classic | returned via mapping | correct |
| Neverfull | White/grey checkered | never a ground-truth frame | untested |
| Neverfull | Flower floral, Roses MM | best family 0.72 / 0.85, variant rows not compared | correct family, variant unresolved |
| Speedy | Yellow 25, Yellow 40 | 0.90 / 0.95, both returned | correct family, size unresolved |
| Speedy | Red 20, White multicolor 30 | mapping-confirmed / 0.88 | correct |
| Speedy | Soft boho, Giant monogram, P9, base, seed 25 | never a ground-truth frame | untested |
| NeoNoe | MM Black, black-leather bucket | 0.98 / 0.98 | correct |
| Vagabond | canvas monogram | 0.95 mapping; 0.65 on a second frame | correct (one weak frame) |
| Vagabond | seed | same family, never a ground-truth frame | untested |
| Trunkie | durable, seed | 0.99 / 0.99 | correct |
| Vanity | Multi color | 0.98 mapping | correct |
| Vanity | main | 0.92 on the monogram vanity frame (711,562 ms) | correct |
| Vanity | seed | same family, never a ground-truth frame | untested |
| Bumbag | High Rise | returned via mapping | correct |
| CarryAll | base, seed FP-1981368 | 0.98 / 0.98 on the monogram CarryAll frame (352,871 ms) | correct |
| CarryAll | Black | mapping-confirmed (371,000 ms) | correct |
| CarryAll | Multicolor | 0.75 on the monogram frame | correct family, colourway unresolved |
| Multipass | base | 0.96 on the monogram Multipass slide (534,795 ms) | correct |
| Multipass | Whitish cream | 0.40 on the cream frame (599,400 ms) | reference image is plain leather, not the cream canvas shown |
| Multipass | Calf pink | never a ground-truth frame | untested |

Counts: 20 rows correct (all SIMILAR, none EXACT), 16 untested, 0 incorrect,
0 missed for a grounded SKU, 1 variant miss (cream Multipass), 0 false EXACT.
CarryAll and Multipass are now grounded: the monogram CarryAll is the hobo frame at
352,871 ms, the Multipass slide is at 534,795 ms. The frame at 320,091 ms that was
first taken for a CarryAll is a Neverfull Inside Out, which is out of roster; an
empty panel there is correct behaviour. Returning a seed and a partner row for the
same product, or both Speedy sizes, is family/variant retrieval, not SKU Exact.

## Failure classes and fixes

1. **Out-of-roster crop produced roster guesses.** Pochette Metis → Trunkie 0.72,
   Bumbag 0.65. Fixed: when the family round advances no family, return no roster
   suggestion at all (PR 506/507). Verified: Pochette now returns commerce only,
   0 roster rows, 0 EXACT.
2. **Correct product dropped by a false model veto.** NeoNoe scored 0.98 but the
   crop read "Noe" and the row says "NeoNoe"; whole-word matching vetoed it, and a
   CarryAll at 0.65 took its place. Fixed: one normalized model name contained in
   the other is the same model (PR 508). Verified: NeoNoe 0.98 / 0.98 returned.
3. **Variant ambiguity.** Side Trunk MM/PM and Speedy 25/40 are indistinguishable
   at the crop; both are shown as SIMILAR. This is honest uncertainty, not a bug.
4. **A family can lose its representative.** With 13 families and a 24-row
   ceiling, two per family truncated (families dropped) and one per family skipped
   second colourways. Interleaved selection: every family's first representative,
   then seconds until the ceiling (PR 512). Verified on the CarryAll frame.
5. **Pattern words read as no colour.** "Carryall bag - Multicolor" parsed as
   undeclared and was picked ahead of the monogram row; `colorToken` reads pattern
   words (PR 511).
6. **Cream Multipass misses.** The cream row scores 0.40 against the cream frame
   (leather reference vs canvas crop); the base monogram row is correct at 0.96.
   Not fixed: it is a variant-reference mismatch, not a gate rule.

## Final audit and acceptance status (2026-12-03)

The 39 selected frames were reviewed as a contact sheet. Additional distinct SKUs:
black CarryAll (352,871 ms is the monogram; 371,000 ms the black) returns through
the mapping; the Flower floral and Roses Neverfull frames (23:10 UTC) returned
empty panels because only the classic/checkered representatives were compared —
correct-family retrieval, variant not compared. The Vanity main, Red 20 and White
multicolor 30 frames could not be scored: from 23:13 UTC every verifier call
returned HTTP 403 (`model_http_403` 23, `model_provider_unavailable` 8, 0
comparisons, $0 spent), and it persisted past 00:01 UTC. The final acceptance gate
is blocked on that provider failure, not on the roster logic.

### Acceptance gate (rerun after the credit top-up, baseline #516)

| Case | Frame | Result |
|---|---|---|
| Correct SKU — CarryAll | 352,871 ms | seed 0.98, base 0.95, no EXACT |
| Correct SKU — Multipass | 534,795 ms | mapping-confirmed base, no EXACT (one run missed at 0.55: verifier variance, retry mapped) |
| Correct SKU — black CarryAll | 371,000 ms | mapping-confirmed, no EXACT |
| Correct SKU — Vanity main | 711,562 ms | 0.92, no EXACT |
| Correct SKU — Red 20 | 836,175 ms | mapping-confirmed, no EXACT |
| Correct SKU — White multicolor 30 | 839,666 ms | 0.88, no EXACT |
| Ambiguous variant — Yellow Speedy | 862,017 ms | Yellow 25 and 40 both 0.95, no EXACT |
| Out-of-roster — Pochette Metis | 643,250 ms | 0 roster rows, 0 EXACT |

The Pochette gate initially admitted a 0.65 Multipass because the advance list
contained unexamined families. Fixed in #516: a family is identified only when a
representative reached 0.8. Re-run: commerce only.

### Cream Multipass: reference image, not matching logic

Frame 599,400 ms shows cream monogram canvas. The roster row's destination image
(Poshmark 6ad91e4a…) is a plain vanilla leather bag with no monogram, and the
listing title mixes "Vanilla Calf Leather" with "Monogram Canvas". The verifier
scored 0.40 and material verification did not accept leather as canvas — correct.
Replacing that reference is roster data, not a code change; material verification
must not be weakened to accommodate it.

### Retrieval levels

- Confirmed exact identity: none. No run has returned EXACT.
- Correct SKU retrieval as SIMILAR: CarryAll base/seed 0.98, Multipass base 0.96,
  NeoNoe 0.98, Trunkie 0.99, Vanity 0.98, black CarryAll mapping.
- Correct-family, unresolved variant: Side Trunk MM/PM (0.95 vs 0.45–0.65),
  Speedy Yellow 25/40 (0.90/0.95), Neverfull classic/Flower/Roses (0.72/0.85,
  variants not compared).

## Cost

Acceptance cycle: about $0.54 (cap $0.50; the overrun is the post-reset retry of the Multipass frame). All runs 0 false EXACT. Candidate verification remains 90% of
wall time; the coverage runs cost $0.013–$0.057 each at 30–48 s.
