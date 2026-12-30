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
assert.ok(!(await report(30)).views);
for(const days of [7,30,90]){
  const result=await report(days,{property:'1234',token:'dummy'},async(url,options)=>{
    assert.equal(url,'https://analyticsdata.googleapis.com/v1beta/properties/1234:runReport');
    const q=JSON.parse(options.body);
    assert.equal(q.dateRanges[0].startDate,(days-1)+'daysAgo');
    assert.equal(q.dimensionFilter.filter.stringFilter.value,'explorechinatrip.com');
    return Response.json({rows:[{dimensionValues:[{value:'/'}],metricValues:[{value:'5'}]}]});
  });
  assert.deepEqual(result.views,[['/',5]]);
}
const {outputFiles}=await build({entryPoints:['src/lib/metrics.ts'],bundle:true,write:false,format:'cjs'});
function simulate(origin='https://explorechinatrip.com',nav={},saved=null,id='G-TEST123456'){
  const win=new EventTarget(),doc=new EventTarget(),scripts=[],preferences=new Map();
  const location={origin,hash:'#passport=US',search:'?email=no',reload(){this.reloaded=true;}};
  const deny={focus(){}},allow={},change={hidden:true};
  const dialog={hidden:true,querySelector:q=>q.includes('deny')?deny:allow};
  doc.querySelector=q=>q==='#analytics-choice'?dialog:q==='#analytics-settings'?change:null;
  doc.cookie='_ga=sample';doc.createElement=()=>({});doc.head={appendChild:s=>scripts.push(s)};
  const mod={exports:{}};
  class Element { closest(q){return q.includes('affiliate')?{dataset:{affiliateSubid:'rail-search'}}:null;} }
  const store={getItem:k=>preferences.get(k)??saved,setItem:(k,v)=>preferences.set(k,v)};
  Function('module','window','document','location','navigator','localStorage','Element',outputFiles[0].text)(
    mod,win,doc,location,nav,store,Element);
  mod.exports.startMetrics('/visa/',id);
  const click=()=>{const e=new Event('click'); Object.defineProperty(e,'target',{value:new Element()});doc.dispatchEvent(e);};
  return {win,location,dialog,deny,allow,change,scripts,click,action:mod.exports.toolAction};
}
const demo=simulate();
demo.action('transit_check');
assert.equal(demo.win.dataLayer,undefined);
assert.equal(demo.dialog.hidden,false);
demo.deny.onclick();
assert.equal(demo.scripts.length,0);
demo.change.onclick();demo.allow.onclick();
assert.equal(demo.scripts.length,1);
assert.equal(demo.scripts[0].referrerPolicy,'no-referrer');
demo.action('transit_check');demo.click();
const data=demo.win.dataLayer.map(args=>Array.from(args));
assert.deepEqual(data.filter(x=>x[0]==='event').map(x=>x[1]),['page_view','transit_check','affiliate_click']);
assert.equal(data.at(-1)[2].subid,'rail-search');
assert.equal(data[2][2].send_page_view,false);
assert.doesNotMatch(JSON.stringify(data),/passport|email/);
demo.change.onclick();demo.deny.onclick();
assert.ok(demo.location.reloaded);
demo.action('calendar_export');
assert.equal(data.length,demo.win.dataLayer.length);
assert.equal(simulate(undefined,{},'allow').scripts.length,1);
for (const t of [simulate('https://explorechinatrip.pages.dev',{},'allow'),simulate(undefined,{doNotTrack:'1'},'allow'),
  simulate(undefined,{globalPrivacyControl:true},'allow'),simulate(undefined,{},'deny'),simulate(undefined,{},'allow','')]){
  assert.equal(t.scripts.length,0);
  assert.ok(t.dialog.hidden);
}
console.log('GA4 reports, consent, revocation, subid, privacy signals and preview isolation verified.');
