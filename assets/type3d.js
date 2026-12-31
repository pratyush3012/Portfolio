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
const aLit = new Float32Array(N);
const litAttr = new InstancedBufferAttribute(aLit, 1);
geo.setAttribute('aLit', litAttr);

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
    attribute float aGlyph; attribute float aSeed; attribute float aInk; attribute float aLit;
    varying float vLit;
    varying vec2 vUv; varying vec3 vN; varying vec3 vWN; varying vec3 vWP;
    varying float vGlyph; varying float vInk; varying float vSeed; varying float vDepth;
    void main() {
      vUv = uv; vN = normal; vGlyph = aGlyph; vInk = aInk; vSeed = aSeed; vLit = aLit;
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
    varying float vGlyph; varying float vInk; varying float vSeed; varying float vDepth; varying float vLit;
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
        float ink = max(vInk, vLit);
        vec3 faceC = mix(vec3(0.135, 0.124, 0.108), orange, ink);
        vec3 glyphC = mix(cream, vec3(0.06, 0.05, 0.04), ink);
        col = mix(faceC, glyphC, a) * bevel;
        emissive = a * (1.0 - ink) * 0.18 + (1.0 - a) * vLit * 0.35;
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
  stair: new Vector3(), stairTop: 0,
  rx: rand() * 6.28, ry: rand() * 6.28, rz: rand() * 6.28,
  sx: (rand() - .5) * 0.9, sy: (rand() - .5) * 0.9, sz: (rand() - .5) * 0.5,
  spin: 0, homeScale: 0.5, delay: rand() * 1.1, stag: 0, flipStag: 0, morph: rand(),
  seed: aSeed[i], u: i / N,
}));

/* ---------- Keyboard layout for the skills scene ---------- */
const ROWS = ['&?!#@%.,:;', 'QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM'];
const KEYS = [];
ROWS.forEach((row, r) => {
  const off = [0, 0.25, 0.55, 1.05][r];
  [...row].forEach((ch, c) => KEYS.push({ ch, x: c + off - 4.75, y: (1.5 - r), seed: rand(), home: r === 2 }));
});
for (let c = 0; c < 6; c++) KEYS.push({ ch: '.', x: c * 1.0 - 1.75, y: -2.5, seed: rand(), wide: 1 });
const keyIndex = new Int16Array(N).fill(-1);
KEYS.forEach((k, i) => {
  const bi = Math.floor(i * (N / KEYS.length));
  keyIndex[bi] = i;
  const gi = GLYPHS.findIndex(g => g[0] === k.ch);
  if (gi >= 0) aGlyph[bi] = gi;
});
geo.attributes.aGlyph.needsUpdate = true;
B.forEach((b, i) => { b.idx = i; });
let wordScale = 0.2;
let portrait = false;

function visible(z, camZ = 14) {
  const h = 2 * Math.tan((camera.fov * Math.PI / 180) / 2) * (camZ - z);
  return { w: h * camera.aspect, h };
}

