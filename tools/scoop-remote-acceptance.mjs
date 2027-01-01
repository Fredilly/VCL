#!/usr/bin/env node
import assert from 'node:assert/strict';

const BASE = (process.env.SCOOP_API_BASE || 'https://api.vcl.article6.org').replace(/\/$/, '');
const stamp = Date.now();
const tempContentRef = `youtube:__scoop_accept_${stamp}`;
const tempCampaignId = `scoop-accept-${stamp}`;
const tempProductId = `accept-product-${stamp}`;
const qaSessionId = `accept-qa-session-${stamp}`;
const liveSessionId = `accept-live-session-${stamp}`;

let session = process.env.SCOOP_ADMIN_SESSION || '';

async function jsonFetch(path, init = {}) {
  const response = await fetch(`${BASE}${path}`, init);
  const text = await response.text();
  let payload = null;
  try { payload = text ? JSON.parse(text) : null; } catch { payload = { raw: text }; }
  if (!response.ok) {
    const message = payload?.error || payload?.reason || `HTTP ${response.status}`;
    throw new Error(`${path}: ${message}`);
  }
  return payload;
}

async function adminFetch(path, init = {}) {
  if (!session) throw new Error('SCOOP_ADMIN_SESSION or SCOOP_ADMIN_CREDENTIAL is required');
  return jsonFetch(path, {
    ...init,
    headers: { 'content-type': 'application/json', 'x-scoop-admin-session': session, ...(init.headers || {}) },
  });
}

async function loadSession() {
  if (session) return;
  const credential = process.env.SCOOP_ADMIN_CREDENTIAL;
  if (!credential) throw new Error('Set SCOOP_ADMIN_SESSION (preferred) or SCOOP_ADMIN_CREDENTIAL');
  const auth = await jsonFetch('/admin/auth', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ credential, label: 'Scoop remote acceptance' }),
  });
  if (!auth?.session_token) throw new Error('Admin authentication did not return a session');
  session = auth.session_token;
}

async function action(body) {
  return adminFetch('/admin/remote-config', { method: 'POST', body: JSON.stringify(body) });
}

async function getConfig() {
  return (await adminFetch('/admin/remote-config')).config;
}

async function products() {
  const payload = await jsonFetch(`/description-products?content_ref=${encodeURIComponent(tempContentRef)}`);
  return Array.isArray(payload?.products) ? payload.products : [];
}

async function eventCounts() {
  return (await adminFetch('/admin/campaign-report')).events || {};
}

function countEvents(events, eventType, qa) {
  const prefix = `${tempCampaignId}:${tempContentRef}:${tempProductId}:${eventType}:${qa ? 'qa' : 'live'}`;
  return events[prefix] ?? 0;
}

let original = null;
let finished = false;

