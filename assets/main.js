/* Pratyush Sharma portfolio interactions */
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
      .map(w => w === '|' ? '<br />' : `<span class="w">${w}</span>`).join(' ');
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
  const words = ['SEO pages', 'A+ listings', 'push hooks', 'Reel scripts', 'product pages', 'WhatsApp campaigns'];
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

  /* ---------- Contact form → email or WhatsApp ---------- */
  const form = $('#contactForm');
  form.addEventListener('submit', e => {
    e.preventDefault();
    const via = (e.submitter && e.submitter.value) || 'email';
    const name = $('#fname').value.trim();
    const email = $('#femail').value.trim();
    const msg = $('#fmsg').value.trim();
    const body = `Hello Pratyush,\n\n${msg}\n\nRegards,\n${name} (${email})`;
    if (via === 'whatsapp') {
      window.open(`https://wa.me/919599071825?text=${encodeURIComponent(body)}`, '_blank', 'noopener');
    } else {
      location.href = `mailto:pratyushsharma1209@gmail.com?subject=${encodeURIComponent(`Brief from ${name}`)}&body=${encodeURIComponent(body)}`;
    }
    const btn = via === 'whatsapp' ? $('#sendWa span') : $('#sendEmail span');
    const old = btn.textContent;
    btn.textContent = via === 'whatsapp' ? 'Opening WhatsApp ✓' : 'Opening email ✓';
    setTimeout(() => { btn.textContent = old; }, 2600);
  });

  /* ---------- Case study modal ---------- */
  const CASES = {
    seo: {
      kicker: 'Cura · SEO',
      title: 'Page three to top five on Google',
      rows: [
        ['The brief', "Cura's website sat at #23 on Google search, too low for people to find the brand when they searched for Ayurvedic wellness products."],
        ['What I did', 'Took ownership of SEO end to end: keyword research, on-page optimization, and steady updates to website and product page copy, written for readers first and search engines second.'],
        ['The result', 'The site climbed from #23 to #4 on Google search.'],
      ],
      chips: ['Keyword research', 'On-page SEO', 'Website copy', 'Product pages'],
    },
    health: {
      kicker: 'Cura · Product launch',
      title: 'Health+: from brief to launch',
      rows: [
        ['The brief', "Launch Cura's Health+ product range with one consistent voice across every place a customer would meet it."],
        ['What I did', 'Wrote all of it end to end: product copy, website pages, Amazon A+ content and video scripts.'],
        ['Why it matters', 'One writer across the whole range meant the story on the website, the Amazon listing and the videos stayed the same story.'],
      ],
      chips: ['Amazon A+ content', 'Product copy', 'Website pages', 'Video scripts'],
    },
    crm: {
      kicker: 'Horocosmo · CRM',
      title: '1M+ screens, written like a nudge',
      rows: [
        ['The brief', 'Keep users of Horocosmo and Astro Arun Pandit coming back, across WhatsApp, SMS and push.'],
        ['What I did', 'Wrote and edited audience-specific campaign copy, owned push copy for 300K+ users, and coordinated scheduling and segmentation to improve open and click-through rates.'],
        ['The result', 'Campaigns reached 1M+ customer touchpoints, and lifecycle content helped grow monthly recharge revenue from about ₹1.5 to 2 lakh to nearly ₹3 lakh.'],
      ],
      chips: ['CleverTap', 'Netcore', 'Branch', 'Segmentation'],
    },
    raidex: {
      kicker: 'RaideX · Founder',
      title: 'RaideX: my own self drive marketplace',
      rows: [
        ['The idea', 'Renting a car usually means rental counter queues and worn out fleet cars. RaideX lets local hosts list their own cars, bikes and EVs, and lets people drive them.'],
        ['What I\'m building', 'A marketplace where every listing is reviewed before it goes live, the full price shows before you pay, and photos are taken at every handover. The first planned cities are Delhi NCR, Bengaluru, Mumbai, Pune and Jaipur.'],
        ['Where it stands', 'Early access. The website is live at raidex.in and the app is coming soon.'],
      ],
      chips: ['Founder', 'Marketplace', 'Brand voice', 'Website copy'],
    },
  };
  const modal = $('#caseModal');
  const esc = t => t.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  $$('button.case__open').forEach(btn => btn.addEventListener('click', () => {
    const c = CASES[btn.dataset.case];
    $('#caseKicker').textContent = c.kicker;
    $('#caseTitle').textContent = c.title;
    $('#caseBody').innerHTML =
      c.rows.map(([h, t]) => `<div class="modal__row"><h4>${esc(h)}</h4><p>${esc(t)}</p></div>`).join('') +
      `<ul class="chips">${c.chips.map(x => `<li>${esc(x)}</li>`).join('')}</ul>`;
    modal.showModal();
    lenis && lenis.stop();
  }));
  modal.addEventListener('click', e => { if (e.target === modal || e.target.closest('[data-close]')) modal.close(); });
  modal.addEventListener('close', () => { lenis && lenis.start(); });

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

  // Smooth scroll on desktop pointers only. Native on touch keeps it fast.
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
      lenis.scrollTo(target, { offset: id === '#top' ? 0 : -20, duration: 1.1 });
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
  $$('.case.reveal').forEach(c => c.classList.toggle('reveal', false));
  ScrollTrigger.batch('.reveal', {
    start: 'top 96%',
    once: true,
    onEnter: els => gsap.to(els, { opacity: 1, y: 0, duration: 0.7, stagger: 0.05, ease: 'power3.out', overwrite: true }),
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

  /* ---------- About: career arc ---------- */
  if ($('.arc')) {
    gsap.from('#arcFill', { scaleY: 0, ease: 'none', scrollTrigger: { trigger: '.arc', start: 'top 70%', end: 'bottom 65%', scrub: 0.3 } });
  }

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

  /* =========================================================
     Writer's desk motion
     ========================================================= */
  const fine = matchMedia('(pointer: fine)').matches;

  // Case cards are laid down like pages on a desk as they scroll in
  $$('.case').forEach(card => {
    gsap.fromTo(card,
      { rotationX: 62, y: 120, z: -80, opacity: 0, transformOrigin: '50% 100%' },
      { rotationX: 0, y: 0, z: 0, opacity: 1, ease: 'power2.out', immediateRender: true,
        scrollTrigger: { trigger: card, start: 'top 100%', end: 'top 64%', scrub: 0.6 } });
    if (fine) {
      const ry = gsap.quickTo(card, 'rotationY', { duration: 0.7, ease: 'power3' });
      card.addEventListener('pointermove', e => {
        const r = card.getBoundingClientRect();
        ry(((e.clientX - r.left) / r.width - 0.5) * 7);
      });
      card.addEventListener('pointerleave', () => ry(0));
    }
  });

  // A hand drawn redline under the last accent word of each heading
  $$('.h2 em').forEach(em => {
    const parts = em.textContent.trim().split(' ');
    const lastWord = parts.pop();
    em.innerHTML = (parts.length ? parts.join(' ') + ' ' : '') +
      `<span class="redline">${lastWord}<svg viewBox="0 0 100 10" preserveAspectRatio="none" aria-hidden="true"><path pathLength="1" d="M1,6.5 C18,2.5 36,8.5 55,5 S86,2.5 99,5.5" /></svg></span>`;
    const path = $('path', em);
    gsap.set(path, { strokeDasharray: 1, strokeDashoffset: 1 });
    gsap.to(path, { strokeDashoffset: 0, ease: 'none', scrollTrigger: { trigger: em, start: 'top 88%', end: 'top 58%', scrub: 0.4 } });
  });

  // Section labels type themselves out, caret and all
  $$('.section .eyebrow').forEach(el => {
    const full = el.textContent.trim();
    el.textContent = '';
    el.classList.add('typed');
    ScrollTrigger.create({
      trigger: el.parentElement, start: 'top 88%', once: true,
      onEnter: () => {
        let i = 0;
        const tick = () => {
          el.textContent = full.slice(0, ++i);
          if (i < full.length) setTimeout(tick, 34 + Math.random() * 46);
          else el.classList.add('done');
        };
        tick();
      },
    });
  });

  // Dates land like an ink stamp
  $$('.job__date, .arc__when').forEach(d => {
    gsap.fromTo(d, { scale: 1.7, rotation: -9, opacity: 0, transformOrigin: d.classList.contains('arc__when') ? '100% 50%' : '0% 50%' },
      { scale: 1, rotation: 0, opacity: 1, duration: 0.55, ease: 'back.out(2.4)',
        scrollTrigger: { trigger: d, start: 'top 90%', once: true } });
  });

  // The marquee leans with your scroll speed
  const mqSpans = $$('.marquee span, .marquee b');
  if (mqSpans.length) {
    const skew = gsap.quickTo(mqSpans, 'skewX', { duration: 0.5, ease: 'power3' });
    let settle;
    ScrollTrigger.create({
      onUpdate: self => {
        skew(gsap.utils.clamp(-14, 14, self.getVelocity() / -260));
        clearTimeout(settle); settle = setTimeout(() => skew(0), 120);
      },
    });
  }

  addEventListener('load', () => ScrollTrigger.refresh());
})();
