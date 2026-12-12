/* Pratyush Sharma — portfolio interactions */
(() => {
  'use strict';

  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const root = document.documentElement;
  const animate = root.classList.contains('js') && window.gsap && window.ScrollTrigger;
  window.__ready = true;
  if (!animate) root.classList.remove('js');

  $('#year').textContent = new Date().getFullYear();

  /* ---------- About: split statement into words ---------- */
  const statement = $('#statement');
  if (statement) {
    statement.innerHTML = statement.textContent.trim().split(/\s+/)
      .map(w => `<span class="w">${w}</span>`).join(' ');
  }

  /* ---------- Mobile menu ---------- */
  const burger = $('#burger');
  const menu = $('#menu');
  const setMenu = open => {
    burger.setAttribute('aria-expanded', String(open));
    burger.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    menu.classList.toggle('is-open', open);
    menu.setAttribute('aria-hidden', String(!open));
    document.body.style.overflow = open ? 'hidden' : '';
    lenis && (open ? lenis.stop() : lenis.start());
  };
  burger.addEventListener('click', () => setMenu(burger.getAttribute('aria-expanded') !== 'true'));
  $$('a', menu).forEach(a => a.addEventListener('click', () => setMenu(false)));
  document.addEventListener('keydown', e => { if (e.key === 'Escape') setMenu(false); });

  /* ---------- Rotating word in hero ---------- */
  const words = ['website copy', 'Amazon A+ content', 'Reel scripts', 'push notifications', 'SEO blogs', 'WhatsApp campaigns'];
  const rot = $('#rotator');
  let wi = 0;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (rot && !reduce) {
    setInterval(() => {
      wi = (wi + 1) % words.length;
      if (animate) {
        gsap.to(rot, { yPercent: -60, opacity: 0, duration: .3, ease: 'power2.in', onComplete: () => {
          rot.textContent = words[wi];
          gsap.fromTo(rot, { yPercent: 60, opacity: 0 }, { yPercent: 0, opacity: 1, duration: .45, ease: 'power3.out' });
        } });
      } else {
        rot.textContent = words[wi];
      }
    }, 2400);
  }

  /* ---------- Copy email ---------- */
  const mail = $('#copyEmail');
  const mailLabel = $('#mailLabel');
  mail.addEventListener('click', async () => {
    const email = mail.dataset.email;
    try {
      await navigator.clipboard.writeText(email);
      mail.classList.add('copied');
      mailLabel.textContent = 'Copied ✓';
    } catch {
      location.href = `mailto:${email}`;
    }
    setTimeout(() => { mail.classList.remove('copied'); mailLabel.textContent = 'Click to copy email'; }, 2200);
  });

  /* ---------- Contact form → WhatsApp ---------- */
  const form = $('#contactForm');
  form.addEventListener('submit', e => {
    e.preventDefault();
    const name = $('#fname').value.trim();
    const email = $('#femail').value.trim();
    const msg = $('#fmsg').value.trim();
    const text = encodeURIComponent(`Hello Pratyush,\n\nName: ${name}\nEmail: ${email}\n\n${msg}`);
    window.open(`https://wa.me/919599071825?text=${text}`, '_blank', 'noopener');
    const label = $('#sendBtn span');
    label.textContent = 'Opening WhatsApp ✓';
    setTimeout(() => { label.textContent = 'Send via WhatsApp'; form.reset(); }, 2600);
  });

  /* ---------- Spotlight on case cards ---------- */
  $$('.case').forEach(card => {
    card.addEventListener('pointermove', e => {
      const r = card.getBoundingClientRect();
      card.style.setProperty('--mx', `${e.clientX - r.left}px`);
      card.style.setProperty('--my', `${e.clientY - r.top}px`);
    });
  });

  /* ---------- Nav: hide on scroll down, active link ---------- */
  const nav = $('#nav');
  let lastY = scrollY;
  const onScroll = () => {
    const y = scrollY;
    nav.classList.toggle('is-hidden', y > 300 && y > lastY && !menu.classList.contains('is-open'));
    lastY = y;
  };
  addEventListener('scroll', onScroll, { passive: true });

  const links = $$('.nav__links a');
  const io = new IntersectionObserver(entries => {
    entries.forEach(en => {
      if (!en.isIntersecting) return;
      links.forEach(l => l.classList.toggle('is-active', l.getAttribute('href') === `#${en.target.id}`));
    });
  }, { rootMargin: '-45% 0px -50% 0px' });
  $$('main section[id]').forEach(s => io.observe(s));

  let lenis = null;

  if (!animate) {
    $$('.about__statement .w').forEach(w => w.classList.add('on'));
    $('#rankNum').textContent = '4';
    return;
  }

  /* =========================================================
     Motion (GSAP + ScrollTrigger + Lenis)
     ========================================================= */
  gsap.registerPlugin(ScrollTrigger);

  // Smooth scroll on desktop pointers only — native on touch keeps it fast.
  if (window.Lenis && matchMedia('(pointer: fine)').matches) {
    lenis = new Lenis({ lerp: 0.11, wheelMultiplier: 1 });
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add(t => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
    $$('a[href^="#"]').forEach(a => a.addEventListener('click', e => {
      const id = a.getAttribute('href');
      const target = id === '#top' ? 0 : $(id);
      if (target === null) return;
      e.preventDefault();
      lenis.scrollTo(target, { offset: id === '#top' ? 0 : -20, duration: 1.4 });
    }));
  }

  // Scroll progress bar
  gsap.to('#progressBar', { scaleX: 1, ease: 'none', scrollTrigger: { start: 0, end: 'max', scrub: 0.2 } });

  /* ---------- Hero intro ---------- */
  const intro = gsap.timeline({ defaults: { ease: 'expo.out' }, delay: 0.1 });
  intro
    .to('.hero__title .word', { y: 0, duration: 1.3, stagger: 0.07 })
    .to('.hero__visual .photo', { clipPath: 'inset(0% 0 0 0 round 240px 240px 22px 22px)', duration: 1.5, ease: 'expo.inOut' }, 0)
    .from('.photo img', { scale: 1.35, duration: 1.8 }, 0.2)
    .to('[data-hero]', { opacity: 1, y: 0, duration: 1, stagger: 0.1 }, 0.35)
    .to('.float', { opacity: 1, duration: 0.8, stagger: 0.15 }, 0.9)
    .from('.float', { y: 30, scale: 0.9, duration: 1, stagger: 0.15, ease: 'back.out(1.6)' }, 0.9)
    .add(() => {
      // Google rank climbing #23 → #4
      const n = { v: 23 };
      gsap.to(n, { v: 4, duration: 2.2, ease: 'power3.inOut', onUpdate: () => { $('#rankNum').textContent = Math.round(n.v); } });
    }, 1.2);

  // Gentle idle float on the cards
  $$('.float').forEach((el, i) => {
    gsap.to(el, { y: i % 2 ? 10 : -10, duration: 2.6 + i * 0.4, repeat: -1, yoyo: true, ease: 'sine.inOut', delay: 2 });
  });

  // Mouse parallax on hero visual (desktop)
  if (matchMedia('(pointer: fine)').matches) {
    const visual = $('.hero__visual');
    const qx = $$('.float').map(el => gsap.quickTo(el, 'x', { duration: 0.8, ease: 'power3' }));
    const px = gsap.quickTo('.photo img', 'x', { duration: 1, ease: 'power3' });
    const py = gsap.quickTo('.photo img', 'y', { duration: 1, ease: 'power3' });
    $('.hero').addEventListener('pointermove', e => {
      const r = visual.getBoundingClientRect();
      const dx = (e.clientX - (r.left + r.width / 2)) / innerWidth;
      const dy = (e.clientY - (r.top + r.height / 2)) / innerHeight;
      qx.forEach((q, i) => q(dx * (24 + i * 16)));
      px(dx * -14); py(dy * -14);
    });
  }

  // Hero scroll-out
  gsap.to('.hero__copy', { yPercent: -18, opacity: 0.2, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });
  gsap.to('.hero__visual', { yPercent: 12, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });

  /* ---------- Generic reveals ---------- */
  ScrollTrigger.batch('.reveal', {
    start: 'top 88%',
    once: true,
    onEnter: els => gsap.to(els, { opacity: 1, y: 0, duration: 1.1, stagger: 0.08, ease: 'expo.out', overwrite: true }),
  });

  /* ---------- About statement: words light up as you scroll ---------- */
  const ws = $$('.about__statement .w');
  ScrollTrigger.create({
    trigger: statement,
    start: 'top 80%',
    end: 'bottom 45%',
    scrub: true,
    onUpdate: self => {
      const lit = Math.round(self.progress * ws.length);
      ws.forEach((w, i) => w.classList.toggle('on', i < lit));
    },
  });

  /* ---------- Stat counters ---------- */
  $$('[data-count]').forEach(el => {
    const end = +el.dataset.count;
    const start = end === 4 ? 23 : 0;
    const o = { v: start };
    el.textContent = start;
    gsap.to(o, {
      v: end, duration: 1.8, ease: 'power3.out',
      scrollTrigger: { trigger: el, start: 'top 90%', once: true },
      onUpdate: () => { el.textContent = Math.round(o.v); },
    });
  });

  /* ---------- Timeline line draws with scroll ---------- */
  gsap.to('#timelineFill', {
    scaleY: 1, ease: 'none',
    scrollTrigger: { trigger: '.timeline', start: 'top 70%', end: 'bottom 70%', scrub: 0.3 },
  });

  /* ---------- SEO climb chart ---------- */
  if ($('.climb')) {
    gsap.set('.climb__chart', { clipPath: 'inset(-20px 100% -20px -20px)' });
    gsap.set('.climb__end', { opacity: 0, y: 12 });
    gsap.timeline({ scrollTrigger: { trigger: '.climb', start: 'top 80%', once: true } })
      .to('.climb__chart', { clipPath: 'inset(-20px -20px -20px -20px)', duration: 1.8, ease: 'power2.inOut' })
      .to('.climb__end', { opacity: 1, y: 0, duration: 0.7, ease: 'back.out(2)' }, 1.4);
  }

  /* ---------- Contact title ---------- */
  gsap.to('.contact__title .word', {
    y: 0, duration: 1.2, stagger: 0.08, ease: 'expo.out',
    scrollTrigger: { trigger: '.contact__title', start: 'top 85%', once: true },
  });

  addEventListener('load', () => ScrollTrigger.refresh());
})();
