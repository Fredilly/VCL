#!/usr/bin/env node
/**
 * One bounded Workers AI benchmark call through the production admin probe.
 * Checks the account-wide neuron budget first and refuses if the reservation
 * would exceed the 9,500 target. Usage is committed by the Worker whether or not
 * the model returns a usage report.
 *
 *   node tools/cloudflare-bench.mjs <model> <image> [prompt]
 */
import { readFileSync } from 'node:fs';
import { extname } from 'node:path';

const [model, imagePath, promptArg] = process.argv.slice(2);
if (!model || !imagePath) {
  console.error('Usage: node tools/cloudflare-bench.mjs <model> <image> [prompt]');
  process.exit(1);
}
const token = readFileSync(`${process.env.HOME}/.config/scoop-diag-token`, 'utf8').trim();
const mime = extname(imagePath).toLowerCase() === '.png' ? 'image/png' : 'image/jpeg';
const dataUrl = `data:${mime};base64,${readFileSync(imagePath).toString('base64')}`;
const base = process.env.SCOOP_API_URL ?? 'https://api.vcl.article6.org';

const budget = await fetch(`${base}/admin/ai-budget`, { headers: { 'x-scoop-diag-token': token } }).then((r) => r.json());
console.log('budget before:', JSON.stringify(budget));
if (typeof budget?.remaining !== 'number' || budget.remaining < 1500) {
  console.error('Refusing: fewer than 1,500 neurons remain in the target budget.');
  process.exit(2);
}

const prompt = promptArg ?? 'Return JSON only: {"category":...,"subcategory":...,"brand":...,"model":...,"color":...,"material":...,"visible_text":[...],"confidence":0-1}. Describe only what is visible in the product crop.';
const started = Date.now();
const response = await fetch(`${base}/admin/ai-bench`, {
  method: 'POST',
  headers: { 'content-type': 'application/json', 'x-scoop-diag-token': token },
  body: JSON.stringify({ model, image: dataUrl, prompt, task: 'attribute_extraction' }),
});
const result = await response.json();
console.log(JSON.stringify({ http: response.status, wall_ms: Date.now() - started, result }, null, 1));
