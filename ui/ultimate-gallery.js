/* Direct image and player addresses are taken from the form-level evidence
   index. This room never requests a GIF or player until the reader chooses it. */
(() => {
  'use strict';
  const definitions=[
    ['all','全部证据'],['cover','视频封面'],['video','官方奥义击杀'],['still','玩家截图'],
    ['gif','发行方奥义动图'],['fashion','所属时装'],['art','独立奥义原画'],
    ['other','待机与定格演出'],['note','活动与彩蛋记录'],['missing','缺少奥义画面']
  ];
  const curated=[
    ['90464','cover'],['90312','still','出击'],['90525','cover'],
    ['90313','still','再见'],['90537','cover'],['90511','cover']
  ];
  const titleOf=new Map(definitions);
  const safe=s=>typeof s==='string'&&/^https:\/\//i.test(s)?s:'';
  const norm=s=>String(s??'').normalize('NFKC').toLowerCase().replace(/[\s「」【】\[\]·・]/g,'');
  function node(tag,className,value) {
    const n=document.createElement(tag);
    if(className)n.className=className;if(value!==undefined)n.textContent=value;
    return n;
  }
  function button(className,label,action) {
    const b=node('button',className,label);b.type='button';b.addEventListener('click',action);return b;
  }
  function link(label,url) {
    if(!safe(url))return null;
    const a=node('a','ug-source',label);a.href=url;a.target='_blank';a.rel='noopener noreferrer';return a;
  }
  function appendDefined(box,...items) { for(const child of items) if(child)box.append(child); }
  function failedFrame(reason,description) {
    const box=node('span','ug-no-frame');
    box.append(node('span','',reason));
    if(description)box.append(node('small','',description));
    return box;
  }
  function image(src,description,loading='eager') {
    const wrapper=node('span','ug-image');
    if(!safe(src)){wrapper.append(failedFrame('暂无核实到的静态画面',description));return wrapper;}
    wrapper.dataset.sourceImage=src;wrapper.dataset.description=description;wrapper.dataset.loading=loading;
    const img=document.createElement('img');img.alt=description;img.referrerPolicy='no-referrer';
    img.loading=loading;img.decoding='async';
    img.addEventListener('error',()=>{wrapper.classList.add('is-failed');wrapper.replaceChildren(failedFrame('画面未载入',description));wrapper.dispatchEvent(new Event('ug-image-failed',{bubbles:true}));},{once:true});
    wrapper.append(img);img.src=src;return wrapper;
  }
  function formLabel(r){return r.form||'基础形态';}
  function records(){
    return (window.ROSTER||[]).map(r=>{
      const a=(window.ART||{})[r.id]||{}, cuts=[];
      function add(x){if(x)cuts.push(x);}
      if(safe(a.illustration))add({type:'art',title:'官方独立奥义原画',image:a.illustration,source:a.illustration});
      if(safe(a.stationCover))add({type:'cover',title:'忍者站奥义视频封面',image:a.stationCover,source:r.source,note:'腾讯忍者站在这一形态的奥义击杀栏给出的封面。'});
      if(safe(a.platformCover)&&a.platformCover!==a.stationCover)add({type:'cover',title:'腾讯视频奥义封面',image:a.platformCover,source:a.video,note:'封面与该形态的奥义击杀演示使用同一腾讯视频编号。'});
      if(safe(a.cover)&&!cuts.some(c=>c.image===a.cover))add({type:'cover',title:a.coverKind||'官方视频封面',image:a.cover,source:a.video});
      if(safe(a.video))add({type:'video',title:'游戏内奥义击杀演示',source:a.video,embed:safe(a.embed),note:'腾讯忍者站登记的奥义击杀演示。'});
      for(const x of a.extra||[]){
        const base={title:x.label||'来源资料',source:safe(x.url),image:safe(x.image),author:x.author,
          width:x.width,height:x.height,frames:x.frames,embed:safe(x.embed)};
        if(x.kind==='community-still'&&base.image)add({...base,type:'still',note:'玩家或社区从游戏画面中截取，并在图集中整理。原图注和原发布页一并保留。'});
        if(x.kind==='publisher-still'&&base.image)add({...base,type:'note',note:'来自发行方图文中的静态画面。'});
        if(x.kind==='publisher-gif'&&base.image)add({...base,type:'gif',animated:true,note:'发行方图文给出的多帧奥义或彩蛋演示。'});
        if(x.kind==='idle-gif'&&base.image)add({...base,type:'other',animated:true,note:'发行方发布的游戏内待机或站街动作。'});
        if(x.kind==='motion-film')add({...base,type:'other',note:'官方定格演出，原始链接定位到该形态对应的分集。'});
        if(x.kind==='fashion')add({...base,type:'fashion',fashionId:x.fashionId,effect:safe(x.effect),kill:safe(x.kill),note:'时装按官方所属忍者编号归入此形态，另列可核对的时装效果与时装奥义。'});
        if(x.kind==='item'||x.kind==='easter-egg')add({...base,type:'note',note:x.kind==='item'?'原文记载活动授予这一形态的奥义图。':'来源记载了这一形态触发奥义彩蛋的条件。'});
      }
      const firstStill=cuts.find(c=>c.type==='still');
      const cover=cuts.find(c=>c.type==='cover'&&c.image===a.cover)||cuts.find(c=>c.type==='cover');
      const poster=cuts.find(c=>c.type==='art')||cover||firstStill;
      const categories=new Set(cuts.map(c=>c.type));
      const picture=[...categories].some(c=>['art','cover','still','gif'].includes(c));
      const skill=(r.facts||[]).find(f=>f.label==='奥义忍术')?.value||'';
      return {id:r.id,r,a,cuts,categories,picture,poster,skill,
        search:norm([r.id,r.name,r.base,r.form,...(r.aliases||[]),...(r.tags||[]),skill,...cuts.map(c=>c.title)].join(' '))};
    }).sort((a,b)=>Number(a.id)-Number(b.id));
  }
  function eligible(r,mode){return mode==='all'||(mode==='missing'?!r.picture:r.categories.has(mode));}
  function suitable(r,mode){return r.cuts.find(c=>c.type===mode)||r.poster||r.cuts[0];}
  function isStill(c){return Boolean(c?.image&&!c.animated);}
  function heroMeta(record,cut){
    if(cut?.type==='still')return cut.author||'玩家图集';
    if(cut?.type==='cover')return record.a.vid?'VID '+record.a.vid:'腾讯忍者站';
    return record.r.rank+' 级忍者';
  }

  // The film gate only covers the image plane. All labels, reading controls
  // and source records keep their ordinary layout throughout a cut.
  const jobs=new Map();
  const motionAllowed=()=>!document.documentElement.classList.contains('noMotion')&&typeof Element.prototype.animate==='function';
  function cancelFx(key){
    const job=jobs.get(key);if(!job)return;
    jobs.delete(key);
    for(const a of job.effects)a.cancel();
    for(const n of job.nodes)n.remove();
  }
  function effect(job,target,frames,ms,easing='linear'){
    const a=target.animate(frames,{duration:ms,easing,fill:'both'});job.effects.push(a);return a;
  }
  function finish(key,job,clock){
    clock.finished.then(()=>{if(jobs.get(key)===job)cancelFx(key);}).catch(()=>{});
  }
  function photo(surface){
    const img=surface?.querySelector('.ug-image>img');
    if(!img?.complete||!img.naturalWidth)return null;
    const rect=img.getBoundingClientRect(),ratio=img.naturalWidth/img.naturalHeight;
    const w=Math.min(rect.width,rect.height*ratio),h=w/ratio;
    if(w<1||h<1)return null;
    return {src:img.currentSrc||img.src,ratio,rect:{x:rect.x+(rect.width-w)/2,y:rect.y+(rect.height-h)/2,w,h}};
  }
  function proxy(surface,snap,className,job){
    const img=document.createElement('img');img.className=className;img.alt='';img.setAttribute('aria-hidden','true');
    img.draggable=false;img.referrerPolicy='no-referrer';img.src=snap.src;surface.append(img);job.nodes.push(img);return img;
  }
  function advanceFilm(key,surface,incoming,old,direction){
    cancelFx(key);
    if(!motionAllowed()||!surface?.clientWidth)return;
    const job={effects:[],nodes:[]};jobs.set(key,job);
    const width=surface.clientWidth,dir=direction<0?-1:1,ms=innerWidth<651?290:385;
    const ease='cubic-bezier(.33,.12,.30,.98)',cut=p=>'inset(0 '+(dir>0?p:0)+'% 0 '+(dir<0?p:0)+'%)';
    if(incoming){
      effect(job,incoming,[{transform:'translateX('+(dir*width*.16)+'px) scale(1.022)'},
        {offset:.68,transform:'translateX('+(dir*width*.024)+'px) scale(1.006)'},{transform:'none'}],ms,ease);
    }
    if(old){
      const out=proxy(surface,old,'ug-old-frame',job);
      effect(job,out,[{clipPath:cut(0),transform:'none'},{offset:.59,clipPath:cut(56),transform:'translateX('+(-dir*width*.065)+'px)'},
        {clipPath:cut(100),transform:'translateX('+(-dir*width*.15)+'px)'}],ms*.90,ease);
    }
    const gate=node('span','ug-film-gate');gate.setAttribute('aria-hidden','true');surface.append(gate);job.nodes.push(gate);
    const edge=t=>'translateX('+((dir>0?1-t:t)*width-width*.065)+'px) scaleX('+dir+')';
    finish(key,job,effect(job,gate,[{transform:edge(0),opacity:0},{offset:.14,opacity:.91},
      {offset:.71,opacity:.70},{transform:edge(1),opacity:0}],ms,ease));
  }
  function expandFilm(src){
    cancelFx('light');
    const current=els.projector.querySelector('.ug-image>img');
    if(!src||!motionAllowed()||!current||(current.currentSrc||current.src)!==src.src)return;
    const surface=els.projector.getBoundingClientRect(),from=src.rect;
    const w=Math.min(surface.width,surface.height*src.ratio),h=w/src.ratio;
    if(w<1||h<1)return;
    const x=surface.x+(surface.width-w)/2,y=surface.y+(surface.height-h)/2;
    const job={effects:[],nodes:[]};jobs.set('light',job);
    const flight=proxy(els.dialog,src,'ug-flight',job);
    Object.assign(flight.style,{left:x+'px',top:y+'px',width:w+'px',height:h+'px'});
    const ms=innerWidth<651?260:340;
    const fx='translate3d('+(from.x-x)+'px,'+(from.y-y)+'px,0) scale('+(from.w/w)+','+(from.h/h)+')';
    effect(job,current,[{opacity:0},{offset:.74,opacity:0},{opacity:1}],ms);
    finish('light',job,effect(job,flight,[{transform:fx,opacity:.95},{offset:.80,opacity:1},{transform:'none',opacity:1}],ms,'cubic-bezier(.32,.12,.22,1)'));
  }
  new MutationObserver(()=>{if(!motionAllowed()){cancelFx('lead');cancelFx('light');}}).observe(document.documentElement,{attributes:true,attributeFilter:['class']});

  let room=null,api=null,active=false,built=false,all=[],featured=[],byId=new Map(),els={},lastTrigger=null;
  let featureIndex=0,mode='all',query='',limit=12,filtered=[],show=null,cutIndex=0,playing=false;
  function mount(root,adapter){
    if(!root)return window.UltimateGallery;
    if(room!==root){
      if(room)leave();
      room=root;built=false;els={};featureIndex=0;mode='all';query='';limit=12;
    }
    api=adapter;
    return window.UltimateGallery;
  }
  function enter(){
    if(!room)return;
    if(!built)build();
    active=true;
    if(!els.galleryBody.childElementCount) {selectFeatured(featureIndex);renderPicks();renderCatalog();}
    else retryFailed();
  }
  function retryFailed(){
    if(!active||!navigator.onLine)return;
    for(const old of room.querySelectorAll('.ug-image.is-failed[data-source-image]')){
      const replacement=image(old.dataset.sourceImage,old.dataset.description,old.dataset.loading);
      if(old.hasAttribute('data-moving'))replacement.dataset.moving='true';
      old.replaceWith(replacement);
    }
  }
  window.addEventListener('online',retryFailed);
  function leave(){
    active=false;cancelFx('lead');cancelFx('light');
    if(els.dialog?.open)els.dialog.close();
    stopMedia();show=null;
  }
  function build(){
    built=true;all=records();byId=new Map(all.map(x=>[x.id,x]));
    featured=curated.map(([id,type,tag])=>{
      const record=byId.get(id);if(!record)return null;
      const cut=record.cuts.find(c=>c.type===type&&(!tag||c.title.includes(tag)))||record.poster;
      return isStill(cut)?{record,cut}:null;
    }).filter(Boolean);
    if(!featured.length){const record=all.find(x=>x.poster);if(record)featured=[{record,cut:record.poster}];}
    room.classList.add('ug-gallery');
    room.innerHTML=`
      <div class="ug-wrap">
        <header class="ug-mast"><h1>奥义图集</h1><p class="ug-counts"></p></header>
        <div class="ug-gallery-body"></div>
        <div class="ug-showcase"><h2>精选画幅</h2><div class="ug-picks" aria-label="选择精选画幅"></div></div>
        <section class="ug-catalog" aria-labelledby="ug-directory"><div class="ug-index-head">
          <h2 id="ug-directory">奥义目录</h2>
          <div class="ug-filters"><label class="ug-search"><span>搜索</span><input type="search" placeholder="忍者、形态、忍术或编号" autocomplete="off"></label>
          <label class="ug-select"><span>证据类别</span><select></select></label></div></div>
          <div class="ug-results" role="status"></div>
          <div class="ug-cards"></div><div class="ug-pages"></div></section>
        <details class="ug-method"><summary>图像与演出怎样对应到形态</summary>
          <p>视频封面按独立形态的腾讯奥义视频编号匹配。玩家截图保留发布者和图注，发行方动图保留原帖与帧数。时装另查官方所有者编号，部分时装有专门的奥义演示。</p>
          <p class="ug-original-count"></p><a href="report/奥义与动态核验.md" target="_blank" rel="noopener">查看逐类核验记录 ↗</a></details>
      </div>
      <dialog class="ug-dialog" aria-labelledby="ug-light-title">
        <div class="ug-bar"><button type="button" class="ug-close">← 返回图集</button><span>画幅阅览</span><span class="ug-count"></span></div>
        <div class="ug-light-grid"><section class="ug-projection"><h2 id="ug-light-title"></h2><div class="ug-projector"></div>
          <div class="ug-caption"></div><div class="ug-actions"></div><p class="ug-sources"></p></section>
          <aside class="ug-reel"><h3>本形态素材</h3><div class="ug-cut-list"></div></aside></div>
        <div class="ug-light-foot"><button type="button" class="ug-prev">← 上一素材</button><button type="button" class="ug-record">进入形态档案 ↗</button><button type="button" class="ug-next">下一素材 →</button></div>
      </dialog>`;
    const q=s=>room.querySelector(s);
    els={galleryBody:q('.ug-gallery-body'),picks:q('.ug-picks'),search:q('.ug-search input'),select:q('.ug-select select'),results:q('.ug-results'),
      cards:q('.ug-cards'),pages:q('.ug-pages'),dialog:q('.ug-dialog'),count:q('.ug-count'),lightTitle:q('#ug-light-title'),projector:q('.ug-projector'),
      caption:q('.ug-caption'),actions:q('.ug-actions'),sources:q('.ug-sources'),list:q('.ug-cut-list'),prev:q('.ug-prev'),next:q('.ug-next'),opener:q('.ug-record')};
    els.projector.addEventListener('ug-image-failed',()=>{
      const retry=els.actions.querySelector('.ug-retry');if(retry)retry.hidden=false;
    });
    let finger=null;
    els.projector.addEventListener('pointerdown',e=>{
      finger=e.isPrimary&&e.pointerType==='touch'&&!playing?{id:e.pointerId,x:e.clientX,y:e.clientY}:null;
    });
    els.projector.addEventListener('pointermove',e=>{
      if(finger&&finger.id===e.pointerId&&Math.abs(e.clientY-finger.y)>24&&Math.abs(e.clientY-finger.y)>Math.abs(e.clientX-finger.x))finger=null;
    });
    els.projector.addEventListener('pointercancel',()=>{finger=null;});
    els.projector.addEventListener('pointerup',e=>{
      if(!finger||e.pointerId!==finger.id)return;
      const dx=e.clientX-finger.x,dy=e.clientY-finger.y;finger=null;
      if(Math.abs(dx)>48&&Math.abs(dx)>Math.abs(dy)*1.4)step(dx<0?1:-1);
    });
    const count=key=>all.filter(x=>eligible(x,key)).length;
    const stillCount=all.reduce((sum,x)=>sum+x.cuts.filter(c=>c.type==='still').length,0);
    for(const [number,label] of [[all.length,'个官方形态'],[count('cover'),'个形态有封面'],[stillCount,'张玩家截图']]){
      const stat=node('span','ug-stat');stat.append(node('b','',number),node('span','',label));q('.ug-counts').append(stat);
    }
    q('.ug-original-count').textContent='已核实独立发布的官方奥义原画 '+count('art')+' 个形态。有动态图或视频入口的形态也可以在目录中检索。';
    for(const [k,label] of definitions){const opt=node('option','',label+'（'+count(k)+'）');opt.value=k;els.select.append(opt);}
    els.search.addEventListener('input',()=>{query=els.search.value;limit=12;renderCatalog();});
    els.select.addEventListener('change',()=>{mode=els.select.value;limit=12;renderCatalog();});
    q('.ug-close').addEventListener('click',()=>els.dialog.close());
    els.dialog.addEventListener('close',()=>{if(!els.dialog.open){cancelFx('light');stopMedia();show=null;}});
    els.dialog.addEventListener('click',e=>{if(e.target===els.dialog)els.dialog.close();});
    els.prev.addEventListener('click',()=>step(-1));els.next.addEventListener('click',()=>step(1));
    els.dialog.addEventListener('keydown',e=>{
      if(e.key==='Escape'){e.stopPropagation();return;}
      if(!['ArrowLeft','ArrowRight'].includes(e.key)||e.altKey||e.ctrlKey||e.metaKey)return;
      e.preventDefault();e.stopPropagation();step(e.key==='ArrowRight'?1:-1);
    });
    els.opener.addEventListener('click',()=>{
      if(!show||!api?.open)return;
      const id=show.id,trigger=lastTrigger,deck=filtered.some(r=>r.id===id)?filtered.map(r=>r.id):all.map(r=>r.id);
      cancelFx('light');stopMedia();els.dialog.close();api.open(id,trigger,deck,'artInfo');
    });
  }
  function buildLead(){
    const frame=node('div','ug-lead'),info=node('div','ug-lead-info'),project=node('div','ug-lead-image');
    const label=node('p','ug-kicker'),title=node('h2','ug-lead-title'),form=node('p','ug-form'),detail=node('div','ug-lead-detail');
    const kind=node('span','ug-proof-kind'),shot=node('p','ug-shot-name');detail.append(kind,shot);
    const inspect=e=>{const {record,cut}=featured[featureIndex];openLight(record,cut,e.currentTarget);};
    const actions=node('div','ug-lead-actions'),open=button('ug-examine','看大图　↗',inspect);
    const origin=node('a','ug-source','查看出处 ↗');origin.target='_blank';origin.rel='noopener noreferrer';actions.append(open,origin);
    info.append(label,title,form,detail,actions);
    const imageButton=button('ug-main-image','',inspect),cap=node('div','ug-frame-meta');
    const meta=node('span'),rank=node('span');cap.append(meta,rank);project.append(imageButton,cap);frame.append(info,project);
    els.galleryBody.replaceChildren(frame);els.lead={info,label,title,form,kind,shot,origin,imageButton,meta,rank};
  }
  function selectFeatured(i,travel){
    if(!featured.length){els.galleryBody.textContent='暂无可展示的精选画幅。';return;}
    const initial=!els.lead;
    if(!initial&&i===featureIndex)return;
    const dir=travel||Math.sign(i-featureIndex)||1;
    if(initial)buildLead();
    const part=els.lead;cancelFx('lead');
    const old=photo(part.imageButton);featureIndex=i;
    const {record,cut}=featured[i],r=record.r;
    part.label.textContent='精选画幅　'+String(i+1).padStart(2,'0')+' / '+String(featured.length).padStart(2,'0');
    part.info.style.setProperty('--ug-name-units',Math.max(4,[...r.base].length));
    part.title.textContent=r.base;part.form.textContent=formLabel(r);part.kind.textContent=titleOf.get(cut.type);part.shot.textContent=cut.title;
    part.origin.hidden=!safe(cut.source);if(safe(cut.source))part.origin.href=cut.source;
    part.imageButton.setAttribute('aria-label','放大画幅：'+r.name+'，'+cut.title);
    part.meta.textContent=heroMeta(record,cut);part.rank.textContent=r.rank+' 级　/　'+r.id;
    const next=image(cut.image,r.name+' · '+cut.title);
    part.imageButton.replaceChildren(next);advanceFilm('lead',part.imageButton,next,old,dir);
    for(const [index,b] of [...els.picks.children].entries())b.setAttribute('aria-pressed',String(i===index));
  }
  function renderPicks(){
    els.picks.replaceChildren();
    featured.forEach(({record,cut},i)=>{
      const b=button('ug-pick','',()=>selectFeatured(i));b.setAttribute('aria-label','切换精选：'+record.r.name+'，'+cut.title);
      b.setAttribute('aria-pressed',String(i===featureIndex));b.append(image(cut.image,'','eager'),node('span','',record.r.form||record.r.base));
      b.addEventListener('keydown',e=>{
        if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;
        e.preventDefault();e.stopPropagation();
        const end=featured.length-1;
        const target=e.key==='Home'?0:e.key==='End'?end:(i+(e.key==='ArrowRight'?1:-1)+featured.length)%featured.length;
        selectFeatured(target,e.key==='ArrowLeft'?-1:e.key==='ArrowRight'?1:Math.sign(target-i));els.picks.children[target].focus({preventScroll:true});
        els.picks.children[target].scrollIntoView({block:'nearest',inline:'nearest'});
      });
      els.picks.append(b);
    });
  }
  function renderCatalog(append=false){
    if(!active)return;
    const tokens=query.trim().split(/\s+/).map(norm).filter(Boolean);
    filtered=all.filter(r=>eligible(r,mode)&&tokens.every(t=>r.search.includes(t)));
    const from=append?els.cards.children.length:0;
    if(!append)els.cards.replaceChildren();
    for(const r of filtered.slice(from,limit)){
      const cut=suitable(r,mode);
      const preview=isStill(cut)?cut:r.poster;
      const b=button('ug-card','',e=>openLight(r,cut,e.currentTarget));
      b.dataset.form=r.id;b.setAttribute('aria-label',r.r.name+'，'+(cut?.title||'查看资料'));
      const plate=node('span','ug-card-plate');plate.append(image(preview?.image||'',r.r.name+' · '+(preview?.title||'画面未收录'),'lazy'));
      if(preview)plate.append(node('small','ug-credit',titleOf.get(preview.type)));
      const head=node('span','ug-card-head');head.append(node('strong','',r.r.base),node('small','','#'+r.id));
      const sub=node('span','ug-card-sub',formLabel(r.r)+'　·　'+r.cuts.length+' 项素材');
      b.append(plate,head,sub);els.cards.append(b);
    }
    els.results.textContent='找到 '+filtered.length+' 个形态'+(filtered.length?'　／　已显示 '+Math.min(limit,filtered.length):'');
    els.pages.replaceChildren();
    if(!filtered.length){
      const empty=node('div','ug-empty');
      empty.append(node('p','',mode==='art'?'当前未核实独立发布的官方奥义原画。可查看视频封面、玩家截图和发行方动图。':'没有符合当前搜索和证据类别的形态。'),
        button('ug-reset','查看全部形态',()=>{mode='all';query='';limit=12;els.select.value=mode;els.search.value='';renderCatalog();els.search.focus();}));
      els.pages.append(empty);
    }else if(limit<filtered.length){
      const more=button('ug-more','继续查看 '+Math.min(12,filtered.length-limit)+' 个形态 ↓',()=>{
        const oldCount=els.cards.children.length;limit+=12;renderCatalog(true);els.cards.children[oldCount]?.focus({preventScroll:true});
      });els.pages.append(more);
    }
  }
  function openLight(record,cut,trigger){
    if(!active||!record)return;
    cancelFx('lead');cancelFx('light');
    const src=photo(trigger.closest('.ug-card')?.querySelector('.ug-card-plate')||els.lead?.imageButton);
    show=record;lastTrigger=trigger;cutIndex=Math.max(0,record.cuts.indexOf(cut));playing=false;
    els.list.replaceChildren();
    for(const [i,x] of record.cuts.entries()){
      const b=button('ug-cut','',()=>changeCut(i));
      b.append(node('span','ug-cut-num',String(i+1).padStart(2,'0')),node('span','',x.title));
      els.list.append(b);
    }
    renderLight();els.dialog.showModal();els.dialog.scrollTop=0;room.querySelector('.ug-close').focus({preventScroll:true});
    expandFilm(src);
  }
  function stopMedia(){
    playing=false;
    if(!els.projector)return;
    for(const n of els.projector.querySelectorAll('iframe,[data-moving]'))n.remove();
  }
  function step(direction){
    if(!show||!show.cuts.length)return;
    changeCut((cutIndex+direction+show.cuts.length)%show.cuts.length,direction);
  }
  function changeCut(i,direction=Math.sign(i-cutIndex)){
    if(!show||i<0||i>=show.cuts.length||i===cutIndex)return;
    cancelFx('light');const old=photo(els.projector);
    stopMedia();cutIndex=i;renderLight();
    const still=els.projector.querySelector('.ug-image');
    advanceFilm('light',els.projector,still,old,direction);
  }
  function projectStatic(c){
    if(isStill(c))return image(c.image,show.r.name+' · '+c.title);
    const p=show.poster;
    if(c.type==='video'&&p){
      const box=node('div','ug-poster');box.append(image(p.image,p.title),node('small','',p.title));return box;
    }
    const label=c.animated?'点击查看多帧演示':c.embed?'点击打开来源播放器':c.type==='fashion'?'这套时装的归属与演出收录在官方详情页':'查看来源记录';
    return node('div','ug-media-note',label);
  }
  function renderLight(){
    if(!show)return;
    const c=show.cuts[cutIndex]||{title:'形态素材',type:'note',source:show.r.source};
    els.lightTitle.textContent=show.r.name;
    els.count.textContent=String(cutIndex+1).padStart(2,'0')+' / '+String(show.cuts.length).padStart(2,'0');
    els.projector.replaceChildren(projectStatic(c));els.caption.replaceChildren();
    const meta=[c.author,c.width&&c.height?c.width+' × '+c.height:null,c.frames?c.frames+' 帧':null,c.fashionId?'时装 '+c.fashionId:null];
    if(c.type==='video'||c.type==='cover')meta.push('VID '+show.a.vid);
    els.caption.append(node('span','ug-proof-kind',titleOf.get(c.type)),node('strong','',c.title));
    if(meta.filter(Boolean).length)els.caption.append(node('small','',meta.filter(Boolean).join('　·　')));
    if(c.note)els.caption.append(node('p','',c.note));
    els.actions.replaceChildren();els.sources.replaceChildren();
    if(c.animated||c.embed){
      let play;
      const resting=c.animated?'播放动图':'打开视频播放器';
      play=button('ug-play',resting,()=>{
        cancelFx('light');
        if(playing){stopMedia();els.projector.replaceChildren(projectStatic(c));play.textContent=resting;play.setAttribute('aria-pressed','false');return;}
        if(!navigator.onLine){
          els.projector.replaceChildren(node('div','ug-media-note','当前离线。联网后可在此重试，原始出处保留在下方。'));
          play.textContent='联网后重试';return;
        }
        if(c.animated){
          const item=image(c.image,c.title);item.dataset.moving='true';els.projector.replaceChildren(item);
        }else{
          const frame=document.createElement('iframe');frame.title=c.title;frame.allow='encrypted-media; fullscreen; picture-in-picture';
          frame.allowFullscreen=true;frame.referrerPolicy='strict-origin-when-cross-origin';frame.src=c.embed;els.projector.replaceChildren(frame);
        }
        playing=true;play.textContent=c.animated?'停止动图':'关闭播放器';play.setAttribute('aria-pressed','true');
      });
      play.setAttribute('aria-pressed','false');els.actions.append(play);
    }
    if(isStill(c)){
      const retry=button('ug-retry','重新载图',()=>{retry.hidden=true;els.projector.replaceChildren(projectStatic(c));});
      retry.hidden=!els.projector.querySelector('.is-failed');els.actions.append(retry);
    }
    appendDefined(els.sources,link(c.type==='still'?'图集原文 ↗':c.type==='video'?'腾讯视频原片 ↗':c.type==='fashion'?'官方时装页 ↗':'素材出处 ↗',c.source),
      link('图像原地址 ↗',c.image),link('时装效果 ↗',c.effect),link('时装奥义演示 ↗',c.kill));
    if(show.r.source!==c.source)appendDefined(els.sources,link('腾讯形态页 ↗',show.r.source));
    els.prev.disabled=els.next.disabled=show.cuts.length<2;
    for(const [i,b] of [...els.list.children].entries())b.setAttribute('aria-pressed',String(i===cutIndex));
    els.opener.disabled=!api?.open;
  }
  window.UltimateGallery=Object.freeze({mount,enter,leave});
})();
