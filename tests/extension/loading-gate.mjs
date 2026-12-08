import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { chromium } from 'playwright-core';

const VIDEO = 'data:video/webm;base64,' + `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`;
const DESCRIPTION = {
  category: 'jackets', subcategory: 'jackets', brand_candidate: 'Test Brand',
  model_candidate: 'Test Product', color: 'black', material: 'wool',
  style_attributes: ['test attribute'], search_terms: ['test product'],
  visible_text: [], logos_markings: [], distinctive_features: [],
  shape_silhouette: [], confidence: 0.9, identity_confidence: 0.9,
};
const APPROVED_CONFIG = JSON.parse(fs.readFileSync(path.resolve('apps/api/src/ui-config.json'), 'utf8'));
const APPROVED_COMMENTS = new Set(APPROVED_CONFIG.loading_remarks);
const PRODUCT = {
  id: 'test-product', title: 'Test Product', brand: 'Test Brand', model: 'TEST-1',
  category: 'jackets', image_reference: null, provenance: 'creator_verified',
  destination: 'https://example.test/product', price: '100.00', currency: 'USD',
  result_class: 'SIMILAR', relationship: 'SIMILAR', verification_status: 'metadata_only',
};

function chromePath() {
  const candidates = [process.env.CHROME_BIN, process.env.CHROME_PATH,
    '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium',
    '/usr/bin/chromium-browser', '/home/hermes/.hermes/tools/chromium-1248/chrome-linux64/chrome'];
  return candidates.find((candidate) => candidate && fs.existsSync(candidate));
}

function wait(ms) { return new Promise((resolve) => setTimeout(resolve, ms)); }

function server() {
  const html = `<!doctype html><meta charset="utf-8"><title>Loading gate</title>
  <style>html,body{margin:0;background:#111}video{display:block;width:640px;height:480px;margin:60px auto}</style>
  <video id="v" src="${VIDEO}" autoplay muted loop playsinline></video>`;
  return new Promise((resolve) => {
    const s = http.createServer((req, res) => { res.setHeader('content-type', 'text/html'); res.end(html); });
    s.listen(0, '127.0.0.1', () => resolve({ server: s, url: `http://127.0.0.1:${s.address().port}/` }));
  });
}

async function mockWorker(worker, delayMs, uiConfig) {
  await worker.evaluate(async ({ description, product, delayMs, uiConfig }) => {
    globalThis.__vclGate = { mode: 'success' };
    if (!globalThis.__vclOriginalFetch) globalThis.__vclOriginalFetch = globalThis.fetch;
    const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
    const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
    globalThis.fetch = async (input, init) => {
      const url = typeof input === 'string' ? input : input.url;
      if (url.endsWith('/alpha/status')) return json({ required: false, active: true, ui_config: uiConfig });
      if (url.endsWith('/locate-selection')) return json({ error: 'no localization in gate' }, 400);
      if (url.endsWith('/analyze-selection')) {
        if (globalThis.__vclGate.mode === 'error') return json({ error: 'gate failure' }, 500);
        await sleep(delayMs);
        return json(description);
      }
      if (url.endsWith('/resolve-products')) {
        await sleep(400);
        return json({ query: { query: 'Test Product', category: 'jackets', subcategory: 'jackets', brand: 'Test Brand', model: 'TEST-1', attributes: [] }, products: [product], state: 'RESULTS', providers_used: ['test'], latency_ms: 400 });
      }
      return globalThis.__vclOriginalFetch(input, init);
    };
  }, { description: DESCRIPTION, product: PRODUCT, delayMs, uiConfig });
}

async function toggle(page, worker) {
  if (worker) {
    await worker.evaluate(async () => {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      await chrome.tabs.sendMessage(tab.id, { type: 'VCL_TOGGLE_OVERLAY' });
    });
  } else {
    await page.evaluate(() => window.dispatchEvent(new Event('vcl-test-toggle')));
  }
  await page.waitForSelector('#vcl-overlay-root', { timeout: 3000 });
}

async function openSearch(page, worker) {
  await toggle(page, worker);
  await page.mouse.click(450, 300);
  await page.waitForSelector('#vcl-capture-result', { timeout: 3000 });
  await page.getByRole('button', { name: 'Search' }).click();
}

