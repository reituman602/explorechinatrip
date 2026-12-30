import {readFileSync, readdirSync, mkdirSync, writeFileSync, renameSync, existsSync} from 'node:fs';
import {createHash,randomUUID} from 'node:crypto';
import {createProcessor} from '@mdx-js/mdx';
import remarkGfm from 'remark-gfm';
import {checkedTarget} from '../../src/lib/partner-url.mjs';
import {loadFeatures} from '../features.mjs';

const folder='src/content/guides/', config='src/lib/placements.json';
const read=file=>readFileSync(file,'utf8');
const hash=s=>createHash('sha256').update(s).digest('hex');
const processor=createProcessor({remarkPlugins:[remarkGfm]});
export const photos=readdirSync('public/photos').filter(f=>/^[a-z0-9-]+-sm\.webp$/.test(f)).map(f=>f.slice(0,-8));
const fields={title:[10,70],h1:[10,170],description:[40,165],quickAnswer:[20,650],verifiedDate:[10,10],nextReviewDate:[10,10]};
const check=(ok,msg)=>{if(!ok)throw Error(msg)};
const validateText=(s,min,max)=>check(typeof s==='string'&&s.trim().length>=min&&s.length<=max&&!/[\x00-\x1f]/.test(s),'请检查文本长度 '+min+'–'+max+'，不允许换行');
function split(raw) {
  const match=raw.replaceAll('\r\n','\n').match(/^---\n([\s\S]+?)\n---\n([\s\S]*)$/);
  check(match,'无法读取文章头部');
  const [,header,body]=match;
  const values={body};
  for(const key in fields){
    const line=header.match(new RegExp('^'+key+': (.+)$','m'))[1];
    values[key]=JSON.parse(line);
  }
  values.cover=JSON.parse(header.match(/^cover: (.+)$/m)?.[1]||'""');
  if(/^managed: true$/m.test(header)){
    const [ref]=JSON.parse(header.match(/^officialSources: (.+)$/m)[1]);
    Object.assign(values,{sourceTitle:ref.title,agency:ref.agency,url:ref.url,publishedDate:ref.publishedDate});
  }
  return {header,values};
}

