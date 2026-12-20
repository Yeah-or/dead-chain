// Three old places in the east of the graveyard: a garden of raked sand, a
// shrine behind a row of red gates and a pagoda that is coming down.
import * as THREE from 'three';
import { Build, V, SLIM, GOTHIC, fit, pipe, turned, torii, paperLantern, stoneLantern, slabOf } from './kit.js';
import { nft, PORTRAIT } from './nft.js';
import { injective } from './logos.js';

const TILE = '#3f4a52', BEAM = '#4a3020', RED = '#a82617', CREAM = '#c7b48c';

// A roof with the corners turned up. y: at the eaves
export function roof(b, x, z, w, d, y, h, { ry = 0, ridge = 0.35, lift = 0.5, color = TILE, rz = 0, gone = 0, solid = true, shaft = 0, open = false } = {}) { // shaft: a square hole this far each way, left clear down the middle. open: the top is broken away
  const long = w >= d, rw = long ? w * ridge : 0.3, rd = long ? 0.3 : d * ridge, pos = [], tubes = [];
  // u: -1..1 along an edge, v: 0 at the eaves, 1 at the ridge
  const spot = (side, u, v) => { const X = THREE.MathUtils.lerp(w / 2, rw / 2, v), Z = THREE.MathUtils.lerp(d / 2, rd / 2, v), Y = h * (0.42 * v + 0.58 * v * v) + lift * Math.abs(u) ** 3 * (1 - v) ** 1.5; return side === 0 ? V(u * X, Y, Z) : side === 1 ? V(X, Y, -u * Z) : side === 2 ? V(-u * X, Y, -Z) : V(-X, Y, u * Z); };
  const NU = 10, NV = 5;
  for (let s = 0; s < 4; s++) {
    for (let j = 0; j < NV; j++) for (let i = 0; i < NU; i++) {
      if (gone && b.r() < gone * (1 - j / NV)) continue;
      if (open && (j >= NV - 2 || (j === NV - 3 && b.r() < 0.45))) continue;
      const a = spot(s, -1 + (2 * i) / NU, j / NV), c = spot(s, -1 + (2 * i + 2) / NU, j / NV), e = spot(s, -1 + (2 * i + 2) / NU, (j + 1) / NV), f = spot(s, -1 + (2 * i) / NU, (j + 1) / NV);
      for (const p of [a, c, e, a, e, f]) pos.push(p.x, p.y, p.z); for (const p of [a, e, c, a, f, e]) pos.push(p.x, p.y - 0.14, p.z);
      if (j === 0) for (const p of [a.clone().setY(a.y - 0.14), c.clone().setY(c.y - 0.14), c, a.clone().setY(a.y - 0.14), c, a]) pos.push(p.x, p.y, p.z);
    }
    const n = Math.round((s % 2 ? d : w) / 0.55); for (let i = 0; i <= n; i++) { if (b.r() < gone * 1.4) continue; const u = -1 + (2 * i) / n; tubes.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3((open ? [0, 0.2, 0.4, 0.56] : [0, 0.35, 0.7, 1]).map((v) => spot(s, u, v).add(V(0, 0.02, 0)))), 5, 0.075, 5)); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
  const t = { x, y, z, ry, rz };
  b.at('stone', g, color, t); for (const q of tubes) b.at('stone', q, '#35404a', { ...t });
  if (!open) b.at('stone', new THREE.BoxGeometry(rw + 0.5, 0.36, rd + 0.2), '#2c343c', { x, y: y + h + 0.06, z, ry, rz });
  for (const k of [-1, 1]) if (long && !open) b.at('stone', new THREE.ConeGeometry(0.2, 0.6, 6), '#2c343c', { x: x + Math.cos(ry) * k * (rw / 2 + 0.2), y: y + h + 0.42, z: z - Math.sin(ry) * k * (rw / 2 + 0.2), ry, rz });
  const ring = (W, D, top, y0) => { if (!shaft) return b.site.solid(x, z, W, D, top, { ry, y0 }); if (W / 2 < shaft + 0.1 || D / 2 < shaft + 0.1) return; for (const k of [-1, 1]) { b.site.solid(x, z + k * (D / 2 + shaft) / 2, W, D / 2 - shaft, top, { y0 }); b.site.solid(x + k * (W / 2 + shaft) / 2, z, W / 2 - shaft, 2 * shaft, top, { y0 }); } };
  if (solid) { ring(w * 0.96, d * 0.96, y + h * 0.16, y - 0.15); ring(w * 0.7, d * 0.7, y + h * 0.34, y - 0.1); ring(w * 0.4 + rw * 0.3, d * 0.4 + rd * 0.3, y + h * 0.75, y); }
}
// A garden wall with its own little roof; the top of it is a path
export function gardenWall(b, x, z, w, { ry = 0, h = 2.5, color = CREAM, torn = 0.1 } = {}) {
  const c = Math.cos(ry), s = Math.sin(ry); b.box(x, z, w, 0.45, h, { ry, mat: 'plaster', color, soft: 0 }); b.box(x, z, w + 0.05, 0.6, 0.4, { ry, mat: 'stone', color: '#6d7072', solid: false, soft: 0 });
  for (let i = 0; i < Math.round(w / 2.4) + 1; i++) { const o = -w / 2 + (i * w) / Math.round(w / 2.4); b.box(x + c * o, z - s * o, 0.16, 0.52, h, { ry, mat: 'wood', color: BEAM, solid: false, soft: 0 }); }
  const n = Math.round(w / 0.42); for (let i = 0; i < n; i++) { if (b.r() < torn) continue; const o = (i + 0.5 - n / 2) * (w / n); for (const k of [-1, 1]) { const g = new THREE.CylinderGeometry(0.13, 0.15, 0.78, 8, 1, false); g.rotateX(k * 1.12); g.translate(0, 0, k * 0.32); b.at('stone', g, b.pick(['#4b575e', '#43505a', '#55625f']), { x: x + c * o, y: h + 0.2, z: z - s * o, ry }); } }
  b.box(x, z, w, 0.9, 0.12, { y: h, ry, mat: 'stone', color: '#39434a', solid: false, soft: 0 }); b.at('stone', new THREE.CylinderGeometry(0.15, 0.15, w, 8).rotateZ(Math.PI / 2), '#39434a', { x, y: h + 0.4, z, ry }); b.site.solid(x, z, w, 0.95, h + 0.42, { ry });
}
// Bushes and bamboo
export function bush(b, x, z, s = 1, color = '#3f7a2c') {
  const C = new THREE.Color(color), y = s * 0.55; b.at('leaf', new THREE.IcosahedronGeometry(s * 0.8, 2).scale(1, 0.8, 1), C.clone().multiplyScalar(0.3).getStyle(), { x, y, z });
  for (let i = 0; i < 130 * s; i++) { const a = b.r(6.283), k = b.r(1, -0.35), q = Math.sqrt(1 - k * k), r = s * (0.8 + b.r(0.16)), l = 0.16 + b.r(0.1); b.at('leaf', new THREE.CircleGeometry(l, 5).scale(0.6, 1, 1).rotateX(b.r(0.9, -1.4)), C.clone().multiplyScalar(0.55 + 0.6 * Math.max(0, k) + b.r(0.25)).getStyle(), { x: x + Math.cos(a) * q * r, y: y + k * r * 0.82, z: z + Math.sin(a) * q * r, ry: Math.PI / 2 - a + b.r(0.6, -0.6) }); }
  b.site.drum(x, z, s * 0.6, s * 1.1);
}
export function bamboo(b, x, z, r, n) {
  for (let i = 0; i < n; i++) {
    const a = b.r(6.283), q = Math.sqrt(b.r()) * r, X = x + Math.cos(a) * q, Z = z + Math.sin(a) * q, h = 5 + b.r(4), lx = b.r(0.7, -0.7), lz = b.r(0.7, -0.7), c = b.pick(['#5d8a3a', '#6f9a44', '#7f8f4a', '#8c8450']);
    const at = (t) => [X + lx * t * t, h * t - 0.1, Z + lz * t * t]; b.put('plain', pipe([0, 0.3, 0.6, 1].map(at), 0.065, 8, 6), c); for (let k = 1; k < 9; k++) b.at('plain', new THREE.CylinderGeometry(0.085, 0.085, 0.05, 7), '#3c5226', ((p) => ({ x: p[0], y: p[1], z: p[2] }))(at(k / 9)));
    for (let k = 0; k < 16; k++) { const p = at(0.45 + b.r(0.55)); b.at('leaf', new THREE.CircleGeometry(0.3, 4).scale(0.22, 1.3, 1).translate(0, 0.3, 0).rotateX(b.r(2.2, 1.2)), b.pick(['#4f8a33', '#6aa33f', '#3d6e2b']), { x: p[0], y: p[1], z: p[2], ry: b.r(6.28) }); }
    if (i % 3 === 0) b.site.drum(X, Z, 0.16, h);
  }
}
const boulder = (b, x, z, w, h, seed) => { const g = new THREE.IcosahedronGeometry(1, 3), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const X = p.getX(i), Y = p.getY(i), Z = p.getZ(i), n = 1 + 0.13 * Math.sin(X * 3.1 + seed) * Math.cos(Z * 2.7 + seed * 2) + 0.07 * Math.sin(Y * 6 + seed * 3 + X * 4), taper = 1 - 0.32 * Math.max(0, Y); p.setXYZ(i, X * n * taper, Y * n, Z * n * taper); } g.computeVertexNormals(); b.at('stone', g, (X, Y, Z, c) => c.set('#858b8c').lerp(new THREE.Color('#48702c'), THREE.MathUtils.smoothstep(0.75 - Y + 0.3 * Math.sin(X * 5 + Z * 3), 0, 0.7)), { x, y: h * 0.42, z, s: [w / 2, h * 0.58, w / 2], ry: seed }); b.site.drum(x, z, w * 0.42, h * 0.97); };
const shoji = (b, x, z, w, h, ry, y = 0, torn = true) => { const c = Math.cos(ry), s = Math.sin(ry); b.box(x, z, w, 0.08, h, { y, ry, mat: 'glow', color: torn && b.r() < 0.4 ? '#57442a' : '#e8c88a', solid: false, soft: 0, bright: 0.6 }); for (let i = 0; i <= 4; i++) { const o = -w / 2 + (w * i) / 4; b.box(x + c * o, z - s * o, 0.07, 0.14, h, { y, ry, mat: 'wood', color: BEAM, solid: false, soft: 0 }); } for (let i = 0; i <= 4; i++) b.box(x, z, w, 0.13, 0.06, { y: y + (h * i) / 4 - 0.03, ry, mat: 'wood', color: BEAM, solid: false, soft: 0 }); };
const strung = (b, a, c, n, sag = 0.8) => { const pts = []; for (let i = 0; i <= 8; i++) { const t = i / 8; pts.push([a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (c[2] - a[2]) * t]); } b.put('iron', pipe(pts, 0.018, 20, 4), '#15100f'); for (let i = 1; i <= n; i++) { const t = i / (n + 1); if (b.r() < 0.12) continue; paperLantern(b, a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t - sag * 4 * t * (1 - t) - 0.42, a[2] + (c[2] - a[2]) * t, 0.9 + b.r(0.25)); } };

