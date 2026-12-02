import test from 'node:test';
import assert from 'node:assert/strict';
import { loadModule } from './helpers/load-ts.mjs';
const { confirmSameVideoVisual } = loadModule(new URL('../src/same-video-verified-reuse.ts', import.meta.url).pathname);
const decision = {mapping:{product_id:'generic-variant',canonical_key:'variant:1'},canonical_key:'variant:1',confidence:.8,reason:'fingerprint_candidate',requires_visual:true};
const o=(value,basis='image')=>({value,confidence:.97,basis});
const cmp=(source,candidate)=>({source,candidate,similarity:.98,confidence:.97,matching_details:['matching closure geometry and strap hardware']});
test('independent material contradiction vetoes otherwise strong visual Exact',()=>{
 const result=confirmSameVideoVisual(decision,cmp({material:o('leather')},{material:o('canvas')}));
 assert.equal(result.mapping,null);assert.equal(result.reason,'visual_rejected');
});
test('unknown material is uncertainty, not invented contradiction',()=>{
 const result=confirmSameVideoVisual(decision,cmp({material:o('leather')},{}));
 assert.equal(result.reason,'visual_confirmed');
});
test('same material still permits verified Exact',()=>{
 const result=confirmSameVideoVisual(decision,cmp({material:o('leather')},{material:o('leather','metadata')}));
 assert.equal(result.reason,'visual_confirmed');
});
test('low-confidence material discrepancy does not become a hard veto',()=>{
 const candidate=o('canvas');candidate.confidence=.55;
 const result=confirmSameVideoVisual(decision,cmp({material:o('leather')},{material:candidate}));
 assert.equal(result.reason,'visual_confirmed');
});
test('a qualified or composite material reading is the same material, not a contradiction',()=>{
 // The same bag is "monogram canvas" to the crop and "canvas and leather" to the
 // listing image (every LV canvas bag has leather trim). That difference used to
 // veto every candidate on the roster and empty the panel.
 for (const [source,candidate] of [['monogram canvas','canvas and leather'],['canvas','coated canvas'],['monogram canvas','canvas'],['calfskin','leather'],['canvas and leather','canvas']]) {
  const result=confirmSameVideoVisual(decision,cmp({material:o(source)},{material:o(candidate)}));
  assert.equal(result.reason,'visual_confirmed',`${source} vs ${candidate}`);
 }
});
test('genuinely different materials still veto',()=>{
 for (const [source,candidate] of [['leather','canvas'],['nylon','canvas'],['silk','leather'],['crocodile','canvas']]) {
  const result=confirmSameVideoVisual(decision,cmp({material:o(source)},{material:o(candidate)}));
  assert.equal(result.mapping,null,`${source} vs ${candidate}`);
  assert.equal(result.reason,'visual_rejected',`${source} vs ${candidate}`);
 }
});
test('faux leather is not leather',()=>{
 const result=confirmSameVideoVisual(decision,cmp({material:o('faux leather')},{material:o('leather')}));
 assert.equal(result.reason,'visual_rejected');
});

test('trim and hardware are not the body material',()=>{
 // A canvas bag with leather trim is canvas. If the model disobeys the prompt and
 // reports the trim anyway, the reading must not veto a canvas candidate.
 for (const [source,candidate] of [['canvas with leather trim','canvas'],['leather trim','canvas'],['leather handles and canvas','canvas'],['canvas with gold hardware','canvas']]) {
  const result=confirmSameVideoVisual(decision,cmp({material:o(source)},{material:o(candidate)}));
  assert.equal(result.reason,'visual_confirmed',`${source} vs ${candidate}`);
 }
});
test('a leather body still contradicts canvas after trim stripping',()=>{
 const result=confirmSameVideoVisual(decision,cmp({material:o('leather')},{material:o('canvas')}));
 assert.equal(result.reason,'visual_rejected');
});
