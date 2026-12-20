// Things out among the graves that belong to no place: woods of giant sprouts to climb,
// and whatever was left lying about, to go over, up, along or under.
import * as THREE from 'three';
import { pipe, slabOf } from './kit.js';
import { SWIRL_PATH } from './logos.js';

const GREENS = ['#1f9d55', '#25b565', '#1b8a4b', '#2cc474'], STONE = ['#4c534f', '#565d58', '#454b47', '#5d635f'];

// A ring of giant sprouts, each a leaf higher than the last, round the tallest one
export function sproutWood(b) {
  const N = 9, RING = 4.3, leafShape = new THREE.SphereGeometry(1, 18, 10);
  const sprout = (x, z, h, a, n, big = 1) => {
    const lean = b.r(0.5, -0.5), g = GREENS[n % 4];
    b.put('leaf', pipe([[x + lean * 0.5, -0.2, z - lean * 0.4], [x + lean * 0.28, h * 0.4, z - lean * 0.2], [x, h * 0.8, z], [x, h - 0.02, z]], 0.2 * big + h * 0.012, 18, 10), '#178a48');
    b.site.drum?.(x, z, 0.26 * big, h - 0.2);
    for (const k of [1, -1]) { // two leaves, one towards the next sprout up and one back towards the last
      const L = (k > 0 ? 2.5 : 2.1) * big, W = 1.25 * big, cx = x + Math.cos(a) * k * (L / 2 + 0.05), cz = z - Math.sin(a) * k * (L / 2 + 0.05), y = h - (k > 0 ? 0 : 0.12);
      b.at('leaf', leafShape.clone().scale(L / 2 + 0.1, 0.1, W / 2 + 0.08), g, { x: cx, y: y - 0.1, z: cz, ry: a }, 1.1);
      b.at('leaf', new THREE.CylinderGeometry(0.035, 0.05, L, 6).rotateZ(Math.PI / 2), '#cdf5b8', { x: cx, y: y + 0.005, z: cz, ry: a }); // the rib down the middle of it
      for (let v = -2; v <= 2; v++) if (v) b.at('leaf', new THREE.BoxGeometry(0.03, 0.012, W * 0.42).rotateY(0.5 * Math.sign(v) * k), '#a9eb9a', { x: cx + Math.cos(a) * v * L * 0.17, y: y + 0.003, z: cz - Math.sin(a) * v * L * 0.17, ry: a });
      b.site.solid(cx, cz, L, W * 0.86, y, { ry: a, y0: y - 0.22 });
    }
    b.at('glow', new THREE.SphereGeometry(0.09 * big, 10, 8), '#baffc9', { x, y: h + 0.1, z }, 1.4);
  };
  for (let i = 0; i < N; i++) { const a = i * 0.72 - 1.2; sprout(Math.sin(a) * RING, Math.cos(a) * RING, 0.85 + i * 0.98, a, i); }
  const TOP = 0.85 + N * 0.98 + 0.2; sprout(0, 0, TOP, (N - 1) * 0.72 - 1.2 + Math.PI / 2, 1, 1.5);
  // What the climb is for: a seed that has not given up, with a light in it
  b.at('glow', new THREE.SphereGeometry(0.34, 16, 12).scale(1, 1.25, 1), '#7dffa0', { x: 0, y: TOP + 0.75, z: 0 }, 2.4); b.lamp(0, TOP + 1.2, 0, '#7dffa0', 30); b.lamp(2, 2.2, 2, '#58e08a', 18);
  // Seedlings underfoot, and the first leaf low enough to step on to
  for (let i = 0; i < 26; i++) { const a = b.r(6.283), d = 1.4 + b.r(6.2), s = 0.25 + b.r(0.45), x = Math.sin(a) * d, z = Math.cos(a) * d;
    b.at('leaf', new THREE.CylinderGeometry(0.025 * s * 3, 0.04 * s * 3, s, 6), '#178a48', { x, y: s / 2 - 0.05, z }); for (const k of [-1, 1]) b.at('leaf', leafShape.clone().scale(0.34 * s, 0.03, 0.17 * s), GREENS[i % 4], { x: x + k * 0.3 * s * Math.cos(a), y: s, z: z - k * 0.3 * s * Math.sin(a), ry: a, rz: k * 0.35 }); }
}

