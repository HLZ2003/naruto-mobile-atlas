(() => {
  'use strict';
  const element = (tag, cls, text) => {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined) node.textContent = text;
    return node;
  };
  const web = url => typeof url === 'string' && /^https:\/\//.test(url);
  const local = path => typeof path === 'string' && path.startsWith('media/cg/') && !/[\\]|\.\./.test(path);
  const clock = n => Number.isFinite(n) && n > 0 ? Math.floor(n / 60) + ':' + String(Math.floor(n % 60)).padStart(2,'0') : '—';
  const norm = s => String(s || '').normalize('NFKC').toLowerCase().replace(/[\s「」【】（）·()／/_—-]/g,'');
  const button = (text, cls) => {const b=element('button',cls,text); b.type='button'; return b};
  const link = (text, url) => {
    const a=element('a','sl-link',text);a.href=url;a.target='_blank';a.rel='noopener noreferrer';return a;
  };
  const icons = {
    play:'<path d="M7.5 4.8 18.5 12l-11 7.2z" fill="currentColor"/>',
    pause:'<path d="M7 5h3.5v14H7zM14 5h3.5v14H14z" fill="currentColor"/>',
    search:'<circle cx="10.3" cy="10.3" r="6.2"/><path d="m15 15 5 5"/>',
    back:'<path d="m14.5 6-6 6 6 6"/>', next:'<path d="m9.5 6 6 6-6 6"/>',
    arrow:'<path d="M5 12h14m-6-6 6 6-6 6"/>',
    external:'<path d="M6 18 18 6M8 6h10v10"/>'
  };
  const icon = key => '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">'+icons[key]+'</svg>';
  let root, api, refs={}, records=[], selected=null, view=[], scope='all', media=null, frame=null, variant=null, active=false, mounted=false;
  const tabs=[['all','游戏曲库'],['local','本地 CG'],['release','具名发行'],['clip','动画原声'],['scene','游戏共用'],['fan','玩家选曲']];
  const sources = () => (window.CG_LOCAL || {});
  const visual = t => window.CG_VISUAL?.[t.id] || {};
  const scopeOf = m => m.medium === '动画原声' ? 'clip' : 'release';
  function classify(kind) {
    if (/CG/i.test(kind)) return 'CG 配乐';
    if (/定格|漫画|原片随听/.test(kind)) return '定格与漫画';
    return '角色主题';
  }
  function choices(t) {
    if (t.scope==='local') {
      const v=t.local.video, peaks=t.visual, list=[];
      if(local(v.audioPath))list.push({key:'mix',label:'原片混音',src:v.audioPath,format:'audio',duration:v.audioDuration,wave:peaks.mixAmplitudes});
      if(local(peaks.stem?.path))list.push({key:'stem',label:'减人声伴奏',src:peaks.stem.path,format:'audio',duration:peaks.stem.duration,wave:peaks.amplitudes});
      if(local(v.path))list.push({key:'film',label:'CG 原片',src:v.path,format:'video',duration:v.duration});
      return list;
    }
    const raw=t.raw;
    const list=[];
    if(web(raw.playUrl))list.push({key:'audio',label:t.scope==='scene'?'官方试听':'原发音频',src:raw.playUrl,format:'audio',duration:raw.duration});
    if(web(raw.embedUrl)&&/^https:\/\/(?:player\.bilibili\.com|open\.spotify\.com)\//.test(raw.embedUrl)){
      list.push({key:'embed',label:raw.playMode||'来源播放器',src:raw.embedUrl,format:'iframe',duration:raw.clipDuration||raw.duration});
    }
    if(!list.length && web(raw.previewSource) && /^https:\/\/open\.spotify\.com\/track\//.test(raw.previewSource)){
      list.push({key:'preview',label:'Spotify 官方试听',src:raw.previewSource.replace('/track/','/embed/track/'),format:'iframe'});
    }
    return list;
  }
  function build() {
    const roles=new Map((window.ROSTER||[]).map(n=>[String(n.id),n]));
    const map=new Map();const catalogue=[];
    const add = track => {track.options=choices(track);track.search=norm([track.title,track.role?.name,track.role?.id,...(track.role?.aliases||[]),track.raw.album,track.raw.credit,track.raw.author,track.kind].join(' '));catalogue.push(track)};
    for(const [form, songs] of Object.entries(window.MUSIC||{})){
      const role=roles.get(form);if(!role)continue;
      for(const song of songs){
        const record=sources()[song.id];
        if(record?.video && local(record.video.path)){
          if(!map.has(record.video.path)){
            const track={key:'local-'+form,role,raw:song,local:record,visual:visual(song),related:[],scope:'local',kind:'CG 原片混音',title:(role.form||role.base)+' · CG 原声',category:'CG 配乐',duration:record.video.audioDuration||record.video.duration};
            map.set(record.video.path,track);add(track);
          }
          map.get(record.video.path).related.push(song);
        }
        add({key:form+'-'+song.id,role,raw:song,local:record,visual:visual(song),scope:scopeOf(song),kind:song.kind,title:song.title,category:classify(song.kind),duration:song.clipDuration||song.duration});
      }
    }
    const scene={title:'决斗场见-主场景BGM',credit:'火影忍者手游',url:'https://music.apple.com/us/album/1706158726?i=1706158730',cover:'https://is1-ssl.mzstatic.com/image/thumb/Music126/v4/ca/b1/c8/cab1c82b-8214-6cfe-5ac5-df21dac2903a/6942870363516.jpg/600x600bb.jpg',playUrl:'https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview126/v4/2d/43/ee/2d43ee63-6741-61a9-c450-278a388f094f/mzaf_7511781441872544640.plus.aac.p.m4a',duration:30};
    add({key:'scene-main',role:null,raw:scene,scope:'scene',kind:'游戏主场景 BGM',title:scene.title,category:'游戏共用',duration:30});
    for(const [form, songs] of Object.entries(window.COMMUNITY_MUSIC||{})){
      const role=roles.get(form);if(!role)continue;
      for(const song of songs)add({key:'fan-'+form+'-'+song.page,role,raw:song,scope:'fan',kind:'玩家剪辑配乐',title:song.title,category:'玩家选曲'});
    }
    const weight=t=>t.key==='local-90312'?-1:({local:0,release:1,clip:2,scene:3,fan:4}[t.scope]);
    return catalogue.sort((a,b)=>weight(a)-weight(b));
  }
  function picture(t) {
    const raw=t.raw, still=t.visual?.still;
    if(local(still))return {url:still,label:'形态 CG 定帧'};
    if(web(raw.cover))return {url:raw.cover,label:'发行专辑封面'};
    const mid=raw.albumUrl?.match(/albumDetail\/([a-z\d]+)/i)?.[1];
    if(mid)return {url:'https://y.qq.com/music/photo_new/T002R300x300M000'+mid+'_4.jpg',label:'发行专辑封面'};
    if(web(t.role?.bust))return {url:t.role.bust,label:'形态立绘'};
    return null;
  }
  function poster(t,container,caption) {
    const p=picture(t);
    container.replaceChildren();
    if(caption)caption.textContent=p?.label||'尚无封面来源';
    if(!p)return;
    const img=element('img');img.alt='';img.referrerPolicy='no-referrer';img.decoding='async';
    if(!caption)img.loading='lazy';
    img.onerror=()=>{
      if(web(t.role?.bust)&&img.getAttribute('src')!==t.role.bust){
        img.src=t.role.bust;if(caption)caption.textContent='形态立绘';
      }else{img.remove();if(caption)caption.textContent='封面未载入'}
    };
    img.src=p.url;container.append(img);
  }
  function pause() {
    if(media){const previous=media;media=null;previous.pause();previous.removeAttribute('src');previous.load();previous.remove()}
    if(frame){frame.remove();frame=null}
    if(!root||!mounted)return;
    root.dataset.playing='false';root.dataset.screen='false';
    refs.screen.replaceChildren();refs.message.textContent='';updateControls();
  }
  function updateControls() {
    if(!selected||!refs.play)return;
    const playing=!!media&&!media.paused&&!media.ended;
    root.dataset.playing=String(playing);
    refs.play.hidden=!variant;
    refs.play.innerHTML=icon(frame?'pause':playing?'pause':'play')+'<span></span>';
    refs.play.lastElementChild.textContent=frame?'关闭来源播放器':playing?'暂停':media&&media.currentTime>0&&!media.ended?'继续播放':variant?'播放'+variant.label:'';
    refs.play.setAttribute('aria-pressed',String(playing||!!frame));
    const d=Number.isFinite(media?.duration)?media.duration:variant?.duration||selected.duration||0;
    const now=media?.currentTime||0;
    refs.time.textContent=(now>0?clock(now):'0:00')+' / '+clock(d);
    refs.range.disabled=!media||!Number.isFinite(media.duration);
    refs.range.value=d?String(100*now/d):'0';
    refs.range.setAttribute('aria-valuetext',refs.time.textContent);
    refs.meter.style.setProperty('--played',refs.range.value+'%');
  }
  function play() {
    if(!active||!variant)return;
    if(frame){pause();return}
    if(media){
      if(!media.paused)media.pause();
      else {const target=media;target.play().catch(()=>{if(media===target)refs.message.textContent='播放未开始，可重试或查看来源。'})}
      return;
    }
    refs.message.textContent='';
    if(variant.format==='iframe'){
      frame=element('iframe');frame.title=selected.title+' · 来源播放器';
      frame.allow='autoplay; encrypted-media; fullscreen; picture-in-picture';frame.allowFullscreen=true;frame.src=variant.src;
      refs.screen.replaceChildren(frame);root.dataset.screen='true';refs.message.textContent='已打开来源播放器，可使用画面中的控件。';updateControls();return;
    }
    const m=element(variant.format);media=m;m.preload='none';m.playsInline=true;m.controls=variant.format==='video';m.src=variant.src;
    root.dataset.screen=String(m.controls);refs.screen.replaceChildren(m);
    for(const event of ['loadedmetadata','timeupdate','playing','pause','ended']){
      m.addEventListener(event,()=>{if(media===m)updateControls()});
    }
    m.addEventListener('error',()=>{if(media===m){pause();refs.message.textContent='媒体未载入，可重试或打开下方来源。'}});
    m.play().catch(()=>{if(media===m)refs.message.textContent='播放未开始，可重试或查看来源。'});
  }
  function paintVersion() {
    refs.versions.replaceChildren();
    for(const option of selected.options){
      if(selected.options.length<2)break;
      const b=button(option.label,'sl-version');b.setAttribute('aria-pressed',String(option===variant));
      b.addEventListener('click',()=>{
        if(option===variant)return;
        pause();variant=option;paintVersion();refs.versions.querySelector('[aria-pressed=true]')?.focus({preventScroll:true});
      });
      refs.versions.append(b);
    }
    refs.versions.hidden=selected.options.length<2;
    refs.meter.hidden=!variant||variant.format==='iframe';
    refs.wave.replaceChildren();
    if(variant?.wave?.length){
      const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg'),path=document.createElementNS(ns,'path'),bins=variant.wave;
      svg.setAttribute('viewBox','0 0 320 32');svg.setAttribute('preserveAspectRatio','none');svg.setAttribute('aria-hidden','true');
      path.setAttribute('d',bins.map((v,i)=>{const h=1+13*v/255;return 'M'+((i+.5)*320/bins.length).toFixed(1)+' '+(16-h).toFixed(1)+'v'+(2*h).toFixed(1)}).join(' '));
      svg.append(path);refs.wave.append(svg);
    }
    refs.wave.classList.toggle('sl-flat',!refs.wave.firstChild);
    updateControls();
    const t=selected, raw=t.raw;
    if(t.scope==='local'){
      refs.kicker.textContent=variant.key==='stem'?'CG 减人声伴奏':variant.key==='film'?'CG 官方原片':'CG 原片混音';
      const note=variant.key==='stem'?'从本形态 CG 中减弱人声，仍可能保留对白与音效。':'保留原片的对白、配乐与音效。';
      refs.annotation.textContent=note+(t.related.length>1?'该形态有 '+t.related.length+' 首概念曲，原片未标注具体录音版本。':'');
    }else{
      refs.annotation.textContent=t.scope==='fan'?'玩家「'+raw.author+'」在该分集使用的剪辑配乐。':t.scope==='scene'?'游戏共用主场景音乐。Apple Music 提供 30 秒官方试听。':raw.note||'';
    }
  }
  function select(t, reveal=false) {
    pause();selected=t;variant=t.options[0]||null;
    refs.nowTitle.textContent=t.title;refs.kicker.textContent=t.kind;
    refs.artist.textContent=t.role?.name||'游戏主场景';
    const credit=t.scope==='local'?'原片发布 · '+t.local.video.creator:t.scope==='fan'?'选曲 · '+t.raw.author:[t.raw.credit,t.local?.credit||window.CG_MISSING?.[t.raw.id]?.credit].filter(Boolean).join(' · ');
    refs.credit.textContent=credit;refs.role.hidden=!t.role;
    refs.sleeveName.textContent=t.role?.base||'决斗场见';
    refs.sleeveNo.textContent=t.role?'Nº '+t.role.id:'MAIN THEME';
    poster(t,refs.cover,refs.imageSource);
    refs.sources.replaceChildren();const urls=new Set();
    const add=(label,url)=>{if(web(url)&&!urls.has(url)){urls.add(url);refs.sources.append(link(label+' ↗',url))}};
    if(t.scope==='local'){
      add('CG 原发页',t.local.video.source);
      if(t.related.length===1)add('同形态发行单曲',t.raw.url);
      else {
        const group=element('details','sl-related-sources');group.append(element('summary','','同形态发行曲（'+t.related.length+'）'));
        for(const song of t.related)if(web(song.url))group.append(link(song.title+' ↗',song.url));
        refs.sources.append(group);
      }
      if(local(t.visual?.bundle)){const a=link('下载该形态音频包 ↓',t.visual.bundle);a.download='';refs.sources.append(a)}
    }else{
      add(t.scope==='fan'?'原作者第 '+t.raw.page+' 集':t.scope==='scene'?'Apple Music 发行页':t.scope==='clip'?'游戏方原片':'单曲首发页',t.raw.url);
      add('发行专辑',t.raw.albumUrl);add('配乐归属依据',t.raw.proof);add('演出与试听',t.raw.sourceVideo);
    }
    refs.related.hidden=!(t.scope==='release'&&t.local?.video);
    refs.sources.hidden=!refs.sources.childElementCount;
    paintVersion();
    for(const row of refs.list.querySelectorAll('[data-song-key]')){
      const is=row.dataset.songKey===t.key;row.classList.toggle('sl-chosen',is);row.querySelector('.sl-pick').setAttribute('aria-pressed',String(is));
    }
    if(reveal && refs.panel.getBoundingClientRect().bottom<100){
      refs.panel.scrollIntoView({block:'start',behavior:'instant'});
      if(document.activeElement?.matches(':focus-visible')){
        const control=variant?refs.play:refs.sources.querySelector('a');
        control?.focus({preventScroll:true});
      }
    }
  }
  function remainingInScope(t){
    return scope==='all'?t.scope!=='fan':scope===t.scope;
  }
  function filter() {
    const terms=refs.search.value.trim().split(/\s+/).filter(Boolean).map(norm);
    view=records.filter(t=>remainingInScope(t)&&terms.every(s=>t.search.includes(s))&&(!refs.access.value || (refs.access.value==='play')===!!t.options.length)&&(!refs.kind.value || refs.kind.value===t.category));
    refs.list.replaceChildren();
    for(const t of view){
      const row=element('li','sl-row');row.dataset.songKey=t.key;
      const pick=button('','sl-pick'), thumb=element('span','sl-thumb'), meta=element('span','sl-meta');
      poster(t,thumb);pick.setAttribute('aria-label','选择《'+t.title+'》'+(t.role?'，'+t.role.name:''));
      pick.setAttribute('aria-pressed',String(selected?.key===t.key));row.classList.toggle('sl-chosen',selected?.key===t.key);
      meta.append(element('strong','',t.title),element('span','',t.role?.name||'游戏主场景'));
      pick.append(thumb,meta,element('span','sl-rowKind',t.scope==='local'?'本地 CG':t.kind),element('span','sl-duration',clock(t.duration)));
      pick.addEventListener('click',()=>select(t,true));
      row.append(pick);
      if(t.options.length){const quick=button('','sl-quick');quick.innerHTML=icon('play');quick.setAttribute('aria-label','播放《'+t.title+'》');quick.addEventListener('click',()=>{select(t,true);play()});row.append(quick)}
      else if(web(t.raw.url)){const a=link('',t.raw.url);a.className='sl-quick';a.innerHTML=icon('external');a.setAttribute('aria-label','查看《'+t.title+'》来源');row.append(a)}
      refs.list.append(row);
    }
    refs.count.textContent=view.length+' 条';refs.empty.hidden=!!view.length;
    for(const b of refs.tabs.children)b.setAttribute('aria-pressed',String(b.dataset.scope===scope));
    refs.kind.hidden=['scene','fan','clip','local'].includes(scope);
    refs.prev.disabled=refs.next.disabled=view.length<2;
  }
  function turn(dir){
    if(!view.length)return;
    const i=view.indexOf(selected), next=i<0?(dir>0?0:view.length-1):(i+dir+view.length)%view.length;
    select(view[next]);
  }
  function init(){
    mounted=true;records=build();
    root.innerHTML=`
      <header class="sl-head"><div><span class="sl-over">SOUND LIBRARY</span><h1>角色音乐</h1></div><dl class="sl-stats"></dl></header>
      <article class="sl-desk" aria-label="唱片试听台">
        <div class="sl-art"><div class="sl-disc" aria-hidden="true"><i></i></div><div class="sl-sleeve" aria-hidden="true"><div class="sl-cover"></div><div class="sl-sleeve-strip"><b></b><span></span></div></div><span class="sl-image-source"></span><div class="sl-screen"></div></div>
        <div class="sl-info"><div class="sl-topline"><span class="sl-kicker"></span><span class="sl-pager"><button type="button" class="sl-prev" aria-label="上一条曲目">${icon('back')}</button><button type="button" class="sl-next" aria-label="下一条曲目">${icon('next')}</button></span></div>
          <h2 class="sl-now"></h2><p class="sl-artist"></p><p class="sl-credit"></p>
          <div class="sl-versions" role="group" aria-label="原声音轨版本"></div>
          <div class="sl-controls"><button type="button" class="sl-play"></button><div class="sl-meter"><div class="sl-wave"></div><input type="range" min="0" max="100" step="0.1" value="0" aria-label="音轨进度"><span class="sl-time"></span></div></div>
          <p class="sl-annotation"></p><p class="sl-msg" role="status"></p><div class="sl-sources"></div>
          <div class="sl-paths"><button type="button" class="sl-role">打开形态档案 ${icon('arrow')}</button><button type="button" class="sl-related">听对应 CG 原声 ${icon('arrow')}</button></div>
        </div>
      </article>
      <section class="sl-index" aria-label="曲目目录"><header><h2>曲目目录</h2><label class="sl-search">${icon('search')}<input type="search" placeholder="搜忍者、形态、曲名或编号" aria-label="搜忍者、形态、曲名或编号"></label></header>
      <div class="sl-tabs" role="group" aria-label="曲库范围"></div><div class="sl-filterbar"><span class="sl-count" role="status" aria-live="polite"></span><div><select class="sl-kind" aria-label="曲目类别"><option value="">全部曲类</option><option>CG 配乐</option><option>角色主题</option><option>定格与漫画</option><option>游戏共用</option></select><select class="sl-access" aria-label="播放方式"><option value="">全部播放方式</option><option value="play">馆内可点播</option><option value="source">只查来源</option></select></div></div>
      <ol class="sl-list"></ol><div class="sl-empty" hidden><p>没有找到相符的曲目。</p><button type="button">清除筛选</button></div></section>`;
    const get=s=>root.querySelector(s);
    for(const [k,s] of Object.entries({panel:'.sl-desk',cover:'.sl-cover',sleeveName:'.sl-sleeve-strip b',sleeveNo:'.sl-sleeve-strip span',imageSource:'.sl-image-source',screen:'.sl-screen',kicker:'.sl-kicker',nowTitle:'.sl-now',artist:'.sl-artist',credit:'.sl-credit',versions:'.sl-versions',play:'.sl-play',range:'.sl-meter input',meter:'.sl-meter',time:'.sl-time',wave:'.sl-wave',message:'.sl-msg',annotation:'.sl-annotation',sources:'.sl-sources',role:'.sl-role',related:'.sl-related',prev:'.sl-prev',next:'.sl-next',tabs:'.sl-tabs',search:'.sl-search input',access:'.sl-access',kind:'.sl-kind',count:'.sl-count',list:'.sl-list',empty:'.sl-empty'}))refs[k]=get(s);
    const grouped=Object.entries(window.MUSIC||{});
    for(const [n,label] of [[grouped.length,'收录形态'],[grouped.reduce((s,[,a])=>s+a.length,0),'形态音乐条目'],[records.filter(t=>t.scope==='local').length,'本地 CG']]){
      const box=element('div');box.append(element('dt','',label),element('dd','',String(n)));get('.sl-stats').append(box);
    }
    for(const [key,label] of tabs){
      const b=button(label,'sl-tab');b.dataset.scope=key;b.addEventListener('click',()=>{
        scope=key;refs.kind.value='';refs.access.value='';filter();
      });refs.tabs.append(b);
    }
    refs.range.addEventListener('input',()=>{if(media&&Number.isFinite(media.duration))media.currentTime=media.duration*Number(refs.range.value)/100});
    refs.play.addEventListener('click',play);refs.prev.addEventListener('click',()=>turn(-1));refs.next.addEventListener('click',()=>turn(1));
    refs.search.addEventListener('input',filter);refs.access.addEventListener('change',filter);refs.kind.addEventListener('change',filter);
    refs.related.addEventListener('click',()=>{const t=records.find(r=>r.scope==='local'&&r.role.id===selected.role?.id);if(t){select(t);play();refs.play.focus({preventScroll:true})}});
    refs.role.addEventListener('click',()=>{
      const id=selected?.role?.id;if(!id)return;pause();
      const deck=[...new Set(view.map(t=>t.role?.id).filter(Boolean))];api.open(id,refs.role,deck.includes(id)?deck:[id,...deck],'musicInfo');
    });
    get('.sl-empty button').addEventListener('click',()=>{refs.search.value='';refs.kind.value='';refs.access.value='';scope='all';filter();refs.search.focus()});
    filter();if(records.length)select(records[0]);
  }
  function mount(node,bridge){root=node;api=bridge}
  function enter(){if(!root)return;active=true;if(!mounted)init()}
  function leave(){active=false;pause()}
  window.addEventListener('pagehide',pause);
  window.SoundLibrary={mount,enter,leave,pause};
})();
