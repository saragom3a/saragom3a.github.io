// Premium motion layer: smooth scroll (Lenis) + scroll-driven reveals (GSAP ScrollTrigger).
// Text is never split into letters, so language.js can still swap whole text nodes.
// Everything is skipped for reduced motion, and torn down when "Pause motion" is pressed.
(() => {
  if (!window.gsap || !window.ScrollTrigger) return;
  gsap.registerPlugin(ScrollTrigger);

  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const fine = matchMedia('(pointer: fine)');
  const isPaused = () => reduced.matches || document.body.classList.contains('paused');
  let lenis = null;
  let ctx = null;
  const magnets = [];

  // Nested scroll areas must keep their native wheel scrolling.
  document.querySelectorAll('.website-viewport, .design-gallery, .gallery-preview, dialog').forEach(el => el.setAttribute('data-lenis-prevent', ''));

  function startSmoothScroll() {
    if (!window.Lenis) return;
    document.documentElement.classList.add('lenis');
    lenis = new Lenis({ duration: 1.15, easing: t => 1 - Math.pow(1 - t, 4), anchors: { offset: -85 } });
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add(raf);
    gsap.ticker.lagSmoothing(0);
  }
  function raf(time) { lenis && lenis.raf(time * 1000); }

  // Draw an SVG's strokes from 0 to full length.
  function prepDraw(shapes) {
    shapes.forEach(shape => {
      if (!shape.getTotalLength) return;
      const length = shape.getTotalLength();
      gsap.set(shape, { strokeDasharray: length, strokeDashoffset: length });
    });
  }

  function build() {
    ctx = gsap.context(() => {
      const ease = 'power3.out';

      // HERO — choreographed entrance
      const hero = gsap.timeline({ defaults: { ease, duration: 1 } });
      hero.from('.hero .eyebrow', { y: 16, opacity: 0, duration: .7 })
        .from('.hero h1 > span, .hero h1 > em', { yPercent: 60, opacity: 0, clipPath: 'inset(0 0 100% 0)', stagger: .14 }, '-=.35')
        .from('.hero .intro', { y: 20, opacity: 0 }, '-=.6')
        .from('.hero-copy .button, .hero-copy .text-link', { y: 16, opacity: 0, stagger: .08 }, '-=.7')
        .from('.character-art', { opacity: 0, scale: .96, y: 30, duration: 1.4 }, .15)
        .from('.tool-badge', { opacity: 0, scale: .6, y: 18, stagger: .12, ease: 'back.out(2)' }, '-=.8')
        .from('.hero-bottom > *', { opacity: 0, y: 10, stagger: .08, duration: .6 }, '-=.6');

      // Section eyebrows + handnotes
      gsap.utils.toArray('section:not(.hero) .section-top, section:not(.hero) > .eyebrow').forEach(el => {
        gsap.from(el, { opacity: 0, y: 14, duration: .8, ease, scrollTrigger: { trigger: el, start: 'top 88%' } });
      });

      // Big headings rise out of a mask
      gsap.utils.toArray('section:not(.hero) h2').forEach(h2 => {
        gsap.from(h2, { yPercent: 35, opacity: 0, clipPath: 'inset(0 0 100% 0)', duration: 1.1, ease: 'power4.out', scrollTrigger: { trigger: h2, start: 'top 85%' } });
      });

      // 03 — Work I can't screenshot
      gsap.utils.toArray('.pw-card').forEach(card => {
        const tl = gsap.timeline({ scrollTrigger: { trigger: card, start: 'top 80%' }, defaults: { ease } });
        const strokes = card.querySelectorAll('.pw-visual svg .ink > *, .pw-visual svg .accent > *');
        prepDraw(strokes);
        tl.from(card, { y: 60, opacity: 0, duration: .9 })
          .to(strokes, { strokeDashoffset: 0, duration: 1.2, stagger: .05, ease: 'power2.inOut' }, '-=.4')
          .from(card.querySelectorAll('.pattern'), { y: 24, opacity: 0, stagger: .12, duration: .6 }, '<')
          .from(card.querySelectorAll('.pw-steps li'), { x: document.dir === 'rtl' ? 30 : -30, opacity: 0, stagger: .15, duration: .6 }, '<')
          .from(card.querySelectorAll('.pw-body dt, .pw-body dd, .pw-split > div'), { y: 12, opacity: 0, stagger: .04, duration: .5 }, '-=1')
          .from(card.querySelectorAll('.nda-stamp'), { scale: 2.4, opacity: 0, rotate: -40, duration: .5, ease: 'back.out(3)' }, '-=.3');
      });
      gsap.from('.pw-cta > *', { y: 20, opacity: 0, stagger: .1, duration: .7, ease, scrollTrigger: { trigger: '.pw-cta', start: 'top 88%' } });

      // How I think
      gsap.from('.tags span', { opacity: 0, y: 12, stagger: .05, duration: .5, ease, scrollTrigger: { trigger: '.tags', start: 'top 90%' } });

      // Contact — the big question scales in, the email underline draws
      gsap.from('.contact .email', { opacity: 0, y: 24, duration: .9, ease, scrollTrigger: { trigger: '.contact .email', start: 'top 92%' } });

      // Subtle parallax on case-study covers
      gsap.utils.toArray('.mockup img').forEach(img => {
        if (img.closest('.website-viewport')) return; // these scroll internally
        gsap.fromTo(img, { yPercent: -4 }, { yPercent: 4, ease: 'none', scrollTrigger: { trigger: img.closest('.mockup'), scrub: true } });
      });
    });

    // Magnetic primary buttons (mouse only)
    if (fine.matches) {
      document.querySelectorAll('.button, .round-arrow').forEach(btn => {
        const x = gsap.quickTo(btn, 'x', { duration: .4, ease: 'power3' });
        const y = gsap.quickTo(btn, 'y', { duration: .4, ease: 'power3' });
        const move = e => { const r = btn.getBoundingClientRect(); x((e.clientX - r.left - r.width / 2) * .25); y((e.clientY - r.top - r.height / 2) * .35); };
        const leave = () => { x(0); y(0); };
        btn.addEventListener('pointermove', move);
        btn.addEventListener('pointerleave', leave);
        magnets.push({ btn, move, leave });
      });
    }
  }

  function start() {
    if (ctx || isPaused()) return;
    startSmoothScroll();
    build();
    document.fonts && document.fonts.ready.then(() => ScrollTrigger.refresh());
  }
  function stop() {
    if (ctx) { ctx.revert(); ctx = null; }
    if (lenis) { gsap.ticker.remove(raf); lenis.destroy(); lenis = null; document.documentElement.classList.remove('lenis'); }
    magnets.splice(0).forEach(({ btn, move, leave }) => { btn.removeEventListener('pointermove', move); btn.removeEventListener('pointerleave', leave); gsap.set(btn, { clearProps: 'transform' }); });
  }
  const sync = () => (isPaused() ? stop() : start());

  document.querySelector('#motion')?.addEventListener('click', () => requestAnimationFrame(sync));
  reduced.addEventListener('change', sync);
  // Text and direction change with the language; re-measure everything.
  document.addEventListener('languagechange', () => requestAnimationFrame(() => ScrollTrigger.refresh()));
  sync();
})();
