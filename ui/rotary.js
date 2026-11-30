/* Selection and cylinder transitions for the locally opened catalogue.
   Geometry reference: https://github.com/codrops/3DCarousel/tree/b18acdc8900f46302bf1601ace47eee87f418e1c
   Shared-element reference: https://motion.dev/docs/animate-view
   Original implementation. Uses the actual card, decoded artwork and alpha bounds. */
(() => {
  'use strict';
  const el = id => document.getElementById(id);
  const root = document.documentElement;
  const compact = () => innerWidth <= 720 || innerHeight <= 500;
  const canMove = () => !root.classList.contains('noMotion') && typeof Element.prototype.animate === 'function';
  const byId = new Map((window.ROSTER || []).map(record => [String(record.id), record]));
  const tracks = new Set();
  const added = new Set();
  const marked = [];
  let generation = 0;

  function cancel() {
    generation++;
    for (const animation of tracks) animation.cancel();
    tracks.clear();
    for (const node of added) node.remove();
    added.clear();
    for (const [node, cls] of marked) node.classList.remove(cls);
    marked.length = 0;
  }
  function mark(node, cls) {
    node.classList.add(cls);
    marked.push([node, cls]);
  }
  function animate(node, frames, duration, easing = 'linear') {
    const a = node.animate(frames, { duration, easing, fill: 'both' });
    tracks.add(a);
    return a;
  }
  function endWith(animation) {
    const g = generation;
    animation.finished.then(() => { if (g === generation) cancel(); }).catch(() => {});
  }
  function layer(parent, cls) {
    const node = document.createElement('div');
    node.className = cls;
    node.setAttribute('aria-hidden', 'true');
    node.inert = true;
    parent.append(node);
    added.add(node);
    return node;
  }
  function geom(node) {
    if (!node) return null;
    const r = node.getBoundingClientRect();
    return r.width >= 1 && r.height >= 1 ? { x:r.x, y:r.y, w:r.width, h:r.height } : null;
  }
  function styleBox(node, r) {
    Object.assign(node.style, { left:r.x+'px', top:r.y+'px', width:r.w+'px', height:r.h+'px' });
  }
  const middle = r => [r.x+r.w/2, r.y+r.h/2];
  const ready = img => img?.complete && img.naturalWidth > 0;
  function cardElement(trigger) {
    if (!trigger?.isConnected) return null;
    return trigger.closest('.card')?.querySelector('.plate') ||
      (trigger.id === 'heroOpen' ? el('heroArt') : null);
  }
  function cleanClone(source) {
    const node = source.cloneNode(true);
    node.removeAttribute('id');
    node.querySelectorAll('[id]').forEach(child => child.removeAttribute('id'));
    node.querySelectorAll('canvas').forEach(canvas => canvas.remove());
    node.querySelectorAll('img').forEach(img => {
      img.alt = ''; img.style.visibility = 'visible'; img.removeAttribute('loading');
    });
    return node;
  }
  function captureCard(trigger) {
    cancel();
    const source = cardElement(trigger);
    const r = geom(source);
    if (!canMove() || !r || r.y+r.h <= 0 || r.y >= innerHeight) return null;
    const copy = cleanClone(source);
    if (source.id === 'heroArt') copy.classList.add('rotary-hero-copy');
    return { rect:r, copy };
  }
  function cardLayer(parent, snapshot) {
    const ticket = layer(parent,'rotary-ticket');
    styleBox(ticket,snapshot.rect);
    ticket.append(snapshot.copy);
    return ticket;
  }
  function onCenter(r) {
    const center = geom(el('mainArt')) || { x:0, y:0, w:innerWidth, h:innerHeight };
    const w = Math.min(center.w * .79, center.h * 1.1, r.w * 5);
    const [x,y] = middle(center);
    return { x:x-w/2, y:y-w*r.h/r.w/2, w, h:w*r.h/r.w };
  }
  function cardTransform(from, to, tilt = 0) {
    const [ax,ay] = middle(from), [bx,by] = middle(to);
    return 'perspective(1050px) translate3d('+(bx-ax)+'px,'+(by-ay)+'px,0) rotateY('+tilt+'deg) scale('+(to.w/from.w)+','+(to.h/from.h)+')';
  }
  function mixBox(a,b,f) {
    const result={};
    for (const k of ['x','y','w','h']) result[k] = a[k]+(b[k]-a[k])*f;
    return result;
  }
  function clip(r) {
    return 'inset('+Math.max(0,r.y)+'px '+Math.max(0,innerWidth-r.x-r.w)+'px '+Math.max(0,innerHeight-r.y-r.h)+'px '+Math.max(0,r.x)+'px round 2px)';
  }
  function open(snap) {
    const viewer = el('viewer');
    if (!snap || !viewer?.open || !canMove()) return;
    const r = snap.rect, target = onCenter(r);
    const full = { x:0,y:0,w:innerWidth,h:innerHeight };
    const ms = compact() ? 415 : 565;
    mark(viewer,'rotary-enter');
    const ticket = cardLayer(viewer,snap);
    const direction = middle(r)[0] < innerWidth/2 ? 1 : -1;
    const pivot = mixBox(r,target,.64);
    animate(ticket,[
      { transform:'none',opacity:1 },
      { offset:.46,transform:cardTransform(r,pivot,12*direction),opacity:1 },
      { offset:.76,transform:cardTransform(r,target,-3*direction),opacity:.2 },
      { transform:cardTransform(r,target),opacity:0 }
    ],ms,'cubic-bezier(.36,.13,.32,.99)');
    endWith(animate(viewer,[
      { clipPath:clip(r) },
      { offset:.36,clipPath:clip(mixBox(r,full,.50)) },
      { offset:.82,clipPath:clip(full) },{ clipPath:clip(full) }
    ],ms,'cubic-bezier(.38,.10,.35,1)'));
  }

  function activeRecord() {
    return byId.get(el('viewNumber')?.textContent.match(/\d+/)?.[0]);
  }
  // Fit the visible alpha region of a decoded sprite, using the same subject
  // bounds as the resting stage. A compact edge preview has a different scale.
  function sample(img, record) {
    const box = geom(img);
    if (!ready(img) || !box) return null;
    const src = img.currentSrc || img.src;
    const nw = img.naturalWidth, nh = img.naturalHeight;
    const bounds = src === record?.portrait && record.portraitBounds || [0,0,nw,nh];
    const [l,t,r,b] = bounds, f = Math.min(box.w/nw,box.h/nh);
    const rawX = box.x+(box.w-nw*f)/2, rawY=box.y+(box.h-nh*f)/2;
    return {src, nw, nh, bounds, rect:{ x:rawX+l*f,y:rawY+t*f,w:(r-l)*f,h:(b-t)*f }};
  }
  function resting(s,r) {
    const [l,t,right,b] = s.bounds;
    const f=Math.min(r.w*.94/(right-l),r.h*.94/(b-t));
    const w=(right-l)*f,h=(b-t)*f;
    return {x:r.x+(r.w-w)/2,y:r.y+(r.h-h)/2,w,h};
  }
  function edgeRect(s,sign,stage) {
    const center = stage.x + stage.w*(sign>0?.94:.06);
    const factor = Math.min(stage.w*.12/s.w, stage.h*.24/s.h);
    const w=s.w*factor, h=s.h*factor;
    return {x:center-w/2,y:stage.y+stage.h*.73-h/2,w,h};
  }
  function sprite(parent,spriteData,at,stage) {
    const node = layer(parent,'rotary-sprite');
    styleBox(node,{...at,x:at.x-stage.x,y:at.y-stage.y});
    const [l,t,r,b] = spriteData.bounds;
    const img = document.createElement('img');
    img.alt='';img.referrerPolicy='no-referrer';img.src=spriteData.src;
    Object.assign(img.style,{left:-100*l/(r-l)+'%',top:-100*t/(b-t)+'%',width:100*spriteData.nw/(r-l)+'%',height:100*spriteData.nh/(b-t)+'%'});
    node.append(img);
    return node;
  }
  function arc(from, to, u, sign, angle, z, swell, lift) {
    const [x,y]=middle(from),[tx,ty]=middle(to);
    const s=1+(to.h/from.h-1)*u;
    const arch=Math.sin(Math.PI*u);
    return 'perspective(1150px) translate3d('+((tx-x)*u+sign*arch*from.w*.065)+'px,'+((ty-y)*u-arch*lift)+'px,'+z+'px) rotateY('+angle+'deg) rotateZ('+(sign*arch*2.5)+'deg) scale('+(s*swell)+')';
  }
  function captureTurn(dir, id) {
    cancel();
    if (!canMove() || !dir || !el('viewer')?.open) return null;
    const sign = dir>0 ? 1 : -1;
    const next=byId.get(String(id));
    const wing=el(sign>0?'rightWing':'leftWing');
    const incoming=next && wing?.querySelector('span')?.textContent === next.name ? sample(wing.querySelector('img'),next) : null;
    const previous = activeRecord();
    const outgoing=sample(el('mainArt')?.querySelector('.figure:not(.ghost) .imageBox img'),previous);
    return {sign,next,incoming,outgoing,previous};
  }
  function turn(snap) {
    if (!snap || !canMove()) return;
    const { sign, next, outgoing }=snap;
    const stage=el('stage'), st=geom(stage), art=el('mainArt'), main=geom(art);
    if (!st || !main) return;
    const ms = compact() ? 435 : 590;
    const easing = 'cubic-bezier(.38,.20,.49,.90)';
    mark(stage,'rotary-turn');
    const field=layer(stage,'rotary-field');
    field.dataset.direction = sign>0?'next':'prev';
    const ring=layer(field,'rotary-ring');
    animate(ring,[{transform:'rotateX(69deg) rotateZ('+(-sign*22)+'deg) scale(.91)',opacity:0},{offset:.27,opacity:.55},{offset:.71,opacity:.24},{transform:'rotateX(69deg) rotateZ('+(sign*32)+'deg) scale(1.09)',opacity:0}],ms);
    const lift = Math.min(main.h*.15,compact()?46:100);
    if (outgoing) {
      const out=sprite(field,outgoing,outgoing.rect,st);
      const wing=el(sign>0?'leftWing':'rightWing');
      const newWing=wing.querySelector('img');
      const edge=ready(newWing) && (newWing.currentSrc||newWing.src)===outgoing.src ? sample(newWing,snap.previous) : null;
      const end=edge?.rect || edgeRect(outgoing.rect,-sign,st);
      animate(out,[
        {transform:'none',opacity:1},
        {offset:.25,transform:arc(outgoing.rect,end,.25,-sign,-sign*17,34,1.025,lift),opacity:1},
        {offset:.60,transform:arc(outgoing.rect,end,.63,-sign,-sign*48,-55,1,lift),opacity:.76},
        {transform:arc(outgoing.rect,end,1,-sign,-sign*60,-115,1,lift),opacity:0}
      ],ms*.92,easing);
    }
    const figure=art.querySelector('.figure:not(.ghost)');
    const fromWing=Boolean(snap.incoming);
    const incoming=snap.incoming || sample(figure?.querySelector('img'),next);
    if (incoming) {
      const end=resting(incoming,main);
      const from=fromWing ? incoming.rect : edgeRect(end,sign,st);
      const cel=sprite(field,incoming,end,st);
      // Start at the selected wing and arc toward the viewer, then settle squarely.
      const pos=(remain,ang,z,scale)=>arc(end,from,remain,sign,ang*sign,z,scale,lift*.69);
      animate(cel,[
        {transform:pos(1,57,-95,1),opacity:.36},
        {offset:.25,transform:pos(.72,43,-55,1),opacity:.88},
        {offset:.57,transform:pos(.18,15,17,1.025),opacity:1},
        {offset:.81,transform:pos(.026,2,9,1.003),opacity:1},
        {offset:.91,transform:'none',opacity:1},
        {transform:'none',opacity:0}
      ],ms,easing);
      if (figure) animate(figure,[{opacity:0},{offset:.87,opacity:0},{opacity:1}],ms);
    } else if (figure) {
      animate(figure,[
        {transform:'perspective(1000px) translate3d('+(sign*main.w*.6)+'px,6%,-95px) rotateY('+(sign*43)+'deg) scale(.48)',opacity:.12},
        {offset:.65,transform:'perspective(1000px) translate3d('+(sign*main.w*.06)+'px,-2%,16px) rotateY('+(sign*8)+'deg) scale(.98)',opacity:1},
        {transform:'none',opacity:1}
      ],ms,easing);
    }
    for(const wing of [el('leftWing'),el('rightWing')]){
      const img=wing.querySelector('img');
      if(img) animate(img,[{opacity:.08},{offset:.36,opacity:.15},{opacity:getComputedStyle(img).opacity}],ms,easing);
    }
    const sweep=layer(field,'rotary-sweep');
    endWith(animate(sweep,[
      {transform:'translateX('+(sign*90)+'%) skewX('+(-sign*17)+'deg)',opacity:0},
      {offset:.32,opacity:.66},{offset:.64,opacity:.31},
      {transform:'translateX('+(-sign*100)+'%) skewX('+(-sign*17)+'deg)',opacity:0}
    ],ms));
  }

  function captureExit(entry) {
    cancel();
    const source = cardElement(entry);
    if (!source || !canMove()) return null;
    const s=el('stage'), r=geom(s);
    if(!r) return null;
    const stage=el('viewerScroll').scrollTop < Math.min(150,innerHeight*.24) ? cleanClone(s) : null;
    if(stage){
      stage.querySelectorAll('.ghost,.rotary-field').forEach(n=>n.remove());
      stage.querySelectorAll('button,a,[tabindex]').forEach(n=>n.tabIndex=-1);
    }
    const copy = cleanClone(source);
    if(source.id==='heroArt')copy.classList.add('rotary-hero-copy');
    return { stage, stageRect:r, copy, center:stage ? geom(el('mainArt')) : null };
  }
  function close(snap, entry) {
    if (!snap || !canMove()) return;
    const source=cardElement(entry), r=geom(source);
    if (!r || r.y+r.h<0 || r.y>innerHeight) return;
    const ms=compact()?350:480;
    const viewport={ x:0,y:0,w:innerWidth,h:innerHeight };
    const direct=middle(r)[0]<innerWidth/2?1:-1;
    if (snap.stage) {
      const frame=layer(document.body,'rotary-return');
      frame.append(snap.stage);
      styleBox(snap.stage,snap.stageRect);
      animate(frame,[
        {clipPath:clip(viewport),opacity:1},
        {offset:.39,clipPath:clip(mixBox(viewport,r,.29)),opacity:.96},
        {offset:.87,clipPath:clip(r),opacity:.24},{clipPath:clip(r),opacity:0}
      ],ms,'cubic-bezier(.41,.04,.43,1)');
    }
    const ticket=cardLayer(document.body,{rect:r,copy:snap.copy});
    const center=snap.center || viewport;
    const w=Math.min(center.w*.69,center.h*.85,r.w*4);
    const target={x:center.x+center.w/2-w/2,y:center.y+center.h/2-w*r.h/r.w/2,w,h:w*r.h/r.w};
    animate(ticket,[
      {transform:cardTransform(r,target,-direct*8),opacity:0},
      {offset:.29,transform:cardTransform(r,mixBox(target,r,.16),-direct*9),opacity:.81},
      {offset:.84,transform:cardTransform(r,mixBox(target,r,.995),direct*.6),opacity:1},
      {transform:'none',opacity:1}
    ],ms,'cubic-bezier(.38,.09,.25,1)');
    const focus=layer(document.body,'rotary-landing');styleBox(focus,r);
    endWith(animate(focus,[
      {opacity:0,transform:'scale(1.18)'},{offset:.59,opacity:0,transform:'scale(1.12)'},
      {offset:.78,opacity:.94,transform:'scale(1.015)'},{opacity:0,transform:'scale(1)'}
    ],ms+145));
  }
  new MutationObserver(() => { if (!canMove() && (tracks.size || added.size)) cancel(); }).observe(root,{attributes:true,attributeFilter:['class']});
  window.addEventListener('pagehide',cancel);
  window.NinjaRotary = Object.freeze({ captureCard, open, captureTurn, turn, captureExit, close, cancel });
})();
