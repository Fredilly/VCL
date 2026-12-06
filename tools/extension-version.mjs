#!/usr/bin/env node
/**
 * One version source for the extension. Refuses a version that is not greater
 * than package.json or already used by a git tag, so releases cannot collide.
 *
 *   node tools/extension-version.mjs --bump patch
 *   node tools/extension-version.mjs --set 0.1.1
 */
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const pkgPath = join(root, 'apps/extension/package.json');
const pkg = JSON.parse(readFileSync(pkgPath, 'utf8'));
const parse = (value) => {
  const m = /^(\d+)\.(\d+)\.(\d+)$/.exec(String(value));
  return m ? m.slice(1).map(Number) : null;
};
const cmp = (a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2];
const current = parse(pkg.version);
if (!current) throw new Error(`Invalid current version: ${pkg.version}`);

const args = process.argv.slice(2);
let target;
if (args[0] === '--set') target = args[1];
else {
  const bump = args[0] === '--bump' ? (args[1] ?? 'patch') : 'patch';
  target = current.join('.');
  const [major, minor, patch] = current;
  if (bump === 'major') target = `${major + 1}.0.0`;
  else if (bump === 'minor') target = `${major}.${minor + 1}.0`;
  else if (bump === 'patch') target = `${major}.${minor}.${patch + 1}`;
  else throw new Error(`Unknown bump: ${bump}`);
}
const next = parse(target);
if (!next) throw new Error(`Invalid target version: ${target}`);
if (cmp(next, current) <= 0) throw new Error(`Version ${target} must be greater than ${pkg.version}`);
let tags = '';
try { tags = execFileSync('git', ['-C', root, 'tag', '--list'], { encoding: 'utf8' }); } catch {}
const used = tags.split('\n').map((tag) => tag.trim()).filter(Boolean)
  .map((tag) => tag.replace(/^alpha-extension-v|^v/, '')).filter((tag) => parse(tag))
  .map((tag) => parse(tag));
if (used.some((version) => cmp(version, next) === 0)) throw new Error(`Version ${target} already has a release tag`);

const text = readFileSync(pkgPath, 'utf8').replace(/"version"\s*:\s*"[^"]+"/, `"version": "${target}"`);
writeFileSync(pkgPath, text);
console.log(target);