// Left lying about. Seven sorts
export const CLUTTER = [
  (b) => { // coffins stacked like steps, the top one open
    const WOOD = ['#4a3122', '#5d4029', '#3d281b'];
    [[0, 0, 0], [0.25, 0.75, 0.62], [0.5, 1.5, 1.24]].forEach(([x, z, y], i) => { b.box(x, z, 2.2, 0.82, 0.62, { y, mat: 'wood', color: WOOD[i], soft: 0.04 }); b.at('iron', new THREE.BoxGeometry(0.5, 0.03, 0.08), '#b08a3a', { x, y: y + 0.63, z }); b.at('iron', new THREE.BoxGeometry(0.08, 0.03, 0.34), '#b08a3a', { x: x - 0.12, y: y + 0.63, z }); });
    b.box(-1.9, 1.3, 2.2, 0.82, 0.08, { y: 0, rz: 0, mat: 'wood', color: WOOD[1], solid: false });
  },
  (b) => { for (let i = 0; i < 6; i++) { const a = i * 0.55, h = 0.6 + i * 0.52, x = Math.sin(a) * 3.2 - 1.5, z = Math.cos(a) * 3.2 - 2; b.drum(x, z, 0.48, h, { color: STONE[i % 4], sides: 14 }); b.drum(x, z, 0.56, 0.14, { y: h - 0.14, color: '#6a716c', sides: 14, solid: false }); b.drum(x, z, 0.58, 0.16, { color: '#3f4541', sides: 14, solid: false }); } }, // broken columns, each a stride higher
  (b) => { // what is left of a wall: over the low part, up the rest
    b.box(-1.6, 0, 2.6, 0.55, 0.95, { color: STONE[0] }); b.box(1.2, 0, 2.2, 0.55, 1.9, { color: STONE[1] }); b.box(2.9, 0.1, 1.2, 0.55, 2.9, { color: STONE[2], ry: 0.1 }); b.box(-3.3, 0.2, 0.9, 0.6, 0.5, { color: STONE[3], ry: 0.4 });
    for (const [x, y, w] of [[-1.6, 0.98, 2.5], [1.2, 1.93, 2.1], [2.9, 2.93, 1.1]]) b.at('plain', new THREE.BoxGeometry(w, 0.05, 0.5), '#e9eef5', { x, y, z: x > 2 ? 0.1 : 0 });
  },
  (b) => { // a tomb chest with its lid slid half off: a ramp up, and a jump from the end
    b.box(0, 0, 1.2, 2.5, 0.95, { color: STONE[1], soft: 0.06 }); b.at('stone', new THREE.BoxGeometry(1.3, 0.16, 2.7).rotateX(-0.36), STONE[3], { x: 0, y: 0.62, z: 1.75 }); b.site.solid(0, 1.75, 1.3, 2.6, 1.12, { slope: 0.38 });
    b.at('glow', new THREE.BoxGeometry(0.5, 0.02, 0.08), '#7dffa0', { x: 0, y: 0.97, z: -0.6 }, 0.8); b.at('glow', new THREE.BoxGeometry(0.08, 0.02, 0.9), '#7dffa0', { x: 0, y: 0.97, z: -0.4 }, 0.8);
  },
  (b) => { // crates of tokens nobody came back for
    const C = ['#6b4a2a', '#7a5632', '#5d4024']; let n = 0;
    for (const [x, z, y] of [[-0.95, 0, 0], [0, 0, 0], [0.95, 0, 0], [-0.47, 0.05, 0.9], [0.48, -0.04, 0.9], [0, 0, 1.8], [1.7, 0.9, 0]]) { b.box(x, z, 0.9, 0.9, 0.9, { y, mat: 'wood', color: C[n++ % 3], ry: (n % 3 - 1) * 0.08, soft: 0.02 }); b.at('iron', new THREE.BoxGeometry(0.94, 0.07, 0.94), '#2a2c33', { x, y: y + 0.45, z, ry: (n % 3 - 1) * 0.08 }); }
  },
  (b) => { // a lintel on two posts: under it, or along the top
    b.box(0, 0, 3.2, 0.9, 0.34, { y: 0.72, color: STONE[2], soft: 0.03 }); for (const k of [-1, 1]) b.box(k * 1.4, 0, 0.36, 0.8, 0.72, { color: STONE[0] }); b.at('glow', new THREE.BoxGeometry(2.6, 0.04, 0.05), '#ffb057', { x: 0, y: 0.7, z: 0 }, 0.9);
    b.box(2.5, 0.6, 0.9, 0.9, 0.5, { color: STONE[3], ry: 0.5 });
  },
  (b) => { // a fallen obelisk: up the length of it, and off the high end
    b.at('stone', new THREE.BoxGeometry(0.95, 0.9, 5.4).rotateX(-0.3), STONE[1], { x: 0, y: 0.72, z: 0 }); b.site.solid(0, 0, 0.95, 5.2, 1.98, { slope: 0.31 }); b.box(0, -3.2, 1.5, 1.5, 0.45, { color: STONE[0] }); b.box(0.2, 3.3, 1.1, 1.0, 1.1, { color: STONE[2], ry: 0.3 });
  },
  (b) => coin(b, true), (b) => fallen(b), (b) => oldMark(b), (b) => coin(b, false), (b) => fallen(b, 0.8),
];

