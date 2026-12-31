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
  // About: a river of letters flowing across the page, a sentence in motion
  river(b, t, o) {
    const v = visible(-4);
    const lane = Math.floor(b.seed * 4);
    const ph = (b.u + t * 0.02 + lane * 0.13) % 1;
    const x = (ph - 0.5) * v.w * 1.3;
    const wave = Math.sin(x * 0.45 + t * 0.7 + lane * 1.3);
    o.x = x;
    o.y = wave * v.h * 0.1 + (lane - 1.5) * (portrait ? 0.8 : 0.7) - v.h * (portrait ? 0.3 : 0.28);
    o.z = -3 - lane * 1.1 + Math.cos(x * 0.3 + t * 0.5) * 0.6;
    o.rx = (wave > 0.55 ? Math.PI : 0) + Math.cos(x * 0.45 + t * 0.7) * 0.5;
    o.ry = Math.sin(t * 0.4 + b.seed * 12) * 0.3; o.rz = wave * 0.25;
    o.s = portrait ? 0.4 : 0.5; o.tumble = 0; o.lit = 0;
  },
  // Experience: letters spiral up a slowly turning tower, one floor per year
  helix(b, t, o) {
    const v = visible(-4);
    const turns = 8;
    const ang = b.u * Math.PI * 2 * turns + t * 0.25;
    const r = portrait ? Math.min(1.5, v.w * 0.3) : 1.8;
    const cx = portrait ? v.w * 0.28 : -v.w * 0.36;
    o.x = cx + Math.cos(ang) * r;
    o.y = (b.u - 0.5) * v.h * 1.3;
    o.z = -4 + Math.sin(ang) * r;
    o.rx = b.seed > 0.85 ? Math.PI : 0; o.ry = -ang + Math.PI / 2; o.rz = 0;
    o.s = portrait ? 0.38 : 0.48; o.tumble = 0; o.lit = 0;
  },
  // Work: a staircase chart that keeps climbing, the top step of each column lit
  stairs(b, t, o) {
    const bob = Math.sin(t * 1.2 + b.stair.x * 0.8) * 0.06;
    o.x = b.stair.x; o.y = b.stair.y + bob; o.z = b.stair.z;
    o.rx = b.stairTop ? Math.PI : 0; o.ry = -0.35; o.rz = 0;
    o.s = stairCell * 0.86; o.tumble = 0; o.lit = 0;
  },
  // Skills: a spinning daisy wheel, the print head of old typewriters, made of letters
  ring(b, t, o) {
    const v = visible(-4);
    const ring = b.seed < 0.7 ? 0 : 1;
    const ang = b.u * Math.PI * 2 * (ring ? 1 : 1) + t * (ring ? -0.12 : 0.2);
    const R = (portrait ? v.w * 0.34 : 2.3) * (ring ? 0.55 : 1) + (b.seed % 0.1) * 2;
    const cx = portrait ? v.w * 0.22 : v.w * 0.28, cy = portrait ? v.h * 0.3 : v.h * 0.16;
    o.x = cx + Math.cos(ang) * R; o.y = cy + Math.sin(ang) * R;
    o.z = -4 + Math.sin(ang * 3 + t) * 0.35 - ring * 0.8;
    o.rx = (ring ? Math.PI : 0) + 0.25; o.ry = -0.3; o.rz = ang - Math.PI / 2;
    o.s = portrait ? 0.36 : 0.46; o.tumble = 0; o.lit = 0;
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
  { sel: '#about', fn: F.river, op: 0.5, opS: 0.34 },
  { sel: '#experience', fn: F.helix, op: 0.48, opS: 0.3 },
  { sel: '#work', fn: F.stairs, op: 0.55, opS: 0.32 },
  { sel: '#skills', fn: F.ring, op: 0.55, opS: 0.34 },
  { sel: '#contact', fn: F.contact, op: 0.42, opS: 0.22 },
].map(s => ({ ...s, el: document.querySelector(s.sel), a: 0, a2: 0 })).filter(s => s.el);

let tcTop = 0, tcH = 1, wordEnd = 0;
function measure() {
  const y = scrollY, vh = innerHeight;
  SCENES.forEach((s, i) => {
    const r = s.el.getBoundingClientRect();
    const top = r.top + y;
    if (i === 0) { s.a = 0; s.a2 = 0; }
    else if (s.hold) { s.a = top; s.a2 = top + r.height - vh; tcTop = top; tcH = r.height; wordEnd = s.a2; }
    else {
      const mid = top + Math.min(r.height, vh * 1.4) / 2 - vh / 2;
      s.a = Math.max(top - vh * 0.1, mid - vh * 0.25);
      s.a2 = Math.max(s.a, Math.min(top + r.height - vh * 0.9, mid + vh * 0.6));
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
let wordLift = 0, flipP = 0;
document.addEventListener('visibilitychange', () => { visibleNow = !document.hidden; if (visibleNow) { last = performance.now(); requestAnimationFrame(frame); } });

function frame(now) {
  if (!visibleNow) return;
  requestAnimationFrame(frame);
  const dt = Math.min((now - last) / 1000, 1 / 20); last = now;
  const t = (now - t0) / 1000;
  const k = 1 - Math.exp(-dt * 7);
  ys += (scrollY - ys) * k;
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

  // Type case details: flip wave while pinned, then the word rides up with the page
  const pTC = clamp((ys - tcTop) / Math.max(1, tcH - vh));
  flipP = map(pTC, 0.35, 0.8);
  const camZword = 12.8;
  wordLift = Math.max(0, ys - wordEnd) * (visible(0, camZword).h / vh);
  if (caption) caption.style.setProperty('--p', (map(pTC, 0.25, 0.45) * (1 - map(ys, wordEnd, wordEnd + vh * 0.5))).toFixed(3));
  if (eyebrowTC) eyebrowTC.style.setProperty('--p', map(ys, tcTop - vh * 0.4, tcTop).toFixed(3));
  uniforms.uGlow.value = SA.fn === F.word ? flipP * (1 - w) : 0;

  const opA = portrait ? SA.opS : SA.op, opB = portrait ? SB.opS : SB.op;
  const op = mix(opA, opB, w);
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
    SA.fn(b, t, oa);
    let wi = 0;
    if (w > 0) {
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
