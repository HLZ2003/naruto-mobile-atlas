/* Screen dressing is decorative. Input, history, focus and role data belong
   to the catalogue; the chapter index only reports the current section. */
(() => {
  'use strict';
  function mount() {
    const stage=document.getElementById('stage'), viewer=document.getElementById('viewer');
    const scroller=document.getElementById('viewerScroll'), index=document.getElementById('position');
    if (!stage || !viewer || !scroller || !index || stage.querySelector('.sr-flats')) return;
    function scenic(parent,className) {
      const layer=document.createElement('div');
      layer.className=className;layer.setAttribute('aria-hidden','true');parent.append(layer);
      return layer;
    }
    scenic(stage,'sr-flats');scenic(stage.querySelector('.stageRing'),'sr-engraving');
    scenic(stage,'sr-floor-light');scenic(stage,'sr-shutter');
    const folios=[...viewer.querySelectorAll('.sections > .folio')];
    const chapterButtons=[...viewer.querySelectorAll('.fileFolioNav [data-folio]')];
    const records=new Map((window.ROSTER || []).map(record=>[record.id,record]));
    const lightForBase=new Map([
      ['漩涡鸣人','175 123 75'],['宇智波佐助','147 125 146'],['宇智波鼬','162 111 87'],
      ['波风水门','165 143 93'],['旗木卡卡西','132 147 139'],['千手柱间','147 140 106']
    ]);
    let previous=0, degrees=0, frame=0;
    function updateDial() {
      const [position,count]=index.textContent.split('/').map(Number);
      if (!position || !count) return;
      const id=document.getElementById('viewNumber').textContent.match(/\d+/)?.[0];
      const palette=lightForBase.get(records.get(id)?.base)||'158 131 105';
      stage.style.setProperty('--sr-stage-light',palette);
      if (previous) {
        let step=position-previous;
        if (Math.abs(step)>count/2) step+=step>0?-count:count;
        degrees+=Math.sign(step)*19;
      } else degrees=position*7;
      previous=position;stage.style.setProperty('--sr-index',degrees+'deg');
    }
    function updateFolio() {
      frame=0;
      if (!viewer.open || !folios.length) return;
      const targetY=scroller.getBoundingClientRect().top+Math.min(180,scroller.clientHeight*.32);
      let activeIndex=0;
      for(const [i,folio] of folios.entries()) if(folio.getBoundingClientRect().top<=targetY) activeIndex=i;
      if(scroller.scrollTop+scroller.clientHeight>=scroller.scrollHeight-3) activeIndex=folios.length-1;
      for(const [i,button] of chapterButtons.entries()) {
        if(i===activeIndex) button.setAttribute('aria-current','location');
        else button.removeAttribute('aria-current');
      }
    }
    function scheduleFolio(){if (!frame) frame=requestAnimationFrame(updateFolio);}
    new MutationObserver(updateDial).observe(index,{childList:true,characterData:true,subtree:true});
    viewer.addEventListener('close',()=>{previous=0;});
    scroller.addEventListener('scroll',scheduleFolio,{passive:true});
    new ResizeObserver(scheduleFolio).observe(scroller);
    updateDial();scheduleFolio();
  }
  if (document.readyState==='loading') document.addEventListener('DOMContentLoaded',mount,{once:true});
  else mount();
})();
