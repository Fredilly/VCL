type DurableObjectStubLike = { fetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> };
export type DurableObjectNamespaceLike = {
  idFromName(name: string): unknown;
  get(id: unknown): DurableObjectStubLike;
};

export type AlphaAccessEnv = {
  ALPHA_INVITE_REQUIRED?: string;
  ALPHA_INVITE_SECRET?: string;
  ALPHA_ATTRIBUTION_SECRET?: string;
  ALPHA_ACCESS_LEDGER?: DurableObjectNamespaceLike;
};

type InvitePayload = {
  invite_id: string;
  expires_at: number;
  max_installs: number;
};

function b64url(bytes: Uint8Array): string {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function fromB64url(value: string): Uint8Array {
  const padded = value.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((value.length + 3) % 4);
  const binary = atob(padded);
  return Uint8Array.from(binary, (char) => char.charCodeAt(0));
}

async function hmac(secret: string, value: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(value));
  return b64url(new Uint8Array(sig));
}

function inviteSecret(env: AlphaAccessEnv): string | null {
  return env.ALPHA_INVITE_SECRET || env.ALPHA_ATTRIBUTION_SECRET || null;
}

export function alphaInviteRequired(env: AlphaAccessEnv): boolean {
  return env.ALPHA_INVITE_REQUIRED === 'true';
}

export async function createAlphaInvite(
  env: AlphaAccessEnv,
  inviteId: string,
  ttlDays = 7,
  maxInstalls = 2,
): Promise<{ token: string; expires_at: number; max_installs: number }> {
  const secret = inviteSecret(env);
  if (!secret) throw new Error('Alpha invite signing is not configured');
  const cleanId = inviteId.trim().replace(/[^a-zA-Z0-9._-]/g, '').slice(0, 80);
  if (!cleanId) throw new Error('Invalid invite id');
  const expires_at = Math.floor(Date.now() / 1000) + Math.max(1, Math.min(30, ttlDays)) * 86400;
  const safeMax = Math.max(1, Math.min(3, maxInstalls));
  const payload: InvitePayload = { invite_id: cleanId, expires_at, max_installs: safeMax };
  const encoded = b64url(new TextEncoder().encode(JSON.stringify(payload)));
  const signature = await hmac(secret, encoded);
  return { token: `v1.${encoded}.${signature}`, expires_at, max_installs: safeMax };
}

export async function verifyAlphaInvite(env: AlphaAccessEnv, token: string): Promise<InvitePayload | null> {
  const secret = inviteSecret(env);
  if (!secret || !token.startsWith('v1.')) return null;
  const [, encoded, signature] = token.split('.');
  if (!encoded || !signature) return null;
  const expected = await hmac(secret, encoded);
  const a = new TextEncoder().encode(signature);
  const b = new TextEncoder().encode(expected);
  if (a.length !== b.length) return null;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  if (diff !== 0) return null;
  try {
    const payload = JSON.parse(new TextDecoder().decode(fromB64url(encoded))) as InvitePayload;
    if (!payload.invite_id || !Number.isFinite(payload.expires_at) || !Number.isFinite(payload.max_installs)) return null;
    if (payload.expires_at <= Math.floor(Date.now() / 1000)) return null;
    return payload;
  } catch {
    return null;
  }
}

function ledger(env: AlphaAccessEnv): DurableObjectStubLike | null {
  if (!env.ALPHA_ACCESS_LEDGER) return null;
  return env.ALPHA_ACCESS_LEDGER.get(env.ALPHA_ACCESS_LEDGER.idFromName('alpha-access-v1'));
}

