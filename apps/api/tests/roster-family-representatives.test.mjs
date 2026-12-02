import assert from 'node:assert/strict';
import test from 'node:test';
import { loadModule } from './helpers/load-ts.mjs';

const reuse = loadModule(new URL('../src/same-video-verified-reuse.ts', import.meta.url).pathname, {});

const row = (key, color, title) => ({ identity: { canonical_key: `product:v1:${key}`, color, title, model: null, family: 'speedy', variant_id: null } });
const rows = [
  row('brown', null, 'Speedy Bag Bandouliere - Brown'),
  row('black', null, 'Speedy Bag Bandouliere - Black'),
  row('silver', null, 'Speedy Bag Bandouliere - Silver'),
  row('yellow25', null, 'Speedy Bag Bandouliere - Yellow 25'),
  row('yellow40', null, 'Speedy Bag Bandouliere - Yellow 40'),
];

test('a colour click gets a representative of that colourway', () => {
  const picks = reuse.selectFamilyRepresentatives({ family: 'speedy', rows, observedColor: 'Yellow' });
  const keys = picks.map((pick) => pick.candidate.identity.canonical_key.replace('product:v1:', ''));
  assert.equal(picks.length, 2);
  assert.ok(keys.some((key) => key.startsWith('yellow')), `yellow variant missing: ${keys}`);
  assert.notEqual(reuse.rosterRowColor(picks[0].candidate.identity), reuse.rosterRowColor(picks[1].candidate.identity), 'second is a different colourway');
});

test('structured colour wins over title text', () => {
  const structured = [{ identity: { ...rows[0].identity, color: 'Yellow', title: 'Speedy Bag Bandouliere - Brown' } }, rows[1]];
  const picks = reuse.selectFamilyRepresentatives({ family: 'speedy', rows: structured, observedColor: 'yellow' });
  assert.equal(picks[0].candidate.identity.canonical_key, 'product:v1:brown');
});

test('no colour hint keeps the first two rows', () => {
  const picks = reuse.selectFamilyRepresentatives({ family: 'speedy', rows, observedColor: null });
  assert.equal(picks.map((pick) => pick.candidate.identity.canonical_key).join(','), 'product:v1:brown,product:v1:black');
});

test('a colour absent from the family falls back to two distinct colours', () => {
  const picks = reuse.selectFamilyRepresentatives({ family: 'speedy', rows, observedColor: 'light blue' });
  assert.equal(picks.length, 2);
  assert.notEqual(reuse.rosterRowColor(picks[0].candidate.identity), reuse.rosterRowColor(picks[1].candidate.identity));
});

test('a one-row family yields one representative', () => {
  const picks = reuse.selectFamilyRepresentatives({ family: 'speedy', rows: [rows[3]], observedColor: 'Yellow' });
  assert.equal(picks.length, 1);
  assert.equal(picks[0].candidate.identity.canonical_key, 'product:v1:yellow25');
});
