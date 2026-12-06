const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
const motionButton = document.querySelector('#motion');
let paused = reduced.matches;
function setMotion() {
  document.body.classList.toggle('paused', paused);
  motionButton.setAttribute('aria-pressed', String(paused));
  const isArabic = document.documentElement.lang === 'ar';
  motionButton.textContent = isArabic ? (paused ? 'تشغيل الحركة' : 'إيقاف الحركة') : (paused ? 'Enable motion' : 'Pause motion');
  motionButton.setAttribute('aria-label', motionButton.textContent);
}
setMotion();
document.addEventListener('languagechange', () => { setMotion(); updateProgress(); });
motionButton.addEventListener('click', () => { paused = !paused; setMotion(); updateProgress(); });
const progress = document.querySelector('.progress');
const line = document.querySelector('.story-line path');
let length = line.getTotalLength();
const character = document.querySelector('.character-motion');
const hero = document.querySelector('.hero');
line.style.strokeDasharray = length;
function updateProgress() {
  const total = document.documentElement.scrollHeight - innerHeight;
  progress.style.width = `${total > 0 ? scrollY / total * 100 : 0}%`;
  const bounds = document.querySelector('.timeline').getBoundingClientRect();
  const fraction = Math.max(0, Math.min(1, (innerHeight * .8 - bounds.top) / bounds.height));
  line.style.strokeDashoffset = paused || reduced.matches ? 0 : length * (1 - fraction);
  const heroProgress = Math.max(0, Math.min(1, -hero.getBoundingClientRect().top / hero.offsetHeight));
  character.style.setProperty('--scroll-tilt', `${paused ? 0 : heroProgress * -3}deg`);
  character.style.setProperty('--scroll-rise', `${paused ? 0 : heroProgress * -24}px`);
  revealPassed();
}
// Fast scrolling can skip the observer; reveal anything already reached.
function revealPassed() {
  document.querySelectorAll('.reveal:not(.visible)').forEach(element => {
    if (element.getBoundingClientRect().top < innerHeight) element.classList.add('visible');
  });
}
let scheduled = false;
addEventListener('scroll', () => { if (!scheduled) { scheduled = true; requestAnimationFrame(() => { updateProgress(); scheduled = false; }); } }, { passive: true });
addEventListener('resize', updateProgress);
updateProgress();
const observer = new IntersectionObserver(entries => { entries.forEach(entry => { if (entry.isIntersecting) { entry.target.classList.add('visible'); observer.unobserve(entry.target); } }); }, { threshold: 0 });
document.querySelectorAll('.chapter,.project,.system-art').forEach(element => { element.classList.add('reveal'); observer.observe(element); });
document.querySelector('#year').textContent = new Date().getFullYear();

// Stop character animations while the introduction is outside the viewport.
const characterVisibility = new IntersectionObserver(([entry]) => {
  character.classList.toggle('offscreen', !entry.isIntersecting);
});
characterVisibility.observe(character);
reduced.addEventListener('change', event => {
  paused = event.matches;
  setMotion();
  updateProgress();
});

// Draw the journey through the actual marker centers in either language.
const timeline = document.querySelector('.timeline');
const storySvg = document.querySelector('.story-line');
function alignStoryLine() {
  const points = [...timeline.querySelectorAll('.doodle')].map(marker => ({
    x: marker.offsetLeft + marker.offsetWidth / 2,
    y: marker.closest('.chapter').offsetTop + marker.offsetTop + marker.offsetHeight / 2
  }));
  storySvg.setAttribute('viewBox', `0 0 ${timeline.clientWidth} ${timeline.clientHeight}`);
  let path = `M ${points[0].x} ${Math.max(0, points[0].y - 30)} L ${points[0].x} ${points[0].y}`;
  points.slice(1).forEach((point, index) => {
    const previous = points[index];
    const bend = index % 2 ? -28 : 28;
    const distance = point.y - previous.y;
    path += ` C ${previous.x + bend} ${previous.y + distance / 3}, ${point.x + bend} ${point.y - distance / 3}, ${point.x} ${point.y}`;
  });
  const last = points[points.length - 1];
  path += ` Q ${last.x - 22} ${last.y + 65}, ${last.x} ${timeline.clientHeight}`;
  line.setAttribute('d', path);
  length = line.getTotalLength();
  line.style.strokeDasharray = length;
  updateProgress();
}
new ResizeObserver(alignStoryLine).observe(timeline);
document.fonts.ready.then(alignStoryLine);
document.addEventListener('languagechange', () => requestAnimationFrame(alignStoryLine));
alignStoryLine();

