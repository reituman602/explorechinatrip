export function studioUI({panel,tab,data,q,catalog,post,job,el,btn,preview,refresh}){
  const {media,home,release}=catalog;
  const status=document.getElementById('job');
  function photo(id){
    const img=el('img');img.src='/photo/'+id;img.alt=media[id].alt;return img;
  }
  function field(group,title,value='',options=null,type='text'){
    const wrap=el('label',title),input=el(options?'select':'input');
    if(options)for(const [key,name] of options)input.add(new Option(name,key));
    else input.type=type;
    input.value=value;wrap.append(input);group.append(wrap);
    return input;
  }
  function formBox(heading,detail){
    const form=el('form','','studio');form.onsubmit=e=>e.preventDefault();
    form.append(el('h2',heading),el('p',detail));panel.append(form);
    return form;
  }
  function submit(parent,label,fn){
    const error=el('span','','message');error.setAttribute('role','alert');
    const button=btn(label,async()=>{
      button.disabled=true;error.textContent='';
      try{await fn()}catch(e){error.textContent=e.message}finally{button.disabled=false}
    });
    button.className='primary';parent.append(button,error);
    return button;
  }
  async function done(message){
    status.textContent=message;
    await refresh();
  }
  if(tab==='media'){
    const top=el('div','','line'),items=Object.entries(media).reverse().filter(([id,p])=>[id,p.alt,p.author,p.license||'CC0'].join(' ').toLowerCase().includes(q.toLowerCase()));
    const add=btn('＋ 上传照片',()=>{
      const dialog=el('dialog'),form=formBox('上传新照片','静态 JPEG、PNG 或 WebP，最大 8 MB / 2500 万像素，至少 800 × 450。图片和署名会随下次发布公开。');
      dialog.append(form);dialog.onclose=()=>dialog.remove();
      document.body.append(dialog);
      const file=field(form,'照片','',null,'file');file.accept='image/jpeg,image/png,image/webp';
      const alt=field(form,'英文画面描述（至少 8 字符）'),author=field(form,'公开署名');
      const license=field(form,'授权','Own work',[['Own work','本人拍摄'],['CC0','CC0 公共领域'],['Licensed','已获授权']]);
      const source=field(form,'公开来源 HTTPS 链接（CC0 必填）','',null,'url');
      const rights=field(form,'确认拥有公开发布和商业使用权 ','',null,'checkbox');
      submit(form,'保存至图库',async()=>{
        const f=file.files[0];if(!f||f.size>8388608)throw Error('请选择 8 MB 以内的图片');
        const bytes=await new Promise((resolve,reject)=>{
          const reader=new FileReader();reader.onload=()=>resolve(reader.result.split(',')[1]);reader.onerror=()=>reject(Error('图片读取失败'));reader.readAsDataURL(f);
        });
        const result=await post('/upload',{bytes,alt:alt.value,author:author.value,license:license.value,source:source.value,rights:rights.checked});
        dialog.close();document.getElementById('search').value='';
        await done('照片已入库 · '+result.id+'，可用于文章、首页和 Banner。');
      });
      form.append(btn('取消',()=>dialog.close()));dialog.showModal();
    });
    add.className='primary';top.append(el('h2','图片素材库 · '+items.length),add);panel.append(top);
    const grid=el('div','','media-grid');panel.append(grid);
    for(const [id,p] of items){
      const card=el('article');
      card.append(photo(id),el('b',id),el('p',p.alt),el('small',p.width+' × '+p.height+' · '+p.author+' · '+(p.license||'CC0')));
      if(p.source)card.append(Object.assign(el('a','来源 ↗'),{href:p.source,target:'_blank',rel:'noopener noreferrer'}));
      grid.append(card);
    }
    return;
  }
  if(tab==='home'){
    const v=home.value;
    const form=formBox('首页管理','保留首页布局与政策数字。保存后在本地预览，构建并发布后才会影响线上。');
    const articles=data.reviews.filter(x=>x.last).map(x=>[x.path,x.title]);
    const urls=[...articles,['/tools/china-trip-date-planner/','Trip date planner'],['/tools/china-trip-cost-calculator/','Trip cost calculator'],['/itineraries/first-time-china-10-day-itinerary/#days-57--xian-three-nights','10 days · Xi’an']];
    const images=Object.entries(media).reverse().map(([id,p])=>[id,id+' · '+p.alt]);
    const group=el('div','','home-group');form.append(group);
    const inputs={};
    for(const [k,label] of [['heading','主标题第一行'],['accent','第二行 · to …'],['lede','首屏导语'],['cta','主按钮文字'],['href','主按钮目标']])inputs[k]=field(group,label,v[k],k==='href'?urls:null);
    function rows(key,title){
      form.append(el('h3',title));
      const list=el('div');form.append(list);
      for(const row of v[key]){
        const line=el('div','','home-row'),img=photo(row[0]);line.append(img);
        const select=field(line,'图片',row[0],images);
        select.onchange=()=>{img.src='/photo/'+select.value;img.alt=media[select.value].alt};
        field(line,key==='views'?'轮播图注':'目的地',row[1]);
        if(key==='destinations'){
          field(line,'简短说明',row[2]);field(line,'点击目标',row[3],urls);
        }
        const up=btn('↑ 上移',()=>{if(line.previousElementSibling)list.insertBefore(line,line.previousElementSibling)});
        const down=btn('↓ 下移',()=>{if(line.nextElementSibling)list.insertBefore(line.nextElementSibling,line)});
        line.append(up,down);list.append(line);
      }
      return ()=>Array.from(list.children,r=>Array.from(r.querySelectorAll('input,select'),x=>x.value));
    }
    const views=rows('views','首屏轮播 · 第一张同时用作首页分享图'),destinations=rows('destinations','Where to go · 目的地');
    form.append(el('h3','编辑推荐 · 最多 3 篇，全部留空则隐藏'));
    const picks=[0,1,2].map(i=>field(form,'推荐 '+(i+1),v.featured[i]||'',[['','不展示'],...articles]));
    const bottom=el('div','','bottom line');
    async function save(restore){
      const value=Object.fromEntries(Object.entries(inputs).map(([k,input])=>[k,input.value]));
      Object.assign(value,{views:views(),destinations:destinations(),featured:picks.map(x=>x.value).filter(Boolean)});
      await post('/home',{revision:home.revision,value,restore});
      await done('首页已保存到本地，请打开预览检查。');
    }
    if(home.versions.length){
      const history=field(bottom,'历史版本',home.versions[0],home.versions.map(k=>[k,new Date(Number(k.split('-')[0])).toLocaleString()]));
      submit(bottom,'恢复',async()=>{if(confirm('备份现有首页并恢复所选版本？'))await save(history.value)});
    }
    bottom.append(preview('/'));submit(bottom,'保存首页',()=>save());form.append(bottom);
    return;
  }
  const msg=release.configured?'发布凭据已填写，执行时会校验 Cloudflare 项目与权限。':'尚未启用云端发布。请在本机 .env.ops 配置 CLOUDFLARE_ACCOUNT_ID 和 CLOUDFLARE_API_TOKEN。';
  panel.append(el('p',msg),preview('/'),Object.assign(el('a','Cloudflare 控制台 ↗'),{href:'https://dash.cloudflare.com/',target:'_blank',rel:'noopener noreferrer'}));
  const grid=el('div','','publish-grid');
  for(const [id,name,description,label,enabled,phrase] of [
    ['preview','01   发布预览','运行测试和构建，上传到 ops-preview 分支。预览网址可被他人访问。','生成云端预览',release.configured,'preview'],
    ['production','02   发布正式站','只发布已预览且未改变的版本。请确认预览内容、推广链接和署名。','发布正式站',release.configured&&release.preview,'explorechinatrip.com'],
    ['rollback','03   回退正式站',release.rollback?'目标部署 '+release.rollback:'首次发布前没有可回退记录。回退仅影响线上版本，保留本地文件。','回退线上版本',release.configured&&release.rollback,'rollback explorechinatrip.com']
  ]){
    const form=formBox(name,description);grid.append(form);
    if(release[id]&&id!=='rollback')form.append(Object.assign(el('a','查看本机上次部署 ↗'),{href:release[id],target:'_blank',rel:'noopener noreferrer'}));
    const check=id!=='preview'&&field(form,'确认时输入 '+phrase);
    if(check)check.disabled=!enabled;
    const button=submit(form,label,async()=>{
      if(check&&check.value!==phrase)throw Error('确认文字不匹配');
      if(!confirm('确认'+label+'？这会更改 Cloudflare 上的部署。'))return;
      await post('/'+id,{confirm:phrase});await job();
    });
    button.disabled=!enabled;
  }
  panel.append(grid);
}
