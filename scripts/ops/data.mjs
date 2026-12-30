import {readFileSync, readdirSync, existsSync, statSync} from 'node:fs';
import {loadFeatures} from '../features.mjs';

const read = file => readFileSync(file,'utf8');
export function inventory(){
  const {settings,partners,inquiriesOpen} = loadFeatures();
  const pages=[], slots=[], reviews=[];
  const registry=JSON.parse(read('src/lib/placements.json'));
  const root='src/content/guides/';
  for(const file of readdirSync(root,{recursive:true}).filter(f=>f.endsWith('.mdx'))){
    const source=read(root+file);
    const field=k=>source.match(new RegExp('^'+k+': "(.+)"','m'))?.[1];
    const path='/'+field('category')+'/'+field('slug')+'/';
    reviews.push({path, title:field('title'),last:field('verifiedDate'),due:field('nextReviewDate'),
      todo:[...source.matchAll(/TODO_VERIFY:\s*([^\n]*?)\s*\*\//g)].map(m=>m[1])});
  }
  reviews.push({path:'/visa/hainan-visa-free-guangzhou-transit/',title:'复核广州白云中转海南实施细则与行李流程',due:'2027-02-01',todo:[]});
  reviews.sort((a,b)=>a.due.localeCompare(b.due));
  const available=existsSync('dist/index.html');
  const files=available?readdirSync('dist',{recursive:true}).filter(f=>f.endsWith('.html')):[];
  for(const file of files){
    const path='/'+file.replaceAll('\\','/').replace(/index\.html$/,'');
    const html=read('dist/'+file);
    const card=html.match(/property="og:image" content="https:\/\/explorechinatrip.com(\/og\/[a-z0-9-]+\.png)"/)?.[1];
    const title=html.match(/<title>(.*?)<\/title>/)?.[1].replace(' | Explore China Trip','').replaceAll('&amp;','&');
    pages.push({path,title,card:!!card&&existsSync('dist'+card),index:!html.includes('noindex, follow'),tool:html.includes('<astro-island ')&&path!='/plan-your-trip/'});
    const add=(id,partner,alternate='')=>slots.push({path,id,partner,alternate});
    for(const [,tag,id] of html.matchAll(/(<a [^>]*data-affiliate-subid="([^"]+)"[^>]*>)/g)){
      const host=new URL(tag.match(/href="([^"]+)"/)[1],'https://explorechinatrip.com').hostname;
      const partner=({'www.trip.com':'Trip.com','www.viator.com':'Viator','www.getyourguide.com':'GYG','klook.tpm.li':'Klook'})[host]??({trip:'Trip.com',viator:'Viator',gyg:'GYG',airalo:'Airalo',klook:'Klook'})[registry[id]?.partner]??host;
      add(id,partner,id==='banner-rail-search'?'rail-search':id==='flight-search'?'banner-flight-search':'');
    }
    if (path==='/guides/china-esim-vpn/' && html.includes('banner-esim-activation')) add('banner-esim-activation','Airalo');
  }
  return {pages,slots,reviews,partners,inquiriesOpen, analytics:settings.PUBLIC_PLAUSIBLE_ENABLED==='true',
    built:available?statSync('dist/index.html').mtime.toISOString():null};
}

export async function report(days,key,request=fetch) {
  if (!key) return {state:'未连接报表。未配置本地统计密钥。'};
  if(![7,30,90].includes(Number(days))) throw Error('Invalid reporting period');
  const end = new Date();
  const start = new Date(end);
  start.setDate(start.getDate()-Number(days)+1);
  const range = [start,end].map(date=>date.toLocaleDateString('sv-SE'));
  const query=async(metrics,dimensions,filters=[])=>{
    const res=await request('https://plausible.io/api/v2/query',{
      method:'POST',redirect:'error',signal:AbortSignal.timeout(12000),
      headers:{'Content-Type':'application/json',Authorization:'Bearer '+key},
      body:JSON.stringify({site_id:'explorechinatrip.com',date_range:range,metrics,dimensions,filters,pagination:{limit:1000}})
    });
    if(!res.ok)throw Error(String(res.status));
    const {results}=await res.json();
    return results.map(({dimensions,metrics})=>[...dimensions,metrics[0]]);
  };
  try {
    const [views,events,placement]=await Promise.all([
      query(['pageviews'],['event:page']),
      query(['events'],['event:page','event:goal']),
      query(['events'],['event:props:subid','event:goal'],[['is','event:goal',['affiliate_click','banner_view']]])
    ]);
    return {state:'已连接 Plausible',views,events,placement};
  }catch(e){return {state:'报表读取失败。检查密钥、权限、网络、目标及 subid 设置 '+(/^\d{3}$/.test(e.message)?e.message:'')}}
}
