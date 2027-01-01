import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadModule } from './helpers/load-ts.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const configMod = loadModule(resolve(here, '../src/remote-config.ts'));

test('remote config defaults preserve all 193 approved loading remarks', async () => {
  const uiConfig = JSON.parse(await readFile(resolve(here, '../src/ui-config.json'), 'utf8'));
  const config = configMod.remoteConfigFromUiConfig(uiConfig);
  assert.equal(config.loading.loading_remarks.length, 193);
  assert.equal(config.loading.rotation_ms, 2800);
  assert.equal(config.min_supported_extension_version, '0.1.5');
  assert.ok(configMod.validateRemoteConfig(config));
});

test('remote config rejects invalid schema and accepts timestamped roster products', () => {
  const base = configMod.remoteConfigFromUiConfig({ version: 1, loading_remarks: Array.from({ length: 10 }, (_, i) => `remark ${i}`), discovery_percent: 5 });
  assert.ok(configMod.validateRemoteConfig(base));
  base.rosters['youtube:test'] = { products: [{ id: 'sku-1', title: 'Test product', destination: 'https://example.com/product', start_ms: 1000, end_ms: 2000, verified: true }] };
  assert.ok(configMod.validateRemoteConfig(base));
  base.rosters['youtube:test'].products[0].destination = 'not-a-url';
  assert.equal(configMod.validateRemoteConfig(base), false);
  assert.equal(configMod.validateRemoteConfig({ ...base, schema_version: 2 }), false);
});
