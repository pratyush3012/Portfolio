/* Pratyush Sharma portfolio: "The type case"
   A field of 3D letterpress type blocks. In the hero they drift and react to the cursor.
   In the type case section they set themselves into one word, flip to orange, then scatter.
   Loaded only when motion is allowed and WebGL works. */
import {
  WebGLRenderer, Scene, PerspectiveCamera, InstancedMesh, BoxGeometry, ShaderMaterial,
  CanvasTexture, Object3D, Vector3, InstancedBufferAttribute, LinearFilter,
} from './vendor/three.module.min.js';

const root = document.documentElement;
const canvas = document.getElementById('type3d');
const hero = document.querySelector('.hero');
const tc = document.getElementById('typecase');
const contact = document.getElementById('contact');
const caption = document.querySelector('.typecase__caption');
const eyebrowTC = document.querySelector('.typecase__eyebrow');
if (!canvas || !hero || !tc) throw new Error('type3d: missing nodes');

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const map = (v, a, b) => clamp((v - a) / (b - a));
const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const easeOut = t => 1 - Math.pow(1 - t, 3);
const mix = (a, b, t) => a + (b - a) * t;
const rand = (() => { let s = 1234567; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();

const coarse = matchMedia('(pointer: coarse)').matches;
const small = () => innerWidth < 760;
const N = (coarse || innerWidth < 760) ? 210 : 440;
const WORD = 'ATTENTION';

/* ---------- Renderer ---------- */
let renderer;
try {
  renderer = new WebGLRenderer({ canvas, antialias: !coarse, alpha: true, powerPreference: 'high-performance' });
} catch (e) { throw new Error('type3d: no webgl'); }
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, coarse ? 1.5 : 1.75));
renderer.setClearColor(0x000000, 0);
const scene = new Scene();
const camera = new PerspectiveCamera(35, 1, 0.1, 80);
camera.position.set(0, 0, 14);

/* ---------- Glyph atlas: 8 x 8 cells ---------- */
await Promise.race([
  Promise.all([
    document.fonts.load('400 100px "Instrument Serif"'),
    document.fonts.load('italic 400 100px "Instrument Serif"'),
    document.fonts.load('700 100px "Inter Tight"'),
  ]),
  new Promise(r => setTimeout(r, 2500)),
]).catch(() => {});

const GLYPHS = [
  ...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').map(c => [c, '400', '']),
  ...'abcdefghijklmnopqrstuvwxyz'.split('').map(c => [c, '400', 'italic ']),
  ...'&?!✶#@₹%.,:;'.split('').map(c => [c, '400', '']),
];
const atlasCanvas = document.createElement('canvas');
atlasCanvas.width = atlasCanvas.height = 1024;
{
  const g = atlasCanvas.getContext('2d');
  g.fillStyle = '#000'; g.fillRect(0, 0, 1024, 1024);
  g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
  GLYPHS.forEach(([ch, w, it], i) => {
    const cx = (i % 8) * 128 + 64, cy = Math.floor(i / 8) * 128 + 70;
    g.font = `${it}${w} 104px "Instrument Serif", Georgia, serif`;
    g.fillText(ch, cx, cy);
  });
}
const atlas = new CanvasTexture(atlasCanvas);
atlas.minFilter = LinearFilter; atlas.generateMipmaps = false;

/* ---------- Blocks ---------- */
const geo = new BoxGeometry(1, 1, 0.38);
const aGlyph = new Float32Array(N), aSeed = new Float32Array(N), aInk = new Float32Array(N);
for (let i = 0; i < N; i++) {
  aGlyph[i] = Math.floor(rand() * GLYPHS.length);
  aSeed[i] = rand();
  aInk[i] = rand() < 0.11 ? 1 : 0;
}
geo.setAttribute('aGlyph', new InstancedBufferAttribute(aGlyph, 1));
geo.setAttribute('aSeed', new InstancedBufferAttribute(aSeed, 1));
geo.setAttribute('aInk', new InstancedBufferAttribute(aInk, 1));