function layout() {
  const W = innerWidth, H = innerHeight;
  camera.aspect = W / H; camera.updateProjectionMatrix();
  renderer.setSize(W, H, false);
  portrait = W < H || small();

  // Hero cloud homes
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
  const k = wordW / tw;
  wordScale = hi * k * 0.9;
  const order = [...Array(N).keys()].sort(() => rand() - .5);
  order.forEach((bi, j) => {
    const b = B[bi];
    if (j < pts.length) {
      const [px, py] = pts[j];
      b.word.set((px - tw / 2) * k, -(py - c.height / 2) * k + v.h * (portrait ? 0.04 : 0.03), 0);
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

  // Work section: a 3D staircase that climbs to the right, like a ranking chart going up
  {
    const vs = visible(-4);
    const cols = portrait ? 9 : 13, depth = portrait ? 2 : 3;
    const cell = (vs.w * (portrait ? 0.85 : 0.44)) / cols;
    const slots = [];
    for (let col = 0; col < cols; col++) {
      const h = Math.max(1, Math.round(1 + col * (portrait ? 1.1 : 0.82)));
      for (let r = 0; r < h; r++) for (let d = 0; d < depth; d++) slots.push([col, r, d, r === h - 1]);
    }
    const ord = [...Array(N).keys()].sort((a, b2) => B[a].seed - B[b2].seed);
    ord.forEach((bi, j) => {
      const b = B[bi];
      if (j < slots.length) {
        const [col, r, d, top] = slots[j];
        b.stair.set((col - (cols - 1) / 2) * cell + (portrait ? 0 : vs.w * 0.22), -vs.h * 0.48 + r * cell * 0.92, -4 - d * cell);
        b.stairTop = top ? 1 : 0;
      } else {
        b.stair.set((rand() - .5) * vs.w * 1.2, (rand() - .5) * vs.h, -9 - rand() * 4);
        b.stairTop = 0;
      }
    });
    stairCell = cell;
  }
  measure();
}
let stairCell = 0.5;

/* ---------- Scenes, one per section, blocks morph from one to the next ---------- */
const out = [{}, {}];
const F = {
  // Hero: a loose cloud that drifts and rains in on load
  cloud(b, t, o) {
    const intro = easeOut(clamp((t - 0.25 - b.delay) / 1.4));
    o.x = b.home.x + Math.sin(t * 0.35 + b.seed * 40) * 0.35;
    o.y = b.home.y + Math.cos(t * 0.28 + b.seed * 25) * 0.4 + (1 - intro) * 16;
    o.z = b.home.z;
    o.rx = b.rx + t * b.sx; o.ry = b.ry + t * b.sy; o.rz = (b.rz + t * b.sz) * 0.5;
    o.s = b.homeScale * mix(0.001, 1, intro); o.tumble = 1; o.lit = 0;
  },
  // Type case: the word holds its shape, flips to orange, then rides up with the page
  word(b, t, o) {
    o.x = b.word.x; o.y = b.word.y + wordLift; o.z = b.word.z;
    o.lit = b.halo ? 0 : ease(clamp(flipP * 1.7 - b.flipStag * 0.7));
    o.rx = 0; o.ry = 0; o.rz = 0;
    o.s = b.halo ? 0.4 : wordScale; o.tumble = 0;
  },
  // About: a type tornado. Attention gets pulled in, faster when you scroll faster
  tornado(b, t, o) {
    const v = visible(-1);
    const h = b.u;
    const cx = (portrait || curBig) ? 0 : v.w * 0.3;
    const rMax = curBig ? Math.min(v.w * 0.42, 4.6) : (portrait ? 1.15 : 2.3);
    const r = mix(0.2, rMax, Math.pow(h, 1.3)) + (b.seed - 0.5) * 0.35;
    const a = b.seed * 40 + t * (1.5 - h * 0.7) * (1 + vel * 2.2) + curBig * curP * 9;
    o.x = cx + Math.cos(a) * r + Math.sin(h * 7 + t * 1.3) * 0.35 * h;
    o.y = (h - 0.5) * v.h * 1.15;
    o.z = -1 + Math.sin(a) * r + curBig * Math.pow(curP, 1.6) * 11;
    o.rx = t * b.sx * 3 + a; o.ry = a * 0.5; o.rz = t * b.sz * 2;
    o.s = mix(0.26, portrait ? 0.46 : 0.6, h) * (0.8 + b.seed * 0.4) * (curBig ? 1.35 : 1); o.tumble = 0;
    o.lit = b.seed > 0.74 ? 1 : 0;
  },
  // Experience: a newsroom deadline clock built from letters. The hands run with your scroll
  clock(b, t, o) {
    const v = visible(-2);
    const Rc = curBig ? Math.min(v.h * 0.3, v.w * 0.4) : (portrait ? v.w * 0.36 : Math.min(2.3, v.w * 0.135));
    const cx = (portrait || curBig) ? 0 : v.w * 0.32, cy = curBig ? v.h * 0.09 : -v.h * 0.02;
    const mA = Math.PI / 2 - clockSpin - t * 0.2 - curBig * curP * Math.PI * 2 * 6;
    const tick = Math.floor(t);
    const sA = Math.PI / 2 - (tick + easeOut(clamp((t - tick) * 6))) * (Math.PI * 2 / 60);
    const u = b.u;
    let lx, ly, lit = 0, sc = (portrait ? 0.3 : 0.38) * (curBig ? 1.45 : 1), rot = 0;
    if (u < 0.5) { const a = u / 0.5 * Math.PI * 2; const R = Rc + (b.seed > 0.55 ? 0.34 : 0); lx = Math.cos(a) * R; ly = Math.sin(a) * R; rot = a; }
    else if (u < 0.64) { const q = (u - 0.5) / 0.14; const kk = Math.floor(q * 12); const d = (q * 12) % 1; const a = kk / 12 * Math.PI * 2; const R = Rc - 0.35 - d * 0.6; lx = Math.cos(a) * R; ly = Math.sin(a) * R; lit = 1; rot = a; }
    else if (u < 0.82) { const d = (u - 0.64) / 0.18; const side = b.seed > 0.5 ? 0.12 : -0.12; lx = Math.cos(mA) * d * Rc * 0.86 - Math.sin(mA) * side; ly = Math.sin(mA) * d * Rc * 0.86 + Math.cos(mA) * side; lit = 1; rot = mA; sc *= 0.9; }
    else if (u < 0.93) { const hA = mA / 12 + 1.1; const d = (u - 0.82) / 0.11; const side = b.seed > 0.5 ? 0.14 : -0.14; lx = Math.cos(hA) * d * Rc * 0.55 - Math.sin(hA) * side; ly = Math.sin(hA) * d * Rc * 0.55 + Math.cos(hA) * side; rot = hA; }
    else { const d = (u - 0.93) / 0.07; lx = Math.cos(sA) * d * Rc * 0.95; ly = Math.sin(sA) * d * Rc * 0.95; lit = d > 0.8 ? 1 : 0; sc *= 0.7; rot = sA; }
    const tilt = curBig ? Math.sin(t * 0.4) * 0.15 : (portrait ? 0.2 : -0.32);
    o.x = cx + lx * Math.cos(tilt); o.y = cy + ly; o.z = -2 - lx * Math.sin(tilt);
    o.rx = 0; o.ry = tilt; o.rz = rot - Math.PI / 2;
    o.s = sc; o.tumble = 0; o.lit = lit;
  },
  // Work: "moved the needle", literally. A gauge of letters whose needle swings up as you read
  gauge(b, t, o) {
    const v = visible(-2);
    const Rg = curBig ? Math.min(v.w * 0.36, v.h * 0.38) : (portrait ? v.w * 0.27 : Math.min(2.4, v.w * 0.14));
    const cx = (portrait || curBig) ? 0 : v.w * 0.3, cy = curBig ? -v.h * 0.46 : (portrait ? -v.h * 0.08 : -v.h * 0.12);
    const nA = needleA;
    const u = b.u;
    let x, y, z = 0, lit = 0, sc = (portrait ? 0.32 : 0.42) * (curBig ? 1.5 : 1), rot = 0, rx = 0, ry = 0;
    if (u < 0.58) {
      const layer = Math.floor(b.seed * 3);
      const a = Math.PI - (u / 0.58) * Math.PI;
      const R = Rg + layer * 0.4;
      x = Math.cos(a) * R; y = Math.sin(a) * R; rot = a - Math.PI / 2;
      lit = a >= nA - 0.02 ? 1 : 0;
      z = lit ? Math.sin(t * 4 + u * 30) * 0.12 : 0;
    } else if (u < 0.76) {
      const d = (u - 0.58) / 0.18; const side = b.seed > 0.5 ? 0.1 : -0.1;
      x = Math.cos(nA) * d * Rg * 1.02 - Math.sin(nA) * side * (1 - d);
      y = Math.sin(nA) * d * Rg * 1.02 + Math.cos(nA) * side * (1 - d);
      lit = 1; rot = nA - Math.PI / 2; sc *= mix(1.1, 0.7, d);
    } else if (u < 0.84) {
      const a = b.seed * 20 + t; const r = 0.2 + b.seed * 0.35;
      x = Math.cos(a) * r; y = Math.sin(a) * r * 0.8; z = 0.3; sc *= 1.2; rx = t * 2 + b.seed * 6; ry = t;
    } else {
      // sparks flying off the needle tip
      const life = (t * 0.6 + b.seed * 7) % 1;
      const tipX = Math.cos(nA) * Rg * 1.05, tipY = Math.sin(nA) * Rg * 1.05;
      const dir = b.seed * 6.28;
      x = tipX + Math.cos(dir) * life * 1.8; y = tipY + Math.sin(dir) * life * 1.4 + life * life * 0.8; z = life * 1.5;
      sc *= (1 - life) * 0.9; rx = t * 5 + b.seed * 10; ry = t * 4; lit = b.seed > 0.4 ? 1 : 0;
    }
    o.x = cx + x; o.y = cy + y; o.z = -2 + z;
    o.rx = rx; o.ry = ry + ((portrait || curBig) ? 0 : 0.2); o.rz = rot;
    o.s = sc; o.tumble = 0; o.lit = lit;
  },
  // Skills: a keyboard made of letter keys. Keys press as if someone is typing, and the typed letters float up
  keys(b, t, o) {
    const v = visible(-1);
    const kz = curBig ? Math.min(v.w / 11.5, 1.05) : (portrait ? v.w / 11 : Math.min(0.56, v.w * 0.034));
    const cx = (portrait || curBig) ? 0 : v.w * 0.3, cy = curBig ? v.h * 0.03 : (portrait ? -v.h * 0.12 : -v.h * 0.24);
    const tilt = curBig ? 0.85 - curP * 0.35 : 1.0;
    const place = (lx, ly, lz) => {
      o.x = cx + lx; o.y = cy + ly * Math.cos(tilt) + lz * Math.sin(tilt); o.z = -1 - ly * Math.sin(tilt) + lz * Math.cos(tilt);
    };
    const ki = keyIndex[b.idx];
    if (ki >= 0) {
      const k = KEYS[ki];
      const beat = t * 5.5 * (1 + vel * 1.5);
      const press = Math.pow(Math.max(0, Math.sin(beat + k.seed * 37)), 24);
      place(k.x * kz, k.y * kz, -press * 0.22);
      o.rx = -tilt; o.ry = 0; o.rz = 0;
      o.s = kz * 0.9 * (k.wide || 1); o.tumble = 0; o.lit = press > 0.4 ? 1 : (k.home ? 0.0 : 0);
      if (k.wide) { o.s = kz * 0.9; }
      return;
    }
    // a typed letter rising from a key
    const life = (t * 0.22 + b.seed * 5) % 1;
    const src = KEYS[Math.floor(b.seed * 997) % KEYS.length];
    place(src.x * kz, src.y * kz, 0.2);
    o.x += Math.sin(b.seed * 40 + life * 3) * life * (portrait ? 1.2 : 1.6);
    o.y += life * v.h * (curBig ? 1.15 : 0.95);
    o.z += life * (curBig ? 6 : 2.5);
    o.rx = t * b.sx * 4; o.ry = t * b.sy * 4; o.rz = life * 3;
    o.s = (portrait ? 0.32 : 0.42) * (curBig ? 1.5 : 1) * Math.sin(Math.min(1, life * 1.15) * Math.PI) * 1.2;
    o.tumble = 0; o.lit = b.seed > 0.62 ? 1 : 0;
  },
  // Contact: the cloud comes back, quieter, on the right, away from the text
  contact(b, t, o) {
    F.cloud(b, t, o);
    o.x = Math.abs(o.x) * 0.85 + (portrait ? 0 : 2.2);
    o.z = o.z - (portrait ? 6 : 2.5);
  },
};

/* ---------- Scroll anchors ---------- */
const SCENES = [
  { sel: '.hero', fn: F.cloud, op: 1, opS: 1 },
  { sel: '#typecase', fn: F.word, op: 1, opS: 1, hold: true },
  { sel: '#ch-about', fn: F.tornado, op: 1, opS: 1, hold: true, big: 1 },
  { sel: '#about', fn: F.tornado, op: 1, opS: 0.55 },
  { sel: '#ch-exp', fn: F.clock, op: 1, opS: 1, hold: true, big: 1 },
  { sel: '#experience', fn: F.clock, op: 1, opS: 0.5 },
  { sel: '#ch-work', fn: F.gauge, op: 1, opS: 1, hold: true, big: 1 },
  { sel: '#work', fn: F.gauge, op: 1, opS: 0.55 },
  { sel: '#ch-skills', fn: F.keys, op: 1, opS: 1, hold: true, big: 1 },
  { sel: '#skills', fn: F.keys, op: 1, opS: 0.55 },
  { sel: '#contact', fn: F.contact, op: 0.42, opS: 0.22 },
].map(s => ({ ...s, el: document.querySelector(s.sel), a: 0, a2: 0 })).filter(s => s.el);

let tcTop = 0, tcH = 1, wordEnd = 0;
function measure() {
  const y = scrollY, vh = innerHeight;
  SCENES.forEach((s, i) => {
    const r = s.el.getBoundingClientRect();
    const top = r.top + y;
    if (i === 0) { s.a = 0; s.a2 = 0; }
    else if (s.hold) { s.a = top; s.a2 = top + r.height - vh; if (s.fn === F.word) { tcTop = top; tcH = r.height; wordEnd = s.a2; } }
    else {
      const mid = top + Math.min(r.height, vh * 1.4) / 2 - vh / 2;
      s.a = Math.max(top - vh * 0.1, mid - vh * 0.25);
      s.a2 = Math.max(s.a, top + r.height - vh * 0.75);
      s.gapA = top + r.height - vh * 1.2; s.gapB = top + r.height - vh * 0.85;
    }
  });
  const last = SCENES[SCENES.length - 1];
  last.a2 = 1e9;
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
let last = performance.now(), t0 = last, visibleNow = true, camX = 0, camY = 0, ys = scrollY, heroS = 0;
let curBig = 0, curP = 0;
const chRank = document.getElementById('chRank');
let wordLift = 0, flipP = 0, vel = 0, lastYs = scrollY, clockSpin = 0, needleA = Math.PI, needleV = 0;
document.addEventListener('visibilitychange', () => { visibleNow = !document.hidden; if (visibleNow) { last = performance.now(); requestAnimationFrame(frame); } });

function frame(now) {
  if (!visibleNow) return;
  requestAnimationFrame(frame);
  const dt = Math.min((now - last) / 1000, 1 / 20); last = now;
  const t = (now - t0) / 1000;
  const k = 1 - Math.exp(-dt * 7);
  ys += (scrollY - ys) * k;
  // scroll speed, used to spin and type faster
  const sp = Math.min(3, Math.abs(ys - lastYs) / Math.max(dt, 0.001) / 1500); lastYs = ys;
  vel += (sp - vel) * (1 - Math.exp(-dt * 4));
  clockSpin = ys / innerHeight * 1.6;
  {
    const ws = SCENES.find(x => x.fn === F.gauge && x.big);
    const wp = ws ? clamp((ys - ws.a) / Math.max(1, (ws.a2 - ws.a) * 0.8)) : 0;
    if (chRank) chRank.textContent = String(Math.round(23 - 19 * wp));
    const target = Math.PI - wp * Math.PI * 0.94;
    needleV += ((target - needleA) * 60 - needleV * 9) * dt;
    needleA += needleV * dt;
  }
  const vh = innerHeight;

  // Which two scenes are we between, and how far along
  let ia = 0, w = 0;
  for (let i = 0; i < SCENES.length; i++) {
    const s = SCENES[i], n = SCENES[i + 1];
    if (ys < s.a2 || !n) { ia = i; w = 0; break; }
    if (ys < n.a) {
      ia = i;
      if (i === 0) { const h0 = SCENES[0].el.offsetHeight; w = ease(map(ys, h0 * 0.28, Math.max(h0 * 0.28 + 1, n.a - innerHeight * 0.5))); }
      else w = ease(map((ys - s.a2) / Math.max(1, n.a - s.a2), 0.15, 0.85));
      break;
    }
  }
  const SA = SCENES[ia], SB = SCENES[Math.min(ia + 1, SCENES.length - 1)];
  SCENES.forEach(sc => {
    if (!sc.big) return;
    sc.p = clamp((ys - sc.a) / Math.max(1, sc.a2 - sc.a));
    const cap = sc.cap || (sc.cap = sc.el.querySelector('.chapter__caption'));
    if (cap) cap.style.setProperty('--p', (map(ys, sc.a - vh * 0.35, sc.a + (sc.a2 - sc.a) * 0.12) * (1 - map(ys, sc.a2 - vh * 0.05, sc.a2 + vh * 0.35))).toFixed(3));
  });

  // Type case details: flip wave while pinned, then the word rides up with the page
  const pTC = clamp((ys - tcTop) / Math.max(1, tcH - vh));
  flipP = map(pTC, 0.35, 0.8);
  const camZword = 12.8;
  wordLift = Math.max(0, ys - wordEnd) * (visible(0, camZword).h / vh);
  if (caption) caption.style.setProperty('--p', (map(pTC, 0.25, 0.45) * (1 - map(ys, wordEnd, wordEnd + vh * 0.5))).toFixed(3));
  if (eyebrowTC) eyebrowTC.style.setProperty('--p', map(ys, tcTop - vh * 0.4, tcTop).toFixed(3));
  uniforms.uGlow.value = SA.fn === F.word ? flipP * (1 - w) : 0;

  const opA = portrait ? SA.opS : SA.op, opB = portrait ? SB.opS : SB.op;
  let op = mix(opA, opB, w);
  // phones: the scene gets its own open stretch at the end of each section, shown at full strength there
  if (portrait && SA.gapA !== undefined && w === 0) op = mix(op, 0.95, map(ys, SA.gapA, SA.gapB));
  canvas.style.opacity = op.toFixed(3);
  if (op < 0.005) return;

  // Camera: dolly in through the hero, closer for the word, drift with the pointer
  heroS += (clamp(scrollY / Math.max(1, SCENES[1].a)) - heroS) * k;
  const camZ = (fn => fn === F.cloud ? 14 - heroS * 1.2 : fn === F.word ? camZword : 14);
  const pn = ptr.active && !coarse ? ptr.nx : 0, pm = ptr.active && !coarse ? ptr.ny : 0;
  camX += (pn * 0.7 - camX) * k * 0.6; camY += (pm * 0.45 - camY) * k * 0.6;
  camera.position.set(camX, camY, mix(camZ(SA.fn), camZ(SB.fn), w));
  camera.lookAt(0, 0, -2);

  // Blocks
  const burst = ptr.burst; ptr.burst *= Math.exp(-dt * 10);
  const R = small() ? 2.4 : 2.0;
  const oa = out[0], ob = out[1];
  const inWord = (SA.fn === F.word && w < 0.98) || (SB.fn === F.word && w > 0.02);
  for (let i = 0; i < N; i++) {
    const b = B[i];
    curBig = SA.big || 0; curP = SA.p || 0;
    SA.fn(b, t, oa);
    let wi = 0;
    if (w > 0) {
      curBig = SB.big || 0; curP = SB.p || 0;
      SB.fn(b, t, ob);
      // the word sets in a left to right wave, other scenes in a looser stagger
      const st = (SA.fn === F.cloud && SB.fn === F.word) ? b.stag : b.morph;
      wi = ease(clamp(w * 1.5 - st * 0.5));
    }
    const tx = mix(oa.x, w > 0 ? ob.x : 0, wi), ty = mix(oa.y, w > 0 ? ob.y : 0, wi), tz = mix(oa.z, w > 0 ? ob.z : 0, wi);
    const rx = mix(oa.rx, w > 0 ? ob.rx : 0, wi), ry = mix(oa.ry, w > 0 ? ob.ry : 0, wi), rz = mix(oa.rz, w > 0 ? ob.rz : 0, wi);
    const s = mix(oa.s, w > 0 ? ob.s : 0, wi);
    aLit[i] = mix(oa.lit || 0, w > 0 ? (ob.lit || 0) : 0, wi);

    // pointer push
    if (ptr.active || burst > 0.02) {
      const ex = b.p.x - ptr.x, ey = b.p.y - ptr.y;
      const d2 = ex * ex + ey * ey;
      if (ptr.active && d2 < R * R && b.p.z > -6 && !inWord) {
        const f = (1 - Math.sqrt(d2) / R) * 9 * dt;
        b.push.x += ex * f; b.push.y += ey * f; b.push.z += f * 0.8;
        b.spin += f * 2.2;
      }
      if (burst > 0.02 && !inWord) {
        const bx = b.p.x - ptr.bx, by = b.p.y - ptr.by, bd = Math.sqrt(bx * bx + by * by) + 0.3;
        if (bd < 4.5) {
          const f = burst * (4.5 - bd) * 1.6 * dt * 10;
          b.push.x += bx / bd * f; b.push.y += by / bd * f; b.push.z += f * 0.6; b.spin += f;
        }
      }
    }
    b.push.multiplyScalar(Math.exp(-dt * 2.6));
    b.spin *= Math.exp(-dt * 2.2);

    const kk = 1 - Math.exp(-dt * 7);
    b.p.x += (tx + b.push.x - b.p.x) * kk;
    b.p.y += (ty + b.push.y - b.p.y) * kk;
    b.p.z += (tz + b.push.z - b.p.z) * kk;

    dummy.position.copy(b.p);
    dummy.rotation.set(rx + b.spin * 0.6, ry + b.spin * 0.4, rz);
    dummy.scale.setScalar(Math.max(0.0001, s));
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
  }
  mesh.instanceMatrix.needsUpdate = true;
  litAttr.needsUpdate = true;
  uniforms.uLight.value.set(4 + pn * 5, 5 + pm * 3, 9);
  renderer.render(scene, camera);
}

let rzT;
addEventListener('resize', () => { clearTimeout(rzT); rzT = setTimeout(layout, 160); });
addEventListener('load', measure);
new ResizeObserver(() => measure()).observe(document.body);

layout();
root.classList.add('has3d');
requestAnimationFrame(t => { last = t; frame(t); });