async function run() {
  const binary = chromePath();
  if (!binary) throw new Error('No Chrome/Chromium binary found; set CHROME_BIN. A skipped gate is not a pass.');
  console.log('Chrome binary:', binary, process.env.VCL_HEADFUL === 'true' ? '(headful)' : '(headless)');
  const { server: s, url } = await server();
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'vcl-loading-gate-'));
  const extension = path.resolve(process.env.VCL_EXTENSION_PATH || 'apps/extension/.output/chrome-mv3');
  if (!fs.existsSync(path.join(extension, 'manifest.json'))) throw new Error(`Packaged extension missing: ${extension}`);
  const headful = process.env.VCL_HEADFUL === 'true';
  const context = await chromium.launchPersistentContext(profile, {
    headless: !headful,
    executablePath: binary,
    ignoreDefaultArgs: ['--disable-extensions'],
    viewport: { width: 900, height: 700 },
    args: [...(headful ? [] : ['--headless=new']), '--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage', `--disable-extensions-except=${extension}`, `--load-extension=${extension}`],
    env: { ...process.env, ...(fs.existsSync('/home/hermes/opt/chromelibs/usr/lib/x86_64-linux-gnu') ? { LD_LIBRARY_PATH: '/home/hermes/opt/chromelibs/usr/lib/x86_64-linux-gnu' } : {}) },
  });
  try {
    const page = await context.newPage();
    await page.goto(url);
    await page.waitForFunction(() => {
      const video = document.querySelector('video');
      return video && video.readyState >= 2 && video.videoWidth > 0;
    });
    let worker = context.serviceWorkers()[0] ?? null;
    if (!worker) {
      await page.waitForSelector('html[data-vcl-test-ready="true"]', { timeout: 3000 });
      await page.evaluate(() => window.dispatchEvent(new Event('vcl-test-toggle')));
      worker = context.serviceWorkers()[0] ?? await context.waitForEvent('serviceworker', { timeout: 5000 }).catch(() => null);
      // The hook leaves the overlay open; close it before the normal open.
      await page.evaluate(() => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })));
    }
    if (!worker) throw new Error('Packaged extension did not start a service worker');
    await mockWorker(worker, 7000, APPROVED_CONFIG);
    await openSearch(page, worker);
    const title = page.locator('#vcl-capture-result > div').first();
    await wait(150);
    assert.equal((await title.textContent())?.trim(), 'Searching…', 'initial loading text must be visible');
    assert.equal(await page.locator('[data-vcl-scan-line]').count(), 1, 'scanner must exist while pending');
    await wait(2950);
    const first = (await title.textContent())?.trim();
    assert.ok(first && first !== 'Searching…', 'first approved comment must rotate in');
    assert.ok(APPROVED_COMMENTS.has(first), `first comment is not in the approved bank: ${first}`);
    await wait(2950);
    const second = (await title.textContent())?.trim();
    assert.ok(second && second !== first, 'at least two distinct comments must rotate');
    assert.ok(APPROVED_COMMENTS.has(second), `second comment is not in the approved bank: ${second}`);
    await page.waitForFunction(() => document.querySelector('#vcl-capture-result > div')?.textContent?.trim() === 'Scoop results', null, { timeout: 5000 });
    assert.equal(await page.locator('[data-vcl-scan-line]').count(), 0, 'scanner must be removed on success');
    await wait(3200);
    assert.equal((await title.textContent())?.trim(), 'Scoop results', 'timer must stop after success');
    await page.getByRole('button', { name: 'Close' }).click();
    assert.equal(await page.locator('#vcl-capture-result').count(), 0, 'success close must remove the panel');

    await openSearch(page, worker);
    await wait(900);
    await page.getByRole('button', { name: 'Close' }).click();
    await wait(3200);
    assert.equal(await page.locator('#vcl-capture-result').count(), 0, 'cancel must clean up the pending panel');

    await worker.evaluate(() => { globalThis.__vclGate.mode = 'error'; });
    await openSearch(page, worker);
    await page.waitForFunction(() => document.querySelector('#vcl-capture-result > div')?.textContent?.includes('couldn’t finish'), null, { timeout: 5000 });
    const errorText = (await title.textContent())?.trim();
    await wait(3200);
    assert.equal((await title.textContent())?.trim(), errorText, 'error state must not be overwritten by a stale timer');
    await page.getByRole('button', { name: 'Close' }).click();
    assert.equal(await page.locator('#vcl-capture-result').count(), 0, 'error close must remove the panel');

    await worker.evaluate(() => { globalThis.__vclGate.mode = 'success'; });
    await openSearch(page, worker);
    assert.equal(await page.locator('#vcl-capture-result').count(), 1, 'reinvoke must create one panel');
    await page.getByRole('button', { name: 'Close' }).click();

    console.log('PASS extension loading gate: initial copy, two rotating comments, scanner, success/cancel/error cleanup, reinvoke');
  } catch (error) {
    console.error('FAIL extension loading gate:', error instanceof Error ? error.message : error);
    process.exitCode = 1;
  } finally {
    await context.close();
    s.close();
    fs.rmSync(profile, { recursive: true, force: true });
  }
}

await run();
