(() => {
  'use strict';
  const storageKey='shinobi-feature-program-v1';
  const $=id=>document.getElementById(id);
  function textNode(tag,cls,value){
    const e=document.createElement(tag);e.className=cls;e.textContent=value;return e;
  }
  function create(roster,defaults,onSave){
    const catalog=window.FEATURED_CATALOG||{},paid=catalog.paidB||{},movies=catalog.movies||{};
    const eligible=roster.filter(n=>n.rank==='S'||n.rank==='A'||(n.rank==='B'&&(paid[n.id]||movies[n.id])));
    const inGroup=(n,key)=>key==='all'||(key==='B'?n.rank==='B'&&!!paid[n.id]:key==='extra'?n.rank==='B'&&!paid[n.id]&&!!movies[n.id]:n.rank===key);
    const byId=new Map(eligible.map(n=>[n.id,n]));
    const normalize=s=>String(s).normalize('NFKC').toLowerCase().replace(/[\s「」【】（）()·／/—_-]/g,'');
    const searchIndex=new Map(eligible.map(n=>[n.id,normalize([n.name,n.id,...(n.aliases||[])].join(' '))]));
    const visualStudy=n=>movies[n.id]?'CG':window.ART?.[n.id]?.idle?'待机':'';
    const priority=n=>movies[n.id]?2:window.ART?.[n.id]?.idle?1:0;
    const candidates=eligible.slice().sort((a,b)=>priority(b)-priority(a));
    function restore(value){
      const raw=Array.isArray(value?.slots)?value.slots:[];
      const used=new Set(),result=defaults.map((id,i)=>{
        const saved=String(raw[i]??'');
        if(!byId.has(saved)||used.has(saved))return null;
        used.add(saved);return saved;
      });
      const spares=[...defaults,...byId.keys()].filter(id=>!used.has(id));
      result.forEach((id,i)=>{if(!id){const next=spares.find(x=>!used.has(x));result[i]=next;used.add(next)}});
      return {slots:result,active:Number.isInteger(value?.active)&&value.active>=0&&value.active<result.length?value.active:0};
    }
    let initial=null;try{initial=JSON.parse(localStorage.getItem(storageKey))}catch{}
    let state=restore(initial),draft=[],seat=0,filter='all',visible=[],opener=null,oldOverflow='';
    const dialog=$('programEditor'),options=$('programOptions'),scroller=$('programScroll');
    const filmFilter=$('programCgOnly'),preview=$('programPreview'),frame=$('programFrame');
    try{filmFilter.checked=localStorage.getItem('shinobi-lineup-cg-only')==='true'}catch{}
    function updatePreviewPlayback(){
      const video=frame.querySelector('video');
      if(!video)return;
      const quiet=document.documentElement.classList.contains('noMotion');
      if(!dialog.open||document.hidden||quiet){
        video.pause();
        if(quiet)video.hidden=true;
      }else if(!video.error){video.hidden=false;video.play().catch(err=>{if(err.name!=='AbortError')video.hidden=true})}
    }
    function clearPreview(){
      const video=frame.querySelector('video');
      if(video){video.pause();video.removeAttribute('src');video.load()}
      frame.replaceChildren();delete preview.dataset.form;
    }
    function showPreview(n){
      if(preview.dataset.form===n.id)return;
      clearPreview();preview.dataset.form=n.id;
      const film=movies[n.id],image=document.createElement('img'),link=$('programSource');
      preview.dataset.mode=film?'film':'portrait';
      $('programActor').textContent=n.name;
      $('programKind').textContent=film?(film.kind||'形态 CG'):'官方人物图';
      $('programCut').textContent=film?(film.shots||film.title||''):(window.ART?.[n.id]?.idle?'此形态另有游戏方发布的待机演示。':'');
      link.href=film?.source||n.source;link.textContent=film?'原片出处 ↗':'立绘出处 ↗';
      const research=$('programResearch');research.hidden=!catalog.pendingRecruit?.includes(n.id);
      if(!research.hidden)research.href='report/高招招募CG核验.html#form-'+n.id;
      image.alt=n.name+(film?' · 卷首静帧':' · 人物立绘');image.referrerPolicy='no-referrer';image.draggable=false;
      image.onerror=()=>{if(preview.dataset.form===n.id){image.remove();if(!frame.querySelector('video'))frame.textContent='画面未载入'}};
      image.src=film?.poster||n.bust||n.avatar;frame.append(image);
      if(film){
        const video=document.createElement('video');video.muted=true;video.defaultMuted=true;video.loop=true;video.playsInline=true;
        video.preload='none';video.hidden=true;video.poster=film.poster;video.src=film.path;video.setAttribute('aria-label',n.name+' · CG 预览');
        video.addEventListener('error',()=>{if(preview.dataset.form===n.id&&video.isConnected){video.hidden=true;$('programKind').textContent=image.naturalWidth?'同片静帧 · 视频未载入':'视频未载入'}});
        frame.append(video);updatePreviewPlayback();
      }
    }
    document.addEventListener('visibilitychange',updatePreviewPlayback);
    new MutationObserver(updatePreviewPlayback).observe(document.documentElement,{attributes:true,attributeFilter:['class']});
    let transfer=null;
    function animatePick(from,to){
      transfer?.cancel();
      if(document.documentElement.classList.contains('noMotion')||!from||!to)return;
      const a=from.getBoundingClientRect(),b=to.getBoundingClientRect();
      if(!a.width||!b.width)return;
      const chip=from.cloneNode(true);chip.classList.add('peTransfer');chip.setAttribute('aria-hidden','true');
      Object.assign(chip.style,{left:a.left+'px',top:a.top+'px',width:a.width+'px',height:a.height+'px'});dialog.append(chip);
      const dx=b.left+b.width/2-a.left-a.width/2,dy=b.top+b.height/2-a.top-a.height/2;
      const anim=chip.animate([{transform:'translate(0,0) scale(1)',opacity:.9},{transform:'translate('+dx+'px,'+dy+'px) scale(.48)',opacity:.15}],{duration:300,easing:'cubic-bezier(.24,.68,.22,1)'});
      transfer=anim;anim.finished.catch(()=>{}).finally(()=>{chip.remove();if(transfer===anim)transfer=null});
    }
    function persist(){
      try{localStorage.setItem(storageKey,JSON.stringify(state));return true}catch{return false}
    }
    function portrait(n){
      const wrap=document.createElement('span');wrap.className='pePic';
      const image=document.createElement('img');image.alt='';image.loading='lazy';image.decoding='async';image.referrerPolicy='no-referrer';
      image.src=n.avatar||n.bust;image.addEventListener('error',()=>{
        if(movies[n.id]?.poster&&!image.dataset.retried){image.dataset.retried='1';image.src=movies[n.id].poster}
        else{image.remove();wrap.classList.add('unloaded');wrap.textContent=n.rank}
      });wrap.append(image);return wrap;
    }
    function updateSeats(){
      const seats=$('programSeats');
      if(!seats.childElementCount){
        defaults.forEach((_,i)=>{
          const b=document.createElement('button');b.type='button';b.dataset.seat=String(i);
          b.append(textNode('span','peSeatIndex',String(i+1).padStart(2,'0')),textNode('strong','peSeatName',''),textNode('small','peSeatForm',''));
          seats.append(b);
        });
      }
      Array.from(seats.children).forEach((b,i)=>{
        const n=byId.get(draft[i]);b.setAttribute('aria-pressed',String(seat===i));
        b.setAttribute('aria-label','第 '+(i+1)+' 席，'+n.name);b.children[1].textContent=n.base;b.children[2].textContent=n.form||'基础形态';
        if(b.dataset.form!==n.id){
          b.querySelector('.pePic')?.remove();const pic=portrait(n);pic.setAttribute('aria-hidden','true');b.append(pic);b.dataset.form=n.id;
        }
      });
      const selected=byId.get(draft[seat]);
      showPreview(selected);
      $('programHint').textContent='为第 '+String(seat+1).padStart(2,'0')+' 席选人';
      const dirty=draft.some((id,i)=>state.slots[i]!==id);
      $('programChanges').textContent=dirty?'有未保存的调整':'当前展示 '+selected.name;
      const evidence=$('programEvidence'),info=paid[selected.id],film=selected.rank==='B'&&movies[selected.id];evidence.replaceChildren();evidence.hidden=!(info||film);
      if(info){
        evidence.append(document.createTextNode(selected.name+' · '+[info.period||info.date,info.method].filter(Boolean).join(' · ')+' '));
        if(/^https:\/\//.test(info.source||'')){const a=textNode('a','','当期公告 ↗');a.href=info.source;a.target='_blank';a.rel='noopener noreferrer';evidence.append(a)}
      }else if(film){
        evidence.append(document.createTextNode(selected.name+' · 本地 CG 特映　'));
        const a=textNode('a','','原片出处 ↗');a.href=film.source;a.target='_blank';a.rel='noopener noreferrer';evidence.append(a);
      }
      for(const b of options.children){
        const i=draft.indexOf(b.dataset.pick),current=i===seat;
        b.setAttribute('aria-pressed',String(current));b.dataset.occupied=String(i>=0);
        const n=byId.get(b.dataset.pick);
        b.querySelector('.peAt').textContent=i<0?visualStudy(n):current?'本席':'第 '+(i+1)+' 席';
        b.setAttribute('aria-label',n.name+'，'+n.rank+' 级，'+(i<0?'放入第 '+(seat+1)+' 席':current?'当前展位':'与第 '+(i+1)+' 席交换'));
      }
    }
    function renderOptions(){
      const terms=$('programSearch').value.trim().split(/\s+/).map(normalize).filter(Boolean);
      const scope=filmFilter.checked?candidates.filter(n=>movies[n.id]):candidates;
      visible=scope.filter(n=>inGroup(n,filter)&&terms.every(t=>searchIndex.get(n.id).includes(t)));
      const list=document.createDocumentFragment();
      for(const n of visible){
        const b=document.createElement('button');b.className='peOption';b.type='button';b.dataset.pick=n.id;
        const label=document.createElement('span');label.className='peLabel';
        label.append(textNode('strong','',n.base),textNode('small','',n.form||'基础形态'));
        const meta=document.createElement('span');meta.className='peOptMeta';
        meta.append(textNode('span','peGrade',n.rank),textNode('small','peAt',''));b.append(portrait(n),label,meta);list.append(b);
      }
      options.replaceChildren(list);$('programEmpty').hidden=!!visible.length;
      if(!visible.length)$('programEmptyText').textContent=filmFilter.checked?'当前条件下没有已收录 CG 的形态。':'没有匹配的候选形态。';
      $('programCount').textContent=visible.length+' 个候选形态';scroller.scrollTop=0;
      for(const b of $('programTabs').children){
        b.setAttribute('aria-pressed',String(b.dataset.grade===filter));
        b.querySelector('small').textContent=String(scope.filter(n=>inGroup(n,b.dataset.grade)).length);
      }
      updateSeats();
    }
    for(const [key,title] of [['all','全部'],['S','S 级'],['A','A 级'],['B','付费渠道 B'],['extra','CG 特映 B']]){
      const b=textNode('button','','');b.type='button';b.dataset.grade=key;
      const count=eligible.filter(n=>inGroup(n,key)).length;
      if(key==='extra'&&!count)continue;
      b.append(document.createTextNode(title),textNode('small','',String(count)));$('programTabs').append(b);
    }
    $('programSeats').addEventListener('click',e=>{const b=e.target.closest('[data-seat]');if(b){seat=Number(b.dataset.seat);updateSeats()}});
    options.addEventListener('click',e=>{
      const b=e.target.closest('[data-pick]');if(!b)return;
      const id=b.dataset.pick,previous=draft.indexOf(id);
      if(previous===seat)return;
      const destination=$('programSeats').children[seat];
      animatePick(b.querySelector('.pePic'),destination);
      if(previous>=0)draft[previous]=draft[seat];
      draft[seat]=id;updateSeats();
    });
    $('programTabs').addEventListener('click',e=>{const b=e.target.closest('[data-grade]');if(b){filter=b.dataset.grade;renderOptions()}});
    $('programSearch').addEventListener('input',renderOptions);
    function rememberFilter(){try{localStorage.setItem('shinobi-lineup-cg-only',String(filmFilter.checked))}catch{}}
    filmFilter.addEventListener('change',()=>{rememberFilter();renderOptions()});
    $('programSearch').addEventListener('keydown',e=>{if(e.key==='ArrowDown'&&options.firstElementChild){e.preventDefault();options.firstElementChild.focus()}});
    $('programClear').addEventListener('click',()=>{filter='all';filmFilter.checked=false;rememberFilter();$('programSearch').value='';renderOptions();$('programSearch').focus()});
    options.addEventListener('keydown',e=>{
      const b=e.target.closest('[data-pick]');if(!b||!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End'].includes(e.key))return;
      const pos=visible.findIndex(n=>n.id===b.dataset.pick),columns=getComputedStyle(options).gridTemplateColumns.split(' ').length;
      const dest={ArrowLeft:pos-1,ArrowRight:pos+1,ArrowUp:pos-columns,ArrowDown:pos+columns,Home:0,End:visible.length-1}[e.key];
      e.preventDefault();options.children[Math.min(visible.length-1,Math.max(0,dest))]?.focus();
    });
    $('programDefault').addEventListener('click',()=>{draft=defaults.slice();seat=0;updateSeats()});
    $('programClose').addEventListener('click',()=>dialog.close());
    $('programSave').addEventListener('click',()=>{
      state={slots:draft.slice(),active:seat};const saved=persist();dialog.close();onSave(state.active,saved);
    });
    dialog.addEventListener('close',()=>{if(dialog.open)return;clearPreview();transfer?.cancel();document.body.style.overflow=oldOverflow;opener?.focus({preventScroll:true})});
    dialog.addEventListener('click',e=>{if(e.target===dialog){const b=dialog.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)dialog.close()}});
    return {
      get slots(){return state.slots},get active(){return state.active},
      remember(i){if(i!==state.active){state.active=i;persist()}},
      open(i,button){
        if(dialog.open)return;
        draft=state.slots.slice();seat=i;opener=button;filter='all';$('programSearch').value='';
        oldOverflow=document.body.style.overflow;document.body.style.overflow='hidden';dialog.showModal();
        renderOptions();
        (matchMedia('(pointer:fine)').matches?$('programSearch'):$('programSeats').children[seat]).focus({preventScroll:true});
      }
    };
  }
  window.FeatureProgram={create};
})();
