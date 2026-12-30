// Run with Node 22.13+ from the repository root. No external network or production D1.
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { build } from 'esbuild';

const closed=await build({entryPoints:['src/pages/api/inquiries.ts'],define:{__INQUIRIES_OPEN__:'false'},bundle:true,write:false,format:'esm',platform:'node'});
const {POST:closedPost}=await import('data:text/javascript;base64,'+Buffer.from(closed.outputFiles[0].contents).toString('base64'));
const {outputFiles}=await build({entryPoints:['src/pages/api/inquiries.ts'],define:{__INQUIRIES_OPEN__:'true'},bundle:true,write:false,format:'esm',platform:'node'});
const {POST}=await import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].contents).toString('base64'));
const db=new DatabaseSync(':memory:');
db.exec(readFileSync('migrations/0001_custom_inquiries.sql','utf8'));
const DB={
  prepare(sql){
    const stmt=db.prepare(sql);
    return {bind(...params){return {
      first:()=>stmt.get(...params),
      run:()=>({meta:{last_row_id:stmt.run(...params).lastInsertRowid}})
    }}};
  },
  batch:stmts=>stmts.map(s=>s.run())
};
const tasks=[], messages=[];
let offline=false;
const url=new URL('https://example.org/api/inquiries/');
const locals={runtime:{
  env:{DB,IP_HASH_SALT:'test',TURNSTILE_SECRET_KEY:'test',TELEGRAM_BOT_TOKEN:'test',TELEGRAM_ADMIN_CHAT_ID:'test'},
  ctx:{waitUntil(work){tasks.push(work)}}
}};
globalThis.fetch=async (path,{body})=>{
  if(path.includes('siteverify'))return Response.json({success:body.get('response')==='verified',hostname:url.hostname,action:'inquiry'});
  assert.ok(path.startsWith('https://api.telegram.org/'));
  if(offline)return new Response(null,{status:503});
  messages.push(JSON.parse(body));return Response.json({ok:true});
};
const valid={destinations:['Beijing','Xi’an'],travelerCount:3,fullName:'Test Person',email:'private@example.org',tripVision:'Beijing. Test Person private@example.org +1 555 555 1234',consentCrossBorder:true,partyType:'family',turnstileToken:'verified'};
async function send(changes={},ip='192.0.2.1'){
  const request=new Request(url,{method:'POST',headers:{'Content-Type':'application/json','CF-Connecting-IP':ip},body:JSON.stringify({...valid,...changes})});
  const res=await POST({url,request,locals});
  await Promise.all(tasks.splice(0));
  return res.status;
}
const blocked=await closedPost({url,locals,request:new Request(url,{method:'POST',headers:{'Content-Type':'application/json','CF-Connecting-IP':'192.0.2.1'},body:JSON.stringify(valid)})});
assert.equal(blocked.status,503);
assert.equal(db.prepare('SELECT count(*) AS n FROM custom_inquiries').get().n,0);
assert.equal(tasks.length,0);
assert.equal(await send({turnstileToken:'invalid'}),403);
assert.equal(await send({partyType:'unknown'}),400);
assert.equal(await send({destinations:['name@example.org']}),400);
assert.equal(await send({consentCrossBorder:false},'192.0.2.2'),400);
for(let i=0;i<4;i++)assert.equal(await send({email:'invalid'}),400);
assert.equal(db.prepare('SELECT count(*) AS n FROM submit_rate_limits').get().n,0);
assert.equal(messages.length,0);
assert.equal(await send(),201);
assert.equal(messages.length,1);
assert.ok(messages[0].protect_content);
assert.equal(messages[0].text,'询单 #1\n人均日预算：unsure\n人数：3\n城市：Beijing、Xi’an');
assert.doesNotMatch(JSON.stringify(messages),/Test Person|private@|555|verified|qualified_agency/);
const row=db.prepare('SELECT * FROM custom_inquiries').get();
assert.equal(row.routing_bucket,'qualified_agency_lead');
assert.equal(row.status,'new');
assert.match(row.ip_hash,/^[a-f0-9]{64}$/);
db.exec("UPDATE custom_inquiries SET expires_at='2000-01-01'");
assert.equal(await send({travelerCount:1,partyType:'solo',budgetTierPerPersonDay:'under_150'}),201);
assert.equal(db.prepare('SELECT routing_bucket FROM custom_inquiries').get().routing_bucket,'diy_self_serve_guide');
offline=true;
assert.equal(await send(),201);
assert.equal(await send(),429);
assert.equal(db.prepare("SELECT count(*) AS n FROM custom_inquiries WHERE status='new'").get().n,2);
assert.equal(db.prepare('SELECT count(*) AS n FROM custom_inquiries').get().n,2);
db.close();
console.log('Inquiry checks passed including simulated Telegram failure (one expected pending log).');