// --- What the chain left behind it: its old marks, and sprouts that did not make it ------------------------
// A path of M, C and Z, as their own files have it, turned into shapes a unit across
const shapesOf = (d) => {
  const out = [], n = d.match(/[MCZ]|-?\d*\.?\d+/g); let s = null, i = 0;
  while (i < n.length) { const c = n[i++]; if (c === 'M') { s = new THREE.Shape(); out.push(s); s.moveTo(n[i++] / 100, -n[i++] / 100); } else if (c === 'C') { while (i < n.length && !/[MCZ]/.test(n[i])) { s.bezierCurveTo(n[i] / 100, -n[i + 1] / 100, n[i + 2] / 100, -n[i + 3] / 100, n[i + 4] / 100, -n[i + 5] / 100); i += 6; } } }
  return out;
};
let swirls = null;
// A band of some width along a line: how both of the old marks were drawn
const ribbon = (pts, wide) => {
  const c = new THREE.CatmullRomCurve3(pts.map(([x, y]) => new THREE.Vector3(x, y, 0))), N = 30, L = [], Rt = [], s = new THREE.Shape();
  for (let i = 0; i <= N; i++) { const t = i / N, p = c.getPoint(t), q = c.getTangent(t), w = wide(t) / 2; L.push([p.x - q.y * w, p.y + q.x * w]); Rt.push([p.x + q.y * w, p.y - q.x * w]); }
  [...L, ...Rt.reverse()].forEach(([x, y], i) => s[i ? 'lineTo' : 'moveTo'](x, y)); return s;
};
const TEAL = ['#2c8ea3', '#226f86', '#35a3b3', '#1c5a6e'], MOSS = '#55664a';
// The mark as it is on the coin: the disc, a dark rim, the two swirls. Standing with a third of it in the ground, or flat on its back
function coin(b, standing) {
  swirls ||= shapesOf(SWIRL_PATH);
  const r = standing ? 1.25 + b.r(0.75) : 1.7 + b.r(0.7), T = 0.42, tilt = standing ? b.r(0.3, -0.3) : 0, sink = standing ? r * (0.25 + b.r(0.3)) : 0, parts = [];
  parts.push(['stone', new THREE.CylinderGeometry(r, r, T, 36).rotateX(Math.PI / 2), '#b9bdc0'], ['iron', new THREE.TorusGeometry(r, 0.11, 8, 36), '#2a3f73']);
  for (const side of [1, -1]) for (const turn of [0, Math.PI]) swirls.forEach((s, n) => parts.push(['paint', slabOf(s, 0.1, { bevel: 0.02, curve: 6 }).scale(r * 0.74, r * 0.74, 1).rotateZ(turn).rotateY(side > 0 ? 0 : Math.PI).translate(0, 0, side * (T / 2 + 0.03)), TEAL[(n + (turn ? 1 : 0)) % 2]]));
  for (let i = 0; i < 5; i++) { const a = b.r(6.283), d = b.r(r * 0.8); parts.push(['stone', new THREE.CircleGeometry(0.12 + b.r(0.25), 7).translate(Math.cos(a) * d, Math.sin(a) * d, T / 2 + 0.012), MOSS]); } // what grows on it now
  for (const [mat, g, color] of parts) {
    if (standing) g.rotateZ(tilt).translate(0, r - sink, 0); else g.rotateX(-Math.PI / 2).rotateZ(0.09).translate(0, T / 2 + 0.12, 0);
    b.put(mat, g, color);
  }
  if (standing) { const top = 2 * r - sink; b.site.solid(0, 0, 2 * Math.sqrt(Math.max(0.2, r * r - (r - sink) ** 2)) + 0.5, 0.75, Math.min(top, 0.9)); b.site.solid(0, 0, 1.7 * r, 0.6, top - 0.25, { y0: 0.9 }); b.at('plain', new THREE.SphereGeometry(0.5, 10, 6).scale(1.6, 0.3, 1), '#e9eef5', { x: 0.2, y: 0.05, z: 0.5 }); }
  else { b.site.drum(0, 0, r * 0.94, T + 0.2); b.box(r + 0.7, 0.4, 0.9, 0.8, 0.5, { color: '#565d58', ry: 0.4 }); }
}
// The old mark, from before anybody had heard of them: two hooks round each other. One still stands; the other came off and lies where it fell
function oldMark(b) {
  const S = 1.9 + b.r(0.5), T = 0.46, band = ribbon([[-0.5, 0.74], [-0.36, 0.34], [-0.5, -0.12], [-0.3, -0.56], [0.28, -0.92]], (t) => 0.4 * (1 - t ** 2.4) + 0.02), moon = ribbon(Array.from({ length: 7 }, (_, i) => { const a = 2.5 + i * 0.27; return [Math.cos(a) * 0.94, Math.sin(a) * 0.94]; }), (t) => 0.13 * Math.sin(Math.PI * t) + 0.01);
  const half = (i) => [band, moon].map((s, n) => [slabOf(s, T, { bevel: 0.03, curve: 4 }).scale(S, S, 1), TEAL[(i * 2 + n) % 4]]), sink = S * 0.38, lean = b.r(0.24, -0.24);
  for (const [g, color] of half(0)) b.put('paint', g.rotateZ(lean).translate(0, S * 0.94 - sink, 0), color);
  for (const [g, color] of half(1)) b.put('paint', g.rotateZ(Math.PI).rotateX(-Math.PI / 2).rotateY(0.5).rotateZ(0.07).translate(S * 1.25, T / 2 + 0.1, 1.2), color);
  const top = S * 1.68 - sink; b.site.solid(-S * 0.42, 0, S * 0.95, 0.8, top - 0.2); b.site.solid(S * 1.25, 1.2, S * 1.2, S * 1.7, T + 0.16, { ry: 0.5 });
  for (let i = 0; i < 4; i++) b.at('stone', new THREE.DodecahedronGeometry(0.16 + b.r(0.2)), i % 2 ? '#4a5350' : '#3e4644', { x: b.r(2.4, -1.4), y: 0.1, z: b.r(1.2, -0.8), ry: i });
}
// A giant sprout that dried where it stood and came down: its stem across the way, what is left of the leaves at one end and the root at the other
function fallen(b, k = 1) {
  const L = (5.4 + b.r(2)) * k, R0 = 0.36 * (0.85 + 0.3 * k), DRY = ['#8b7a45', '#7a6a38', '#96844c'], bend = b.r(0.6, -0.6);
  b.put('wood', pipe([[-L / 2, R0 * 1.05, 0], [-L / 6, R0 * 1.15, bend * 0.5], [L / 6, R0 * 1.05, bend], [L / 2, R0 * 0.8, bend * 0.4]], R0, 14, 9), DRY[0]);
  for (let i = 0; i < 5; i++) { const x = -L / 2 + (i + 0.5) * L / 5, z = bend * [0.1, 0.4, 0.85, 0.9, 0.5][i]; b.site.solid(x, z, L / 5 + 0.1, R0 * 2, R0 * 2.05); if (i % 2) b.at('wood', new THREE.TorusGeometry(R0 * 1.03, 0.035, 5, 12).rotateY(Math.PI / 2), '#5f5230', { x, y: R0 * 1.08, z }); }
  for (const [s, rz] of [[1, 0.25], [-1, -0.2]]) { const lx = L / 2 + 1.0, lz = bend * 0.4 + s * 0.85; b.at('wood', new THREE.SphereGeometry(1, 14, 8).scale(1.5 * k, 0.07, 0.72 * k), DRY[s > 0 ? 1 : 2], { x: lx, y: 0.16, z: lz, ry: s * 0.6, rz }); b.at('wood', new THREE.CylinderGeometry(0.03, 0.045, 2.6 * k, 5).rotateZ(Math.PI / 2), '#5f5230', { x: lx, y: 0.22, z: lz, ry: s * 0.6 }); }
  b.at('stone', new THREE.DodecahedronGeometry(0.75 * k, 1).scale(1, 0.8, 1), '#4a3b2a', { x: -L / 2 - 0.35, y: 0.42 * k, z: 0 }); b.site.drum(-L / 2 - 0.35, 0, 0.7 * k, 0.85 * k);
  for (let i = 0; i < 5; i++) b.at('wood', new THREE.CylinderGeometry(0.02, 0.05, 0.9, 4), '#3d3022', { x: -L / 2 - 0.6 - b.r(0.5), y: 0.4 + b.r(0.5), z: b.r(0.7, -0.7), rz: b.r(1.6, 0.6), ry: b.r(3) });
}
export const BARRIERS = [(b) => fallen(b), (b) => coin(b, true), CLUTTER[2], (b) => oldMark(b), (b) => fallen(b, 0.8), CLUTTER[5], (b) => coin(b, false)];

