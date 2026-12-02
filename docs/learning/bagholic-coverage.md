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
| CarryAll | 4 rows | no ground-truth frame in the sampled clicks | untested |
| Multipass | 4 rows | no ground-truth frame in the sampled clicks | untested |

Counts: 13 rows correct (all SIMILAR), 23 untested, 0 incorrect, 0 missed,
0 false EXACT. Two families (CarryAll, Multipass, eight rows) are discussed in the
video but none of the 39 sampled HAR frames shows them; they cannot be scored
without frames.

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
4. **Ungrounded variants.** 23 rows never appear in a sampled frame. Coverage here
   needs frames, not code.

## Cost

Nine live runs this cycle, $0.3034. All runs 0 false EXACT. Candidate verification remains 90% of
wall time; the coverage runs cost $0.013–$0.057 each at 30–48 s.
