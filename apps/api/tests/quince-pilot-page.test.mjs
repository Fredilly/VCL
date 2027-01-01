import assert from 'node:assert/strict';
import test from 'node:test';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadModule } from './helpers/load-ts.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const pageMod = loadModule(resolve(here, '../src/quince-pilot-page.ts'));

test('Quince Dana pilot page serves five description products without a script', () => {
  const html = pageMod.quinceDanaPilotPage();
  for (const product of pageMod.QUINCE_DANA_PRODUCTS) {
    assert.match(html, new RegExp(product.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
    assert.ok(html.includes(product.url.replaceAll('&', '&amp;')), `missing ${product.name}`);
  }
  assert.equal((html.match(/class="card"/g) || []).length, 5);
  assert.ok(!/<script/i.test(html), 'pilot page should not run client-side matching or inference');
  assert.match(html, /not a Quince page/);
});
