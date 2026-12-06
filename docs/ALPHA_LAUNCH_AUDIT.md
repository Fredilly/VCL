# Alpha launch audit — first 20 users

Date: 2026-12-06. Scope: private alpha, unpacked extension, Gemini 2.5 Flash-Lite,
$1.67 OpenRouter credit. Recognition engine frozen.

## Blockers, ranked

1. **Managed inference has no per-user/day spend cap.** The OpenRouter key is the
   only hard ceiling ($1.67 remaining); per-install limit is 6 requests/min and the
   global limiter is 30/min. Twenty testers can exhaust the credit in one short
   session. This is the top launch risk. Needs a founder decision on a daily Scoop
   cap or BYOK for heavy testers; no new infrastructure.
2. **Alpha invite/email flow is unverified.** `/alpha/status` reports
   `required:false`; there is no sent-invite evidence, non-founder inbox check, or
   spam/render test (#129).
3. **Tester diagnostics are incomplete.** Event IDs work and feedback is wired, but
   extension version was absent from requests; fixed in 0.1.0. No launch dashboard
   aggregates recognition failures or evidence-reuse hits yet; raw
   `/admin/decisions-read` and `/admin/learning-loop/report` are available.
4. **Chrome Web Store affiliate/privacy gate (#324) is open.** Not required for
   private unpacked alpha; it blocks public Store distribution. Plain merchant
   links work without affiliate treatment.

## Fixed in this pass

- Extension version **0.1.0** (was 0.0.0); release workflow produced
  `scoop-extension.zip`; downloaded manifest confirms 0.1.0 and only the production
  API host.
- Tester guide now loads the ZIP and tells testers to use the already-wired
  thumbs feedback; the previous "feedback not wired" contradiction is removed.
- API requests now carry `X-Scoop-Extension-Version`; CORS allows it.

## Verified, not blocking

- `/health` returns ok.
- A live replay returned 6 merchant products with concrete Fashionphile/Poshmark
  destinations; no affiliate rewriting observed.
- Feedback endpoint and event IDs are wired end to end.
- 45 extension tests pass; focused roster/evidence tests pass.
- Evidence reuse is strict: exact crop + roster revision + no negatives; unit tests
  cover changed frame, stale revision, ambiguity, missing provenance and revocation.

## First-20 recommendation

Do not open to 20 until blocker 1 has a daily cap decision and blocker 2 is tested
with one real non-founder invite. Blocker 3 can run manually for the first cohort.
Blocker 4 does not block private alpha.
