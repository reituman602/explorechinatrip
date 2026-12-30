import {studioUI} from './studio.js';
const $=id=>document.getElementById(id);
function el(tag,text='',cls=''){
  const node=document.createElement(tag);
  node.textContent=text; node.className=cls;
  return node;
}
function btn(label,click){
  const button=el('button',label);button.type='button';button.onclick=click;
  return button;
}
const brands={trip:'Trip.com',viator:'Viator',gyg:'GetYourGuide',airalo:'Airalo',klook:'Klook'};
function preview(path){
  const a=el('a','打开本地预览 ↗');
  a.href='http://127.0.0.1:4350'+path;a.target='_blank';a.rel='noopener noreferrer';return a;
}
export function editorUI(get,panel,refresh) {
  let catalog;
  async function post(url,payload){
    const res=await fetch(url,{method:'POST',headers:{'X-ECT-Admin':catalog.token,'Content-Type':'application/json'},body:JSON.stringify(payload)});
    if(res.status===413)throw Error('文件过大');
    if(res.status===409)throw Error('构建进行中，请稍后保存');
    if(res.status===403)throw Error('服务已重启，请先复制修改内容再刷新页面');
    const data=await res.json();if(!res.ok)throw Error(data.error||'未保存');return data;
  }
  async function job(){
    const j=await get('/job');
    $('job').textContent=j.message;
    $('compile').disabled=j.state==='running';
    if(j.state==='running')setTimeout(()=>job().catch(()=>{$('job').textContent='服务中断，请刷新'}),1400);
    if(['done','failed'].includes(j.state)){catalog=await get('/catalog');await refresh()}
  }
  async function init(){
    catalog=await get('/catalog');
    $('compile').onclick=async()=>{
      try{await post('/build',{});await job()}catch(e){$('job').textContent=e.message}
    };
    await job();
  }
  async function create(from){
    const next=new Date();next.setDate(next.getDate()+28);
    const body=from?(await get('/copy/'+from)).body:'';
    await open('_new','保存后进入分类目录，默认不变现。仅复制 Markdown 正文，请核对内容和来源。',{body,category:'guides',nextReviewDate:next.toLocaleDateString('sv-SE'),sourceTitle:''});
  }
  async function open(id,path,initial){
    const state=initial?{value:initial,versions:[]}:await get('/edit/'+id);
    const data=state.value,article='body' in data;
    const draftKey='draft-v1-'+id;
    const dialog=el('dialog'),form=el('form'),message=el('div','','message');
    const head=el('div','','line'),foot=el('div','','line');
    let dirty=false;
    function close(){if(!dirty||confirm('放弃当前未保存的修改？'))dialog.close()}
    head.append(el('h2',initial?'新建文章':article?'编辑文章':data.banner?'编辑 Banner':'编辑推广链接'),btn('关闭 ×',close));
    dialog.oncancel=e=>{e.preventDefault();close()};
    dialog.onclose=()=>dialog.remove();
    form.append(head,el('small',path+(article?'':' · '+id)));if(!initial)form.append(preview(path));
    const inputs={};
    function field(key,label,kind='text',max=0){
      const row=el('label',label);
      const input=el(kind==='textarea'?'textarea':['photo','category'].includes(kind)?'select':'input');
      input.name=key;
      if(kind==='photo'){
        if(key==='cover')input.add(new Option('使用原有排版',''));
        for(const name of catalog.photos)input.add(new Option(name+' · '+catalog.media[name]?.alt,name));
      }else if(kind==='category')for(const name of ['guides','visa','compare','itineraries'])input.add(new Option(name,name));
      else if(input.tagName==='INPUT')input.type=kind;
      const value=data.banner?.[key]??data[key]??'';
      if(kind==='checkbox')input.checked=value;else input.value=value;
      if(max)input.maxLength=max;
      row.append(input);form.append(row);inputs[key]=input;
      return input;
    }
    function collect(){
      const next=structuredClone(data);
      for(const [key,input] of Object.entries(inputs)){
        const target=next.banner && Object.hasOwn(next.banner,key)?next.banner:next;
        target[key]=input.type==='checkbox'?input.checked:input.value;
      }
      return next;
    }
    function update(){
      if(article){
        const thumb=$('cover-thumb');thumb.hidden=!inputs.cover.value;if(!thumb.hidden)thumb.src='/photo/'+inputs.cover.value;
        $('words').textContent=inputs.body.value.trim().split(/\s+/).length+' 词（含标记） · SEO 标题 '+inputs.title.value.length+'/70 · 描述 '+inputs.description.value.length+'/165';
      }else{
        $('go-path').textContent=inputs.go.checked?'https://explorechinatrip.com/go/'+id+'/':'直链 · 由系统附加渠道和追踪编号';
        if(data.banner){
          $('creative-img').src='/photo/'+inputs.photo.value;
          for(const name of ['title','detail','action'])$('creative-'+name).textContent=inputs[name].value.replaceAll('{from}','Beijing').replaceAll('{to}','Shanghai');
        }
      }
    }
    if(article){
      if(initial){
        field('category','文章分类','category');
        field('slug','网址末段，如 beijing-airport-transfer（保存后固定）','text',75);
      }
      field('cover','封面及社交分享图','photo');
      const thumb=el('img');thumb.id='cover-thumb';thumb.width=220;thumb.alt='封面预览';form.append(thumb);
      if('sourceTitle' in data){
        field('sourceTitle','官方来源标题','text',220);
        field('agency','发布机构','text',120);
        field('url','官方来源网址','url');
        field('publishedDate','来源发布日期','date');
      }
      field('title','SEO 标题','text',70);
      field('h1','文章标题 H1','text',170);
      field('description','搜索摘要','textarea',165);
      field('quickAnswer','开篇速答','textarea',650);
      field('verifiedDate','实际核查日期（同步修改日期）','date');
      field('nextReviewDate','下次复核','date');
      const stats=el('p');stats.id='words';form.append(stats,el('p','正文使用 Markdown。保留 import、组件与注释。只在完成事实核查后更新核查日期。'));
      const editor=field('body','正文','textarea');editor.spellcheck=false;
      const tools=el('div','','format');
      for(const [name,prefix,suffix] of [['标题','## ',''],['加粗','**','**'],['列表','- ',''],['链接','[','](https://)']]){
        tools.append(btn(name,()=>{editor.setRangeText(prefix+editor.value.slice(editor.selectionStart,editor.selectionEnd)+suffix,editor.selectionStart,editor.selectionEnd,'end');editor.focus();editor.dispatchEvent(new Event('input',{bubbles:true}))}));
      }
      editor.parentNode.before(tools);
    }else{
      form.append(el('p',brands[data.partner]+' · '+(catalog.partners[data.partner]?'推广账号已配置':'账号未启用，须补充生产环境配置')));
      field('enabled','启用此推广位','checkbox');
      field('go','使用站内 /go/ 跳转（确认该平台允许后使用）','checkbox');
      const route=el('code');route.id='go-path';form.append(route);
      const target=field('target','目标网址','url');
      target.placeholder=catalog.defaults[data.partner]||'https://';
      form.append(el('p',Object.hasOwn(catalog.defaults,data.partner)?'留空沿用环境变量中的品牌短链。替换时使用同品牌 Travelpayouts 原始短链。':'输入同平台原始产品网址。推广编号由系统统一附加。请检查商品与文章上下文一致。'));
      if(data.banner){
        field('photo','站内摄影','photo');
        field('title','标题'+(id.includes('search')?'（可用 {from} 和 {to}）':''),'text',85);
        field('detail','说明','textarea',240);field('action','按钮文案','text',50);
        const view=el('div','','creative'),img=el('img'),copy=el('div');
        img.id='creative-img';img.alt='';copy.append(el('small','Affiliate partner · '+data.banner.brand));
        for(const [key,tag] of [['title','h2'],['detail','p'],['action','strong']]){
          const n=el(tag);n.id='creative-'+key;copy.append(n);
        }
        view.append(img,copy);form.append(view);
      }
    }
    form.oninput=()=>{dirty=true;update();message.textContent='尚未写入源文件'};
    const save=btn('保存到本地',()=>commit());save.className='primary';
    async function commit(restore){
      if(restore&&!confirm('将当前内容备份并恢复所选版本？'))return;
      save.disabled=true;
      try{
        if(initial)await post('/create',collect());else await post('/save',{id,revision:state.revision,value:collect(),restore});
        localStorage.removeItem(draftKey);
        dirty=false;dialog.close();catalog=await get('/catalog');
        $('job').textContent='已保存至本地源文件，请预览并构建校验。尚未发布。';
        await refresh();
      }catch(e){message.textContent=e.message;save.disabled=false}
    }
    const tools=el('div','','format');
    tools.append(btn('存草稿',()=>{localStorage.setItem(draftKey,JSON.stringify({revision:state.revision,value:collect()}));dirty=false;message.textContent='草稿已存至当前浏览器';draft.disabled=false}));
    const draft=btn('读取草稿',()=>{
      const saved=JSON.parse(localStorage.getItem(draftKey));
      if(!saved)return;
      if(!confirm((saved.revision!==state.revision?'源文件已更新。':'')+'将草稿填入当前编辑框？'))return;
      for(const [key,input] of Object.entries(inputs)){
        const v=saved.value.banner?.[key]??saved.value[key];
        if(input.type==='checkbox')input.checked=v;else input.value=v??'';
      }
      dirty=true;update();message.textContent='已读取草稿，尚未保存至文件';
    });draft.disabled=!localStorage.getItem(draftKey);tools.append(draft);
    if(state.versions.length){
      const history=el('select');history.setAttribute('aria-label','历史版本');
      for(const file of state.versions)history.add(new Option(new Date(Number(file.split('-')[0])).toLocaleString(),file));
      tools.append(history,btn('恢复版本',()=>commit(history.value)));
    }
    foot.append(tools,save);form.onsubmit=e=>e.preventDefault();
    const bar=el('div','','bottom');bar.append(message,foot);form.append(bar);
    dialog.append(form);document.body.append(dialog);dialog.showModal();update();
  }
  function list(tab,data,q){
    if(['home','media','publish'].includes(tab))return studioUI({panel,tab,data,q,catalog,post,job,el,btn,preview,refresh:async()=>{catalog=await get('/catalog');await refresh()}});
    const articles=tab==='articles',grid=el('div','',tab==='banners'?'creatives':'entries');
    panel.append(el('p',articles?'可修改英文正文、标题、摘要与复核日期。先存草稿或保存至本地，确认后构建。':'同一交通推荐位可切换高铁和航班版本。关闭推广位将移除购买入口，切换直链将保留追踪参数。'),grid);
    function row(id,path,title,subtitle,photo){
      if(![id,path,title,subtitle].join(' ').toLowerCase().includes(q.toLowerCase()))return;
      const line=el('article'),block=el('div');
      if(photo){const img=el('img');img.src='/photo/'+photo;img.alt='';line.append(img)}
      block.append(el('b',title),el('small',subtitle));
      line.append(block,btn('编辑',()=>open(id,path).catch(e=>alert(e.message))));if(articles)line.append(btn('复制',()=>create(id).catch(e=>alert(e.message))));grid.append(line);
    }
    if(articles){
      const add=btn('＋ 新建文章',()=>create().catch(e=>alert(e.message)));add.className='primary';panel.prepend(add);
      for(const r of data.reviews.filter(r=>r.last))row(r.path.split('/').at(-2),r.path,r.title,r.path+' · 下次复核 '+r.due);
    }else{
      for(const [id,s] of Object.entries(catalog.items)){
        if(tab==='banners'&&!s.banner)continue;
        const title=tab==='banners'?s.banner.title:brands[s.partner]+' · '+id;
        row(id,s.path,title,(s.enabled?'启用':'停用')+' · '+(s.go?'/go/'+id+'/':'直链')+' · '+s.path,tab==='banners'?s.banner.photo:null);
      }
    }
    if(!grid.childElementCount)grid.append(el('p','没有匹配记录。'));
  }
  return {init,list};
}
