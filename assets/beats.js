/* Big moving words: the beats between sections */
(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  if (!$('.bt')) return;

  // letters
  $$('[data-bt-split]').forEach(el => {
    el.innerHTML = el.textContent.trim().split(/\s+/).map(w => '<span class="bt-w">' + [...w].map(c => '<span class="bt-c">' + c + '</span>').join('') + '</span>').join(' ');
  });
  // desk rows
  $$('.bt-row').forEach((row, i) => {
    const words = row.dataset.words.split('|');
    let h = '';
    for (let k = 0; k < 4; k++) words.forEach((w, j) => { h += '<span class="' + (j === 0 ? (i % 2 ? 'a' : 'f') : 'o') + '">' + w + '</span>'; });
    $('.bt-track', row).innerHTML = h;
  });
  // rank reel 23 down to 4, then copy the whole block into the orange layer
  const reelIn = $('.bt-reel__in');
  for (let n = 23; n >= 4; n--) reelIn.insertAdjacentHTML('beforeend', '<b>' + n + '</b>');
  $('.bt-rank__fill').innerHTML = $('.bt-rank__dark').innerHTML;
  // odometer
  const odo = $('.bt-odo'), val = odo.dataset.value;
  const digits = [...val].filter(c => /\d/.test(c)).length;
  let di = 0, oh = '';
  [...val].forEach(ch => {
    if (!/\d/.test(ch)) { oh += '<span class="sep">' + ch + '</span>'; return; }
    const spins = digits - di, d = +ch; let col = '';
    for (let s = 0; s <= spins; s++) for (let k = 0; k < 10; k++) col += '<b>' + k + '</b>';
    oh += '<span class="col"><span data-steps="' + (spins * 10 + d) + '" data-total="' + ((spins + 1) * 10) + '">' + col + '</span></span>';
    di++;
  });
  odo.innerHTML = oh + '<span class="plus">+</span>';

  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const cols = $$('.bt-odo .col > span');
  const finalState = () => {
    $$('.bt-reel__in').forEach(r => r.style.transform = 'translateY(-95%)');
    cols.forEach(c => c.style.transform = 'translateY(' + (-100 * (+c.dataset.steps) / (+c.dataset.total)) + '%)');
    $$('.bt-mil__say span').forEach(s => s.style.color = s.classList.contains('bt-o') ? 'var(--accent)' : 'var(--cream)');
    $$('.bt-rank__pages span:last-child').forEach(s => s.classList.add('on'));
    $('.bt-rank__fill').style.setProperty('--r', '150%');
    $('.bt-past__run').style.opacity = 0;
  };
  if (reduce || !window.gsap || !window.ScrollTrigger) { finalState(); return; }
  gsap.registerPlugin(ScrollTrigger);
  const fine = matchMedia('(pointer: fine)').matches;

  // scroll speed, shared
  let vel = 0;
  ScrollTrigger.create({ onUpdate: s => { vel = s.getVelocity(); } });

  /* ---- 1. Four desks ---- */
  const titleCs = $$('.bt-title .bt-c');
  gsap.timeline({ scrollTrigger: { trigger: '.bt-desks__pin', start: 'top top', end: '+=140%', pin: true, scrub: 0.8, anticipatePin: 1 } })
    .from('.bt-desks .bt-mono', { opacity: 0, y: 20, duration: 0.2 }, 0)
    .from('.bt-title .bt-line:first-child .bt-c', { yPercent: 120, rotateX: -95, opacity: 0, stagger: 0.035, duration: 0.5, ease: 'back.out(1.6)' }, 0)
    .from('.bt-title .bt-line--o .bt-c', { yPercent: 120, rotateX: -95, opacity: 0, stagger: 0.035, duration: 0.5, ease: 'back.out(1.6)' }, 0.3)
    .fromTo('.bt-line--o', { '--fill': '100%' }, { '--fill': '0%', duration: 0.6, ease: 'none' }, 0.8)
    .from('.bt-desks__sub', { opacity: 0, y: 30, filter: 'blur(8px)', duration: 0.3 }, 1.1)
    .to({}, { duration: 0.3 });
  // letters get thinner near the pointer, like they lean away from it
  if (fine) {
    let px = -1e4, py = -1e4, raf = 0;
    const pin = $('.bt-desks__pin');
    const paint = () => { raf = 0; titleCs.forEach(c => { const r = c.getBoundingClientRect(); const d = Math.hypot(r.left + r.width / 2 - px, r.top + r.height / 2 - py); c.style.setProperty('--wg', Math.round(900 - 560 * Math.max(0, 1 - d / 260))); }); };
    pin.addEventListener('pointermove', e => { px = e.clientX; py = e.clientY; raf = raf || requestAnimationFrame(paint); });
    pin.addEventListener('pointerleave', () => { px = py = -1e4; raf = raf || requestAnimationFrame(paint); });
  }
  // rows drift on their own, speed up with scroll, and follow the scroll
  const rows = $$('.bt-row').map(r => ({ el: $('.bt-track', r), dir: +r.dataset.dir, drift: Math.random() * 25, base: 0 }));
  rows.forEach(r => ScrollTrigger.create({ trigger: r.el, start: 'top bottom', end: 'bottom top', onUpdate: s => { r.base = s.progress * 18 * r.dir; } }));
  gsap.ticker.add((t, dt) => {
    const boost = Math.min(6, Math.abs(vel) / 400);
    rows.forEach(r => { r.drift = (r.drift + r.dir * (0.6 + boost * 2.2) * dt / 1000) % 25; let x = -(((r.drift + r.base) % 25 + 25) % 25); r.el.style.transform = 'translate3d(' + x + '%,0,0)'; });
  });

  /* ---- 2. Rank: orange opens, reel rolls with a blur ---- */
  const pages = $$('.bt-rank__pages');
  const reels = $$('.bt-reel__in');
  const rk = { p: 0 };
  const paintRank = () => { const rank = Math.round(23 - 19 * rk.p); pages.forEach(pg => [...pg.children].forEach((s, i) => s.classList.toggle('on', i === (rank > 20 ? 0 : rank > 10 ? 1 : 2)))); };
  gsap.set('.bt-rank__cap .bt-c', { opacity: 0, y: 30 });
  gsap.timeline({ scrollTrigger: { trigger: '.bt-rank', start: 'top top', end: '+=230%', pin: true, scrub: 0.8, anticipatePin: 1 } })
    .from('.bt-rank__dark .bt-rank__num', { scale: 0.6, opacity: 0, duration: 0.3 }, 0)
    .fromTo('.bt-rank__fill', { '--r': '0%' }, { '--r': '150%', duration: 0.6, ease: 'power2.in' }, 0.25)
    .to(reels, { yPercent: -95, duration: 1.3, ease: 'power3.inOut' }, 0.55)
    .to(rk, { p: 1, duration: 1.3, ease: 'power3.inOut', onUpdate: paintRank }, 0.55)
    .to(reels, { filter: 'blur(7px)', duration: 0.45, ease: 'sine.in' }, 0.75)
    .to(reels, { filter: 'blur(0px)', duration: 0.45, ease: 'sine.out' }, 1.2)
    .fromTo('.bt-rank__num', { scale: 1 }, { scale: 1.06, duration: 0.12, yoyo: true, repeat: 1 }, 1.8)
    .to('.bt-rank__cap .bt-c', { opacity: 1, y: 0, stagger: 0.015, duration: 0.2, ease: 'back.out(2)' }, 1.85)
    .to({}, { duration: 0.4 });

  /* ---- 3. Million: digits roll like a meter ---- */
  gsap.set('.bt-odo .plus', { scale: 0, rotate: -40 });
  const tl3 = gsap.timeline({ scrollTrigger: { trigger: '.bt-mil', start: 'top top', end: '+=220%', pin: true, scrub: 0.8, anticipatePin: 1 } })
    .from('.bt-mil .bt-mono', { opacity: 0, y: 20, duration: 0.2 }, 0);
  cols.forEach((c, i) => tl3.to(c, { yPercent: -100 * (+c.dataset.steps) / (+c.dataset.total), duration: 1.1, ease: 'power3.out' }, 0.05 + i * 0.03));
  tl3.to('.bt-odo .plus', { scale: 1, rotate: 0, duration: 0.25, ease: 'back.out(3)' }, 1.15)
    .to('.bt-mil__say span', { color: '#f3ede2', stagger: 0.07, duration: 0.08 }, 1.2)
    .to('.bt-mil__say .bt-o', { color: '#ff5a1f', duration: 0.1 }, 1.65)
    // the swipe words get tugged left and snap back: nobody swiped them away
    .to('.bt-mil__say .bt-o', { x: () => -innerWidth * 0.12, rotate: -4, duration: 0.2, ease: 'power2.out' }, 1.8)
    .to('.bt-mil__say .bt-o', { x: 0, rotate: 0, duration: 0.35, ease: 'elastic.out(1.2,0.35)' }, 2.0)
    .to({}, { duration: 0.35 });

  /* ---- 4. Money: old number struck and dropped, new one lands hard ---- */
  gsap.set('.bt-money__old i', { scaleX: 0 });
  gsap.timeline({ scrollTrigger: { trigger: '.bt-money', start: 'top top', end: '+=200%', pin: true, scrub: 0.8, anticipatePin: 1 } })
    .from('.bt-money .bt-mono, .bt-money__old', { opacity: 0, y: 30, duration: 0.2 }, 0)
    .to('.bt-money__old i', { scaleX: 1, duration: 0.3, ease: 'power2.inOut' }, 0.2)
    .to('.bt-money__old', { y: () => innerHeight * 0.55, rotate: 9, opacity: 0, duration: 0.45, ease: 'power2.in' }, 0.6)
    .from('.bt-money__new .bt-c', { scale: 3.2, opacity: 0, yPercent: -60, stagger: 0.05, duration: 0.35, ease: 'power4.in' }, 0.7)
    .fromTo('.bt-money__in', { x: 0 }, { keyframes: { x: [0, -12, 10, -6, 4, 0] }, duration: 0.2 }, 1.12)
    .from('.bt-money__new em', { opacity: 0, y: 40, duration: 0.25 }, 1.2)
    .to({}, { duration: 0.35 });

  /* ---- 5. Scrolled past ---- */
  gsap.set('.bt-past__end .bt-c', { yPercent: 120 });
  gsap.timeline({ scrollTrigger: { trigger: '.bt-past', start: 'top top', end: '+=200%', pin: true, scrub: 0.8, anticipatePin: 1 } })
    .fromTo('.bt-past__run', { xPercent: 0, x: () => innerWidth }, { xPercent: -100, x: 0, duration: 1.2, ease: 'power1.in' }, 0)
    .to('.bt-past__run', { skewX: -12, duration: 0.6, ease: 'power2.in' }, 0.4)
    .to('.bt-past__end .bt-line:first-child .bt-c', { yPercent: 0, stagger: 0.02, duration: 0.3, ease: 'expo.out' }, 1.0)
    .to('.bt-past__end .bt-line--a .bt-c', { yPercent: 0, stagger: 0.025, duration: 0.3, ease: 'expo.out' }, 1.2)
    .to({}, { duration: 0.35 });

  // big type leans with scroll speed
  const lean = gsap.quickTo($$('.bt-title, .bt-rank__num, .bt-odo, .bt-money__new, .bt-past__end'), 'skewY', { duration: 0.5, ease: 'power3' });
  gsap.ticker.add(() => lean(gsap.utils.clamp(-6, 6, vel / -300)));

  addEventListener('load', () => ScrollTrigger.refresh());
  new MutationObserver(() => ScrollTrigger.refresh()).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
  document.fonts && document.fonts.ready.then(() => ScrollTrigger.refresh());
})();
