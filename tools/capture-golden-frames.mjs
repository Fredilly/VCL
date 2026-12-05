#!/usr/bin/env node
/**
 * Local Golden frame capture. Runs on the founder's machine, uses a real
 * signed-in Chrome session, and never exports or reads cookies.
 *
 *   node tools/capture-golden-frames.mjs --login     # sign in to YouTube once
 *   node tools/capture-golden-frames.mjs             # capture the five cases
 *   node tools/capture-golden-frames.mjs --case golden-002-casio-f91w
 *
 * A dedicated Chrome profile is kept in .golden-chrome/ (git-ignored). Quit any
 * running Chrome first, or pass --chrome <path> to a Chromium binary.
 */
import { spawn } from 'node:child_process';
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, existsSync, statSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const cases = JSON.parse(readFileSync(join(root, 'tests/golden/cases.json'), 'utf8')).cases;
const framesDir = join(root, 'tests/golden/frames');
const profileDir = join(root, '.golden-chrome');
const args = process.argv.slice(2);
const login = args.includes('--login');
const caseFilter = args.includes('--case') ? args[args.indexOf('--case') + 1] : null;
const chromeArg = args.includes('--chrome') ? args[args.indexOf('--chrome') + 1] : null;

function findChrome() {
  const candidates = [
    chromeArg,
    process.env.CHROME_PATH,
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Chromium.app/Contents/MacOS/Chromium',
    '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser',
  ].filter(Boolean);
  return candidates.find((path) => existsSync(path));
}

function timestampOf(url) {
  const parsed = new URL(url);
  const value = Number(parsed.searchParams.get('t') ?? '0');
  return Number.isFinite(value) ? value : 0;
}

async function waitFor(url, predicate, timeoutMs = 30000) {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    try { const value = await predicate(); if (value) return value; } catch {}
    await new Promise((done) => setTimeout(done, 400));
  }
  throw new Error(`Timed out waiting for ${url}`);
}

class Cdp {
  constructor(ws) { this.ws = ws; this.id = 0; this.pending = new Map(); this.events = new Map(); }
  static async connect(wsUrl) {
    const ws = new WebSocket(wsUrl);
    await new Promise((done, fail) => { ws.onopen = done; ws.onerror = () => fail(new Error('CDP socket failed')); });
    const client = new Cdp(ws);
    ws.onmessage = (message) => {
      const data = JSON.parse(message.data);
      if (data.id && client.pending.has(data.id)) { client.pending.get(data.id)(data); client.pending.delete(data.id); }
      else if (data.method && client.events.has(data.method)) client.events.get(data.method).forEach((fn) => fn(data.params));
    };
    return client;
  }
  send(method, params = {}) {
    const id = ++this.id;
    this.ws.send(JSON.stringify({ id, method, params }));
    return new Promise((done, fail) => {
      this.pending.set(id, (message) => message.error ? fail(new Error(message.error.message)) : done(message.result));
      setTimeout(() => { if (this.pending.delete(id)) fail(new Error(`${method} timed out`)); }, 30000);
    });
  }
  once(method) { return new Promise((done) => { const fn = (params) => { this.events.get(method)?.delete(fn); done(params); }; const set = this.events.get(method) ?? new Set(); set.add(fn); this.events.set(method, set); }); }
  close() { try { this.ws.close(); } catch {} }
}

async function capture(chrome, testCase) {
  const port = 9300 + Math.floor(Math.random() * 400);
  const profile = profileDir; // the sign-in profile; capture must reuse it
  const child = spawn(chrome, [
    `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, '--no-first-run',
    '--no-default-browser-check', '--disable-background-networking', '--window-size=1280,800',
    ...(login ? [] : ['--headless=new']), 'about:blank',
  ], { stdio: 'ignore', detached: false });

  try {
    const page = await waitFor(`http://127.0.0.1:${port}/json/version`, async () => {
      const version = await fetch(`http://127.0.0.1:${port}/json/version`).then((r) => r.json());
      return version?.webSocketDebuggerUrl ? version : null;
    }, 20000);
    const browser = await Cdp.connect(page.webSocketDebuggerUrl);
    const targets = await fetch(`http://127.0.0.1:${port}/json/list`).then((r) => r.json());
    const target = targets.find((entry) => entry.type === 'page');
    const tab = await Cdp.connect(target.webSocketDebuggerUrl);
    await tab.send('Page.enable');
    await tab.send('Runtime.enable');
    const loaded = tab.once('Page.loadEventFired');
    await tab.send('Page.navigate', { url: `https://www.youtube.com/watch?v=${new URL(testCase.url_at_time).pathname.split('/').pop()}` });
    await loaded;

    if (login) {
      console.log('Sign in to YouTube in the opened Chrome window, then close it. Re-run without --login to capture.');
      await new Promise((done) => child.on('exit', done));
      return null;
    }

    const seconds = timestampOf(testCase.url_at_time);
    await tab.send('Runtime.evaluate', {
      expression: `(() => { const v = document.querySelector('video'); if (!v) return 'no-video'; v.pause(); v.currentTime = ${seconds}; return 'seeked'; })()`,
      returnByValue: true,
    });
    await new Promise((done) => setTimeout(done, 1500));
    await tab.send('Runtime.evaluate', {
      expression: `(() => { const style = document.createElement('style'); style.textContent = '.ytp-chrome-bottom,.ytp-chrome-top,.ytp-gradient-top,.ytp-gradient-bottom{display:none!important}'; document.head.appendChild(style); const v = document.querySelector('video'); v.pause(); document.querySelectorAll('video').forEach((el) => el.pause()); return v ? v.currentTime : null; })()`,
      returnByValue: true,
    });
    await new Promise((done) => setTimeout(done, 400));
    const rect = await tab.send('Runtime.evaluate', {
      expression: `(() => { const v = document.querySelector('video'); if (!v) return null; const r = v.getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height }; })()`,
      returnByValue: true,
    });
    if (!rect?.result?.value) throw new Error('No video element on the page (bot wall or unsupported page).');
    const box = rect.result.value;
    const shot = await tab.send('Page.captureScreenshot', {
      format: 'jpeg', quality: 92,
      clip: { x: box.x, y: box.y, width: box.width, height: box.height, scale: 1 },
    });
    const out = join(framesDir, `${testCase.id}.jpg`);
    mkdirSync(framesDir, { recursive: true });
    writeFileSync(out, Buffer.from(shot.data, 'base64'));
    if (statSync(out).size < 4096) throw new Error(`Screenshot too small: ${out}`);
    console.log(`captured ${testCase.id} at ${seconds}s -> ${out}`);
    tab.close(); browser.close();
    return out;
  } finally {
    if (!login) child.kill('SIGTERM');
  }
}

const chrome = findChrome();
if (!chrome) {
  console.error('Chrome/Chromium not found. Pass --chrome <path>.');
  process.exit(1);
}
const selected = cases.filter((testCase) => !caseFilter || testCase.id === caseFilter);
for (const testCase of selected) await capture(chrome, testCase);
if (!login) console.log('Now run: node tools/golden-fixtures.mjs --write-manifest');
