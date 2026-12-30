import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const React=require('react'),{renderToStaticMarkup}=require('react-dom/server');
const state=[];
const effects=[];
let cursor=0;
const mocks={...React,useState(initial){
  const ix=cursor++;if(ix>=state.length)state[ix]=typeof initial==='function'?initial():initial;
  return [state[ix],v=>state[ix]=typeof v==='function'?v(state[ix]):v];
},useEffect(fn){effects.push(fn)},useRef(){return {current:null}}};
global.window={location:{origin:'https://example.org',pathname:'/visa/240-hour-transit-without-visa/',hash:''},addEventListener(){},removeEventListener(){}};
global.history={replaceState(a,b,val){window.location.hash=val.includes('#')?val.slice(val.indexOf('#')):''}};
async function load(component,props={contextual:true},open=true){
  const res=await build({entryPoints:['src/components/'+component+'.tsx'],define:{__INQUIRIES_OPEN__:String(open)},bundle:true,write:false,platform:'node',format:'cjs',external:['react']});
  const m={};
  Function('module','require',res.outputFiles[0].text)(m,id=>id==='react'?mocks:require(id));
  state.length=0;
  function render(){cursor=0;effects.length=0; const tree=m.exports.default(props);return {tree,html:renderToStaticMarkup(tree)}}
  return render
}
const engine = await build({entryPoints:['src/lib/twov/engine.ts'],bundle:true,write:false,platform:'node',format:'esm'});
const {calculate240hClock}=await import('data:text/javascript;base64,'+Buffer.from(engine.outputFiles[0].contents).toString('base64'));
const tripClock=exit=>calculate240hClock('2027-03-01T14:00',exit);
const example=tripClock('2027-03-09T18:00');
assert.equal(example.hoursUsedAfterClockStart,186);
assert.equal(example.bufferHours,54);
assert.equal(example.deadlineCST,'2027-03-12 00:00 CST');
assert.ok(tripClock('2027-03-11T23:59').isWithin240h);
assert.ok(!tripClock('2027-03-12T00:01').isWithin240h);
const check=await load('TwovChecker');
function shared(hash){window.location.hash=hash;check();effects[0]();return check().html}
const preset = shared('#route=chengdu-zhangjiajie');
assert.match(preset,/value="TFU" selected/);
assert.match(preset,/value="DYG" selected/);
assert.doesNotMatch(preset,/Route passes|Route fails|Ask a local/);
const link='#v=1&p=US&from=US&in=PEK&out=PVG&to=JP&t=single';
assert.match(shared('#p=US'), /incomplete or invalid/);
assert.match(shared(link),/Ask a local/);
assert.doesNotMatch(shared(link.replace('PVG','PEK')),/Ask a local/);
assert.doesNotMatch(shared(link.replace('p=US','p=CA')),/Ask a local/);
assert.match(shared(link.replace('to=JP','to=US')),/fails the transit/);
assert.match(shared(link.replace('single','sep')),/Possible transit/);
assert.match(shared(link+'&arr=2027-03-01T13%3A00&dep=2027-03-03T10%3A00'),/remaining at departure/);
const dates=await load('DatePlanner');
window.location.pathname='/tools/china-trip-date-planner/';
function dateLink(hash){
  window.location.hash=hash;
  dates();
  const cleanup=effects[0]();
  cleanup();
  return dates();
}
const peak='#start=2027-02-05&end=2027-02-12&visit=&station=BJ_WEST';
assert.match(dateLink(peak).html,/Ask a local/);
for(const bad of [peak.replace('02-05','02-30'),peak.replace('BJ_WEST','oops'),peak.replace('02-05','02-14')]){
  assert.match(dateLink(bad).html,/Invalid shared dates/);
}
function find(node, predicate) {
  if(!React.isValidElement(node))return;
  if(predicate(node))return node;
  for(const child of React.Children.toArray(node.props.children)){
    const match=find(child,predicate);
    if(match)return match;
  }
}
{
  const renderQuotes = await load('QuoteComparison');
  function edit(index, value) {
    let i = 0;
    const input = find(renderQuotes().tree, n => n.type === 'input' && i++ === index);
    input.props.onChange({target:{value}});
  }
  ['4','0','260','0','260','195','0'].forEach((value,i)=>edit(i,value));
  assert.match(renderQuotes().html, /Same total for this group/);
  edit(4,'300');
  assert.match(renderQuotes().html, /Quote A costs CNY 40.00 less/);
  edit(0,'5');
  assert.match(renderQuotes().html, /Quote B costs CNY 25.00 less/);
  edit(2,'');
  assert.doesNotMatch(renderQuotes().html, /less for the group/);
  find(renderQuotes().tree,n=>n.type==='button').props.onClick();
  assert.doesNotMatch(renderQuotes().html, /value="300"/);
}
const normal='#start=2027-03-01&end=2027-03-04&visit=2027-03-01&station=BJ_WEST';
const {tree,html}=dateLink(normal);
assert.match(html,/Excluded from the calendar/);
assert.doesNotMatch(html,/Ask a local/);
window.location.hash='';
await find(tree,n=>n.props.children==='Copy date plan link').props.onClick();
assert.equal(window.location.hash,normal);
assert.match(dates().html,/Copy the link below/);
find(tree,n=>n.props.type==='date').props.onChange({target:{value:'2027-03-02'}});
assert.equal(window.location.hash,'');
assert.doesNotMatch(dates().html,/Copy the link below/);
const offers = Object.fromEntries(['train','flight','trainBanner','flightBanner'].map(mode=>[mode,{
  href:'https://example.org/'+mode, subid:mode, rel:'sponsored noopener noreferrer'
}]));
const trains=await load('TrainVsFlight',{contextual:true,offers});
for (const [leg,city] of [['CTU-CKG','Chengdu'],['CKG-DYG','Zhangjiajie']]) {
  window.location.hash = '#leg='+leg;
  trains(); effects[0]();
  assert.ok(trains().html.match(/<option [^>]*selected[^>]*>([^<]*)<\/option>/)?.[1].includes(city));
}
window.location.hash='';

