# Unfamiliar creator acceptance

At f94fe65 the accessible evaluation evidence contains zero eligible independently reviewed unfamiliar creator cohorts. The public five-brand parser exercise covers 16 rows. The historical Fabrique run had 2 READY rows from 10. Neither measures visual accuracy. Handbagholic, Fabrique, other seeded demos and Golden are development or regression data. No live accuracy, time or cost baseline is established.

Run after building the API, using authorized private evidence outside the repository.

```
node tools/creator-holdout.mjs labels.json cold.json - new-baseline.json
node tools/creator-holdout.mjs labels.json cold.json reuse.json new-comparison.json
```

Use the existing v2 chaos manifest with development and holdout splits. Include every development creator. Add stable creator_id and bare video_id to each case and a top-level catalogs object mapping video IDs to all canonical SKU keys before intake, including misses. Freeze before running. Keep labels out of inference, verify hashes during capture/replay and never tune on holdouts. Retire a cohort to development if its failures inform a fix.

Both measurements pin the exact labels file bytes as manifest_sha256. Use mode cold or reuse, videos and cases arrays. Record one original observation per held-out click, excluding permutations. Each case uses the chaos prediction contract plus id, latency_ms, verified_memory_hit (boolean) and destination for a returned roster product. Use explicit NONE when no roster item is returned. Each video row has id, onboarding_ms (including review), onboarding_cost_usd, product_specific_changes (count), and reviewed_reference_keys (distinct usable variants checked by a reviewer). Include failed attempts and amortized memory preparation consistently. Compare identical resolver versions, provider settings and offers. Only previously verified knowledge from outside the holdout may warm the second run.

The scorer checks IDs, supplied split metadata, costs and predictions. It cannot authenticate labels, provenance, unlisted development work, timing or invoices. Review these separately. At least three creators across two categories are required. Per video retain the stricter existing no-product-failure rule, at least 20 reviewed clicks and include all three truth types. Missing spend blocks savings. A baseline alone exits nonzero and writes its measurements. Reports are private and write-once. A comparison cannot replace Golden or the independent multi-order chaos protocol.
