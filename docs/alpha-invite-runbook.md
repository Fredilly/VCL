# Alpha invite runbook

Status: code path exists; production is still open (`/alpha/status` → `required:false`).
Founder action is required before the first invited cohort.

## What is already wired

- `POST /alpha/activate` accepts `{ token, install_id }`.
- `POST /alpha/admin/invite` (admin session) creates an HMAC invite and returns
  `invite_url: https://scoop.article6.org/alpha?code=...`.
- Signed invite payload: `invite_id`, `expires_at`, `max_installs`.
- `ALPHA_ACCESS_LEDGER` stores invite/install binding; no new Durable Object.
- Extension 0.1.1 reads `VCL_ALPHA_ACTIVATE`, stores the token locally, and sends
  `X-Scoop-Alpha-Token` on Scoop requests.

## Exact founder-only action

1. In Cloudflare, set the Worker secret `ALPHA_INVITE_SECRET` (random ≥32 bytes).
   This is the only missing signing secret; never put it in the repo.
2. Set `ALPHA_INVITE_REQUIRED=true` in `apps/api/wrangler.jsonc` and deploy.
3. Create five invites from the admin panel with unique `invite_id`s and
   `max_installs: 1`, `ttl_days: 14`; send each returned `invite_url` to one tester.
4. Reply-to address: `fredilly@article6.org`.

Until steps 1–2 are done, the public alpha remains open and invites cannot be
validated. Do not publish v0.1.1 to the Store as a closed alpha; Store users are
on the public path.

## Tester install

Send the v0.1.1 ZIP (`scoop-extension-0.1.1.zip`), the invite URL, and the tester
guide. Tester opens the invite URL, activates, unzips, loads the folder containing
`manifest.json`, and confirms version 0.1.1.

## Acceptance evidence to record

- One real invite activated from a non-founder browser.
- `/alpha/status` with that install → `required:true, active:true`.
- One Scoop succeeds; feedback writes; admin summary shows one hashed install.
- A second install without a token is rejected with `ALPHA_INVITE_REQUIRED`.
- Reply email arrives at `fredilly@article6.org`.
