# Visual Commerce Layer — Agent Instructions

## Mission

Build a low-cost proof that a user can pause supported online video, select a visible object, identify it with calibrated confidence, and receive commercially useful purchase options without corrupting the identification result.

The long-term product is a neutral visual-commerce layer:

`SEE -> POINT -> UNDERSTAND -> BUY`

The browser extension is a distribution surface, not the moat.

## Current phase

Current shipped alpha baseline is treated as **v0.1** for engineering/versioning purposes. The repository did not previously declare an application SemVer. **v0.2** is the modular perception + identity iteration and must remain benchmark-gated.

This is a side-quest MVP. Optimize for:
1. technical proof,
2. user trust,
3. minimal provider dependency,
4. minimal recurring cost,
5. reversible decisions.

Do not optimize for scale, fundraising, creator dashboards, ad auctions, or broad platform coverage until the core interaction works.

## Moat phase guardrail

The automated ContentProductGraph / partner-video ingestion architecture is reserved future work.

Do **not** build it before the commercial trigger in `project-system/11_DECISIONS_AND_DO_NOTS.md` D-018 is met:
- 3 paying partner/creator clients requesting automated integration, or
- 1 anchor partner with enough recurring video volume or revenue to justify it.

Until then:
- prioritize alpha launch and reliability,
- instrument real usage, cost, corrections, repeated products/videos, and mapping-reuse opportunities,
- keep user-triggered Scoop as the active path,
- do not broadly crawl/pre-map YouTube,
- do not require partners to manually tag every SKU,
- keep future ContentProductGraph, CanonicalProductGraph, evidence, and offer layers conceptually separate,
- treat Jev as a replaceable routing/decision layer whose savings must be benchmarked, never as product truth.

See GitHub issue #249 and project-system docs 07, 08, 11, and 14.

## Read first

Read these project-system files before making architectural or product decisions:

1. `00_PROJECT_CHARTER.md`
2. `01_PRODUCT_PRINCIPLES.md`
3. `02_MVP_SCOPE_AND_SPIKES.md`
4. `03_ARCHITECTURE_AND_STACK.md`
5. `04_PROVIDER_DEPENDENCY_GUARDRAILS.md`
6. `05_PLATFORM_DRM_AND_CAPTURE.md`
7. `06_MATCHING_TRUST_AND_RANKING.md`
8. `07_MOAT_AND_SYMBIOSIS.md`
9. `08_DATA_MODEL_AND_METRICS.md`
10. `09_DELIVERY_PLAN_AND_ACCEPTANCE.md`
11. `10_SECURITY_PRIVACY_COMPLIANCE.md`
12. `11_DECISIONS_AND_DO_NOTS.md`

## Global engineering rules

- TypeScript-first.
- Chrome/Chromium first.
- No paid infrastructure until a free-tier or local option has failed a measured requirement.
- No custom model training in the MVP.
- No Roboflow subscription in the MVP unless a spike proves it is necessary.
- No Amazon dependency. Amazon Associates Special Links are not a valid browser-extension monetization foundation without separate written approval.
- No single merchant, model provider, video platform, or affiliate network may be a hard dependency.
- Do not bypass DRM, protected media, browser security controls, access controls, or platform restrictions.
- Do not claim support for protected video unless an explicitly permitted capture path works.
- Never let sponsorship alter identification truth.
- Label exact, similar, related, and sponsored results separately.
- Store as little video/frame data as possible. Prefer transient processing.
- Build provider adapters behind stable internal interfaces.
- Every external integration must have a fallback or a documented degraded mode.
- Every spike must end with evidence, a pass/fail result, and a decision.
- Do not expand scope until the previous acceptance gate passes.

## MVP success definition

A user on a supported non-protected video can:

1. pause video,
2. invoke the extension,
3. click a visible product,
4. receive a plausible object identification,
5. see useful purchasable matches,
6. understand whether each result is exact, similar, related, or sponsored,
7. complete the flow without the extension misleading them.

The MVP is not complete merely because a vision model can describe an object.

## Approved loading UX is a release gate

The playful rotating loading comments and scanner are approved product UX. Do not remove, rename, replace, shorten or bypass them, and do not replace them with generic loading copy, without explicit founder approval. The packaged extension must keep the initial `Searching…` state, visibly rotate at least two distinct approved comments while work is pending, and remove the scanner and timers on success, error, cancel and reinvoke.