const uniforms = {
  uAtlas: { value: atlas },
  uLight: { value: new Vector3(4, 5, 9) },
  uCam: { value: camera.position },
  uFogNear: { value: 12 }, uFogFar: { value: 26 },
  uGlow: { value: 0 },
};
const mat = new ShaderMaterial({
  uniforms,
  vertexShader: /* glsl */`
    attribute float aGlyph; attribute float aSeed; attribute float aInk;
    varying vec2 vUv; varying vec3 vN; varying vec3 vWN; varying vec3 vWP;
    varying float vGlyph; varying float vInk; varying float vSeed; varying float vDepth;
    void main() {
      vUv = uv; vN = normal; vGlyph = aGlyph; vInk = aInk; vSeed = aSeed;
      mat4 m = modelMatrix * instanceMatrix;
      vec4 wp = m * vec4(position, 1.0); vWP = wp.xyz;
      vWN = normalize(mat3(m) * normal);
      vec4 mv = viewMatrix * wp; vDepth = -mv.z;
      gl_Position = projectionMatrix * mv;
    }`,
  fragmentShader: /* glsl */`
    uniform sampler2D uAtlas; uniform vec3 uLight; uniform vec3 uCam;
    uniform float uFogNear; uniform float uFogFar; uniform float uGlow;
    varying vec2 vUv; varying vec3 vN; varying vec3 vWN; varying vec3 vWP;
    varying float vGlyph; varying float vInk; varying float vSeed; varying float vDepth;
    vec2 cell(vec2 uv, float g) {
      uv = clamp(uv, 0.04, 0.96);
      float c = mod(g, 8.0), r = floor(g / 8.0);
      return (vec2(c, 7.0 - r) + uv) / 8.0;
    }
    void main() {
      vec3 n = normalize(vWN);
      vec3 graphite = vec3(0.115, 0.104, 0.090);
      vec3 cream = vec3(0.953, 0.929, 0.886);
      vec3 orange = vec3(1.0, 0.353, 0.122);
      float e = min(min(vUv.x, 1.0 - vUv.x), min(vUv.y, 1.0 - vUv.y));
      float bevel = 0.62 + 0.38 * smoothstep(0.0, 0.09, e);
      vec3 col;
      float emissive = 0.0;
      if (vN.z > 0.5) {
        float a = texture2D(uAtlas, cell(vUv, vGlyph)).r;
        vec3 faceC = mix(vec3(0.135, 0.124, 0.108), orange, vInk);
        vec3 glyphC = mix(cream, vec3(0.06, 0.05, 0.04), vInk);
        col = mix(faceC, glyphC, a) * bevel;
        emissive = a * (1.0 - vInk) * 0.18;
      } else if (vN.z < -0.5) {
        float a = texture2D(uAtlas, cell(1.0 - vUv, mod(vGlyph + 11.0, 64.0))).r;
        col = mix(orange, vec3(0.08, 0.06, 0.05), a) * bevel;
        emissive = (1.0 - a) * (0.25 + uGlow * 0.45);
      } else {
        col = graphite * 1.2;
      }
      vec3 L = normalize(uLight - vWP);
      vec3 V = normalize(uCam - vWP);
      vec3 H = normalize(L + V);
      float dif = max(dot(n, L), 0.0);
      float spec = pow(max(dot(n, H), 0.0), 48.0) * 0.55;
      float hemi = 0.32 + 0.22 * n.y;
      vec3 lit = col * (hemi + dif * 1.05) + spec * vec3(1.0, 0.82, 0.62) + col * emissive;
      float rim = pow(1.0 - max(dot(n, V), 0.0), 3.0);
      lit += rim * orange * 0.22;
      float fog = smoothstep(uFogNear, uFogFar, vDepth);
      lit = mix(lit, vec3(0.051, 0.047, 0.039), fog);
      gl_FragColor = vec4(lit, 1.0);
    }`,
});
const mesh = new InstancedMesh(geo, mat, N);
mesh.frustumCulled = false;
scene.add(mesh);

