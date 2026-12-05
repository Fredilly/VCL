#!/usr/bin/env node
/**
 * Golden fixture preflight. Frames are inputs, not generated outputs: a missing
 * frame is a blocked release gate, never a silent skip and never a substitute.
 *
 *   node tools/golden-fixtures.mjs            # report
 *   node tools/golden-fixtures.mjs --require  # exit 2 when any frame is missing
 *   node tools/golden-fixtures.mjs --write-manifest
 */
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const cases = JSON.parse(readFileSync(join(root, 'tests/golden/cases.json'), 'utf8')).cases;
const framesDir = join(root, 'tests/golden/frames');
const manifestPath = join(framesDir, 'MANIFEST.json');
const requireFrames = process.argv.includes('--require');
const writeManifest = process.argv.includes('--write-manifest');

const expected = cases.map((testCase) => `${testCase.id}.jpg`);
const present = new Set(existsSync(framesDir) ? readdirSync(framesDir).filter((name) => name.endsWith('.jpg')) : []);
const missing = expected.filter((name) => !present.has(name));
const manifest = existsSync(manifestPath) ? JSON.parse(readFileSync(manifestPath, 'utf8')) : { frames: {} };

const checks = expected.map((name) => {
  const path = join(framesDir, name);
  if (!present.has(name)) return { name, status: 'MISSING' };
  const bytes = readFileSync(path);
  const jpeg = bytes[0] === 0xff && bytes[1] === 0xd8;
  const recorded = manifest.frames?.[name]?.sha256 ?? null;
  const sha256 = createHash('sha256').update(bytes).digest('hex');
  const status = !jpeg ? 'NOT_JPEG' : bytes.length < 4096 ? 'TOO_SMALL'
    : recorded && recorded !== sha256 ? 'HASH_MISMATCH' : 'OK';
  return { name, status, bytes: bytes.length, sha256 };
});

if (writeManifest) {
  const frames = {};
  for (const check of checks) if (check.status !== 'MISSING') frames[check.name] = { bytes: check.bytes, sha256: check.sha256 };
  writeFileSync(manifestPath, JSON.stringify({ schema_version: 1, frames }, null, 2) + '\n');
}

for (const check of checks) console.log(`${check.status.padEnd(13)} ${check.name}`);
const failed = checks.filter((check) => check.status !== 'OK');
if (failed.length) {
  console.log(`\n${failed.length} of ${expected.length} Golden frames are not usable.`);
  console.log('Capture each at its frozen url_at_time; see tests/golden/frames/README.md.');
  if (requireFrames) process.exit(2);
}
