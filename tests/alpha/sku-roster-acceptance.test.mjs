import { test } from 'node:test';
import assert from 'node:assert/strict';
import { evaluateRosterAcceptance } from '../../tools/sku-roster-acceptance.mjs';
const make = i => ({ id: String(i), reviewed_by: 'human', truth:'IN_ROSTER', true_sku:'sku-'+i,
  result:{ canonical_sku:'sku-'+i, class:'SIMILAR', destination:'https://merchant.example/item/'+i, latency_ms:6000 } });
test('requires at least 20 independently reviewed clicks', () => {
  assert.equal(evaluateRosterAcceptance({ cases:Array.from({length:6},(_,i)=>make(i)) }).status, 'INSUFFICIENT_REVIEWED_CLICKS');
});
test('positive-only results cannot establish rejection', () => {
  const result=evaluateRosterAcceptance({cases:Array.from({length:20},(_,i)=>make(i))});
  assert.equal(result.status,'INSUFFICIENT_TRUTH_COVERAGE');assert.equal(result.correct,20);assert.equal(result.false_exact,0);
});
test('out-of-roster false Exact never passes', () => {
  const cases=Array.from({length:20},(_,i)=>make(i));
  cases[1]={id:'1',reviewed_by:'human',truth:'OUT_OF_ROSTER',result:{canonical_sku:'wrong',class:'EXACT'}};
  const r=evaluateRosterAcceptance({cases});assert.equal(r.false_exact,1);assert.equal(r.status,'FAIL_FALSE_EXACT');
});
test('wrong SIMILAR and missing shopping link are product failures',()=>{
  const cases=Array.from({length:20},(_,i)=>make(i));
  cases.push(out(20)); cases[0].result.canonical_sku='sibling-variant';
  delete cases[1].result.destination;
  const r=evaluateRosterAcceptance({cases});assert.equal(r.status,'MEASURED_WITH_PRODUCT_FAILURES');assert.equal(r.wrong,1);assert.equal(r.missing_destination,1);
});
test('missing human review never counts as success',()=>{
  const cases=Array.from({length:20},(_,i)=>make(i)); delete cases[0].reviewed_by;
  assert.equal(evaluateRosterAcceptance({cases}).status,'INSUFFICIENT_REVIEWED_CLICKS');
});
test('duplicate case IDs rejected',()=>assert.throws(()=>evaluateRosterAcceptance({cases:[make(0),make(0)]}),/duplicate/));
const out = i => ({id:String(i), reviewed_by:'human', truth:'OUT_OF_ROSTER', result:{class:'NONE', latency_ms:100}});
const sample = () => Array.from({length:20},(_,i)=>i<10?make(i):out(i));
const score = cases => evaluateRosterAcceptance({cases});
test('20 unrelated SIMILAR suggestions fail even with zero false EXACT',()=>{
  const r=score(sample().map((c,i)=>({...out(i),result:make(i).result})));
  assert.equal(r.wrong,20);
  assert.equal(r.out_of_roster_rejection,0);
  assert.notEqual(r.status,'PASS');
});
test('only explicit successful NONE rejects, UNKNOWN can abstain on ambiguity',()=>{
  const rows=sample();
  assert.equal(score(rows).status,'PASS');
  for(const result of [undefined,{class:'UNKNOWN'},{class:'NONE',canonical_sku:'x'},
    {class:'NONE',destination:'https://x.test'},{class:'NONE',status:'PROVIDER_BLOCKED'},
    {class:'NONE',status:'SYSTEM_FAIL'}]){
    rows[10].result=result;
    assert.equal(score(rows).out_of_roster_rejection,.9);
    assert.notEqual(score(rows).status,'PASS');
  }
  rows[10]={...out(10),truth:'AMBIGUOUS',result:{class:'UNKNOWN',latency_ms:1}};
  assert.equal(score(rows).status,'PASS');
});
test('counts all spend per useful positive and fails incomplete or slow latency',()=>{
  const rows=sample();
  assert.equal(score(rows).cost_per_useful_usd,null);
  rows.forEach(c=>c.result.cost_usd=1);
  assert.equal(score(rows).cost_per_useful_usd,2);
  delete rows[0].result.latency_ms;
  assert.equal(score(rows).status,'MISSING_LATENCY');
  rows[0].result.latency_ms=rows[1].result.latency_ms=15000;
  assert.equal(score(rows).status,'LATENCY_TARGET_MISSED');
});
test('missing review cannot hide behind sample size, RELATED is not identification',()=>{
  const rows=sample();
  rows[0].result.class='RELATED';
  assert.equal(score(rows).correct,9);
  rows.push({id:'extra'});
  assert.equal(score(rows).status,'INSUFFICIENT_REVIEWED_CLICKS');
});
