import {editorUI} from './editor.js';
const $=id=>document.getElementById(id);
const panel=$('content'), storage='ect-admin-v1:';
const today=new Date().toLocaleDateString('sv-SE');
const link=(text,href)=>Object.assign(el('a',text),{href,target:'_blank',rel:'noopener noreferrer'});
function el(tag,text){const node=document.createElement(tag); if(text!=null)node.textContent=text;return node}
function local(path){return 'http://127.0.0.1:4350'+path}
async function get(path){
  const r=await fetch(path,{headers:{'X-ECT-Admin':'local'}});
  if(!r.ok)throw Error('读取失败');
  return r.json();
}
let data,stats={},tab='review',csv=[],month=today.slice(0,7);
const count=(rows,filter)=>rows?.filter(filter).reduce((sum,row)=>sum+row.at(-1),0);
const pct=(a,b)=>a!=null && b>0 ? (100*a/b).toFixed(1)+'%' : '—';
const events=(key,path)=>count(stats.events,([p,e])=>e===key&&(!path||path===p));
const views=path=>count(stats.views,([p])=>!path||p===path);
const name=p=>data.pages.find(x=>x.path===p)?.title||p;
const field=v=>v instanceof Node?v.textContent:String(v??'—');
function table(head,rows){
  const t=el('table'),box=el('div');
  box.className='grid';
  const header=t.createTHead().insertRow();
  for(const label of head)header.append(el('th',label));
  const body=t.createTBody(),q=$('search').value.toLowerCase();
  csv=[head];
  for(const row of rows){
    if(q&&!row.map(field).join(' ').toLowerCase().includes(q)) continue;
    csv.push(row);
    const tr=body.insertRow();
    for(const value of row)tr.insertCell().append(value??'—');
  }
  box.append(t);panel.append(box);
  if(csv.length===1)panel.append(el('p','没有匹配记录。'));
}
function render(){
  const {pages,reviews,slots,partners}=data;
  const due=reviews.filter(r=>r.due<=today).length;
  $('build').textContent=data.built?'本地构建 · '+new Date(data.built).toLocaleString():'请先运行 npm run build';
  $('cards').replaceChildren();
  for(const [label,value] of [['可索引 / 常规页面',pages.filter(x=>x.index).length+' / '+pages.filter(x=>x.path!='/404.html').length],['工具 / 推广位',pages.filter(x=>x.tool).length+' / '+slots.length],['已到复核日',due],['浏览量',views()],['联盟点击',events('affiliate_click')]]){
    const a=el('article',label);a.append(el('strong',value??'—'));$('cards').append(a);
  }
  $('notice').textContent=(data.analytics?'本地已开启正式域名事件发送。':'外部统计发送已关闭。')+' '+stats.state+' · 横线表示暂无数据。';
  document.querySelectorAll('nav button').forEach(b=>b.setAttribute('aria-pressed',String(tab===b.dataset.tab)));
  const editing=['articles','links','banners','media','home','publish'].includes(tab);
  $('build-tools').hidden=!editing;
  $('export').hidden=editing;
  $('filters').hidden=['launch','home','publish'].includes(tab);
  $('search').hidden=tab==='income';
  panel.replaceChildren();
  if(editing)editor.list(tab,data,$('search').value);
  if(tab==='review'){
    panel.append(el('p','按下次复核日排序。点击文章打开本地预览，展开待核项查看源码中的核价备注。'));
    table(['文章 / 专项','复核日期','上次核查','待核项'],reviews.map(r=>{
      const todos=el('details');todos.append(el('summary',r.todo.length+' 项'));
      r.todo.forEach(item=>todos.append(el('p',item)));
      const date=el('span',r.due);if(r.due<=today)date.className='due';
      return [link(r.title,local(r.path)),date,r.last,r.todo.length?todos:'—'];
    }));
  }
  if(tab==='traffic'){
    panel.append(el('p','点击率按联盟点击次数 ÷ 页面浏览量计算。工具使用仅计每次页面加载后的首次交互。确认后台已创建事件目标后再解读数据。'));
    table(['页面','浏览量','点击','点击率','工具使用','240h 校验','日历导出','分享菜单','询单成功'],pages.filter(p=>p.path!='/404.html').map(({title,path,tool})=>{
      const n=events('affiliate_click',path);return [link(title,local(path)),views(path),n,pct(n,views(path)),tool?events('tool_use',path):null,...['transit_check','calendar_export','share_open','inquiry_success'].map(x=>events(x,path))];
    }));
  }
  if(tab==='affiliate'){
    panel.append(el('p','同一交通位置的广告和文字版本分行统计。曝光按横幅按钮可见一半以上计，每次加载每个编号只计一次。'));
    table(['页面','平台','位置编号','曝光','点击','横幅点击率'],slots.flatMap(s=>[s.id,s.alternate].filter(Boolean).map(id=>{
      const n=k=>count(stats.placement,([i,e])=>i===id&&k===e);
      const visible=id.startsWith('banner-')?n('banner_view'):null;
      return [link(name(s.path),local(s.path)),s.partner,id,visible,n('affiliate_click'),pct(n('affiliate_click'),visible)];
    })));
  }
  if(tab==='income'){
    const m=el('input');m.type='month';m.value=month;m.setAttribute('aria-label','对账月');m.onchange=()=>{month=m.value||month;render()};
    panel.append(m,el('p','按确认月份录入各平台汇总，Klook 与 Airalo 按 Travelpayouts 品牌报表拆分。金额统一折算为美元。此表独立于顶部统计周期。'));
    table(['平台','平台点击','已确认订单','已确认佣金 USD','每次点击收益 USD'],['Trip.com','Viator','GYG','Klook','Airalo'].map(partner=>{
      const epc=el('span');
      const inputs=['点击','订单','佣金'].map(label=>{
        const input=el('input'),key=storage+month+partner+label;
        input.type='number';input.min='0';input.step=label==='佣金'?'0.01':'1';
        input.value=localStorage.getItem(key)||'';input.setAttribute('aria-label',partner+label);
        input.oninput=()=>{if(input.validity.valid)localStorage.setItem(key,input.value);update()};
        return input;
      });
      function update(){epc.textContent=inputs[0].value>0 && inputs[2].value && inputs.every(i=>i.validity.valid)?(inputs[2].value/inputs[0].value).toFixed(3):'—'}
      update();return [partner,...inputs,epc];
    }));
  }
  if(tab==='launch'){
    panel.append(el('h2','本地配置'),el('p','使用本地文件和构建结果，不代表生产状态。手动验收项仅在实际核对后勾选。'));
    const active=Object.keys(partners).filter(k=>partners[k]);
    panel.append(el('div','联盟 · '+(active.join(' / ')||'未配置')+'　 询单 · '+(data.inquiriesOpen?'开启':'关闭')+'　 OG 图片 · '+pages.filter(p=>p.card).length+' / '+pages.length));
    panel.append(el('h2','站长入口'));
    for(const [label,url] of [['Cloudflare','https://dash.cloudflare.com/'],['Search Console','https://search.google.com/search-console/'],['Bing','https://www.bing.com/webmasters/'],['Plausible','https://plausible.io/explorechinatrip.com'],['正式站','https://explorechinatrip.com/'],['本地预览',local('/')]])panel.append(link(label,url));
    for(const [title,items] of [['首发验收',['生产构建核对真实署名、五个联盟及询单关闭状态','HTTPS 与 www 单跳 301 保留路径和参数','编辑邮箱外部收发、SPF、DKIM、DMARC','核对线上分享卡、手机工具与追踪参数','统计后台收到页面访问和测试事件','GSC 验证并提交 sitemap-index.xml','确认正式站与构建一致后提交 IndexNow']],['开放询单之前',['核查地接资质、签订协议、24 小时报价实测','预览 D1 迁移、Turnstile、四个密钥与 Telegram 脱敏通知','确认每日清理和删除请求流程','人工回信、隐私披露和用户同意全流程验收']]]){
      panel.append(el('h2',title));
      for(const item of items){
        const label=el('label'),c=el('input');c.type='checkbox';c.checked=localStorage.getItem(storage+item)==='1';
        c.onchange=()=>localStorage.setItem(storage+item,c.checked?'1':'0');label.append(c,item);panel.append(label);
      }
    }
  }
}
$('export').onclick=()=>{
  const string=csv.map(row=>row.map(v=>{
    let s=v instanceof HTMLInputElement?v.value:field(v);
    if(/^[=+@\-\t\r]/.test(s))s="'"+s;
    return '"'+s.replaceAll('"','""')+'"';
  }).join(',')).join('\r\n');
  const a=link('',URL.createObjectURL(new Blob(['\uFEFF'+string],{type:'text/csv;charset=utf-8'})));
  a.download='ect-'+tab+'-'+(tab==='income'?month:today)+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
};
let generation=0;
async function loadStats(){
  const ticket=++generation;stats={state:'读取中…'};render();
  const next=await get('/stats/'+$('days').value).catch(()=>({state:'报表连接失败'}));
  if(ticket===generation){stats=next;if(!['home','media','publish'].includes(tab))render()}
}
const editor=editorUI(get,panel,async()=>{data=await get('/inventory');render()});
try{
  await editor.init();
  data=await get('/inventory');
  document.querySelectorAll('nav button').forEach(b=>b.onclick=()=>{tab=b.dataset.tab;$('search').value='';render()});
  $('days').onchange=loadStats;$('search').oninput=render;
  await loadStats();
}catch{$('notice').textContent='无法加载本地清单。请检查构建目录和运营台进程。'}
