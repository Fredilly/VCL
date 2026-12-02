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

const familyRow = (family, similarity) => ({
  identity: { canonical_key: `product:v1:${family}`, family, title: family, model: null, color: null, variant_id: null },
});
const cmp = (similarity) => ({ source: {}, candidate: {}, similarity, confidence: .95, matching_details: [] });

test('advancing families are the close ones, capped at a stable count', () => {
  const candidates = ['a', 'b', 'c', 'd'].map((family) => familyRow(family));
  const comparisons = new Map([['product:v1:a', cmp(.9)], ['product:v1:b', cmp(.8)], ['product:v1:c', cmp(.7)], ['product:v1:d', cmp(.6)]]);
  assert.equal(reuse.advancingRosterFamiliesCapped({ candidates, comparisons }).join(','), 'a,b,c');
  // A few hundredths of score noise does not change the set; only a real swap does.
  comparisons.set('product:v1:c', cmp(.71));
  comparisons.set('product:v1:b', cmp(.79));
  assert.equal(reuse.advancingRosterFamiliesCapped({ candidates, comparisons }).join(','), 'a,b,c');
  comparisons.set('product:v1:c', cmp(.81));
  assert.equal(reuse.advancingRosterFamiliesCapped({ candidates, comparisons }).join(','), 'a,c,b');
});

test('an unexamined family always advances regardless of rank', () => {
  const candidates = ['a', 'b', 'c', 'd'].map((family) => familyRow(family));
  const comparisons = new Map([['product:v1:a', cmp(.9)], ['product:v1:b', cmp(.8)], ['product:v1:c', cmp(.7)]]);
  assert.equal(reuse.advancingRosterFamiliesCapped({ candidates, comparisons }).join(','), 'a,b,c,d');
});

test('a dominant family does not drag unrelated families into the shortlist', () => {
  const candidates = ['a', 'b', 'c', 'd'].map((family) => familyRow(family));
  const comparisons = new Map([['product:v1:a', cmp(.97)], ['product:v1:b', cmp(.05)], ['product:v1:c', cmp(.05)], ['product:v1:d', cmp(.05)]]);
  assert.equal(reuse.advancingRosterFamiliesCapped({ candidates, comparisons }).join(','), 'a');
});

test('an undeclared row stands in before a row declaring another colour', () => {
  const carryall = [
    row('black', 'Black', 'Bag B'),
    row('main', null, 'Bag A'),
  ];
  const picks = reuse.selectFamilyRepresentatives({ family: 'carryall', rows: carryall, observedColor: 'Brown' });
  assert.equal(picks[0].candidate.identity.canonical_key, 'product:v1:main');
});

test('one representative per family when the roster has more families than the ceiling fits', () => {
  const picks = reuse.selectFamilyRepresentatives({ family: 'speedy', rows, observedColor: 'Yellow', limit: 1 });
  assert.equal(picks.length, 1);
  assert.ok(picks[0].candidate.identity.canonical_key.startsWith('product:v1:yellow'));
});

test('a pattern word in the title is a declared colour, so the plain monogram row is preferred', () => {
  assert.equal(reuse.rosterRowColor({ title: 'Carryall bag - Multicolor', color: null }), 'multicolor');
  const carryall = [
    row('multi', 'Multicolor', 'Carryall bag - Multicolor'),
    row('black', 'Black', 'Carryall bag - Black'),
    row('main', null, 'Carryall bag'),
  ];
  const picks = reuse.selectFamilyRepresentatives({ family: 'carryall', rows: carryall, observedColor: 'Brown', limit: 1 });
  assert.equal(picks[0].candidate.identity.canonical_key, 'product:v1:main');
});

test('every family gets one representative before any gets a second', () => {
  const groups = Array.from({ length: 13 }, (_, family) => [`f${family}-1`, `f${family}-2`]);
  const picks = reuse.interleaveFamilyRepresentatives(groups, 24);
  assert.equal(picks.length, 24);
  assert.equal(picks.slice(0, 13).join(','), groups.map(([first]) => first).join(','));
  assert.equal(picks.slice(13).join(','), groups.slice(0, 11).map(([, second]) => second).join(','));
  assert.equal(reuse.interleaveFamilyRepresentatives(groups, 10).length, 10);
});

test('the family round stays inside the invocation budget while covering every family', () => {
  const groups = Array.from({ length: 13 }, (_, family) => [`f${family}-1`, `f${family}-2`]);
  const picks = reuse.interleaveFamilyRepresentatives(groups, 20);
  assert.equal(picks.length, 20);
  assert.equal(new Set(picks.slice(0, 13)).size, 13, 'all families represented');
  assert.equal(picks.slice(13).length, 7, 'seven second colourways fit');
});
