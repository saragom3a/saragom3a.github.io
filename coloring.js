// Colouring-book hero: pick a colour from the palette beside the drawing, then hover over
// a shape to fill it, or click / tap it to repaint. "Surprise me" cycles colours. The lines stay on top because
// the colour layer is multiplied over the white paper of the drawing.
(() => {
  const art = document.querySelector('.character-art');
  const img = art && art.querySelector('img');
  if (!art || !img) return;

  const palette = [
    { hex: '#ffd400', en: 'Yellow', ar: 'أصفر' },
    { hex: '#c9b8ef', en: 'Lilac', ar: 'بنفسجي فاتح' },
    { hex: '#9fdcc0', en: 'Mint', ar: 'نعناعي' },
    { hex: '#ffb8a3', en: 'Peach', ar: 'خوخي' },
    { hex: '#a9cdf5', en: 'Sky blue', ar: 'سماوي' },
    { hex: '#f7a8c8', en: 'Pink', ar: 'وردي' },
    { hex: '#b9e3a0', en: 'Leaf green', ar: 'أخضر فاتح' },
  ];
  const text = {
    en: { title: 'Colour me in!', hint: 'Pick a colour, then hover over or tap the drawing.', surprise: 'Surprise me: a new colour every time', reset: 'Clear the colours', group: 'Colouring palette' },
    ar: { title: 'لوّنّي!', hint: 'اختار لون، وعدّي بالماوس على الرسمة أو المسها.', surprise: 'فاجئني: لون جديد كل مرة', reset: 'امسح الألوان', group: 'ألوان التلوين' },
  };
  let chosen = null;     // null = surprise me
  let totalArea = 0, celebrated = false;
  const DONE = .85;      // share of the drawing that counts as "finished colouring"
  const WALL = 200;      // pixels darker than this are lines
  const SPREAD = 260;    // ms for a fill to spread across its shape
  // Skin always gets a skin tone. Points are in the drawing's own pixels
  // (1300 × 867): forehead, cheeks, chin, the hand on the cheek with its wrist (where the
  // watch sits) and the writing hand.
  const SKIN = '#f3c7a1';
  const LEAF = '#a8d98f';
  const skinPoints = [[520, 225], [470, 300], [450, 345], [500, 380], [545, 300], [565, 360], [610, 375], [618, 392], [420, 735], [445, 770], [380, 770]];
  const skin = new Set();
  // Below the watch the forearm is dressed: it always shares one colour with its rolled
  // cuff, so it reads as a long sleeve rather than a bare arm.
  const sleevePoints = [[615, 560], [630, 520], [622, 600], [600, 660], [645, 650], [575, 640]];
  const sleeve = new Set();
  // The whites of the eyes always stay white.
  const eyeBoxes = [[455, 296, 518, 320], [538, 283, 590, 306]];
  // The laptop's outline in the drawing (1300 × 867). Shapes hidden behind it are not part of the game.
  const LAPTOP = [[691, 481], [930, 535], [948, 790], [731, 866], [496, 814], [706, 732]];
  const inLaptop = (x, y) => {
    let inside = false;
    for (let i = 0, j = LAPTOP.length - 1; i < LAPTOP.length; j = i++) {
      const [xi, yi] = LAPTOP[i], [xj, yj] = LAPTOP[j];
      if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside;
    }
    return inside;
  };
  let next = 0;
  let labels, regions, width, height, canvas, ctx, resetButton, paletteBox;

  const painted = new Map();

  function setup() {
    width = img.naturalWidth;
    height = img.naturalHeight;
    const source = document.createElement('canvas');
    source.width = width;
    source.height = height;
    const sctx = source.getContext('2d', { willReadFrequently: true });
    sctx.drawImage(img, 0, 0);
    let pixels;
    try { pixels = sctx.getImageData(0, 0, width, height).data; } catch { return; }

    // Label every enclosed white area of the drawing (4-connected flood fill).
    labels = new Int32Array(width * height);
    regions = [null];
    const open = new Uint8Array(width * height);
    for (let i = 0, p = 0; i < open.length; i++, p += 4) {
      const lum = pixels[p] * .3 + pixels[p + 1] * .59 + pixels[p + 2] * .11;
      // Transparent paper and light pixels are paintable; solid dark pixels are lines.
      open[i] = pixels[p + 3] < 100 || lum >= WALL ? 1 : 0;
    }
    const stack = new Int32Array(width * height);
    for (let start = 0; start < open.length; start++) {
      if (!open[start] || labels[start]) continue;
      const id = regions.length;
      let top = 0, size = 0, edge = false;
      let minX = width, minY = height, maxX = 0, maxY = 0;
      stack[top++] = start;
      labels[start] = id;
      while (top) {
        const i = stack[--top];
        const x = i % width, y = (i / width) | 0;
        size++;
        if (x < minX) minX = x; if (x > maxX) maxX = x;
        if (y < minY) minY = y; if (y > maxY) maxY = y;
        if (x === 0 || y === 0 || x === width - 1 || y === height - 1) edge = true;
        if (x > 0 && open[i - 1] && !labels[i - 1]) { labels[i - 1] = id; stack[top++] = i - 1; }
        if (x < width - 1 && open[i + 1] && !labels[i + 1]) { labels[i + 1] = id; stack[top++] = i + 1; }
        if (y > 0 && open[i - width] && !labels[i - width]) { labels[i - width] = id; stack[top++] = i - width; }
        if (y < height - 1 && open[i + width] && !labels[i + width]) { labels[i + width] = id; stack[top++] = i + width; }
      }
      // The paper around the drawing and tiny specks are not colourable.
      const inEye = eyeBoxes.some(([x0, y0, x1, y1]) => minX >= x0 && minY >= y0 && maxX <= x1 && maxY <= y1)
        || (inLaptop(minX, minY) && inLaptop(maxX, minY) && inLaptop(minX, maxY) && inLaptop(maxX, maxY));
      const usable = !edge && !inEye && size > 40 && size < width * height * .2;
      regions.push(usable ? { minX, minY, maxX, maxY, size } : null);
      if (usable) totalArea += size;
    }

    for (const [x, y] of skinPoints) {
      const hit = findRegion(x, y);
      if (hit) skin.add(hit.id);
    }
    for (const [x, y] of sleevePoints) {
      const hit = findRegion(x, y);
      if (hit && !skin.has(hit.id)) sleeve.add(hit.id);
    }

    canvas = document.createElement('canvas');
    canvas.className = 'coloring-layer';
    canvas.width = width;
    canvas.height = height;
    canvas.setAttribute('aria-hidden', 'true');
    ctx = canvas.getContext('2d');
    img.after(canvas);
    const stage = art.closest('.character-motion') || art;
    stage.classList.add('is-colorable');

    buildPalette(stage);

    // The badges around the drawing sit on top of it, so listen on the whole stage.
    // Hovering fills an empty shape; a click or tap repaints it.
    const laptop = art.querySelector('.scene-laptop');
    const overLaptop = event => {
      if (!laptop) return false;
      const r = laptop.getBoundingClientRect();
      return inLaptop((event.clientX - r.left) / r.width * 1300, (event.clientY - r.top) / r.height * 867);
    };
    const onBadge = event => event.target.closest('.tool-badge, .coloring-palette, a, button');

    // The coffee cup: the badge layer sits above it, so hit-test its box from the stage.
    const cup = art.querySelector('.coffee-cup');
    const overCup = event => {
      if (!cup) return false;
      const r = cup.getBoundingClientRect();
      return event.clientX >= r.left && event.clientX <= r.right && event.clientY >= r.top + r.height * .3 && event.clientY <= r.bottom;
    };
    const paintCup = repaint => {
      const body = cup.querySelector('.cup-body');
      if (!repaint && body.dataset.painted) return;
      body.style.fill = chosen || palette[next++ % palette.length].hex;
      body.dataset.painted = '1';
      resetButton.disabled = false;
    };

    // Drawn parts of the scene (laptop, plant, frame) can be coloured too.
    // Leaves are always green; the flower's petals and the laptop's body share one colour.
    const groups = new Set(['flower', 'laptop']);
    const scenePart = event => document.elementsFromPoint(event.clientX, event.clientY).find(node => node.dataset && node.dataset.paint);
    const paintPart = (part, repaint) => {
      if (!repaint && part.dataset.painted) return;
      const color = part.dataset.paint === 'leaf' ? LEAF : chosen || palette[next++ % palette.length].hex;
      if (part.dataset.painted === color) return;
      const group = groups.has(part.dataset.paint) ? art.querySelectorAll(`[data-paint="${part.dataset.paint}"]`) : [part];
      group.forEach(node => { node.style.fill = color; node.dataset.painted = color; });
      resetButton.disabled = false;
    };

    const paint = (event, repaint) => {
      if (onBadge(event)) return;
      if (overCup(event)) { paintCup(repaint); return; }
      const part = scenePart(event);
      if (part) { paintPart(part, repaint); return; }
      // Parts of the drawing hidden behind the laptop are not painted.
      if (!overLaptop(event)) paintAt(event, repaint);
    };
    stage.addEventListener('pointermove', event => { if (event.pointerType === 'mouse') paint(event, false); });
    stage.addEventListener('pointerdown', event => paint(event, true));
  }

  function regionAt(event) {
    const box = img.getBoundingClientRect();
    const x = Math.floor((event.clientX - box.left) / box.width * width);
    const y = Math.floor((event.clientY - box.top) / box.height * height);
    return findRegion(x, y);
  }

  function findRegion(x, y) {
    if (x < 0 || y < 0 || x >= width || y >= height) return null;
    // Allow the pointer to sit on a line: look a few pixels around it.
    for (let r = 0; r <= 6; r += 2) {
      for (const [dx, dy] of [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]]) {
        const px = x + dx, py = y + dy;
        if (px < 0 || py < 0 || px >= width || py >= height) continue;
        const id = labels[py * width + px];
        if (id && regions[id]) return { id, x: px, y: py };
      }
    }
    return null;
  }

  function paintAt(event, recolor) {
    const hit = regionAt(event);
    if (!hit || ((!recolor || skin.has(hit.id)) && painted.has(hit.id))) return;
    if (!skin.has(hit.id) && recolor && painted.get(hit.id) === chosen) return;
    const color = skin.has(hit.id) ? SKIN : chosen || palette[next++ % palette.length].hex;
    const group = sleeve.has(hit.id) ? [...sleeve] : [hit.id];
    for (const id of group) {
      if (painted.get(id) === color) continue;
      painted.set(id, color);
      fill(id, color, hit.x, hit.y);
    }
    resetButton.disabled = false;
    // Once the face has colour, the drawn blink (closed eyelids) uses the skin tone too.
    if (skin.has(hit.id)) (art.closest('.character-motion') || art).classList.add('face-coloured');
    checkDone();
  }

  function fill(id, color, originX, originY) {
    const { minX, minY, maxX, maxY } = regions[id];
    // Grow the shape by 2px so the colour tucks under the anti-aliased line edges.
    const pad = 2;
    const x0 = Math.max(0, minX - pad), y0 = Math.max(0, minY - pad);
    const w = Math.min(width - 1, maxX + pad) - x0 + 1;
    const h = Math.min(height - 1, maxY + pad) - y0 + 1;
    const layer = document.createElement('canvas');
    layer.width = w;
    layer.height = h;
    const lctx = layer.getContext('2d');
    const data = lctx.createImageData(w, h);
    const r = parseInt(color.slice(1, 3), 16), g = parseInt(color.slice(3, 5), 16), b = parseInt(color.slice(5, 7), 16);
    const set = (x, y) => {
      if (x < x0 || y < y0 || x >= x0 + w || y >= y0 + h) return;
      const p = ((y - y0) * w + (x - x0)) * 4;
      data.data[p] = r; data.data[p + 1] = g; data.data[p + 2] = b; data.data[p + 3] = 255;
    };
    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        if (labels[y * width + x] !== id) continue;
        for (let d = -pad; d <= pad; d++) { set(x + d, y); set(x, y + d); }
      }
    }
    lctx.putImageData(data, 0, 0);

    const reach = Math.hypot(Math.max(originX - x0, x0 + w - originX), Math.max(originY - y0, y0 + h - originY));
    const instant = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const started = performance.now();
    const step = now => {
      const t = instant ? 1 : Math.min(1, (now - started) / SPREAD);
      const eased = 1 - Math.pow(1 - t, 3);
      ctx.save();
      ctx.beginPath();
      ctx.arc(originX, originY, Math.max(1, reach * eased), 0, Math.PI * 2);
      ctx.clip();
      ctx.drawImage(layer, x0, y0);
      ctx.restore();
      if (t < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  function reset() {
    painted.clear();
    ctx.clearRect(0, 0, width, height);
    const cupBody = art.querySelector('.cup-body');
    if (cupBody) { cupBody.style.fill = ''; delete cupBody.dataset.painted; }
    art.querySelectorAll('[data-paint]').forEach(part => { part.style.fill = ''; delete part.dataset.painted; });
    resetButton.disabled = true;
    celebrated = false;
    (art.closest('.character-motion') || art).classList.remove('face-coloured');
  }

  // When most of the drawing is coloured, she does a happy little dance and admires herself.
  function checkDone() {
    if (celebrated) return;
    let area = 0;
    for (const id of painted.keys()) area += regions[id].size;
    if (area < totalArea * DONE) return;
    celebrated = true;
    celebrate({
      ar: ['الله! شوفوا ألواني ✨', 'حبّيت الألوان دي! 💜', 'تسلم إيدك! 🎨'],
      en: ['Look at my new colours! ✨', 'I love them! 💜', 'Nice work, designer! 🎨'],
    });
  }

  // Stars, a happy bounce and a few cheerful lines. Also used by the desk games (desk.js).
  function celebrate(script) {
    const stage = art.closest('.character-motion') || art;
    stage.querySelectorAll('.coloring-cheer, .coloring-spark').forEach(node => node.remove());
    const bubble = document.createElement('span');
    bubble.className = 'coloring-cheer';
    const lines = document.documentElement.lang === 'ar' ? script.ar : script.en;
    bubble.dir = document.documentElement.lang === 'ar' ? 'rtl' : 'ltr';
    bubble.textContent = lines[0];
    stage.append(bubble);
    lines.slice(1).forEach((line, i) => setTimeout(() => { bubble.textContent = line; bubble.classList.remove('is-swap'); void bubble.offsetWidth; bubble.classList.add('is-swap'); }, 1200 * (i + 1)));
    // Two bursts of stars all around her.
    const marks = ['✦', '★', '✧', '✦', '✶'];
    for (let i = 0; i < 26; i++) {
      const spark = document.createElement('i');
      spark.className = 'coloring-spark';
      spark.textContent = marks[i % marks.length];
      const angle = Math.random() * Math.PI * 2, reach = 30 + Math.random() * 22;
      spark.style.setProperty('--x', (50 + Math.cos(angle) * reach) + '%');
      spark.style.setProperty('--y', (42 + Math.sin(angle) * reach * .9) + '%');
      spark.style.setProperty('--d', (i < 13 ? i * 60 : 1500 + (i - 13) * 60) + 'ms');
      spark.style.setProperty('--s', (.7 + Math.random() * .9).toFixed(2));
      stage.append(spark);
    }
    stage.classList.remove('is-celebrating');
    void stage.offsetWidth;
    stage.classList.add('is-celebrating');
    setTimeout(() => {
      stage.classList.remove('is-celebrating');
      stage.querySelectorAll('.coloring-cheer, .coloring-spark').forEach(node => node.remove());
    }, 3900);
  }


  function buildPalette(stage) {
    paletteBox = document.createElement('div');
    paletteBox.className = 'coloring-palette';
    paletteBox.setAttribute('role', 'group');
    paletteBox.innerHTML = '<p class="cp-hint"><b></b><span></span></p><div class="cp-swatches"></div>';
    const swatches = paletteBox.querySelector('.cp-swatches');
    const choices = [{ hex: null }, ...palette];
    const buttons = choices.map(choice => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'cp-swatch' + (choice.hex ? '' : ' cp-surprise');
      if (choice.hex) button.style.setProperty('--swatch', choice.hex);
      button.setAttribute('aria-pressed', String(choice.hex === chosen));
      button.addEventListener('click', () => {
        chosen = choice.hex;
        buttons.forEach((other, i) => other.setAttribute('aria-pressed', String(choices[i].hex === chosen)));
      });
      swatches.append(button);
      return button;
    });
    resetButton = document.createElement('button');
    resetButton.type = 'button';
    resetButton.className = 'cp-reset';
    resetButton.disabled = true;
    resetButton.addEventListener('click', reset);
    paletteBox.append(resetButton);
    stage.after(paletteBox);

    const label = () => {
      const lang = document.documentElement.lang === 'ar' ? 'ar' : 'en';
      const t = text[lang];
      paletteBox.setAttribute('aria-label', t.group);
      paletteBox.querySelector('b').textContent = t.title;
      paletteBox.querySelector('.cp-hint span').textContent = t.hint;
      buttons.forEach((button, i) => {
        const name = choices[i].hex ? choices[i][lang] : t.surprise;
        button.setAttribute('aria-label', name);
        button.title = name;
      });
      resetButton.textContent = '↺ ' + t.reset;
    };
    label();
    document.addEventListener('languagechange', label);
  }

  const start = () => (window.requestIdleCallback || setTimeout)(setup);
  if (img.complete && img.naturalWidth) start();
  else img.addEventListener('load', start, { once: true });
})();