/* ---------- Per block state ---------- */
const B = Array.from({ length: N }, (_, i) => ({
  p: new Vector3(0, 30, 0), push: new Vector3(), home: new Vector3(), word: new Vector3(), halo: false,
  rx: rand() * 6.28, ry: rand() * 6.28, rz: rand() * 6.28,
  sx: (rand() - .5) * 0.9, sy: (rand() - .5) * 0.9, sz: (rand() - .5) * 0.5,
  spin: 0, scale: 0.5, homeScale: 0.5, delay: rand() * 1.1, stag: 0, flipStag: 0,
  dir: new Vector3(rand() - .5, rand() - .5, rand() * 0.8 + 0.2).normalize(),
  seed: aSeed[i],
}));
let wordScale = 0.2;

function visible(z) {
  const h = 2 * Math.tan((camera.fov * Math.PI / 180) / 2) * (14 - z);
  return { w: h * camera.aspect, h };
}

function layout() {
  const W = innerWidth, H = innerHeight;
  camera.aspect = W / H; camera.updateProjectionMatrix();
  renderer.setSize(W, H, false);
  const portrait = W < H || small();

  // Cloud homes
  for (let i = 0; i < N; i++) {
    const b = B[i];
    let z = portrait ? mix(-10, 1.5, Math.pow(rand(), 1.4)) : mix(-11, 3, Math.pow(rand(), 0.9));
    const v = visible(z);
    let x, y = (rand() - .5) * v.h * 1.05;
    if (portrait) x = (rand() - .5) * v.w * 1.1;
    else {
      // Most blocks gather on the right, behind and around the photo. Few sit behind the headline.
      const r = rand();
      x = r < 0.68 ? mix(0.02, 0.6, rand()) * v.w : (rand() - .5) * v.w * 1.15;
      if (x < 0) z = Math.min(z, -4);
    }
    b.home.set(x, y, z);
    b.homeScale = mix(0.34, portrait ? 0.62 : 0.82, rand());
  }

  // Word targets: sample the word drawn on a canvas into a grid
  const zWord = 0;
  const v = visible(1.2);
  const wordW = v.w * (portrait ? 0.92 : 0.74);
  const c = document.createElement('canvas');
  const fs = 220;
  const g = c.getContext('2d');
  g.font = `700 ${fs}px "Inter Tight", system-ui, sans-serif`;
  const tw = Math.ceil(g.measureText(WORD).width) + 20;
  c.width = tw; c.height = Math.ceil(fs * 0.86);
  g.font = `700 ${fs}px "Inter Tight", system-ui, sans-serif`;
  g.fillStyle = '#fff'; g.textBaseline = 'middle'; g.textAlign = 'center';
  g.fillText(WORD, tw / 2, c.height / 2 + fs * 0.04);
  const data = g.getImageData(0, 0, c.width, c.height).data;
  const target = Math.floor(N * 0.86);
  const sample = step => {
    const pts = [];
    for (let y = step / 2; y < c.height; y += step)
      for (let x = step / 2; x < c.width; x += step)
        if (data[(Math.floor(y) * c.width + Math.floor(x)) * 4] > 140) pts.push([x, y]);
    return pts;
  };
  let lo = 2, hi = 80, pts = [];
  for (let k = 0; k < 18; k++) {
    const mid = (lo + hi) / 2; const s = sample(mid);
    if (s.length > target) lo = mid; else { hi = mid; pts = s; }
  }
  const step = hi;
  const k = wordW / tw;
  wordScale = step * k * 0.9;
  // Shuffle so blocks pick random letters of the word, then sort assignments for a left to right wave
  const order = [...Array(N).keys()].sort(() => rand() - .5);
  order.forEach((bi, j) => {
    const b = B[bi];
    if (j < pts.length) {
      const [px, py] = pts[j];
      b.word.set((px - tw / 2) * k, -(py - c.height / 2) * k + (portrait ? v.h * 0.04 : v.h * 0.03), zWord);
      b.halo = false;
      const xn = px / tw;
      b.stag = clamp(xn * 0.55 + rand() * 0.25);
      b.flipStag = xn;
    } else {
      const ang = rand() * Math.PI * 2, rad = mix(0.55, 0.75, rand());
      const vv = visible(-9);
      b.word.set(Math.cos(ang) * vv.w * rad, Math.sin(ang) * vv.h * rad, -9 - rand() * 3);
      b.halo = true;
      b.stag = rand() * 0.6; b.flipStag = rand();
    }
  });
  measure();
}

