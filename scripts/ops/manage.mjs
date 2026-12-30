import {readFileSync,writeFileSync,mkdirSync,readdirSync,renameSync,existsSync,unlinkSync} from 'node:fs';
import {createHash,randomUUID} from 'node:crypto';
import sharp from 'sharp';
import {photos} from './editor.mjs';

const read=p=>JSON.parse(readFileSync(p,'utf8'));
const config='src/lib/home.json',uploads='src/lib/uploads.json',history='.ops-history/_homepage';
const hash=value=>createHash('sha256').update(JSON.stringify(value)).digest('hex');
function atomic(file,value){
  const tmp=file+'.'+randomUUID()+'.tmp';
  writeFileSync(tmp,JSON.stringify(value,null,2)+'\n',{flag:'wx'});
  renameSync(tmp,file);
}
function check(ok,msg){if(!ok)throw Error(msg)}
function text(s,max,min=1){
  check(typeof s==='string'&&s.trim().length>=min&&s.length<=max&&!/[\x00-\x1f]/.test(s),'请检查文字长度 '+min+' 至 '+max+' 字符');
  return s.trim();
}
export function studio(){
  const value=read(config);
  const media={...read('src/lib/photos.json'),...read('src/lib/guide-photos.json'),...read(uploads)};
  const versions=existsSync(history)?readdirSync(history).filter(s=>/^\d+-[a-f0-9-]+\.json$/.test(s)).sort().reverse().slice(0,30):[];
  return {media,home:{value,revision:hash(value),versions}};
}
export function saveHome({value,revision,restore}){
  const {home,media}=studio();
  check(home.revision===revision,'首页已被修改，请先刷新');
  if(restore){
    check(home.versions.includes(restore),'找不到备份');
    value=read(history+'/'+restore);
  }
  const pages=readdirSync('src/content/guides',{recursive:true}).filter(f=>f.endsWith('.mdx')).map(f=>'/'+f.replaceAll('\\','/').slice(0,-4)+'/');
  const targets=[...pages,'/tools/china-trip-cost-calculator/','/tools/china-trip-date-planner/','/itineraries/first-time-china-10-day-itinerary/#days-57--xian-three-nights'];
  function link(url,allowed=targets){check(allowed.includes(url),'链接须指向已有页面');return url}
  function photo(id){check(typeof id==='string'&&Object.hasOwn(media,id)&&photos.includes(id),'照片不存在');return id}
  function rows(list,count,convert){
    check(Array.isArray(list)&&list.length===count,'请保留 '+count+' 项');
    return list.map(convert);
  }
  const next={
    heading:text(value.heading,32),accent:text(value.accent,18),lede:text(value.lede,210),cta:text(value.cta,36),href:link(value.href),
    views:rows(value.views,5,([id,label])=>[photo(id),text(label,55)]),
    destinations:rows(value.destinations,6,([id,label,caption,url])=>[photo(id),text(label,35),text(caption,65),link(url)]),
    featured:value.featured.map(url=>link(url,pages))
  };
  check(new Set(next.views.map(([id])=>id)).size===5,'轮播图不能重复');
  check(new Set(next.destinations.map(d=>d[3])).size===6,'目的地链接不能重复');
  check(next.featured.length<=3&&new Set(next.featured).size===next.featured.length,'最多推荐三篇不同文章');
  if(hash(next)!==revision){
    mkdirSync(history,{recursive:true});
    writeFileSync(history+'/'+Date.now()+'-'+randomUUID()+'.json',JSON.stringify(home.value),{flag:'wx'});
    atomic(config,next);
  }
  return studio().home;
}
export async function upload({bytes,author,alt,license,source,rights}){
  check(rights===true&&['Own work','CC0','Licensed'].includes(license),'请确认可公开使用此图');
  author=text(author,90);alt=text(alt,220,8);
  source=source?.trim()||'';
  if(source||license==='CC0'){
    check(/^https:\/\//.test(source)&&source.length<1000,'请填写公开来源 HTTPS 链接');
    const u=new URL(source);
    check(!u.username&&!u.password,'不能含账号信息');
    source=u.href;
  }
  check(typeof bytes==='string','请选择图片');
  const buffer=Buffer.from(bytes,'base64');
  check(buffer.length<=8388608,'图片不能超过 8 MB');
  const input=sharp(buffer,{limitInputPixels:25000000});
  const meta=await input.metadata();
  check(['jpeg','png','webp'].includes(meta.format)&&(meta.pages??1)===1,'仅支持静态 JPEG、PNG 或 WebP');
  const {data,info:{width,height}}=await input.rotate().resize({width:1800,height:1800,fit:'inside',withoutEnlargement:true}).webp({quality:85}).toBuffer({resolveWithObject:true});
  check(width>=800&&height>=450,'请上传至少 800 × 450 像素的图片');
  const small=await sharp(data).resize(400).webp({quality:80}).toBuffer();
  const id='img-'+randomUUID().slice(0,12),base='public/photos/'+id;
  const created=[];
  try{
    for(const [suffix,content] of [['.webp',data],['-sm.webp',small]]){
      writeFileSync(base+suffix,content,{flag:'wx'});created.push(base+suffix);
    }
    atomic(uploads,{...read(uploads),[id]:{author,alt,source,license,width,height}});
    photos.push(id);
    return {id};
  }catch(e){created.forEach(file=>unlinkSync(file));throw e}
}