export function zen(loc, api) {
  const b = new Build(loc, api, { sheet: [2048, 2048] }), W = 24, D = 17, stones = [[-6.2, 1.4, 3.6, 3.9], [-3.5, 0.2, 1.4, 1.25], [1.2, 4.6, 2.4, 1.35], [7.4, 4.4, 2.7, 2.75], [3.4, -3.6, 3.4, 1.5], [9.4, -2.2, 2, 1.3], [-9.6, -4.6, 2.2, 1.4]];
  b.art('rake', 1920, 1360, (x, w, h) => {
    const k = w / W, P = stones.map(([a, c, r]) => [(W / 2 - a) * k, (D / 2 - c) * k, r * k / 2]); x.fillStyle = '#c9bea2'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 26000; i++) { const q = b.rand(); x.fillStyle = q < 0.5 ? 'rgba(90,80,60,.16)' : 'rgba(255,250,235,.2)'; x.fillRect(b.rand() * w, b.rand() * h, 3, 3); }
    const line = (fn, n, c, o, lw) => { x.strokeStyle = c; x.lineWidth = lw; x.beginPath(); for (let i = 0; i <= n; i++) { const [a, d] = fn(i / n); x[i ? 'lineTo' : 'moveTo'](a, d + o); } x.stroke(); };
    for (let y = 14; y < h; y += 26) { const f = (t) => [t * w, y + Math.sin(t * 7 + y * 0.004) * 14]; line(f, 60, 'rgba(84,72,50,.6)', 0, 9); line(f, 60, 'rgba(255,248,228,.75)', 8, 6); }
    for (const [cx, cy, r] of P) { x.fillStyle = '#c9bea2'; x.beginPath(); x.arc(cx, cy, r + 150, 0, 7); x.fill(); for (let q = r + 14; q < r + 150; q += 26) { x.strokeStyle = 'rgba(84,72,50,.6)'; x.lineWidth = 9; x.beginPath(); x.arc(cx, cy, q, 0, 7); x.stroke(); x.strokeStyle = 'rgba(255,248,228,.75)'; x.lineWidth = 6; x.beginPath(); x.arc(cx, cy, q + 8, 0, 7); x.stroke(); } }
    x.fillStyle = 'rgba(96,84,62,.55)'; for (let i = 0; i < 26; i++) { const t = i / 26, a = w * (0.1 + t * 0.8), d = h * (0.86 - t * 0.5 + Math.sin(t * 5) * 0.05) + (i % 2) * 26; x.beginPath(); x.ellipse(a, d, 17, 10, -0.5, 0, 7); x.fill(); }
  });
  b.art('badge', 260, 340, (x, w, h) => { // a pass with a clip slot, a face that gives nothing away, and a bar code
    x.fillStyle = '#f6f8fb'; x.beginPath(); x.roundRect(0, 0, w, h, 22); x.fill(); const g = x.createLinearGradient(0, 0, w, 0); g.addColorStop(0, '#0082fa'); g.addColorStop(1, '#00f2fe'); x.fillStyle = g; x.beginPath(); x.roundRect(0, 0, w, 86, [22, 22, 0, 0]); x.fill();
    x.fillStyle = '#0a2a44'; x.beginPath(); x.roundRect(w / 2 - 34, 10, 68, 14, 7); x.fill(); injective(x, 46, 54, 44, '#fff'); x.textAlign = 'left'; fit(x, 'INJECTIVE', 78, 66, 160, 34, `700 %px ${SLIM}`, '#fff');
    x.fillStyle = '#dfe7ef'; x.beginPath(); x.roundRect(22, 104, 96, 116, 10); x.fill(); x.fillStyle = '#17171c'; x.beginPath(); x.arc(70, 150, 30, 0, 7); x.fill(); x.beginPath(); x.ellipse(70, 222, 44, 34, 0, Math.PI, 0); x.fill(); x.fillStyle = '#d9a781'; x.fillRect(46, 142, 48, 12); x.fillStyle = '#19b8cc'; x.fillRect(40, 128, 60, 7);
    fit(x, 'CORE TEAM', 132, 130, 112, 26, `700 %px ${SLIM}`, '#10202e'); fit(x, 'Ninja', 132, 160, 112, 22, `500 %px ${SLIM}`, '#4f6273'); fit(x, 'ID 0x0000…dead', 132, 186, 112, 16, `500 %px ${SLIM}`, '#8696a4'); x.fillStyle = '#19e6a0'; x.beginPath(); x.roundRect(132, 198, 74, 22, 11); x.fill(); fit(x, 'ALIVE', 169, 215, 60, 16, `700 %px ${SLIM}`, '#063a26', 'center');
    const hg = x.createLinearGradient(0, 236, w, 262); for (const [t, c] of [[0, '#7df0ff'], [0.3, '#b08cff'], [0.6, '#ffe58a'], [1, '#7dffb8']]) hg.addColorStop(t, c); x.fillStyle = hg; x.fillRect(0, 236, w, 26); injective(x, w - 26, 249, 18, 'rgba(255,255,255,.8)');
    x.fillStyle = '#10202e'; for (let i = 0, px = 24; px < w - 24; i++) { const bw = 2 + ((i * 7) % 5); x.fillRect(px, 276, bw, 40); px += bw + 2 + ((i * 3) % 4); } });
  b.art('scroll', 380, 580, (x, w, h) => { x.fillStyle = '#ece3c8'; x.fillRect(0, 0, w, h); x.fillStyle = '#3a291c'; x.fillRect(0, 0, w, 26); x.fillRect(0, h - 26, w, 26); const g = x.createLinearGradient(0, 120, w, 330); g.addColorStop(0, '#0082fa'); g.addColorStop(1, '#00d8ee'); injective(x, w / 2, 215, 230, g); ['Breathe in.', 'Ship.', 'Breathe out.'].forEach((t, i) => fit(x, t, w / 2, 410 + i * 54, w * 0.8, 50, `700 %px ${GOTHIC}`, '#2a1a0c', 'center')); });
  b.art('ward', 400, 250, (x, w, h) => { x.fillStyle = '#efe6cc'; x.fillRect(0, 0, w, h); x.strokeStyle = '#19b8cc'; x.lineWidth = 8; x.strokeRect(8, 8, w - 16, h - 16); fit(x, 'Quiet. Team at work.', w / 2, 86, w * 0.86, 56, `700 %px ${GOTHIC}`, '#2a1a0c', 'center'); fit(x, 'No orders past this line', w / 2, 150, w * 0.84, 44, `700 %px ${GOTHIC}`, '#0e7e8f', 'center'); fit(x, 'Shoes off, seedlings welcome', w / 2, 204, w * 0.8, 30, `500 %px ${SLIM}`, '#5a4a36', 'center'); });
  b.art('quiet', 420, 150, (x, w, h) => { x.fillStyle = '#3a291c'; x.fillRect(0, 0, w, h); fit(x, 'Please do not chart', w / 2, 66, w * 0.9, 56, `700 %px ${GOTHIC}`, '#eadfc2', 'center'); fit(x, 'on the sand', w / 2, 124, w * 0.9, 56, `700 %px ${GOTHIC}`, '#eadfc2', 'center'); });
  b.ground('rake', 0, 0, W, D); for (const k of [-1, 1]) { b.box(0, k * (D / 2 + 0.15), W + 0.6, 0.3, 0.16, { color: '#5f6566', solid: false, soft: 0 }); b.box(k * (W / 2 + 0.15), 0, 0.3, D, 0.16, { color: '#5f6566', solid: false, soft: 0 }); }
  stones.forEach(([x, z, w, h], i) => boulder(b, x, z, w, h, i + 1)); b.rock(-4.4, 2.8, 0.5);
  stoneLantern(b, 12.8, 6.2, 1.5); stoneLantern(b, -13.6, -9.4, 1); stoneLantern(b, 14, -9.5, 1);
  // The wall behind, with a piece fallen out of it
  gardenWall(b, -2.6, 12.4, 11); gardenWall(b, 10.6, 12.4, 9); gardenWall(b, 16.6, 6.6, 11, { ry: Math.PI / 2 }); gardenWall(b, 16.6, -6.4, 8, { ry: Math.PI / 2, torn: 0.35 }); b.box(4.5, 12.3, 2.8, 0.5, 1.25, { mat: 'plaster', color: '#a8966f', soft: 0.08 }); for (let i = 0; i < 9; i++) b.box(4.4 + b.r(2, -2), 11.2 + b.r(1, -1.4), b.r(0.7, 0.3), b.r(0.5, 0.2), b.r(0.3, 0.14), { ry: b.r(3), mat: 'plaster', color: '#a8966f', solid: false });
  gardenWall(b, 5, -12.6, 9, { h: 1.0, torn: 0.2 }); gardenWall(b, -7, -12.8, 8, { h: 1.0, torn: 0.3 }); b.box(11.6, -11, 0.5, 5, 1.35, { mat: 'plaster', color: CREAM, ry: 0.5 });
  // The house: a porch along the garden, paper doors, a deep roof, and one big quiet room
  const fl = 1.05, X0 = -24.5, X1 = -13.5, WALL = -16.3, mid = (X0 + X1) / 2, wide = X1 - X0;
  b.box(mid, 0.4, wide, 14.6, 0.16, { y: fl - 0.16, mat: 'wood', color: '#7a5636', soft: 0 }); b.site.solids.pop(); b.site.solid(mid, 0.4, wide, 14.6, fl);
  for (let i = 0; i < 16; i++) b.at('floor', new THREE.PlaneGeometry(X1 - WALL - 0.1, 0.84).rotateX(-Math.PI / 2), b.pick(['#8a6340', '#7b5535', '#94704a']), { x: (X1 + WALL) / 2, y: fl + 0.012, z: -6.4 + i * 0.9 });
  for (let i = 0; i < 4; i++) for (let k = 0; k < 8; k++) { const w = (WALL - X0 - 0.5) / 4, d = 14 / 8, x = X0 + 0.35 + (i + 0.5) * w, z = -6.6 + (k + 0.5) * d; b.at('mats', new THREE.PlaneGeometry(w - 0.07, d - 0.07).rotateX(-Math.PI / 2), (i + k) % 2 ? '#b3ab72' : '#a69f68', { x, y: fl + 0.014, z }); } // tatami
  b.at('mats', new THREE.PlaneGeometry(WALL - X0 - 0.3, 14.2).rotateX(-Math.PI / 2), '#2c2a20', { x: (X0 + WALL) / 2, y: fl + 0.008, z: 0.4 });
  for (const z of [-6.6, -2, 2.6, 7.4]) { b.box(-13.7, z, 0.26, 0.26, 4, { mat: 'wood', color: BEAM }); b.box(-13.7, z, 0.5, 0.5, 0.24, { color: '#70767a', solid: false }); }
  for (const [z, t] of [[-4.2, 0], [0.4, 1], [5, 0]]) { if (t) { shoji(b, WALL, z - 1.2, 2, 2.7, Math.PI / 2, fl); } else shoji(b, WALL, z, 4.2, 2.7, Math.PI / 2, fl); } b.site.solid(WALL, -4.2, 0.3, 4.4, 4); b.site.solid(WALL, 5, 0.3, 4.4, 4); b.site.solid(WALL, -0.8, 0.3, 2.2, 4);
  b.box(X0 + 0.2, 0.4, 0.3, 14.4, 4, { mat: 'plaster', color: CREAM, soft: 0 }); for (const k of [-1, 1]) { b.box((X0 + WALL) / 2, 0.4 + k * 7.2, WALL - X0, 0.3, 4, { mat: 'plaster', color: CREAM, soft: 0 }); for (const x of [X0 + 0.3, (X0 + WALL) / 2, WALL]) b.box(x, 0.4 + k * 7.2, 0.24, 0.36, 4, { mat: 'wood', color: BEAM, solid: false, soft: 0 }); }
  b.box(mid, 0.4, wide + 0.2, 14.8, 0.3, { y: 3.85, mat: 'wood', color: BEAM, solid: false, soft: 0 }); roof(b, mid + 0.3, 0.4, wide + 3.4, 18, 4.15, 3, { ridge: 0.55, gone: 0.05 }); b.lamp(-15, 2.8, 0.4, '#ffc070', 30); b.lamp(-12, 2, -5, '#ffb868', 30); b.lamp(-20, 3.1, -3, '#ffc98a', 20); b.lamp(-20, 3.1, 3.8, '#ffc98a', 20);
  for (let i = 0; i < 2; i++) b.box(-13.1 + i * 0.5, -2.4, 0.5, 2.2, 0.72 - i * 0.36, { mat: 'wood', color: '#8a6340' }); b.box(-12, 8.6, 1.8, 1.6, 1.5, { mat: 'wood', color: '#6d4c30' }); b.box(-12.9, 10.6, 1.8, 1.6, 2.9, { mat: 'wood', color: '#5d4029' });
  // Nothing dead gets past the door: a rope, paper, and a line on the sill
  { const z0 = 0.3, z1 = 2.8, zm = (z0 + z1) / 2; b.put('wood', pipe([[WALL + 0.12, fl + 2.75, z0 - 0.2], [WALL + 0.16, fl + 2.45, zm - 0.5], [WALL + 0.16, fl + 2.45, zm + 0.5], [WALL + 0.12, fl + 2.75, z1 + 0.2]], 0.1, 24, 8), '#cdb98a');
    for (let i = 2; i < 4; i++) for (let k = 0; k < 3; k++) b.box(WALL + 0.16, z0 + 0.4 + i * 0.57 + (k % 2) * 0.1, 0.02, 0.17, 0.2, { y: fl + 2.18 - k * 0.19, mat: 'glow', color: '#efeadb', solid: false, soft: 0, bright: 0.6 });
    b.at('glow', new THREE.BoxGeometry(0.16, 0.03, z1 - z0), '#35d6e8', { x: WALL, y: fl + 0.03, z: zm }, 1.6); b.lamp(WALL + 0.4, fl + 0.5, zm, '#35d6e8', 14);
    b.hang('ward', WALL + 0.17, fl + 1.5, z1 + 0.95, 1.25, 0.8, { ry: Math.PI / 2, lit: 0.5, back: { mat: 'wood', color: BEAM } });
    for (let i = 0; i < 6; i++) { const z = -1.6 - i * 0.62, c = ['#e8e4da', '#1c1c20', '#e8e4da', '#5a3a22', '#19b8cc', '#1c1c20'][i]; for (const k of [-1, 1]) { b.at('indoor', new THREE.CapsuleGeometry(0.07, 0.17, 3, 8).rotateZ(Math.PI / 2), c, { x: WALL + 0.62, y: fl + 0.075, z: z + k * 0.1, ry: b.r(0.16, -0.08) }); b.at('indoor', new THREE.BoxGeometry(0.3, 0.025, 0.15), '#f2efe6', { x: WALL + 0.62, y: fl + 0.012, z: z + k * 0.1 }); } } } // their shoes
  // The team, sitting very still. Nobody can say who is under the masks
  const sitter = (x, z, ry, { top = '#1d2740', legs = top, band = '#ffffff', skin = '#d9a781', suit = false, tie = null, hood = false, s = 1.2, pad = '#3a2a5c' } = {}) => {
    // Cloth gets darker in its folds and towards the floor, so nobody looks moulded out of one lump
    const shade = (color, lo = 0.62) => (px, py, pz, c) => c.set(color).multiplyScalar(lo + (1 - lo) * Math.min(1, Math.max(0, (py - fl) / (0.95 * s))) + 0.05 * Math.sin(px * 37 + pz * 41 + py * 23));
    const part = (mat, g, color, lx, ly, lz, bright) => b.at(mat, g.translate(lx, ly, lz).scale(s, s, s), mat === 'cloth' ? shade(color) : color, { x, y: fl, z, ry }, bright), cap = (r, l, n = 14) => new THREE.CapsuleGeometry(r, l, 6, n), ball = (r) => new THREE.SphereGeometry(r, 20, 14), limb = (r0, r1, l) => new THREE.CylinderGeometry(r1, r0, l, 14, 3);
    // One smooth shape along a path, as thick at each point as it is told to be, closed with a round end
    const flesh = (pts, radii, sides = 14, steps = 20) => { const curve = new THREE.CatmullRomCurve3(pts.map((q) => new THREE.Vector3(...q))), g = new THREE.TubeGeometry(curve, steps, 1, sides), at = g.attributes.position, c = new THREE.Vector3(), v = new THREE.Vector3();
      for (let i = 0; i <= steps; i++) { const u = i / steps, f = u * (radii.length - 1), a = Math.min(radii.length - 2, Math.floor(f)), r = radii[a] + (radii[a + 1] - radii[a]) * (f - a); curve.getPointAt(u, c);
        for (let j = 0; j <= sides; j++) { const n = i * (sides + 1) + j; v.fromBufferAttribute(at, n).sub(c).multiplyScalar(r).add(c); at.setXYZ(n, v.x, v.y, v.z); } }
      g.computeVertexNormals(); return g; };
    const INK = '#17171c', SOLE = suit ? '#15151a' : '#ece8dd';
    // The cushion: stitched edge, a button, a tassel at each corner
    part('cloth', new THREE.CylinderGeometry(0.47, 0.5, 0.1, 28), pad, 0, 0.05, 0.05); part('cloth', new THREE.TorusGeometry(0.47, 0.022, 6, 32).rotateX(Math.PI / 2), '#d9b45a', 0, 0.1, 0.05);
    for (let i = 0; i < 4; i++) { const a = i * 1.5708 + 0.785; part('cloth', new THREE.ConeGeometry(0.022, 0.09, 6).rotateZ(Math.PI / 2).rotateY(-a), '#d9b45a', Math.cos(a) * 0.53, 0.05, 0.05 + Math.sin(a) * 0.53); }
    // Legs crossed, each one a single shape from hip to ankle: thick in the thigh, a knee, a calf, and it narrows
    for (const k of [-1, 1]) {
      part('cloth', flesh([[k * 0.1, 0.27, 0.0], [k * 0.27, 0.27, 0.17], [k * 0.4, 0.25, 0.33], [k * 0.3, 0.21, 0.42], [k * 0.1, 0.19, 0.45], [-k * 0.07, 0.185, 0.45]], [0.13, 0.125, 0.105, 0.098, 0.082, 0.058]), legs, 0, 0, 0);
      part('cloth', new THREE.TorusGeometry(0.06, 0.011, 5, 14).rotateY(Math.PI / 2), '#0e0e12', -k * 0.07, 0.185, 0.45); // the hem, tied at the ankle
      // A foot lying on its side, sole up: heel, arch, the ball of it and toes. The ones in gi wear split-toed socks
      part('skin', flesh([[-k * 0.07, 0.185, 0.45], [-k * 0.13, 0.175, 0.47], [-k * 0.2, 0.17, 0.475], [-k * 0.26, 0.168, 0.465]], [0.05, 0.047, 0.052, 0.038]).scale(1, 0.72, 1), SOLE, 0, 0.05, 0);
      part('skin', ball(0.045).scale(1, 0.8, 0.95), SOLE, -k * 0.065, 0.185, 0.445); part('skin', ball(0.03).scale(1.2, 0.75, 1), SOLE, -k * 0.285, 0.171, 0.478); part('skin', ball(0.026).scale(1.3, 0.75, 1), SOLE, -k * 0.283, 0.17, 0.446);
      if (!suit) part('cloth', new THREE.BoxGeometry(0.03, 0.004, 0.006), '#b9b3a4', -k * 0.283, 0.189, 0.462);
      for (let f = 0; f < 3; f++) part('cloth', new THREE.BoxGeometry(0.26, 0.006, 0.012).rotateY(-k * 0.78), '#0b0b0f', k * 0.21, 0.385 - f * 0.012, 0.13 + f * 0.05); // creases along the thigh
    }
    part('cloth', ball(0.2).scale(1.38, 0.78, 1.12), legs, 0, 0.26, -0.01);
    // A body with a waist and shoulders, turned on a lathe and pressed flat front to back
    const prof = [[0.01, 0.3], [0.2, 0.31], [0.215, 0.4], [0.2, 0.5], [0.21, 0.6], [0.235, 0.72], [0.245, 0.8], [0.22, 0.87], [0.14, 0.915], [0.075, 0.93], [0.01, 0.93]].map(([r, y]) => new THREE.Vector2(r, y));
    part('cloth', new THREE.LatheGeometry(prof, 24).scale(1.12, 1, 0.74), top, 0, 0, 0);
    // Arms in one piece: a shoulder, down to the elbow, the forearm out along the thigh, a cuff, and a hand laid open on the knee
    for (const k of [-1, 1]) {
      part('cloth', flesh([[k * 0.2, 0.86, -0.01], [k * 0.275, 0.82, 0.0], [k * 0.325, 0.69, 0.02], [k * 0.35, 0.56, 0.07], [k * 0.35, 0.47, 0.2], [k * 0.345, 0.425, 0.31]], [0.075, 0.09, 0.082, 0.074, 0.066, 0.058]), top, 0, 0, 0);
      part('cloth', new THREE.CylinderGeometry(0.061, 0.058, 0.04, 14).rotateX(1.2), suit ? '#f1efe9' : top, k * 0.344, 0.418, 0.326);
      part('skin', flesh([[k * 0.344, 0.412, 0.335], [k * 0.345, 0.398, 0.365]], [0.036, 0.04]), skin, 0, 0, 0); // the wrist
      part('skin', ball(0.05).scale(1, 0.4, 1.12), skin, k * 0.345, 0.392, 0.405); // the palm, turned up
      part('skin', flesh([[k * 0.31, 0.39, 0.385], [k * 0.285, 0.392, 0.415], [k * 0.275, 0.398, 0.448]], [0.017, 0.015, 0.012]), skin, 0, 0, 0); // the thumb
      for (let f = 0; f < 4; f++) { const fx = k * (0.312 + f * 0.023) + (f - 1.5) * 0.002, len = [0.052, 0.062, 0.058, 0.044][f]; // four fingers, each bent a little at two joints
        part('skin', flesh([[fx, 0.393, 0.445], [fx, 0.397, 0.445 + len * 0.55], [fx, 0.389, 0.445 + len * 0.95], [fx, 0.372, 0.445 + len * 1.2]], [0.0135, 0.0125, 0.0115, 0.0095]), skin, 0, 0, 0); part('skin', ball(0.0098), skin, fx, 0.37, 0.445 + len * 1.22); }
    }
    // Head: a face under the cloth, eyes shut, one brow each, and the strip of skin the mask leaves
    part('skin', new THREE.CylinderGeometry(0.07, 0.08, 0.1, 14), skin, 0, 0.95, 0); part('skin', ball(0.185).scale(1, 1.04, 1), skin, 0, 1.1, 0);
    part('cloth', new THREE.SphereGeometry(0.2, 26, 14, 0, 6.2832, 0, 1.2).scale(1, 1.04, 1), INK, 0, 1.1, 0); part('cloth', new THREE.SphereGeometry(0.2, 26, 14, 0, 6.2832, 1.64, 1.6).scale(1, 1.04, 1), INK, 0, 1.1, 0);
    part('cloth', ball(0.03).scale(1, 1.3, 1.1), INK, 0, 1.045, 0.186); part('cloth', new THREE.TorusGeometry(0.2, 0.008, 5, 30).rotateX(Math.PI / 2), '#0a0a0d', 0, 1.068, 0.002); part('cloth', new THREE.CylinderGeometry(0.105, 0.14, 0.09, 16), INK, 0, 0.94, 0); // nose under the mask, its hem, a collar
    for (const k of [-1, 1]) { part('cloth', new THREE.TorusGeometry(0.028, 0.006, 5, 12, Math.PI).rotateZ(Math.PI).rotateY(k * 0.36), '#1b120d', k * 0.072, 1.118, 0.172); part('cloth', new THREE.BoxGeometry(0.062, 0.011, 0.012).rotateZ(-k * 0.16).rotateY(k * 0.36), '#24170f', k * 0.074, 1.146, 0.176); part('skin', ball(0.03).scale(0.5, 1, 0.8), skin, k * 0.187, 1.1, 0.0); }
    // The headband: a plate on the brow, a knot behind, two tails
    part('cloth', new THREE.CylinderGeometry(0.203, 0.203, 0.05, 28, 1, true), band, 0, 1.2, 0); part('iron', new THREE.BoxGeometry(0.13, 0.044, 0.014), '#c9d2dc', 0, 1.2, 0.2); part('glow', new THREE.TorusGeometry(0.012, 0.004, 4, 10), '#19b8cc', 0, 1.2, 0.209, 1.2);
    part('cloth', ball(0.026), band, 0, 1.2, -0.21); for (const k of [-1, 1]) part('cloth', new THREE.BoxGeometry(0.04, 0.24, 0.008).rotateZ(k * 0.22).rotateX(0.3), band, k * 0.045, 1.07, -0.25);
    if (suit) { // jacket, lapels, a collar, buttons, a pocket square
      part('cloth', new THREE.BoxGeometry(0.15, 0.3, 0.02), '#f1efe9', 0, 0.75, 0.152); for (const k of [-1, 1]) { part('cloth', new THREE.BoxGeometry(0.085, 0.34, 0.024).rotateZ(-k * 0.3), top, k * 0.088, 0.74, 0.162); part('cloth', new THREE.BoxGeometry(0.05, 0.07, 0.02).rotateZ(k * 0.7), '#f1efe9', k * 0.045, 0.9, 0.14); }
      if (tie) { part('cloth', new THREE.BoxGeometry(0.04, 0.035, 0.026), tie, 0, 0.875, 0.166); part('cloth', new THREE.CylinderGeometry(0.03, 0.012, 0.26, 4).rotateY(0.785).scale(1, 1, 0.35), tie, 0, 0.735, 0.168); }
      for (let i = 0; i < 2; i++) part('iron', ball(0.011), '#0c0c10', 0.03, 0.55 - i * 0.07, 0.172); part('cloth', new THREE.BoxGeometry(0.05, 0.018, 0.01), '#f1efe9', -0.14, 0.8, 0.16);
    } else if (hood) { part('cloth', ball(0.17).scale(1.25, 0.72, 0.85), top, 0, 0.93, -0.13); part('cloth', new THREE.BoxGeometry(0.28, 0.11, 0.03), top, 0, 0.5, 0.165); for (const k of [-1, 1]) part('cloth', cap(0.006, 0.2, 6), '#f2f2f2', k * 0.04, 0.78, 0.168); part('cloth', new THREE.BoxGeometry(0.008, 0.36, 0.012), '#0f6f80', 0, 0.68, 0.166); }
    else { // a gi: one side folded over the other, and a belt knotted in front
      for (const k of [-1, 1]) part('cloth', new THREE.BoxGeometry(0.1, 0.44, 0.02).rotateZ(-k * 0.42), k > 0 ? top : top, k * 0.07, 0.72, 0.158 + (k > 0 ? 0.006 : 0)); part('cloth', new THREE.BoxGeometry(0.03, 0.44, 0.012).rotateZ(-0.42), '#ffffff', 0.108, 0.735, 0.172); part('cloth', new THREE.BoxGeometry(0.07, 0.07, 0.016).rotateZ(0.785), '#e9e6de', 0, 0.87, 0.146);
      part('cloth', new THREE.CylinderGeometry(0.218, 0.222, 0.06, 24, 1, true).scale(1.12, 1, 0.76), '#15151a', 0, 0.46, 0); part('cloth', new THREE.BoxGeometry(0.06, 0.05, 0.03), '#15151a', 0, 0.46, 0.172); for (const k of [-1, 1]) part('cloth', new THREE.BoxGeometry(0.035, 0.14, 0.012).rotateZ(k * 0.3), '#15151a', k * 0.03, 0.38, 0.178); }
    // The pass they all wear: one ribbon, down from the clip, up over each shoulder and round the back of the neck
    part('cloth', pipe([[0.012, 0.6, 0.182], [0.06, 0.76, 0.178], [0.105, 0.885, 0.135], [0.135, 0.945, 0.04], [0.11, 0.965, -0.085], [0, 0.972, -0.135], [-0.11, 0.965, -0.085], [-0.135, 0.945, 0.04], [-0.105, 0.885, 0.135], [-0.06, 0.76, 0.178], [-0.012, 0.6, 0.182]], 0.0075, 40, 5).scale(1, 1, 1), '#19b8cc', 0, 0, 0);
    part('iron', new THREE.BoxGeometry(0.03, 0.03, 0.012), '#c9d2dc', 0, 0.6, 0.18);
    part('skin', new THREE.BoxGeometry(0.118, 0.152, 0.008), '#dfe6ee', 0, 0.51, 0.181);
    const bx = 0.187 * s; b.hang('badge', x + Math.sin(ry) * bx, fl + 0.51 * s, z + Math.cos(ry) * bx, 0.112 * s, 0.146 * s, { ry, lit: 0.7 });
  };
  const TEAM = [[-4.6, { top: '#2b2f3a', suit: true, tie: '#19b8cc', band: '#19b8cc' }], [-2.8, { top: '#c9d6e8', legs: '#34537f', band: '#f2f2f2', skin: '#c79673' }], [-0.9, { top: '#141a2e', suit: true, tie: null, band: '#ffffff', skin: '#e0b48f', s: 1.27, pad: '#7a1f2a' }], [1.7, { top: '#f4f4f1', legs: '#2c4a78', band: '#ffffff', skin: '#b98a63', s: 1.27, pad: '#7a1f2a' }], [3.6, { top: '#19a3b8', legs: '#34537f', hood: true, band: '#f2f2f2' }], [5.4, { top: '#101014', suit: true, tie: '#b3262b', band: '#b3262b', skin: '#e3bd9c' }]];
  TEAM.forEach(([z, o], i) => sitter(-21.9 + Math.abs(i - 2.5) * 0.32, z, Math.PI / 2 + (2.5 - i) * 0.07, o));
  const team = TEAM.map(([z, o], i) => ({ x: -21.9 + Math.abs(i - 2.5) * 0.32, z, y: fl + 0.8 * (o.s || 1.2) })); // where a snowball would land
  // What they are looking at, if their eyes were open
  b.box(-19.6, 0.4, 0.9, 3.4, 0.34, { y: fl, mat: 'indoor', color: '#2b1a12' }); b.drum(-19.6, 0.4, 0.2, 0.14, { y: fl + 0.34, mat: 'iron', color: '#b08a3a', solid: false, sides: 16 }); for (let i = 0; i < 3; i++) b.at('indoor', new THREE.CylinderGeometry(0.008, 0.008, 0.34, 5), '#7a5a3a', { x: -19.6 + (i - 1) * 0.05, y: fl + 0.62, z: 0.4 + (i - 1) * 0.04, rz: (i - 1) * 0.12 }); b.at('glow', new THREE.SphereGeometry(0.014, 6, 5), '#ff7a3a', { x: -19.6, y: fl + 0.8, z: 0.4 }, 2);
  for (const [z, c] of [[-0.9, '#9aa0a8'], [1.5, '#2a2c33']]) { b.at('indoor', new THREE.BoxGeometry(0.5, 0.03, 0.36), c, { x: -19.6, y: fl + 0.36, z, ry: 0.1 }); b.hang('badge', -19.6, fl + 0.378, z, 0.12, 0.15, { rx: -Math.PI / 2, lit: 0.3 }); } // laptops, shut for once
  for (const z of [-0.2, 0.9, -1.4]) { b.drum(-19.35, z, 0.055, 0.09, { y: fl + 0.34, mat: 'plaster', color: '#e9e2cf', solid: false, sides: 12 }); } b.drum(-19.7, -0.35, 0.13, 0.17, { y: fl + 0.34, mat: 'iron', color: '#3a3f46', solid: false, sides: 14 });
  b.box(X0 + 0.42, 0.4, 0.14, 1.82, 2.5, { y: fl + 0.3, mat: 'wood', color: '#2b1a12', solid: false, soft: 0 }); b.hang('scroll', X0 + 0.5, fl + 1.55, 0.4, 1.5, 2.29, { ry: Math.PI / 2, lit: 0.75 }); // low enough that the rope over the door never hangs across it for (const k of [-1, 1]) { b.box(X0 + 0.8, 0.4 + k * 2.2, 0.5, 0.5, 0.5, { y: fl, mat: 'indoor', color: '#2b1a12', solid: false }); b.drum(X0 + 0.8, 0.4 + k * 2.2, 0.07, 0.3, { y: fl + 0.5, mat: 'plaster', color: '#f3ead6', solid: false, sides: 10 }); b.at('glow', new THREE.SphereGeometry(0.035, 8, 6).scale(1, 1.7, 1), '#ffb25a', { x: X0 + 0.8, y: fl + 0.88, z: 0.4 + k * 2.2 }, 2.2); b.lamp(X0 + 1, fl + 1, 0.4 + k * 2.2, '#ffb25a', 6); }
  for (const [x, z] of [[-18, -5.2], [-22.6, -3.6], [-18, 6], [-22.6, 4.4]]) paperLantern(b, x, 3.35, z, 0.9); for (const [x, z, s] of [[-17.4, -6], [-17.3, 6.7]]) { b.drum(x, z, 0.3, 0.5, { y: fl, top: 0.36, mat: 'plaster', color: '#3b4a5a', solid: false, sides: 14 }); for (let i = 0; i < 5; i++) b.at('wood', new THREE.CylinderGeometry(0.012, 0.018, 1.5 + b.r(0.8), 5), '#6f8f3a', { x: x + b.r(0.2, -0.2), y: fl + 1.2, z: z + b.r(0.2, -0.2), rz: b.r(0.2, -0.2), rx: b.r(0.2, -0.2) }); }
  b.site.wards.push({ x: (X0 + WALL) / 2 + 0.05, z: 0.4, hw: (WALL - X0) / 2 - 0.3, hd: 7.0, c: 1, s: 0 }); b.site.spots = { team, hush: { x: (X0 + WALL) / 2, z: 0.4, hw: (WALL - X0) / 2 - 0.25, hd: 7.05, ring: 11.5, top: 3.6 } };
  // Stepping stones past the sand, green all round
  for (let i = 0; i < 11; i++) b.drum(-10 + i * 2.1 + b.r(0.3), -10.2 + Math.sin(i) * 0.5, 0.62, 0.1, { color: '#7b8183', sides: 9, solid: false });
  for (const [x, z, s, c] of [[-6.5, 10.6, 1.2], [-3, 11, 0.9, '#57902f'], [0.5, 10.7, 1.1], [8, 10.5, 1.3, '#6b9a35'], [11, 10.8, 0.9], [15, 2.4, 1.3, '#7fa53a'], [15.2, -1, 0.9], [14.8, 10, 1.2, '#57902f'], [-11.6, -12, 1.2], [0, -14.5, 1.1, '#6b9a35'], [13, -15, 1.3]]) bush(b, x, z, s, c);
  bamboo(b, 13, 16.6, 3, 16); bamboo(b, -2, 16, 2.6, 12); bamboo(b, 20, 0, 1.8, 9); b.tree(5, 17.5, 1.3); b.tree(-9.5, 15.5, 1.2);
  b.hang('quiet', 4, 1.15, -9.2, 1.5, 0.54, { ry: Math.PI, lit: 0.35, back: { mat: 'wood', color: BEAM } }); b.drum(4, -9.12, 0.06, 1.2, { mat: 'wood', color: BEAM, sides: 8 });
  return b;
}