async function ledgerPost<T>(env: AlphaAccessEnv, path: string, body: unknown): Promise<T | null> {
  const stub = ledger(env);
  if (!stub) return null;
  const response = await stub.fetch(`https://alpha-access${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!response.ok) return null;
  return await response.json() as T;
}

export async function activateAlphaInvite(
  env: AlphaAccessEnv,
  token: string,
  installId: string,
): Promise<{ accepted: boolean; invite_id?: string; expires_at?: number }> {
  const payload = await verifyAlphaInvite(env, token);
  if (!payload || !/^[a-f0-9-]{36}$/i.test(installId)) return { accepted: false };
  if (!env.ALPHA_ACCESS_LEDGER) return { accepted: true, invite_id: payload.invite_id, expires_at: payload.expires_at };
  const result = await ledgerPost<{ accepted: boolean }>(env, '/activate', {
    invite_id: payload.invite_id,
    install_id: installId,
    expires_at: payload.expires_at,
    max_installs: payload.max_installs,
  });
  return result?.accepted ? { accepted: true, invite_id: payload.invite_id, expires_at: payload.expires_at } : { accepted: false };
}

export async function authorizeAlphaRequest(env: AlphaAccessEnv, request: Request): Promise<boolean> {
  if (!alphaInviteRequired(env)) return true;
  const token = request.headers.get('x-scoop-alpha-token') ?? '';
  const installId = request.headers.get('x-scoop-install-id') ?? '';
  const payload = await verifyAlphaInvite(env, token);
  if (!payload || !/^[a-f0-9-]{36}$/i.test(installId)) return false;
  if (!env.ALPHA_ACCESS_LEDGER) return true;
  const result = await ledgerPost<{ authorized: boolean }>(env, '/authorize', {
    invite_id: payload.invite_id,
    install_id: installId,
    expires_at: payload.expires_at,
  });
  return Boolean(result?.authorized);
}

export type UsageLimits = {
  enabled: boolean;
  daily_search_limit: number;
  rate_limit_per_minute: number;
  daily_inference_budget_usd: number;
  overrides: Record<string, number>;
};

export function validUsageLimits(value: unknown): value is UsageLimits {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const v = value as UsageLimits;
  const count = (n: number) => Number.isInteger(n) && n >= 1 && n <= 10000;
  return Object.keys(v).length === 5 && typeof v.enabled === 'boolean' &&
    count(v.daily_search_limit) && count(v.rate_limit_per_minute) &&
    Number.isFinite(v.daily_inference_budget_usd) && v.daily_inference_budget_usd >= 0 &&
    v.daily_inference_budget_usd <= 100 && !!v.overrides && typeof v.overrides === 'object' &&
    !Array.isArray(v.overrides) && Object.keys(v.overrides).length <= 100 &&
    Object.entries(v.overrides).every(([id, n]) => /^[a-f0-9-]{36}$/.test(id) && count(n));
}

export function usageLimits(env: AlphaAccessEnv, limits?: UsageLimits) {
  return ledgerPost<{ limits: UsageLimits | null }>(env, '/usage/config', limits ? { limits } : {});
}

export async function startAlphaScoop(env: AlphaAccessEnv, input: { installId: string; eventId: string; day: string; limit?: number; maxCostUsd?: number; budgetUsd?: number; lifetimeBudgetUsd?: number }): Promise<{ allowed: boolean; reason?: string; remaining?: number; budget_remaining?: number }> {
  if (!env.ALPHA_ACCESS_LEDGER) return { allowed: true };
  const result = await ledgerPost<{ allowed: boolean; reason?: string; remaining?: number; budget_remaining?: number }>(env, '/scoop/start', {
    install_id: input.installId, event_id: input.eventId, day: input.day,
    limit: input.limit ?? 3, max_cost_usd: input.maxCostUsd ?? 0.12, budget_usd: input.budgetUsd ?? 0.5, lifetime_budget_usd: input.lifetimeBudgetUsd ?? 1.0,
  });
  return result ?? { allowed: false, reason: 'alpha_ledger_unavailable' };
}

export async function finishAlphaScoop(env: AlphaAccessEnv, input: { installId: string; eventId: string; day: string; actualCostUsd: number }): Promise<boolean> {
  if (!env.ALPHA_ACCESS_LEDGER) return true;
  const result = await ledgerPost<{ accepted: boolean }>(env, '/scoop/finish', {
    install_id: input.installId, event_id: input.eventId, day: input.day, actual_cost_usd: input.actualCostUsd,
  });
  return Boolean(result?.accepted);
}

export class AlphaAccessLedger {
  private readonly sql: { exec(query: string, ...bindings: unknown[]): Iterable<Record<string, unknown>> & { toArray?: () => Record<string, unknown>[] } };

  constructor(ctx: { storage: { sql: AlphaAccessLedger['sql'] } }) {
    this.sql = ctx.storage.sql;
    this.sql.exec(`
      CREATE TABLE IF NOT EXISTS alpha_install (
        invite_id TEXT NOT NULL,
        install_id TEXT NOT NULL,
        expires_at INTEGER NOT NULL,
        created_at TEXT NOT NULL,
        PRIMARY KEY (invite_id, install_id)
      );
      CREATE INDEX IF NOT EXISTS idx_alpha_invite ON alpha_install(invite_id);
      CREATE TABLE IF NOT EXISTS alpha_scoop (
        event_id TEXT PRIMARY KEY,
        install_id TEXT NOT NULL,
        day TEXT NOT NULL,
        reserved_usd REAL NOT NULL,
        actual_usd REAL,
        status TEXT NOT NULL,
        created_at TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_alpha_scoop_day ON alpha_scoop(install_id, day);
      CREATE TABLE IF NOT EXISTS usage_policy (id INTEGER PRIMARY KEY, settings TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS alpha_budget (
        day TEXT PRIMARY KEY,
        reserved_usd REAL NOT NULL,
        spent_usd REAL NOT NULL
      );
    `);
  }

  private rows(query: string, ...bindings: unknown[]): Record<string, unknown>[] {
    const cursor = this.sql.exec(query, ...bindings);
    return typeof cursor.toArray === 'function' ? cursor.toArray() : Array.from(cursor);
  }

  /** A request that never reached its settle call must not reserve budget forever.
   * In-flight work is bounded by the provider timeouts; 15 minutes is well above
   * every measured path. Reconcile before every new reservation so a crashed
   * locate/analyze cannot starve the next Scoop. */
  private releaseStaleReservations(now = Date.now()): void {
    const cutoff = new Date(now - 15 * 60 * 1000).toISOString();
    const stale = this.rows(
      "SELECT event_id, day, reserved_usd FROM alpha_scoop WHERE status = 'reserved' AND created_at < ? LIMIT 100",
      cutoff,
    );
    for (const row of stale) {
      const reserved = Math.max(0, Number(row.reserved_usd) || 0);
      this.sql.exec("UPDATE alpha_scoop SET status = 'abandoned', actual_usd = 0 WHERE event_id = ?", String(row.event_id));
      if (reserved > 0) {
        this.sql.exec('UPDATE alpha_budget SET reserved_usd = MAX(0, reserved_usd - ?) WHERE day = ?', reserved, String(row.day));
        this.sql.exec('UPDATE alpha_budget SET reserved_usd = MAX(0, reserved_usd - ?) WHERE day = ?', reserved, '__lifetime__');
      }
    }
  }

  async fetch(request: Request): Promise<Response> {
    if (request.method !== 'POST') return Response.json({ error: 'Not found' }, { status: 404 });
    const path = new URL(request.url).pathname;
    const body = await request.json() as Record<string, unknown>;
    const installId = typeof body.install_id === 'string' ? body.install_id : '';
    const policy = (): UsageLimits | null => {
      const row = this.rows('SELECT settings FROM usage_policy WHERE id = 1')[0];
      return row ? JSON.parse(String(row.settings)) : null;
    };
    if (path === '/usage/config') {
      if ('limits' in body) {
        if (!validUsageLimits(body.limits)) return Response.json({ error: 'Invalid limits' }, { status: 400 });
        this.sql.exec('INSERT OR REPLACE INTO usage_policy(id, settings) VALUES (1, ?)', JSON.stringify(body.limits));
      }
      return Response.json({ limits: policy() });
    }
    if (path === '/scoop/start' || path === '/scoop/finish') {
      if (!/^[a-f0-9-]{36}$/i.test(installId)) return Response.json({ allowed: false, reason: 'invalid_install' }, { status: 400 });
      const eventId = typeof body.event_id === 'string' ? body.event_id.slice(0, 120) : '';
      const day = typeof body.day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.day) ? body.day : '';
      if (!eventId || !day) return Response.json({ allowed: false, reason: 'invalid_request' }, { status: 400 });
      if (path === '/scoop/start') {
        this.releaseStaleReservations();
        const settings = policy();
        const active = settings?.enabled ? settings : null;
        const limit = active ? (active.overrides[installId] ?? active.daily_search_limit)
          : Math.max(1, Math.min(20, Number(body.limit) || 3));
        const maxCost = Math.max(0, Math.min(1, Number(body.max_cost_usd) || 0.12));
        const existing = this.rows('SELECT status, install_id, day FROM alpha_scoop WHERE event_id = ? LIMIT 1', eventId)[0];
        if (existing && (existing.install_id !== installId || existing.day !== day)) {
          return Response.json({ allowed: false, reason: 'invalid_event' });
        }
        if (existing) return Response.json({ allowed: true, duplicate: true });
        const used = Number(this.rows("SELECT COUNT(*) AS count FROM alpha_scoop WHERE install_id = ? AND day = ? AND status != 'abandoned' AND reserved_usd >= 0.02", installId, day)[0]?.count ?? 0);
        if (used >= limit) return Response.json({ allowed: false, reason: 'daily_scoop_limit', remaining: 0 });
        if (active) {
          // Count admitted full searches. Locate previews do not consume a search.
          const since = new Date(Date.now() - 60000).toISOString();
          const recent = this.rows("SELECT COUNT(*) AS count FROM alpha_scoop WHERE install_id = ? AND day = ? AND status != 'abandoned' AND reserved_usd >= 0.02 AND created_at > ?", installId, day, since)[0];
          if (Number(recent?.count ?? 0) >= active.rate_limit_per_minute) {
            return Response.json({ allowed: false, reason: 'search_rate_limit' });
          }
        }
        const budget = this.rows('SELECT reserved_usd, spent_usd FROM alpha_budget WHERE day = ? LIMIT 1', day)[0];
        const reserved = Number(budget?.reserved_usd ?? 0);
        const spent = Number(budget?.spent_usd ?? 0);
        const budgetLimit = Math.max(0, Math.min(active?.daily_inference_budget_usd ?? 100, Number(body.budget_usd) || 0.5));
        if (spent + reserved + maxCost > budgetLimit) return Response.json({ allowed: false, reason: 'pilot_budget_exhausted', remaining: Math.max(0, budgetLimit - spent - reserved) });
        const lifetimeBudget = Math.max(0, Math.min(100, Number(body.lifetime_budget_usd) || 1.0));
        const lifetime = this.rows('SELECT reserved_usd, spent_usd FROM alpha_budget WHERE day = ? LIMIT 1', '__lifetime__')[0];
        const lifetimeReserved = Number(lifetime?.reserved_usd ?? 0);
        const lifetimeSpent = Number(lifetime?.spent_usd ?? 0);
        if (lifetimeSpent + lifetimeReserved + maxCost > lifetimeBudget) {
          return Response.json({ allowed: false, reason: 'lifetime_budget_exhausted', remaining: Math.max(0, lifetimeBudget - lifetimeSpent - lifetimeReserved) });
        }
        this.sql.exec('INSERT INTO alpha_scoop (event_id, install_id, day, reserved_usd, status, created_at) VALUES (?, ?, ?, ?, ?, ?)', eventId, installId, day, maxCost, 'reserved', new Date().toISOString());
        if (budget) this.sql.exec('UPDATE alpha_budget SET reserved_usd = reserved_usd + ? WHERE day = ?', maxCost, day);
        else this.sql.exec('INSERT INTO alpha_budget (day, reserved_usd, spent_usd) VALUES (?, ?, 0)', day, maxCost);
        if (lifetime) this.sql.exec('UPDATE alpha_budget SET reserved_usd = reserved_usd + ? WHERE day = ?', maxCost, '__lifetime__');
        else this.sql.exec('INSERT INTO alpha_budget (day, reserved_usd, spent_usd) VALUES (?, ?, 0)', '__lifetime__', maxCost);
        return Response.json({ allowed: true, remaining: Math.max(0, limit - used - 1), budget_remaining: Math.max(0, budgetLimit - spent - reserved - maxCost) });
      }
      const row = this.rows('SELECT reserved_usd, actual_usd, status FROM alpha_scoop WHERE event_id = ? AND install_id = ? LIMIT 1', eventId, installId)[0];
      if (!row) return Response.json({ accepted: false, reason: 'unknown_scoop' });
      if (row.status === 'done') return Response.json({ accepted: true, duplicate: true });
      const reservedCost = Number(row.reserved_usd ?? 0);
      const actual = Math.max(0, Math.min(reservedCost, Number(body.actual_cost_usd) || 0));
      this.sql.exec('UPDATE alpha_scoop SET actual_usd = ?, status = ? WHERE event_id = ?', actual, 'done', eventId);
      this.sql.exec('UPDATE alpha_budget SET reserved_usd = MAX(0, reserved_usd - ?), spent_usd = spent_usd + ? WHERE day = ?', reservedCost, actual, day);
      this.sql.exec('UPDATE alpha_budget SET reserved_usd = MAX(0, reserved_usd - ?), spent_usd = spent_usd + ? WHERE day = ?', reservedCost, actual, '__lifetime__');
      return Response.json({ accepted: true, actual_cost_usd: actual });
    }
    const inviteId = typeof body.invite_id === 'string' ? body.invite_id.slice(0, 80) : '';
    const expiresAt = Number(body.expires_at);
    if (!inviteId || !/^[a-f0-9-]{36}$/i.test(installId) || !Number.isFinite(expiresAt)) {
      return Response.json({ accepted: false, authorized: false }, { status: 400 });
    }
    if (expiresAt <= Math.floor(Date.now() / 1000)) {
      return Response.json({ accepted: false, authorized: false });
    }

    if (path === '/activate') {
      const maxInstalls = Math.max(1, Math.min(3, Number(body.max_installs) || 1));
      const existing = this.rows('SELECT 1 AS present FROM alpha_install WHERE invite_id = ? AND install_id = ? LIMIT 1', inviteId, installId);
      if (existing.length) return Response.json({ accepted: true });
      const count = this.rows('SELECT COUNT(*) AS count FROM alpha_install WHERE invite_id = ?', inviteId)[0];
      if (Number(count?.count ?? 0) >= maxInstalls) return Response.json({ accepted: false });
      this.sql.exec(
        'INSERT INTO alpha_install (invite_id, install_id, expires_at, created_at) VALUES (?, ?, ?, ?)',
        inviteId, installId, expiresAt, new Date().toISOString(),
      );
      return Response.json({ accepted: true });
    }

    if (path === '/authorize') {
      const found = this.rows(
        'SELECT expires_at FROM alpha_install WHERE invite_id = ? AND install_id = ? LIMIT 1',
        inviteId, installId,
      )[0];
      return Response.json({ authorized: Boolean(found && Number(found.expires_at) > Math.floor(Date.now() / 1000)) });
    }

    return Response.json({ error: 'Not found' }, { status: 404 });
  }
}
