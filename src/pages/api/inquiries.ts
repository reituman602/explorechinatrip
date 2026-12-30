import type { APIRoute } from 'astro';
import photos from '../../lib/photos.json';
import { validateAndClassifyInquiry, type CustomInquiryInput, type NormalizedInquiry } from '../../lib/inquiries';

export const prerender = false;

function reply(status:number,error:string) {
  return Response.json({error},{status,headers:{'Cache-Control':'no-store'}});
}

function validShape(value:unknown):value is CustomInquiryInput & {turnstileToken:string; destinations?: string[]} {
  if(!value||typeof value!=='object')return false;
  const v=value as Record<string,unknown>;
  const optional=(key:string,choices:string[])=>v[key]===undefined||typeof v[key]==='string'&&choices.includes(v[key]);
  const count=(n:unknown,max:number)=>n===undefined||(typeof n==='number'&&Number.isInteger(n)&&n>=1&&n<=max);
  return ['fullName','email','tripVision','turnstileToken'].every(k=>typeof v[k]==='string') &&
    (v.destinations === undefined || (Array.isArray(v.destinations) && v.destinations.every(city => typeof city === 'string' && approvedCities.includes(city)))) &&
    (v.turnstileToken as string).length<=2048 && !!v.turnstileToken &&
    optional('partyType',['solo','couple','family','group','unsure']) &&
    optional('serviceScope',['full_custom','private_driver_guide','route_check']) &&
    optional('budgetTierPerPersonDay',['under_150','mid_150_350','luxury_350_plus','unsure']) &&
    (v.travelTimeframe===undefined||v.travelTimeframe===''||typeof v.travelTimeframe==='string'&&/^\d{4}-(0[1-9]|1[0-2])$/.test(v.travelTimeframe)) &&
    count(v.travelerCount,50)&&count(v.estimatedDays,90);
}

const approvedCities = Object.values(photos).map(p => p.city);

// Keep free text and personal contact details inside D1, even when notification delivery fails.
async function notifyAdmin(env: RuntimeEnv, id: number,
  budget: NormalizedInquiry['budgetTierPerPersonDay'], travelers: number | null, selected: string[]) {
  const cities = approvedCities.filter(name => selected.includes(name));
  const text = ['询单 #' + id, '人均日预算：' + budget, '人数：' + (travelers ?? '未填'),
    '城市：' + (cities.join('、') || '未选')].join('\n');
  try {
    const res = await fetch('https://api.telegram.org/bot' + env.TELEGRAM_BOT_TOKEN + '/sendMessage', {
      method: 'POST', headers: {'Content-Type':'application/json'}, signal: AbortSignal.timeout(7000),
      body: JSON.stringify({ chat_id: env.TELEGRAM_ADMIN_CHAT_ID, text, protect_content: true,
        link_preview_options: { is_disabled: true } })
    });
    if (!res.ok || !(await res.json() as {ok:boolean}).ok) throw new Error();
    // Only the operator reviewing the request can mark an actual partner dispatch.
  } catch {
    console.error('Check pending inquiry', id);
  }
}

export const POST:APIRoute=async({request,locals,url})=>{
  if (!__INQUIRIES_OPEN__) return reply(503,'Introductions are closed.');
  if(!request.headers.get('content-type')?.startsWith('application/json'))return reply(415,'JSON required.');
  if(request.headers.get('origin') && request.headers.get('origin')!==url.origin)return reply(403,'Invalid origin.');
  if(Number(request.headers.get('content-length'))>16384)return reply(413,'Request too large.');
  let input:unknown;
  try{
    const text=await request.text();
    if(text.length>16384)return reply(413,'Request too large.');
    input=JSON.parse(text);
  }catch{return reply(400,'Invalid JSON.')}
  if(!validShape(input))return reply(400,'Check your trip details and verification.');
  const env=locals.runtime?.env;
  const ip=request.headers.get('CF-Connecting-IP');
  if(!ip||!env?.DB||!env.TURNSTILE_SECRET_KEY||!env.IP_HASH_SALT||!env.TELEGRAM_BOT_TOKEN||!env.TELEGRAM_ADMIN_CHAT_ID)
    return reply(503,'Requests are temporarily unavailable.');
  try{
    const verify=await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify',{
      method:'POST',signal:AbortSignal.timeout(8000),
      body:new URLSearchParams({secret:env.TURNSTILE_SECRET_KEY,response:input.turnstileToken,remoteip:ip})
    });
    const check=await verify.json() as {success:boolean;hostname:string;action:string};
    if(!verify.ok||!check.success||check.hostname!==url.hostname||check.action!=='inquiry')return reply(403,'Verification failed. Please retry.');
    const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(env.IP_HASH_SALT+'|'+ip));
    const hash=Array.from(new Uint8Array(bytes),n=>n.toString(16).padStart(2,'0')).join('');
    const now=new Date();
    const result=validateAndClassifyInquiry({...input,sourcePage:'/plan-your-trip/'},now);
    if(!result.ok)return reply(400,result.error);
    const day=now.toISOString().slice(0,10);
    const db=env.DB;
    const limit=await db.prepare(`INSERT INTO submit_rate_limits(ip_hash,window_date) VALUES (?,?)
      ON CONFLICT(ip_hash,window_date) DO UPDATE SET submit_count=submit_count+1
      WHERE submit_count<3 RETURNING submit_count`).bind(hash,day).first();
    if(!limit)return reply(429,'Daily request limit reached. Try again tomorrow.');
    const d=result.data;
    const [, ,insert]=await db.batch([
      db.prepare('DELETE FROM custom_inquiries WHERE expires_at <= ?').bind(now.toISOString()),
      db.prepare('DELETE FROM submit_rate_limits WHERE window_date < ?').bind(day),
      db.prepare(`INSERT INTO custom_inquiries
        (full_name,email,trip_vision,party_type,service_scope,budget_tier_per_person_day,travel_timeframe,
        traveler_count,estimated_days,estimated_total_usd,source_page,consent_cross_border,consent_timestamp,expires_at,routing_bucket,ip_hash)
        VALUES (?,?,?,?,?,?,?,?,?,?,?,1,?,?,?,?)`).bind(d.fullName,d.email,d.tripVision,d.partyType,d.serviceScope,
        d.budgetTierPerPersonDay,d.travelTimeframe,d.travelerCount,d.estimatedDays,d.estimatedTotalUsd,d.sourcePage,
        d.consentTimestamp,d.expiresAt,d.routingBucket,hash)
    ]);
    locals.runtime.ctx.waitUntil(notifyAdmin(env,insert.meta.last_row_id,d.budgetTierPerPersonDay,d.travelerCount,input.destinations ?? []));
    return Response.json({route:d.routingBucket},{status:201,headers:{'Cache-Control':'no-store'}});
  }catch{return reply(503,'Could not process your request. Please try again later.')}
};