`tests/extension/loading-gate.mjs` is a required gate. It loads the actual packaged extension in Chrome, mocks delayed analysis and commerce, and exercises the visible loading flow. CI and the extension release workflow must run it after building and before packaging; it must never be skipped or weakened to ship a build.

## Golden regression gate

The permanent regression suite lives under `tests/golden/`.

Before merging changes that affect capture, selection, localization, vision, prompts, product retrieval, verification, ranking, or commerce behavior:

1. Read `tests/golden/README.md`.
2. Run the frozen Golden cases using their recorded URL, frame, target, and click point.
3. Record a new immutable run under `tests/golden/runs/`.
4. Compare pass rate, failure class, confidence, and latency against prior baselines.
5. Do not change a Golden case to make a regression pass.
6. Track `PROVIDER_BLOCKED` separately from product or system regression.

Golden tests are smoke/regression evidence, not the full benchmark. Do not expand scope or build later-phase features to compensate for a failed Golden gate.


## Founder operating preference — avoid unnecessary sidequests

Default to execution, not low-level instruction.

- Do not send the founder into manual infrastructure, CLI, configuration, deployment, or debugging work when the agent can do it or automate it.
- Prefer permanent workflow fixes over repeated manual steps.
- Keep explanations short, simple, and outcome-focused unless deeper detail is explicitly requested.
- Do not teach implementation details merely because they are educational. Explain only what is necessary to make the current decision or unblock progress.
- When a repeated operational task appears, automate or encode it in CI/config rather than making the founder repeat it.
- Surface technical details only when they materially affect product, cost, security, reliability, or a business decision.
- Exception: deeper technical learning is appropriate when the founder explicitly chooses it, especially for robotics, model fine-tuning, or another skill they intentionally want to learn.

Decision rule:

`Can this be handled by the system/agent instead of consuming founder attention?`

If yes, handle or automate it.


## v0.2 Voltron architecture

Treat perception and identity as replaceable modules rather than one model pipeline.

Required boundaries:
- `FrameSource`
- `SelectionLocalizer`
- `ObjectTracker`
- `EvidenceExtractor`
- `VisionProvider`
- `CandidateRetriever`
- `CandidateVerifier`
- `IdentityResolver`
- `ProductMemory`
- `CommerceResolver`
- `TelemetrySink`

The current crop path is the fallback baseline. SAM 2 may be added only as an experimental `ObjectTracker`/selection adapter and must not require paid GPU infrastructure for v0.2.

Promote a module only after a controlled whole-pipeline benchmark shows improvement without unacceptable regression in:
- useful-result rate,
- false EXACT,
- latency,
- cost,
- graceful-response rate.

Result classes are `EXACT`, `SIMILAR`, and `RELATED`. `SPONSORED` is separate commercial metadata.

## Cloudflare cost safety (mandatory)

- Target zero additional Cloudflare charges above the existing $5 Workers subscription. Account overage limits are $0.01 each for Workers and Durable Objects; do not increase them without owner approval. These are not invoice guarantees and storage is not necessarily covered.
- No new Durable Objects, alarms, persistent connections, background polling, unbounded retries, paid experiments, or new paid services without explicit approval.
- Bound database scans and storage growth. Never repeatedly rescan historical learning records on cron; use indexed hourly summaries. Preserve source corrections and verified identities. Retain derived hourly snapshots for 30 days with bounded cleanup.
- New learning blobs have a conservative 16 MiB lifetime write allowance (4 MiB per blob), not a measurement of existing storage or a Cloudflare billing cap. Fail closed on exhausted budgets. Do not reset counters to bypass limits.
- Require measured cost, quality and latency evidence before enabling new retrieval or provider routes. Keep experiments at $0 unless approved.

## Commercial outreach

For prospect classification, buyer-specific first-touch templates, and outreach decisions, read `docs/commercial/SALES_PLAYBOOK.md`. Use the private CRM as the live queue and verify organization-level contact history before preparing anything. Never schedule or draft repeat cold outreach through another contact or channel; follow the playbook's genuine-reply and explicit-founder-instruction guardrail.