// --- What the cat, the dog and the market left lying about between places -----
const TURF = 0.13; // a site's zero is that far under the grass: loose things lie on the grass, not in it
const ROPE = ['#c9a66b', '#b8935a', '#d4b47c'], FELT = ['#7a5cc4', '#4f8fd0', '#d0607a', '#4fae7a'];
const ropePost = (b, x, z, y, h) => {
  b.drum(x, z, 0.24, h, { y, mat: 'wood', color: ROPE[0], sides: 14 });
  for (let i = 0; i < Math.floor(h / 0.16); i++) b.at('wood', new THREE.TorusGeometry(0.245, 0.03, 5, 14).rotateX(Math.PI / 2), ROPE[i % 3], { x, y: y + 0.1 + i * 0.16, z });
  for (let i = 0; i < 5; i++) b.at('plain', new THREE.BoxGeometry(0.018, 0.5 + b.r(0.5), 0.02), '#5a4326', { x: x + Math.cos(i * 1.3) * 0.262, y: y + h * (0.35 + b.r(0.35)), z: z + Math.sin(i * 1.3) * 0.262, ry: -i * 1.3 }); // where the claws have been
};
// A coin the size of a plate, with its mark stood up off the face. kind: 0 bitcoin, 1 ether, 2 solana
const smallCoin = (b, x, z, kind, r = 0.3, y = 0, tilt = 0) => {
  y += TURF;
  const rim = ['#f2a31b', '#aab4d8', '#1b1b2a'][kind], face = ['#ffc247', '#dfe5fa', '#26263a'][kind], t = { x, y: y + 0.05, z, rx: tilt, ry: b.r(6.28) };
  b.at('indoor', new THREE.CylinderGeometry(r, r, 0.07, 22), face, t, 1.25); b.at('indoor', new THREE.TorusGeometry(r * 0.96, 0.028, 5, 22).rotateX(Math.PI / 2), rim, { ...t, y: y + 0.06 }, 1.25);
  const up = (g, color) => b.at('indoor', g.translate(0, 0.045, 0), color, t, 1.3);
  if (kind === 0) { const W = '#fff6dc', bar = (x, z, w, d) => up(new THREE.BoxGeometry(w * r, 0.03, d * r).translate(x * r, 0, z * r), W); bar(-0.22, 0, 0.16, 0.9); for (const z of [-0.37, 0, 0.37]) bar(0.02, z, 0.4, 0.15); bar(0.24, -0.19, 0.15, 0.3); bar(0.27, 0.19, 0.15, 0.3); for (const x of [-0.08, 0.1]) { bar(x, -0.52, 0.07, 0.16); bar(x, 0.52, 0.07, 0.16); } }
  else if (kind === 1) { up(new THREE.OctahedronGeometry(r * 0.52).scale(0.62, 0.12, 1), '#5f6fb8'); up(new THREE.OctahedronGeometry(r * 0.3).scale(0.9, 0.1, 0.5).translate(0, 0.012, r * 0.02), '#8f9ce0'); }
  else for (let i = 0; i < 3; i++) up(new THREE.BoxGeometry(r * 0.95, 0.03, r * 0.2).applyMatrix4(new THREE.Matrix4().makeShear(0, 0, 0, 0, i === 1 ? -0.5 : 0.5, 0)).translate(0, 0, (i - 1) * r * 0.36), ['#14f195', '#7c7cff', '#c84cff'][i]);
};
export const EGGS = [
  (b) => { // a tree for cats, three floors of it: something to sharpen claws on, and to climb
    b.box(0, 0, 2.3, 2.3, 0.22, { mat: 'plain', color: FELT[0], soft: 0.04 });
    b.box(1.5, 0.5, 1.0, 1.0, 0.95, { mat: 'plain', color: FELT[1], soft: 0.06 }); // a box to hide in, and the first step up
    b.box(1.5, 0.99, 0.5, 0.04, 0.5, { y: 0.2, mat: 'plain', color: '#16161c', soft: 0, solid: false });
    ropePost(b, -0.6, -0.5, 0.22, 1.75); b.box(-0.35, -0.3, 1.7, 1.6, 0.16, { y: 1.97, mat: 'plain', color: FELT[2], soft: 0.04 });
    ropePost(b, 0.5, 0.45, 0.22, 1.75);
    ropePost(b, -0.7, 0.2, 2.13, 1.6); b.box(-0.2, 0.25, 1.5, 1.4, 0.16, { y: 3.73, mat: 'plain', color: FELT[3], soft: 0.04 });
    ropePost(b, 0.2, 0.1, 3.89, 1.5); b.box(0.2, 0.1, 1.15, 1.15, 0.16, { y: 5.39, mat: 'plain', color: FELT[0], soft: 0.04 });
    b.at('paint', new THREE.SphereGeometry(0.13, 10, 8), '#e9553b', { x: 0.75, y: 3.1, z: 0.95 }); b.at('plain', new THREE.CylinderGeometry(0.008, 0.008, 0.6, 4), '#d8d2c0', { x: 0.75, y: 3.42, z: 0.95 }); // a ball on a string
    b.at('paint', new THREE.SphereGeometry(0.11, 10, 8).scale(1.5, 0.8, 0.8), '#9aa0aa', { x: -1.5, y: TURF + 0.1, z: 1.4, ry: 0.6 }); b.at('paint', new THREE.CylinderGeometry(0.008, 0.004, 0.3, 4).rotateZ(1.2), '#d08a9a', { x: -1.72, y: TURF + 0.09, z: 1.5 }); // and a mouse nobody caught
  },
  (b) => { // the tray, used, with the scoop left in it
    b.box(0, 0, 1.7, 1.2, 0.3, { mat: 'paint', color: '#4f9bd4', soft: 0.05 }); b.box(0, 0, 1.5, 1.0, 0.04, { y: 0.29, mat: 'stone', color: '#d9cba6', soft: 0, solid: false });
    for (let i = 0; i < 26; i++) b.at('stone', new THREE.IcosahedronGeometry(0.035 + b.r(0.03), 0), b.pick(['#cbbd96', '#e2d6b4', '#b9ab86']), { x: b.r(0.7, -0.7), y: 0.34, z: b.r(0.45, -0.45) });
    for (const [x, z] of [[0.3, 0.1], [-0.35, -0.2], [0.05, -0.3]]) b.at('plain', new THREE.CapsuleGeometry(0.045, 0.12, 3, 8).rotateZ(Math.PI / 2), '#4a3322', { x, y: 0.36, z, ry: b.r(3) });
    b.at('paint', new THREE.BoxGeometry(0.2, 0.03, 0.26), '#e9553b', { x: -0.55, y: 0.4, z: 0.25, ry: 0.5, rx: 0.2 }); b.at('paint', new THREE.CylinderGeometry(0.02, 0.02, 0.42, 6).rotateX(Math.PI / 2), '#e9553b', { x: -0.68, y: 0.44, z: 0.5, ry: 0.5, rx: 0.2 });
    for (let i = 0; i < 9; i++) b.at('stone', new THREE.IcosahedronGeometry(0.03, 0), '#d9cba6', { x: b.r(1.5, -1.5), y: TURF + 0.03, z: 0.75 + b.r(0.6) }); // kicked out over the edge
  },
  (b) => { // two bowls, one licked clean and one knocked over
    const bowl = (x, z, color, fill, rx = 0) => { b.at('paint', new THREE.CylinderGeometry(0.42, 0.55, 0.28, 20, 1, true), color, { x, y: TURF + 0.1 + Math.abs(rx) * 0.2, z, rx }); b.at('paint', new THREE.CylinderGeometry(0.55, 0.55, 0.02, 20), color, { x, y: TURF + 0.01 + Math.abs(rx) * 0.2, z, rx }); if (fill) b.at('indoor', new THREE.CylinderGeometry(0.43, 0.43, 0.02, 18), fill, { x, y: TURF + 0.2, z }); };
    bowl(-0.7, 0, '#d9483b', '#7b4a2a'); bowl(0.7, 0.1, '#3f8fd9', '#9fd4f5'); bowl(1.9, -0.7, '#e9c23b', null, 1.35);
    for (let i = 0; i < 14; i++) b.at('plain', new THREE.SphereGeometry(0.035, 6, 5), '#7b4a2a', { x: -0.55 + b.r(0.9, -0.9), y: TURF + 0.035, z: b.r(0.9, -0.5) });
    b.at('paint', new THREE.CapsuleGeometry(0.035, 0.34, 3, 8).rotateZ(Math.PI / 2), '#efe9da', { x: 0.2, y: TURF + 0.04, z: 0.9, ry: 0.5 }); for (const k of [-1, 1]) for (const j of [-1, 1]) b.at('paint', new THREE.SphereGeometry(0.05, 8, 6), '#efe9da', { x: 0.2 + k * 0.19 * Math.cos(0.5), y: TURF + 0.05, z: 0.9 - k * 0.19 * Math.sin(0.5) + j * 0.035 }); // a bone
  },
  (b) => { // small change: bitcoin, ether, solana, dropped and not gone back for
    for (let i = 0; i < 9; i++) { const a = i * 2.4, d = 0.3 + i * 0.16; smallCoin(b, Math.cos(a) * d * 1.5, Math.sin(a) * d * 1.5, i % 3, 0.34 + b.r(0.12)); }
    smallCoin(b, 0.1, 0.05, 0, 0.42, 0.07); smallCoin(b, 0.02, 0.1, 1, 0.4, 0.14); smallCoin(b, -1.6, 1.1, 2, 0.42, 0.36, 1.25);
  },
];

