import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {compareCreators} from '../../tools/creator-holdout.mjs';

function fixture(){
  const manifest={version:2,cases:[],catalogs:{}};
  const run={mode:'cold',videos:[],cases:[]};
  for(let v=0;v<4;v++){
    const video='video'+v;
    manifest.catalogs[video]=['sku'];
    if(v) run.videos.push({id:video,onboarding_cost_usd:1,onboarding_ms:1,product_specific_changes:0,reviewed_reference_keys:['sku']});
    for(let i=0;i<20;i++){
      const id=video+'-'+i;
      const pos=i<10;
      manifest.cases.push({id,creator_id:'creator'+v,video_id:video,source_group:video,catalog_id:video,
        category:'category'+v%2,split:v?'holdout':'development',reviewed_by:'human',scenario:'clean',
        truth:pos?'IN_ROSTER':i===19?'AMBIGUOUS':'OUT_OF_ROSTER',expected_class:pos?'sku':'NONE',
        input:{frames:[{path:'frame',sha256:(v*20+i).toString(16).padStart(64,'0'),timestamp_ms:i}],click:{x:.5,y:.5}},
        roster:[{canonical_key:'sku',title:'Product',references:[{path:'photo',sha256:'a'.repeat(64)}]}]});
      if(v) run.cases.push({id,status:'OK',predicted_class:pos?'sku':'NONE',result_class:pos?'SIMILAR':null,
        retrieved_keys:['sku'],verified_keys:['sku'],destination:pos?'https://shop.example/item':null,
        verified_memory_hit:false,latency_ms:100,cost_usd:1,provider_calls:1});
    }
  }
  const bytes=JSON.stringify(manifest);
  run.manifest_sha256=createHash('sha256').update(bytes).digest('hex');
  const warm=structuredClone(run);
  warm.mode='reuse';
  warm.cases[0].verified_memory_hit=true;
  warm.cases[0].cost_usd=0;
  return [bytes,run,warm];
}
test('includes setup and negatives in cost, keeps baseline separate',()=>{
  const [bytes,cold,warm]=fixture();
  assert.equal(compareCreators(bytes,cold).objectives_met,false);
  const r=compareCreators(bytes,cold,warm);
  assert.equal(r.baseline.cost_per_verified_correct_usd,63/30);
  assert.equal(r.reuse.cost_per_verified_correct_usd,62/30);
  assert.equal(r.objectives_met,true);
});
test('rejects development creators, seeded videos, duplicate observations and unpaired results',()=>{
  const [bytes,cold,warm]=fixture();
  for(const patch of [{creator_id:'creator0'},{video_id:'n9u8ynhBdSo'}]){
    const m=JSON.parse(bytes);
    Object.assign(m.cases[20],patch);
    assert.throws(()=>compareCreators(JSON.stringify(m),cold,warm),/leakage/);
  }
  warm.cases[1].id=warm.cases[0].id;
  assert.throws(()=>compareCreators(bytes,cold,warm),/unmatched/);
  warm.manifest_sha256='wrong';
  assert.throws(()=>compareCreators(bytes,cold,warm),/cohort/);
});
test('no promotion from missing cost, false savings, lost verification or one failed video',()=>{
  for(const change of [w=>delete w.videos[0].onboarding_cost_usd,w=>w.cases[0].cost_usd=1,
    w=>w.cases[0].verified_keys=[],w=>w.videos[0].reviewed_reference_keys=[],
    w=>w.videos[0].onboarding_ms=900000,w=>w.videos[0].product_specific_changes=1,
    w=>w.cases[1].status='PROVIDER_BLOCKED']){
    const args=fixture();
    change(args[2]);
    assert.equal(compareCreators(...args).objectives_met,false);
  }
});
