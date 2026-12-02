# Bagholic roster coverage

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
| Neverfull | White/grey checkered, Flower floral, Roses MM | never a ground-truth frame | untested |
| Speedy | Yellow 25, Yellow 40 | 0.90 / 0.95, both returned | correct family, size unresolved |
| Speedy | Soft boho, Giant monogram, P9, White 30, Red 20, base, seed 25 | never a ground-truth frame | untested |
| NeoNoe | MM Black, black-leather bucket | 0.98 / 0.98 | correct |
| Vagabond | canvas monogram | 0.95 mapping; 0.65 on a second frame | correct (one weak frame) |
| Vagabond | seed | same family, never a ground-truth frame | untested |
| Trunkie | durable, seed | 0.99 / 0.99 | correct |
| Vanity | Multi color | 0.98 mapping | correct |
| Vanity | main, seed | compared 0.74 / 0.75 on the Multi frame | untested |
| Bumbag | High Rise | returned via mapping | correct |
| CarryAll | base, seed FP-1981368 | 0.98 / 0.98 on the monogram CarryAll frame (352,871 ms) | correct |
| CarryAll | Multicolor, Black | never a ground-truth frame | untested |
| Multipass | base | 0.96 on the monogram Multipass slide (534,795 ms) | correct |
| Multipass | Whitish cream | 0.40 on the cream frame (599,400 ms) | family missed for this colourway |
| Multipass | Calf pink | never a ground-truth frame | untested |

Counts: 16 rows correct (all SIMILAR, none EXACT), 20 untested, 0 incorrect,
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

## Cost

Ten live runs this cycle, $0.3997 (cap $0.40). All runs 0 false EXACT. Candidate verification remains 90% of
wall time; the coverage runs cost $0.013–$0.057 each at 30–48 s.
