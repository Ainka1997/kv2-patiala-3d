// KV No.2 PLW Patiala: the campus, built in metres.
// x = east along the front of the school, z = south towards the road, origin near the porch.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Sky } from 'three/addons/objects/Sky.js';

let seed = 11;
const R = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const rr = (a, b) => a + (b - a) * R();

/* ---------- textures ---------- */
function canvas(w, h, f) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  f(c.getContext('2d'), w, h); return c;
}
function tex(c, metres, srgb = true) {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
  if (metres) t.repeat.set(1 / metres, 1 / metres);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
// speckles plus soft blotches, wrapped at the edges so it tiles
function grain(base, spread, n, blot, blotA, extra) {
  return canvas(512, 512, (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 46; i++) {
      const x = R() * w, y = R() * h, r = rr(30, 120);
      for (const dx of [-w, 0, w]) for (const dy of [-h, 0, h]) {
        const q = g.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r);
        const c = blot[i % blot.length];
        q.addColorStop(0, `rgba(${c},${blotA})`); q.addColorStop(1, `rgba(${c},0)`);
        g.fillStyle = q; g.fillRect(x + dx - r, y + dy - r, 2 * r, 2 * r);
      }
    }
    if (extra) extra(g, w, h);
    const d = g.getImageData(0, 0, w, h), a = d.data;
    for (let i = 0; i < a.length; i += 4) { const v = (R() - .5) * spread; a[i] += v; a[i + 1] += v; a[i + 2] += v; }
    g.putImageData(d, 0, 0);
  });
}
// cut-out texture whose edges keep the leaf colour and whose small mips keep their coverage
function cutout(c, cut) {
  let w = c.width, h = c.height; const src = c.getContext('2d').getImageData(0, 0, w, h).data, d = new Uint8Array(w * h * 4);
  let sr = 0, sg = 0, sb = 0, n = 0, cover = 0;
  for (let i = 0; i < src.length; i += 4) if (src[i + 3] > 200) { sr += src[i]; sg += src[i + 1]; sb += src[i + 2]; n++; }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4, j = ((h - 1 - y) * w + x) * 4, a = src[i + 3]; if (a > cut * 255) cover++; d[j] = a > 60 ? src[i] : sr / n; d[j + 1] = a > 60 ? src[i + 1] : sg / n; d[j + 2] = a > 60 ? src[i + 2] : sb / n; d[j + 3] = a; }
  cover /= w * h; const mips = [{ data: d, width: w, height: h }]; let q = d;
  while (w > 1 || h > 1) {
    const W = Math.max(1, w >> 1), H = Math.max(1, h >> 1), o = new Uint8Array(W * H * 4);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) for (let k = 0; k < 4; k++) { let v = 0; for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) v += q[(Math.min(h - 1, y * 2 + b) * w + Math.min(w - 1, x * 2 + a)) * 4 + k]; o[(y * W + x) * 4 + k] = v / 4; }
    const al = []; for (let i = 3; i < o.length; i += 4) al.push(o[i]); al.sort((a, b) => b - a); const t = Math.max(8, al[Math.min(al.length - 1, Math.floor(cover * al.length))]), f = cut * 255 / t;
    const out = o.slice(); for (let i = 3; i < out.length; i += 4) out[i] = Math.min(255, out[i] * f); mips.push({ data: out, width: W, height: H }); q = o; w = W; h = H;
  }
  const t = new THREE.DataTexture(d, c.width, c.height); t.mipmaps = mips; t.generateMipmaps = false; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.needsUpdate = true; return t;
}
function leafCard(kind) {
  return canvas(256, 256, (g) => {
    const pal = {
      broad: ['#2c4d1d', '#3a6424', '#4a7a2c', '#5b8c36', '#274318'],
      light: ['#4f8030', '#66983b', '#7cae49', '#8fbd58', '#436f2a'],
      hedge: ['#244a22', '#31602a', '#3f7434', '#4d8640'],
      vine: ['#34461f', '#46592a', '#5a6d35', '#6d4a34', '#3b5224'],
    }[kind];
    const n = { broad: 70, light: 150, hedge: 190, vine: 120 }[kind];
    const L = { broad: 40, light: 20, hedge: 17, vine: 22 }[kind];
    for (let i = 0; i < n; i++) {
      const a = R() * 6.283, d = Math.sqrt(R()) * 104, x = 128 + Math.cos(a) * d, y = 128 + Math.sin(a) * d;
      g.save(); g.translate(x, y); g.rotate(a + rr(-1, 1)); g.fillStyle = pal[Math.floor(R() * pal.length)];
      const l = L * rr(.7, 1.2), w = l * (kind === 'broad' ? .3 : .34);
      g.beginPath(); g.moveTo(-l / 2, 0); g.quadraticCurveTo(0, -w, l / 2, 0); g.quadraticCurveTo(0, w, -l / 2, 0); g.fill();
      g.strokeStyle = 'rgba(200,225,140,.25)'; g.lineWidth = 1; g.beginPath(); g.moveTo(-l / 2, 0); g.lineTo(l / 2, 0); g.stroke();
      g.restore();
    }
  });
}
function frondCard() {
  return canvas(512, 128, (g, w, h) => {
    g.strokeStyle = '#8a9a4a'; g.lineWidth = 5; g.beginPath(); g.moveTo(0, 64); g.lineTo(w, 64); g.stroke();
    for (let i = 0; i < 150; i++) {
      const x = 20 + (i / 150) * 480, s = i % 2 ? 1 : -1, l = 60 * Math.sin(Math.PI * (.12 + .84 * x / w));
      g.strokeStyle = ['#3d6b2a', '#55853a', '#2f5722', '#6b9a48'][i % 4]; g.lineWidth = 4.2;
      g.beginPath(); g.moveTo(x, 64); g.lineTo(Math.min(w, x + l * .6), 64 + s * l); g.stroke();
    }
  });
}
function grassCard() {
  return canvas(256, 128, (g, w, h) => {
    for (let i = 0; i < 90; i++) {
      const x = R() * w, t = rr(45, 118), b = rr(-14, 14);
      g.fillStyle = ['#7d9548', '#8ca553', '#9db565', '#718a40', '#aebd74'][i % 5];
      g.beginPath(); g.moveTo(x - 2.6, h); g.quadraticCurveTo(x + b * .3, h - t * .6, x + b, h - t); g.quadraticCurveTo(x + b * .3 + 3, h - t * .5, x + 2.6, h); g.fill();
    }
  });
}

