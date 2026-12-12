import test from 'node:test';
import assert from 'node:assert/strict';
import {localPoster,parseArgs,runRosterIntake} from '../../tools/roster-intake.mjs';
import {catalogLookup} from '../../tools/reviewed-catalog.mjs';
import {safeImageUrl} from '../../apps/api/dist/src/candidate-images.js';
import {isGroupVariantId} from '../../apps/api/dist/src/roster-outline.js';

const offer={sku:'ABC123',brand:'Catalog',title:'Canvas bag',object_type:'bag',
  destination:'https://shop.example.com/bag?variant=1',image_reference:'https://cdn.example.com/a.jpg'};
const catalogSnapshot={offers:[offer]};
const lookup=offers=>catalogLookup({offers},safeImageUrl,isGroupVariantId);
test('unique variant destinations only, no video-local IDs, conflicting or duplicate entries',()=>{
  const row={urls:[offer.destination]};
  assert.ok(lookup([offer])(row));
  for(const patch of [{urls:[offer.destination+'0']},{brand:'Other'},{sku:'ABC-123'},{flags:['partner_unsure']}])
    assert.equal(lookup([offer])({...row,...patch}),null);
  for(const offers of [[offer,offer],[{...offer,sku:'VR-123'}],[{...offer,identity_scope:'video_local'}]])
    assert.equal(lookup(offers)(row),null);
  assert.throws(()=>parseArgs(['v','list','--local','--reviewed-catalog','snapshot','--import']),/preview/);
});
test('preview rechecks stock and SKU per video, saves repeated image reads and never carries appearance',async t=>{
  let availability='InStock',sku=offer.sku,reads=0,photo=0;
  t.mock.method(globalThis,'fetch',async url=>{
    if(url===offer.image_reference){
      photo++;
      return new Response(new Uint8Array([1]),{headers:{'content-type':'image/jpeg'}});
    }
    reads++;
    const data={'@type':'Product',url,sku,name:offer.title,brand:offer.brand,category:'bag',offers:{url,availability}};
    return new Response('<script type="application/ld+json">'+JSON.stringify(data)+'</script>',{headers:{'content-type':'text/html'}});
  });
  const stats={seller_checks:0,reference_candidates:0};
  const post=await localPoster({catalogSnapshot,stats});
  const preview=(video,poster=post)=>runRosterIntake({video,list:offer.destination,post:poster});
  assert.equal((await preview('abcdefghijk',await localPoster())).summary.ready,0);
  for(const video of ['abcdefghijk','lmnopqrstuv']){
    const r=await preview(video);
    assert.equal(r.summary.ready,1);
    assert.equal(r.manifest.content_ref,video);
    assert.equal(r.manifest.offers[0].candidate_window_start_ms,undefined);
  }
  assert.equal(photo,1);
  assert.equal(stats.image_reuses,1);
  availability='OutOfStock';
  assert.equal((await preview('abcdefghijk')).summary.ready,0);
  availability='InStock'; sku='OTHER';
  assert.equal((await preview('abcdefghijk')).summary.ready,0);
  assert.equal(reads,5);
  assert.equal(stats.reference_candidates,2);
});

test('explicit preview session limits input, isolates malformed lists and refuses overwrite',async t=>{
  const {previewRosters}=await import('../../tools/preview-rosters.mjs');
  const {mkdtempSync,rmSync,writeFileSync}=await import('node:fs');
  const {tmpdir}=await import('node:os');
  const {join}=await import('node:path');
  const dir=mkdtempSync(join(tmpdir(),'preview-session-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const file=join(dir,'list.csv'), out=join(dir,'out');
  writeFileSync(file,'title,sku\nBlue bag,ABC123');
  const pair=['abcdefghijk',file];
  await assert.rejects(previewRosters(catalogSnapshot,Array(11).fill(pair),out),/explicit/);
  const rows=await previewRosters(catalogSnapshot,[['abcdefghijk',file+'-missing'],pair],out);
  assert.equal(rows[0].error,'PREVIEW_FAILED');
  assert.equal(rows[1].needs_review,1);
  await assert.rejects(previewRosters(catalogSnapshot,[pair],out),/EEXIST/);
});
test('ambiguous family photos stay out of exact references, offers and evaluation mappings',async t=>{
  const family={...offer,sku:'family:catalog:1234'};
  const stats={seller_checks:0,reference_candidates:0};
  const post=await localPoster({catalogSnapshot:{offers:[family]},stats});
  t.mock.method(globalThis,'fetch',async url=>{
    if(url===offer.image_reference) return new Response(new Uint8Array([1]),{headers:{'content-type':'image/jpeg'}});
    const data=['A','B'].map(sku=>({'@type':'Product',url,sku,name:offer.title,brand:offer.brand,category:'bag',offers:{url,availability:'InStock'}}));
    return new Response('<script type="application/ld+json">'+JSON.stringify(data)+'</script>',{headers:{'content-type':'text/html'}});
  });
  const r=await runRosterIntake({video:'abcdefghijk',list:offer.destination,post});
  assert.equal(stats.family_previews,1);
  assert.equal(r.items[0].verified_image,null);
  assert.equal(r.items[0].sku,null);
  assert.equal(r.summary.ready,0);
  assert.equal(r.manifest.offers.length,0);
  assert.match(r.review_markdown,/Family photo/);
  assert.ok(!JSON.stringify(r.evaluation_roster).includes(offer.image_reference));
});
