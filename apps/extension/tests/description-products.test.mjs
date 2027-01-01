import assert from 'node:assert/strict';
import test from 'node:test';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadModule } from '../../api/tests/helpers/load-ts.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const productsMod = loadModule(resolve(here, '../lib/description-products.ts'));

test('Quince video has five description products with direct destinations', () => {
  const products = productsMod.descriptionProductsFor('youtube:e-gL5lGyx6Q');
  assert.equal(products.length, 5);
  for (const product of products) {
    assert.ok(product.title.length > 10);
    assert.ok(product.destination.startsWith('https://www.quince.com/'));
    assert.ok(product.image.startsWith('https://images.quince.com/'));
  }
  assert.equal(productsMod.descriptionProductsFor('youtube:unknown').length, 0);
});