// A non-interactive hint follows the mouse over scrollable website previews.
const scrollHint = document.createElement('span');
scrollHint.className = 'scroll-hint';
scrollHint.setAttribute('aria-hidden', 'true');
scrollHint.hidden = true;
document.body.append(scrollHint);
function labelScrollHint() {
  scrollHint.textContent = document.documentElement.lang === 'ar' ? 'سكرول ↕' : 'Scroll ↕';
}
function hideScrollHint() { scrollHint.hidden = true; }
labelScrollHint();
document.addEventListener('languagechange', labelScrollHint);
document.querySelectorAll('.inline-project .website-viewport, .gallery-preview').forEach(viewport => {
  viewport.addEventListener('pointermove', event => {
    if (event.pointerType !== 'mouse') return;
    scrollHint.hidden = false;
    scrollHint.style.left = `${Math.max(8, Math.min(event.clientX + 16, innerWidth - scrollHint.offsetWidth - 8))}px`;
    scrollHint.style.top = `${Math.max(8, Math.min(event.clientY + 18, innerHeight - scrollHint.offsetHeight - 8))}px`;
  }, { passive: true });
  viewport.addEventListener('pointerleave', hideScrollHint);
  viewport.addEventListener('pointercancel', hideScrollHint);
});
window.addEventListener('blur', hideScrollHint);
window.addEventListener('scroll', hideScrollHint, { passive: true });


// Pause gallery motion while browsing the scrollable design previews.
const designGallery = document.querySelector('.design-gallery');
const galleryPause = document.querySelector('#gallery-pause');
let galleryPaused = reduced.matches;
let galleryVisible = false;
let galleryInteracting = false;
function galleryLabels() {
  const ar = document.documentElement.lang === 'ar';
  galleryPause.textContent = galleryPaused ? '▶' : 'Ⅱ';
  galleryPause.setAttribute('aria-pressed', String(galleryPaused));
  galleryPause.setAttribute('aria-label', ar ? (galleryPaused ? 'تشغيل حركة الجاليري' : 'إيقاف حركة الجاليري') : (galleryPaused ? 'Play gallery' : 'Pause gallery'));
  document.querySelector('#gallery-prev').textContent = ar ? '→' : '←';
  document.querySelector('#gallery-next').textContent = ar ? '←' : '→';
}
function moveGallery(direction) {
  const rtl = getComputedStyle(designGallery).direction === 'rtl';
  const step = designGallery.firstElementChild.getBoundingClientRect().width + parseFloat(getComputedStyle(designGallery).columnGap);
  const position = Math.abs(designGallery.scrollLeft);
  const maximum = designGallery.scrollWidth - designGallery.clientWidth;
  const target = direction > 0 ? (position >= maximum - 3 ? 0 : Math.min(maximum, position + step)) : (position <= 3 ? maximum : Math.max(0, position - step));
  designGallery.scrollTo({left: target * (rtl ? -1 : 1), behavior: reduced.matches || paused ? 'auto' : 'smooth'});
}
document.querySelector('#gallery-prev').addEventListener('click', () => moveGallery(-1));
document.querySelector('#gallery-next').addEventListener('click', () => moveGallery(1));
galleryPause.addEventListener('click', () => { galleryPaused = !galleryPaused; galleryLabels(); });
designGallery.addEventListener('pointerenter', () => {
  galleryInteracting = true;
  designGallery.scrollTo({left:designGallery.scrollLeft, behavior:'instant'});
});
designGallery.addEventListener('pointerleave', () => { galleryInteracting = false; });
designGallery.addEventListener('touchstart', () => { galleryPaused = true; galleryLabels(); }, {passive:true});
new IntersectionObserver(([entry]) => { galleryVisible = entry.isIntersecting; }, {threshold:.25}).observe(designGallery);
setInterval(() => {
  if (galleryVisible && !galleryPaused && !paused && !reduced.matches && !galleryInteracting && !document.hidden && !(document.querySelector('#web-design').contains(document.activeElement) && document.activeElement.matches(':focus-visible'))) moveGallery(1);
}, 5000);
document.addEventListener('languagechange', () => { galleryLabels(); designGallery.scrollTo({left:0,behavior:'instant'}); });
galleryLabels();

// Show the current section in the navigation.
const navLinks = [...document.querySelectorAll('nav a[href^="#"]')];
const navTargets = navLinks.map(link => document.querySelector(link.getAttribute('href'))).filter(Boolean);
function markCurrentSection() {
  let current = null;
  navTargets.forEach(target => { if (target.getBoundingClientRect().top < innerHeight * .4) current = target; });
  navLinks.forEach(link => {
    if (current && link.getAttribute('href') === '#' + current.id) link.setAttribute('aria-current', 'true');
    else link.removeAttribute('aria-current');
  });
}
addEventListener('scroll', markCurrentSection, { passive: true });
markCurrentSection();