/* ---------- campus ---------- */
export async function buildCampus(renderer, opts = {}) {
  seed = 11;
  const scene = new THREE.Scene(); scene.name = 'KV2_PLW_Patiala';
  const load = (n) => new THREE.TextureLoader().loadAsync((opts.texPath || 'tex/') + n + '.jpg').then((t) => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; });
  const [tGate, tFront, tWel, tM1, tM2, tRang, tBanner, tArt, tPhotos, tNotice, tFrames, tClock, tQuote] = await Promise.all(['gate', 'front', 'wel', 'm1', 'm2', 'rang', 'banner', 'art', 'photos', 'notice', 'frames', 'clock', 'quote'].map(load));

  const std = (name, o) => Object.assign(new THREE.MeshStandardMaterial({ roughness: .9, metalness: 0, ...o }), { name });
  const streaks = (g, w, h) => { for (let i = 0; i < 26; i++) { const x = R() * w, y = R() * h * .6, l = rr(60, 260), q = g.createLinearGradient(0, y, 0, y + l); q.addColorStop(0, 'rgba(110,90,60,.16)'); q.addColorStop(1, 'rgba(110,90,60,0)'); g.fillStyle = q; g.fillRect(x, y, rr(2, 10), l); } };
  const M = {
    cream: std('Cream plaster', { map: tex(grain('#efe2c4', 10, 0, ['255,240,205', '205,175,130'], .14, streaks), 6) }),
    red: std('Red-brown band', { map: tex(grain('#a4513a', 14, 0, ['200,120,92', '150,80,60'], .18), 3) }),
    yellow: std('Yellow column', { map: tex(grain('#e0b04a', 12, 0, ['240,200,110', '190,140,60'], .2), 3) }),
    wall: std('Old boundary wall', { map: tex(grain('#d8c49a', 16, 0, ['240,225,185', '130,115,90', '95,88,72'], .3, streaks), 5) }),
    plinth: std('Plinth', { map: tex(grain('#b9ab8d', 18, 0, ['150,140,115', '215,205,175'], .3), 4) }),
    concrete: std('Concrete', { map: tex(grain('#a9a59a', 18, 0, ['130,126,116', '200,196,184'], .28), 5) }),
    roof: std('Roof', { map: tex(grain('#a39a8c', 20, 0, ['128,120,108', '178,170,156'], .22), 11) }),
    asphalt: std('Asphalt', { map: tex(grain('#77736d', 34, 0, ['98,94,88', '140,134,124'], .22), 4.5), roughness: .95 }),
    dirt: std('Dusty ground', { map: tex(grain('#b8a583', 26, 0, ['150,132,100', '215,200,168'], .3), 6), roughness: 1 }),
    paving: std('Paving', { map: tex(grain('#c3b79f', 20, 0, ['165,152,126', '222,214,194'], .25, (g, w, h) => { g.strokeStyle = 'rgba(95,85,68,.5)'; g.lineWidth = 2; for (let i = 0; i <= 8; i++) { g.strokeRect(i * 64, -4, 64, h + 8); g.strokeRect(-4, i * 64, w + 8, 64); } }), 3.6) }),
    grass: std('Grass', { map: tex(grain('#8a9c55', 40, 0, ['124,142,72', '148,162,92'], .14), 4.3), roughness: 1, vertexColors: true }),
    white: std('White paint', { color: '#e9e8e2', roughness: .6 }),
    black: std('Black paint', { color: '#1d1d1f', roughness: .6 }),
    blue: std('Blue paint', { color: '#1f56a8', roughness: .5 }),
    lblue: std('Window blue', { color: '#5f8ea6', roughness: .6 }),
    teal: std('Teal paint', { color: '#1f8a78', roughness: .5 }),
    orange: std('Orange paint', { color: '#dd7a35', roughness: .5 }),
    ylw: std('Yellow rail', { color: '#e5b91f', roughness: .5 }),
    maroon: std('Maroon paint', { color: '#6b2430', roughness: .5 }),
    glass: std('Dark glass', { color: '#1d2a30', roughness: .12, metalness: .2 }),
    dark: std('Dark interior', { color: '#2a2622', roughness: 1 }),
    steel: std('Steel', { color: '#c9ccce', roughness: .35, metalness: .7 }),
    tin: std('Tin sheet', { color: '#6f7f8b', roughness: .5, metalness: .3 }),
    shedA: std('Shed white', { color: '#dfe6df', roughness: .6 }),
    shedB: std('Shed green', { color: '#a6c3b2', roughness: .6 }),
    blueRoof: std('Blue roof', { color: '#4f86cf', roughness: .5 }),
    court: std('Court', { color: '#b3705c', roughness: .9 }),
    key: std('Court key', { color: '#d2563f', roughness: .9 }),
    bark: std('Bark', { map: tex(grain('#6d5c49', 40, 0, ['70,58,46', '125,110,92'], .4), 1.4) }),
    palmBark: std('Palm trunk', { map: tex(grain('#a69b89', 22, 0, ['130,120,104', '190,182,168'], .3, (g, w, h) => { g.fillStyle = 'rgba(80,70,58,.35)'; for (let y = 0; y < h; y += 42) g.fillRect(0, y, w, 5); }), 1.6) }),
    crown: std('Crown shaft', { color: '#7d9a4c', roughness: .6 }),
    pot: std('Red pot', { color: '#c23a26', roughness: .6 }),
    marble: std('Fountain marble', { map: tex(grain('#d3cdbf', 16, 0, ['170,160,140', '235,230,218'], .3, streaks), 3), roughness: .6 }),
    water: std('Water', { color: '#4f8f8c', roughness: .06, metalness: .1 }),
    pool: std('Pool wall', { color: '#8fb9b2', roughness: .6 }),
    basin: std('Fountain red', { color: '#8c3a34', roughness: .45 }),
    redfloor: std('Red floor', { map: tex(grain('#b9654e', 18, 0, ['150,80,62', '205,130,108'], .3), 4) }),
    oldcourt: std('Old court', { map: tex(grain('#a8a294', 22, 0, ['128,124,112', '192,186,170'], .26, (g) => { g.strokeStyle = 'rgba(70,72,48,.55)'; g.lineWidth = 1.6; for (let i = 0; i < 5; i++) { g.beginPath(); let x = R() * 512, y = R() * 512; g.moveTo(x, y); for (let k = 0; k < 9; k++) g.lineTo(x += rr(-34, 34), y += rr(-34, 34)); g.stroke(); } }), 9) }),
    inCream: std('Hall cream', { color: '#efdca4', roughness: .8 }),
    inTeal: std('Hall teal', { color: '#1f98a0', roughness: .5 }),
    inWhite: std('Hall white', { color: '#f3f1ea', roughness: .7 }),
    terrazzo: std('Terrazzo floor', { map: tex(grain('#b9b1a4', 46, 0, ['165,156,142', '208,201,188'], .22, (g, w, h) => { g.strokeStyle = 'rgba(110,100,88,.5)'; g.lineWidth = 2; for (let i = 0; i < 4; i++) { g.strokeRect(i * 128, -4, 128, h + 8); g.strokeRect(-4, i * 128, w + 8, 128); } }), 1.6), roughness: .5 }),
    wood: std('Wood', { color: '#a5743f', roughness: .6 }),
    entBlue: std('Entrance blue', { color: '#24508a', roughness: .6 }),
    fRed: std('House flag red', { color: '#c22a2a', side: THREE.DoubleSide }), fBlue: std('House flag blue', { color: '#2347a8', side: THREE.DoubleSide }), fGreen: std('House flag green', { color: '#2b8a43', side: THREE.DoubleSide }), fYel: std('House flag yellow', { color: '#ecc427', side: THREE.DoubleSide }),
    carW: std('Car white', { color: '#eef0f0', roughness: .25, metalness: .1 }),
    carR: std('Car maroon', { color: '#6d2029', roughness: .25, metalness: .2 }),
    flag: std('School flag', { color: '#54307c', side: THREE.DoubleSide }),
  };
  // leaves and grass keep one normal on both sides, or half of them turn black
  const soft = (m) => { m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', 'normal = normalize( vNormal );'); }; return m; };
  const leaf = (name, kind, tint = '#ffffff') => {
    const t = cutout(leafCard(kind), .42);
    return soft(std(name, { map: t, alphaTest: .42, side: THREE.DoubleSide, roughness: .75, color: tint, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: .045 }));
  };
  Object.assign(M, {
    lBroad: leaf('Leaves broad', 'broad'), lLight: leaf('Leaves light', 'light'), lHedge: leaf('Leaves hedge', 'hedge'), lVine: leaf('Leaves vine', 'vine'),
    frond: soft(std('Palm frond', { map: cutout(frondCard(), .35), alphaTest: .35, side: THREE.DoubleSide, roughness: .7, color: '#ffffff' })),
    blade: soft(std('Grass blades', { map: cutout(grassCard(), .4), alphaTest: .4, side: THREE.DoubleSide, roughness: 1 })),
  });

  /* every plain part goes into one mesh per material */
  const bins = {};
  const put = (mat, g) => (bins[mat] ||= []).push(g);
  function box(mat, x, y, z, w, h, d, ry = 0, rz = 0) { // x,z centre; y is the bottom
    const g = new THREE.BoxGeometry(w, h, d);
    if (rz) g.rotateZ(rz); if (ry) g.rotateY(ry);
    g.translate(x, y + h / 2, z); put(mat, g); return g;
  }
  const span = (mat, x0, x1, y0, y1, z0, z1) => box(mat, (x0 + x1) / 2, y0, (z0 + z1) / 2, x1 - x0, y1 - y0, z1 - z0);
  function cyl(mat, x, y, z, r0, r1, h, n = 10, rot) {
    const g = new THREE.CylinderGeometry(r1, r0, h, n); if (rot) g.rotateX(Math.PI / 2); g.translate(x, rot ? y : y + h / 2, z); put(mat, g);
  }
  const solids = []; // for walking: x0,x1,z0,z1
  const solid = (a, b, c, d) => solids.push([a, b, c, d]);
  function board(t, name, x, y, z, w, h, ry = 0) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), std(name, { map: t, roughness: .7 }));
    m.name = name; m.position.set(x, y, z); m.rotation.y = ry; m.receiveShadow = true; scene.add(m);
  }

  /* ---- ground ---- */
  const macro = (x, z) => .5 + .22 * Math.sin(x * .11 + 1.3 * Math.sin(z * .07)) + .18 * Math.sin(z * .19 + x * .05) + .1 * Math.sin(x * .53 - z * .41);
  {
    const g = new THREE.PlaneGeometry(520, 520, 160, 160); g.rotateX(-Math.PI / 2); g.translate(10, -.02, -30);
    const p = g.attributes.position, c = new Float32Array(p.count * 3), col = new THREE.Color();
    for (let i = 0; i < p.count; i++) { col.setRGB(1, 1, 1).lerp(new THREE.Color('#c9bd8b'), Math.max(0, macro(p.getX(i), p.getZ(i)) - .5) * 1.1); c.set([col.r, col.g, col.b], i * 3); }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3)); put('grass', g);
  }
  const flat = (mat, x0, x1, z0, z1, y) => { const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0); g.rotateX(-Math.PI / 2); g.translate((x0 + x1) / 2, y, (z0 + z1) / 2); put(mat, g); };
  const patch = (mat, x, z, a, b, y) => { const g = new THREE.CircleGeometry(1, 40); g.rotateX(-Math.PI / 2); const p = g.attributes.position; for (let i = 1; i < p.count; i++) { const t = Math.atan2(p.getZ(i), p.getX(i)), k = 1 + .13 * Math.sin(3 * t + x) + .08 * Math.sin(7 * t + z); p.setXYZ(i, p.getX(i) * a * k, 0, p.getZ(i) * b * k); } g.translate(x, y, z); put(mat, g); };
  flat('asphalt', -240, 260, 38.2, 45.4, .012);
  { // apron flaring from the gate to the road
    const s = new THREE.Shape(); s.moveTo(25.5, -39); s.quadraticCurveTo(27.2, -38, 27.4, -34); s.lineTo(35, -34); s.quadraticCurveTo(35.4, -38, 40, -39); s.lineTo(25.5, -39);
    const g = new THREE.ShapeGeometry(s, 12); g.rotateX(-Math.PI / 2); g.translate(0, .016, 0); put('asphalt', g);
  }
  for (let x = -230; x < 250; x += 9) flat('white', x, x + 3.4, 41.72, 41.86, .02);
  flat('white', -240, 25, 38.4, 38.5, .02); flat('white', 41, 260, 38.4, 38.5, .02);
  flat('dirt', 28.4, 35, -58, 34, .01);                         // drive on the east side
  flat('paving', -40, 28.6, 0, 8.7, .014);                      // forecourt
  flat('paving', -13.6, -9.6, 8.7, 31, .014);                   // path between the two gardens
  flat('paving', -33, 5, -63, -39, .012);                       // prayer ground
  flat('concrete', 5, 8, -112, -18, .013);
  flat('dirt', 10, 46, -112, -72, .009); flat('paving', 36, 45, -14, 22, .013);
  patch('dirt', 53, -60, 8, 3.4, .012); patch('dirt', 51, -44, 6, 3, .012); patch('dirt', 48, -24, 4, 10, .012); patch('dirt', 63, -30, 1.8, 1.8, .012); patch('dirt', 47, -78, 3, 9, .012);
  // basketball court
  flat('oldcourt', 55, 75, -97, -64, .016);
  const strip = (x0, x1, z0, z1) => flat('white', x0, x1, z0, z1, .024);
  for (const z of [-66.2, -80.5, -94.8]) strip(57.5, 72.5, z - .05, z + .05);
  for (const x of [57.5, 72.5]) strip(x - .05, x + .05, -94.8, -66.2);
  for (const [z, q] of [[-66.2, -1], [-94.8, 1]]) { const e = z + q * 5.8; for (const x of [62.5, 67.5]) strip(x - .04, x + .04, Math.min(z, e), Math.max(z, e)); strip(62.5, 67.5, e - .04, e + .04); }
  const ring = (x, z, r0, a0, a1) => { const g = new THREE.RingGeometry(r0 - .045, r0 + .045, 48, 1, a0, a1); g.rotateX(-Math.PI / 2); g.translate(x, .025, z); put('white', g); };
  ring(65, -80.5, 1.8, 0, 6.283); ring(65, -72, 1.8, 0, Math.PI); ring(65, -89, 1.8, Math.PI, Math.PI); ring(65, -67.8, 6.5, .1, Math.PI - .2); ring(65, -93.2, 6.5, Math.PI + .1, Math.PI - .2);
  for (const [z, q, m] of [[-64.6, -1, 'maroon'], [-96.4, 1, 'ylw']]) {
    for (const x of [64.55, 65.45]) { span(m, x - .05, x + .05, 0, 3.5, z - .05, z + .05); span(m, x - .04, x + .04, 3.3, 3.4, Math.min(z, z + q * 1.6), Math.max(z, z + q * 1.6)); }
    for (const y of [.6, 1.3, 2.0, 2.7]) span(m, 64.55, 65.45, y, y + .06, z - .04, z + .04);
    const b = z + q * 1.62; span('white', 64.1, 65.9, 2.85, 3.95, b - .02, b + .02); for (const [a, c, d, e] of [[64.1, 65.9, 2.85, 2.92], [64.1, 65.9, 3.88, 3.95], [64.1, 64.17, 2.85, 3.95], [65.83, 65.9, 2.85, 3.95], [64.7, 65.3, 3.1, 3.15], [64.7, 65.3, 3.5, 3.55], [64.7, 64.75, 3.1, 3.55], [65.25, 65.3, 3.1, 3.55]]) span('maroon', a, c, d, e, b - .03, b + .03);
    const h = new THREE.TorusGeometry(.23, .018, 6, 24); h.rotateX(Math.PI / 2); h.translate(65, 3.05, b + q * .27); put('orange', h);
  }
  // old wall and the small weathered building beyond the court
  span('wall', 47, 92, 0, 1.6, -108.2, -108); span('wall', 74, 81, 0, 5.4, -118, -110); span('plinth', 73.8, 81.2, 5.4, 5.9, -118.2, -109.8); span('dark', 75, 76.2, 3.2, 4.4, -110.02, -109.95); span('dark', 78.4, 79.6, 3.2, 4.4, -110.02, -109.95); span('dark', 77, 78, 0, 2.1, -110.02, -109.95);

  /* ---- school facade: cream panels, red-brown fins and bands, blue-grey windows ---- */
  function facade(x0, n, w, z, storeys, dir = 1, y0 = 0, skip = () => false) {
    const H = 4.05, top = y0 + storeys * H + 1.15, d = (o) => z + dir * o;
    const zz = (mat, a, b, c, e, o0, o1) => span(mat, a, b, c, e, Math.min(d(o0), d(o1)), Math.max(d(o0), d(o1)));
    for (let i = 0; i <= n; i++) {
      const x = x0 + i * w;
      if (i % 2 === 0 && i > 0 && i < n) { zz('red', x - .62, x - .42, y0, top, 0, .16); zz('red', x + .42, x + .62, y0, top, 0, .16); cyl('plinth', x, y0, d(.1), .06, .06, top - .5 - y0, 8); }
      else zz('red', x - .14, x + .14, y0, top, 0, .2);
    }
    for (let s = 0; s < storeys; s++) {
      const y = y0 + s * H;
      for (let i = 0; i < n; i++) {
        if (skip(i, s)) continue;
        const a = x0 + i * w + (i % 2 === 0 && i > 0 ? .66 : .2), b = x0 + (i + 1) * w - (i % 2 === 1 && i < n - 1 ? .66 : .2);
        zz('red', a - .1, b + .1, y + 1.0, y + 1.1, 0, .13); zz('red', a - .1, b + .1, y + 2.3, y + 2.42, 0, .15);
        zz('glass', a + .02, b - .02, y + 1.1, y + 2.3, -.02, .02);
        const k = 4; for (let j = 0; j <= k; j++) { const x = a + .05 + (b - a - .1) * j / k; zz('lblue', x - .035, x + .035, y + 1.1, y + 2.3, .02, .08); }
        zz('lblue', a, b, y + 1.12, y + 1.18, .02, .08); zz('lblue', a, b, y + 1.86, y + 1.91, .02, .07); zz('lblue', a, b, y + 2.24, y + 2.3, .02, .08);
        if ((i * 7 + s * 3 + Math.round(x0)) % 5 === 1) { zz('white', a + .3, a + 1.15, y + 2.72, y + 3.3, .02, .36); cyl('black', a + .62, y + 3.01, d(.37), .22, .22, .02, 18, true); }
      }
      zz('red', x0, x0 + n * w, y + 3.95, y + 4.07, 0, .13);
    }
    zz('red', x0, x0 + n * w, top - .02, top + .05, -.3, .12);
  }
  function block(x0, x1, z0, z1, storeys) {
    const top = storeys * 4.05 + 1.15;
    span('cream', x0, x1, 0, top, z1 - .25, z1); span('cream', x0, x1, 0, top, z0, z0 + .25);
    span('cream', x0, x0 + .25, 0, top, z0 + .25, z1 - .25); span('cream', x1 - .25, x1, 0, top, z0 + .25, z1 - .25);
    span('roof', x0 + .25, x1 - .25, top - 1, top - .75, z0 + .25, z1 - .25); solid(x0, x1, z0, z1);
  }
  function ends(x, s, z0, z1, storeys) { // bands and fins on an end wall
    const top = storeys * 4.05 + 1.15, a = s > 0 ? x : x - .14, n = Math.round((z1 - z0) / 4);
    for (let i = 0; i <= n; i++) { const z = z0 + (z1 - z0) * i / n; span('red', a, a + .14, 0, top, Math.max(z0, z - .13), Math.min(z1, z + .13)); }
    for (let k = 0; k < storeys; k++) for (const y of [2.32, 3.95]) span('red', a, a + .11, y + k * 4.05, y + k * 4.05 + .11, z0, z1);
  }
  // front block: two floors at the west end, one floor for the rest
  block(-18, -7.8, -16, 0, 2); facade(-18, 3, 3.4, 0, 2); facade(-18, 3, 3.4, -16, 2, -1); ends(-18, -1, -16, 0, 2);
  span('red', -7.8, -7.66, 5.2, 9.25, -.3, 0); span('red', -7.8, -7.68, 8, 8.12, -16, 0);
  block(-7.8, 0, -16, 0, 1); block(8.6, 28.4, -16, 0, 1); span('cream', 0, 5.0, 0, 5.2, -16, -15.75); span('cream', 6.1, 7.0, 0, 5.2, -16, -15.75); span('cream', 8.1, 8.6, 0, 5.2, -16, -15.75); span('cream', 5.0, 8.1, 2.3, 5.2, -16, -15.75); span('cream', 0, 8.6, 3.5, 5.2, -.25, 0); span('roof', 0, 8.6, 4.2, 4.45, -15.8, -.25);
  facade(-7.76, 2, 3.87, 0, 1); facade(8.6, 6, 3.3, 0, 1); facade(8.6, 6, 3.3, -16, 1, -1); facade(-7.8, 2, 3.9, -16, 1, -1); ends(28.4, 1, -16, 0, 1);
  // porch
  span('cream', -.3, 8.9, 3.85, 5.55, -.2, 2.7); span('red', -.36, -.02, 3.1, 5.62, 2.4, 2.76); span('red', 8.62, 8.96, 3.1, 5.62, 2.4, 2.76);
  span('white', -.2, 8.8, 2.98, 3.04, 0, 2.7); board(tFront, 'Front board', 4.3, 3.6, 2.85, 9.3, 1.16); span('maroon', -.35, 8.95, 3.02, 4.18, 2.6, 2.835);
  for (const x of [1.75, 6.85]) { span('white', x - .2, x + .2, 0, 3, 2.0, 2.4); solid(x - .25, x + .25, 1.95, 2.45); }
  span('paving', -.3, 8.9, 0, .1, -.3, 2.7);
  span('entBlue', .9, 3.35, .1, 2.98, -.3, -.12); span('entBlue', 5.25, 7.7, .1, 2.98, -.3, -.12); span('entBlue', 3.35, 5.25, 2.45, 2.98, -.3, -.12); for (const x of [.45, 8.15]) span('yellow', x - .45, x + .45, .1, 2.98, -.3, 0);
  span('white', 3.25, 3.37, .1, 2.52, -.32, -.08); span('white', 5.23, 5.35, .1, 2.52, -.32, -.08); span('white', 3.25, 5.35, 2.42, 2.52, -.32, -.08);
  board(tNotice, 'Entrance notice', 6.5, 1.75, -.1, 1.7, 1.3); board(tPhotos, 'Entrance photos', 2.1, 1.75, -.1, 1.7, 1.2); board(tQuote, 'Entrance plate', 4.3, 2.72, -.1, 1.5, .24);
  solid(0, 3.3, -.5, 0); solid(5.3, 8.6, -.5, 0);
  { // entrance hall, from the inside photo: teal below, cream above, white beams
    const a = .27, b = 8.33, n = -15.72, f = -.34;
    flat('terrazzo', a, b, -16, f + .3, .1); span('inWhite', a, b, 4.0, 4.1, n, f);
    for (let z = -2.6; z > n; z -= 2.6) span('inWhite', a, b, 3.55, 4.0, z - .16, z + .16);
    for (const [x0, x1] of [[a, a + .03], [b - .03, b]]) { span('inTeal', x0, x1, .1, 1.45, n, f); span('inCream', x0, x1, 1.45, 4, n, f); }
    for (const [x0, x1] of [[a, 5.0], [6.1, 7.0], [8.1, b]]) { span('inTeal', x0, x1, .1, 1.45, n, n + .04); span('inCream', x0, x1, 1.45, 2.3, n, n + .04); } span('inCream', a, b, 2.3, 4, n, n + .04);
    for (const [x0, x1] of [[a, 3.3], [5.3, b]]) { span('inTeal', x0, x1, .1, 1.45, f - .03, f); span('inCream', x0, x1, 1.45, 4, f - .03, f); } span('inCream', 3.3, 5.3, 2.5, 4, f - .03, f);
    const N = (t, name, x, y, w, h) => board(t, name, x, y, n + .07, w, h), W = (t, name, z, y, w, h) => board(t, name, a + .05, y, z, w, h, Math.PI / 2), E = (t, name, z, y, w, h) => board(t, name, b - .05, y, z, w, h, -Math.PI / 2);
    N(tBanner, 'Artists banner', 3.0, 2.72, 4.0, .75); N(tNotice, 'Notice board', 3.1, 1.75, 2.0, .95); N(tClock, 'Clock', 4.95, 3.35, .42, .42); N(tFrames, 'Framed art', 7.05, 3.0, 2.0, 1.15); for (const x of [4.2, 4.55, 5.35, 5.7]) N(tClock, 'Small clock', x, 3.38, .2, .2);
    span('white', 1.0, 3.6, 3.2, 3.5, n + .04, n + .06); // high window
    W(tPhotos, 'School photos', -11.2, 2.55, 3.4, 1.35); W(tPhotos, 'School photos 2', -7.6, 2.55, 2.6, 1.15); W(tArt, 'Art board', -11.6, 1.5, 2.4, .95); W(tNotice, 'Art board 2', -8.9, 1.5, 2.2, .95); E(tNotice, 'East board', -10.5, 2.1, 2.2, 1.2); E(tArt, 'East board 2', -6.6, 2.1, 2.4, 1.2); E(tFrames, 'East frames', -13.6, 2.2, 1.7, 1.0);
    for (const [i, z] of [-5.2, -7.8, -10.4].entries()) board(tQuote, 'Beam plate ' + i, 4.4, 3.76, z + .17, 1.5, .27);
    span('wood', a + .02, a + .1, .1, 2.2, -4.7, -3.7); span('dark', a + .1, a + .12, 1.2, 2.0, -4.55, -4.25); span('dark', a + .1, a + .12, 1.2, 2.0, -4.15, -3.85);
    for (const z of [-3.9, -9.1, -11.7]) { cyl('steel', 4.3, 3.45, z, .02, .02, .55, 6); cyl('inWhite', 4.3, 3.34, z, .12, .12, .14, 14); for (let i = 0; i < 3; i++) { const g = new THREE.BoxGeometry(.6, .012, .13); g.translate(.4, 0, 0); g.rotateY(i * 2.094 + z); g.translate(4.3, 3.4, z); put('inWhite', g); } }
    const bench = (z) => { for (let i = 0; i < 4; i++) span('white', .62 + i * .11, .7 + i * .11, .52, .55, z - .95, z + .95); for (let i = 0; i < 4; i++) span('white', .5, .53, .66 + i * .1, .73 + i * .1, z - .95, z + .95); for (const q of [-.85, .85]) { span('white', .5, .54, .1, 1.05, z + q - .02, z + q + .02); span('white', 1.0, 1.04, .1, .54, z + q - .02, z + q + .02); span('white', .5, 1.04, .48, .52, z + q - .02, z + q + .02); } };
    bench(-9.3); bench(-11.5); solid(.2, 1.2, -12.6, -8.2);
    const table = (x, z, w, d) => { span('wood', x - w / 2, x + w / 2, .82, .87, z - d / 2, z + d / 2); for (const i of [-1, 1]) for (const k of [-1, 1]) span('black', x + i * (w / 2 - .05) - .02, x + i * (w / 2 - .05) + .02, .1, .82, z + k * (d / 2 - .05) - .02, z + k * (d / 2 - .05) + .02); solid(x - w / 2, x + w / 2, z - d / 2, z + d / 2); };
    table(1.95, -10.4, .85, 2.0); table(1.1, -2.3, .9, 1.6);
    for (const [i, m] of ['fBlue', 'fRed', 'fGreen', 'fYel'].entries()) { const x = .75 + i * .36; cyl('wood', x, .1, n + .45, .015, .015, 2.2, 6); const g = new THREE.PlaneGeometry(.26, 1.05, 6, 6), q = g.attributes.position; for (let k = 0; k < q.count; k++) q.setZ(k, .06 * Math.sin(q.getX(k) * 26)); g.computeVertexNormals(); g.translate(x + .1, 1.7, n + .47); put(m, g); }
    cyl('fRed', .42, .55, -6.0, .07, .07, .45, 12);
    const lamp = new THREE.PointLight('#fff4dc', 22, 13, 1.6); lamp.name = 'Hall light'; lamp.position.set(4.3, 3.1, -7.2); scene.add(lamp);
  }
  // classrooms round the prayer ground, as the roofs show from above
  block(-35, 5, -36, -28, 2); facade(-35, 11, 40 / 11, -28, 2); facade(-35, 11, 40 / 11, -36, 2, -1); ends(-35, -1, -36, -28, 2); ends(5, 1, -36, -28, 2);
  block(-35, 5, -72, -64, 2); facade(-35, 11, 40 / 11, -64, 2); facade(-35, 11, 40 / 11, -72, 2, -1); ends(-35, -1, -72, -64, 2);
  for (const z of [-32.6, -68.6]) for (let i = 0; i < 5; i++) { span('plinth', -30 + i * 6.6, -26.6 + i * 6.6, 8.5, 9.9, z - .2, z + .1); span('plinth', -30 + i * 6.6, -29.7 + i * 6.6, 8.5, 9.9, z - 2.2, z); }
  block(10, 46, -66, -57, 1); facade(10, 10, 3.6, -57, 1); facade(10, 10, 3.6, -66, 1, -1); ends(46, 1, -66, -57, 1);
  block(12, 34, -51, -41, 1); facade(12, 6, 22 / 6, -41, 1); ends(34, 1, -51, -41, 1);
  block(20, 28, -36, -26, 1); facade(20, 2, 4, -26, 1); ends(28, 1, -36, -26, 1); ends(20, -1, -36, -26, 1);
  // covered walkway
  span('roof', 5, 8, 3.1, 3.3, -112, -16.2); span('cream', 4.9, 8.1, 3.05, 3.42, -112, -111.9);
  for (let z = -18; z > -112; z -= 4) for (const x of [5.25, 7.75]) span('white', x - .13, x + .13, 0, 3.1, z - .13, z + .13);
  // stage
  span('plinth', .2, 4.8, 0, .9, -57, -45); span('concrete', .1, 4.9, .9, 1, -57.1, -44.9); span('white', .4, 4.6, 4.2, 4.35, -56.8, -45.2); for (const z of [-56.4, -51, -45.6]) for (const x of [.7, 4.3]) span('yellow', x - .15, x + .15, 1, 4.2, z - .15, z + .15); solid(.2, 4.8, -57, -45);
  cyl('steel', -31, 0, -51, .05, .04, 8);
  // long shed and neighbours to the west
  for (let i = 0; i < 14; i++) box(i % 2 ? 'shedA' : 'shedB', -51.5, 6.2 + .5 * Math.sin((i + .5) / 14 * Math.PI), -30 + i * 2.6 + 1.3, 20, .12, 2.62);
  span('wall', -61, -42, 0, 6.2, -29.8, 6.2); solid(-61, -42, -30, 6.4);
  block(-55, 3, -100, -92, 1); span('blueRoof', -56, 4, 5.3, 5.45, -101, -91);

  /* ---- boundary wall, gate, boards ---- */
  const WZ = 34;
  function wallRun(x0, x1) {
    span('wall', x0, x1, 0, 1.75, WZ - .12, WZ + .12); span('plinth', x0, x1, 1.75, 1.83, WZ - .16, WZ + .16); solid(x0, x1, WZ - .3, WZ + .3);
    for (const y of [2.0, 2.42]) span('blue', x0, x1, y, y + .035, WZ - .02, WZ + .02);
    for (let x = x0 + .1; x < x1; x += .19) { span('blue', x - .012, x + .012, 1.83, 2.62, WZ - .012, WZ + .012); const c = new THREE.ConeGeometry(.03, .1, 4); c.translate(x, 2.67, WZ); put('blue', c); }
  }
  wallRun(-41, 26.6); wallRun(35.9, 78);
  span('wall', 46.5, 46.7, 0, 1.7, -100, 34); solid(46.3, 46.9, -14, 34); span('wall', -41.2, -41, 0, 1.7, 6, 34); solid(-41.4, -40.8, 6, 34);
  board(tM1, 'Mural left', 24.95, 1.0, WZ + .14, 2.4, 1.95); board(tM2, 'Mural right', 37.05, 1.0, WZ + .14, 1.75, 1.9);
  for (const [x, w] of [[26.62, .62], [35.62, .5]]) { span('wall', x - w / 2, x + w / 2, 0, 2.15, WZ - .3, WZ + .3); board(tRang, 'Painted pillar', x, 1.07, WZ + .31, w, 2.14); board(tRang, 'Painted pillar side', x + (x < 30 ? 1 : -1) * (w / 2 + .01), 1.07, WZ, .6, 2.14, (x < 30 ? 1 : -1) * Math.PI / 2); solid(x - w / 2, x + w / 2, WZ - .3, WZ + .3); }
  function leafGate(x, z, w, ang, plate) { // hinge at x,z ; three-colour bars
    const c = Math.cos(ang), s = Math.sin(ang), at = (m, u, y, uw, h, t = .04) => box(m, x + c * u, y, z - s * u, uw, h, t, ang);
    for (const y of [.12, .75, 1.55, 2.25]) at(y < .8 ? 'teal' : 'orange', w / 2, y, w, .05);
    const n = Math.round(w / .16);
    for (let i = 0; i <= n; i++) { const u = w * i / n, e = i === 0 || i === n, t = e ? .06 : .02; at('teal', u, .08, t, .72, t); at('white', u, .8, t, .75, t); at('orange', u, 1.55, t, .72 + .28 * Math.sin(Math.PI * i / n), t); }
    if (plate) at('black', w / 2, .78, w * .62, .66, .07);
  }
  leafGate(26.95, WZ, 1.45, 0, false); box('blue', 28.6, 0, WZ, .2, 1.62, .2); solid(26.9, 28.7, WZ - .1, WZ + .1);
  leafGate(28.75, WZ, 3.0, .42, true); leafGate(35.3, WZ, 3.0, Math.PI - 1.32, true); solid(28.7, 31.4, WZ - 1.2, WZ + .1); solid(34.4, 35.4, WZ - 3, WZ);
  for (const x of [28.6, 35.32]) cyl('blue', x, 0, WZ, .07, .07, 2.5);
  // guard room
  span('wall', 35.5, 39.5, 0, 2.5, 27.5, 31); solid(35.4, 39.6, 27.4, 31.1); for (let i = 0; i < 22; i++) box('tin', 37.5, 2.55 + (i % 2) * .05, 26.95 + i * .21, 5, .05, .22);
  board(tWel, 'Welcome plate', 35.48, 2.2, 29.2, 1.5, .28, -Math.PI / 2); board(tWel, 'Welcome plate road', 37.0, 2.2, 31.02, 1.5, .28);
  span('blue', 35.42, 35.52, 1.15, 1.75, 28.8, 29.6); span('dark', 35.4, 35.44, 1.22, 1.68, 28.88, 29.52); span('blue', 36.6, 37.4, 1.15, 1.75, 30.98, 31.06); span('dark', 36.68, 37.32, 1.22, 1.68, 31.05, 31.08);
  // name board on the road
  const SZ = WZ + 1.6;
  { const s = new THREE.Shape(), w = 3.55, h = .92, k = .32; s.moveTo(-w, -h); s.lineTo(w, -h); s.lineTo(w, h - k); s.lineTo(w - k, h); s.lineTo(-w + k, h); s.lineTo(-w, h - k); s.closePath(); const g = new THREE.ExtrudeGeometry(s, { depth: .06, bevelEnabled: false }); g.translate(43.6, 2.55, SZ); put('maroon', g);
    const f = new THREE.ShapeGeometry(s), p = f.attributes.position, uv = f.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) + w) / (2 * w), (p.getY(i) + h) / (2 * h)); const m = new THREE.Mesh(f, std('Name board', { map: tGate, roughness: .6 })); m.name = 'Name board'; m.position.set(43.6, 2.55, SZ + .065); scene.add(m); }
  for (const x of [41, 43.4, 45.8]) cyl('lblue', x, 0, SZ - .04, .045, .045, 1.75, 8);
  span('plinth', 40, 47.2, 0, .32, SZ - .3, SZ + .35); solid(40, 47.2, SZ - .4, SZ + .4);
  span('blue', 40.1, 47, 1.12, 1.18, SZ + .1, SZ + .16); span('teal', 40.1, 47, .42, .46, SZ + .1, SZ + .14);
  for (let x = 40.1; x <= 47; x += .46) { span('teal', x - .015, x + .015, .32, 1.12, SZ + .1, SZ + .13); span('orange', x + .1, x + .34, .72, .75, SZ + .1, SZ + .13); span('orange', x + .2, x + .23, .5, .95, SZ + .1, SZ + .13); span('orange', x + .1, x + .13, .72, .95, SZ + .1, SZ + .13); }
  // kerbs, black and white
  for (let i = 0; i < 17; i++) { const t = i / 17; box(i % 2 ? 'white' : 'black', 36.1 + t * 10.5, 0, 36.1 + 1.6 * Math.min(1, t * 1.8), .63, .17, .16, t < .55 ? -.25 : 0); }
  for (let i = 0; i < 9; i++) box(i % 2 ? 'white' : 'black', 26.2 - i * .28, 0, 34.8 + i * .36, .46, .17, .15, .9);
  // garden fence and creeper arch
  const FZ = 9, AX = 4.4;
  function fence(x0, x1) {
    span('plinth', x0, x1, 0, .62, FZ - .1, FZ + .1); solid(x0, x1, FZ - .3, FZ + .3); const L = 1.35;
    for (let x = x0, i = 0; x < x1 - .05; x += L, i++) {
      const e = Math.min(x1, x + L); span('white', x - .03, x + .03, .62, 1.45, FZ - .03, FZ + .03); span(Math.floor(i / 3) % 2 ? 'maroon' : 'ylw', x, e, 1.43, 1.5, FZ - .035, FZ + .035); span('white', x, e, .7, .73, FZ - .015, FZ + .015);
      for (const [a, b, c, d] of [[.12, .12, .73, 1.43], [.42, .42, .73, 1.2], [.72, .72, .95, 1.43], [1.02, 1.02, .73, 1.2], [.12, .72, 1.2, 1.2], [.42, 1.02, .95, .95], [.72, 1.32, 1.3, 1.3]]) if (x + d < 1e9 && x + b < e) span('white', x + a - (a === b ? .013 : 0), x + b + (a === b ? .013 : 0), c - (c === d ? .013 : 0), d + (c === d ? .013 : 0), FZ - .013, FZ + .013);
    }
  }
  fence(-9.2, AX - 1.9); fence(AX + 1.9, 26.6); flat('redfloor', AX - 1.4, AX + 1.4, 8.7, 16, .02);
  for (const s of [-1, 1]) { const x = AX + s * 1.65; span('white', x - .25, x + .25, 0, 1.35, FZ - .25, FZ + .25); solid(x - .25, x + .25, FZ - .25, FZ + .25); }
  { const x = AX + 1.38; for (const y of [.12, .7, 1.2]) span('maroon', x - .02, x + .02, y, y + .05, FZ - 1.4, FZ - .1); for (let z = FZ - 1.4; z < FZ; z += .16) span(z < FZ - 1.38 || z > FZ - .2 ? 'maroon' : 'white', x - .012, x + .012, .12, 1.25, z, z + .025); }
  // fountain on the lawn: red floor, marble pool, three scalloped bowls
  { const X = 4.9, Z = 20.2; cyl('pool', X, 0, Z, 4.65, 4.6, .1, 56); cyl('redfloor', X, .1, Z, 4.5, 4.5, .02, 56); solid(X - 2.1, X + 2.1, Z - 2.1, Z + 2.1);
    const lathe = (m, pts, n, sc = 0) => { const g = new THREE.LatheGeometry(pts.map((q) => new THREE.Vector2(...q)), n), q = g.attributes.position; if (sc) for (let i = 0; i < q.count; i++) { const a = Math.atan2(q.getZ(i), q.getX(i)), rad = Math.hypot(q.getX(i), q.getZ(i)), k = 1 + sc * Math.abs(Math.sin(a * 6)) * Math.min(1, rad * 2.4); q.setX(i, q.getX(i) * k); q.setZ(i, q.getZ(i) * k); q.setY(i, q.getY(i) + sc * .5 * Math.abs(Math.sin(a * 6)) * (rad > .22 ? 1 : 0)); } g.computeVertexNormals(); g.translate(X, .12, Z); put(m, g); };
    lathe('marble', [[2.3, 0], [2.32, .72], [2.42, .74], [2.44, .84], [1.92, .84], [1.92, .72]], 64); lathe('pool', [[1.92, .74], [1.92, .1]], 64); cyl('water', X, .55, Z, 1.92, 1.92, .03, 64);
    lathe('basin', [[.2, .3], [.12, .55], [.17, .8], [.1, 1.05], [.16, 1.12], [.5, 1.28], [.56, 1.36], [.5, 1.36], [.12, 1.22], [.15, 1.45], [.09, 1.68], [.13, 1.74], [.38, 1.86], [.43, 1.93], [.38, 1.93], [.1, 1.84], [.12, 2.02], [.07, 2.2], [.1, 2.24], [.27, 2.34], [.31, 2.4], [.26, 2.4], [.08, 2.33], [.1, 2.5], [.05, 2.62], [.09, 2.72], [.03, 2.9], [.0, 3.0]], 72, .12);
  }
  // flag pole
  cyl('steel', -1.6, 0, 6.6, .04, .03, 6.4); cyl('plinth', -1.6, 0, 6.6, .5, .45, .4, 14);
  { const g = new THREE.PlaneGeometry(.75, 1.7, 8, 8), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, .09 * Math.sin(p.getX(i) * 11 + p.getY(i) * 2)); g.computeVertexNormals(); g.translate(-1.18, 5.4, 6.6); put('flag', g); }

  /* ---- cars ---- */
  function car(mat, x, z, ry) {
    const parts = [], add = (m, g) => { g.rotateY(ry); g.translate(x, 0, z); put(m, g); };
    const sh = (pts) => { const s = new THREE.Shape(); s.moveTo(...pts[0]); s.splineThru(pts.slice(1).map((p) => new THREE.Vector2(...p))); return s; };
    const body = sh([[-1.9, .38], [-1.95, .7], [-1.86, .95], [-1.2, 1.0], [0, 1.02], [.95, .98], [1.7, .82], [1.93, .62], [1.9, .36], [0, .3], [-1.9, .38]]);
    const cab = sh([[-1.75, .92], [-1.45, 1.3], [-.95, 1.47], [-.1, 1.5], [.45, 1.32], [1.05, .94], [0, .9], [-1.75, .92]]);
    let g = new THREE.ExtrudeGeometry(body, { depth: 1.44, bevelSize: .08, bevelThickness: .1, bevelSegments: 3, steps: 1, curveSegments: 5 }); g.translate(0, 0, -.72); add(mat, g);
    g = new THREE.ExtrudeGeometry(cab, { depth: 1.2, bevelSize: .05, bevelThickness: .14, bevelSegments: 3, curveSegments: 5 }); g.translate(0, 0, -.6); add('glass', g);
    const b = (m, a, y, c, w, h, d, rz = 0) => { const q = new THREE.BoxGeometry(w, h, d); q.rotateZ(rz); q.translate(a, y, c); add(m, q); };
    b(mat, -.5, 1.525, 0, 1.15, .05, 1.28); for (const s of [-1, 1]) { b(mat, -.35, 1.2, s * .735, .07, .56, .03); b('black', -.1, .5, s * .83, 2.0, .05, .02); b('black', -.1, .84, s * .825, .16, .03, .03); b(mat, .78, 1.1, s * .74, .1, .13, .2); b('white', 1.84, .74, s * .55, .14, .14, .32); b('red', -1.92, .82, s * .6, .08, .24, .2);
      for (const a of [-1.2, 1.2]) { let w = new THREE.CylinderGeometry(.31, .31, .2, 22); w.rotateX(Math.PI / 2); w.translate(a, .31, s * .73); add('black', w); w = new THREE.CylinderGeometry(.19, .19, .21, 10); w.rotateX(Math.PI / 2); w.translate(a, .31, s * .735); add('steel', w); } }
    solid(x - 1.7, x + 1.7, z - 1.7, z + 1.7);
  }
  car('carW', 14.5, 3.9, Math.PI); car('carR', -11.2, 3.6, Math.PI);

  /* ---- plants ---- */
  // cards spread through blobs, lit as if each blob were a solid ball
  function foliage(blobs, size, squash = .8) {
    const pos = [], nor = [], uv = [], idx = [], q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), n = new THREE.Vector3();
    for (const [bx, by, bz, br, count] of blobs) for (let i = 0; i < count; i++) {
      const u = R() * 2 - 1, a = R() * 6.283, r = br * Math.cbrt(rr(.35, 1)), k = Math.sqrt(1 - u * u); n.set(k * Math.cos(a), u, k * Math.sin(a));
      const cx = bx + n.x * r, cy = by + n.y * r * squash, cz = bz + n.z * r, s = size * rr(.7, 1.25) / 2, b = pos.length / 3;
      q.setFromEuler(e.set(rr(-1.2, 1.2), R() * 6.283, rr(-1, 1))); n.y += .35; n.normalize();
      for (const [px, py] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { v.set(px * s, py * s, 0).applyQuaternion(q); pos.push(cx + v.x, cy + v.y, cz + v.z); nor.push(n.x, n.y, n.z); uv.push((px + 1) / 2, (py + 1) / 2); }
      idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return g;
  }
  function limb(a, b, r0, r1, n = 7) {
    const d = new THREE.Vector3().subVectors(b, a), g = new THREE.CylinderGeometry(r1, r0, d.length(), n, 1, true); g.translate(0, d.length() / 2, 0);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); g.translate(a.x, a.y, a.z);
    const uv = g.attributes.uv, l = b.distanceTo(a); for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * r0 * 6.28, uv.getY(i) * l); return g;
  }
  function treeProto(h, spread, clear, nb, cards, size, r) {
    const wood = [], blobs = []; let p = new THREE.Vector3(), dir = new THREE.Vector3(rr(-.12, .12), 1, rr(-.12, .12));
    const top = p.clone().addScaledVector(dir, h * clear); const mid = p.clone().lerp(top, .5).add(new THREE.Vector3(rr(-.1, .1) * r * 4, 0, rr(-.1, .1) * r * 4));
    wood.push(limb(p, mid, r * 1.25, r * .95, 9), limb(mid, top, r * .95, r * .8, 9));
    for (let i = 0; i < nb; i++) {
      const a = i / nb * 6.283 + rr(-.4, .4), up = i % 3 === 0 ? rr(.75, .95) : rr(.35, .7), out = spread * (1.12 - up * .75) * rr(.75, 1);
      const e = new THREE.Vector3(top.x + Math.cos(a) * out, h * (clear + (1 - clear) * up * .86), top.z + Math.sin(a) * out), k = top.clone().lerp(e, .5); k.y -= h * .03; k.x += rr(-.2, .2);
      wood.push(limb(top, k, r * .5, r * .32), limb(k, e, r * .32, r * .1));
      blobs.push([e.x, e.y, e.z, spread * rr(.4, .56), cards]);
    }
    blobs.push([top.x, h * .84, top.z, spread * .55, cards]);
    const wg = mergeGeometries(wood.map((g) => g.toNonIndexed())); return [wg, foliage(blobs, size)];
  }
  const inst = (name, parts, places) => { // places: [x,z,scale,rot,y?]
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
    for (const [geo, mat, cast = true] of parts) {
      const m = new THREE.InstancedMesh(geo, M[mat], places.length); m.name = name + ' ' + M[mat].name;
      places.forEach(([x, z, s = 1, r = 0, y = 0], i) => m.setMatrixAt(i, m4.compose(new THREE.Vector3(x, y, z), q.setFromAxisAngle(up, r), new THREE.Vector3(s, s, s))));
      m.castShadow = cast; m.receiveShadow = true; m.frustumCulled = false; scene.add(m);
    }
  };
  const pl = (l) => l.map(([x, z, s = 1, y]) => [x, z, s * rr(.92, 1.08), R() * 6.283, y || 0]);
  const T = (name, arr, leafMat, places) => inst(name, [[arr[0], 'bark'], [arr[1], leafMat]], pl(places));
  // big shade trees: inside the wall, across the road, round the edges
  const A = [], B = [], C = [];
  for (const p of [[38.6, 24.5, 1.1], [44, 27, 1.05], [21, 30, .95], [13, 31, .9], [-4, 31, .95], [-18, 32, .85]]) A.push(p);
  for (const p of [[2.5, 31.5, .8], [-28, 32, .9], [-37, 27, .8], [41.5, 8, .8], [40.5, -3, .75], [40, -22, .9], [38, -34, .85], [-37, 12, .8], [-22, -21, .7], [-6, -22, .65], [14, -21, .7], [-29, -21, .75], [48, 29, .9]]) B.push(p);
  for (let x = -120; x < 170; x += rr(6.5, 10)) { (R() < .55 ? A : B).push([x, rr(50, 54), rr(.8, 1.15)]); if (R() < .8) (R() < .5 ? A : B).push([x + 4, rr(58, 68), rr(.9, 1.2)]); }
  for (let x = 56; x < 165; x += rr(6, 9)) B.push([x, rr(14, 26), rr(.75, 1.05)]);
  const far = [];
  for (let i = 0; i < 620; i++) { const t = R() * 6.283, d = 62 + 200 * Math.sqrt(R()); const x = 10 + Math.cos(t) * d * 1.1, z = -35 + Math.sin(t) * d; if ((z < 34 || z > 74) && !(x > 40 && x < 108 && z > -118 && z < 34) && !(x > -66 && x < 50 && z > -112 && z < 34)) far.push([x, z, rr(.8, 1.35)]); }
  for (const p of [[57, -112, .9], [64, -115, 1.1], [70, -113, .9], [85, -106, 1.1], [83, -96, 1], [86, -86, 1.1], [82, -77, .9], [88, -70, 1], [52, -106, .7], [84, -112, 1.2]]) B.push(p);
  for (let i = 0; i < 9; i++) B.push([-33 + i * 4.2 + rr(-1, 1), rr(-86, -78), rr(.6, .8)]);
  const a1 = treeProto(11.5, 4.9, .27, 9, 120, 1.25, .34), a2 = treeProto(10.5, 4.6, .3, 8, 125, 1.2, .3), b1 = treeProto(9.6, 4.1, .3, 9, 120, 1.05, .22), b2 = treeProto(8.8, 3.7, .33, 8, 120, 1.0, .2);
  T('Shade tree', a1, 'lBroad', A.filter((_, i) => i % 2 === 0)); T('Shade tree b', a2, 'lBroad', A.filter((_, i) => i % 2)); T('Light tree', b1, 'lLight', B.filter((_, i) => i % 2 === 0)); T('Light tree b', b2, 'lLight', B.filter((_, i) => i % 2));
  T('Far tree', treeProto(10, 4.6, .24, 6, 34, 2.1, .3), 'lBroad', far.filter((_, i) => i % 2)); T('Far tree b', treeProto(9.4, 4.3, .24, 6, 34, 2.0, .3), 'lLight', far.filter((_, i) => i % 2 === 0));
  // slim young trees on the lawn, as in the photo
  T('Garden tree', treeProto(5.6, 2.0, .36, 8, 95, .62, .1), 'lLight', [[-3.6, 11.2, 1.05], [16.8, 12.4, .8], [22.5, 21, .85], [-20, 14, .9], [-30, 11, .95], [-24, 26, .9]]);
  // royal palms
  {
    const tr = [limb(new THREE.Vector3(), new THREE.Vector3(.05, 3, 0), .27, .22, 14), limb(new THREE.Vector3(.05, 3, 0), new THREE.Vector3(.1, 7, 0), .22, .17, 14)].map((g) => g.toNonIndexed());
    const cs = limb(new THREE.Vector3(.1, 7, 0), new THREE.Vector3(.1, 8, 0), .17, .1, 12), fr = [];
    for (let i = 0; i < 17; i++) {
      const g = new THREE.PlaneGeometry(3.1, .95, 10, 2), p = g.attributes.position, tilt = rr(.15, 1.15), a = i * 2.4;
      for (let j = 0; j < p.count; j++) { const u = (p.getX(j) + 1.55), v = p.getY(j); p.setXYZ(j, u * Math.cos(tilt * .6) + .05, u * Math.sin(tilt) - .3 * u * u - Math.abs(v) * .5, v); }
      g.rotateY(a); g.translate(.1, 7.95, 0); const n = g.attributes.normal; for (let j = 0; j < n.count; j++) { const v = new THREE.Vector3(p.getX(j) * .3, 1.2, p.getZ(j) * .3).normalize(); n.setXYZ(j, v.x, v.y, v.z); } fr.push(g);
    }
    inst('Palm', [[mergeGeometries(tr), 'palmBark'], [cs, 'crown'], [mergeGeometries(fr), 'frond']], pl([[23.7, 32.4, 1.12], [36.6, 32.6, .82], [25.5, 12, .7], [-15, 12, .8], [-15, 24, .8], [27.4, 26, .8], [42.5, 32.3, .7]]));
  }
  // clipped bushes
  const ball = [foliage([[0, .5, 0, .5, 210]], .3, 1), 'lHedge'], core = new THREE.IcosahedronGeometry(.36, 2); core.translate(0, .5, 0);
  M.core = std('Bush core', { color: '#1d3217', roughness: 1 });
  const bush = [], topi = [];
  for (const x of [39.7, 40.9, 42.2, 43.5, 44.9, 46.4]) bush.push([x, 36.55, 1.0]);
  for (const [x, z] of [[24.3, 35.1], [23.3, 35.2], [22.2, 35.1], [21, 35.2], [19.8, 35]]) bush.push([x, z, 1.15]);
  for (let z = 10; z < 32; z += 1.05) if (z < 15.5 || z > 20.5) bush.push([27.4, z, .95]);
  for (let x = -8.4; x < 26; x += 1.75) if (Math.abs(x - AX) > 2.6) topi.push([x, 7.9, .8, .42]);
  for (let x = -7; x < 27; x += 2.1) if (x < -1 || x > 10) topi.push([x, 1.1, .75, .38]);
  for (let x = -39; x < -15; x += 1.3) bush.push([x, 9.3, .8]); for (let z = 10; z < 31; z += 1.4) { bush.push([-9, z, .8]); bush.push([-14.3, z, .8]); }
  inst('Bush', [[core, 'core'], ball], pl(bush)); inst('Topiary', [[core, 'core'], ball], pl(topi)); for (const [x, z] of topi) { cyl('bark', x, 0, z, .035, .03, .55, 6); }
  // loose rose bushes on the lawn side of the fence
  inst('Rose bush', [[foliage([[0, .45, 0, .4, 60], [.25, .8, .1, .28, 30], [-.25, .75, -.1, .28, 30]], .32, 1), 'lVine']], pl([[-6.6, 10.4, 1.2], [-1.2, 10.2, 1.25], [1.2, 10.2, .9], [7.6, 10.3, 1.15], [10.4, 10.2, 1], [14, 10.3, 1.1], [17.6, 10.2, .9], [20.4, 10.2, 1.1]]));
  // creeper arch
  { const bl = []; for (let i = 0; i <= 28; i++) { const t = i / 28; let x, y; if (t < .25) { x = -1.65; y = .3 + t * 6.6; } else if (t > .75) { x = 1.65; y = .3 + (1 - t) * 6.6; } else { const a = (t - .25) * 2 * Math.PI; x = -1.65 * Math.cos(a); y = 1.95 + 1.15 * Math.sin(a); } bl.push([x + rr(-.06, .06), y, rr(-.05, .05), t < .25 || t > .75 ? .26 : .36, 95]); } inst('Creeper arch', [[foliage(bl, .34, 1), 'lVine']], [[AX, FZ, 1, 0]]); }
  // flower pots by the porch
  { const P = [[-1.1, 3.3, 1.2], [.6, 3.2, 1.6], [1.75, 3.0, .8], [6.85, 3.0, .8], [8.0, 3.2, 1.6], [9.6, 3.3, 1.2], [2.5, 7.9, 1.2], [2.5, 7.1, 1], [2.5, 6.4, .9], [6.4, 7.0, 1.1], [6.4, 6.3, .9], [.75, -13.6, 1.2], [4.55, -15.3, .8], [3.9, -15.3, .8], [6.55, -15.3, .8], [7.95, -13.0, 1], [7.95, -12.0, .8], [7.95, -8.6, 1], [.7, -7.2, 1]];
    for (const [x, z, k] of P) cyl('pot', x, z < 0 ? .1 : 0, z, .13 * k, .2 * k, .32 * k, 16); inst('Pot plant', [[foliage([[0, .55, 0, .3, 60], [0, .85, 0, .24, 36]], .26, 1), 'lLight']], P.map(([x, z, k]) => [x, z, k, R() * 6.28, z < 0 ? .1 : 0])); }
  // grass blades close to where people walk
  {
    const card = (a) => { const g = new THREE.PlaneGeometry(.42, .15); g.translate(0, .07, 0); g.rotateY(a); const n = g.attributes.normal; for (let i = 0; i < 4; i++) n.setXYZ(i, 0, 1, 0); return g; };
    const g = mergeGeometries([card(0), card(1.05), card(2.1)]), P = [];
    const N = opts.blades || 26000; for (let i = 0; i < N; i++) { const far = i > N * .8; const x = far ? rr(-40, 27) : rr(-8.6, 27), z = far ? rr(9.4, 33.4) : rr(9.3, 31); if ((x < -9.4 && x > -13.9) || Math.hypot(x - 4.9, z - 20.2) < 4.8 || (Math.abs(x - 4.4) < 1.55 && z < 16.2)) continue; P.push([x, z, rr(.7, 1.35), R() * 6.283]); }
    for (let i = 0; i < 1600; i++) P.push([R() < .5 ? rr(-10, 24) : rr(47.4, 80), rr(34.4, 38), rr(.7, 1.5), R() * 6.28]);
    for (let i = 0; i < 2600; i++) { const e = R() < .5; P.push([e ? rr(47.5, 90) : (R() < .5 ? rr(50, 55) : rr(75, 88)), e ? rr(-107, -97.2) : rr(-97, -60), rr(1, 2.6), R() * 6.28]); }
    inst('Grass', [[g, 'blade', false]], P);
  }

  /* ---- merge and add ---- */
  for (const [k, list] of Object.entries(bins)) {
    const g = mergeGeometries(list.map((g) => { const n = g.index ? g.toNonIndexed() : g; for (const a of Object.keys(n.attributes)) if (!['position', 'normal', 'uv', ...(k === 'grass' ? ['color'] : [])].includes(a)) n.deleteAttribute(a); n.morphAttributes = {}; return n; }));
    const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv; // textures in real metres
    for (let i = 0; i < p.count; i++) { const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i)); if (ay > ax && ay > az) uv.setXY(i, p.getX(i), p.getZ(i)); else if (ax > az) uv.setXY(i, p.getZ(i), p.getY(i)); else uv.setXY(i, p.getX(i), p.getY(i)); }
    const m = new THREE.Mesh(g, M[k]); m.name = M[k].name; m.castShadow = !['grass', 'asphalt', 'dirt', 'paving', 'court', 'key'].includes(k); m.receiveShadow = true; scene.add(m);
  }

  /* ---- light ---- */
  const sunDir = new THREE.Vector3(.62, .78, .72).normalize();
  const sky = new Sky(); sky.name = 'Sky'; sky.scale.setScalar(4000); const U = sky.material.uniforms;
  U.turbidity.value = 5; U.rayleigh.value = 1.5; U.mieCoefficient.value = .004; U.mieDirectionalG.value = .8; U.sunPosition.value.copy(sunDir);
  const envScene = new THREE.Scene(); envScene.add(sky);
  { const g = new THREE.Mesh(new THREE.CircleGeometry(3000, 24), new THREE.MeshBasicMaterial({ color: '#6b6a4a' })); g.rotation.x = -Math.PI / 2; g.position.y = -6; envScene.add(g); }
  const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(envScene, 0, .1, 5000).texture; scene.environmentIntensity = .55; scene.add(sky);
  const sun = new THREE.DirectionalLight('#fff0d6', 3.3); sun.name = 'Sun'; sun.position.copy(sunDir).multiplyScalar(140).add(new THREE.Vector3(5, 0, -10)); sun.target.position.set(5, 0, -10); sun.castShadow = true;
  const c = sun.shadow.camera; c.left = -78; c.right = 78; c.top = 80; c.bottom = -70; c.near = 10; c.far = 300; sun.shadow.mapSize.setScalar(opts.shadow || 4096); sun.shadow.bias = -.0004; sun.shadow.normalBias = .05; scene.add(sun, sun.target);
  scene.fog = new THREE.Fog('#cfd6da', 80, 380);
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = .78;
  renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = true;
  return { scene, solids, sky, sunDir };
}