export function shrine(loc, api) {
  const b = new Build(loc, api, { sheet: [1024, 512] });
  b.art('ema', 180, 130, (x, w, h) => { x.fillStyle = '#c99f66'; x.fillRect(0, 0, w, h); ['Please,', 'one green', 'candle'].forEach((t, i) => fit(x, t, w / 2, 40 + i * 36, w * 0.85, 38, `700 %px ${GOTHIC}`, '#2a1a0c', 'center')); });
  b.art('ema2', 180, 130, (x, w, h) => { x.fillStyle = '#d4ab72'; x.fillRect(0, 0, w, h); ['Let it be', 'not dead'].forEach((t, i) => fit(x, t, w / 2, 56 + i * 42, w * 0.85, 42, `700 %px ${GOTHIC}`, '#2a1a0c', 'center')); });
  b.art('portrait', 480, 480, (x, w) => nft(x, PORTRAIT, 0, 0, w));
  b.art('plate', 420, 84, (x, w, h) => { const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#f0cd73'); g.addColorStop(0.5, '#c8922e'); g.addColorStop(1, '#e2b653'); x.fillStyle = g; x.fillRect(0, 0, w, h); fit(x, 'PREMIER NINJA', w / 2, 60, w * 0.86, 56, `700 %px ${SLIM}`, '#2a1608', 'center'); });
  b.art('offer', 360, 120, (x, w, h) => { x.fillStyle = '#3a2416'; x.fillRect(0, 0, w, h); fit(x, 'Something lives in here', w / 2, 78, w * 0.9, 52, `700 %px ${GOTHIC}`, '#e8c46a', 'center'); });
  for (const [n, t] of [['post1', ['H', 'O', 'L', 'D']], ['post2', ['S', 'T', 'A', 'K', 'E']]]) b.art(n, 70, 400, (x, w, h) => { x.fillStyle = '#c22a17'; x.fillRect(0, 0, w, h); t.forEach((c, i) => fit(x, c, w / 2, 70 + i * 74, 60, 70, `700 %px ${GOTHIC}`, '#140c0a', 'center')); });
  b.pave(0, -4, 5, 40, { tile: 1.3, color: ['#70757a', '#7c8186', '#656a6f'], miss: 0.1 }); b.pave(0, 13, 20, 14, { tile: 1.6, color: ['#63686c', '#6f7478', '#585d61'], miss: 0.08 });
  // The great gate
  torii(b, 0, -22, { w: 7.6, h: 8.6, tilt: 0.025 }); for (const [k, n] of [[-1, 'post1'], [1, 'post2']]) b.hang(n, k * 3.8, 3.4, -22.46, 0.5, 2.9, { ry: Math.PI, lit: 0 }); b.lamp(-5, 2.6, -24, '#ff6a3a', 50); b.lamp(5, 2.6, -20, '#ffb057', 40);
  // A tunnel of gates that winds a little
  for (let i = 0; i < 11; i++) { const z = -16 + i * 1.75, x = Math.sin(i * 0.45) * 1.1; torii(b, x, z, { w: 3.3, h: 3.5, ry: Math.cos(i * 0.45) * 0.25, tilt: i === 4 ? 0.09 : i === 8 ? -0.07 : b.r(0.03, -0.03), broken: i === 4 }); if (i % 3 === 1) { paperLantern(b, x, 2.45, z, 0.8); b.lamp(x, 2, z, '#ff6a3a', 24); } }
  // Nothing dead goes in under the gates, or comes up out of the ground there
  b.site.wards.push({ x: 0, z: -7.3, hw: 2.7, hd: 9.9, c: 1, s: 0 });
  // One that came down: a way up on to the rest
  b.at('paint', new THREE.CylinderGeometry(0.24, 0.28, 6.4, 14).rotateX(Math.PI / 2 - 0.36), '#b02415', { x: -5.4, y: 1.35, z: -11, ry: 0.15 }); b.site.solid(-5.4, -11, 0.75, 6, 1.62, { ry: 0.15, slope: 0.37 }); b.box(-5, -7.4, 1.8, 1.8, 2.6, { color: '#70757a' });
  // The shrine: steps, deck, red posts, a roof too big for it
  const y = 1.3; b.box(0, 15.5, 13, 9, y, { color: '#6f757a', soft: 0 }); for (let i = 0; i < 4; i++) b.box(0, 10.8 - i * 0.45 + 0.1, 5.2, 0.5, y - 0.28 * (i + 1) + 0.06, { color: '#7c8287' }); b.box(0, 16, 11.4, 7.4, 0.14, { y, mat: 'wood', color: '#6a4429', solid: false, soft: 0 }); b.site.solid(0, 16, 11.4, 7.4, y + 0.14);
  for (const x of [-5.2, -1.9, 1.9, 5.2]) for (const z of [12.8, 19.2]) { b.drum(x, z, 0.22, 3.6, { y, mat: 'paint', color: RED, sides: 14 }); b.drum(x, z, 0.32, 0.2, { y: y + 0.14, mat: 'iron', color: '#b08a3a', solid: false }); } b.box(0, 12.8, 11.4, 0.3, 0.4, { y: 4.4, mat: 'paint', color: RED, solid: false, soft: 0 });
  for (const [x, w] of [[-3.6, 3.1], [3.6, 3.1]]) { shoji(b, x, 15.4, w, 2.9, 0, y + 0.14); b.site.solid(x, 15.4, w, 0.3, 4.6); } b.box(0, 19, 11, 0.25, 3.4, { y, mat: 'wood', color: '#4a2c1c', soft: 0 }); b.box(0, 17.8, 3, 1.2, 0.86, { y: y + 0.14, mat: 'wood', color: '#2b1a12' }); for (const k of [-1, 1]) { b.drum(k * 1.3, 17.8, 0.09, 0.5, { y: y + 1.0, top: 0.07, mat: 'iron', color: '#b08a3a', solid: false, sides: 12 }); b.at('plaster', new THREE.CylinderGeometry(0.07, 0.07, 0.34, 12), '#f3ead2', { x: k * 1.3, y: y + 1.67, z: 17.8 }); b.at('glow', new THREE.SphereGeometry(0.05, 10, 8).scale(1, 1.9, 1), '#ffd27a', { x: k * 1.3, y: y + 1.92, z: 17.8 }, 2.2); }
  // Walls down both sides, of boards that nobody has looked after: one snapped off short on each side, none of them quite upright, the dark showing between them
  for (const k of [-1, 1]) {
    for (let i = 0; i < 13; i++) { const z = 13.05 + i * 0.5, short = (k < 0 && i === 4) || (k > 0 && i === 9); b.box(k * 5.56, z, 0.16, 0.47, short ? 1.4 + b.r(0.5) : 3.0 + b.r(0.4), { y, mat: 'wood', color: ['#3f2619', '#4a2c1c', '#30201a', '#54341f', '#3a2a22'][(i * 3 + (k > 0 ? 2 : 0)) % 5], ry: b.r(0.06, -0.06), soft: 0 }); }
    if (k > 0) b.box(k * 5.56, 16.05, 0.3, 6.5, 0.28, { y: y + 3.1, mat: 'paint', color: '#8a2016', solid: false, soft: 0 });
  }
  // What has come down and been left where it fell: the other rail, a few boards, a lantern on its side
  b.box(-4.5, 14.6, 0.28, 3.6, 0.26, { y: y + 0.14, mat: 'paint', color: '#6f1a12', ry: 0.42, solid: false, soft: 0 });
  for (const [x, z, w, ry] of [[3.9, 13.6, 1.7, 0.9], [-2.6, 18.2, 1.3, -0.5], [4.6, 17.9, 2.1, 0.2], [-0.9, 13.3, 1.1, 1.3]]) b.box(x, z, w, 0.22, 0.05, { y: y + 0.14, mat: 'wood', color: '#2f1f17', ry, solid: false, soft: 0 });
  b.drum(-3.9, 17.4, 0.26, 0.5, { y: y + 0.14, mat: 'iron', color: '#3d3a33', solid: false, sides: 8 });
  // The one they pray to, in a heavy gold frame over the altar
  { const Y = 3.92, S = 2.3, Z = 18.8; b.box(0, Z, S + 0.5, 0.1, S + 0.5, { y: Y - S / 2 - 0.25, mat: 'wood', color: '#1c120c', solid: false, soft: 0.03 });
    for (const k of [-1, 1]) { b.at('iron', new THREE.BoxGeometry(S + 0.46, 0.17, 0.16), '#a87722', { y: Y + k * (S / 2 + 0.12), z: Z - 0.1 }); b.at('iron', new THREE.BoxGeometry(0.17, S + 0.46, 0.16), '#a87722', { x: k * (S / 2 + 0.12), y: Y, z: Z - 0.1 }); b.at('iron', new THREE.BoxGeometry(S + 0.06, 0.04, 0.2), '#c9963a', { y: Y + k * (S / 2 + 0.02), z: Z - 0.1 }); b.at('iron', new THREE.BoxGeometry(0.04, S + 0.06, 0.2), '#c9963a', { x: k * (S / 2 + 0.02), y: Y, z: Z - 0.1 }); for (const q of [-1, 1]) b.at('iron', new THREE.SphereGeometry(0.12, 14, 10), '#c9963a', { x: k * (S / 2 + 0.12), y: Y + q * (S / 2 + 0.12), z: Z - 0.16 }); }
    b.hang('portrait', 0, Y, Z - 0.085, S, S, { ry: Math.PI, lit: 0.6 }); b.hang('plate', 0, Y - S / 2 - 0.125, Z - 0.19, 1.2, 0.24, { ry: Math.PI, lit: 0.45 }); }
  b.lamp(0, 3.6, 15.4, '#ffcf8a', 34);
  roof(b, 0, 15.9, 17, 12.4, 4.85, 4, { ridge: 0.42, lift: 1.1, gone: 0.04, color: '#3c4a4c' }); for (const k of [-1, 1]) b.at('iron', pipe([[k * 3.6, 9, 15.9], [k * 4.2, 10, 15.9]], 0.08, 4, 6, false), '#b08a3a');
  b.box(0, 11.6, 2, 0.9, 0.8, { y, mat: 'wood', color: '#4a2c1c' }); b.hang('offer', 0, y + 0.42, 11.13, 1.7, 0.56, { ry: Math.PI, lit: 0.35 }); b.put('wood', pipe([[0, 4.5, 12.4], [0.05, 3.6, 12.1], [0, 2.9, 11.9]], 0.09, 16, 8), '#d8c79a'); b.at('iron', new THREE.SphereGeometry(0.26, 14, 10), '#d9a63a', { x: 0, y: 4.5, z: 12.3 });
  // Rope across the front with paper zigzags
  b.put('wood', pipe([[-1.9, 4.2, 12.5], [-0.9, 3.8, 12.5], [0.9, 3.8, 12.5], [1.9, 4.2, 12.5]], 0.13, 24, 8), '#cdb98a'); for (const x of [-1.2, -0.4, 0.4, 1.2]) for (let i = 0; i < 3; i++) b.box(x + (i % 2) * 0.13, 12.5, 0.2, 0.02, 0.24, { y: 3.4 - i * 0.22, rz: 0.25, mat: 'glow', color: '#efeadb', solid: false, soft: 0, bright: 0.6 });
  // Crates and a wall to climb on to the roof from
  b.box(8.2, 13, 1.8, 1.8, 1.5, { mat: 'wood', color: '#6d4c30' }); b.box(9.2, 15.2, 1.8, 1.8, 3, { mat: 'wood', color: '#5d4029' }); b.box(9.6, 17.6, 2, 2, 4.3, { color: '#666c70' });
  // Low red fences, staggered
  const fence = (x, z, w, ry = 0) => { const c = Math.cos(ry), s = Math.sin(ry); for (const yy of [0.5, 1.15]) b.box(x, z, w, 0.14, 0.14, { y: yy, ry, mat: 'paint', color: RED, solid: false }); for (let i = 0; i <= Math.round(w / 1.2); i++) { const o = -w / 2 + (i * w) / Math.round(w / 1.2); b.box(x + c * o, z - s * o, 0.2, 0.2, 1.36, { ry, mat: 'paint', color: RED, solid: false }); b.box(x + c * o, z - s * o, 0.26, 0.26, 0.08, { y: 1.36, ry, mat: 'paint', color: '#1d1a1c', solid: false }); } b.site.solid(x, z, w, 0.4, 1.36, { ry }); };
  for (const k of [-1, 1]) { fence(k * 6.5, 6.6, 7); fence(k * 10, 2.6, 6); fence(k * 13, 6, 6.6, Math.PI / 2); fence(k * 8, -2, 7, k * 0.2); fence(k * 12, -8, 6, Math.PI / 2 + k * 0.25); fence(k * 8.5, -15, 6, k * -0.3); }
  for (const k of [-1, 1]) { stoneLantern(b, k * 4.8, 8.6, 1.25); stoneLantern(b, k * 3.6, -18.4, 1); gardenWall(b, k * 13.5, 20.4, 9, { torn: 0.2 }); strung(b, [k * 5.2, 4.6, 12.8], [k * 12, 4.4, 5], 6); b.drum(k * 12, 5, 0.09, 4.5, { mat: 'wood', color: BEAM, sides: 8 }); }
  // Two guardians on blocks
  for (const k of [-1, 1]) { b.box(k * 4.2, 5, 1.3, 1.7, 1.2, { color: '#757b80' }); const f = (g, o) => b.at('stone', turned(g, o), '#8b9094', { x: k * 4.2, y: 1.2, z: 5, ry: Math.PI }); f(new THREE.SphereGeometry(0.42, 14, 10).scale(0.8, 1, 1.2), { y: 0.45, z: -0.15 }); f(new THREE.SphereGeometry(0.34, 14, 10), { y: 1.05, z: 0.22 }); f(new THREE.ConeGeometry(0.14, 0.4, 8).rotateX(Math.PI / 2), { y: 1, z: 0.62 }); for (const e of [-1, 1]) { f(new THREE.ConeGeometry(0.11, 0.34, 6), { x: e * 0.2, y: 1.42, z: 0.18 }); f(new THREE.CylinderGeometry(0.09, 0.11, 0.7, 8), { x: e * 0.2, y: 0.35, z: 0.36 }); } f(new THREE.SphereGeometry(0.22, 10, 8).scale(0.8, 2, 0.8), { y: 0.85, z: -0.62, rx: 0.3 }); b.site.drum(k * 4.2, 5, 0.6, 2.6); }
  // Wishes
  b.box(-9, 10.4, 3.4, 0.14, 0.14, { y: 1.9, mat: 'wood', color: BEAM, solid: false }); b.box(-9, 10.4, 3.4, 0.14, 0.14, { y: 1.2, mat: 'wood', color: BEAM, solid: false }); for (const x of [-10.6, -7.4]) b.box(x, 10.4, 0.18, 0.18, 2.3, { mat: 'wood', color: BEAM, solid: false }); b.site.solid(-9, 10.4, 3.5, 0.35, 2.2); for (let i = 0; i < 12; i++) b.hang(i % 3 ? 'ema' : 'ema2', -10.3 + (i % 6) * 0.52, i < 6 ? 1.66 : 0.96, 10.28, 0.48, 0.35, { ry: Math.PI, rz: b.r(0.2, -0.2), lit: 0 });
  b.tree(-16, 13, 1.4); b.tree(17, 12, 1.5); b.tree(15.5, -16, 1.3); b.tree(-16.5, -14, 1.2); bamboo(b, -18, 2, 2.6, 12); bamboo(b, 18.5, -2, 2.4, 10); for (const [x, z, s] of [[-7, 9.4, 0.9], [11.5, 9, 1.1], [-13, -2, 1], [14.5, -7, 1.1]]) bush(b, x, z, s, b.pick(['#3f7a2c', '#57902f']));
  b.site.spots = { box: { x: 0, z: 10.4, near: 2.6 } };
  return b;
}

export function pagoda(loc, api) {
  const b = new Build(loc, api, { sheet: [1024, 512] });
  b.art('tea', 300, 130, (x, w, h) => { x.fillStyle = '#5a1a12'; x.fillRect(0, 0, w, h); fit(x, 'Fear & Greed Tea', w / 2, 84, w * 0.9, 60, `700 %px ${GOTHIC}`, '#f0cf7a', 'center'); });
  b.art('shut', 360, 130, (x, w, h) => { x.fillStyle = '#d9cfae'; x.fillRect(0, 0, w, h); x.strokeStyle = '#7a1f14'; x.lineWidth = 8; x.strokeRect(6, 6, w - 12, h - 12); fit(x, 'Shut. The way up', w / 2, 58, w * 0.84, 46, `700 %px ${GOTHIC}`, '#3a1a12', 'center'); fit(x, 'is round the back', w / 2, 106, w * 0.84, 46, `700 %px ${GOTHIC}`, '#3a1a12', 'center'); });
  b.art('climb', 320, 130, (x, w, h) => { x.fillStyle = '#3a291c'; x.fillRect(0, 0, w, h); fit(x, 'Number go up', w / 2, 84, w * 0.9, 62, `700 %px ${GOTHIC}`, '#eadfc2', 'center'); });
  b.pave(0, 2, 24, 24, { tile: 1.5, round: true, color: ['#666b6d', '#72777a', '#5a5f61'], miss: 0.12 }); b.pave(0, -15, 4, 16, { tile: 1.3, color: ['#70757a', '#656a6f'], miss: 0.12 });
  const P = 5; // the middle of it
  b.box(0, P, 12, 12, 1.2, { color: '#74797c', soft: 0 }); for (let i = 0; i < 3; i++) b.box(0, P - 6.2 - i * 0.45, 4, 0.5, 0.9 - i * 0.3, { color: '#7d8286' }); for (const k of [-1, 1]) for (const z of [-5.8, 5.8]) if (!(k === 1 && z > 0)) { b.box(k * 4, P + z, 3.8, 0.16, 0.7, { y: 1.2, mat: 'paint', color: RED, solid: false }); b.site.solid(k * 4, P + z, 3.8, 0.3, 1.9, { y0: 1 }); }
  const tier = (y, s, h, { walls = [1, 1, 1, 1] } = {}) => {
    for (const [kx, kz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) b.drum(kx * s / 2, P + kz * s / 2, 0.22, h, { y, mat: 'paint', color: RED, sides: 12 });
    walls.forEach((on, i) => { const ry = (i * Math.PI) / 2, x = Math.sin(ry) * s / 2, z = P + Math.cos(ry) * s / 2, c = Math.cos(ry), n = Math.sin(ry); if (on === 1) { b.box(x, z, s - 0.4, 0.16, h * 0.34, { y, ry, mat: 'wood', color: '#5a2c1a', solid: false, soft: 0 }); shoji(b, x, z, s - 0.5, h * 0.5, ry, y + h * 0.34); b.site.solid(x, z, s, 0.4, y + h, { ry, y0: y }); } if (on === 2) for (const k of [-1, 1]) { const o = k * s * 0.36; b.box(x + c * o, z - n * o, s * 0.28, 0.2, h * 0.9, { y, ry, mat: 'wood', color: '#5a2c1a', soft: 0 }); }
      if (on === 3) { for (const k of [-1, 1]) { const o = k * s * 0.36; b.box(x + c * o, z - n * o, s * 0.28, 0.2, h * 0.9, { y, ry, mat: 'wood', color: '#5a2c1a', soft: 0 }); } for (const [yy, rz] of [[0.5, 0.1], [1.05, -0.16], [1.6, 0.07], [1.25, 0.7]]) b.at('wood', new THREE.BoxGeometry(s * 0.5, 0.26, 0.09), '#6d4c30', { x: x + n * 0.14, y: y + yy, z: z + c * 0.14, ry, rz }); b.site.solid(x, z, s * 0.5, 0.4, y + h, { ry, y0: y }); b.hang('shut', x + n * 0.22, y + 1.5, z + c * 0.22, 1.9, 0.7, { ry: ry + Math.PI, rz: -0.05, lit: 0.5 }); } });
    for (const r of [0, Math.PI / 2]) for (const k of [-1, 1]) b.at('paint', new THREE.BoxGeometry(s + 1.2, 0.26, 0.26), RED, { x: Math.sin(r) * k * s / 2, y: y + h - 0.1, z: P + Math.cos(r) * k * s / 2, ry: r });
    for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283, m = Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))); b.box(Math.cos(a) / m * s * 0.56, P + Math.sin(a) / m * s * 0.56, 0.3, 0.3, 0.36, { y: y + h - 0.36, mat: 'wood', color: '#c98a2c', solid: false, soft: 0.04 }); }
  };
  const HOLE = 1.5, slab = (s, y) => { for (const k of [-1, 1]) { b.box(0, P + k * (s / 2 + HOLE) / 2, s, s / 2 - HOLE, 0.3, { y, mat: 'wood', color: '#4a3020', soft: 0 }); b.box(k * (s / 2 + HOLE) / 2, P, s / 2 - HOLE, 2 * HOLE, 0.3, { y, mat: 'wood', color: '#4a3020', soft: 0 }); } for (let i = 0; i < 7; i++) { const a = i * 0.9 + 0.3; b.at('wood', new THREE.BoxGeometry(0.16, 0.05, 0.5 + b.r(0.5)), '#3a2418', { x: Math.sin(a) * HOLE * 1.02, y: y + 0.26, z: P + Math.cos(a) * HOLE * 1.02, ry: a, rx: 0.3 }); } }; // every floor has the middle torn out of it
  tier(1.2, 7, 2.5, { walls: [2, 1, 3, 1] }); roof(b, 0, P, 11.6, 11.6, 3.75, 2, { ridge: 0.02, lift: 0.9, gone: 0.06, color: '#41524e', shaft: HOLE });
  slab(6.4, 4.75); tier(5.05, 5.2, 2.1, { walls: [1, 1, 2, 1] }); roof(b, 0, P, 9, 9, 7.15, 1.7, { ridge: 0.02, lift: 0.8, gone: 0.1, color: '#41524e', shaft: HOLE });
  slab(4.8, 8.0); for (const [x, z, h] of [[-1.9, -1.9, 2.4], [1.9, -1.9, 1.1], [1.9, 1.9, 2.4], [-1.9, 1.9, 2.4]]) b.drum(x, P + z, 0.2, h, { y: 8.3, mat: 'paint', color: RED, sides: 12 }); roof(b, 0, P, 6.8, 6.8, 10.75, 2, { ridge: 0.02, lift: 0.8, gone: 0.22, color: '#41524e', shaft: HOLE, open: true });
  // The spire that used to stand on top, where it came down
  b.at('iron', new THREE.CylinderGeometry(0.06, 0.12, 2.4, 8).rotateZ(1.45), '#b08a3a', { x: -8.2, y: 0.22, z: P - 7.6, ry: 0.5 }); for (let i = 0; i < 4; i++) b.at('iron', new THREE.TorusGeometry(0.4 - i * 0.07, 0.05, 6, 18).rotateY(Math.PI / 2), '#b08a3a', { x: -8.6 + i * 0.36, y: 0.3, z: P - 7.8 + i * 0.2, ry: 0.5 });
  // What blows up through it all: an old fan in the floor that never stopped
  { const y = 1.2; b.at('stone', new THREE.TorusGeometry(1.34, 0.17, 8, 40).rotateX(Math.PI / 2), '#565c60', { x: 0, y: y + 0.08, z: P }); b.at('iron', new THREE.CircleGeometry(1.3, 36).rotateX(-Math.PI / 2), '#07090c', { x: 0, y: y + 0.03, z: P }); b.at('glow', new THREE.RingGeometry(0.25, 1.22, 36).rotateX(-Math.PI / 2), '#58d6f2', { x: 0, y: y + 0.05, z: P }, 0.5);
    for (let i = 0; i < 6; i++) b.at('iron', new THREE.BoxGeometry(2.62, 0.05, 0.06), '#8c6f33', { x: 0, y: y + 0.24, z: P, ry: (i * Math.PI) / 6 }); for (const r of [0.5, 0.95]) b.at('iron', new THREE.TorusGeometry(r, 0.03, 6, 32).rotateX(Math.PI / 2), '#8c6f33', { x: 0, y: y + 0.24, z: P }); b.lamp(0, 2.1, P, '#6fe0ff', 46);
    b.site.spots = { fan: { x: 0, z: P, y, r: 1.3, top: 16.5 } }; }
  // Half the roof came down on the left of the porch; on the right a post lies across it
  { const X = -4.75, Z = P + 0.6; b.at('stone', new THREE.BoxGeometry(2.7, 0.28, 3.2), '#3c4a4c', { x: X + 0.2, y: 2.25, z: Z, rz: 0.95 }); b.at('stone', new THREE.BoxGeometry(2.3, 0.26, 2.6), '#41524e', { x: X - 0.2, y: 1.9, z: Z + 0.5, rz: -0.6, ry: 0.5 }); for (const [dx, dz, rz, ry] of [[0.2, -0.9, 0.5, 0.2], [-0.3, 0.2, -0.8, 1.1], [0.4, 1, 1.1, -0.4]]) b.at('paint', new THREE.CylinderGeometry(0.16, 0.16, 3.2, 10), RED, { x: X + dx, y: 2.4, z: Z + dz, rz, ry }); b.site.solid(X, Z, 2.5, 3, 3.62, { y0: 1.2 });
    for (const [z, a] of [[P - 1.2, 0.12], [P + 2.6, -0.2]]) { b.at('paint', new THREE.CylinderGeometry(0.2, 0.2, 2.7, 12).rotateZ(Math.PI / 2), RED, { x: 4.75, y: 1.2 + 0.62, z, ry: a }); for (const k of [-1, 1]) b.box(4.75 + k * 0.9, z, 0.5, 0.5, 0.42, { y: 1.2, color: '#70757a', solid: false }); b.site.solid(4.75, z, 2.5, 0.5, 1.2 + 0.84, { ry: a, y0: 1.2 }); } }
  // Round the outside: posts to hop along up to a lookout, barrels, fences, tea chests
  { const rail = (x, z, w, ry = 0) => { const c = Math.cos(ry), s = Math.sin(ry); for (const yy of [0.45, 0.95]) b.box(x, z, w, 0.14, 0.14, { y: yy, ry, mat: 'paint', color: RED, solid: false }); for (const k of [-1, 0, 1]) { b.box(x + c * k * w / 2, z - s * k * w / 2, 0.2, 0.2, 1.16, { ry, mat: 'paint', color: RED, solid: false }); b.box(x + c * k * w / 2, z - s * k * w / 2, 0.27, 0.27, 0.08, { y: 1.16, ry, mat: 'paint', color: '#1d1a1c', solid: false }); } b.site.solid(x, z, w, 0.3, 1.12, { ry }); };
    [0.7, 1.3, 1.9, 2.5, 3.1].forEach((h, i) => { b.drum(-10.6, -6.2 + i * 1.85, 0.52, h, { color: '#7c8287', sides: 18 }); b.drum(-10.6, -6.2 + i * 1.85, 0.6, 0.1, { y: h, color: '#5c6365', sides: 18, solid: false }); });
    for (const [dx, dz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) b.drum(-10.6 + dx * 1.05, 3.4 + dz * 1.05, 0.09, 3.7, { mat: 'wood', color: '#6f8f3a', sides: 8, solid: false }); b.box(-10.6, 3.4, 2.5, 2.5, 0.24, { y: 3.7, mat: 'wood', color: '#6a4429', soft: 0 }); for (const k of [-1, 1]) b.at('wood', new THREE.CylinderGeometry(0.06, 0.06, 3.3, 8).rotateX(Math.PI / 2 - 0.9), '#6f8f3a', { x: -10.6 + k * 1.05, y: 1.9, z: 3.4 }); paperLantern(b, -10.6, 3.5, 3.4, 0.8);
    for (const [x, z, y] of [[11.6, -1.4, 0], [11.6, 0.1, 0], [11.6, 1.6, 0], [11.6, -0.65, 1.15], [11.6, 0.85, 1.15], [11.6, 0.1, 2.3]]) { b.drum(x, z, 0.72, 1.15, { y, mat: 'wood', color: '#8a6238', sides: 20 }); for (const h of [0.25, 0.9]) b.at('iron', new THREE.TorusGeometry(0.74, 0.035, 6, 24).rotateX(Math.PI / 2), '#2a2420', { x, y: y + h, z }); b.at('plaster', new THREE.CircleGeometry(0.6, 20).rotateX(-Math.PI / 2), '#e9dfc4', { x, y: y + 1.16, z }); }
    rail(-3.2, 13.9, 2.8, 0.1); rail(3.2, 14.5, 2.8, -0.15); rail(10.4, -6.4, 2.8, 0.35); rail(-7.6, 9.6, 2.6, 0.9); rail(9.2, 12.2, 2.6, -0.7);
    b.box(-7.6, -5.4, 1.4, 1.4, 1.1, { ry: 0.2, mat: 'wood', color: '#6d4c30' }); b.box(-6.3, -6.7, 1.3, 1.3, 2, { ry: -0.15, mat: 'wood', color: '#5d4029' }); }
  // What fell off, and is now the way up
  b.box(7.8, P - 4.4, 2, 2, 1.3, { color: '#6f7477' }); b.box(7.4, P - 1.6, 2, 2, 2.8, { mat: 'wood', color: '#5d4029' }); b.at('paint', new THREE.CylinderGeometry(0.2, 0.2, 5, 12).rotateZ(1.2), RED, { x: 9.4, y: 0.8, z: P + 3, ry: 0.4 }); b.site.solid(9.4, P + 3, 4.6, 0.5, 1.3, { ry: 0.4 });
  for (const [k, z, y] of [[-1, -1, 3.6], [1, -1, 3.6], [1, 1, 3.6], [-1, 1, 3.6], [-0.76, -0.76, 7], [0.76, -0.76, 7]]) paperLantern(b, k * 5.7, y + 0.1, P + z * 5.7, 1); b.lamp(0, 3, P - 5, '#ff7a3a', 70); b.lamp(0, 2.8, P, '#ffb057', 60); b.lamp(0, 6.4, P - 4.4, '#ff7a3a', 50); b.lamp(0, 9.6, P, '#ffb057', 50); b.hang('climb', 0, 3.25, P - 3.75, 2, 0.8, { ry: Math.PI, lit: 0.7, back: { mat: 'wood', color: BEAM } });
  // A wall with a round gate in it
  const moon = (x, z, ry) => { const s = new THREE.Shape(); s.moveTo(-3.2, -0.1); s.lineTo(3.2, -0.1); s.lineTo(3.2, 3.9); s.lineTo(-3.2, 3.9); const h = new THREE.Path(); h.absarc(0, 1.65, 1.6, 0, 6.2832, true); s.holes.push(h); b.at('plaster', slabOf(s, 0.5, { bevel: 0.02, curve: 40 }), '#b9ac90', { x, z, ry }); for (const k of [-1, 1]) b.at('stone', new THREE.TorusGeometry(1.64, 0.13, 8, 48).translate(0, 1.65, k * 0.27), '#5c6365', { x, z, ry }); const c = Math.cos(ry), n = Math.sin(ry); for (const k of [-1, 1]) b.site.solid(x + c * k * 2.4, z - n * k * 2.4, 1.6, 0.6, 4.3, { ry }); b.site.solid(x, z, 3.4, 0.6, 4.3, { ry, y0: 2.7 }); b.box(x, z, 6.6, 1.1, 0.2, { y: 3.9, ry, color: '#39434a', solid: false, soft: 0 }); };
  moon(0, -11.5, 0); gardenWall(b, -7.4, -11.5, 8); gardenWall(b, 7.4, -11.5, 8, { torn: 0.3 }); moon(-14, 3, Math.PI / 2); gardenWall(b, -14, -4.2, 8, { ry: Math.PI / 2 }); gardenWall(b, -14, 10.2, 8, { ry: Math.PI / 2, torn: 0.3 }); gardenWall(b, 14.5, -4, 9, { ry: Math.PI / 2, h: 1.0, torn: 0.3 }); gardenWall(b, 13.6, 9, 7, { ry: 1.2, h: 1.0, torn: 0.3 }); gardenWall(b, -5, 16.6, 8, { h: 1.0 }); gardenWall(b, 5.5, 17.2, 7, { ry: -0.15, h: 1.0, torn: 0.3 });
  // A red bridge over a stream that dried up
  const bx = 0, bz = -17.8; b.at('sand', new THREE.PlaneGeometry(26, 2.6, 13, 2).rotateX(-Math.PI / 2), (x, y, z, c) => c.set('#8f8a78').multiplyScalar(0.7 + 0.3 * Math.sin(x * 2 + z)), { x: bx, y: 0.05, z: bz }); for (let i = 0; i < 16; i++) b.rock(-12 + i * 1.6, bz + (i % 2 ? 1.5 : -1.5), 0.45 + b.r(0.3));
  for (let i = 0; i < 12; i++) { const t = (i + 0.5) / 12, z = bz - 3 + t * 6; b.box(bx, z, 2.8, 0.5, 0.12, { y: Math.sin(t * Math.PI) * 1.1 + 0.05, rx: Math.cos(t * Math.PI) * -0.5, mat: 'wood', color: '#7b4a2c', solid: false, soft: 0.02 }); } b.site.solid(bx, bz - 1.5, 2.8, 3, 0.72, { slope: 0.36 }); b.site.solid(bx, bz + 1.5, 2.8, 3, 0.72, { slope: -0.36 }); for (const k of [-1, 1]) { for (const h of [0.5, 0.95]) b.put('paint', pipe([0, 0.25, 0.5, 0.75, 1].map((t) => [k * 1.4, Math.sin(t * Math.PI) * 1.1 + h, bz - 3 + t * 6]), 0.06, 20, 8), RED); for (let i = 0; i <= 4; i++) b.box(k * 1.4, bz - 3 + i * 1.5, 0.16, 0.16, 1.15, { y: Math.sin((i / 4) * Math.PI) * 1.1 - 0.05, mat: 'paint', color: RED, solid: false }); b.site.solid(k * 1.45, bz, 0.2, 6, 1.9); }
  // The tea stall
  b.box(14.6, -13.5, 3.6, 1.2, 1.1, { ry: -0.5, mat: 'wood', color: '#6a4429' }); for (const k of [-1, 1]) b.drum(14.6 + k * 1.5, -13.5 + k * 0.8, 0.07, 2.8, { mat: 'wood', color: BEAM, sides: 8, solid: false }); b.box(14.6, -13.5, 4.2, 2.4, 0.1, { y: 2.8, ry: -0.5, rx: 0.12, mat: 'paint', color: '#7a1f14' }); b.hang('tea', 14.35, 2.45, -14.6, 2, 0.8, { ry: Math.PI - 0.5, lit: 0.8 }); b.lamp(14, 2, -15, '#ffb057', 30); for (let i = 0; i < 4; i++) b.drum(13.6 + i * 0.6, -13.9 + i * 0.32, 0.11, 0.16, { y: 1.1, mat: 'plain', color: '#e6e2d4', solid: false, sides: 12 });
  torii(b, 0, -23.5, { w: 4.6, h: 5.2, tilt: -0.04 }); stoneLantern(b, -3.4, -14.4, 1.1); stoneLantern(b, 3.4, -14.4, 1.1); stoneLantern(b, -8.4, 12.6, 1.2); strung(b, [-5.7, 3.7, P - 5.7], [-14, 4.1, -1], 5); strung(b, [5.7, 3.7, P - 5.7], [12, 4, -11.5], 6);
  bamboo(b, -18.5, 8, 2.8, 14); bamboo(b, 18, 3, 2.6, 13); bamboo(b, 10, 19, 2.6, 11); b.tree(-9.5, 20, 1.4); b.tree(19, -9, 1.2); for (const [x, z, s] of [[-9, -8.6, 1], [9.5, -8.8, 1.2], [-10.5, 14.5, 1.1], [11.6, 13.6, 1], [-16.5, -10, 1.2]]) bush(b, x, z, s, b.pick(['#3f7a2c', '#57902f', '#6b9a35']));
  return b;
}
