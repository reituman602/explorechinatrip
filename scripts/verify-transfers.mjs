import assert from 'node:assert/strict';
import { build } from 'esbuild';
const module = await build({entryPoints:['src/lib/tools/rail-transfers.ts'], bundle:true,
  write:false, format:'esm', platform:'node'});
const {compareTransfers, blankTimes}=await import('data:text/javascript;base64,'+
  Buffer.from(module.outputFiles[0].text).toString('base64'));
for(let index=0; index<30; index++){
  const run=(edits,reverse=false)=>compareTransfers(index,reverse,'solo_light',{...blankTimes,...edits}).result;
  const base=run({});
  assert.equal(run({},true).toCityName,base.fromCityName);
  assert.equal(run({railOut:'-1'}),null);
  assert.equal(run({railIn:'601'}),null);
  assert.equal(run({railIn:'1.2'}),null);
  const changed=run({railOut:'0',railIn:'8',airOut:'12',airIn:'20'});
  assert.equal(changed.train.segments.toHubMins,0);
  assert.equal(changed.train.segments.fromHubMins,8);
  if(base.flight.available) {
    assert.equal(changed.flight.segments.toHubMins,12);
    assert.equal(changed.flight.segments.fromHubMins,20);
    assert.equal(run({airIn:'600'}).verdict,'TAKE_TRAIN');
    assert.equal(run({railIn:'600',railOut:'600'}).verdict,'TAKE_FLIGHT');
  } else assert.equal(changed.flight.available,false);
  assert.deepEqual(run({}),base);
}
console.log('All 30 routes verified for custom transfers, reverse trips, validation and reset.');