/* ---------- the camera tour: shots of [seconds, position, look at] ---------- */
export const SHOTS = [
  [ // road, gate, garden, fountain, porch, hall
    [0, [36.2, 1.7, 48], [35.6, 2.3, 34]], [3.2, [35, 1.65, 43.4], [33.2, 2.1, 32]], [6.8, [32.7, 1.65, 34.6], [28.5, 2.6, 14]],
    [9.8, [32, 1.65, 25.5], [18, 2.6, 6]], [12.8, [27.8, 1.65, 18.6], [8, 2.2, 13]], [16.6, [15.5, 1.64, 24.4], [4.6, 1.9, 13]],
    [20, [6.6, 1.66, 27], [4.6, 1.9, 8]], [23, [10.2, 1.66, 20], [4.8, 2.2, 5]], [25.6, [5.6, 1.66, 13.4], [4.3, 2.6, 0]],
    [28.4, [4.4, 1.7, 7.2], [4.3, 2.4, 0]], [31, [4.3, 1.78, 1.4], [4.3, 1.9, -8]], [33.4, [4.3, 1.78, -2.4], [3.6, 2.1, -12]],
    [37, [4.7, 1.76, -6.4], [3.6, 2.1, -15]], [40, [5.0, 1.76, -9.4], [5.2, 2.0, -16]],
  ],
  [[40, [57.6, 1.7, -63.4], [65.5, 1.7, -84]], [44.6, [60.6, 1.9, -68.4], [67, 1.8, -92]]], // basketball court
  [[44.6, [6.6, 5.2, 23.6], [4.4, 2.6, 2]], [48.4, [9, 20, 18], [-4, 1, -28]], [51.6, [19, 34, 29], [-1, 0, -36]], [55, [44, 47, 49], [5, 0, -28]]], // from above
];
export const TOUR_LEN = 55;
export const CUTS = [40, 44.6];
const curve = (S, k, t) => { // smooth, time-aware spline through the stops of one shot
  const n = S.length; let i = 0; while (i < n - 2 && t > S[i + 1][0]) i++;
  const P = (j) => S[j][k], T = (j) => S[j][0], h = T(i + 1) - T(i), u = Math.min(1, Math.max(0, (t - T(i)) / h));
  const m = (j, a) => (j === 0 || j === n - 1 ? (n === 2 ? (P(1)[a] - P(0)[a]) / h : 0) : (P(j + 1)[a] - P(j - 1)[a]) / (T(j + 1) - T(j - 1)));
  return [0, 1, 2].map((a) => { const u2 = u * u, u3 = u2 * u; return (2 * u3 - 3 * u2 + 1) * P(i)[a] + (u3 - 2 * u2 + u) * h * m(i, a) + (3 * u2 - 2 * u3) * P(i + 1)[a] + (u3 - u2) * h * m(i + 1, a); });
};
export function tourAt(t, camera) {
  const S = SHOTS[t < CUTS[0] ? 0 : t < CUTS[1] ? 1 : 2], p = curve(S, 1, t), l = curve(S, 2, t), w = t < CUTS[0] ? 1 : 0; // footsteps only while walking
  camera.position.set(p[0] + .012 * w * Math.sin(t * 5.6), p[1] + .02 * w * Math.sin(t * 11.2), p[2]); camera.lookAt(l[0], l[1] + .012 * w * Math.sin(t * 11.2 + 1), l[2]);
}