for(let i=0;i<30;i++){state[0]=i;state[2]='solo_light';assert.doesNotMatch(trains().html,/Ask a local/);state[2]='family_luggage';assert.match(trains().html,/Ask a local/)}
const {pairs} = require('../src/lib/tools/city-pairs.json');
for (const [i,pair] of pairs.entries()) {
  state[0]=i;
  for (const reverse of [false,true]) {
    state[1]=reverse;
    state[2]='solo_light';
    const {html}=trains();
    assert.match(html,/We may earn a commission[\s\S]*data-affiliate-subid="train(?:Banner)?"/);
    assert.equal(/data-affiliate-subid="flight(?:Banner)?"/.test(html),pair.hasDirectFlight,pair.id);
    assert.equal(html.match(/class="partner-panel"/g)?.length,1);
    assert.ok(html.includes('data-affiliate-subid="' + (html.includes('Consider flying') ? 'flightBanner' : 'trainBanner') + '"'));
    if (pair.hasDirectFlight) assert.equal(html.indexOf('Check flights')<html.indexOf('Check trains'),html.includes('Consider flying'));
    state[2]='family_luggage';
    assert.doesNotMatch(trains().html,/data-affiliate-subid/);
    assert.match(trains().html,/www.12306.cn/);
  }
}
const pay=await load('PaymentFeeCalculator');pay();state[0]='201';assert.match(pay().html,/6.03/);state[0]='200';assert.match(pay().html,/No platform fee/);
state[0]='1000000';
const largePayment=pay().html;
assert.match(largePayment,/1,030,000.00/);
assert.match(largePayment,/limits per transaction/);
assert.doesNotMatch(largePayment,/5000 payments/);
const trainAction = text => find(trains().tree, n => n.props.children === text);
state[0]=0;state[1]=false;state[2]='solo_light';
const editTransfer = value => find(trains().tree,n=>n.props.maxLength===4).props.onChange({target:{value}});
editTransfer('680');
assert.match(trains().html,/Enter whole minutes/);
editTransfer('55');
find(trains().tree,n=>n.props.type==='checkbox').props.onChange({target:{checked:true}});
assert.equal(state[3].railIn,'55');
trainAction('Restore city estimates').props.onClick();
assert.equal(state[3].railIn,'');
editTransfer('20');
find(trains().tree,n=>n.type==='select').props.onChange({target:{value:'1'}});
assert.equal(state[3].railOut,'');
const sim=await load('EsimReadinessChecker',{offer:{...offers.train,subid:'banner-esim-activation'}});
assert.match(sim().html,/carrier lock first/);
assert.doesNotMatch(sim().html,/partner-panel/);
state[0].isCarrierUnlocked=true;
assert.match(sim().html,/Compare roaming/);
assert.match(sim().html,/We may earn a commission[\s\S]*partner-panel[\s\S]*data-affiliate-subid="banner-esim-activation"/);
state[0].phoneProfileId='ANDROID_NO_ESIM';
assert.doesNotMatch(sim().html,/partner-panel/);
const budget=await load('TripBudget');
assert.match(budget().html,/390.00/);
assert.doesNotMatch(budget().html,/Ask a local/);
state[1]=true;
assert.match(budget().html,/Ask a local/);
const clickPlan = name => find(budget().tree, n => n.type==='button' && n.props.children[0]===name).props.onClick();
const applyRoom = () => clickPlan('Use ¥');
applyRoom();
assert.equal(state[0].room,'397.00');
clickPlan('Comfort');
assert.equal(state[0].room,'');
applyRoom();
assert.equal(state[0].room,'541.40');
find(budget().tree,n=>n.props.max===90).props.onChange({target:{value:'7'}});
clickPlan('Premium');
assert.equal(state[0].days,'7');
applyRoom();
assert.equal(state[0].room,'865.30');
find(budget().tree,n=>n.type==='select'&&n.props.value==='').props.onChange({target:{value:'palaceLow'}});
find(budget().tree,n=>n.props.type==='checkbox').props.onChange({target:{checked:true}});
assert.deepEqual(state[0].visits,['palaceLow','panda']);
assert.match(budget().html,/5,771.80/);
clickPlan('Economy');
assert.equal(state[0].room,'397.00');
assert.equal(state[0].days,'7');
assert.match(budget().html,/2,772.00/);
find(budget().tree,n=>n.props.children==='Reset all three plans and clear prices').props.onClick();
assert.equal(state[1],false);
assert.ok(state[3].every(b=>!b.room&&!b.visits&&b.wall==='skip'));
window.location.hash='#days=9';
budget();effects[0]();
assert.equal(state[0].days,'9');
assert.equal(state[0].wall,'skip');
assert.ok(state[3].every(b=>b.visits.includes('panda') && b.wall==='skip'));
assert.match(budget().html,/8 overnight stays/);
window.location.hash='';
const form=await load('CustomInquiryForm',{siteKey:''});assert.match(form().html,/consentCrossBorder/);effects[0]();assert.match(form().html,/closed until verification/);
state[3]='qualified_agency_lead';
assert.match(form().html,/within 24 hours/);
state[3]='diy_self_serve_guide';
assert.doesNotMatch(form().html,/within 24 hours/);
// Exercise the three-step request without a real Turnstile widget or external requests.
const requestForm=await load('CustomInquiryForm',{siteKey:'test-only'});
global.requestAnimationFrame=fn=>fn();
const values=new URLSearchParams({tripVision:'short',adults:'2',children:'1',estimatedDays:'10',lodging:'Boutique',interest:'History',destination:'Xi’an'});
global.FormData=class { constructor(){return values;} };
let payload;
global.fetch=async (path,options)=>{
  assert.equal(path,'/api/inquiries/');
  payload=JSON.parse(options.body);
  return Response.json({route:'qualified_agency_lead'},{status:201});
};
const advance=()=>requestForm().tree.props.onSubmit({preventDefault(){},currentTarget:{querySelectorAll(){return []}}});
await advance();
assert.match(requestForm().html,/at least 10 characters/);
values.set('tripVision','Please arrange a transfer to the station.');
await advance();
assert.match(requestForm().html,/Who is traveling/);
values.set('adults','50');
await advance();
assert.match(requestForm().html,/up to 50 people/);
values.set('adults','2');
await advance();
assert.match(requestForm().html,/How can we reach you/);
state[0]='simulated';
await advance();
assert.equal(payload,undefined);
values.set('consentCrossBorder','on');
await advance();
assert.deepEqual(payload.destinations,['Xi’an']);
assert.equal(payload.travelerCount,3);
assert.equal(payload.partyType,'family');
assert.equal(payload.estimatedDays,10);
assert.match(payload.tripVision,/Xi’an/);
assert.match(payload.tripVision,/Boutique/);
assert.match(payload.tripVision,/History/);
assert.equal(payload.consentCrossBorder,true);
assert.match(requestForm().html,/within 24 hours/);
const closedTrains=await load('TrainVsFlight',{contextual:true},false);
closedTrains();
state[2]='family_luggage';
assert.doesNotMatch(closedTrains().html,/plan-your-trip|Ask a local/);
const closedTrip=await load('TripBudget',{},false);
window.location.hash='#days=9';
closedTrip(); effects[0]();
assert.doesNotMatch(closedTrip().html,/plan-your-trip|Ask a local|connects cities in different provinces/);
const closedCheck=await load('TwovChecker',{contextual:true},false);
window.location.hash=link;
closedCheck(); effects[0]();
assert.doesNotMatch(closedCheck().html,/plan-your-trip|Ask a local/);
console.log('Tool view logic passed with simulated state. Hash cases, time, dates, closed visits, 30 routes, fees, device locks, consent and missing key.');
