import {spawn} from 'node:child_process';
import {readFileSync,readdirSync,existsSync,statSync,mkdirSync,renameSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {parseEnv} from 'node:util';

const project='explorechinatrip',domain=project+'.com',previewBranch='ops-preview';
const store='.ops-history/release.json';
const history=()=>existsSync(store)?JSON.parse(readFileSync(store,'utf8')):{};
const digest=s=>createHash('sha256').update(s).digest('hex');
function credentials(){
  const vars=existsSync('.env.ops')?parseEnv(readFileSync('.env.ops','utf8')):{};
  const id=process.env.CLOUDFLARE_ACCOUNT_ID||vars.CLOUDFLARE_ACCOUNT_ID;
  const token=process.env.CLOUDFLARE_API_TOKEN||vars.CLOUDFLARE_API_TOKEN;
  if(/^[a-f0-9]{32}$/i.test(id)&&token?.trim()&&!/REPLACE_|TODO_VERIFY/i.test(token))return {id,token};
}
export function releaseStatus(){
  const {preview,production,rollback}=history();
  return {configured:!!credentials(),preview:preview?.url,production:production?.url,rollback:rollback?.id};
}
export function fingerprint(roots){
  const hash=createHash('sha256');
  for(const path of roots){
    if(!existsSync(path))continue;
    const paths=statSync(path).isDirectory()?readdirSync(path,{recursive:true}).sort().map(f=>path+'/'+f):[path];
    for(const p of paths)if(statSync(p).isFile())hash.update(JSON.stringify([p,digest(readFileSync(p))]));
  }
  return hash.digest('hex');
}
const sources=()=>fingerprint(['src','public','astro.config.mjs','package.json','package-lock.json','tsconfig.json','scripts','wrangler.toml','.env','.env.local','.env.production','.env.production.local']);
function run(args,env=process.env){
  return new Promise((resolve,reject)=>{
    const proc=spawn(process.execPath,args,{windowsHide:true,stdio:['ignore','pipe','pipe'],env});
    let log='';
    for(const pipe of [proc.stdout,proc.stderr])pipe.on('data',s=>{log=(log+s).slice(-12000);process.stdout.write(s)});
    proc.once('error',reject);
    proc.once('close',code=>code===0?resolve(log):reject(Error('操作失败，请查看运营台启动窗口的日志')));
  });
}
export function checkPreview(previous,current){
  if(!previous||['account','branch','source','output','live'].some(k=>!current[k]||previous[k]!==current[k]))
    throw Error('构建产物、源文件、项目或线上版本已变化，请重新发布预览');
}
export async function execute(action,{confirm}={},progress=()=>{}){
  if(!['build','preview','production','rollback'].includes(action))throw Error('无效操作');
  if(action!=='build'&&confirm!==(action==='preview'?'preview':action==='rollback'?'rollback '+domain:domain))throw Error('未确认本次发布操作');
  const auth=credentials();
  if(action!=='build'&&!auth)throw Error('请先在本机 .env.ops 配置 Cloudflare 发布凭据');
  const source=sources();
  if(action==='build'||action==='preview'){
    for(const [label,...args] of [
      ['单元测试','node_modules/vitest/vitest.mjs','run','--dir','src'],
      ['发布配置','scripts/check-launch.mjs'],
      ['静态构建','scripts/build.mjs'],
      ['页面与链接','scripts/verify-build.mjs'],
      ['编辑器','scripts/verify-editor.mjs'],
      ['运营功能','scripts/verify-studio.mjs']
    ]){
      progress('正在检查 · '+label);
      await run(args);
    }
    if(source!==sources())throw Error('构建期间源文件发生变化，请重新构建');
    if(action==='build')return '本地测试、构建和校验通过，尚未发布';
  }
  const state=history();
  const api=async(path='',method='GET')=>{
    const r=await fetch('https://api.cloudflare.com/client/v4/accounts/'+auth.id+'/pages/projects/'+project+path,{
      headers:{Authorization:'Bearer '+auth.token},method,redirect:'error',signal:AbortSignal.timeout(20000)
    });
    if(!r.ok)throw Error('Cloudflare 请求失败 '+r.status+'，请检查项目、权限和部署记录');
    const data=await r.json();
    if(!data.success||!data.result)throw Error('未取得 Cloudflare 部署信息');
    return data.result;
  };
  progress('正在核对 Cloudflare 项目');
  const remote=await api(),branch=remote.production_branch,live=remote.canonical_deployment;
  if(remote.name!==project||!branch||branch===previewBranch)throw Error('项目或发布分支与预期不符');
  const account=digest(auth.id);
  if(action==='rollback'){
    const back=state.rollback;
    if(!back||back.account!==account||back.from!==live?.id||!back.id||!/^[-a-f0-9]+$/i.test(back.id))throw Error('线上版本已变化，无法使用本地回退记录');
    const old=await api('/deployments/'+back.id);
    if(old.environment!=='production'||old.latest_stage?.status!=='success')throw Error('目标版本不可回退');
    await api('/deployments/'+back.id+'/rollback','POST');
    delete state.rollback;delete state.preview;delete state.production;
  }else{
    const info={account,branch,live:live?.id||'empty',source,output:fingerprint(['dist'])};
    if(action==='production')checkPreview(state.preview,info);
    if(!existsSync('dist/index.html')||source!==sources())throw Error('缺少构建或内容已变动');
    progress(action==='preview'?'正在上传独立预览':'正在上传正式站');
    const out=await run(['node_modules/wrangler/bin/wrangler.js','pages','deploy','dist','--project-name',project,'--branch',action==='preview'?previewBranch:branch,'--commit-dirty=true'],
      {...process.env,CLOUDFLARE_ACCOUNT_ID:auth.id,CLOUDFLARE_API_TOKEN:auth.token,CI:'true'});
    const url=out.match(/https:\/\/[a-f0-9]{6,}\.explorechinatrip\.pages\.dev\b/i)?.[0];
    if(!url)throw Error('上传已执行，未识别部署 URL，请在 Cloudflare 核对后再操作');
    const deployments=await api('/deployments?env='+action);
    const deployed=deployments.find(d=>d.url===url&&d.environment===action&&d.latest_stage?.status==='success');
    if(!deployed)throw Error('上传已执行，暂未确认部署成功，请到 Cloudflare 核对');
    if(action==='preview')state.preview={...info,url};
    else{
      state.production={url};
      state.rollback=live?.id?{id:live.id,from:deployed.id,account}:null;
      delete state.preview;
    }
  }
  mkdirSync('.ops-history',{recursive:true});
  writeFileSync(store+'.tmp',JSON.stringify(state));
  renameSync(store+'.tmp',store);
  return {preview:'云端预览已发布，请打开预览核对',production:'正式站已发布',rollback:'已请求回退至前一个正式版本，请核对线上站点'}[action];
}