// Only Markdown prose is editable. New JSX, imports, expressions or executable attributes are rejected.
function signature(body) {
  const tokens=[];
  function walk(n){
    if(n.type.startsWith('mdx') || n.type==='html') {
      tokens.push([n.type,body.slice(n.position.start.offset,n.position.end.offset)]);
    }
    if(n.url)check(/^(https:\/\/|\/(?!\/)|#|mailto:)/i.test(n.url)&&!/[\\\s]/.test(n.url),'仅支持 HTTPS、站内链接或邮件地址');
    n.children?.forEach(walk);
  }
  walk(processor.parse(body));
  return JSON.stringify(tokens);
}
export function article(raw,data) {
  const {header,values}=split(raw);
  let updated=header;
  if(data.cover!==undefined){
    check(data.cover===''||photos.includes(data.cover),'封面图片不存在');
    updated=updated.replace(/^cover: .+\n?/m,'').trimEnd();
    if(data.cover)updated+='\ncover: '+JSON.stringify(data.cover);
  }
  if(values.sourceTitle!==undefined){
    validateText(data.sourceTitle,3,220);validateText(data.agency,2,120);
    const ref=new URL(data.url);
    check(ref.protocol==='https:'&&!ref.username&&!ref.password,'需要 HTTPS 官方来源');
    check(/^\d{4}-\d\d-\d\d$/.test(data.publishedDate)&&new Date(data.publishedDate).toISOString().slice(0,10)===data.publishedDate&&data.publishedDate<=data.verifiedDate,'来源发布日期不能晚于核查日');
    const source={title:data.sourceTitle,agency:data.agency,url:ref.href,publishedDate:data.publishedDate};
    updated=updated.replace(/^officialSources: .+$/m,()=> 'officialSources: '+JSON.stringify([source]));
    check(!/^#\s/m.test(data.body),'正文请从二级标题 ## 开始');
  }
  for(const [key,limits] of Object.entries(fields)){
    validateText(data[key],...limits);
    updated=updated.replace(new RegExp('^'+key+': .+$','m'),()=>key+': '+JSON.stringify(data[key]));
  }
  for(const key of ['verifiedDate','nextReviewDate'])check(/^\d{4}-\d\d-\d\d$/.test(data[key])&&new Date(data[key]).toISOString().slice(0,10)===data[key],'日期无效');
  check(data.nextReviewDate>data.verifiedDate&&data.verifiedDate<=new Date().toLocaleDateString('sv-SE'),'核查日不能在未来，下次复核日须更晚');
  check(data.verifiedDate>=header.match(/^datePublished: "(.+)"/m)[1],'核查日早于发布日期');
  updated=updated.replace(/^dateModified: .+$/m,'dateModified: "'+data.verifiedDate+'"');
  check(typeof data.body==='string'&&data.body.trim().length>=100&&!/^---\s*$/m.test(data.body),'正文过短或包含分隔符，请用 *** 分隔段落');
  check(signature(values.body)===signature(data.body),'请保留原有组件、导入、注释及表达式，不允许添加代码');
  return '---\n'+updated+'\n---\n'+data.body.trimEnd()+'\n';
}
export function placement(old,data){
  check(typeof data.enabled==='boolean'&&typeof data.go==='boolean','开关无效');
  const target=data.target.trim();
  if(target || !['klook','airalo'].includes(old.partner))checkedTarget(old.partner,target);
  const item={...old,enabled:data.enabled,go:data.go,target};
  if(old.banner){
    const b=data.banner;
    check(photos.includes(b.photo),'请选择图库中的照片');
    validateText(b.title,2,85);validateText(b.detail,5,240);validateText(b.action,2,50);
    item.banner={...old.banner,photo:b.photo,title:b.title,detail:b.detail,action:b.action};
  }
  return item;
}
function resolve(id){
  check(typeof id==='string'&&/^[a-z0-9-]+$/.test(id),'未知项目');
  const items=JSON.parse(read(config));
  if(Object.hasOwn(items,id))return {file:config,items,value:items[id]};
  const name=readdirSync(folder,{recursive:true}).find(f=>f.replaceAll('\\','/').endsWith('/'+id+'.mdx'));
  check(name,'未找到文章');
  const file=folder+name;
  return {file,value:split(read(file)).values};
}
export function catalog(){
  const {settings,partners}=loadFeatures();
  return {photos,items:JSON.parse(read(config)),partners,defaults:{airalo:settings.PUBLIC_AIRALO_URL,klook:settings.PUBLIC_KLOOK_MUTIANYU_URL}};
}
const backup=id=>'.ops-history/'+id;
const versions=id=>existsSync(backup(id))?readdirSync(backup(id)).filter(f=>/^\d+-[a-f0-9-]+\.json$/.test(f)).sort().reverse():[];
export function openEditor(id){
  const {value}=resolve(id);
  return {value,revision:hash(JSON.stringify(value)),versions:versions(id).slice(0,30)};
}
export function saveEditor({id,revision,value,restore}){
  const {file,items,value:old}=resolve(id);
  check(hash(JSON.stringify(old))===revision,'此项目已修改，请重新打开后编辑');
  if(restore){
    check(versions(id).includes(restore),'无效的备份版本');
    value=JSON.parse(read(backup(id)+'/'+restore));
  }
  let next;
  if(items){
    items[id]=placement(old,value);
    next=JSON.stringify(items,null,2)+'\n';
  }else next=article(read(file),value);
  if(next!==read(file)){
    mkdirSync(backup(id),{recursive:true});
    writeFileSync(backup(id)+'/'+Date.now()+'-'+randomUUID()+'.json',JSON.stringify(old),{flag:'wx'});
    const tmp=file+'.'+randomUUID()+'.tmp';
    writeFileSync(tmp,next,{flag:'wx'});
    renameSync(tmp,file);
  }
  return openEditor(id);
}

export function copyText(id){
  const {value:{body}}=resolve(id);
  const blocks=[];
  function scan(node){
    if(node.type.startsWith('mdx')||node.type==='html')blocks.push(node.position);
    else node.children?.forEach(scan);
  }
  scan(processor.parse(body));
  let prose=body;
  for(const {start,end} of blocks.reverse())prose=prose.slice(0,start.offset)+prose.slice(end.offset);
  return {body:prose.replace(/\n{3,}/g,'\n\n').trim()};
}
export function createArticle(data){
  const {category,slug}=data;
  check(['guides','visa','compare','itineraries'].includes(category),'请选择分类');
  check(typeof slug==='string'&&/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)&&slug.length<=75&&!/(?:20\d\d)|^(?:con|prn|aux|nul|com\d|lpt\d|home|index|404|terms|privacy-policy|methodology|plan-your-trip|china-trip-date-planner|china-trip-cost-calculator)$/.test(slug),'网址仅限小写字母、数字和连字符，不能包含年份或保留字');
  check(!Object.hasOwn(JSON.parse(read(config)),slug)&&!readdirSync(folder,{recursive:true}).some(f=>f.replaceAll('\\','/').endsWith('/'+slug+'.mdx')),'网址已使用');
  const meta={category,slug,managed:true,primaryAffiliate:'none',pageMonetizationMode:'none',
    datePublished:data.verifiedDate,dateModified:data.verifiedDate,officialSources:[{title:''}]};
  for(const k in fields)meta[k]=data[k];
  const raw='---\n'+Object.entries(meta).map(([key,v])=>key+': '+JSON.stringify(v)).join('\n')+'\n---\n\n';
  const content=article(raw,data);
  writeFileSync(folder+category+'/'+slug+'.mdx',content,{flag:'wx'});
  return {path:'/'+category+'/'+slug+'/'};
}
