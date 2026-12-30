import {readFileSync, readdirSync, existsSync, statSync} from 'node:fs';
import {loadFeatures} from '../features.mjs';

const read = file => readFileSync(file,'utf8');
export function inventory(){
  const {partners,inquiriesOpen,ga4Id} = loadFeatures();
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
  return {pages,slots,reviews,partners,inquiriesOpen, analytics:Boolean(ga4Id),
    built:available?statSync('dist/index.html').mtime.toISOString():null};
}

export async function report(days,{property,token}={},request=fetch) {
  if (!token || !/^\d+$/.test(property||'')) return {state:'未连接 GA4 报表。需在本地配置属性 ID 和只读访问令牌。'};
  if (![7,30,90].includes(Number(days))) throw Error('Invalid reporting period');
  const query=async(dimensions,metric)=>{
    const res=await request('https://analyticsdata.googleapis.com/v1beta/properties/'+property+':runReport',{
      method:'POST',redirect:'error',signal:AbortSignal.timeout(12000),
      headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},
      body:JSON.stringify({dateRanges:[{startDate:(Number(days)-1)+'daysAgo',endDate:'today'}],
        dimensions:dimensions.map(name=>({name})),metrics:[{name:metric}],
        dimensionFilter:{filter:{fieldName:'hostName',stringFilter:{matchType:'EXACT',value:'explorechinatrip.com'}}}})
    });
    if(!res.ok)throw Error(String(res.status));
    const {rows=[]}=await res.json();
    return rows.map(row=>[...row.dimensionValues.map(d=>d.value),Number(row.metricValues[0].value)]);
  };
  try {
    const [views,events,placement]=await Promise.all([
      query(['pagePath'],'screenPageViews'),
      query(['pagePath','eventName'],'eventCount'),
      query(['customEvent:subid','eventName'],'eventCount')
    ]);
    return {state:'已连接 GA4',views,events,placement};
  }catch(e){return {state:'GA4 报表读取失败。检查令牌有效期、权限、网络和 subid 自定义维度。'+(/^\d{3}$/.test(e.message)?e.message:'')}}
}