try {
  await loadSession();
  original = await getConfig();
  assert.ok(original && typeof original === 'object', 'Could not read original remote config');
  const originalLoading = original.loading;
  assert.ok(Array.isArray(originalLoading?.loading_remarks), 'Original loading config is missing');

  console.log(`1/8 add temporary roster (${tempContentRef})`);
  await action({
    action: 'put_roster', content_ref: tempContentRef,
    products: [{
      id: tempProductId, title: 'Scoop acceptance product', brand: 'QA',
      price: '1.00', currency: 'USD', destination: 'https://example.com/scoop-acceptance/product',
      campaign_id: tempCampaignId, verified: false,
    }],
  });
  await action({ action: 'put_campaign', campaign_id: tempCampaignId, content_ref: tempContentRef, enabled: true, product_ids: [tempProductId] });
  assert.equal((await products()).length, 1, 'temporary roster did not resolve');

  console.log('2/8 update temporary product');
  await action({
    action: 'put_roster', content_ref: tempContentRef,
    products: [{
      id: tempProductId, title: 'Scoop acceptance product — updated', brand: 'QA',
      price: '2.00', currency: 'USD', destination: 'https://example.com/scoop-acceptance/product',
      campaign_id: tempCampaignId, verified: false,
    }],
  });
  const updated = await products();
  assert.equal(updated[0]?.id, tempProductId, 'stable product id changed');
  assert.equal(updated[0]?.title, 'Scoop acceptance product — updated');

  console.log('3/8 disable and re-enable campaign');
  await action({ action: 'disable_campaign', campaign_id: tempCampaignId });
  assert.equal((await products()).length, 0, 'disabled campaign still returned products');
  await action({ action: 'put_campaign', campaign_id: tempCampaignId, content_ref: tempContentRef, enabled: true, product_ids: [tempProductId] });
  assert.equal((await products()).length, 1, 're-enabled campaign did not return products');

  console.log('4/8 change and restore one loading remark');
  const changedRemarks = [...originalLoading.loading_remarks];
  const changedRemark = 'Scoop acceptance loading remark…';
  const originalRemark = changedRemarks[0];
  changedRemarks[0] = changedRemark;
  await action({
    action: 'set_loading', loading_remarks: changedRemarks,
    discovery_percent: originalLoading.discovery_percent, rotation_ms: originalLoading.rotation_ms,
  });
  const changedStatus = await jsonFetch('/alpha/status');
  assert.equal(changedStatus?.ui_config?.loading_remarks?.[0], changedRemark, 'loading remark did not update');
  assert.equal(changedStatus?.ui_config?.loading_remarks?.length, originalLoading.loading_remarks.length);
  await action({
    action: 'set_loading', loading_remarks: originalLoading.loading_remarks,
    discovery_percent: originalLoading.discovery_percent, rotation_ms: originalLoading.rotation_ms,
  });
  const restoredStatus = await jsonFetch('/alpha/status');
  assert.equal(restoredStatus?.ui_config?.loading_remarks?.[0], originalRemark, 'loading remark did not restore');

  console.log('5/8 send QA/live session and click events');
  const before = await eventCounts();
  for (const [sessionId, qa] of [[qaSessionId, true], [qaSessionId, true], [liveSessionId, false]]) {
    await jsonFetch('/campaign-event', {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        campaign_id: tempCampaignId, video_id: tempContentRef, product_id: tempProductId,
        event_type: 'session', session_id: sessionId, qa,
      }),
    });
  }
  await jsonFetch('/campaign-event', {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      campaign_id: tempCampaignId, video_id: tempContentRef, product_id: tempProductId,
      event_type: 'outbound_click', session_id: qaSessionId, qa: true,
    }),
  });
  const after = await eventCounts();
  const delta = (type, qa) => countEvents(after, type, qa) - countEvents(before, type, qa);
  assert.equal(delta('session', true), 1, 'duplicate QA sessions were not deduplicated');
  assert.equal(delta('session', false), 1, 'live session was mixed with QA');
  assert.equal(delta('outbound_click', true), 1, 'QA outbound click did not reconcile');

  console.log('6/8 remove temporary roster');
  await action({ action: 'remove_roster', content_ref: tempContentRef });
  assert.equal((await products()).length, 0, 'temporary roster still returned products');

  console.log('7/8 verify original configuration restoration');
  finished = true;
  console.log('PASS: temporary roster, campaign, loading remark and tracking acceptance passed');
} catch (error) {
  console.error(`FAIL: ${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 1;
} finally {
  if (original) {
    try {
      await action({ action: 'put_config', config: original });
      const restored = await getConfig();
      assert.deepEqual(restored?.rosters, original.rosters, 'roster configuration was not restored');
      assert.deepEqual(restored?.campaigns, original.campaigns, 'campaign configuration was not restored');
      assert.deepEqual(restored?.loading, original.loading, 'loading configuration was not restored');
      console.log('8/8 original configuration restored');
    } catch (error) {
      console.error(`RESTORE FAILED: ${error instanceof Error ? error.message : String(error)}`);
      process.exitCode = 1;
    }
  }
}
