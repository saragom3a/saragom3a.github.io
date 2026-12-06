// One line, in 3D. Scroll drives a camera along a single ink line that leaves Sara's
// drawing, passes through her story, and finally re-forms as a one-line portrait.
import * as THREE from 'three';
import { Line2 } from './assets/vendor/three/lines/Line2.js';
import { LineGeometry } from './assets/vendor/three/lines/LineGeometry.js';
import { LineMaterial } from './assets/vendor/three/lines/LineMaterial.js';
import { LineSegments2 } from './assets/vendor/three/lines/LineSegments2.js';
import { LineSegmentsGeometry } from './assets/vendor/three/lines/LineSegmentsGeometry.js';

const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const canvas = document.getElementById('stage');
let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false }); } catch { renderer = null; }
if (reduced || !renderer) { document.body.classList.add('j-static'); }
else start();

function start() {
  // Day: ink on paper under a lilac sky. Night: chalk on navy (option 5).
  const DARK = document.documentElement.dataset.theme === 'dark';
  const INK = DARK ? 0xf1eee6 : 0x0e1020, PEN = DARK ? 0xb7a8ee : 0x4b3a78, HL = 0xffd400, PIN = 0xe8322b;
  const LINE = DARK ? 0x3a3f63 : 0xd5d9e4, LILAC = DARK ? 0x2b2752 : 0xf3eef7, NAVY = DARK ? 0xb7a8ee : 0x1b2a4a;
  const PAPER = DARK ? 0x161b3a : 0xffffff; // card / panel fills
  const SKY_TOP = DARK ? '#04060e' : '#d9cdee', HORIZON = DARK ? '#1b2044' : '#f7f3fb';
  const FLOOR = -2.4;
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene();
  { // option 2 — a soft vertical sky that melts into the fog colour at the horizon
    const c = document.createElement('canvas'); c.width = 4; c.height = 512; const g = c.getContext('2d');
    const gr = g.createLinearGradient(0, 0, 0, 512); gr.addColorStop(0, SKY_TOP); gr.addColorStop(.62, HORIZON); gr.addColorStop(1, HORIZON);
    g.fillStyle = gr; g.fillRect(0, 0, 4, 512);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; scene.background = t;
  }
  scene.fog = new THREE.Fog(HORIZON, 14, 42);
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 400);
  const materials = [];
  const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const range = (v, a, b) => clamp((v - a) / (b - a));
  const V = (x, y, z) => new THREE.Vector3(x, y, z);

  function lineMat(color = INK, width = 2.2, opacity = 1) {
    const m = new LineMaterial({ color, linewidth: width, transparent: opacity < 1, opacity, fog: true });
    materials.push(m); return m;
  }
  // Many polylines (arrays of [x,y,z]) → one LineSegments2 object.
  function ink(polylines, color = INK, width = 2.2, opacity = 1) {
    const pos = [];
    polylines.forEach(pl => { for (let i = 0; i < pl.length - 1; i++) pos.push(...pl[i], ...pl[i + 1]); });
    const g = new LineSegmentsGeometry(); g.setPositions(pos);
    return new LineSegments2(g, lineMat(color, width, opacity));
  }
  const rect = (w, h, x = 0, y = 0) => [[x - w / 2, y - h / 2, 0], [x + w / 2, y - h / 2, 0], [x + w / 2, y + h / 2, 0], [x - w / 2, y + h / 2, 0], [x - w / 2, y - h / 2, 0]];
  const circle = (r, x = 0, y = 0, n = 32, z = 0) => Array.from({ length: n + 1 }, (_, i) => { const a = i / n * Math.PI * 2; return [x + Math.cos(a) * r, y + Math.sin(a) * r, z]; });
  const seg = (a, b) => [a, b];
  function fill(w, h, color, opacity = 1) {
    return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color, transparent: opacity < 1, opacity, side: THREE.DoubleSide }));
  }
  function disc(r, color) { return new THREE.Mesh(new THREE.CircleGeometry(r, 40), new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide })); }
  function face(obj, x) { obj.rotation.y = x < 0 ? 0.55 : -0.55; return obj; }

  // ── Sara's drawing: borderless, the same at the start and at the end ──────────
  const loader = new THREE.TextureLoader();
  const FW = 16, FH = FW * 867 / 1300, ART_Y = 3.2, ART_W = FW * 700 / 1300;
  const pxAt = (x, y, z) => [(x / 1300 - .5) * FW, ART_Y + (.5 - y / 867) * FH, z];
  const ART_CX = pxAt(350, 0, 0)[0];
  // Left 700px of the illustration (just Sara), flattened onto white.
  const artCanvas = document.createElement('canvas'); artCanvas.width = 700; artCanvas.height = 867;
  const artTex = new THREE.CanvasTexture(artCanvas); artTex.colorSpace = THREE.SRGBColorSpace; artTex.anisotropy = 8;
  { const g = artCanvas.getContext('2d'); const img = new Image(); img.onload = () => {
      g.drawImage(img, 0, 0, 700, 867, 0, 0, 700, 867);
      // Darkness becomes opacity; colour becomes the theme's ink.
      const d = g.getImageData(0, 0, 700, 867), p = d.data, col = new THREE.Color(INK).convertLinearToSRGB();
      const r0 = col.r * 255, g0 = col.g * 255, b0 = col.b * 255;
      for (let i = 0; i < p.length; i += 4) { const a = p[i + 3] / 255; const lum = ((p[i] + p[i + 1] + p[i + 2]) / 765) * a + (1 - a); const k = Math.min(1, Math.max(0, (1 - lum) * 1.7)); p[i] = r0; p[i + 1] = g0; p[i + 2] = b0; p[i + 3] = k * 255; }
      g.putImageData(d, 0, 0); artTex.needsUpdate = true; }; img.src = 'assets/sara-line-art-research-ux-ai.webp'; }
  function makeArt(z) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(ART_W, FH), new THREE.MeshBasicMaterial({ map: artTex, transparent: true, opacity: 1, depthWrite: false, depthTest: false, fog: false }));
    m.renderOrder = -1;
    m.position.set(ART_CX, ART_Y, z); scene.add(m); return m;
  }
  const startArt = makeArt(-.03);
  const pen = V(...pxAt(490, 795, 0));

  // ── The journey line ─────────────────────────────────────────────────────────
  const ctrl = [[pen.x, pen.y, pen.z], [pen.x + .8, pen.y + 1.6, -2.5], [-.3, 1.9, -5], [0, 2, -7.5], [-.6, 2, -11], [.5, 2.1, -15], [-.4, 2, -19], [0, 2, -23], [0, 2, -27], [.2, 2, -31], [-.2, 2, -35], [.2, 2, -39], [0, 2, -43], [.6, 2.1, -47], [-.5, 2, -51], [0, 2, -55], [0, 2, -58], [0, 2, -62], [0, 2, -66], [.8, 2.3, -70], [-.8, 1.8, -74], [0, 2, -78], [.6, 2.2, -82], [-.4, 2, -86], [0, 2, -90], [.5, 2.4, -94], [0, 2, -98], [.4, 2.2, -102], [-.3, 2, -106], [0, 2.3, -111]].map(p => V(...p));
  const curve = new THREE.CatmullRomCurve3(ctrl, false, 'centripetal');
  const N = 900;
  const journeyPts = curve.getSpacedPoints(N - 1);
  const journeyArr = new Float32Array(N * 3); journeyPts.forEach((p, i) => journeyArr.set([p.x, p.y, p.z], i * 3));
  const mainGeo = new LineGeometry(); mainGeo.setPositions(journeyArr);
  const mainLine = new Line2(mainGeo, lineMat(INK, 3));
  mainLine.material.transparent = true; mainLine.renderOrder = 2; // always above the drawing
  mainGeo.instanceCount = 0;
  scene.add(mainLine);
  const shadowArr = journeyArr.slice(); for (let i = 1; i < shadowArr.length; i += 3) shadowArr[i] = FLOOR + .02;
  const shadowGeo = new LineGeometry(); shadowGeo.setPositions(shadowArr);
  const shadowLine = new Line2(shadowGeo, lineMat(DARK ? 0x000000 : 0x0e1020, 7, DARK ? .45 : .1)); scene.add(shadowLine);
  const uAtZ = z => { let best = 0, d = Infinity; journeyPts.forEach((p, i) => { const dd = Math.abs(p.z - z); if (dd < d) { d = dd; best = i; } }); return best / (N - 1); };
  const at = z => curve.getPointAt(uAtZ(z));

  // Small helper: a group anchored beside the path at depth z.
  const blobTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, DARK ? 'rgba(0,0,0,.55)' : 'rgba(14,16,32,.22)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); })();
  function shadowAt(x, z, w = 3, d = 1.4) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.set(x, FLOOR + .01, z); scene.add(m); return m; }
  function station(x, y, z) { const g = new THREE.Group(); g.position.set(x, y, z); scene.add(g); shadowAt(x, z); return g; }

  // ── Depth ─────────────────────────────────────────────────────────────────────
  const dotTex = plus => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.strokeStyle = '#fff'; if (plus) { g.lineWidth = 7; g.beginPath(); g.arc(32, 32, 20, 0, Math.PI * 2); g.stroke(); } else { g.beginPath(); g.arc(32, 32, 22, 0, 7); g.fill(); } return new THREE.CanvasTexture(c); };
  { // option 1 — an endless dotted "graph paper" floor fading to the horizon
    const pts = []; for (let x = -28; x <= 28; x += 1.2) for (let z = 16; z >= -150; z -= 1.2) pts.push(x, FLOOR, z);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    scene.add(new THREE.Points(g, new THREE.PointsMaterial({ color: DARK ? 0x6f75a8 : 0x9a93b8, size: .09, map: dotTex(false), transparent: true, alphaTest: .3, depthWrite: false })));
  }
  const dust = new THREE.Group(); scene.add(dust);
  { // option 3 — ink dust and little plus marks floating at different depths
    const palette = DARK ? [0xf1eee6, 0xb7a8ee, 0xffd400] : [0x0e1020, 0x4b3a78, 0xffd400];
    [false, true].forEach(plus => {
      const pos = [], col = []; const n = plus ? 140 : 520;
      for (let i = 0; i < n; i++) {
        pos.push((Math.random() - .5) * 26, FLOOR + .5 + Math.random() * 10, 14 - Math.random() * 150);
        const c = new THREE.Color(palette[Math.random() < .7 ? 0 : Math.random() < .7 ? 1 : 2]); col.push(c.r, c.g, c.b);
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      dust.add(new THREE.Points(g, new THREE.PointsMaterial({ size: plus ? .16 : .06, map: dotTex(plus), vertexColors: true, transparent: true, opacity: DARK ? .8 : .45, alphaTest: .05, depthWrite: false })));
    });
  }
  const animated = []; // {update(u, time)}

  // ── 01 · Story ───────────────────────────────────────────────────────────────
  { // 2007: a browser with a Flash-era animation timeline
    const g = face(station(-2.1, 2.3, -10), -1);
    g.add(fill(2.6, 1.7, PAPER));
    g.add(ink([rect(2.6, 1.7), seg([-1.3, .55, 0], [1.3, .55, 0]), circle(.05, -1.1, .68, 10), circle(.05, -.95, .68, 10), circle(.05, -.8, .68, 10), seg([-1, -.45, 0], [1, -.45, 0])]));
    const keys = [-.8, -.3, .2, .7].map(x => [[x, -.33, 0], [x + .12, -.45, 0], [x, -.57, 0], [x - .12, -.45, 0], [x, -.33, 0]]);
    g.add(ink(keys, PEN, 2));
    const ball = disc(.16, PEN); ball.position.z = .01; g.add(ball);
    animated.push({ update: (u, t) => { const k = (Math.sin(t * 1.6) + 1) / 2; ball.position.set(-.8 + k * 1.5, .05 + Math.abs(Math.sin(t * 3.2)) * .3, .01); } });
  }
  { // 2017: a big question mark with an orbiting ring
    const g = face(station(2.1, 2.4, -16), 1);
    const q = []; for (let i = 0; i <= 40; i++) { const a = Math.PI * 1.1 - i / 40 * Math.PI * 1.6; q.push([Math.cos(a) * .55, .45 + Math.sin(a) * .55, 0]); }
    q.push([.05, -.25, 0], [0, -.45, 0]);
    g.add(ink([q], INK, 4));
    g.add(ink([circle(.07, 0, -.8, 12)], INK, 4));
    const ring = ink([circle(1.1, 0, 0, 64)], PEN, 1.6); g.add(ring);
    animated.push({ update: (u, t) => { ring.rotation.x = 1.1 + Math.sin(t * .5) * .2; ring.rotation.y = t * .4; } });
  }
  { // 2024: nodes connecting into a network
    const g = face(station(-2.1, 2.2, -22), -1);
    const nodes = [[-1, .6], [0, .9], [1, .5], [-.6, -.3], [.4, -.1], [1.1, -.6], [-.1, -.8]];
    const links = [[0, 1], [1, 2], [0, 3], [1, 4], [2, 5], [3, 4], [4, 5], [3, 6], [6, 4]];
    const linkObj = ink(links.map(([a, b]) => [[...nodes[a], 0], [...nodes[b], 0]]), INK, 1.6); g.add(linkObj);
    nodes.forEach(([x, y], i) => { const d = disc(.11, i % 3 ? PAPER : PEN); d.position.set(x, y, .01); g.add(d); });
    g.add(ink(nodes.map(([x, y]) => circle(.11, x, y, 20, .02)), INK, 1.8));
    const u0 = uAtZ(-18), u1 = uAtZ(-22);
    animated.push({ update: u => { linkObj.material.opacity = .15 + .85 * range(u, u0, u1); linkObj.material.transparent = true; } });
  }

  // ── 02 · Selected work: a corridor of real project screens ────────────────────
  const shots = ['ninja-01', 'thmanyah-cover', 'web-01', 'web-05', 'web-02', 'web-04'];
  shots.forEach((name, i) => {
    const x = i % 2 ? 2.1 : -2.1, z = -60 - i * 3.5;
    const g = station(x, 2.2, z);
    const W = 2.6, H = 1.65;
    const tex = loader.load(`assets/projects/${name}.webp`, t => {
      const ia = t.image.width / t.image.height, pa = W / H;
      if (ia < pa) { t.repeat.set(1, ia / pa); t.offset.set(0, 1 - ia / pa); } else { t.repeat.set(pa / ia, 1); t.offset.set((1 - pa / ia) / 2, 0); }
    });
    tex.colorSpace = THREE.SRGBColorSpace;
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide }));
    g.add(screen);
    g.add(ink([rect(W + .08, H + .3, 0, .11), seg([-W / 2 - .04, H / 2 + .02, 0], [W / 2 + .04, H / 2 + .02, 0])], INK, 2));
    g.add(ink([circle(.035, -W / 2 + .14, H / 2 + .14, 8), circle(.035, -W / 2 + .26, H / 2 + .14, 8), circle(.035, -W / 2 + .38, H / 2 + .14, 8)], INK, 1.4));
    const shadow = fill(W + .1, H + .3, INK, .06); shadow.position.set(.12, -.02, -.05); g.add(shadow);
    const target = x < 0 ? .7 : -.7;
    animated.push({ update: (u, t) => { const cz = camera.position.z; const near = clamp(1 - Math.abs(cz - 6 - z) / 7); g.rotation.y = target * (1 - near * .75); g.position.y = 2.2 + Math.sin(t + i) * .05; } });
  });

  // ── 03 · DGA transformation: a service page rebuilt from the national library ─
  {
    const GREEN = DARK ? 0x4cc38a : 0x1b8354;
    const lib = face(station(2.2, 2.3, -40.5), 1);
    lib.add(fill(2.4, 2.4, PAPER)); lib.add(ink([rect(2.4, 2.4)], INK, 2));
    const tiles = [];
    for (let r = 0; r < 3; r++) for (let col = 0; col < 3; col++) {
      const t = new THREE.Group(); const x = -.75 + col * .75, y = .7 - r * .7;
      t.add(ink([rect(.55, .5, x, y)], (r + col) % 3 ? INK : GREEN, 1.6));
      if ((r + col) % 2 === 0) { const f = fill(.3, .08, GREEN); f.position.set(x, y - .1, .01); t.add(f); }
      lib.add(t); tiles.push(t);
    }
    const page = face(station(-2.2, 2.3, -44), -1);
    page.add(fill(2.5, 3.1, PAPER)); page.add(ink([rect(2.5, 3.1)], INK, 2));
    const parts = [];
    const add = (obj, x, y) => { obj.userData.home = V(x, y, .02); obj.userData.from = V(4 + Math.random() * 1.5, (Math.random() - .5) * 2, 2 + Math.random()); parts.push(obj); page.add(obj); };
    const hdr = new THREE.Group(); hdr.add(fill(2.3, .3, GREEN)); add(hdr, 0, 1.3);
    const nav = new THREE.Group(); nav.add(ink([seg([-1, 0, 0], [-.6, 0, 0]), seg([-.45, 0, 0], [-.05, 0, 0]), seg([.1, 0, 0], [.5, 0, 0])], INK, 1.6)); add(nav, 0, 1.0);
    const hero = new THREE.Group(); hero.add(ink([rect(2.2, .7), seg([.9, .15, .01], [.1, .15, .01]), seg([.9, -.05, .01], [.4, -.05, .01])], INK, 1.6)); add(hero, 0, .4);
    [-.75, 0, .75].forEach(x => { const cd = new THREE.Group(); cd.add(ink([rect(.62, .55)], INK, 1.4)); const d = disc(.07, GREEN); d.position.set(.18, .12, .01); cd.add(d); add(cd, x, -.35); });
    const field = new THREE.Group(); field.add(ink([rect(1.1, .26)], INK, 1.4)); add(field, -.4, -.95);
    const btn = new THREE.Group(); btn.add(fill(.8, .26, GREEN)); add(btn, .6, -.95);
    const foot = new THREE.Group(); foot.add(fill(2.3, .18, DARK ? 0x2b3157 : 0x0e1020)); add(foot, 0, -1.38);
    const a11y = new THREE.Group(); a11y.add(disc(.22, HL));
    a11y.add(ink([circle(.22, 0, 0, 28, .01), circle(.04, 0, .09, 10, .02), seg([-.1, .02, .02], [.1, .02, .02]), seg([0, .02, .02], [0, -.06, .02]), seg([0, -.06, .02], [-.06, -.15, .02]), seg([0, -.06, .02], [.06, -.15, .02])], 0x0e1020, 1.6));
    a11y.position.set(1.25, 1.55, .05); page.add(a11y);
    const u0 = uAtZ(-33), u1 = uAtZ(-39.5);
    animated.push({ update: (u, t) => {
      const k = ease(range(u, u0, u1));
      parts.forEach((p, i) => { p.position.lerpVectors(p.userData.from, p.userData.home, ease(clamp(k * 1.4 - i * .05))); p.visible = u > u0 - .01; });
      tiles.forEach((tl, i) => tl.scale.setScalar(1 - .25 * Math.sin(clamp(k * 1.4 - i * .05) * Math.PI)));
      a11y.scale.setScalar(k > .95 ? 1 + Math.sin(t * 3) * .05 : k);
    } });
  }

  // ── 03 · Work I can't screenshot: frosted glass + NDA stamp ──────────────────
  [[-2.1, -50], [2.1, -51.5], [-2.1, -54], [2.1, -55.5]].forEach(([x, z], i) => {
    const g = face(station(x, 2.2, z), x);
    const back = new THREE.Group(); back.position.z = -.25; g.add(back);
    back.add(ink([rect(2.2, 1.5), rect(1.9, .35, 0, .45), rect(.85, .6, -.5, -.2), rect(.85, .6, .5, -.2), seg([-.9, -.65, 0], [.3, -.65, 0])], INK, 1.8));
    const glass = fill(2.6, 1.9, PAPER, .72); g.add(glass);
    g.add(ink([rect(2.6, 1.9)], INK, 2));
    animated.push({ update: (u, t) => { back.position.x = Math.sin(t * .6 + i) * .08; } });
  });
  {
    const g = face(station(1.8, 3.6, -52.5), 1);
    const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d');
    x.strokeStyle = x.fillStyle = '#e8322b'; x.lineWidth = 10; x.beginPath(); x.arc(128, 128, 110, 0, 7); x.stroke(); x.lineWidth = 4; x.beginPath(); x.arc(128, 128, 92, 0, 7); x.stroke();
    x.font = 'bold 72px Arial'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('NDA', 128, 132);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    const stamp = new THREE.Mesh(new THREE.PlaneGeometry(.9, .9), new THREE.MeshBasicMaterial({ map: t, transparent: true, side: THREE.DoubleSide }));
    g.add(stamp);
    const u0 = uAtZ(-41), u1 = uAtZ(-44);
    animated.push({ update: u => { const k = range(u, u0, u1); const s = 1 + (1 - ease(k)) * 1.6; stamp.scale.setScalar(s); stamp.rotation.z = -.3 - (1 - k) * .8; stamp.material.opacity = k; } });
  }

  // ── AI-assisted: the line splits into agents and re-joins through human review ─
  const agentLines = [];
  {
    const za = -25.5, zb = -34.5, ua = uAtZ(za), ub = uAtZ(zb);
    const dirs = [0, 1, 2, 3].map(i => { const a = Math.PI / 4 + i * Math.PI / 2; return V(Math.cos(a) * 1.3, Math.sin(a) * .9, 0); });
    dirs.forEach(d => {
      const pts = []; const M = 120;
      for (let i = 0; i <= M; i++) { const s = i / M; const p = curve.getPointAt(ua + (ub - ua) * s); const k = Math.sin(Math.PI * s); pts.push(p.x + d.x * k, p.y + d.y * k, p.z); }
      const geo = new LineGeometry(); geo.setPositions(pts); geo.instanceCount = 0;
      const l = new Line2(geo, lineMat(PEN, 2)); scene.add(l);
      agentLines.push({ l, geo, M });
      animated.push({ update: u => { geo.instanceCount = Math.floor(M * range(u + .02, ua, ub)); } });
    });
    // little agent "heads" that travel each split line
    const gp = at(-35.2);
    const gate = station(gp.x, gp.y, -35.2);
    gate.add(ink([[[-1.4, -1.2, 0], [-1.4, 1.2, 0], [1.4, 1.2, 0], [1.4, -1.2, 0]]], INK, 3));
    const check = disc(.32, HL); check.position.set(0, 1.2, .01); gate.add(check);
    gate.add(ink([circle(.32, 0, 1.2, 28, .02), [[-.14, 1.2, .03], [-.03, 1.08, .03], [.16, 1.33, .03]]], INK, 2.4));
    const uGate = uAtZ(-35.2);
    animated.push({ update: (u, t) => { const pass = range(u, uGate - .01, uGate + .01); check.scale.setScalar(1 + Math.sin(pass * Math.PI) * .5); } });
  }

  // ── 04 · How I think: foundations → tokens → components assemble ─────────────
  {
    const g = face(station(2.1, 2.2, -86), 1);
    const card = new THREE.Group(); g.add(card);
    card.add(fill(3.1, 3, PAPER)); card.add(ink([rect(3.1, 3)], INK, 2));
    const parts = [];
    const add = (obj, x, y) => { obj.userData.home = V(x, y, .02); obj.userData.from = V((Math.random() - .5) * 3.2, (Math.random() - .5) * 2.6, .6 + Math.random()); obj.userData.spin = (Math.random() - .5) * 3; parts.push(obj); card.add(obj); };
    [INK, PEN, 0xdedde8, LILAC].forEach((c, i) => { const d = new THREE.Group(); d.add(disc(.24, c)); d.add(ink([circle(.24, 0, 0, 28, .01)], INK, 1.6)); add(d, -.9 + i * .6, .95); });
    const tok = new THREE.Group(); tok.add(ink([rect(2.3, .4)], INK, 1.6)); const dot = disc(.08, PEN); dot.position.x = .95; tok.add(dot); add(tok, 0, .15);
    const btn = new THREE.Group(); btn.add(fill(1.1, .38, NAVY)); add(btn, -.5, -.75);
    const tog = new THREE.Group(); const capsule = []; for (let i = 0; i <= 24; i++) { const a = Math.PI / 2 + i / 24 * Math.PI; capsule.push([-.16 + Math.cos(a) * .17, Math.sin(a) * .17, 0]); } for (let i = 0; i <= 24; i++) { const a = -Math.PI / 2 + i / 24 * Math.PI; capsule.push([.16 + Math.cos(a) * .17, Math.sin(a) * .17, 0]); } capsule.push(capsule[0]);
    tog.add(ink([capsule], INK, 1.6)); const knob = disc(.12, PEN); knob.position.x = -.16; tog.add(knob); add(tog, .75, -.75);
    const arrows = ink([seg([0, .62, .02], [0, .4, .02]), seg([0, -.1, .02], [0, -.42, .02])], PEN, 1.6); card.add(arrows);
    const u0 = uAtZ(-73), u1 = uAtZ(-79.5);
    animated.push({ update: (u, t) => {
      g.visible = u > u0 - .02;
      const k = ease(range(u, u0, u1));
      parts.forEach(p => { p.position.lerpVectors(p.userData.from, p.userData.home, k); p.rotation.z = p.userData.spin * (1 - k); });
      arrows.material.opacity = k; arrows.material.transparent = true;
      knob.position.x = k > .98 ? -.16 + (Math.sin(t * 1.5) > 0 ? .32 : 0) : -.16;
    } });
  }

  // ── 05 · Passing it on: the line branches to learners; cards sort themselves ─
  {
    
    for (let i = 0; i < 6; i++) {
      const z0 = -96 - i * 1.5; const p0 = at(z0); const side = i % 2 ? 1 : -1;
      const end = V(p0.x + side * (2 + (i % 3) * .5), p0.y + (i % 3 - 1) * 1.1, z0 - 2.2);
      const pts = []; const M = 40;
      for (let s = 0; s <= M; s++) { const k = s / M; const c = V().lerpVectors(p0, end, k); c.y += Math.sin(k * Math.PI) * .6; pts.push(c.x, c.y, c.z); }
      const geo = new LineGeometry(); geo.setPositions(pts); geo.instanceCount = 0;
      scene.add(new Line2(geo, lineMat(PEN, 1.8)));
      const head = disc(.13, i % 2 ? HL : PAPER); head.position.copy(end); scene.add(head);
      const ring = ink([circle(.13, 0, 0, 20, .01)], INK, 1.6); ring.position.copy(end); scene.add(ring);
      head.scale.setScalar(0); ring.scale.setScalar(0);
      const ui = uAtZ(z0);
      animated.push({ update: u => { const k = range(u, ui - .004, ui + .02); geo.instanceCount = Math.floor(M * k); const s = k > .95 ? 1 : 0; head.scale.setScalar(s); ring.scale.setScalar(s); } });
    }
    const g = face(station(-2.1, 2.2, -104), -1);
    const cards = [];
    for (let i = 0; i < 8; i++) {
      const c = new THREE.Group(); c.add(fill(.7, .42, i < 4 ? LILAC : PAPER)); c.add(ink([rect(.7, .42), seg([-.22, .05, .01], [.2, .05, .01]), seg([-.22, -.07, .01], [.08, -.07, .01])], INK, 1.4));
      c.userData.from = V((Math.random() - .5) * 2.6, (Math.random() - .5) * 2, Math.random() * .4); c.userData.rot = (Math.random() - .5) * 1.2;
      c.userData.home = V(i < 4 ? -.45 : .45, .75 - (i % 4) * .5, .02); g.add(c); cards.push(c);
    }
    g.add(ink([seg([-.45, 1.15, 0], [-.45, 1.0, 0]), seg([.45, 1.15, 0], [.45, 1.0, 0]), seg([-.85, 1.15, 0], [.85, 1.15, 0])], PEN, 1.6));
    const u0 = uAtZ(-93), u1 = uAtZ(-98.5);
        animated.push({ update: u => { const k = ease(range(u, u0, u1)); cards.forEach(c => { c.position.lerpVectors(c.userData.from, c.userData.home, k); c.rotation.z = c.userData.rot * (1 - k); }); } });
  }

  // ── 07 · Always learning: certificate frames beside the teaching scene ───────
  [[1, 2.3, 2.6, -99], [2, 2.5, 1.6, -102.5], [4, 2.2, 3.1, -106]].forEach(([n, x, y, z], i) => {
    const g = face(station(x, y, z), 1);
    const W = 1.7, H = W * 1408 / 1920;
    const tex = loader.load('assets/certs/cert-' + n + '.webp'); tex.colorSpace = THREE.SRGBColorSpace;
    g.add(new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide })));
    g.add(ink([rect(W + .12, H + .12)], INK, 2));
    const u0 = uAtZ(z + 8), u1 = uAtZ(z + 3);
    animated.push({ update: (u, t) => { const k = ease(range(u, u0, u1)); g.scale.setScalar(.4 + .6 * k); g.rotation.z = (1 - k) * .4 * (i % 2 ? 1 : -1); g.position.y = y + Math.sin(t * .8 + i) * .05; } });
  });

  // ── Finale: the whole line re-forms as a one-line portrait ───────────────────
  // The outline is traced from Sara's own drawing (image pixels, left 700px of 1300×867).
  const FACE_Z = -138, FACE_Y = ART_Y;
  const facePath = document.getElementById('face-path');
  const total = facePath.getTotalLength();
  // Sample densely, drop the artificial walls (right edge / table), keep the longest open run.
  const dense = []; for (let i = 0; i < 4000; i++) { const p = facePath.getPointAtLength(i / 4000 * total); dense.push({ x: p.x, y: p.y, ok: p.x < 684 && p.y < 792 }); }
  let best = [], run = [];
  const twice = dense.concat(dense);
  twice.forEach(p => { if (p.ok) { run.push(p); if (run.length > best.length && run.length <= dense.length) best = run.slice(); } else run = []; });
  const lens = [0]; for (let i = 1; i < best.length; i++) lens.push(lens[i - 1] + Math.hypot(best[i].x - best[i - 1].x, best[i].y - best[i - 1].y));
  const faceArr = new Float32Array(N * 3), startArr = new Float32Array(N * 3);
  for (let i = 0, j = 0; i < N; i++) { const L = i / (N - 1) * lens[lens.length - 1]; while (j < lens.length - 2 && lens[j + 1] < L) j++; const t = (L - lens[j]) / ((lens[j + 1] - lens[j]) || 1); const a = best[j], b = best[j + 1] || a; const X = a.x + (b.x - a.x) * t, Y = a.y + (b.y - a.y) * t; faceArr.set(pxAt(X, Y, FACE_Z), i * 3); startArr.set(pxAt(X, Y, 0), i * 3); }
  // Sara's drawing fades in inside the outline at the very end.
  const endArt = makeArt(FACE_Z - .03); endArt.material.opacity = 0;
  const FACE_CX = ART_CX;
  const morphArr = new Float32Array(N * 3);
  // Closing shot: the drawing fills the top part of the screen, the text owns the bottom.
  const finaleShot = () => {
    const tan = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)), a = camera.aspect, SIL = 8.7, cy = FACE_Y - .15;
    const topGap0 = innerWidth < 760 ? .11 : .07;
    const capEl = document.querySelector('.cap-final');
    const capTop = capEl ? capEl.getBoundingClientRect().top / innerHeight : .55;
    const share = Math.max(.22, Math.min(innerWidth < 760 ? .4 : .46, capTop - topGap0 - .03)); // never reach the text
    const d = Math.max(SIL / (share * 2 * tan), ART_W / (.85 * 2 * tan * a));
    const vis = 2 * d * tan, topGap = innerWidth < 760 ? .11 : .07;
    const y = cy - (.5 - topGap - (SIL / vis) / 2) * vis;   // put the drawing just under the header
    return { pos: V(FACE_CX, y, FACE_Z + d), look: V(FACE_CX, y, FACE_Z) };
  };

  // ── Scroll → progress, smoothed ─────────────────────────────────────────────
  const spacer = document.querySelector('.j-scroll');
  let target = 0, P = 0;
  const readScroll = () => { const max = document.documentElement.scrollHeight - innerHeight; target = max > 0 ? clamp(scrollY / max) : 0; };
  addEventListener('scroll', readScroll, { passive: true });
  const INTRO = .09, TRAVEL_END = .8;
  const caps = [...document.querySelectorAll('.cap')].map(el => ({ el, p: el.dataset.p && el.dataset.p.split(',').map(Number), z: el.dataset.z && el.dataset.z.split(',').map(Number) }));
  const bar = document.querySelector('.j-progress i');

  function resize() {
    const w = innerWidth, h = innerHeight;
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
    materials.forEach(m => m.resolution.set(w * renderer.getPixelRatio(), h * renderer.getPixelRatio()));
    camera.fov = w < 700 ? 55 : 40; camera.updateProjectionMatrix();
  }
  addEventListener('resize', resize); resize();

  // Opening shot mirrors the closing shot: drawing beside the headline (desktop) or above it (mobile).
  // The opening scene is Sara's desk (drawing + laptop): 0–943px of the 1300px drawing.
  const SCENE_PX = 943, SCENE_W = FW * SCENE_PX / 1300, SCENE_CX = pxAt(SCENE_PX / 2, 0, 0)[0];
  const startShot = () => {
    const tan = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)), a = camera.aspect, SIL_H = 9, cy = ART_Y - .2;
    if (innerWidth < 760) { // scene in the top ~45% of the screen, headline below
      const d = Math.max(SCENE_W / (.94 * 2 * tan * a), SIL_H / (.36 * 2 * tan));
      const lookY = cy - .2 * 2 * d * tan; // scene centre sits 26% above screen centre
      return { pos: V(SCENE_CX, lookY, d), look: V(SCENE_CX, lookY, 0) };
    }
    // scene fills the right ~48% of the screen; headline owns the left half
    const d = Math.max(SCENE_W / (.48 * 2 * tan * a), SIL_H / (.78 * 2 * tan));
    const side = document.documentElement.dir === 'rtl' ? 1 : -1; // Arabic: headline right, scene left
    const lookX = SCENE_CX + side * .22 * 2 * d * tan * a; // scene centre at ~72% (or 28%) of the width
    return { pos: V(lookX, cy, d), look: V(lookX, cy, 0) };
  };
  // The opening drawing is an HTML layer (Sara's desk scene, as on the classic site),
  // laid exactly over where the 3D drawing would be.
  const htmlArt = document.querySelector('.j-art');
  const artInner = htmlArt && htmlArt.querySelector('.character-art');
  const cornerA = V(), cornerB = V();
  function placeHtmlArt(opacity) {
    if (!htmlArt) return;
    const on = opacity > .02;
    document.body.classList.toggle('j-art-on', on);
    if (!on) return;
    cornerA.set(pxAt(0, 0, 0)[0], ART_Y + FH / 2, startArt.position.z).project(camera);
    cornerB.set(pxAt(1300, 0, 0)[0], ART_Y - FH / 2, startArt.position.z).project(camera);
    const left = (cornerA.x + 1) / 2 * innerWidth, top = (1 - cornerA.y) / 2 * innerHeight;
    const width = (cornerB.x - cornerA.x) / 2 * innerWidth, height = (cornerA.y - cornerB.y) / 2 * innerHeight;
    htmlArt.style.cssText = `left:${left.toFixed(1)}px;top:${top.toFixed(1)}px;width:${(width * SCENE_PX / 1300).toFixed(1)}px;height:${height.toFixed(1)}px;opacity:${opacity.toFixed(3)}`;
    artInner.style.width = width.toFixed(1) + 'px';
  }
  function travelCam(u) {
    const p = curve.getPointAt(u); const tan = curve.getTangentAt(u); tan.y = 0; tan.normalize();
    const pos = p.clone().addScaledVector(tan, -3.2); pos.y = Math.max(p.y + .9, .9);
    const look = curve.getPointAt(Math.min(u + .05, 1)); look.y += .2;
    return { pos, look };
  }
  const tmpLook = V();
  const clock = new THREE.Clock();
  let morphed = false;

  function frame() {
    const t = clock.getElapsedTime();
    P += (target - P) * .085;
    bar.style.transform = `scaleX(${P})`;

    // 1) Intro: Sara's outline unravels into the path while the drawing fades
    const ki = ease(range(P, 0, INTRO));
    const u = range(P, INTRO, TRAVEL_END);
    const tc = travelCam(u);
    const kf = ease(range(P, TRAVEL_END, .94));
    const artOpacity = 1 - range(P, .004, .045);
    if (htmlArt) { startArt.visible = false; } else { startArt.material.opacity = artOpacity; startArt.visible = artOpacity > 0; }
    if (P < INTRO) {
      const sh = startShot();
      camera.position.lerpVectors(sh.pos, tc.pos, ki);
      tmpLook.lerpVectors(sh.look, tc.look, ki);
      for (let i = 0; i < N * 3; i++) morphArr[i] = startArr[i] + (journeyArr[i] - startArr[i]) * ki;
      mainGeo.setPositions(morphArr); morphed = true;
      const dArt = camera.position.distanceTo(startArt.position);
      scene.fog.near = THREE.MathUtils.lerp(dArt + 2, 14, ki); scene.fog.far = THREE.MathUtils.lerp(dArt + 7, 42, ki);
    } else if (kf <= 0) {
      // 2) Travel along the line
      camera.position.copy(tc.pos); tmpLook.copy(tc.look);
      if (morphed) { mainGeo.setPositions(journeyArr); morphed = false; }
      scene.fog.near = 14; scene.fog.far = 42;
    } else {
      // 3) Finale: every point of the journey flies back into her outline
      for (let i = 0; i < N * 3; i++) morphArr[i] = journeyArr[i] + (faceArr[i] - journeyArr[i]) * kf;
      mainGeo.setPositions(morphArr); morphed = true;
      const end = travelCam(1);
      const fs_ = finaleShot();
      camera.position.lerpVectors(end.pos, fs_.pos, kf);
      tmpLook.lerpVectors(end.look, fs_.look, kf);
      scene.fog.near = 14 + kf * 30; scene.fog.far = 42 + kf * 60;
    }
    mainGeo.instanceCount = N - 1;
    endArt.material.opacity = kf > 0 ? range(P, .93, .985) : 0;
    agentLines.forEach(a => { a.l.visible = kf < .3; });
    dust.position.y = Math.sin(t * .25) * .25;
    shadowLine.visible = kf < .2; shadowLine.material.opacity = (DARK ? .45 : .1) * (P < INTRO ? ki : 1 - range(kf, 0, .2));
    // gentle hand-held drift
    camera.position.x += Math.sin(t * .5) * .04; camera.position.y += Math.cos(t * .4) * .03;
    camera.lookAt(tmpLook);
    camera.updateMatrixWorld();
    placeHtmlArt(artOpacity);

    animated.forEach(a => a.update(u, t));

    // captions
    const cz = camera.position.z;
    caps.forEach(c => {
      let k = 0;
      if (c.p) k = Math.min(c.p[0] <= 0 ? 1 : range(P, c.p[0] - .015, c.p[0] + .01), c.p[1] > 1 ? 1 : 1 - range(P, c.p[1] - .015, c.p[1]));
      else if (P > INTRO && kf <= 0) { const cp = curve.getPointAt(u).z - 6; k = Math.min(range(-cp, -c.z[0], -c.z[0] + 1.2), 1 - range(-cp, -c.z[1] - 1.2, -c.z[1])); }
      c.el.style.opacity = k.toFixed(3);
      c.el.style.translate = `0 ${((1 - k) * 24).toFixed(1)}px`;
      c.el.classList.toggle('on', k > .5);
    });

    renderer.render(scene, camera);
    requestAnimationFrame(frame);
  }
  readScroll(); P = target;
  requestAnimationFrame(frame);
  document.addEventListener('languagechange', () => {});
}
