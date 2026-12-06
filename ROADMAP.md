# Scoop roadmap v2 (draft PR — evidence-gated)

Status: execution source of truth. Architecture and Golden gates are unchanged.
Milestones are evidence gates, not dates. Update this file when a gate passes or
evidence changes a decision.

## 0. Current execution strategy (2026-12)

**Cloudflare-first, commodity-first, zero additional spend.**

- The included Workers AI allocation (10,000 neurons/day) and the existing $5
  Cloudflare subscription are the inference budget. No new paid capacity.
- OpenRouter is **optional infrastructure**, retained only for cases where a
  measured Cloudflare commodity model is not good enough. No further purchases.
- Models are selected **per Voltron component** — localization, OCR, attribute
  extraction, candidate verification, evidence extraction — not as one
  replacement for a whole provider. A cheap model may earn one role and not
  another.
- Measured ranking uses accuracy per component, latency, neurons per useful
  decision and failure rate. Unmeasured models are not promoted.
- Golden regression, zero false EXACT, the three-layer memory requirements and
  D-018 remain in force. Thresholds are never lowered to accommodate a model.
- Commercial validation (creators, brands, sponsors) continues in parallel; no
  dashboards, billing or integrations before a paid pilot.

## 1. Product and architecture

Scoop resolves a product selected in a video to a purchasable SKU and reports
what it actually knows: EXACT only when identity is verified, SIMILAR when the
family is right and the variant is not, and nothing when the crop is outside the
roster.

The Voltron boundaries stay as they are (`project-system/16`): frame source,
localizer, tracker, evidence extractor, vision provider, retriever, verifier,
canonical memory, commerce. Every module keeps its own contract and can be
replaced independently. The existing Golden regression suite remains the
acceptance gate for any change to capture, selection, evidence, verification or
result behaviour; no Golden case is edited to make a change pass.

Model quality is **not** considered solved. A cheaper model is a hypothesis to
benchmark, not a decision to announce.

## 2. Reusable verified product memory (not response caching)

Caching a whole response would freeze wrong offers, stale prices and bad matches.
Memory is split into three independent layers:

1. **Product identity** — canonical SKU, brand, model, material, colour,
   variant attributes, reference images, provenance. Long-lived; changes only
   when a correction or a new verified mapping says so.
2. **Video appearance mapping** — `content_ref` + timestamp/crop evidence →
   canonical key, with similarity, confidence, contradictions, model and commit
   that produced it. This is the reusable layer: the same frame resolved once can
   answer the next viewer without another model call.
3. **Merchant offer** — destination, price, currency, availability, region,
   affiliate tag. **Never cached as identity.** Fetched or refreshed per
   resolution, and allowed to change without touching layers 1 or 2.

Invalidation:
- a roster edit, new verified row, or a correction invalidates affected
  appearance mappings;
- a price/availability change touches only the offer layer;
- an appearance mapping older than the roster revision it was built from is
  re-checked before it can support EXACT.

Only **verified, non-contradictory identity evidence** may be persisted and
reused. A comparison that failed a contradiction check, fell below the trust bar,
or came from a failed/truncated batch is not memory. A correction or roster edit
**revokes** the affected mappings immediately, and a memory miss falls back to the
normal resolution path — memory is never allowed to guess or to suppress a fresh
lookup.

Validation is on **unseen selections**, not identical replay: a mapping may only
be promoted if it resolves crops it was not built from, with the same trust rules
and no new false EXACT.

Storage uses the existing `VERIFIED_PRODUCT_LEDGER` Durable Object. No new
Durable Object, alarm, queue or paid store.

## 3. Metrics that decide whether memory works

Reported from recorded traffic, not estimates:

- **appearance hit rate** — resolutions served from memory / total resolutions;
- **false cache match rate** — sampled human review of memory-served panels,
  separate for EXACT and SIMILAR; target zero false EXACT;
- **blended cost per useful Scoop** — all inference, image, storage and
  onboarding cost divided by panels that returned a correct roster product;
- **correct no-match** — reported separately from a useful commercial result. A
  correct rejection is a good outcome, not revenue, and must not be pooled with
  successful product matches in the value metric;
- **miss cost** — cost of a resolution that had to run inference;
- **stale rate** — memory answers invalidated by a roster or offer change;
- **storage per 1,000 mappings** and DO request/storage cost;
- **onboarding minutes per video**, self-serve vs assisted.

