/* Visual layers follow the exact form ID selected by the archive. */
(() => {
  'use strict';
  const hero = document.querySelector('.hero');
  const art = document.getElementById('heroArt');
  const dots = document.getElementById('heroDots');
  if (!hero || !art || !dots || hero.classList.contains('reel-hero')) return;

  const reducedPreference = matchMedia('(prefers-reduced-motion: reduce)');
  const finePointer = matchMedia('(hover: hover) and (pointer: fine)');
  function reduced() {
    const root = document.documentElement;
    if (root.dataset.motionPreference === 'motion') return false;
    return root.classList.contains('noMotion') || root.dataset.motionPreference === 'reduce' || reducedPreference.matches;
  }
  const dialogOpen = () => !!document.querySelector('dialog[open]');
  const roster = new Map((window.ROSTER || []).map(item => [String(item.id), item]));
  const movies = window.FEATURED_CATALOG?.movies || {};
  const stage = document.createElement('div');
  stage.className = 'reel-stage';
  stage.setAttribute('aria-hidden','true');
  const credit = document.createElement('div');
  credit.className = 'reel-credit';
  const source = document.createElement('a');
  source.target = '_blank';
  source.rel = 'noopener noreferrer';
  credit.append(source);
  hero.prepend(stage);
  hero.append(credit);
  hero.classList.add('reel-hero');

  let selected = '', active = null, outgoing = null;
  let inView = true, direction = 1;
  let mask = null, fade = null, pointerFrame = 0;
  let x = 0, y = 0;

  function frozen() {
    return reduced() || document.hidden || hero.hidden || !inView || dialogOpen();
  }
  function syncPlayback() {
    const stopped = frozen();
    hero.dataset.reelPaused = String(stopped);
    hero.dataset.reelReduced = String(reduced());
    const video = active?.querySelector('video');
    if (video) {
      if (stopped) {
        video.pause();
        if (reduced()) active.classList.remove('reel-live');
      } else {
        video.play().catch(() => { if (active?.contains(video)) active.classList.remove('reel-live'); });
      }
    }
    if (stopped) {
      finishTransition();
      hero.style.removeProperty('--reel-x');
      hero.style.removeProperty('--reel-y');
      hero.style.removeProperty('--reel-depth');
    }
  }
  function finishTransition() {
    mask?.cancel(); fade?.cancel();
    mask = fade = null;
    if (outgoing) outgoing.remove();
    outgoing = null;
  }
  function move(e) {
    if (e.pointerType === 'touch' || !finePointer.matches || frozen()) return;
    const box = hero.getBoundingClientRect();
    x = 12 * ((e.clientX - box.x) / box.width - .5);
    y = 8 * ((e.clientY - box.y) / box.height - .5);
    queuePosition();
  }
  function queuePosition() {
    if (pointerFrame || frozen()) return;
    pointerFrame = requestAnimationFrame(() => {
      pointerFrame = 0;
      const box = hero.getBoundingClientRect();
      hero.style.setProperty('--reel-x',x.toFixed(1)+'px');
      hero.style.setProperty('--reel-y',y.toFixed(1)+'px');
      hero.style.setProperty('--reel-depth',(Math.min(1, Math.max(0, -box.top / box.height)) * 13).toFixed(1)+'px');
    });
  }

  function loadImage(node, candidates, failure, loaded) {
    const urls = [...new Set(candidates.filter(Boolean))];
    let index = 0;
    function next() {
      if (index >= urls.length) { failure?.(); return; }
      node.src = urls[index++];
    }
    node.addEventListener('error',next);
    if (loaded) node.addEventListener('load',() => loaded(urls[index-1]),{once:true});
    node.referrerPolicy = 'no-referrer';
    node.alt = '';
    node.draggable = false;
    next();
  }
  function addPortrait(shot, item) {
    const field = document.createElement('div');
    field.className = 'reel-field';
    const background = document.createElement('img');
    field.append(background);
    const foreground = document.createElement('div');
    foreground.className = 'reel-figure';
    const figure = document.createElement('img');
    foreground.append(figure);
    shot.append(field,foreground);
    let hasBackdrop = false;
    function fallbackCaption() {
      if (active !== shot || figure.isConnected || foreground.contains(figure)) return;
      shot.classList.toggle('reel-poster-only',hasBackdrop);
      source.textContent = hasBackdrop ? '官方海报出处 ↗' : '形态资料出处 ↗';
    }
    loadImage(background,[item.poster],() => { background.remove();fallbackCaption(); },() => { hasBackdrop=true;fallbackCaption(); });
    loadImage(figure,[item.bust,item.portrait,item.avatar],() => {
      figure.remove();
      const label = document.createElement('span');
      label.className = 'reel-unavailable';
      label.textContent = '该形态图像未载入';
      foreground.append(label);
      fallbackCaption();
    },url => {
      if (url === item.avatar && url !== item.bust && url !== item.portrait) {
        shot.classList.add('reel-face-only');
        if (active === shot) source.textContent='官方头像出处 ↗';
      }
    });
  }
  function addMovie(shot, item) {
    const movie = movies[item.id];
    const still = document.createElement('img');
    still.className = 'reel-screen reel-poster';
    const video = document.createElement('video');
    video.className = 'reel-screen reel-footage';
    video.loop = true;
    video.playsInline = true;
    video.muted = true;
    video.defaultMuted = true;
    video.volume = 0;
    video.preload = reduced() ? 'none' : 'auto';
    video.setAttribute('muted','');
    video.setAttribute('playsinline','');
    video.addEventListener('playing',() => { if (active === shot && !reduced()) shot.classList.add('reel-live'); });
    video.addEventListener('error',() => shot.classList.remove('reel-live'));
    loadImage(still,[movie.poster],() => {
      if (!shot.contains(still)) return;
      still.remove();
      addPortrait(shot,item);
    });
    shot.append(still,video);
    video.src = movie.path;
  }

  // Both sides of a cut share one perspective, like two film gates passing across a projector.
  // Wind the gate from the opposite side for "previous". Text is outside this stacking context.
  function gate(sign, phase) {
    const profiles = [
      [[39,45],[69,39],[64,47],[35,53]],
      [[3,16],[100,-5],[94,88],[-6,104]],
      [[-5,-5],[105,-5],[105,105],[-5,105]]
    ];
    return 'polygon('+profiles[phase].map(([a,b]) => (sign < 0 ? 100-a : a)+'% '+b+'%').join(',')+')';
  }
  function setShot() {
    const rawID = hero.dataset.actor || art.querySelector('img')?.dataset.subject;
    const item = roster.get(String(rawID || ''));
    if (!item || String(item.id) === selected) return;
    finishTransition();
    const first = !selected;
    selected = String(item.id);
    const shot = document.createElement('div');
    shot.className = 'reel-shot '+(movies[selected] ? 'reel-movie' : 'reel-portrait');
    shot.dataset.form = selected;
    outgoing = active;
    outgoing?.querySelector('video')?.pause();
    active = shot;
    if (movies[selected]) {
      addMovie(shot,item);
      source.textContent = movies[selected].kind+' 出处 ↗';
      source.href = movies[selected].source;
      source.title = item.name+' · '+movies[selected].creator;
    } else {
      addPortrait(shot,item);
      source.textContent = '官方立绘出处 ↗';
      source.href = item.source;
      source.title = item.name+' · 腾讯忍者图鉴';
    }
    stage.append(shot);
    hero.dataset.printSubject = selected;
    hero.dataset.reelType = movies[selected] ? 'recruit-cg' : 'official-portrait';
    if (!frozen()) {
      const duration = first ? 760 : 650;
      mask = shot.animate([
        {clipPath:gate(direction,0),transform:'scale(1.065)',offset:0},
        {clipPath:gate(direction,1),transform:'scale(1.022)',offset:.57},
        {clipPath:gate(direction,2),transform:'scale(1)',offset:1}
      ],{duration,easing:'cubic-bezier(.23,.68,.18,1)'});
      if (outgoing) fade = outgoing.animate([{opacity:1,transform:'scale(1)'},{opacity:.22,transform:'scale(.978)'}],{duration,easing:'ease-out'});
      const current = mask;
      current.addEventListener('finish',() => { if (mask === current) finishTransition(); },{once:true});
    }
    syncPlayback();
  }
  new MutationObserver(setShot).observe(hero,{attributes:true,attributeFilter:['data-actor']});
  new MutationObserver(syncPlayback).observe(hero,{attributes:true,attributeFilter:['hidden']});
  new MutationObserver(setShot).observe(art,{childList:true});
  new MutationObserver(setShot).observe(dots,{childList:true});
  document.addEventListener('click',e => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.id === 'featPrev') direction = -1;
    else if (b.id === 'featNext') direction = 1;
    else if (b.dataset.feature !== undefined) direction = Number(b.dataset.feature) < Number(dots.querySelector('[aria-current="true"]')?.dataset.feature) ? -1 : 1;
  },true);
  let touch = null;
  hero.addEventListener('pointerdown',e => {
    if (e.pointerType === 'touch' && e.isPrimary && !e.target.closest('button,a,input,select')) touch = {id:e.pointerId,x:e.clientX,y:e.clientY};
  },{passive:true});
  hero.addEventListener('pointerup',e => {
    if (!touch || e.pointerId !== touch.id) return;
    const dx = e.clientX-touch.x, dy = e.clientY-touch.y;
    touch = null;
    if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy)*1.65) document.getElementById(dx < 0 ? 'featNext':'featPrev')?.click();
  },{passive:true});
  hero.addEventListener('pointercancel',() => { touch=null; });
  hero.addEventListener('pointermove',move,{passive:true});
  hero.addEventListener('pointerleave',() => { x=y=0;queuePosition(); });
  window.addEventListener('scroll',queuePosition,{passive:true});
  new IntersectionObserver(([entry]) => { inView=entry.isIntersecting;syncPlayback(); },{threshold:0}).observe(hero);

  new MutationObserver(syncPlayback).observe(document.documentElement,{attributes:true,attributeFilter:['class','data-motion-preference']});
  document.querySelectorAll('dialog').forEach(d => new MutationObserver(syncPlayback).observe(d,{attributes:true,attributeFilter:['open']}));
  reducedPreference.addEventListener('change',syncPlayback);
  document.addEventListener('visibilitychange',syncPlayback);
  setShot();
})();

