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
    const ty = $('#btType'); if (ty) ty.textContent = "Trevor Zegras makes a young fan's day";
    const sp = $('.bt-stamp'); if (sp) sp.style.opacity = 1;
    $$('.bt-step').forEach(el => el.classList.add('on'));
    const rg = $('.bt-ring'); if (rg) rg.style.display = 'none';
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
    .fromTo('.bt-line--o', { '--fill': '100%' }, { '--fill': '0%', duration: 0.6, ease: 'none' }, 0.1)
    .from('.bt-desks__sub', { opacity: 0, y: 30, filter: 'blur(8px)', duration: 0.3 }, 0.5)
    .to({}, { duration: 0.3 });
  gsap.timeline({ scrollTrigger: { trigger: '.bt-desks', start: 'top 85%', end: 'top 5%', scrub: 0.6 } })
    .from('.bt-desks .bt-mono', { opacity: 0, y: 20, duration: 0.2 }, 0)
    .from('.bt-title .bt-line:first-child .bt-c', { yPercent: 120, rotateX: -95, opacity: 0, stagger: 0.035, duration: 0.5, ease: 'back.out(1.6)' }, 0)
    .from('.bt-title .bt-line--o .bt-c', { yPercent: 120, rotateX: -95, opacity: 0, stagger: 0.035, duration: 0.5, ease: 'back.out(1.6)' }, 0.25);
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
  gsap.set(['.bt-odo .col:first-child', '.bt-odo .sep:nth-child(2)'], { opacity: 0 });
  tl3.to(['.bt-odo .col:first-child', '.bt-odo .sep:nth-child(2)'], { opacity: 1, duration: 0.3 }, 0.55);
  tl3.to('.bt-odo .plus', { scale: 1, rotate: 0, duration: 0.25, ease: 'back.out(3)' }, 1.15)
    .to('.bt-mil__say span', { color: '#f3ede2', stagger: 0.07, duration: 0.08 }, 1.2)
    .to('.bt-mil__say .bt-o', { color: '#ff5a1f', duration: 0.1 }, 1.65)
    // the swipe words get tugged left and snap back: nobody swiped them away
    .to('.bt-mil__say .bt-o', { y: -6, rotate: -4, scale: 1.1, duration: 0.2, ease: 'power2.out' }, 1.8)
    .to('.bt-mil__say .bt-o', { y: 0, rotate: 0, scale: 1, duration: 0.35, ease: 'elastic.out(1.2,0.35)' }, 2.0)
    .to({}, { duration: 0.35 });

  /* ---- 4. Money: old number struck and dropped, new one lands hard ---- */
  gsap.set('.bt-money__old i', { scaleX: 0 });
  gsap.from('.bt-money .bt-mono, .bt-money__old', { opacity: 0, y: 40, stagger: 0.1, scrollTrigger: { trigger: '.bt-money', start: 'top 80%', end: 'top 20%', scrub: 0.6 } });
  gsap.timeline({ scrollTrigger: { trigger: '.bt-money', start: 'top top', end: '+=200%', pin: true, scrub: 0.8, anticipatePin: 1 } })
    .to('.bt-money__old i', { scaleX: 1, duration: 0.3, ease: 'power2.inOut' }, 0.2)
    .to('.bt-money__old', { y: () => innerHeight * 0.55, rotate: 9, opacity: 0, duration: 0.45, ease: 'power2.in' }, 0.6)
    .from('.bt-money__new .bt-c', { scale: 1.7, opacity: 0, yPercent: -40, stagger: 0.04, duration: 0.3, ease: 'power3.in' }, 0.7)
    .fromTo('.bt-money__in', { x: 0 }, { keyframes: { x: [0, -12, 10, -6, 4, 0] }, duration: 0.2 }, 1.12)
    .from('.bt-money__new em', { opacity: 0, y: 40, duration: 0.25 }, 1.2)
    .to({}, { duration: 0.35 });

  /* ---- 5. Scrolled past ---- */
  gsap.set('.bt-past__end .bt-c', { yPercent: 120 });
  gsap.timeline({ scrollTrigger: { trigger: '.bt-past', start: 'top top', end: '+=200%', pin: true, scrub: 0.8, anticipatePin: 1 } })
    .fromTo('.bt-past__run', { xPercent: 0, x: () => innerWidth * 0.12 }, { xPercent: -100, x: 0, duration: 1.15, ease: 'power1.in' }, 0)
    .to('.bt-past__run', { skewX: -12, duration: 0.6, ease: 'power2.in' }, 0.4)
    .to('.bt-past__run', { opacity: 0, duration: 0.2 }, 0.95)
    .to('.bt-past__end .bt-line:first-child .bt-c', { yPercent: 0, stagger: 0.02, duration: 0.3, ease: 'expo.out' }, 1.15)
    .to('.bt-past__end .bt-line--a .bt-c', { yPercent: 0, stagger: 0.025, duration: 0.3, ease: 'expo.out' }, 1.3)
    .to({}, { duration: 0.35 });


  /* ---- 6. Newsroom: headline typed on a deadline, then stamped ---- */
  const feed = $('.bt-news__feed');
  if (feed) {
    let fh = ''; for (let i = 0; i < 46; i++) fh += '<i style="width:' + (30 + Math.random() * 65).toFixed(0) + '%"></i>';
    feed.innerHTML = fh;
    const headline = "Trevor Zegras makes a young fan's day", typeEl = $('#btType'), clockEl = $('#btClock'), clockBox = $('.bt-news__clock'), caretEl = $('.bt-news .bt-caret');
    const st = { n: 0, c: 0 };
    const two = v => String(v).padStart(2, '0');
    const paintNews = () => {
      typeEl.textContent = headline.slice(0, Math.round(st.n));
      caretEl.style.visibility = st.n > 0.5 ? 'visible' : 'hidden';
      const left = Math.round(900 - st.c * 853);
      clockEl.textContent = '00:' + two(Math.floor(left / 60)) + ':' + two(left % 60);
      clockBox.classList.toggle('hot', left < 120);
    };
    paintNews();
    gsap.timeline({ scrollTrigger: { trigger: '.bt-news', start: 'top top', end: '+=240%', pin: true, scrub: 0.6, anticipatePin: 1 } })
      .fromTo(feed, { y: 0 }, { y: () => -innerHeight * 0.5, duration: 2.4, ease: 'none' }, 0)
      .from('.bt-news__kick', { opacity: 0, y: 20, duration: 0.15 }, 0)
      .to(st, { c: 1, duration: 1.9, ease: 'none', onUpdate: paintNews }, 0)
      .to(st, { n: headline.length, duration: 1.25, ease: 'none', onUpdate: paintNews }, 0.03)
      .from('.bt-news__note', { opacity: 0, y: 24, duration: 0.2 }, 1.35)
      .fromTo('.bt-stamp', { opacity: 0, scale: 3.2, rotate: -28 }, { opacity: 1, scale: 1, rotate: -10, duration: 0.25, ease: 'power4.in' }, 1.6)
      .fromTo('.bt-news__in', { x: 0 }, { keyframes: { x: [0, -10, 9, -5, 3, 0] }, duration: 0.15 }, 1.85)
      .to({}, { duration: 0.4 });
  }

  /* ---- 7. Notification storm, then the one that lands ---- */
  const field = $('.bt-storm__field');
  if (field) {
    const count = innerWidth < 760 ? 16 : 30, labels = ['WhatsApp', 'SMS', 'Push', 'New for you ✨', 'Email'];
    let ph = '';
    for (let i = 0; i < count; i++) ph += '<div class="bt-pill"><span class="ic">' + (i % 3 ? '◎' : '✓') + '</span><span class="tx"><b>' + labels[i % labels.length] + '</b><i style="width:' + (55 + Math.random() * 40).toFixed(0) + '%"></i></span></div>';
    field.innerHTML = ph;
    const pills = $$('.bt-pill', field).map(el => ({ el, tx: (Math.random() - .5) * 0.86, ty: (Math.random() - .5) * 0.7, r: (Math.random() - .5) * 40, a: Math.random() * Math.PI * 2 }));
    pills.forEach(p => gsap.set(p.el, { xPercent: -50, yPercent: -50, x: () => Math.cos(p.a) * innerWidth, y: () => Math.sin(p.a) * innerHeight, rotate: p.r * 2, opacity: 0, scale: 0.7 }));
    const tl7 = gsap.timeline({ scrollTrigger: { trigger: '.bt-storm', start: 'top top', end: '+=240%', pin: true, scrub: 0.7, anticipatePin: 1, invalidateOnRefresh: true } })
      .from('.bt-storm__h1', { opacity: 0, y: 30, duration: 0.2 }, 0);
    pills.forEach((p, i) => tl7.to(p.el, { x: () => p.tx * innerWidth, y: () => p.ty * innerHeight, rotate: p.r, opacity: 1, scale: 1, duration: 0.5, ease: 'power3.out' }, 0.05 + i * (0.8 / count)));
    tl7.to('.bt-storm__h1', { opacity: 0, y: -30, duration: 0.2 }, 1.2);
    pills.forEach((p, i) => tl7.to(p.el, { y: () => p.ty * innerHeight + innerHeight * 0.9, rotate: p.r * 3, opacity: 0, duration: 0.45, ease: 'power2.in' }, 1.15 + Math.random() * 0.25));
    tl7.from('.bt-storm__one', { opacity: 0, scale: 0.4, duration: 0.3, ease: 'back.out(2)' }, 1.5)
      .from('.bt-storm__h2', { opacity: 0, y: 30, duration: 0.25 }, 1.7)
      .to({}, { duration: 0.35 });
  }

  /* ---- 8. Brief to launch, sideways ---- */
  const track = $('.bt-launch__track');
  if (track) {
    const steps = $$('.bt-step', track), lineI = $('.bt-launch__line');
    const dist = () => Math.max(0, track.scrollWidth - innerWidth);
    gsap.timeline({ scrollTrigger: { trigger: '.bt-launch', start: 'top top', end: () => '+=' + (dist() + innerHeight * 0.8), pin: true, scrub: 0.6, anticipatePin: 1, invalidateOnRefresh: true,
      onUpdate: s => { lineI.style.setProperty('--prog', Math.min(1, s.progress * 1.18).toFixed(3)); steps.forEach(el => { const r = el.getBoundingClientRect(); el.classList.toggle('on', r.left < innerWidth * 0.62); }); } } })
      .fromTo(track, { x: () => innerWidth * 0.3 }, { x: () => -dist(), duration: 1, ease: 'none' }, 0)
      .from('.bt-launch__say', { opacity: 0, y: 24, duration: 0.15 }, 0.85);
  }

  /* ---- 9. Toolkit drum: tool names roll past like a combination lock ---- */
  const wheel = $('.bt-ring__wheel');
  if (wheel) {
    const words = wheel.dataset.words.split('|');
    wheel.innerHTML = words.map(w => '<span>' + w + '</span>').join('');
    const spans = $$('span', wheel), step = 360 / spans.length;
    const place = () => { const f = parseFloat(getComputedStyle(spans[0]).fontSize) || 80; const R = f * 1.12 * spans.length / (2 * Math.PI); spans.forEach((sp, i) => { sp.style.transform = 'rotateX(' + (-i * step) + 'deg) translateZ(' + R.toFixed(1) + 'px) translate(-50%,-50%)'; }); };
    place(); addEventListener('resize', place);
    const rot = { x: 0 }; let tilt = 0, tiltT = 0;
    if (fine) $('.bt-ring').addEventListener('pointermove', e => { tiltT = (e.clientX / innerWidth - 0.5) * 24; });
    gsap.timeline({ scrollTrigger: { trigger: '.bt-ring', start: 'top top', end: '+=220%', pin: true, scrub: 0.8, anticipatePin: 1 } })
      .from('.bt-ring__k', { opacity: 0, y: 20, duration: 0.1 }, 0)
      .fromTo(rot, { x: 0 }, { x: -(360 + step * 3), duration: 1, ease: 'power1.inOut' }, 0);
    gsap.ticker.add(() => {
      tilt += (tiltT - tilt) * 0.08;
      wheel.style.transform = 'rotateY(' + tilt.toFixed(2) + 'deg) rotateX(' + (-rot.x).toFixed(2) + 'deg)';
      spans.forEach((sp, i) => {
        let a = ((i * step + rot.x) % 360 + 540) % 360 - 180;
        const c = Math.cos(a * Math.PI / 180);
        sp.style.opacity = Math.max(0, 0.12 + 0.88 * c).toFixed(3);
        sp.classList.toggle('on', Math.abs(a) < step / 2);
      });
    });
  }


  /* ---- 10. Cursor that reads the page (desktop) ---- */
  const cur = $('.cur');
  if (cur && fine) {
    document.documentElement.classList.add('has-cur');
    const dot = $('.cur__dot', cur), ring = $('.cur__ring', cur), label = $('.cur__label', cur);
    const dx = gsap.quickTo(dot, 'x', { duration: 0.08 }), dy = gsap.quickTo(dot, 'y', { duration: 0.08 });
    const rx = gsap.quickTo(ring, 'x', { duration: 0.45, ease: 'power3' }), ry = gsap.quickTo(ring, 'y', { duration: 0.45, ease: 'power3' });
    let lastLabel = '';
    addEventListener('pointermove', e => {
      dx(e.clientX); dy(e.clientY); rx(e.clientX); ry(e.clientY);
      const t = e.target.closest && e.target.closest('a, button, .case, .bt, input, textarea, .bt-row');
      let l = '';
      if (t) { if (t.matches('input, textarea')) l = 'Type'; else if (t.matches('.case')) l = 'Read'; else if (t.matches('a, button')) l = 'Open'; else if (t.matches('.bt-row')) l = 'Hover'; else l = 'Scroll'; }
      if (l !== lastLabel) { lastLabel = l; label.textContent = l; cur.classList.toggle('big', !!l); cur.classList.toggle('txt', l === 'Type'); }
    }, { passive: true });
    document.addEventListener('pointerleave', () => cur.classList.add('out'));
    document.addEventListener('pointerenter', () => cur.classList.remove('out'));
  }

  /* ---- 11. Buttons lean toward the pointer (desktop) ---- */
  if (fine) $$('.btn').forEach(b => {
    const bx = gsap.quickTo(b, 'x', { duration: 0.4, ease: 'power3' }), by = gsap.quickTo(b, 'y', { duration: 0.4, ease: 'power3' });
    b.addEventListener('pointermove', e => { const r = b.getBoundingClientRect(); bx((e.clientX - r.left - r.width / 2) * 0.28); by((e.clientY - r.top - r.height / 2) * 0.38); });
    b.addEventListener('pointerleave', () => { bx(0); by(0); });
  });

  /* ---- 12. Highlighter sweeps over the numbers that matter ---- */
  $$('.job__list strong, .case p strong, .exp__note strong').forEach(s => {
    s.classList.add('hl');
    gsap.fromTo(s, { '--hl': '0%' }, { '--hl': '100%', duration: 0.9, ease: 'power2.out', scrollTrigger: { trigger: s, start: 'top 82%' } });
  });

  /* ---- 13. Footer wordmark fills in and leans away from the pointer ---- */
  const fm = $('.fmark');
  if (fm) {
    const fcs = $$('.bt-c', fm);
    gsap.fromTo(fcs, { '--f': '100%' }, { '--f': '0%', stagger: 0.06, ease: 'none', scrollTrigger: { trigger: fm, start: 'top 95%', end: 'bottom bottom', scrub: 0.6 } });
    gsap.from(fcs, { yPercent: 60, stagger: 0.04, ease: 'none', scrollTrigger: { trigger: fm, start: 'top bottom', end: 'bottom bottom', scrub: 0.6 } });
    if (fine) {
      let raf = 0, px = -1e4, py = -1e4;
      const paint = () => { raf = 0; fcs.forEach(c => { const r = c.getBoundingClientRect(); const d = Math.hypot(r.left + r.width / 2 - px, r.top + r.height / 2 - py); c.style.setProperty('--wg', Math.round(900 - 560 * Math.max(0, 1 - d / 300))); }); };
      fm.addEventListener('pointermove', e => { px = e.clientX; py = e.clientY; raf = raf || requestAnimationFrame(paint); });
      fm.addEventListener('pointerleave', () => { px = py = -1e4; raf = raf || requestAnimationFrame(paint); });
    }
  }

  // pins were made out of page order, so put them back in order before measuring
  ScrollTrigger.sort();
  ScrollTrigger.refresh();

  // big type leans with scroll speed
  const lean = gsap.quickTo($$('.bt-title, .bt-rank__num, .bt-odo, .bt-money__new, .bt-past__end, .bt-news__head'), 'skewY', { duration: 0.5, ease: 'power3' });
  gsap.ticker.add(() => lean(gsap.utils.clamp(-6, 6, vel / -300)));

  addEventListener('load', () => ScrollTrigger.refresh());
  new MutationObserver(() => { ScrollTrigger.sort(); ScrollTrigger.refresh(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
  document.fonts && document.fonts.ready.then(() => ScrollTrigger.refresh());
})();
