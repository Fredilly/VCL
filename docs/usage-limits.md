# Scoop 0.1.9 usage limits

Use GET /admin/usage-limits with the existing X-Scoop-Admin-Session header. A null limits field keeps previous settings. POST a full replacement JSON object to the same endpoint, then GET to verify. Example for testing only

```json
{
  "enabled": true,
  "daily_search_limit": 10,
  "rate_limit_per_minute": 3,
  "daily_inference_budget_usd": 0.50,
  "overrides": {}
}
```

Save the previous settings first. Restore them or post the same object with enabled set to false to return to the existing production or pilot limits. Counters persist. No Chrome update or API redeploy is needed for these settings after this API release.

The daily and rolling minute limits count full search reservations per browser installation. Daily counts reset at midnight UTC. Overrides map lowercase installation UUIDs to daily counts. Use 1 to 10000 for counts and at most 100 overrides. A reinstall can reset identity. There is no account requirement. The global daily reservation ceiling accepts 0 to 100 USD and can only tighten the environment budget. Lifetime safeguards remain active. Reservations are estimates, so monitor actual provider billing separately.

Verify in staging with two installations. Set daily limit to 1, search twice with one installation and check the second search shows a reset message without starting inference. Check the other installation can still search. Restore the saved policy.
