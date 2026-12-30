import {randomUUID} from 'node:crypto';
import {openEditor,saveEditor,photos,catalog,copyText,createArticle} from './editor.mjs';
const token=randomUUID();
let job={state:'idle',message:'尚未运行本地构建'};
import {execute,releaseStatus} from './release.mjs';
import {studio,saveHome,upload} from './manage.mjs';
let writing=false;
function launch(action,payload){
  job={state:'running',message:'正在准备操作'};
  execute(action,payload,message=>{job.message=message}).then(
    message=>{job={state:'done',message}},
    e=>{job={state:'failed',message:e.message.slice(0,180)}}
  );
  return job;
}
import {createServer} from 'node:http';
import {readFileSync} from 'node:fs';
import {spawn} from 'node:child_process';
import {loadEnv} from 'vite';
import {inventory,report} from './data.mjs';
const host='127.0.0.1',port=4360,address=host+':'+port;
const files={'/studio.js':['studio.js','text/javascript'],'/editor.js':['editor.js','text/javascript'],'/':['index.html','text/html'],'/ops.css':['ops.css','text/css'],'/ops.js':['ops.js','text/javascript']};
const cache = new Map();
const server=createServer(async(req,res)=>{
  res.setHeader('Cache-Control','no-store');
  res.setHeader('Referrer-Policy','no-referrer');
  res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('Content-Security-Policy',"default-src 'self'; frame-ancestors 'none'; object-src 'none'; base-uri 'none'; form-action 'none'");
  const reject=code=>{res.writeHead(code);res.end()};
  if(!['GET','POST'].includes(req.method)||req.headers.host!==address||!['none','same-origin',undefined].includes(req.headers['sec-fetch-site']))return reject(403);
  try{
    if(req.method==='POST'){
      if(req.headers.origin!=='http://'+address || req.headers['x-ect-admin']!==token || req.headers['content-type']!=='application/json')return reject(403);
      if(job.state==='running')return reject(409);
      res.setHeader('Content-Type','application/json');
      const writes={'/create':createArticle,'/save':saveEditor,'/upload':upload,'/home':saveHome};
      const actions=['/build','/preview','/production','/rollback'];
      if(!Object.hasOwn(writes,req.url)&&!actions.includes(req.url))return reject(404);
      let source='';
      req.setEncoding('utf8');
      const limit=req.url==='/upload'?11300000:180000;
      for await(const chunk of req){source+=chunk;if(source.length>limit)return reject(413)}
      if(writing||job.state==='running')return reject(409);
      writing=true;
      try{
        const body=JSON.parse(source);
        const result=actions.includes(req.url)?launch(req.url.slice(1),body):await writes[req.url](body);
        return res.end(JSON.stringify(result));
      }catch(e){res.statusCode=400;return res.end(JSON.stringify({error:e.message.slice(0,250)}))}
      finally{writing=false}
    }
    if(req.url.startsWith('/photo/')&&photos.includes(req.url.slice(7))){
      res.setHeader('Content-Type','image/webp');
      return res.end(readFileSync('public/photos/'+req.url.slice(7)+'-sm.webp'));
    }
    if(Object.hasOwn(files,req.url)){
      const [file,type]=files[req.url];
      res.setHeader('Content-Type',type+'; charset=utf-8');
      return res.end(readFileSync(new URL(file,import.meta.url)));
    }
    if(req.headers['x-ect-admin']!=='local')return reject(403);
    res.setHeader('Content-Type','application/json');
    if(req.url==='/catalog')return res.end(JSON.stringify({...catalog(),...studio(),release:releaseStatus(),token}));
    if(req.url==='/job')return res.end(JSON.stringify(job));
    if(req.url.startsWith('/copy/'))return res.end(JSON.stringify(copyText(req.url.slice(6))));
    if(req.url.startsWith('/edit/'))return res.end(JSON.stringify(openEditor(req.url.slice(6))));
    if(req.url==='/inventory')return res.end(JSON.stringify(inventory()));
    const days=req.url.match(/^\/stats\/(7|30|90)$/)?.[1];
    if(!days)return reject(404);
    if(!(cache.get(days)?.expires>Date.now())){
      const {ECT_GA4_PROPERTY_ID:property,ECT_GA4_ACCESS_TOKEN:token}=loadEnv('production',process.cwd(),'ECT_GA4_');
      cache.set(days,{expires:Date.now()+60000,value:report(days,{property,token})});
    }
    return res.end(JSON.stringify(await cache.get(days).value));
  }catch{return reject(500)}
});
server.listen(port,host,()=>{
  const url='http://'+address+'/';
  console.log('Explore China Trip · '+url+' · Ctrl+C to stop');
  if(process.argv.includes('--open') && process.platform==='win32')
    spawn('explorer.exe',[url],{windowsHide:true,stdio:'ignore'}).unref();
});
