(() => {
  'use strict';
  const archive = document.getElementById('archive');
  const cards = document.getElementById('cards');
  const toolbar = archive?.querySelector('.tools');
  if (!cards || !toolbar || toolbar.querySelector('.castDensity')) return;

  const density = document.createElement('button');
  density.type = 'button';
  density.className = 'castDensity';
  density.setAttribute('aria-controls', 'cards');
  density.innerHTML = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M1 1h6v6H1zM9 1h6v6H9zM1 9h6v6H1zM9 9h6v6H9z"/></svg><span>紧凑视图</span>';
  toolbar.append(density);
  const modeKey = 'shinobi-cast-density';
  function setDensity(compact) {
    archive.dataset.density = compact ? 'compact' : 'large';
    density.setAttribute('aria-pressed', String(compact));
    density.title = compact ? '恢复大图视图' : '每行显示更多形态';
  }
  let saved;
  try { saved = localStorage.getItem(modeKey); } catch {}
  setDensity(saved === 'compact');
  density.addEventListener('click', () => {
    setDensity(archive.dataset.density !== 'compact');
    try { localStorage.setItem(modeKey, archive.dataset.density); } catch {}
  });

  const hint = document.createElement('span');
  hint.id = 'castKeys';
  hint.className = 'castSr';
  hint.textContent = '在卡片间用方向键选人，按回车进入档案。';
  cards.before(hint);
  cards.setAttribute('role', 'group');
  cards.setAttribute('aria-label', '忍者形态');
  cards.setAttribute('aria-describedby', hint.id);

  const heroTones = new Map([
    ['漩涡鸣人', 'ember'], ['宇智波佐助', 'slate'], ['春野樱', 'plum'],
    ['旗木卡卡西', 'sage'], ['我爱罗', 'ochre'], ['宇智波鼬', 'ember'],
    ['波风水门', 'ochre']
  ]);
  const tones = ['sage', 'ochre', 'slate', 'ember', 'plum'];
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const root = document.documentElement;
  const seen = new Set();
  const running = new Set();
  function quiet() {
    return root.classList.contains('noMotion') || root.dataset.motionPreference === 'reduce' ||
      (root.dataset.motionPreference !== 'motion' && motion.matches);
  }
  function stopEntrance() {
    if (quiet() || document.hidden) {
      for (const animation of running) animation.cancel();
      running.clear();
    }
  }
  new MutationObserver(stopEntrance).observe(root, {attributes:true, attributeFilter:['class','data-motion-preference']});
  motion.addEventListener('change', stopEntrance);
  document.addEventListener('visibilitychange', stopEntrance);
  const reveal = new IntersectionObserver(entries => {
    let order = 0;
    for (const {target:card, isIntersecting} of entries) {
      if (!isIntersecting) continue;
      reveal.unobserve(card);
      const plate = card.querySelector('.plate');
      const key = card.dataset.id + plate.dataset.gallery;
      if (seen.has(key)) continue;
      seen.add(key);
      if (quiet() || document.hidden || document.querySelector('dialog[open]') ||
          document.getElementById('search')?.value.trim()) continue;
      const animation = plate.animate([
        {opacity:.73, translate:'0 6px', clipPath:'inset(0 0 6% 0)'},
        {opacity:1, translate:'0 0', clipPath:'inset(0)'}
      ], {
        duration:350, delay:Math.min(order++, 3) * 24, easing:'cubic-bezier(.2,.7,.25,1)', fill:'backwards'
      });
      animation.id = 'cast-entrance';
      running.add(animation);
      animation.finished.then(() => running.delete(animation), () => running.delete(animation));
    }
  }, {threshold:.08});
  function prepareCards() {
    reveal.disconnect();
    for (const card of cards.children) {
      const base = card.querySelector('strong')?.textContent || '';
      const sum = Array.from(base).reduce((hash, char) => hash + char.codePointAt(0), 0);
      // The stage clones the plate during the match cut. Keep its color with the image.
      card.querySelector('.plate').dataset.tone = heroTones.get(base) || tones[sum % tones.length];
      reveal.observe(card);
    }
  }
  prepareCards();
  new MutationObserver(prepareCards).observe(cards, {childList:true});

  cards.addEventListener('keydown', event => {
    const tile = event.target.closest('.card');
    if (!tile || event.altKey || event.metaKey || event.shiftKey) return;
    const columns = Number(getComputedStyle(cards).getPropertyValue('--cast-cols'));
    if (!columns) return;
    const items = Array.from(cards.children);
    const pos = items.indexOf(tile);
    const row = Math.floor(pos / columns) * columns;
    const positions = {
      ArrowLeft: pos - 1, ArrowRight: pos + 1,
      ArrowUp: pos - columns, ArrowDown: pos + columns,
      Home: event.ctrlKey ? 0 : row,
      End: event.ctrlKey ? items.length - 1 : Math.min(row + columns - 1, items.length - 1)
    };
    if (!(event.key in positions) || (event.ctrlKey && !['Home','End'].includes(event.key))) return;
    event.preventDefault();
    const next = Math.max(0, Math.min(items.length - 1, positions[event.key]));
    items[next].focus({preventScroll:true});
    items[next].scrollIntoView({block:'nearest', inline:'nearest', behavior:'instant'});
  });
})();
