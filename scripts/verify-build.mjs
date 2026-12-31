import {checkHeaders, headersForBuild, indexingEnabled} from './seo.mjs';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import assert from 'node:assert/strict';

const read = path => readFileSync('dist/'+path,'utf8');
import {redirects, partnerUrl, goPath} from '../src/lib/partner-url.mjs';
import { loadFeatures } from './features.mjs';
const { inquiriesOpen, partners, settings, ga4Id } = loadFeatures();
checkHeaders(read('_headers'),indexingEnabled(settings));
const sourceHeaders=readFileSync('public/_headers','utf8');
const liveHeaders=headersForBuild(sourceHeaders,true);
assert.throws(()=>checkHeaders(sourceHeaders,true));
assert.throws(()=>checkHeaders(liveHeaders,false));
assert.equal(indexingEnabled({PUBLIC_INDEXING_ENABLED:'true'},'dev'),false);
assert.equal(indexingEnabled({PUBLIC_INDEXING_ENABLED:'true'},'main'),true);
assert.equal(indexingEnabled({},'main'),false);
const ico=readFileSync('dist/favicon.ico');
assert.equal(ico.readUInt16LE(2),1);
assert.equal(ico.readUInt16LE(4),3);
const registry=JSON.parse(readFileSync('src/lib/placements.json'));
const go=redirects(registry,partners,settings);
assert.equal(read('_redirects').trim(),Array.from(go,([src,dest])=>src+' '+dest+' 302').join('\n'));
const origin='https://explorechinatrip.com';
const files=readdirSync('dist',{recursive:true}).filter(f=>f.endsWith('.html')).map(f=>f.replaceAll('\\','/'));
const pages=new Map(files.map(file=>['/'+file.replace(/index\.html$/,''),read(file)]));
const paths=[...pages.keys()].filter(path=>path!=='/404.html');
const llms=read('llms.txt');
const sitemap=read('sitemap-0.xml');
assert.equal(read('sitemap.xml'),sitemap);
assert.equal(sitemap.match(/<lastmod>/g)?.length,sitemap.match(/<loc>/g)?.length);
const includes=JSON.parse(read('_routes.json')).include;
assert.deepEqual(includes,['/api/inquiries','/api/inquiries/']);
const articles=readdirSync('src/content/guides',{recursive:true}).filter(f=>f.endsWith('.mdx')).map(f=>'/'+f.replaceAll('\\','/').slice(0,-4)+'/');
assert.ok(articles.length>=19);
assert.equal(paths.length,13+articles.length);
for(const path of articles)assert.ok(pages.has(path),path);
const home=JSON.parse(readFileSync('src/lib/home.json'));
for(const path of [home.href,...home.destinations.map(d=>d[3]),...home.featured])assert.ok(pages.get('/').includes('href="'+path+'"'),path);
for(const [id] of [...home.views,...home.destinations])assert.ok(pages.get('/').includes('/photos/'+id+'.webp'),id);
const shanghai = '/guides/shanghai-trip-planner/';
assert.ok(pages.has(shanghai));
for (const from of ['/itineraries/first-time-china-10-day-itinerary/', '/itineraries/china-14-day-itinerary/']) {
  assert.ok(pages.get(from).includes(shanghai), from);
}
const comparison = pages.get('/compare/china-private-guide-driver-cost/');
assert.ok(comparison.includes('id="compare-quotes"'));
const quoteLinks = comparison.match(/<a\s[^>]*>/g) ?? [];
for (const link of quoteLinks) assert.doesNotMatch(link, /data-affiliate-subid|rel="[^"]*sponsored/);
const viatorSources = quoteLinks.filter(link=>link.includes('www.viator.com'));
assert.equal(viatorSources.length,18);
assert.equal(new Set(viatorSources).size, viatorSources.length);
for (const city of ['Beijing','Shanghai','Xian','Chengdu','Chongqing','Zhangjiajie']) {
  assert.equal(viatorSources.filter(link=>link.includes('/tours/'+city+'/')).length,3,city);
}
for (const link of viatorSources) assert.match(link, /href="https:\/\/www\.viator\.com\/tours\/[^"?#]+"/);
assert.ok(pages.has('/404.html'));
const indexCount=paths.length - (inquiriesOpen ? 0 : 1);
assert.equal(sitemap.match(/<loc>/g)?.length,indexCount);
assert.equal(llms.match(/^- \[/gm)?.length,indexCount);
assert.doesNotMatch(llms+sitemap,/\/404[./]/);
const categories=['/visa/','/guides/','/compare/','/itineraries/'];
const policies=['/privacy-policy/','/terms/'];
assert.ok(read('robots.txt').includes('Sitemap: '+origin+'/sitemap-index.xml'));
const rules=JSON.parse(readFileSync('src/lib/twov/rules.2026-08-20.json'));
const hainan=JSON.parse(readFileSync('src/lib/twov/hainan.json'));
for (const [slug, codes] of [
  ['240-hour-transit-without-visa',rules.countries.twov57],
  ['china-visa-free-countries',rules.countries.unilateral30d.codes],
  ['hainan-visa-free-guangzhou-transit',hainan.codes],
]) {
  const list=pages.get('/visa/'+slug+'/').split('eligible passports · ')[1]?.split('</details>')[0];
  assert.equal(list?.match(/<li[ >]/g)?.length,codes.length,slug);
}
const rail=pages.get('/guides/china-high-speed-trains-12306-vs-trip/').split('id="travel-times"')[1]?.split('</tbody>')[0];
assert.equal(rail?.match(/scope="row"/g)?.length,30);
const photos=JSON.parse(readFileSync('src/lib/guide-photos.json'));
for(const [id,photo] of Object.entries(photos)){
  const credits=pages.get('/methodology/');
  assert.ok(credits.includes('id="credit-'+id+'"') && credits.includes(photo.source),id);
  assert.ok([...pages.values()].some(html=>html.includes('src="/photos/'+id+'.webp"') &&
    html.includes('/photos/'+id+'-sm.webp 400w') && html.includes('/methodology/#credit-'+id)),id);
  assert.ok(existsSync('dist/photos/'+id+'-sm.webp'),id);
}
const locations=JSON.parse(readFileSync('src/lib/photos.json'));
for (const [id,p] of Object.entries(locations)) {
  assert.ok(p.license && p.author && pages.get('/methodology/').includes(p.source),id);
  assert.ok(existsSync('dist/photos/'+id+'.webp') && existsSync('dist/photos/'+id+'-sm.webp'),id);
}
const hainanPage=pages.get('/visa/hainan-visa-free-guangzhou-transit/');
assert.equal(new Set(hainan.codes).size,81);
assert.equal(hainan.codes.length,81);
assert.ok(hainan.codes.includes('US') && hainanPage.includes('United States'));
assert.equal(hainan.effective,'2026-12-18');
assert.equal(hainan.baiyunEffective,'2027-02-01');
assert.ok(hainanPage.includes('18 December 2026') && hainanPage.includes('1 February 2027'));
// Protect the decision aids across copy edits without pinning their headings.
const hainanBody = hainanPage.split('<div class="prose">')[1].split('<section class="sources">')[0];
assert.match(hainanBody, /href="https:\/\/www\.csair\.com\//);
assert.match(hainanBody, /separate (tickets|bookings)/i);
const wall = pages.get('/compare/mutianyu-great-wall-tour-cost/');
assert.match(wall, /href="https:\/\/www\.busda\.com\//);
const costs = [...wall.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/g)]
  .map(([, row]) => [...row.matchAll(/<td[^>]*>¥([\d,]+)<\/td>/g)]
    .map(([, value]) => Number(value.replaceAll(',', ''))))
  .filter(row => row.length >= 2);
assert.ok(costs.length >= 4, 'Missing adult ticket and coach comparisons');
for (const [one, two, four] of costs) {
  assert.deepEqual([two, four], [2 * one, 4 * one], 'Mutianyu 1/2/4 adult totals');
}
const routePage=pages.get('/itineraries/chengdu-chongqing-zhangjiajie/');
for(const item of ['#days=9','#route=chengdu-zhangjiajie','#leg=CTU-CKG','#leg=CKG-DYG','186 hours used, 54 left']){
  assert.ok(routePage.includes(item),item);
}
for(const city of ['chengdu','chongqing','zhangjiajie']){
  const planner='/guides/'+city+'-trip-planner/';
  assert.ok(pages.get('/guides/').includes(planner) && routePage.includes(planner) && pages.get(planner).includes('/itineraries/chengdu-chongqing-zhangjiajie/'),planner);
}
const cards=new Set();
let checkedLinks=0;
function checkLink(path,href){
  if(go.has(href)) return;
  const target=new URL(href,origin+path);
  if(target.origin!==origin)return;
  assert.ok(paths.includes(target.pathname)||href.startsWith('#'),path+' → '+href);
  if(target.pathname==='/tools/china-trip-cost-calculator/' && target.hash.startsWith('#days=')){
    assert.match(target.hash,/^#days=(7|9|10|14)$/);
  } else if(target.pathname==='/visa/240-hour-transit-without-visa/' && target.hash==='#route=chengdu-zhangjiajie'){
    assert.ok(pages.get(target.pathname).includes('TwovChecker'));
  } else if(target.pathname==='/guides/china-high-speed-trains-12306-vs-trip/' && target.hash.startsWith('#leg=')){
    assert.ok(JSON.parse(readFileSync('src/lib/tools/city-pairs.json')).pairs.some(p=>p.id===target.hash.slice(5)));
  } else if(target.hash)assert.ok(pages.get(target.pathname).includes('id="'+target.hash.slice(1)+'"'),path+' → '+href);
  checkedLinks++;
}
const tools = {
  '/visa/240-hour-transit-without-visa/':'TwovChecker',
  '/guides/china-payment-apps/':'PaymentFeeCalculator',
  '/guides/china-esim-vpn/':'EsimReadinessChecker',
  '/guides/china-high-speed-trains-12306-vs-trip/':'TrainVsFlight',
  '/tools/china-trip-date-planner/':'DatePlanner',
  '/tools/china-trip-cost-calculator/':'TripBudget',
  '/compare/china-private-guide-driver-cost/':'QuoteComparison',
  '/plan-your-trip/':'CustomInquiryForm'
};
if(!inquiriesOpen) {
  delete tools['/plan-your-trip/'];
  assert.doesNotMatch(llms+sitemap,/plan-your-trip/);
}
for(const [path,html] of pages){
  if(!inquiriesOpen) assert.doesNotMatch(html,/href="\/plan-your-trip\/"|CustomInquiryForm|Get matched with/);
  const url=origin+path;
  assert.ok(!/202\d|^\/en\/|^\/tools\/$/.test(path));
  if(path==='/404.html'||(!inquiriesOpen && path==='/plan-your-trip/')){
    assert.match(html,/name="robots" content="noindex/);
    assert.doesNotMatch(html,/rel="canonical"/);
  }else{
    assert.ok(llms.includes('('+url+')')&&sitemap.includes('<loc>'+url+'</loc>'),path);
    assert.ok(html.includes('rel="canonical" href="'+url+'"'),path);
  }
  assert.equal(html.match(/<h1[ >]/g)?.length,1,path);
  const graph=JSON.parse(html.match(/<script type="application\/ld\+json">(.+?)<\/script>/s)[1])['@graph'];
  assert.equal(html.includes('id="analytics-choice"'),Boolean(ga4Id),path);
  assert.ok(!html.includes('editor@explorechinatrip.com'),path);
  if (['/about/','/contact/','/terms/','/methodology/','/privacy-policy/'].includes(path)) {
    const body = html.match(/<main[^>]*>([\s\S]*?)<\/main>/)?.[1] ?? '';
    assert.match(body, /Bob Tong[^<]*Hangzhou, China/, path);
    assert.ok(body.includes('mailto:contact@explorechinatrip.com'),path);
  }
  if (['Article','WebApplication'].includes(graph[2]?.['@type'])) {
    assert.ok(sitemap.includes('<loc>'+url+'</loc><lastmod>'+graph[2].dateModified+'</lastmod>'),path);
    assert.ok(html.includes('datetime="'+graph[2].dateModified+'"'),path);
    if(graph[2].datePublished)assert.ok(html.includes('Published <time datetime="'+graph[2].datePublished+'"'),path);
  }
  assert.equal(graph[0]['@id'],origin+'/methodology/#org');
  assert.equal(graph[1]['@type'],'BreadcrumbList');
  const title = html.match(/<title>(.*?)<\/title>/)[1].replaceAll('&amp;', '&').replaceAll('&#39;', "'");
  assert.ok(title.length <= 70, title);
  const share=html.match(/<details [^>]*data-page-url="([^"]+)"[^>]*>([\s\S]*?)<\/details>/);
  if (html.includes('content="noindex, follow"')) assert.ok(!share,path);
  else {
    assert.equal(share?.[1],origin+path,path);
    const links=[...share[2].matchAll(/href="([^"]+)"/g)];
    assert.equal(links.length,4,path);
    for(const [,href] of links) {
      const target=new URL(href.replaceAll('&amp;','&'));
      const shared=target.searchParams.get('url')||target.searchParams.get('u')||target.searchParams.get('text')?.split(' ').at(-1);
      assert.equal(shared,origin+path,path);
    }
  }
  const card=html.match(/property="og:image" content="([^"]+)"/)[1];
  assert.ok(card.startsWith(origin+'/og/') && !cards.has(card));
  cards.add(card);
  const png=readFileSync('dist'+new URL(card).pathname);
  assert.deepEqual([png.readUInt32BE(16),png.readUInt32BE(20)],[1200,630]);
  assert.ok(html.includes('name="twitter:image" content="'+card+'"'));
  if(graph[2]?.['@type']==='Article'){
    const trail=graph[1].itemListElement;
    assert.equal(trail.length,3);
    assert.equal(trail[1].item,origin+'/'+path.split('/')[1]+'/');
    assert.equal(trail[2].item,url);
  }
  if(['TripBudget','DatePlanner'].includes(tools[path]))assert.equal(graph[2].offers.price,'0');
  assert.doesNotMatch(html,/AggregateRating|"@type":"Product"|REPLACE_|TODO_VERIFY/);
  for(const [,href] of html.matchAll(/<a [^>]*href="([^"]*)"/g))checkLink(path,href);
  const footer=html.match(/<footer>([\s\S]*?)<\/footer>/)?.[1];
  for(const href of ['/#tools','/about/','/contact/',...categories,...policies]){
    assert.ok(footer?.includes('href="'+href+'"'),path+' footer → '+href);
  }
  const island=html.match(/<astro-island [^>]+>/g)??[];
  assert.equal(island.length,tools[path]?1:0,path);
  if(island.length) {
    assert.ok(island[0].includes('client="idle"')&&island[0].includes('/'+tools[path]+'.'),path);
    const markup=html.split(island[0])[1].split('</astro-island>')[0];
    assert.match(markup,/<(select|input) /);
    if(tools[path]!=='CustomInquiryForm')assert.match(markup,/class="result"/);
    if(tools[path]==='TwovChecker'){
      const list=markup.split('<datalist id="passport-options">')[1].split('</datalist>')[0];
      assert.equal(list.match(/<option /g).length,rules.countries.twov57.length+1);
      const table=html.split('id="transit-areas"')[1].split('</table>')[0];
      assert.equal(table.match(/scope="row"/g).length,rules.provinces.length);
      for(const port of rules.ports)assert.ok(table.replaceAll('&#39;', "'").includes(port.name),port.name);
      assert.ok(html.includes('What changed')&&html.includes('Questions travelers ask'));
    }
    assert.ok(existsSync('dist'+island[0].match(/component-url="([^"]+)"/)[1]));
  }
  const main=html.split('<main id="main">')[1].split('</main>')[0];
  if(path==='/'){
    assert.equal(main.replaceAll('&amp;', '&').replaceAll('&#39;', "'").match(/<h1>(.*?)<\/h1>/)[1].replace(/<[^>]*>/g,''),home.heading+' to '+home.accent+'.');
    assert.equal(main.split('<div class="destinations">')[1].split('</section>')[0].match(/<a /g)?.length,6);
    assert.equal(main.split('<destination-gallery')[1].split('</destination-gallery>')[0].match(/<figure/g)?.length,5);
    assert.equal(main.match(/class="route-card"/g)?.length,4);
    assert.ok(main.includes('Why trust Explore China Trip?'));
    const steps=main.split('<div class="steps">')[1].split('</section>')[0];
    const columns=steps.split('<h3>').slice(1);
    assert.deepEqual(columns.map(c=>c.match(/<a /g)?.length),[4,5,4]);
    assert.match(columns[1],/Plan logistics/);
    assert.match(columns[2],/Compare &amp; book[\s\S]*href="\/itineraries\//);
  }
  if(path==='/itineraries/')assert.equal(main.match(/scope="row"/g)?.length,4);
  if(path==='/guides/china-esim-vpn/')assert.equal(main.match(/href="https:\/\/esimpingce.com\/"/g)?.length,1);
  if(articles.includes(path)){
    const raw=readFileSync('src/content/guides'+path.slice(0,-1)+'.mdx','utf8');
    if(/^faqHeading:/m.test(raw))assert.ok(main.includes(JSON.parse(raw.match(/^faqHeading: (.+)$/m)[1])),path);
    if(/^pageMonetizationMode: "inquiry_only"/m.test(raw)&&path.startsWith('/itineraries/'))assert.ok(main.includes('href="/compare/china-hotels-for-foreigners/"'),path);
  }
  if(categories.includes(path)){
    for(const article of paths.filter(p=>p!==path&&p.startsWith(path))){
      assert.ok(main.includes('href="'+article+'"'),path+' → '+article);
    }
  }
  if(path==='/plan-your-trip/'||path==='/404.html'){
    const expected=path==='/plan-your-trip/'?policies:['/','/visa/240-hour-transit-without-visa/','/tools/china-trip-date-planner/'];
    for(const href of expected)assert.ok(main.includes('href="'+href+'"'),path+' → '+href);
  }
  for(const [,src] of main.matchAll(/<img [^>]*src="(\/photos\/[^"]+)"/g)){
    assert.ok(existsSync('dist'+src),src);
  }
  if (inquiriesOpen && path==='/plan-your-trip/'){
    assert.equal(main.match(/data-step="/g)?.length,3);
    assert.equal(main.match(/name="destination"/g)?.length,7);
  }
  const inquiryOnly=articles.includes(path)&&/^pageMonetizationMode: "inquiry_only"/m.test(readFileSync('src/content/guides'+path.slice(0,-1)+'.mdx','utf8'));
  const placements = {
    '/guides/china-esim-vpn/': {'esim-china-plans':'airalo'},
    '/compare/china-hotels-for-foreigners/': {'hotels-chongqing':'trip','hotels-chengdu':'trip','hotels-beijing':'trip','hotels-xian':'trip','banner-hotels-shanghai':'trip'},
    '/visa/hainan-visa-free-guangzhou-transit/': {'hainan-sanya-arrival':'trip'},
    '/compare/mutianyu-great-wall-tour-cost/': {'mutianyu-coach':'viator','mutianyu-private':'viator','banner-mutianyu-day-trip':'klook'},

    '/guides/chengdu-trip-planner/': {'chengdu-panda-pickup':'gyg','chengdu-leshan':'viator'},
    '/guides/chongqing-trip-planner/': {'chongqing-rail':'trip','chongqing-hotel':'trip','chongqing-private':'viator'},
    '/guides/zhangjiajie-trip-planner/': {'zhangjiajie-flight':'trip','zhangjiajie-gate':'trip','zhangjiajie-forest':'viator'},
    '/guides/shanghai-trip-planner/': {'shanghai-rail':'trip','shanghai-bank':'trip','shanghai-airport':'trip'},
    '/guides/essential-china-apps-and-tickets/': {'xian-warriors':'viator'},
    '/guides/china-high-speed-trains-12306-vs-trip/': {'banner-rail-search':'trip','flight-search':'trip'},
  }[path] ?? {};
  const expected = Object.keys(placements).filter(id=>partners[placements[id]] && registry[id].enabled);
  assert.ok(expected.length <= (path==='/compare/china-hotels-for-foreigners/'?5:3), path);
  if (path==='/guides/china-esim-vpn/') {
    // Keep the activation banner gated independently of the editorial comparison link.
    const props = island[0].match(/ props="([^"]*)"/)[1].replaceAll('&quot;','"').replaceAll('&amp;','&');
    const id='banner-esim-activation';
    assert.ok(!main.split('</astro-island>')[0].split('<astro-island').at(-1).split('>').slice(1).join('>').includes('data-affiliate-subid'));
    if (partners.airalo && registry[id].enabled) {
      const link = registry[id].go ? goPath(id) : partnerUrl(registry[id],id,settings);
      assert.ok(props.includes(link) && props.includes('sponsored noopener noreferrer'));
    } else assert.ok(!props.includes('banner-esim-activation'));
  }
  assert.equal((main.match(/class="partner-panel"/g)??[]).length,expected.filter(id=>id.startsWith('banner-')).length,path);
  const ads = [...main.matchAll(/<a [^>]*data-affiliate-subid="([^"]+)"[^>]*>/g)];
  assert.deepEqual(ads.map(([,id])=>id).sort(),expected.sort(),path);
  for(const [tag,id] of ads){
    assert.match(tag,/rel="sponsored noopener noreferrer"/);
    const disclosure=main.indexOf('We may earn a commission');
    assert.ok(disclosure>=0 && disclosure<main.indexOf(tag),path);
    const href=tag.match(/href="([^"]+)"/)[1].replaceAll('&amp;','&');
    assert.equal(href,registry[id].go?goPath(id):partnerUrl(registry[id],id,settings));
    const url=new URL(go.get(href)??href);
    const partner=placements[id];
    const [host,params]={
      trip:['www.trip.com',{Allianceid:settings.PUBLIC_TRIP_ALLIANCE_ID,SID:settings.PUBLIC_TRIP_SID,trip_sub1:id,trip_sub3:settings.PUBLIC_TRIP_SUB3}],
      viator:['www.viator.com',{pid:settings.PUBLIC_VIATOR_PID,mcid:'42383',medium:'link',campaign:id}],
      gyg:['www.getyourguide.com',{partner_id:settings.PUBLIC_GYG_PARTNER_ID,utm_medium:'online_publisher',cmp:id}],
      airalo:[null,{sub_id:id}], klook:['klook.tpm.li',{sub_id:id}]
    }[partner];
    assert.equal(url.protocol,'https:');
    if(host) assert.equal(url.hostname,host);
    for(const [key,value] of Object.entries(params)) if(value) assert.equal(url.searchParams.get(key),value,id);
    if(partner==='airalo'||partner==='klook'){
      const original=new URL(registry[id].target || (partner==='airalo'?settings.PUBLIC_AIRALO_URL:settings.PUBLIC_KLOOK_MUTIANYU_URL));
      original.searchParams.set('sub_id',id);
      assert.equal(url.href,original.href);
    }
  }
  if(path!=='/')assert.equal(main.match(/href="\/plan-your-trip\/"/g)?.length??0,inquiriesOpen && inquiryOnly?1:0,path);
  if(graph[2]?.['@type']==='Article'){
    const sources=main.match(/<section class="sources">([\s\S]*?)<\/section>/)?.[1] ?? '';
    assert.ok(sources.includes('Last verified') && sources.includes(graph[2].dateModified),path);
    assert.ok(!main.includes('Next review scheduled'),path);
    assert.equal(sources.includes('<details'),graph[2].citation.length>3,path);
    assert.deepEqual([...sources.matchAll(/href="([^"]+)"/g)].map(m=>m[1].replaceAll('&amp;','&')),graph[2].citation,path);
  }
}
if(inquiriesOpen){
const consent=pages.get('/plan-your-trip/').split('<div class="consent">')[1].split('</div>')[0];
for(const href of policies)assert.ok(consent.includes('href="'+href));
for(const [,href] of consent.matchAll(/href="([^"]+)"/g))checkLink('/plan-your-trip/',href);
assert.match(consent,/<input [^>]*type="checkbox"[^>]*required[^>]*name="consentCrossBorder"/);
}
console.log(`Verified ${paths.length} pages + 404, ${checkedLinks} internal links, home columns, footer, consent, sitemap, llms.txt, schema, islands, monetization and API-only routing.`);