A response cache moves the first number and hides the second. That is why it is
rejected.

## 4. Model policy — component-wise, commodity-first

There is no single production model decision. Each component earns its model
from the benchmark leaderboard; the current validated production model remains
the reference baseline until a component-specific gate passes.

- **Candidate verification** is the first priority: a model does not need to name
  a CarryAll, only to separate it from a Neverfull using reference images.
- **Localization**, **OCR** and **attribute extraction** are evaluated separately
  on identical crops and prompts.
- A cheaper model is promoted for a component only when its accuracy is
  non-inferior within 3 points, false EXACT stays zero, the Golden suite is green
  and neurons per useful decision are lower.
- If a model fails, the reference model stays for that component. No cheaper
  production pass without its own role benchmark.
- OpenRouter may be retained for difficult cases but is not foundational and is
  not purchased further.

## 4a. Testing profiles (isolation from production)

- **MOCK** — recorded comparisons and fixtures, zero inference. Default for
  engineering, UI, error handling and regression tests.
- **CHEAP** — live integration on Cloudflare included capacity first, then the
  cheapest hosted vision models (Gemini 2.5 Flash-Lite, Qwen Flash, GPT-5 Nano).
  Never a promotion source.
- **REFERENCE** — the validated production model; required for Golden and any
  recognition-quality promotion.

Profiles live in `tools/test-profiles.mjs` and are selected by
`SCOOP_TEST_PROFILE`; they never write wrangler vars or change the deployed model.
Cloudflare calls are allowed only through the neuron ledger and fail closed when
the reservation cannot be made. Cheap models stay experimental until a
component-specific benchmark passes on identical crops, candidate images and
prompts, recording recall, false EXACT, JSON reliability, latency and actual
neurons.

Golden fixture availability is a preflight (`tools/golden-fixtures.mjs`): missing
frames fail before any provider call and are never silently skipped.

## 4b. Verified product memory — contracts prepared, disabled

`apps/api/src/verified-product-memory.ts` defines the three layers and the
admission rules without any caller. `VERIFIED_PRODUCT_MEMORY` is off by default.
Deterministic tests cover a false match, contradictory evidence, roster revision,
correction revocation, unseen selections and stale offers (offers are never served
from memory). No production path reads this module yet.

## 4c. Implemented benchmark and budget infrastructure (frozen)

- **Neuron ledger** — account-wide daily accounting at 9,500/10,000 in the
  existing `VERIFIED_PRODUCT_LEDGER`; UTC reset, in-flight reservations,
  commit/release. No new Durable Object, alarm or paid service.
- **Protected inference paths** — production Qwen vision and Jev native Workers AI
  calls both go through `createBudgetedAiBinding`; a regression test fails if a
  raw `env.AI` construction reappears.
- **Reservations** — 500 neurons for measured chat models (token-bound, not
  observed usage), 1,500 for unmeasured Moondream/Llama. Missing usage or a
  timeout commits the full reservation.
- **Daily runner** — `tools/cloudflare-daily-bench.mjs`, 00:10 UTC, atomic lock,
  three-attempt failure cap, resumable across days, stops before an unaffordable
  reservation.
- **Leaderboard** — `docs/learning/cloudflare-leaderboard.md` and
  `tests/benchmark/cloudflare-components/leaderboard.json`, by model and task:
  accuracy, useful decisions, neurons per useful decision, latency, failure rate.
- **Fixtures** — CarryAll and a different bag, five cases (attributes, OCR,
  localization, same-pair, different-pair verification).

This infrastructure is frozen: change it only when a real failure is observed, not
to add features. Focus shifts to recognition results.

## 4d. Completed since v2

- Truncation ceiling raised; 56 truncated batches per session → 0 on post-fix frames.
- Provider failures distinguished: PROVIDER_BLOCKED / PARTIAL_FAILURE / NO_MATCH;
  no empty 200 disguises a blocked verifier.
- Gemini verifier fallback added; OpenRouter remains the reference path.
- Verified product memory contracts + deterministic tests, disabled.
- Golden fixture preflight, manifest and local capture utility.
- Testing profiles, fail-closed Cloudflare capacity guard.
- Workers AI neuron ledger, budgeted production paths, daily runner and leaderboard.

## 4e. Current blockers and open evidence

- **Reference-quality path:** the OpenRouter key's spending limit is exhausted
  (26/26, remaining 0). That is an account-access blocker, not a code defect.
  Gemini fallback works mechanically but scores 0.60–0.78 versus 0.95–0.99, so it
  is not promoted.