/* ---------- Scroll positions ---------- */
let heroH = 1, tcTop = 0, tcH = 1, contactTop = 1e9;
function measure() {
  const y = scrollY;
  heroH = hero.offsetHeight;
  const r = tc.getBoundingClientRect(); tcTop = r.top + y; tcH = r.height;
  if (contact) contactTop = contact.getBoundingClientRect().top + y;
}

/* ---------- Pointer ---------- */
const ptr = { x: 0, y: 0, nx: 0, ny: 0, active: false, burst: 0, bx: 0, by: 0 };
const toWorld = (cx, cy) => {
  const nx = (cx / innerWidth) * 2 - 1, ny = -(cy / innerHeight) * 2 + 1;
  const v = visible(0);
  return [nx * v.w / 2 + camera.position.x, ny * v.h / 2 + camera.position.y, nx, ny];
};
addEventListener('pointermove', e => {
  const [x, y, nx, ny] = toWorld(e.clientX, e.clientY);
  ptr.x = x; ptr.y = y; ptr.nx = nx; ptr.ny = ny; ptr.active = true;
}, { passive: true });
addEventListener('pointerdown', e => {
  const [x, y] = toWorld(e.clientX, e.clientY);
  ptr.bx = x; ptr.by = y; ptr.burst = 1;
}, { passive: true });
document.addEventListener('pointerleave', () => { ptr.active = false; });

/* ---------- Loop ---------- */
const dummy = new Object3D();
let last = performance.now(), t0 = last, visibleNow = true, camX = 0, camY = 0, smooth = { a: 0, f: 0, s: 0, h: 0, c: 0 };
document.addEventListener('visibilitychange', () => { visibleNow = !document.hidden; if (visibleNow) { last = performance.now(); requestAnimationFrame(frame); } });

