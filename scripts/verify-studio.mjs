import assert from 'node:assert/strict';
import {mkdtempSync,cpSync,readFileSync,mkdirSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createArticle,copyText,openEditor,saveEditor,placement} from './ops/editor.mjs';
import {studio,upload,saveHome} from './ops/manage.mjs';
import {checkPreview,execute,fingerprint,releaseStatus} from './ops/release.mjs';
import sharp from 'sharp';

const cwd=process.cwd();
const tmp=mkdtempSync(join(tmpdir(),'ect-studio-'));
try{
  for(const dir of ['src/content/guides','src/lib','public/photos'])mkdirSync(join(tmp,dir),{recursive:true});
  cpSync('src/content/guides',join(tmp,'src/content/guides'),{recursive:true});
  for(const file of ['home','uploads','placements','photos','guide-photos'])cpSync('src/lib/'+file+'.json',join(tmp,'src/lib/'+file+'.json'));
  const bytes=readFileSync('public/photos/beijing.webp').toString('base64');
  process.chdir(tmp);
  const image={bytes,author:'Test photographer',alt:'A test copy of the Great Wall image',license:'CC0',source:'https://example.org/source',rights:true};
  await assert.rejects(upload({...image,rights:false}));
  await assert.rejects(upload({...image,bytes:'AAAA'}));
  const {id}=await upload(image);
  assert.equal((await sharp(readFileSync('public/photos/'+id+'-sm.webp')).metadata()).width,400);
  const banner=Object.values(JSON.parse(readFileSync('src/lib/placements.json'))).find(s=>s.banner);
  assert.equal(placement(banner,{...banner,banner:{...banner.banner,photo:id}}).banner.photo,id);
  const copy=copyText('china-hotels-for-foreigners');
  assert.ok(copy.body.length>100);
  assert.doesNotMatch(copy.body,/import |<Affiliate/);
  const slug='studio-test-page';
  const value={category:'itineraries',slug,cover:id,body:copy.body,
    title:'Studio test article',h1:'A new test itinerary',description:'This is a test article to check the local content workflow.',
    quickAnswer:'Only used inside a temporary test directory.',verifiedDate:'2025-01-01',nextReviewDate:'2025-02-01',
    sourceTitle:'Test source',agency:'Example',url:'https://example.org/',publishedDate:'2024-12-01'};
  for(const invalid of [{slug:'../bad'},{slug:'con'},{category:'blog'},{cover:'fake'},{url:'javascript:alert(1)'},{body:value.body+'\n\n{process.env.X}'}])assert.throws(()=>createArticle({...value,...invalid}));
  const {path}=createArticle(value);
  assert.throws(()=>createArticle(value));
  const first=openEditor(slug);
  assert.equal(first.value.cover,id);
  const edited=saveEditor({id:slug,revision:first.revision,value:{...first.value,sourceTitle:'Changed test source',cover:''}});
  assert.equal(edited.value.sourceTitle,'Changed test source');
  assert.equal(edited.value.cover,'');
  const {home}=studio();
  const next=structuredClone(home.value);next.views[0][0]=id;next.featured=[path];next.href=path;
  assert.throws(()=>saveHome({...home,value:{...next,href:'https://example.com/'}}));
  const saved=saveHome({...home,value:next});
  assert.throws(()=>saveHome(home));
  assert.deepEqual(saveHome({...saved,restore:saved.versions[0]}).value,home.value);
  const h=fingerprint(['src']);
  writeFileSync('src/lib/home.json','{}');
  assert.notEqual(h,fingerprint(['src']));
  const release={source:h,output:'dist',account:'a',live:'live',branch:'main'};
  checkPreview(release,release);
  for(const key of Object.keys(release))assert.throws(()=>checkPreview(release,{...release,[key]:'other'}));
  for(const action of ['production','rollback','preview','bad'])await assert.rejects(execute(action,{}));
  // Exercise the publishing state machine using only scripts and responses in the temporary fixture.
  const originalFetch=globalThis.fetch;
  const {CLOUDFLARE_ACCOUNT_ID:account,CLOUDFLARE_API_TOKEN:token}=process.env;
  try{
    process.env.CLOUDFLARE_ACCOUNT_ID='a'.repeat(32);
    process.env.CLOUDFLARE_API_TOKEN='fixture';
    for(const dir of ['dist','scripts','node_modules/vitest','node_modules/wrangler/bin'])mkdirSync(dir,{recursive:true});
    writeFileSync('dist/index.html','fixture');
    writeFileSync('node_modules/vitest/vitest.mjs','');
    for(const script of ['check-launch','build','verify-build','verify-editor','verify-studio'])writeFileSync('scripts/'+script+'.mjs','');
    writeFileSync('node_modules/wrangler/bin/wrangler.js', "const branch=process.argv[process.argv.indexOf('--branch')+1];if(!['ops-preview','main'].includes(branch))process.exit(1);console.log('https://'+(branch==='main'?'bbbbbbbb':'aaaaaaaa')+'.explorechinatrip.pages.dev')");
    let live='11111111',rolledBack=false;
    globalThis.fetch=async(url,opts)=>{
      const mode=new URL(url).searchParams.get('env');
      const id=mode==='preview'?'aaaaaaaa':'bbbbbbbb';
      let result={name:'explorechinatrip',production_branch:'main',canonical_deployment:{id:live}};
      if(mode)result=[{url:'https://'+id+'.explorechinatrip.pages.dev',id,environment:mode,latest_stage:{status:'success'}}];
      if(url.endsWith('/deployments/11111111'))result={environment:'production',latest_stage:{status:'success'}};
      if(url.endsWith('/deployments/11111111/rollback'))rolledBack=opts.method==='POST';
      return Response.json({success:true,result});
    };
    const prod={confirm:'explorechinatrip.com'},rollback={confirm:'rollback explorechinatrip.com'};
    await assert.rejects(execute('production',prod));
    await execute('preview',{confirm:'preview'});
    assert.ok(releaseStatus().preview);
    writeFileSync('dist/index.html','different');
    await assert.rejects(execute('production',prod));
    writeFileSync('dist/index.html','fixture');
    await execute('production',prod);
    assert.ok(releaseStatus().production);
    assert.equal(releaseStatus().rollback,live);
    await assert.rejects(execute('rollback',rollback));
    live='bbbbbbbb';
    await execute('rollback',rollback);
    assert.ok(rolledBack);
    assert.equal(releaseStatus().rollback,undefined);
  }finally{
    globalThis.fetch=originalFetch;
    if(account===undefined)delete process.env.CLOUDFLARE_ACCOUNT_ID;else process.env.CLOUDFLARE_ACCOUNT_ID=account;
    if(token===undefined)delete process.env.CLOUDFLARE_API_TOKEN;else process.env.CLOUDFLARE_API_TOKEN=token;
  }
  console.log('Studio checks passed: uploads, covers, copy/create, sources, homepage restore, preview and deployment guards.');
}finally{
  process.chdir(cwd);
  rmSync(tmp,{recursive:true,force:true,maxRetries:3});
}
