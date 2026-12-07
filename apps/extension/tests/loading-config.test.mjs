import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import vm from 'node:vm';
const ts = createRequire(import.meta.url)('typescript');
const source = await readFile(new URL('../entrypoints/content.ts', import.meta.url), 'utf8');
const config = JSON.parse(await readFile(new URL('../../api/src/ui-config.json', import.meta.url), 'utf8'));
const script = ts.transpileModule(source.slice(source.indexOf('const SEARCHING_QUIPS'), source.indexOf('function startSearchingQuips')), { compilerOptions: { target: ts.ScriptTarget.ES2022 } }).outputText;
function harness() {
  const context = vm.createContext({});
  vm.runInContext(script, context);
  return { apply(value) { context.input = value; vm.runInContext('applyLoadingConfig(input)', context); }, rotation() { return Array.from(vm.runInContext('shuffledSearchingQuips()', context)); }, bundled() { return Array.from(vm.runInContext('SEARCHING_QUIPS', context)); } };
}
test('server config initially preserves all bundled jokes including Dario', () => {
  const h = harness();
  assert.deepEqual(config.loading_remarks, h.bundled());
  assert.ok(config.loading_remarks.some(line => line.includes('Dario')));
  h.apply(config);
  const rotation = h.rotation();
  assert.equal(new Set(rotation).size, rotation.length);
  assert.ok(Math.abs(rotation.filter(line => /\\bfound\\b/i.test(line)).length / rotation.length - 0.05) < 0.01);
});
test('remote text and discovery frequency apply without losing last valid configuration', () => {
  const h = harness();
  const remarks = Array.from({length: 20}, (_, i) => 'New remark ' + i).concat('Cat found a sale');
  h.apply({version:1, loading_remarks:remarks, discovery_percent:0});
  assert.deepEqual(h.rotation().sort(), remarks.slice(0,20).sort());
  for (const invalid of [null, {}, {version:2, loading_remarks:remarks, discovery_percent:5}, {version:1, loading_remarks:remarks, discovery_percent:100}, {version:1, loading_remarks:[...remarks, {}], discovery_percent:5}]) {
    h.apply(invalid);
    assert.deepEqual(h.rotation().sort(), remarks.slice(0,20).sort());
  }
});
test('bundled fallback remains available without remote configuration', () => {
  const h = harness();
  h.apply(undefined);
  assert.ok(h.rotation().includes('Dario applied at McDonald’s…'));
});
