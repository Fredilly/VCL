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
