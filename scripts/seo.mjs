import { readFileSync, writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import sharp from 'sharp';

const preview = 'https://explorechinatrip.pages.dev/*';
const directive = '  X-Robots-Tag: noindex, nofollow';
export function indexingEnabled(settings, branch = process.env.CF_PAGES_BRANCH) {
  const flag = settings.PUBLIC_INDEXING_ENABLED || 'false';
  assert.ok(['true','false'].includes(flag),'PUBLIC_INDEXING_ENABLED must be true or false');
  return flag === 'true' && (!branch || branch === 'main');
}

// Keep public/_headers safe for tests, including builds run directly through Astro.
export function checkHeaders(headers, enabled) {
  const rules = headers.replaceAll('\r','').split('\n');
  const restrictions = rules.filter(line => /^\s*x-robots-tag\s*:/i.test(line));
  assert.deepEqual(restrictions,[directive],'Unexpected X-Robots-Tag. Check the release environment.');
  assert.equal(rules[rules.indexOf(directive)-1], enabled ? preview : '/*',
    'Indexing rules do not match the intended deployment');
  assert.ok(headers.replaceAll('\r','').includes('/*\n'+(enabled ? '' : directive+'\n')+'  X-Content-Type-Options: nosniff'),
    'Global security headers must apply on every hostname');
}
export function headersForBuild(source, enabled) {
  checkHeaders(source,false);
  const headers=source.replaceAll('\r','').replace('/*\n'+directive,
    enabled ? preview+'\n'+directive+'\n\n/*' : '/*\n'+directive);
  checkHeaders(headers,enabled);
  return headers;
}

// Static pages first imported on 2026-12-30. Bump only on significant edits.
// Article and calculator dates come directly from their published JSON-LD.
const standalone = {
  '/':'2026-12-30', '/visa/':'2026-12-30', '/guides/':'2026-12-30',
  '/compare/':'2026-12-30', '/itineraries/':'2026-12-30',
  '/about/':'2026-12-30', '/contact/':'2026-12-30',
  '/methodology/':'2026-12-30', '/privacy-policy/':'2026-12-30',
  '/terms/':'2026-12-30', '/plan-your-trip/':'2026-12-30'
};
export async function finishSeo(settings) {
  const enabled=indexingEnabled(settings);
  const read = path => readFileSync('dist/'+path,'utf8');
  writeFileSync('dist/_headers',headersForBuild(read('_headers'),enabled));
  const sitemap=read('sitemap-0.xml').replace(/<loc>([^<]+)<\/loc>/g,(loc,url)=>{
    const path=new URL(url).pathname;
    const html=read(path.slice(1)+'index.html');
    assert.doesNotMatch(html,/<meta\b[^>]*\bnoindex\b/i,path);
    const json=html.match(/<script type="application\/ld\+json">(.+?)<\/script>/s);
    const schema=JSON.parse(json[1])['@graph'][2];
    const date=schema?.dateModified ?? standalone[path];
    assert.match(date??'',/^\d{4}-\d{2}-\d{2}$/, 'Missing lastmod for '+path);
    assert.equal(new Date(date).toISOString().slice(0,10),date);
    return loc+'<lastmod>'+date+'</lastmod>';
  });
  writeFileSync('dist/sitemap-0.xml',sitemap);
  writeFileSync('dist/sitemap.xml',sitemap);
  console.log(enabled ? 'Search indexing enabled for the custom domain only.' : 'Testing mode: noindex on every host.');

  // ICO directory with PNG frames from the existing vector mark.
  const sizes=[16,32,48];
  const header=Buffer.alloc(6+16*sizes.length);
  header.writeUInt16LE(1,2);
  header.writeUInt16LE(sizes.length,4);
  const frames=[];
  let offset=header.length;
  for(const size of sizes){
    const frame=await sharp('public/mark.svg',{density:192}).resize(size,size).png().toBuffer();
    const i=6+16*frames.length;
    header[i]=header[i+1]=size;
    header.writeUInt16LE(1,i+4);
    header.writeUInt16LE(32,i+6);
    header.writeUInt32LE(frame.length,i+8);
    header.writeUInt32LE(offset,i+12);
    frames.push(frame);
    offset+=frame.length;
  }
  writeFileSync('dist/favicon.ico',Buffer.concat([header,...frames]));
}