function frame(now) {
  if (!visibleNow) return;
  requestAnimationFrame(frame);
  const dt = Math.min((now - last) / 1000, 1 / 20); last = now;
  const t = (now - t0) / 1000;
  const y = scrollY, vh = innerHeight;

  // Scroll states
  const pHero = clamp(y / heroH);
  const pTC = clamp((y - tcTop) / Math.max(1, tcH - vh));
  const tgtA = ease(map(y, tcTop - vh * 0.55, tcTop + (tcH - vh) * 0.42));
  const tgtF = map(pTC, 0.5, 0.82);
  const tgtS = map(y, tcTop + tcH - vh, tcTop + tcH - vh * 0.15);
  const tgtC = map(y + vh, contactTop + vh * 0.15, contactTop + vh * 0.9);
  const k = 1 - Math.exp(-dt * 6);
  smooth.a += (tgtA - smooth.a) * k; smooth.f += (tgtF - smooth.f) * k;
  smooth.s += (tgtS - smooth.s) * k; smooth.h += (pHero - smooth.h) * k; smooth.c += (tgtC - smooth.c) * k;
  const C = smooth.c, A = smooth.a * (1 - C), F = smooth.f * (1 - C), S = smooth.s * (1 - C);

  // Canvas visibility: full in hero and type case, gone in the reading sections, a dim return at contact
  const op = Math.max(1 - smooth.s * 1.15, C * (small() ? 0.22 : 0.42));
  canvas.style.opacity = op.toFixed(3);
  if (caption) caption.style.setProperty('--p', (map(pTC, 0.42, 0.62) * (1 - map(smooth.s, 0, 0.35))).toFixed(3));
  if (eyebrowTC) eyebrowTC.style.setProperty('--p', map(y, tcTop - vh * 0.4, tcTop).toFixed(3));
  uniforms.uGlow.value = F;
  if (op < 0.005) return;

  // Camera: dolly in through the hero, drift with the pointer
  const pn = ptr.active && !coarse ? ptr.nx : 0, pm = ptr.active && !coarse ? ptr.ny : 0;
  camX += (pn * 0.7 - camX) * k * 0.6; camY += (pm * 0.45 - camY) * k * 0.6;
  camera.position.set(camX, camY, 14 - smooth.h * 1.6 * (1 - A) - A * 1.2 + C * 1.2);
  camera.lookAt(0, 0, -2);

  // Blocks
  const burst = ptr.burst; ptr.burst *= Math.exp(-dt * 10);
  const R = small() ? 2.4 : 2.0;
  for (let i = 0; i < N; i++) {
    const b = B[i];
    const intro = easeOut(clamp((t - 0.25 - b.delay) / 1.4));
    // cloud position with slow drift
    const dx = Math.sin(t * 0.35 + b.seed * 40) * 0.35, dy = Math.cos(t * 0.28 + b.seed * 25) * 0.4;
    let cx = b.home.x + dx, cy = b.home.y + dy + (1 - intro) * 16, cz = b.home.z;
    // hero scroll pulls the cloud gently toward the centre
    const pull = smooth.h * 0.35 * (1 - C);
    cx = mix(cx, cx * 0.6, pull); cy = mix(cy, cy * 0.7, pull);
    // at the contact section the blocks come back as a quiet cloud on the right, away from the text
    if (C > 0) { cx = mix(cx, Math.abs(cx) * 0.85 + (small() ? 0 : 2.2), C); cz = mix(cz, cz - (small() ? 6 : 2.5), C); }
    const ai = ease(clamp((A * 1.45 - b.stag * 0.45)));
    const ax = mix(cx, b.word.x, ai), ay = mix(cy, b.word.y, ai), az = mix(cz, b.word.z, ai);
    // scatter after the type case
    const sc = S * S * 14;
    const tx = ax + b.dir.x * sc * 1.4, ty = ay + b.dir.y * sc, tz = az + b.dir.z * sc;

    // pointer push
    if (ptr.active || burst > 0.02) {
      const ex = b.p.x - ptr.x, ey = b.p.y - ptr.y;
      const d2 = ex * ex + ey * ey;
      if (ptr.active && d2 < R * R && b.p.z > -6) {
        const f = (1 - Math.sqrt(d2) / R) * 9 * dt;
        b.push.x += ex * f; b.push.y += ey * f; b.push.z += f * 0.8;
        b.spin += f * 2.2;
      }
      if (burst > 0.02) {
        const bx = b.p.x - ptr.bx, by = b.p.y - ptr.by, bd = Math.sqrt(bx * bx + by * by) + 0.3;
        if (bd < 4.5) {
          const f = burst * (4.5 - bd) * 1.6 * dt * 10;
          b.push.x += bx / bd * f; b.push.y += by / bd * f; b.push.z += f * 0.6; b.spin += f;
        }
      }
    }
    b.push.multiplyScalar(Math.exp(-dt * 2.6));
    b.spin *= Math.exp(-dt * 2.2);

    const kk = 1 - Math.exp(-dt * (5 + ai * 4));
    b.p.x += (tx + b.push.x - b.p.x) * kk;
    b.p.y += (ty + b.push.y - b.p.y) * kk;
    b.p.z += (tz + b.push.z - b.p.z) * kk;

    // rotation: tumbling in the cloud, square to the camera in the word, then a flip wave
    const tum = 1 - ai;
    const fi = b.halo ? 0 : ease(clamp(F * 1.7 - b.flipStag * 0.7));
    const rx = (b.rx + t * b.sx) * tum + fi * Math.PI + b.spin * 0.6;
    const ry = (b.ry + t * b.sy) * tum + b.spin * 0.4 + S * b.sx * 6;
    const rz = (b.rz + t * b.sz) * tum * 0.5 + S * b.sz * 4;
    const s = mix(b.homeScale, b.halo ? 0.4 : wordScale, ai) * mix(0.001, 1, intro);
    dummy.position.copy(b.p);
    dummy.rotation.set(rx, ry, rz);
    dummy.scale.setScalar(s);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
  }
  mesh.instanceMatrix.needsUpdate = true;
  // lamp follows the pointer a little
  uniforms.uLight.value.set(4 + pn * 5, 5 + pm * 3, 9);
  renderer.render(scene, camera);
}

let rz;
addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(layout, 160); });
addEventListener('load', measure);
new ResizeObserver(() => measure()).observe(document.body);

layout();
root.classList.add('has3d');
requestAnimationFrame(t => { last = t; frame(t); });