- **Golden frames:** five required frames are absent. A signed-in-Chrome CDP
  capture utility exists; running it needs the founder's browser session.
- **Cloudflare evidence:** Qwen sees images and costs ~32 neurons but called a
  CarryAll a Neverfull. Gemma ignored the first image payload (schema corrected,
  not re-run), Moondream returned `{}` with the wrong field (corrected to
  `task=query`, not re-run), Llama needs the licence `agree` call. No Cloudflare
  model is promoted.
- **Memory:** contracts and deterministic tests exist behind a disabled flag; no
  production activation until the reliability gate passes on reference-quality
  evidence.

## 5. Roster intake across brands and categories

`roster-intake` turns a description, document, CSV/TSV, JSON or list of seller
links into a roster with images and canonical IDs. The gate is evidence beyond
one creator:

- 3 brands/creators, at least 2 categories (handbags required, one adjacent,
  e.g. small leather goods or footwear);
- 2 input shapes per brand (document/description and link list);
- success = READY rows with usable images and destinations, no manual SKU entry,
  reviewer confirms parsed variants;
- failures are recorded as intake defects, not patched per product.

Self-serve means paste video + list → preview → publish, under 15 minutes,
without the founder. Intake rows still pass the existing roster-outlier and
Golden gates before they can influence production results.

## 6. Commercial hypotheses — creators, brands, sponsors compete

Do not assume creators are the buyer. Test three ICPs in parallel with the
cheapest evidence:

- **Creators** — pay for shoppable video, roster hosting, attribution? Test:
  5 interviews, a priced landing page, 3 pilot offers.
- **Brands** — pay for catalog coverage across creator videos with attribution?
  Test: 3 free coverage audits of products already on screen, then a paid pilot.
- **Sponsors / agencies** — pay per campaign or per roster? Test: 2 agency
  conversations with a per-video price.

Gate for building anything commercial: **one signed paid pilot** (any ICP) and
**three written LOIs or repeat pilot requests**. Until then: no dashboards, no
billing, no integrations.

Alpha stays free and capped by resolved panels per install/day. Premium and BYOK
are **not** ruled out: instrument willingness to pay and keep pricing copy ready,
but do not build billing before a paid pilot.

Minimal reporting is not a dashboard: a CSV/receipt of videos, SKUs, clicks and
cost is enough to sell and to prove value.

## 7. Unit economics (corrected)

Assumptions to be replaced by measured traffic at Gate 2:

- 10,000 views per video; 1–3% of viewers scoop; 1–3 resolutions per viewer.
- Memory hit rate 80–90% after warm-up; misses run full inference.
- Miss cost: $0.042 on 3.5 Flash-Lite, ~$0.009 on 2.5 (if promoted).
- Empty-panel rate today 13/45 on a heavy session; a useful-Scoop denominator
  excludes those, while their cost is still paid.
- Storage: mappings are small; DO storage and requests are cents per thousand at
  current pricing. Reported, not assumed.
- Onboarding: self-serve 15 min; assisted 60–90 min of founder time.

Worked example, 1,000 resolutions per month for one creator:
- 850 hits, 150 misses × $0.042 = **$6.30** inference at 3.5;
- the same misses at 2.5 ≈ **$1.35**;
- storage/DO ≈ **$0.01**;
- blended cost per useful Scoop ≈ **$0.006–0.008** at 3.5 before unusable
  panels; higher if 20% are unusable.
- Creator price $49–149/month clears only after memory works; uncached, a busy
  creator (20 videos × 10 frames) costs ~$8.40 before viewer traffic.

Revenue lines, tested not assumed: creator subscription; brand coverage pilot
($1,000); agency/sponsor campaign. Affiliate commission is secondary and must
never fund consumer clicks on its own.

## 8. Evidence gates (no calendar)

**Gate 0 — reliability and memory prototype (parallel)**
Reliability fixes (truncation, image budget, 403 retries) land first or in
parallel; memory is not promoted on top of a pipeline that still loses batches.
Existing DO only. Identity / appearance / offer separated; roster revision
revokes mappings; only verified, non-contradictory evidence is stored; a miss
falls back to normal resolution. Pass: replaying one recorded session serves
≥50% of resolutions from memory with identical outputs and zero new inference,
**and** the same mappings resolve unseen selections from that video without a
new false EXACT.