// A second run makes the last certificate flow directly into the first one.
function startCertificateStrip(strip) {
  const run = strip.querySelector('.cert-run');
  const copy = run.cloneNode(true);
  copy.setAttribute('aria-hidden', 'true');
  copy.querySelectorAll('[id]').forEach(card => card.removeAttribute('id'));
  copy.querySelectorAll('a').forEach(link => { link.tabIndex = -1; });
  strip.append(copy);

  let runWidth = 0;
  let visible = false;
  let hovering = false;
  let gesture = null;
  let didDrag = false;
  let settling = false;
  let settleTimer;
  let frame = 0;
  let lastTime = 0;
  let offset = 0;
  let direction = 1;
  const pixelsPerSecond = 32;

  function advance(time) {
    const actual = Math.abs(strip.scrollLeft);
    if (Math.abs(actual - offset) > 1) offset = actual;
    if (lastTime) offset = (offset + Math.min(time - lastTime, 50) * pixelsPerSecond / 1000) % runWidth;
    strip.scrollLeft = direction * offset;
    lastTime = time;
    frame = requestAnimationFrame(advance);
  }

  function sync() {
    cancelAnimationFrame(frame);
    lastTime = 0;
    const looping = !reduced.matches && runWidth > strip.clientWidth;
    strip.classList.toggle('is-looping', looping && !paused);
    if (!looping || paused || !visible || document.hidden || hovering || gesture ||
        settling || strip.matches(':focus-visible') || strip.querySelector(':focus-visible')) return;
    direction = document.documentElement.dir === 'rtl' ? -1 : 1;
    offset = Math.abs(strip.scrollLeft) % runWidth;
    frame = requestAnimationFrame(advance);
  }

  function waitForManualScroll() {
    settling = true;
    clearTimeout(settleTimer);
    settleTimer = setTimeout(() => { settling = false; sync(); }, 220);
    sync();
  }

  new ResizeObserver(() => { runWidth = run.getBoundingClientRect().width; sync(); }).observe(run);
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; sync(); }).observe(strip);
  document.addEventListener('visibilitychange', sync);
  document.addEventListener('languagechange', sync);
  motionButton.addEventListener('click', sync);
  reduced.addEventListener('change', sync);
  strip.addEventListener('focusin', sync);
  strip.addEventListener('focusout', () => queueMicrotask(sync));
  strip.addEventListener('pointerenter', event => { hovering = event.pointerType === 'mouse'; sync(); });
  strip.addEventListener('pointerleave', () => { hovering = false; sync(); });
  strip.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0) return;
    didDrag = false;
    gesture = { id: event.pointerId, x: event.clientX, scroll: strip.scrollLeft };
    strip.classList.toggle('is-grabbing', event.pointerType === 'mouse');
    sync();
  });

  // Leave taps and native touch scrolling alone. Capture a mouse drag only after it moves.
  window.addEventListener('pointermove', event => {
    if (event.pointerId !== gesture?.id || event.pointerType !== 'mouse') return;
    const distance = event.clientX - gesture.x;
    if (!didDrag) {
      if (Math.abs(distance) < 5) return;
      didDrag = true;
      strip.setPointerCapture(event.pointerId);
    }
    const target = gesture.scroll - distance;
    if (runWidth > strip.clientWidth && !reduced.matches) {
      const sign = document.documentElement.dir === 'rtl' ? -1 : 1;
      const position = ((sign * target) % runWidth + runWidth) % runWidth;
      strip.scrollLeft = sign * position;
    } else {
      strip.scrollLeft = target;
    }
  });

  function release(event) {
    if (!gesture || (event.type !== 'blur' && event.pointerId !== gesture.id)) return;
    const id = gesture.id;
    gesture = null;
    if (strip.hasPointerCapture(id)) strip.releasePointerCapture(id);
    strip.classList.remove('is-grabbing');
    waitForManualScroll();
  }
  window.addEventListener('pointerup', release);
  window.addEventListener('pointercancel', release);
  window.addEventListener('blur', release);
  strip.addEventListener('lostpointercapture', release);
  strip.addEventListener('dragstart', event => event.preventDefault());
  strip.addEventListener('click', event => {
    if (!didDrag || event.detail === 0) return;
    event.preventDefault();
    event.stopPropagation();
    didDrag = false;
  }, true);
  strip.addEventListener('wheel', waitForManualScroll, {passive: true});
  strip.addEventListener('scroll', () => { if (settling) waitForManualScroll(); }, {passive: true});
}

startCertificateStrip(document.querySelector('.cert-strip'));
