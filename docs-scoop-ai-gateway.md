## Cloudflare AI Gateway rollout notes

Gateway `scoop` is opt-in through `SCOOP_AI_GATEWAY_ENABLED=true` and `CLOUDFLARE_ACCOUNT_ID`. Leave the flag unset/false to roll back immediately. Provider API keys remain the existing Groq and Gemini keys. Existing model names, provider ordering, and fallbacks remain unchanged. OpenRouter continues direct because its current selected route/model and request behavior have not been validated through the gateway. Cloudflare lists OpenRouter as a provider, but no credentials were available for a live compatibility check.

Gateway requests explicitly suppress payload collection, skip cache, and set `cf-aig-max-attempts: 1` (no Gateway retries). Cloudflare Gateway logs can report provider, model, status/success, duration, token counts, and cost while request/response payload collection is disabled. Existing response usage parsing is retained. Cloudflare-side account configuration must also keep global caching disabled; request-level cache bypass is defensive.

## Evidence (offline; no provider credentials available)

- `pnpm --filter @vcl/api check`: pass
- `pnpm test`: pass, 797/797 tests
- `pnpm benchmark`: PASS, static evidence gate only; useful result 24/30 (80%), false EXACT 0/30, p50 3.1 ms, p95 6.1 ms on first run (synthetic local harness)
- product-track benchmark: 14 observations; persistence recall 100%, false inherited EXACT 0, p50 decision 0.41 ms, p95 2.80 ms; 0 provider cost
- compatibility contract tests: 3/3 pass (provider path, endpoint preservation, payload/cache/retry controls)

The rerun static benchmark was similar: 80% useful, false EXACT 0, p50 3.7 ms, p95 6.5 ms. These are deterministic/local system timings, not model-provider latency measurements. No before/after Cloudflare request cost or model quality comparison was possible. Live compatibility is therefore not verified for Groq or Gemini; rollout must remain disabled until per-model live smoke/latency/cost checks pass. Workers AI binding and OpenRouter are not routed through this integration.

## Remaining risks

- Missing credentials prevented live provider calls and Cloudflare log inspection. Per-model support, structured JSON/schema behavior, image payload behavior, and output usage parsing need live verification for each configured model.
- `cf-aig-max-attempts: 1` controls Gateway retries; provider SDK/application retries remain as before (including Gemini's existing bounded 503 retry), intentionally preserving existing fallback/retry behavior.
- Ensure gateway `scoop` exists and account-level cache configuration is disabled before enabling the flag.
- Gateway exposes cost/latency/token/error logs; no new application-side cost export/dashboard was added.
