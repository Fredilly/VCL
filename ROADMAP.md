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

Storage uses the existing `VERIFIED_PRODUCT_LEDGER` Durable Object. No new
Durable Object, alarm, queue or paid store.

## 3. Metrics that decide whether memory works

Reported from recorded traffic, not estimates:

- **appearance hit rate** — resolutions served from memory / total resolutions;
- **false cache match rate** — sampled human review of memory-served panels,
  separate for EXACT and SIMILAR; target zero false EXACT;
- **blended cost per useful Scoop** — all inference, image, storage and
  onboarding cost divided by panels that returned a correct roster product or an
  explicit, correct no-match;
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
- if it fails, 3.5 stays default and 2.5 is used only for memory-resolved crops
  or an explicitly cheaper pass.

No threshold is lowered to make 2.5 pass. Model choice is deployment config, not
a matching change.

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
without the founder.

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

**Gate 0 — memory prototype**
Existing DO only. Identity / appearance / offer separated; roster revision
invalidates mappings. Pass: replaying one recorded session serves ≥50% of
resolutions from memory with identical outputs and zero new inference.

**Gate 1 — economics measured**
Reported hit rate, false-match sample, blended cost per useful Scoop, storage.
Pass: ≥80% hit on a warm video, blended cost <$0.01, zero false EXACT in sample.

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

## 10. Cost policy

Cloudflare spend stays within the existing **$5** policy. No new Durable
Objects, no alarms, no paid infrastructure, no uncontrolled background
processing. Memory uses `VERIFIED_PRODUCT_LEDGER`; model choice uses the
existing OpenRouter/Gemini path; every experiment is capped and recorded.

## 11. Immediate next actions

1. Implement the three-layer memory in the existing ledger and instrument §3.
2. Fix truncation, image-budget and 403 reliability; report empty-panel rate.
3. Run the 2.5 benchmark at Gate 2; do not switch default before it passes.
4. Extend roster intake to the Gate 3 matrix (3 brands, 2 categories).
5. Run ICP tests in parallel; no dashboards or integrations until a paid pilot.
6. Keep the consumer alpha free and capped; keep pricing copy ready.
