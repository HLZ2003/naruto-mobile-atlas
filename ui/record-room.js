/* One active player for the selected form. A record changes state only when
   its local media element reports playback. Remote players keep their own UI. */
(() => {
  'use strict';
  const data=()=>window.CG_LOCAL||{};
  const el=(tag,cls,txt)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(txt!==undefined)n.textContent=txt;return n};
  const local=s=>typeof s==='string'&&s.startsWith('media/cg/')&&!s.includes('..')&&!s.includes('\\');
  const https=s=>typeof s==='string'&&s.startsWith('https://');
  const clock=sec=>{sec=Math.max(0,Math.floor(sec||0));return Math.floor(sec/60)+':'+String(sec%60).padStart(2,'0')};
  const albumCover='https://y.qq.com/music/photo_new/T002R300x300M0000015BgNw1NAQ7u_4.jpg?max_age=2592000';
  let root,record,selection,group=[],role=null,media=null,watch=null,els={},activePath='',generation=0,artGeneration=0;
  function catalog(t){return data()[t?.sourceTrack||t?.id]||{}}
  function hasLocal(t){const c=catalog(t);return !!(local(c.audio?.path)||local(c.video?.path))}
  function audioSource(t){
    const source=catalog(t);
    if(!t?.clip){return local(source.audio?.path)?{...source.audio,label:source.audio.mode||'本地发行录音'}:null}
    const stem=window.CG_VISUAL?.[t.sourceTrack]?.stem;
    if(stem&&local(stem.path))return {...stem,label:'本地伴奏 · 从 CG 原片分离'};
    if(local(source.video?.audioPath))return {path:source.video.audioPath,duration:source.video.duration,label:'CG 原片混音 · 含对白或音效'};
    if(local(source.video?.path))return {...source.video,label:'CG 原片 · 含对白或音效'};
    return null;
  }
  function byPriority(t){return audioSource(t)?0:t.verified?1:2}
  function anchor(parent,title,url,download=false){
    if(!(download?local(url):https(url)))return;
    const a=el('a',download?'fileLink':'',title);a.href=url;
    if(download&&url.endsWith('.zip'))a.download='';else{a.target='_blank';a.rel='noopener noreferrer'}
    parent.append(a);return a;
  }
  function button(title,cls,callback){const b=el('button',cls,title);b.type='button';b.addEventListener('click',callback);return b}
  function stop(){
    generation++;activePath='';if(els.seek)els.seek.disabled=true;
    if(media){media.pause();media.removeAttribute('src');media.load();media.remove();media=null}
    if(watch){watch.remove();watch=null}
    root?.querySelector('.rr-screen')?.replaceChildren();if(record&&els.play&&selection)setPlayState(false);
  }
  function dispose(){stop();artGeneration++;root=null;record=null;els={};group=[];selection=null;role=null}
  function timeUpdate(){
    if(!media||!els.seek)return;
    const d=Number.isFinite(media.duration)?media.duration:0,t=media.currentTime||0,p=d?100*t/d:0;
    els.seek.value=String(p);els.seek.setAttribute('aria-valuetext',clock(t)+' / '+clock(d));els.bars.style.setProperty('--played',p+'%');
    els.current.textContent=clock(t);if(d)els.end.textContent=clock(d);
  }
  function canonical(t){return t.embedUrl||t.playUrl||''}
  function setPlayState(state){
    record.dataset.playing=String(state);els.play.textContent=state?'Ⅱ  暂停':'▶  '+(media&&media.currentTime>0&&!media.ended?'继续播放':audioSource(selection)?'播放本地音轨':'打开播放器');els.play.setAttribute('aria-pressed',String(state));
  }
  function describeLocal(path){
    const t=selection,c=catalog(t),v=c.video,peaks=window.CG_VISUAL?.[t.sourceTrack||t.id]||{};
    let bins=peaks.amplitudes;
    if(v&&(path===v.path||path===v.audioPath)){
      els.mode.textContent=path===v.path?'官方 CG 原片 · 声画同步':'CG 原片混音 · 含对白或音效';
      els.version.textContent='取自《'+v.title+'》，保留原片的对白、配乐和音效。';
      bins=peaks.mixAmplitudes||bins;
    }else if(path===peaks.stem?.path){
      els.mode.textContent='本地伴奏 · 从 CG 原片分离';
      els.version.textContent='取自《'+v.title+'》。人声已减弱，可能留有对白或音效。';
    }else if(path===c.audio?.path){
      els.mode.textContent=c.audio.mode||'本地发行录音';els.version.textContent=c.audio.note||'';
      bins=peaks.recordingAmplitudes||bins;
    }
    els.version.hidden=!els.version.textContent;drawWave(bins);
    root.querySelectorAll('[data-file-version]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.fileVersion===path)));
  }
  function clearOtherPlayers(){document.querySelectorAll('.embed').forEach(h=>h.replaceChildren())}
  function playNative(path,video=false){
    if(!local(path)&&!https(path))return;
    if(media&&activePath===path){if(!media.paused){media.pause();return}media.play().catch(()=>{els.message.textContent='播放未开始，请再点一次。'});return}
    stop();clearOtherPlayers();const token=generation;
    const m=document.createElement(video?'video':'audio');media=m;activePath=path;
    if(local(path))describeLocal(path);
    m.preload='none';m.controls=video;m.playsInline=true;m.src=path;
    els.screen.replaceChildren(m);els.message.textContent='';
    m.addEventListener('loadedmetadata',()=>{if(token!==generation)return;els.seek.disabled=false;timeUpdate()});
    m.addEventListener('timeupdate',()=>{if(token===generation)timeUpdate()});
    m.addEventListener('playing',()=>{if(token===generation)setPlayState(true)});
    for(const ev of ['pause','ended'])m.addEventListener(ev,()=>{if(token===generation)setPlayState(false)});
    m.addEventListener('error',()=>{if(token===generation){setPlayState(false);els.message.textContent='音轨未能读取。可在下方查看文件或原片来源。'}});
    m.play().catch(()=>{if(token===generation){setPlayState(false);els.message.textContent='播放未开始，可重试或打开来源。'}});
  }
  function embed(url){
    if(!https(url))return;
    stop();clearOtherPlayers();setPlayState(false);
    watch=el('iframe','rr-frame');watch.title=selection.title+' · 官方播放器';
    watch.allow='autoplay; encrypted-media; fullscreen; picture-in-picture';watch.allowFullscreen=true;watch.src=url;
    els.screen.append(watch);els.message.textContent='已打开来源播放器。';
  }
  function play(){
    if(!selection)return;
    if(media){playNative(activePath,media.tagName==='VIDEO');return}
    const src=audioSource(selection);
    if(src)playNative(src.path,!catalog(selection).video?.audioPath&&src.path===catalog(selection).video?.path);
    else if(https(selection.embedUrl))embed(selection.embedUrl);
    else if(https(selection.playUrl))playNative(selection.playUrl);
  }
  function drawWave(samples){
    const wave=els.bars;wave.replaceChildren();
    wave.classList.toggle('hasPeaks',!!samples?.length);
    if(!samples?.length)return;
    const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');svg.setAttribute('viewBox','0 0 320 42');svg.setAttribute('preserveAspectRatio','none');svg.setAttribute('aria-hidden','true');
    const step=320/samples.length;
    const d=samples.map((v,i)=>{const h=Math.max(1,19*v/255);return 'M'+((i+.5)*step).toFixed(2)+' '+(21-h).toFixed(2)+'v'+(h*2).toFixed(2)}).join(' ');
    const p=document.createElementNS(ns,'path');p.setAttribute('d',d);p.setAttribute('stroke-width',String(Math.max(.8,step*.64)));svg.append(p);
    const done=svg.cloneNode(true);done.classList.add('rr-filled');wave.append(svg,done);
  }
  function select(t){
    artGeneration++;const artToken=artGeneration;stop();selection=t;
    const src=audioSource(t),c=catalog(t),missing=window.CG_MISSING?.[t.id],peaks=window.CG_VISUAL?.[t.sourceTrack||t.id]||{};
    els.kind.textContent=t.kind||'角色音乐';els.name.textContent=t.title;
    const releaseCredit=t.clip?'':c.credit||missing?.credit||'';
    els.credit.textContent=[t.credit||'火影忍者手游',releaseCredit].filter(Boolean).join(' · ');
    els.mode.textContent=src?(src.label||'本地录音'):canonical(t)?(t.playMode||'原发平台点播'):'发行单曲';
    els.version.textContent=t.clip?(peaks.stem?'取自《'+c.video.title+'》。已分离人声，可能留有对白或音效。':'取自《'+c.video.title+'》，保留原片声画。'):(src&&c.audio?.note)||(!src&&canonical(t)?t.note||'':!src?'发行录音可到单曲页查看。':'');
    els.version.hidden=!els.version.textContent;
    if(!src&&!t.clip&&c.video?.path&&c.note){els.version.textContent=c.note;els.version.hidden=false}
    if(missing?.note){els.version.textContent=missing.note;els.version.hidden=false}
    els.cover.replaceChildren();const im=el('img');im.alt='';im.referrerPolicy='no-referrer';
    const poster=local(peaks.still)?peaks.still:t.albumUrl?.includes('0015BgNw1NAQ7u')?albumCover:role.bust;
    if(poster){im.src=poster;im.addEventListener('error',()=>{if(artToken===artGeneration)im.remove()});els.cover.append(im)}
    els.cover.dataset.id=role.id;
    els.play.hidden=!src&&!canonical(t);setPlayState(false);els.seek.disabled=true;els.seek.value='0';els.current.textContent='0:00';
    els.end.textContent=clock(src?.duration||t.duration||t.clipDuration||0);els.bars.style.setProperty('--played','0%');drawWave(src?(t.clip?peaks.amplitudes:peaks.recordingAmplitudes||peaks.amplitudes):null);
    els.timebar.hidden=!src&&!t.playUrl;els.message.textContent='';els.secondary.replaceChildren();els.credits.replaceChildren();
    if(src){
      const versions=el('div','rr-versions'),files=el('div','rr-files');versions.setAttribute('role','group');versions.setAttribute('aria-label','原片与录音版本');
      const addVersion=(title,path,video=false)=>{const b=button(title,'rr-alt',()=>playNative(path,video));b.dataset.fileVersion=path;b.setAttribute('aria-pressed',String(path===src.path));versions.append(b)};
      if(t.clip&&local(peaks.stem?.path)&&local(c.video?.audioPath)){
        addVersion('听分离伴奏',peaks.stem.path);addVersion('听原片混音',c.video.audioPath);
      }else{
        if(t.clip&&local(c.video?.audioPath))addVersion('听原片混音',c.video.audioPath);
      }
      if(t.clip&&local(peaks.bundle))anchor(files,'下载本形态音频包 ↓',peaks.bundle,true);
      else anchor(files,'打开本地音频 ↗',src.path,true);
      if(local(c.video?.path))addVersion('看 CG 原片',c.video.path,true);
      if(versions.childElementCount)els.secondary.append(versions);
      els.secondary.append(files);
    }
    if(!src&&c.video){const related=group.find(other=>other.clip&&catalog(other).video.path===c.video.path);if(related)els.secondary.append(button('听该形态的 CG 原声','rr-alt',()=>{select(related);play()}))}
    if(!src&&!canonical(t))anchor(els.secondary,'打开单曲发行页 ↗',t.url);
    if(https(t.previewSource)&&t.previewSource.startsWith('https://open.spotify.com/track/')){
      els.secondary.append(button('试听独立录音','rr-alt',()=>embed(t.previewSource.replace('/track/','/embed/track/'))));
    }
    if(src&&canonical(t))els.secondary.append(button('发行方播放器','rr-alt',()=>embed(t.embedUrl)));
    anchor(els.credits,'单曲发行 / 首发 ↗',t.url);anchor(els.credits,'发行专辑 ↗',t.albumUrl);anchor(els.credits,'形态归属 ↗',t.proof);
    if(releaseCredit&&((c.creditSource||missing?.creditSource)!==t.url))anchor(els.credits,'发行方署名 ↗',c.creditSource||missing?.creditSource);
    const origin=c.video?.source||c.audio?.source;if(https(origin))anchor(els.credits,'本地素材原出处 ↗',origin);
    if(t.sourceVideo&&t.sourceVideo!==origin)anchor(els.credits,'在线原片 / 试听 ↗',t.sourceVideo);
    if(src)anchor(els.credits,'打开本地音频文件 ↗',src.path,true);
    if(local(c.video?.path))anchor(els.credits,'打开本地原片文件 ↗',c.video.path,true);
    if(missing){
      anchor(els.credits,missing.label||'原片查证记录 ↗',missing.source);
      if(missing.communityUrl!==missing.source)anchor(els.credits,'玩家实录 · 原分集 ↗',missing.communityUrl);
      anchor(els.credits,'另一份玩家实录 ↗',missing.secondCommunityUrl);
    }
    for(const b of root.querySelectorAll('[data-song]')){const chosen=b.dataset.song===t.id;b.setAttribute('aria-pressed',String(chosen))}
  }
  function mount(node,n,tracks){
    dispose();root=node;role=n;root.replaceChildren();
    if(!tracks.length){root.append(el('p','','尚未核实可以准确归到「'+n.name+'」的专属音乐。'));return}
    const clips=new Map();
    for(const t of tracks){const c=catalog(t);
      if(local(c.video?.path)&&!clips.has(c.video.path)){
        clips.set(c.video.path,{clip:true,id:'film-'+c.video.bv+'-'+c.video.partID,sourceTrack:t.id,
          title:(n.form||n.base)+' · CG 原声',kind:'CG 原声',credit:'原片发布 · '+(c.video.creator||'火影忍者手游'),url:c.video.source});
      }
    }
    group=[...tracks,...clips.values()].sort((a,b)=>byPriority(a)-byPriority(b));
    record=el('article','rr-unit');root.append(record);
    const face=el('div','rr-face'),jacket=el('div','rr-jacket');jacket.setAttribute('aria-hidden','true');
    const disc=el('div','rr-disc'),label=el('div','rr-hub');disc.append(label);els.cover=el('div','rr-cover');jacket.append(disc,els.cover);
    const info=el('div','rr-info');els.kind=el('span','rr-kind');els.name=el('h4','rr-name');els.credit=el('p','rr-credit');els.mode=el('span','rr-mode');els.version=el('p','rr-version');
    info.append(els.kind,els.name,els.credit,els.mode,els.version);face.append(jacket,info);
    const controls=el('div','rr-controls');els.play=button('▶  播放','rr-play',play);
    els.timebar=el('div','rr-timebar');els.bars=el('div','rr-bars');els.seek=el('input','rr-seek');els.seek.type='range';els.seek.min='0';els.seek.max='100';els.seek.step='.1';els.seek.setAttribute('aria-label','播放进度');
    els.seek.addEventListener('input',()=>{if(media&&Number.isFinite(media.duration)){media.currentTime=Number(els.seek.value)*media.duration/100;timeUpdate()}});
    const meter=el('div','rr-meter');meter.append(els.bars,els.seek);const timer=el('span','rr-timer');els.current=el('span');els.end=el('span');timer.append(els.current,document.createTextNode(' / '),els.end);els.timebar.append(meter,timer);controls.append(els.play,els.timebar);
    els.message=el('p','rr-message');els.message.setAttribute('role','status');els.screen=el('div','rr-screen');els.secondary=el('div','rr-secondary');
    const details=el('details','rr-evidence'),summary=el('summary','','发行与素材出处');els.credits=el('div','rr-credits');details.append(summary,els.credits);
    record.append(face,controls,els.message,els.screen,els.secondary,details);
    if(group.length>1){
      const list=el('div','rr-list');list.setAttribute('role','group');list.setAttribute('aria-label','此形态的录音与演出');
      for(const [i,t] of group.entries()){const b=button('','rr-track',()=>select(t));b.dataset.song=t.id;
        b.append(el('span','rr-num',String(i+1).padStart(2,'0')),el('span','rr-song',t.title),el('span','rr-source',audioSource(t)?'本地':t.verified?'点播':'发行页'));list.append(b)}
      root.append(list);
    }
    select(group[0]);
  }
  function selectNamed(){
    const song=group.find(t=>t.verified&&t.medium!=='动画原声');
    if(song&&song!==selection)select(song);
  }
  window.RecordRoom={mount,dispose,stop,play,hasLocal,selectNamed,preferred:ts=>ts.find(hasLocal)||[...ts].sort((a,b)=>byPriority(a)-byPriority(b))[0]};
})();