// --- Things across the way: low enough for Pip to go over at a run, and slow work for whatever is after him -------
const RUST = ['#22262e', '#2b2f38', '#1c2027'];
export const FENCES = [
  (b) => { // a run of graveyard railing, one upright bent out of line
    const W = 5.2 + b.r(1.6), H = 1.05, n = Math.round(W / 0.26), rail = Math.floor(W * 100) % 2 ? 'railPink' : 'railBlue'; // black now; pink or blue once the planet is alive
    b.site.solid(0, 0, W, 0.3, H);
    for (const y of [0.22, H - 0.16]) b.at(rail, new THREE.BoxGeometry(W, 0.06, 0.06), RUST[0], { x: 0, y: y + 0.12, z: 0 });
    for (let i = 0; i <= n; i++) { const x = -W / 2 + (i * W) / n, post = i % 6 === 0, lean = i === 7 ? 0.35 : 0; b.at(rail, new THREE.CylinderGeometry(post ? 0.05 : 0.022, post ? 0.06 : 0.022, post ? H + 0.3 : H, 6), RUST[post ? 1 : 2], { x, y: (post ? H + 0.3 : H) / 2 + 0.1, z: 0, rx: lean }); b.at(rail, new THREE.ConeGeometry(post ? 0.07 : 0.04, post ? 0.16 : 0.12, 5), RUST[1], { x, y: (post ? H + 0.38 : H + 0.06) + 0.1, z: lean * 0.38 }); }
  },
  (b) => { // a low wall of field stone, a few stones fallen out of it
    const W = 5 + b.r(2), H = 0.9;
    b.site.solid(0, 0, W, 0.7, H);
    for (let row = 0; row < 3; row++) for (let x = -W / 2 + (row % 2) * 0.35; x < W / 2 - 0.2;) { const w = 0.6 + b.r(0.5), top = row === 2; if (!(top && b.r() < 0.18)) b.box(x + w / 2, b.r(0.06, -0.06), w - 0.04, 0.62 + b.r(0.1), H / 3, { y: row * H / 3, mat: 'stone', color: b.pick(STONE), soft: 0.06, solid: false, ry: b.r(0.06, -0.06) }); x += w; }
    for (let i = 0; i < 4; i++) b.at('stone', new THREE.DodecahedronGeometry(0.17 + b.r(0.12)), b.pick(STONE), { x: b.r(W / 2, -W / 2), y: 0.2, z: (i % 2 ? 1 : -1) * (0.6 + b.r(0.5)), ry: i });
  },
  (b) => { // headstones pushed over, lying end to end
    for (let i = 0; i < 3; i++) { const x = (i - 1) * 2.0 + b.r(0.2, -0.2), z = b.r(0.3, -0.3), ry = b.r(0.3, -0.3); b.box(x, z, 1.8, 0.95, 0.42 + b.r(0.14), { mat: 'stone', color: b.pick(STONE), soft: 0.08, ry }); b.at('stone', new THREE.CylinderGeometry(0.47, 0.47, 0.42, 14, 1, false, 0, Math.PI).rotateX(Math.PI / 2).rotateZ(Math.PI / 2), STONE[1], { x: x + 0.9 * Math.cos(ry), y: 0.3, z: z - 0.9 * Math.sin(ry), ry }); }
  },
  (b) => { // trunks sawn and stacked, two below and one on top
    const L = 4.4 + b.r(1.2), r = 0.3, WOOD = ['#5a4028', '#6a4c2e', '#4c3622'];
    b.site.solid(0, 0, L, r * 3.6, r * 2); b.site.solid(0, 0, L, r * 1.8, r * 3.7);
    [[-r, r], [r, r], [0, r * 2.72]].forEach(([z, y], i) => { b.at('wood', new THREE.CylinderGeometry(r, r, L - i * 0.3, 12).rotateZ(Math.PI / 2), WOOD[i], { x: b.r(0.2, -0.2), y: y + 0.1, z }); for (const k of [-1, 1]) b.at('wood', new THREE.CylinderGeometry(r * 0.93, r * 0.93, 0.02, 12).rotateZ(Math.PI / 2), '#b99562', { x: k * (L - i * 0.3) / 2, y: y + 0.1, z }); });
  },
];
