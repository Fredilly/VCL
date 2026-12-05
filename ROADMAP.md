# Scoop roadmap v2 (draft PR — evidence-gated)

Status: revised after conditional approval. Architecture and Golden gates are
unchanged. Milestones are gates, not dates.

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

## 4. Model policy — 2.5 as commodity candidate, gated

`google/gemini-2.5-flash-lite` is the intended commodity model. It does **not**
become the default until a frozen benchmark says it can carry the product:

- run the same 15–20 frozen frames (Bagholic plus at least one other brand) on
  3.5 Flash-Lite and 2.5 Flash-Lite;
- compare correct-product recall, correct-family rate, empty-panel rate and
  false EXACT;
- **promotion gate:** recall non-inferior within 3 points, zero false EXACT,
  Golden suite green, blended cost per useful Scoop lower;
- if it fails, the **current validated production model stays the baseline**.
  There is no production cheaper pass, not even for memory-resolved crops; a
  cheaper pass for a narrower role needs its own role-specific benchmark before
  it is enabled.

No threshold is lowered to make 2.5 pass. Model choice is deployment config, not
a matching change.

## 4a. Testing profiles (isolation from production)

- **MOCK** — recorded comparisons and fixtures, zero inference. Default for
  engineering, UI, error handling and regression tests.
- **CHEAP** — live integration only: Cloudflare included capacity first, then
  Gemini 2.5 Flash-Lite, Qwen Flash and GPT-5 Nano. Never a promotion source.
- **REFERENCE** — the validated production model; required for Golden and any
  recognition-quality promotion.

Profiles live in `tools/test-profiles.mjs` and are selected by
`SCOOP_TEST_PROFILE`; they never write wrangler vars or change the deployed model.
The Cloudflare candidate fails closed unless the owner confirms included capacity
and remaining neurons: the binding does not expose quota, so an assumption would
risk a charge.
Cheap models stay experimental until a role-specific benchmark passes on identical
crops, candidate images and prompts, with recall, false EXACT, JSON reliability,
latency and actual cost recorded.

Golden fixture availability is a preflight (`tools/golden-fixtures.mjs`): missing
frames fail before any provider call and are never silently skipped.

## 4b. Verified product memory — contracts prepared, disabled

`apps/api/src/verified-product-memory.ts` defines the three layers and the
admission rules without any caller. `VERIFIED_PRODUCT_MEMORY` is off by default.
Deterministic tests cover a false match, contradictory evidence, roster revision,
correction revocation, unseen selections and stale offers (offers are never served
from memory). No production path reads this module yet.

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

**Gate 2 — model benchmark**
2.5 vs 3.5 on frozen frames across two brands. Pass: recall within 3 points,
zero false EXACT, Golden green, lower blended cost.

**Gate 3 — intake generalises**
3 brands, 2 categories, 2 input shapes. Pass: no manual SKU entry, reviewer
confirms parsed variants, <15 min per video self-serve.

**Gate 4 — ICP evidence**
One signed paid pilot and three LOIs/repeat requests across creators, brands or
sponsors. Pass: pilot paid, not promised.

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
`VERIFIED_PRODUCT_LEDGER`; model choice uses the existing OpenRouter/Gemini
path; every experiment is capped and recorded.

## 11. Immediate next actions

1. Fix truncation, image-budget and 403 reliability; report empty-panel rate.
   Reliability lands first or in parallel with memory.
2. Implement the three-layer memory in the existing ledger and instrument §3;
   store only verified, non-contradictory evidence, with revocation and safe miss.
3. Run the 2.5 benchmark at Gate 2; if it fails, keep the validated production
   baseline and run no cheaper production pass.
4. Extend roster intake to the Gate 3 matrix (3 brands, 2 categories).
5. Run ICP tests in parallel; no dashboards or integrations until a paid pilot.
6. Keep the consumer alpha free and capped; keep pricing copy ready.
