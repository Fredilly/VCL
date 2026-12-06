# Workers AI budget and gateway scope

## What protects the account

- **Included allocation:** 10,000 Neurons/day, reset at 00:00 UTC. Cloudflare's
  dashboard is the only source of the current count; the Workers AI binding does
  not expose remaining quota.
- **Target:** 9,500 Neurons/day, enforced by `neuron-budget.ts` through the
  existing `VERIFIED_PRODUCT_LEDGER` Durable Object. Reservations are taken before
  a call and include in-flight work; a commit charges actual use and releases the
  remainder; a UTC day rollover starts a fresh counter. A request that cannot
  reserve fails closed.
- **Account spending limits:** Workers and Durable Objects are capped at $0.01
  each. They stop paid overage, but they are not a Neuron meter.

## AI Gateway budget does not cover the binding

The `$0.10/day` AI Gateway budget applies to requests routed **through the
gateway** (`gateway.ai.cloudflare.com/.../scoop/...`). The standard-billed Workers
AI binding (`env.AI.run`) is invoked directly and never traverses that gateway, so
the gateway budget is not a guard on binding traffic. In this repository the
gateway path is also disabled in production: `SCOOP_AI_GATEWAY_ENABLED=false`, and
gateway routing additionally requires `CLOUDFLARE_AI_GATEWAY_RUN_TOKEN`.

Consequence: the meaningful control for Workers AI is the Neuron ledger plus the
$0.01 account spending limits, not the gateway budget.

## Benchmark status

No Workers AI model calls have been executed. The model catalogue and exact model
ids (Qwen 3.8 27B, Moondream 3.1, Gemma 4, Llama Vision) cannot be verified from
the binding, and the account API token needed to list them is not available to
this host. Model ids are not guessed: an invalid id would spend nothing but would
also produce misleading benchmark results.

To run the benchmark, either:
- set `CLOUDFLARE_AI_FREE_CAPACITY_CONFIRMED=true` and
  `CLOUDFLARE_AI_NEURONS_REMAINING` from the dashboard and supply the exact model
  ids, or
- expose a read-only model list from the account API.

Until then the CHEAP Cloudflare candidate fails closed and consumes zero Neurons.

## Public catalogue verified (2026-12-06)

- `@cf/qwen/qwen3.8-27b` — vision, 262K context, $0.45/M input, $3.20/M output. Chat-style `messages` + `image` data URL.
- `@cf/google/gemma-4-26b-a4b-it` — vision, 256K context, $0.10/M input, $0.30/M output. Chat-style `messages` + `image`.
- `@cf/meta/llama-3.2-11b-vision-instruct` — vision, 128K context, $0.0485/M input, $0.676/M output. Requires a one-time `{"prompt":"agree"}` licence call; legacy `prompt` + `image` byte array.
- `@cf/moondream/moondream3.1-9B-A2B` — image-to-text, $0.30/M input, $1.00/M output. `query`/`caption`/`point`/`detect` skill schema; `reasoning:false` for deterministic output.

The model formerly documented as `moondream3.1` is not this id; it resolves to the 9B-A2B MoE entry above.

## Account-wide call-site audit

Workers AI is used in this repository in two places:
- `CloudflareVisionProvider` (`@cf/qwen/qwen3.8-27b`) as a vision fallback for description/localisation.
- Jev routing via `env.AI` when no Vercel gateway key is configured.

Across the other local projects, only `auntyalice` declares an Workers AI binding, and it is `AI_SEARCH` (namespace binding), not `env.AI.run`. No other known application shares the inference binding.

The account-wide guard is therefore the Neuron ledger in the existing `VERIFIED_PRODUCT_LEDGER`; callers must reserve before `env.AI.run`. The admin probe does that and commits the full reservation, including on timeout or a missing usage report.

## Bounded probe

`POST /admin/ai-bench` (diag token) accepts only the four allowlisted ids, a data-URL image under 700k chars, and a 2k prompt. It reserves 1,500 neurons, calls once with `rejectIfBusy`, and commits the reservation whether or not usage is reported. `GET /admin/ai-budget` reports remaining target capacity.

## First probe results (2026-12-06)

- Qwen 3.8 27B with an OpenAI-style image part: **works**. 164 prompt / 87 completion
  tokens, 32.0 neurons, 34.3 s, returned `tote_bag / Louis Vuitton / Neverfull /
  brown / canvas`. The crop is a CarryAll; model identity is wrong, so it is not a
  drop-in for the reference verifier on this sample.
- Gemma 4: the first probe sent the image as a sibling field and the model ignored
  it (64 prompt tokens, asked for an image). Schema fixed afterwards; not re-run.
- Moondream 3.1: returned an empty payload with the `query` schema; schema still
  needs the documented `image` + `question` shape verified against a raw response.
- Llama 3.2 11B Vision: refused with 5016 until the licence prompt `agree` is sent.

Reservations are 1,500 neurons per call. The first four probes committed the full
reservation before reconciliation existed, so the ledger reports 7,500 used while
reported usage was 15.9 / 1.2 / unknown / 0. Reconciliation now commits
`usage.neurons` when reported; the inflated balance clears at the UTC reset.
Remaining capacity today is not enough for another full matrix.