**Gate 1 — economics measured**
Reported hit rate, false-match sample, blended cost per useful Scoop, correct
no-match rate (separate from useful results), storage and revocation count.
Pass: ≥80% hit on a warm video, blended cost <$0.01, zero false EXACT in sample,
revocation works on a roster edit.

**Gate 2 — component model benchmark**
Per component (localization, OCR, attributes, candidate verification), compare
Cloudflare commodity candidates against the reference on identical crops,
candidate images and prompts. Pass for a component: accuracy within 3 points,
zero false EXACT, Golden green, lower neurons per useful decision. Promotion is
per component, not per provider.

**Gate 3 — intake generalises**
3 brands, 2 categories, 2 input shapes. Pass: no manual SKU entry, reviewer
confirms parsed variants, <15 min per video self-serve.
*Progress 2026-12-06:* parse-only validation passed on 16 rows across 5 brands,
3 categories and 4 formats (CSV, TSV, JSON, outline/description), with duplicate
merge and CSV round-trip checks. Fixed flat lists discarding a `Video:` preamble.
Not passed: live offer/image resolution outside Bagholic remains unvalidated.

**Gate 4 — ICP evidence**
One signed paid pilot and three LOIs/repeat requests across creators, brands or
sponsors. Pass: pilot paid, not promised.
*Progress 2026-12-06:* three creators and three brands researched and qualified
from public evidence, pilot offer and outreach templates drafted, one-page report
template written. Handbagholic one-page demo and pilot report built from the existing
34-row roster (20 correct, zero wrong matches, failures shown); outreach rewritten
outcome-first. **First outreach sent 2026-12-06 11:21 UTC** to Handbagholic via the
verified website form (no attachments); follow-up scheduled 2026-12-09. Maria and
Polène remain held. No reply, LOI or pilot yet; price is still a hypothesis.

**Gate 5 — first revenue**
One creator or brand paying, cost per creator under $10/month, minimal CSV
reporting shipped. Pass: $1–3k MRR, gross margin >70%.

**Gate 6 — repeatable sales**
Regional routing and multi-market rosters only after a brand pilot asks for them.
Pass: 50–100 creators or 5–10 brands, **$10k MRR**, churn <5%/month.

**Gate 7 — scale**
Sales team, integrations, brand API. Pass: **$100k MRR**, hit rate >90%, blended
cost per useful Scoop <$0.002.

## 9. Deferred on purpose

- Automated video ingestion and ContentProductGraph build-out: D-018 trigger
  (3 paying partners or 1 anchor with recurring volume) not met.
- Dashboards beyond CSV/receipts.
- Shopify/YouTube Shopping integrations.
- Regional seller routing (needs brand-supplied regional mappings).
- Billing, premium tiers, BYOK.
- Any new Durable Object, alarm, queue, paid vector store or background
  processing outside a user-triggered request.

## 10. Alpha budget and cost policy

Alpha limits count **expensive attempts before provider work**, including
failures and retries. A truncated, refused or retried attempt consumes the same
allowance as a successful one, so a provider outage cannot be used to exceed the
budget. There is a per-install limit and a **global** alpha budget; both fail
closed before any provider call.

Cloudflare spend stays within the existing **$5** policy and the mandatory
`AGENTS.md` limits: no new Durable Objects, alarms, persistent connections,
background polling, unbounded retries, paid experiments or new paid services;
overage limits stay at $0.01 unless the owner approves; learning-blob write
allowances and bounded-scan rules are unchanged. Memory uses
`VERIFIED_PRODUCT_LEDGER`; Workers AI inference uses the neuron ledger; every
experiment is capped and recorded. OpenRouter is optional and not purchased.

## 11. Immediate next actions

1. At 00:10 UTC the daily runner consumes the reset allowance: candidate
   verification first, then attributes/OCR/localization, cheapest model first.
   It stops before any reservation it cannot afford.
2. Validate Gemma, Moondream and Llama schemas on one bounded call each; record
   failures and do not repeat them more than three times.
3. Build the leaderboard until at least one Cloudflare model has a measured role;
   promote per component only through Gate 2.
4. Gate 3 next evidence: `--local` resolution on one footwear, one apparel and
   one electronics list with reachable seller pages; record READY and image
   availability, or the block.
5. Gate 4 next action: founder chooses the first creator and approves sender;
   then send the drafted message and log it in the tracker.
6. Keep memory disabled until reliability passes on reference-quality evidence.
