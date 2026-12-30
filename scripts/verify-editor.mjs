import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync,mkdirSync,copyFileSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {catalog,article,openEditor,saveEditor,placement} from './ops/editor.mjs';
import {inventory} from './ops/data.mjs';
import {redirects} from '../src/lib/partner-url.mjs';
const home=process.cwd();
const {items}=catalog();
for(const item of Object.values(items))assert.deepEqual(placement(item,item),item);
for(const row of inventory().reviews.filter(r=>r.last)){
  const id=row.path.split('/').at(-2);
  const raw=readFileSync('src/content/guides'+row.path.slice(0,-1)+'.mdx','utf8');
  const {value}=openEditor(id);
  article(raw,value);
  assert.throws(()=>article(raw,{...value,body:value.body+'\n\n{process.env.SECRET}\n'}));
}
assert.throws(()=>openEditor('../.env.local'));
const key='banner-hotels-shanghai';
for(const target of ['https://invalid.example/','https://www.trip.com/hotels/?url=https://evil.test','http://www.trip.com/hotels/','https://www.trip.com@bad.test/']) {
  assert.throws(()=>placement(items[key],{...items[key],target}));
}
const scratch=mkdtempSync(join(tmpdir(),'ect-editor-'));
try {
  for(const path of ['src/lib','src/content/guides/compare'])mkdirSync(join(scratch,path),{recursive:true});
  for(const path of ['src/lib/placements.json','src/content/guides/compare/china-hotels-for-foreigners.mdx'])copyFileSync(path,join(scratch,path));
  process.chdir(scratch);
  for(const id of [key,'china-hotels-for-foreigners']){
    const original=openEditor(id);
    const value=structuredClone(original.value);
    if(id===key){
      value.go=false;value.enabled=false;value.banner.action='Test new CTA';
      value.target='https://www.trip.com/hotels/';
      assert.equal(redirects({[id]:value},{trip:true},{}).size,0);
    }else value.body+='\n\nTest paragraph.\n';
    const saved=saveEditor({id,revision:original.revision,value});
    assert.notEqual(saved.revision,original.revision);
    assert.throws(()=>saveEditor({id,revision:original.revision,value}));
    const restored=saveEditor({id,revision:saved.revision,restore:saved.versions[0]});
    assert.deepEqual(restored.value,original.value);
  }
} finally {
  process.chdir(home);
  rmSync(scratch,{recursive:true,force:true});
}
console.log('All article/placement validations, local saves, conflicts, restores and destination checks passed.');
