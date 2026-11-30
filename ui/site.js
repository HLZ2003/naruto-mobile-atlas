(() => {
  'use strict';
  const $=id=>document.getElementById(id);
  const esc=value=>String(value??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  const safe=url=>typeof url==='string'&&/^https:\/\//i.test(url)?url:'';
  const ext=(label,url,cls='')=>safe(url)?'<a class="'+cls+'" href="'+esc(url)+'" target="_blank" rel="noopener noreferrer">'+esc(label)+'</a>':'';
  const icons={info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v6m0-11v1"/>',search:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>',next:'<path d="m9 5 7 7-7 7"/>',prev:'<path d="m15 5-7 7 7 7"/>',down:'<path d="m5 9 7 7 7-7"/>',back:'<path d="M20 12H4m7-7-7 7 7 7"/>',tune:'<path d="M3 7h6m4 0h8M3 17h10m4 0h4"/><circle cx="11" cy="7" r="2"/><circle cx="15" cy="17" r="2"/>',close:'<path d="m6 6 12 12M18 6 6 18"/>',motion:'<path d="M2 13c3-10 6-10 9-1s6 8 11-2"/>',pause:'<path d="M8 5v14m8-14v14"/>'};
  function icon(key){return '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(icons[key]||'')+'</svg>'}
  document.querySelectorAll('[data-icon]').forEach(i=>{i.innerHTML=icon(i.dataset.icon)});
  const all=window.ROSTER||[],art=window.ART||{},music=window.MUSIC||{},recruit=window.RECRUIT||{};
  const community=window.COMMUNITY_MUSIC||{};
  const byId=new Map(all.map(n=>[String(n.id),n]));
  const preferred=['90001','90003','90002','90009','90008','90543','90312','90097','90511','90006','90316','90010','90464','90404','90495','90553'];
  const priority=new Map(preferred.map((id,k)=>[id,k]));
  const ordered=[...all].sort((a,b)=>(priority.get(a.id)??999)-(priority.get(b.id)??999));
  const defaults=['90312','90097','90543','90316'].filter(id=>byId.has(id));
  const coverNames={'漩涡鸣人':'Naruto Uzumaki','宇智波佐助':'Sasuke Uchiha','宇智波鼬':'Itachi Uchiha','波风水门':'Minato Namikaze'};
  let featured=defaults.slice(),program;
  const exhibitions={
    art:{id:'ultimateGallery',name:'UltimateGallery',hash:'#gallery',back:'返回图集',title:'奥义图集'},
    music:{id:'soundLibrary',name:'SoundLibrary',hash:'#music',back:'返回曲库',title:'角色音乐'}
  };
  const mounted=new Set(),scrollPositions={all:0,art:0,music:0};
  let activeView='all',lastHandledHash=null;
  const blurbs={'90312':'九喇嘛的查克拉化作金色披风。鸣人跃起，将尾兽之力送进螺旋手里剑。','90097':'须佐能乎护住身前，炎遁点燃战场。这一册收录佐助的须佐能乎形态。','90543':'豪火球、凤仙火与一双写轮眼。沿着鼬的招式，读到终幕的月读。','90316':'金色闪光与阴九尾之力相连，奥义收在一记飞雷神·尾兽连丸。'};
  const tints=['#d7c8b0','#bec6c4','#d7c1bc','#c4c9b9','#ccbdac','#c3bdc4','#d6c5a8','#babbca'];
  let rank='全部',filtered=[],deck=[],current=null,entry=null,entryScroll=0,feature=0,stopMotion=null,resizeFigure=null,inIdle=false,userPref=null,closePending=false;
  const systemMotion=matchMedia('(prefers-reduced-motion: reduce)');
  try{const v=localStorage.getItem('shinobi-motion');if(v!==null)userPref=v==='reduce'}catch{}
  const reduced=()=>userPref??systemMotion.matches;
  const form=n=>n.form||'基础形态';
  const normalize=s=>String(s||'').normalize('NFKC').toLowerCase().replace(/[\s「」【】（）().·・／/—_-]/g,'');
  const indexText=new Map(ordered.map(n=>[n.id,normalize([n.name,n.id,...(n.aliases||[]),...(n.tags||[]),...((music[n.id]||[]).map(t=>t.title)),...((community[n.id]||[]).map(t=>t.title))].join(' '))]));
  const getRecruit=id=>window.HIGH_RECRUIT?.[id]||recruit[id]||{};
  function matchesMedia(id,key){
    const a=art[id]||{};
    if(key==='music')return !!music[id]?.length;
    if(key==='local')return !!music[id]?.some(t=>window.RecordRoom.hasLocal(t));
    if(key==='named')return !!music[id]?.some(t=>t.verified&&t.medium!=='动画原声');
    if(key==='art')return !!(a.cover||a.illustration||(a.extra||[]).some(x=>x.image&&['community-still','publisher-gif','publisher-still'].includes(x.kind)));
    if(key==='idle')return !!a.idle;
    if(key==='community')return !!community[id]?.length;
    if(key==='recruit')return !!(getRecruit(id).status||'').match(/高招有官方公告|官方确认高招|官方高招/);
    return true;
  }
  function imageLoader(img,sources,failed,loaded){
    const list=[...new Set(sources.filter(u=>safe(u)))];let pos=0;
    img.referrerPolicy='no-referrer';img.draggable=false;img.decoding='async';
    img.onload=()=>{if(loaded)loaded(img,list[pos-1])};
    function next(){if(pos<list.length)img.src=list[pos++];else{img.remove();failed?.()}}
    img.onerror=next;next();
  }
  const watchThumb=new IntersectionObserver(items=>{
    for(const item of items)if(item.isIntersecting){
      const plate=item.target;watchThumb.unobserve(plate);const n=byId.get(plate.dataset.id);
      const img=document.createElement('img');img.alt='';plate.prepend(img);
      const isGallery=plate.dataset.gallery==='true',a=art[n.id]||{};
      const sources=isGallery?[a.illustration,a.cover,(a.extra||[]).find(x=>x.kind==='community-still')?.image]:[n.bust,n.avatar];
      imageLoader(img,sources,()=>{plate.insertAdjacentHTML('beforeend','<span class="cardArtFail">'+(isGallery?'画面未载入':'头像未载入')+'</span>')},(im,url)=>{
        im.classList.toggle('thumbBust',!isGallery&&url!==n.avatar);
      });
    }
  },{rootMargin:'220px 0px'});
  function renderCards(){
    const terms=$('search').value.trim().split(/\s+/).map(normalize).filter(Boolean),selection=$('media').value;
    const musicMode=['music','named','local'].includes(selection);
    $('sharedMusic').hidden=!musicMode;
    if(!musicMode){$('scenePlayer').replaceChildren();$('sharedMusic').open=false}
    filtered=ordered.filter(n=>(rank==='全部'||n.rank===rank)&&matchesMedia(n.id,selection)&&terms.every(t=>indexText.get(n.id).includes(t)));
    const active=!!terms.length||rank!=='全部'||selection!=='all';
    $('resultLine').textContent=active?'找到 '+filtered.length+' 个形态':'';
    $('totalForms').textContent=all.length+' 形态';
    $('archiveTitle').textContent='忍者名录';
    $('ranks').innerHTML=['全部','S','A','B','C'].map(r=>'<button data-rank="'+r+'" aria-pressed="'+(r===rank)+'">'+(r==='全部'?'全部等级':r+' 级')+'</button>').join('');
    watchThumb.disconnect();
    $('cards').innerHTML=filtered.map((n,i)=>{
      const gallery=selection==='art',a=art[n.id]||{},track=selection==='named'?music[n.id]?.find(t=>t.verified&&t.medium!=='动画原声'):window.RecordRoom.preferred(music[n.id]||[]);
      const clipOnly=track&&selection!=='named'&&window.CG_LOCAL?.[track.id]?.video?.path&&!window.CG_LOCAL[track.id].audio?.path;
      const caption=gallery?(a.illustration?'奥义原画':a.cover?'视频封面':'社区静帧'):musicMode&&track?'♪ '+(clipOnly?'本地 CG 原声':track.title):'';
      return '<button class="card" data-id="'+esc(n.id)+'" aria-label="'+esc(n.name+'，'+n.rank+' 级，编号 '+n.id)+'"><span class="plate" data-id="'+esc(n.id)+'" data-gallery="'+gallery+'" style="--tint:'+tints[i%tints.length]+'"><span class="grade" data-rank="'+esc(n.rank)+'">'+esc(n.rank)+'</span></span><span class="cardText"><strong>'+esc(n.base)+'</strong><span class="cardBottom"><span>'+esc(form(n))+'</span><span class="cardId">#'+esc(n.id)+'</span></span>'+(caption?'<span class="cardCaption">'+esc(caption)+'</span>':'')+'</span></button>';
    }).join('');
    $('cards').querySelectorAll('.plate').forEach(p=>watchThumb.observe(p));
    $('noResults').hidden=!!filtered.length;
  }
  function buildCoverChoices(){
    const strip=$('heroDots');
    for(const [i,id] of featured.entries()){
      const n=byId.get(id),button=document.createElement('button');
      button.className='coverChoice';button.type='button';button.dataset.feature=String(i);button.setAttribute('aria-label',n.name);
      button.innerHTML='<span class="coverIndex" aria-hidden="true">'+String(i+1).padStart(2,'0')+'</span><span class="coverThumb" aria-hidden="true"></span><span class="coverChoiceText"><strong>'+esc(n.base)+'</strong><small>'+esc(form(n))+'</small></span>';
      const img=document.createElement('img');img.alt='';img.referrerPolicy='no-referrer';img.decoding='async';
      if(window.FEATURED_CATALOG?.movies?.[id]?.poster)img.src=window.FEATURED_CATALOG.movies[id].poster;
      else{img.src=n.bust;img.dataset.portrait='true'}
      img.addEventListener('error',()=>img.remove(),{once:true});
      button.querySelector('.coverThumb').append(img);strip.append(button);
    }
  }
  function featureMedia(n){
    const button=$('heroListen');
    const action=(music[n.id]||[]).some(window.RecordRoom.hasLocal)?'music':art[n.id]?.idle&&!reduced()?'idle':'';
    button.hidden=!action;
    if(button.dataset.action===action)return;
    button.dataset.action=action;
    button.innerHTML=action==='idle'?'<span aria-hidden="true">▶</span> 看游戏待机':'<span aria-hidden="true">▶</span> 听 CG 原声';
  }
  function renderFeature(){
    const n=byId.get(featured[feature]);if(!n)return;
    const hero=$('heroArt').closest('.hero'),title=$('heroName');
    hero.dataset.actor=n.id;hero.dataset.longName=String(n.base.length>=5);title.setAttribute('aria-label',n.base);title.style.setProperty('--cover-chars',String(n.base.length));
    title.replaceChildren(...Array.from(n.base,(character,i)=>{
      const span=document.createElement('span');span.className='coverGlyph';span.setAttribute('aria-hidden','true');
      span.style.setProperty('--letter',String(i));span.textContent=character;return span;
    }));
    const fact=label=>String(n.facts?.find(f=>f.label===label)?.value||'').split(/\s*[／/]\s*/)[0];
    const roman=coverNames[n.base],subtitle=$('heroRoman');
    subtitle.textContent=roman?roman.toUpperCase():'奥义 · '+fact('奥义忍术');
    subtitle.lang=roman?'en':'zh-CN';subtitle.classList.toggle('isFact',!roman);
    $('heroRank').innerHTML='<strong>'+esc(n.rank)+'</strong> 级忍者';
    $('heroID').textContent='NO. '+n.id;
    featureMedia(n);
    $('heroForm').textContent=form(n);
    $('heroCounter').textContent=String(feature+1).padStart(2,'0')+' / '+String(featured.length).padStart(2,'0');
    $('heroDesc').textContent=blurbs[n.id]||['一技能','二技能'].map(label=>{const skill=fact(label);return skill?label+'「'+skill+'」':''}).filter(Boolean).join('　·　');
    program?.remember(feature);
    if(!$('heroDots').childElementCount)buildCoverChoices();
    for(const choice of $('heroDots').children){if(Number(choice.dataset.feature)===feature)choice.setAttribute('aria-current','true');else choice.removeAttribute('aria-current')}
    const strip=$('heroDots'),active=strip.children[feature];
    if(strip.scrollWidth>strip.clientWidth&&active){
      const left=active.offsetLeft-strip.offsetLeft,right=left+active.offsetWidth;
      if(left<strip.scrollLeft||right>strip.scrollLeft+strip.clientWidth)strip.scrollTo({left:Math.max(0,left-12),behavior:reduced()?'instant':'smooth'});
    }
    const img=document.createElement('img');img.alt='';img.dataset.subject=n.id;$('heroArt').replaceChildren(img);
    imageLoader(img,[n.bust,n.portrait,n.avatar],()=>{if(featured[feature]===n.id&&!$('heroArt').querySelector('img'))$('heroArt').innerHTML='<span class="heroFail">角色图像未载入</span>'});
  }
  function setFeature(step){feature=(feature+step+featured.length)%featured.length;renderFeature()}
  function setNav(key){$('media').value=key;rank='全部';$('search').value='';renderCards();$('archive').scrollIntoView()}
  function onAction(el,event,fn){el.addEventListener(event,fn)}
  onAction($('ranks'),'click',e=>{const b=e.target.closest('button');if(!b)return;rank=b.dataset.rank;renderCards();$('ranks').querySelector('[aria-pressed="true"]').focus({preventScroll:true})});
  onAction($('search'),'input',renderCards);onAction($('media'),'change',renderCards);onAction($('reset'),'click',()=>setNav('all'));
  function viewSearch(){return activeView==='all'?$('search'):$(exhibitions[activeView].id).querySelector('input[type=search],input')}
  function pageTitle(name){document.title=(name||exhibitions[activeView]?.title||'忍者图鉴 · 放映厅')+'｜腾讯魔方《火影忍者》手游'}
  function applyView(key,position){
    const previous=activeView,changed=key!==previous,exhibit=exhibitions[key];
    if(changed){
      scrollPositions[previous]=window.scrollY;
      if(exhibitions[previous])window[exhibitions[previous].name]?.leave();
      else $('scenePlayer').replaceChildren();
    }
    activeView=key;document.body.dataset.view=key;pageTitle();
    for(const el of [document.querySelector('.hero'),document.querySelector('.reelShelf'),$('archive')])el.hidden=key!=='all';
    for(const [tab,cfg] of Object.entries(exhibitions))$(cfg.id).hidden=key!==tab;
    for(const button of document.querySelectorAll('[data-nav]')){
      if(button.dataset.nav===key)button.setAttribute('aria-current','page');else button.removeAttribute('aria-current');
    }
    if(exhibit){
      const page=window[exhibit.name];
      if(!mounted.has(key)){page.mount($(exhibit.id),{open:(id,trigger,ids,section)=>openRecord(String(id),trigger,ids||[],false,section)});mounted.add(key)}
      if(changed)page.enter();
    }
    if(position==='archive')$('archive').scrollIntoView({behavior:'instant'});
    else if(typeof position==='number')window.scrollTo({top:position,behavior:'instant'});
  }
  function navigateView(key,hash){
    const next=hash||exhibitions[key]?.hash||'#top';
    if(location.hash!==next)history.pushState({exhibit:key},'',next);
    lastHandledHash=next;
    applyView(key,next==='#archive'?'archive':0);
  }
  document.querySelectorAll('[data-nav]').forEach(b=>onAction(b,'click',()=>navigateView(b.dataset.nav,b.dataset.nav==='all'?'#archive':undefined)));
  onAction(document.querySelector('.brand'),'click',e=>{if(!e.ctrlKey&&!e.metaKey){e.preventDefault();navigateView('all')}});
  onAction(document.querySelector('.skip'),'click',e=>{e.preventDefault();navigateView('all','#archive');$('search').focus({preventScroll:true})});
  onAction($('pageTop'),'click',e=>{e.preventDefault();window.scrollTo({top:0,behavior:reduced()?'instant':'smooth'})});
  onAction($('editFeature'),'click',()=>program.open(feature,$('editFeature')));
  onAction($('featPrev'),'click',()=>setFeature(-1));onAction($('featNext'),'click',()=>setFeature(1));
  onAction($('heroDots'),'click',e=>{const b=e.target.closest('button');if(b){feature=Number(b.dataset.feature);renderFeature();$('heroDots').children[feature].focus({preventScroll:true})}});
  onAction($('aboutButton'),'click',()=>$('about').showModal());onAction($('closeAbout'),'click',()=>$('about').close());
  onAction($('scenePlay'),'click',()=>{
    const player=document.createElement('audio');player.controls=true;
    player.src='https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview126/v4/2d/43/ee/2d43ee63-6741-61a9-c450-278a388f094f/mzaf_7511781441872544640.plus.aac.p.m4a';
    player.addEventListener('error',()=>{$('scenePlayer').append(document.createTextNode('试听未加载，可打开 Apple Music 发行页。'))},{once:true});
    $('scenePlayer').replaceChildren(player);player.play().catch(()=>{});
  });
  onAction($('sharedMusic'),'toggle',()=>{if(!$('sharedMusic').open)$('scenePlayer').replaceChildren()});
  function stopFigure(){if(stopMotion){stopMotion();stopMotion=null}if(resizeFigure){resizeFigure.disconnect();resizeFigure=null}}
  function stageImage(n,dir){
    stopFigure();const owner=$('mainArt');const a=art[n.id]||{};
    const figure=document.createElement('div');figure.className='figure'+(dir&& !reduced()?(dir>0?' turnNext':' turnPrev'):'');
    const box=document.createElement('div');box.className='imageBox';const img=document.createElement('img');
    img.alt=n.name+(inIdle?' · 游戏内待机演示':' · 人物立绘');box.append(img);figure.append(box);
    const old=dir&&!reduced()?owner.querySelector('.figure:not(.ghost)'):null;
    owner.replaceChildren(figure);
    if(old){
      old.className='figure ghost '+(dir>0?'departLeft':'departRight');old.setAttribute('aria-hidden','true');owner.prepend(old);
      old.addEventListener('animationend',e=>{if(e.target===old)old.remove()},{once:true});setTimeout(()=>old.remove(),470);
    }
    const idle=inIdle&&a.idle;
    const btn=$('idleToggle');btn.hidden=!a.idle||reduced();btn.textContent=idle?'返回立绘':'看游戏待机';btn.setAttribute('aria-pressed',String(!!idle));
    const kind=n.portraitKind||'单幅立绘';
    $('artType').textContent=idle?'游戏内待机 · 官方演示':kind;
    imageLoader(img,idle?[idle.image]:[n.portrait,n.avatar],()=>{
      if(!figure.isConnected||figure.classList.contains('ghost')||current!==n.id)return;
      box.remove();figure.innerHTML='<span class="imageFailure">'+(idle?'待机动图未载入':'人物图像未载入')+'<br>可继续阅读形态档案</span>';
      $('artType').textContent='图像暂不可用';
    },(im,url)=>{
      if(!figure.isConnected||figure.classList.contains('ghost')||current!==n.id)return;
      const isPortrait=!idle&&url===n.portrait,st=isPortrait&&window.PoseMotion.study(n.id,url);
      const rect=(isPortrait&&(n.portraitBounds||st?.bounds))||[0,0,im.naturalWidth,im.naturalHeight];
      function fit(){
        const w=figure.clientWidth,h=figure.clientHeight;if(!w||!h)return;
        const bw=rect[2]-rect[0],bh=rect[3]-rect[1],scale=Math.min(w*.94/bw,h*.94/bh);
        Object.assign(box.style,{width:im.naturalWidth*scale+'px',height:im.naturalHeight*scale+'px',left:(w-bw*scale)/2-rect[0]*scale+'px',top:(h-bh*scale)/2-rect[1]*scale+'px'});
      }
      fit();resizeFigure=new ResizeObserver(fit);resizeFigure.observe(figure);
      if(isPortrait&&!reduced()){
        if(st)stopMotion=window.PoseMotion.animate(im,box,n.id);
        if(!stopMotion)box.classList.add('breatheBox');
      }
      $('artType').textContent=idle?'游戏内待机 · 官方演示':isPortrait?kind+(reduced()?' · 静止':st?' · 局部形变':' · 单图呼吸'):'同形态头像 · 立绘未载入';
    });
  }
  function wing(el,n){
    el.replaceChildren();el.hidden=!n;el.disabled=!n;if(!n)return;
    const img=document.createElement('img');img.alt='';const label=document.createElement('span');label.textContent=n.name;el.append(img,label);
    imageLoader(img,[n.portrait,n.avatar]);
  }
  function mediaTile(label,image,url){
    return '<figure class="mediaTile"><a href="'+esc(safe(image))+'" target="_blank" rel="noopener noreferrer"><img loading="lazy" referrerpolicy="no-referrer" alt="'+esc(label)+'" src="'+esc(safe(image))+'"></a><figcaption>'+esc(label)+' '+ext('出处 ↗',url)+'</figcaption></figure>';
  }
  function action(label,url,type='frame'){return safe(url)?'<button class="lineButton mediaButton" data-type="'+type+'" data-url="'+esc(url)+'">'+esc(label)+'</button>':''}
  function mediaBlock(actions){return '<div class="mediaBlock"><div class="mediaActions">'+actions+'</div><div class="embed"></div></div>'}
  function extraSection(title,items,cat){
    if(!items.length)return '';
    const body=items.map(x=>{
      if(cat==='stills')return mediaTile(x.label,x.image,x.url);
      if(cat==='gif')return '<div><p>'+esc(x.label)+'</p>'+mediaBlock(action('观看图文动图',x.image,'image')+ext('发布原文 ↗',x.url,'external'))+'</div>';
      if(cat==='film')return '<div><p>'+esc(x.label)+'</p>'+mediaBlock(action('打开官方播放器',x.embed)+ext('观看原片 ↗',x.url,'external'))+'</div>';
      return '<li>'+ext(x.label,x.url)+' '+ext('时装效果 ↗',x.effect)+' '+ext('时装奥义 ↗',x.kill)+'</li>';
    }).join('');
    return '<details class="extraItems"><summary>'+esc(title)+'（'+items.length+'）</summary>'+(cat==='stills'?'<div class="mediaGrid">'+body+'</div>':cat==='links'?'<ul>'+body+'</ul>':body)+'</details>';
  }
  function renderDossier(n){
    const a=art[n.id]||{},items=a.extra||[],tracks=music[n.id]||[],r=getRecruit(n.id);
    const facts=[...(n.facts||[])];
    const siblings=ordered.filter(s=>s.base===n.base);
    document.querySelector('.asideInner h2').textContent=n.base;
    $('sibling').innerHTML=siblings.map(s=>'<option value="'+s.id+'" '+(s.id===n.id?'selected':'')+'>'+esc(form(s)+' · '+s.rank+' 级')+'</option>').join('');$('sibling').disabled=siblings.length<2;
    $('sourceRole').href=n.source;
    $('facts').innerHTML='<dl class="factsList">'+facts.map(f=>'<dt>'+esc(f.label)+'</dt><dd>'+esc(f.value)+(f.source?' '+ext('出处 ↗',f.source,'factSource'):'')+'</dd>').join('')+'</dl><div class="sourceLinks">'+ext('腾讯形态数据 ↗',n.detail)+ext('立绘出处 ↗',n.portraitSource||n.source)+(r.url?ext((r.status||'招募出处')+' ↗',r.url):'')+'</div>';
    const memes=community[n.id]||[];
    if(memes.length){
      $('facts').insertAdjacentHTML('beforeend','<div class="fanNotes"><h4>玩家配乐梗</h4>'+memes.map(t=>'<p>玩家「'+esc(t.author)+'」在剪辑中给这一形态配上《'+esc(t.title)+'》。原分集标题为「'+esc(t.clipTitle)+'」。</p>'+(t.note?'<p class="note">'+esc(t.note)+'</p>':'')+ext('看原作者第 '+t.page+' 集 ↗',t.url,'external')).join('')+'</div>');
    }
    const stills=items.filter(x=>['publisher-still','community-still'].includes(x.kind)&&safe(x.image));
    const gifs=items.filter(x=>x.kind==='publisher-gif'&&safe(x.image));
    const others=items.filter(x=>!['publisher-still','community-still','publisher-gif','motion-film','idle-gif','fashion'].includes(x.kind));
    const main=a.illustration||a.cover;
    $('artInfo').innerHTML=(main?mediaTile(a.illustration?'官方独立奥义原画':a.coverKind||'奥义视频封面',main,a.illustration||a.video):'<p>尚无可核验的奥义封面，可从下方查看该形态的演出与出处。</p>')+
      (a.illustration?'':'<p class="note">此形态的官方独立奥义静态原画尚待核实。</p>')+
      mediaBlock(action('播放奥义演示',a.embed)+ext('腾讯视频中观看 ↗',a.video,'external'))+
      extraSection('发行方图文动图',gifs,'gif')+extraSection('社区与图文静帧',stills,'stills')+extraSection('游戏待机与站街',items.filter(x=>x.kind==='idle-gif'),'gif')+extraSection('官方定格演出',items.filter(x=>x.kind==='motion-film'),'film')+
      extraSection('所属时装',items.filter(x=>x.kind==='fashion'),'links')+extraSection('彩蛋与活动记录',others,'links')+
      (a.idle?'<p class="note">'+ext('发行方游戏待机演示原文 ↗',a.idle.url)+'</p>':'');
    window.RecordRoom.mount($('musicInfo'),n,tracks);
    $('dossier').querySelectorAll('.mediaTile img').forEach(im=>im.addEventListener('error',()=>{const text=document.createElement('span');text.className='failedTile';text.textContent='图片未能载入，可查看原出处';im.replaceWith(text)}));
  }
  function showRecord(id,dir=0){
    const n=byId.get(id);if(!n)return;
    current=id;inIdle=false;pageTitle(n.name);const i=deck.indexOf(id),many=deck.length>1;
    $('viewName').textContent=n.base;$('viewName').style.setProperty('--name-units',String(Math.max(n.base.length,5)));$('viewForm').textContent=form(n);
    $('viewNumber').textContent='NO. '+n.id+'   /   '+n.rank+' 级忍者';
    $('position').textContent=(i+1)+' / '+deck.length;
    $('prev').disabled=$('next').disabled=!many;
    wing($('leftWing'),many?byId.get(deck[(i-1+deck.length)%deck.length]):null);
    wing($('rightWing'),many?byId.get(deck[(i+1)%deck.length]):null);
    stageImage(n,dir);renderDossier(n);$('viewerScroll').scrollTop=0;
  }
  function openRecord(id,trigger,sequence,pop=false,section=''){
    if(!byId.has(id)||closePending)return;
    const fx=section||reduced()?null:window.NinjaRotary?.captureCard(trigger);
    if(!$('viewer').open){
      entry=trigger||null;entryScroll=window.scrollY;
      window.SoundLibrary?.pause?.();window.UltimateGallery?.pause?.();
      $('closeView').innerHTML=icon('back')+(exhibitions[activeView]?.back||'返回名录');
      $('scenePlayer').replaceChildren();
      document.body.style.overflow='hidden';$('viewer').showModal();
      $('closeView').focus({preventScroll:true});
    }
    deck=sequence.includes(id)?sequence:ordered.map(n=>n.id);showRecord(id);
    if(section)goFolio(section);
    else if(fx)window.NinjaRotary?.open(fx);
    if(!pop){history.pushState({shinobi:true,parentView:activeView,parentHash:location.hash},'','#ninja='+id+({musicInfo:'/music',artInfo:'/art'}[section]||''));lastHandledHash=location.hash}
  }
  function switchRecord(id,dir){
    if(!current||current===id)return;
    if(!deck.includes(id))deck=ordered.filter(n=>n.base===byId.get(id).base).map(n=>n.id);
    const fx=!reduced()&&window.NinjaRotary?.captureTurn(dir,id);
    showRecord(id,fx?0:dir);if(fx)window.NinjaRotary?.turn(fx);history.replaceState(history.state,'','#ninja='+id);lastHandledHash=location.hash;
  }
  function advance(step){if(deck.length>1)switchRecord(deck[(deck.indexOf(current)+step+deck.length)%deck.length],step)}
  function finishClose(){
    closePending=false;if(!$('viewer').open)return;
    const fx=!reduced()&&window.NinjaRotary?.captureExit(entry);
    if(ownedFullscreen&&document.fullscreenElement)document.exitFullscreen().catch(()=>{});
    window.RecordRoom.dispose();stopFigure();$('mainArt').replaceChildren();$('musicInfo').replaceChildren();$('artInfo').replaceChildren();$('viewer').close();
    document.body.style.overflow='';current=null;pageTitle();window.scrollTo(0,entryScroll);
    if(entry?.isConnected)entry.focus({preventScroll:true});
    else viewSearch()?.focus({preventScroll:true});if(fx)window.NinjaRotary?.close(fx,entry);
  }
  function closeView(){
    if(closePending)return;
    if(history.state?.shinobi){closePending=true;history.back()}
    else{history.replaceState({exhibit:activeView},'',location.pathname+location.search+(exhibitions[activeView]?.hash||'#top'));lastHandledHash=location.hash;finishClose()}
  }
  function route(){
    if(lastHandledHash===location.hash)return;
    lastHandledHash=location.hash;
    const match=location.hash.match(/^#ninja=(\d+)(?:\/(music|art))?$/),id=match?.[1],section={music:'musicInfo',art:'artInfo'}[match?.[2]]||'';
    if(id&&byId.has(id)){
      if(!$('viewer').open){
        const parent=history.state?.parentView;
        if(parent&&parent!==activeView&&(parent==='all'||exhibitions[parent]))applyView(parent,scrollPositions[parent]);
        openRecord(id,null,ordered.map(n=>n.id),true,section);
      }
        else {
          if(current!==id){if(!deck.includes(id))deck=ordered.map(n=>n.id);showRecord(id)}
          if(section)goFolio(section);
        }
    }else{
      const key=location.hash==='#gallery'?'art':location.hash==='#music'?'music':'all';
      const wasOpen=$('viewer').open;if(wasOpen)finishClose();
      const dest=key!==activeView?scrollPositions[key]:undefined;
      applyView(key,location.hash==='#archive'&&!wasOpen&&dest===undefined?'archive':dest);
    }
  }
  function motionState(){
    const quiet=reduced(),home=$('homeMotion'),homeLabel=quiet?'开启动效':'暂停动效';
    document.documentElement.dataset.motionPreference=userPref===null?'system':quiet?'reduce':'motion';
    document.documentElement.classList.toggle('noMotion',quiet);
    home.setAttribute('aria-pressed',String(quiet));home.setAttribute('aria-label',homeLabel);home.title=homeLabel;home.innerHTML=icon(quiet?'motion':'pause')+'<span>'+homeLabel+'</span>';
    $('reduce').setAttribute('aria-pressed',String(quiet));$('reduce').innerHTML=icon(quiet?'pause':'motion')+(quiet?'减少动态：开':'减少动态：关');
    const lead=byId.get(featured[feature]);if(lead)featureMedia(lead);
    if(current){if(quiet){window.NinjaRotary?.cancel();inIdle=false;document.querySelectorAll('.embed img').forEach(x=>x.closest('.embed').replaceChildren())}stageImage(byId.get(current),0)}
  }
  function toggleMotion(){userPref=!reduced();try{localStorage.setItem('shinobi-motion',userPref?'reduce':'motion')}catch{}motionState()}
  onAction($('reduce'),'click',toggleMotion);onAction($('homeMotion'),'click',toggleMotion);
  systemMotion.addEventListener('change',motionState);
  function goFolio(section){
    const target=section==='community'?$('facts').querySelector('.fanNotes'):$(section)?.closest('section');
    target?.scrollIntoView({block:'start'});
  }
  document.querySelectorAll('[data-folio]').forEach(b=>onAction(b,'click',()=>goFolio(b.dataset.folio)));
  onAction($('cards'),'click',e=>{
    const b=e.target.closest('.card');if(!b)return;
    const section={music:'musicInfo',local:'musicInfo',named:'musicInfo',art:'artInfo',community:'community'}[$('media').value];
    openRecord(b.dataset.id,b,filtered.map(n=>n.id),false,section);
    if($('media').value==='named')window.RecordRoom.selectNamed();
  });
  onAction($('heroOpen'),'click',()=>openRecord(featured[feature],$('heroOpen'),ordered.map(n=>n.id)));
  onAction($('heroListen'),'click',()=>{
    if($('heroListen').dataset.action==='idle'){
      if(reduced())return;
      openRecord(featured[feature],$('heroListen'),ordered.map(n=>n.id));
      if(current===featured[feature]&&art[current]?.idle){inIdle=true;stageImage(byId.get(current),0)}
      return;
    }
    openRecord(featured[feature],$('heroListen'),ordered.map(n=>n.id),false,'musicInfo');window.RecordRoom.play();
  });
  onAction($('closeView'),'click',closeView);onAction($('viewer'),'cancel',e=>{e.preventDefault();closeView()});
  let ownedFullscreen=false;
  if(!document.fullscreenEnabled)$('fullscreen').hidden=true;
  onAction($('fullscreen'),'click',async()=>{
    try{if(document.fullscreenElement){await document.exitFullscreen()}else{await document.documentElement.requestFullscreen();ownedFullscreen=true}}
    catch{$('fullscreen').title='当前浏览器未提供沉浸全屏'}
  });
  onAction(document,'fullscreenchange',()=>{if(!document.fullscreenElement)ownedFullscreen=false;$('fullscreen').setAttribute('aria-pressed',String(!!document.fullscreenElement))});
  onAction($('viewerScroll'),'scroll',()=>{const reading=$('viewerScroll').scrollTop>220;$('toPortrait').hidden=!reading;$('barTitle').hidden=reading});
  onAction($('toPortrait'),'click',()=>{$('viewerScroll').scrollTo({top:0,behavior:reduced()?'instant':'smooth'});$('closeView').focus({preventScroll:true})});
  onAction($('prev'),'click',()=>advance(-1));onAction($('next'),'click',()=>advance(1));
  onAction($('leftWing'),'click',()=>advance(-1));onAction($('rightWing'),'click',()=>advance(1));
  onAction($('sibling'),'change',()=>{switchRecord($('sibling').value,1);$('closeView').focus({preventScroll:true})});
  onAction($('readDetail'),'click',()=>$('dossier').scrollIntoView({behavior:reduced()?'instant':'smooth',block:'start'}));
  const idleToggle=document.createElement('button');idleToggle.id='idleToggle';idleToggle.className='readButton';idleToggle.hidden=true;$('readDetail').before(idleToggle);
  onAction(idleToggle,'click',()=>{inIdle=!inIdle;stageImage(byId.get(current),0)});
  onAction($('dossier'),'click',e=>{
    const b=e.target.closest('.mediaButton');if(!b)return;
    window.RecordRoom.stop();
    const holder=b.closest('.mediaBlock').querySelector('.embed');
    document.querySelectorAll('.embed').forEach(h=>h.replaceChildren());
    let node;
    if(b.dataset.type==='audio'){
      node=document.createElement('audio');node.controls=true;node.preload='none';node.src=b.dataset.url;
      node.addEventListener('error',()=>{holder.append(document.createTextNode('试听未载入，可前往发行平台。'))},{once:true});
      holder.append(node);node.play().catch(()=>{});return;
    }
    if(b.dataset.type==='image'){
      node=document.createElement('img');node.alt=b.closest('.mediaBlock').previousElementSibling?.textContent||'发布方图文动图';holder.append(node);
      imageLoader(node,[b.dataset.url],()=>{holder.textContent='动图未能载入，可查看发布原文。'});return;
    }
    node=document.createElement('iframe');node.title=b.textContent+' · '+byId.get(current).name;node.allow='autoplay; encrypted-media; fullscreen; picture-in-picture';node.allowFullscreen=true;
    node.src=b.dataset.url;holder.append(node);
    const msg=document.createElement('p');msg.className='note';msg.textContent='若播放器没有响应，可用上方的平台入口观看或试听。';holder.append(msg);
  });
  let start=null;
  onAction($('stage'),'pointerdown',e=>{start=!e.isPrimary||e.button!==0||e.target.closest('button,a,select')?null:{id:e.pointerId,x:e.clientX,y:e.clientY}});
  onAction($('stage'),'pointercancel',()=>{start=null});
  onAction($('stage'),'pointermove',e=>{if(start&&e.pointerId===start.id&&Math.abs(e.clientY-start.y)>25&&Math.abs(e.clientY-start.y)>Math.abs(e.clientX-start.x))start=null});
  onAction($('stage'),'pointerup',e=>{if(!start||start.id!==e.pointerId)return;const dx=e.clientX-start.x,dy=e.clientY-start.y;start=null;if(Math.abs(dx)>52&&Math.abs(dx)>Math.abs(dy)*1.6)advance(dx<0?1:-1)});
  onAction(document,'keydown',e=>{
    if(e.ctrlKey||e.altKey||e.metaKey||e.isComposing||e.target.matches('input,select,textarea')||document.querySelector('dialog[open]:not(#viewer)'))return;
    if(current&&['ArrowRight','ArrowLeft'].includes(e.key)){e.preventDefault();advance(e.key==='ArrowRight'?1:-1)}
    else if(!current&&e.key==='/'){e.preventDefault();viewSearch()?.focus()}
  });
  addEventListener('popstate',route);addEventListener('hashchange',route);
  if(Object.values(art).some(a=>a.idle))$('media').add(new Option('有游戏待机','idle'));
  if(Object.values(music).some(tracks=>tracks.some(t=>t.verified&&t.medium!=='动画原声')))$('media').add(new Option('可播具名曲','named'));
  if(Object.keys(community).length)$('media').add(new Option('有玩家配乐梗','community'));
  if(Object.keys(window.CG_LOCAL||{}).length)$('media').add(new Option('有本地 CG 原声','local'));
  program=window.FeatureProgram.create(all,defaults,(active,saved)=>{
    featured=program.slots;feature=active;$('heroDots').replaceChildren();renderFeature();
    $('programNotice').hidden=saved;
  });
  featured=program.slots;feature=program.active;
  renderCards();renderFeature();motionState();route();
})();
