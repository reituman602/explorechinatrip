import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {inventory,report} from './ops/data.mjs';
import {readdirSync} from 'node:fs';
const info=inventory();
const articles=info.reviews.filter(x=>x.last).length;
assert.ok(articles>=19);
assert.equal(info.pages.filter(x=>x.tool).length,7);
assert.equal(info.pages.filter(x=>x.card).length,articles+12);
assert.ok(!readdirSync('dist').includes('admin'));
assert.equal(new Set(info.slots.map(s=>s.id)).size,info.slots.length);
assert.ok(info.slots.length<=25);
assert.ok(!(await report(30,'')).views);
for(const days of [7,30,90]){
  const result=await report(days,'dummy',async(url,options)=>{
    assert.equal(url,'https://plausible.io/api/v2/query');
    const q=JSON.parse(options.body);
    assert.equal((Date.parse(q.date_range[1])-Date.parse(q.date_range[0]))/86400000,days-1);
    assert.equal(q.site_id,'explorechinatrip.com');
    return Response.json({results:[{dimensions:['/'],metrics:[5]}]});
  });
  assert.deepEqual(result.views,[['/',5]]);
}
const {outputFiles}=await build({entryPoints:['src/lib/metrics.ts'],write:false,format:'cjs'});
const win={},doc=new EventTarget(),location={origin:'https://explorechinatrip.com',hash:'#passport=US',search:'?email=no'},nav={},calls=[];
doc.querySelector=()=>null;
const mod={exports:{}};
Function('module','window','document','location','navigator','fetch',outputFiles[0].text)(
  mod,win,doc,location,nav,async(url,opts)=>calls.push({url,opts}));
const {startMetrics,toolAction}=mod.exports;
startMetrics('/visa/',true);
toolAction('transit_check');
assert.equal(calls.length,2);
for(const {url,opts} of calls){
  assert.equal(url,'https://plausible.io/api/event');
  assert.equal(opts.credentials,'omit');
  assert.equal(opts.referrerPolicy,'no-referrer');
  assert.doesNotMatch(opts.body,/passport|email/);
}
nav.doNotTrack='1';toolAction('calendar_export');
nav.doNotTrack='0';nav.globalPrivacyControl=true;toolAction('inquiry_success');
nav.globalPrivacyControl=false;location.origin='http://127.0.0.1:4350';toolAction('calendar_export');
location.origin='https://explorechinatrip.com';startMetrics('/guides/',false);
assert.equal(calls.length,2);
console.log('Ops inventory, reporting periods, event minimization, opt-outs and preview isolation verified.');
