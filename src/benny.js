// Benny from QUNT, some time after the funeral: teal rotting skin, thick brows,
// pink lips, no nose, a full head of wavy hair and what is left of a dark green
// suit. Everything is built in code as one skinned mesh, 2.05 units tall.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng } from './sphere.js';
import { coarsen } from './shapes.js';
import { uniforms, PULSE, NOISE, BUMP } from './materials.js';

const C = {
  skin: '#5fbb95', skinDark: '#357f6b', rot: '#7d9a68', bruise: '#4a4a63', wound: '#4a1520', bone: '#d9d2b4',
  hair: '#4a4945', hairLight: '#7b7a73', hairDark: '#201f1d', brow: '#2a2a2e',
  lip: '#ee7f88', lipDark: '#b04c57', mouth: '#23090e', tooth: '#d8cf9f', eye: '#eef2e4', blind: '#b9cdd0', ink: '#071410',
  suit: '#1c5140', suitDark: '#0e3026', lapel: '#26634f', shirt: '#c9dad3', shirtDark: '#8fa39b', tie: '#cf2a20', tieDark: '#8e1812',
  shoe: '#15211d', soil: '#4b3a34', nail: '#3a3d2c',
};
// What a surface is made of; the shader adds the matching fine detail.
const PLAIN = 0, SKIN = 1, CLOTH = 2, FINE = 2.4 /* shirt: no heavy folds */, HAIR = 3, GLOW = 4;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const { lerp, clamp, smoothstep, damp } = THREE.MathUtils;
const col = {};
for (const k in C) col[k] = new THREE.Color(C[k]);

let Q = 1; // geometry detail: 1 close up, lower for the far model
const q = (n, min) => Math.max(min, Math.round(n * Q));

// --- Geometry helpers -------------------------------------------------------
// A body made of stacked rounded-box sections: [y, halfWidth, halfDepth, zOffset].
const at = (secs, y) => {
  let i = 0;
  while (i < secs.length - 2 && y > secs[i + 1][0]) i++;
  const a = secs[i], b = secs[i + 1], p = secs[Math.max(0, i - 1)], n = secs[Math.min(secs.length - 1, i + 2)];
  const t = clamp((y - a[0]) / (b[0] - a[0]), 0, 1), h = b[0] - a[0];
  return [1, 2, 3].map((k) => {
    const g = (u) => u[k] ?? 0, m0 = ((g(b) - g(p)) / (b[0] - p[0])) * h * 0.8, m1 = ((g(n) - g(a)) / (n[0] - a[0])) * h * 0.8;
    const t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * g(a) + (t3 - 2 * t2 + t) * m0 + (-2 * t3 + 3 * t2) * g(b) + (t3 - t2) * m1;
  });
};
const tint = (g, color, kind = PLAIN) => { // color: css colour or (x, y, z, Color) => void
  const p = g.attributes.position, a = new Float32Array(p.count * 3), c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    if (typeof color === 'function') color(p.getX(i), p.getY(i), p.getZ(i), c); else c.set(color);
    c.toArray(a, i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  g.setAttribute('kind', new THREE.BufferAttribute(new Float32Array(p.count).fill(kind), 1));
  return g;
};
const build = (pos, idx) => {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
};
// rag: how far the bottom edge is torn up. shape: last word on each vertex.
function loft(secs, color, kind, { seg = 22, n = 2.5, rows = 18, rag = 0, shape = null, levels = null } = {}) {
  seg = q(seg, 8); if (levels) rows = levels.length - 1; else rows = q(rows, Math.min(rows, 3));
  const pos = [], idx = [], y0 = secs[0][0], y1 = secs[secs.length - 1][0], v = V();
  const pw = (u) => Math.sign(u) * Math.abs(u) ** (2 / n);
  for (let r = 0; r <= rows; r++) for (let i = 0; i < seg; i++) {
    const a = (i / seg) * Math.PI * 2, y = levels ? levels[r] : lerp(y0, y1, r / rows), [w, d, cz] = at(secs, y);
    v.set(pw(Math.cos(a)) * Math.max(w, 0.001), y, cz + pw(Math.sin(a)) * Math.max(d, 0.001));
    if (rag && r === 0) v.y += rag * (Math.abs(Math.sin(i * 2.4 + y0 * 50)) * 0.75 + (i % 2) * 0.4);
    shape?.(v);
    pos.push(v.x, v.y, v.z);
  }
  for (let r = 0; r < rows; r++) for (let i = 0; i < seg; i++) {
    const a = r * seg + i, b = r * seg + ((i + 1) % seg);
    idx.push(a, a + seg, b, b, a + seg, b + seg);
  }
  const lo = pos.length / 3, top = rows * seg;
  pos.push(0, y0 + rag * 1.3, at(secs, y0)[2], 0, y1, at(secs, y1)[2]);
  for (let i = 0; i < seg; i++) { const j = (i + 1) % seg; idx.push(lo, i, j, lo + 1, top + j, top + i); }
  return tint(build(pos, idx), color, kind);
}
// Row heights for a loft that needs more rows in some places: [y, rows up to the next y].
const levels = (...spans) => {
  const out = [];
  spans.forEach(([y, n], i) => { const b = spans[i + 1]; if (!b) { out.push(y); return; } n = q(n, 1); for (let k = 0; k < n; k++) out.push(lerp(y, b[0], k / n)); });
  return out;
};
// A limb that follows a bent centre line: [x, y, z, halfWidth, halfDepth], depth
// along z. Remembers how far along each vertex is, counted in sections.
function limb(secs, color, kind, { seg = 22, rows = 30, rag = 0, fold = null } = {}) {
  seg = q(seg, 8); rows = q(rows, 8);
  const pos = [], idx = [], along = [], last = secs.length - 1, P = V(), A = V(), T = V(), B = V(), F = V(0, 0, 1);
  const get = (u, k) => {
    const i = Math.min(last - 1, Math.floor(u)), t = u - i, g = (j) => secs[clamp(j, 0, last)][k];
    const a = g(i - 1), b = g(i), c = g(i + 1), d = g(i + 2);
    return 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3);
  };
  const on = (u, o) => o.set(get(u, 0), get(u, 1), get(u, 2));
  for (let r = 0; r <= rows; r++) {
    const u = (r / rows) * last, w = get(u, 3), d = get(u, 4);
    on(u, P); on(Math.min(last, u + 0.04), T).sub(on(Math.max(0, u - 0.04), A)).normalize();
    B.crossVectors(T, F).normalize();
    for (let i = 0; i < seg; i++) {
      const a = (i / seg) * Math.PI * 2, f = fold ? fold(u, a) : 0, tear = r === rows ? rag * (Math.abs(Math.sin(i * 2.4)) * 0.8 + (i % 2) * 0.45) : 0;
      pos.push(P.x + B.x * Math.cos(a) * (w + f) - T.x * tear, P.y + B.y * Math.cos(a) * (w + f) - T.y * tear, P.z + Math.sin(a) * (d + f));
      along.push(u);
      if (r < rows) { const k = r * seg + i, j = r * seg + ((i + 1) % seg); idx.push(k, k + seg, j, j, k + seg, j + seg); }
    }
  }
  const g = tint(build(pos, idx), color, kind);
  g.userData.along = along;
  return g;
}
const surface = (secs, n, side = 1) => (x, y) => {
  const [w, d, cz] = at(secs, y);
  return cz + side * d * (1 - Math.min(0.999, Math.abs(x / w)) ** n) ** (1 / n);
};
// A piece of cloth or skin lying on the front (or back) of a loft.
function cloth(z, y0, y1, xl, xr, lift, color, kind, { rows = 12, cols = 8, side = 1, dome = 0 } = {}) {
  rows = q(rows, Math.min(rows, 2)); cols = q(cols, Math.min(cols, 2));
  const pos = [], idx = [];
  for (let r = 0; r <= rows; r++) for (let c = 0; c <= cols; c++) {
    const v = r / rows, u = c / cols, y = lerp(y0, y1, v), x = lerp(xl(y), xr(y), u);
    const bulge = dome * Math.sqrt(Math.max(0, (1 - (2 * u - 1) ** 2) * (1 - (2 * v - 1) ** 2)));
    pos.push(x, y, z(x, y) + side * (bulge + lift * (0.3 + 0.7 * Math.min(1, u * 5, (1 - u) * 5))));
    if (r < rows && c < cols) {
      const a = r * (cols + 1) + c, b = a + 1, e = a + cols + 1, f = e + 1;
      if (side > 0) idx.push(a, b, e, b, f, e); else idx.push(a, e, b, b, e, f);
    }
  }
  return tint(build(pos, idx), color, kind);
}
const oval = (z, cx, cy, a, b, lift, color, kind = PLAIN, { from = -1, dome = 0 } = {}) => {
  const w = (y) => a * Math.sqrt(Math.max(0, 1 - ((y - cy) / b) ** 2));
  return cloth(z, cy + b * from * 0.999, cy + b * 0.999, (y) => cx - w(y), (y) => cx + w(y), lift, color, kind, { rows: 10, cols: 10, dome });
};
const place = (g, color, kind, x = 0, y = 0, z = 0, sx = 1, sy = sx, sz = sx, rx = 0, ry = 0, rz = 0) => {
  g.applyMatrix4(new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), V(sx, sy, sz)));
  return tint(g, color, kind);
};
const ball = (w = 12, h = 9) => new THREE.SphereGeometry(1, q(w, 5), q(h, 4));
const tube = (pts, r, color, kind, closed = false, seg = 24) => tint(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, closed), q(seg, 6), r, q(8, 5), closed), color, kind);
// A tapering strip along a path: hair, fingers, ribs, stitches, the tie.
// width(t) is the half width, flat squashes it along normal(p).
function sweep(pts, width, { sides = 6, flat = 1, normal = null, color, kind = PLAIN } = {}) {
  const pos = [], cols = [], idx = [], T = V(), N = V(), B = V(), c = new THREE.Color(), n = pts.length;
  const ref = V(0.31, 0.17, 0.93);
  for (let r = 0; r < n; r++) {
    const t = r / (n - 1), w = Math.max(0.0004, width(t));
    T.subVectors(pts[Math.min(n - 1, r + 1)], pts[Math.max(0, r - 1)]).normalize();
    if (normal) normal(pts[r], N); else N.copy(ref);
    B.crossVectors(T, N).normalize(); N.crossVectors(B, T);
    for (let j = 0; j < sides; j++) {
      const a = (j / sides) * Math.PI * 2, cb = Math.cos(a) * w, sn = Math.sin(a) * w * flat;
      pos.push(pts[r].x + B.x * cb + N.x * sn, pts[r].y + B.y * cb + N.y * sn, pts[r].z + B.z * cb + N.z * sn);
      if (typeof color === 'function') color(t, j, c); else c.set(color);
      cols.push(c.r, c.g, c.b);
      if (r < n - 1) { const i = r * sides + j, k = r * sides + ((j + 1) % sides); idx.push(i, i + sides, k, k, i + sides, k + sides); }
    }
  }
  const g = build(pos, idx);
  g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  g.setAttribute('kind', new THREE.BufferAttribute(new Float32Array(pos.length / 3).fill(kind), 1));
  return g;
}
const curve = (pts, n) => new THREE.CatmullRomCurve3(pts).getPoints(q(n, 3));

// --- Skeleton ---------------------------------------------------------------
const UPPER = 0.29, FORE = 0.27, THIGH = 0.4, SHIN = 0.42, HIP = 0.9, BEND = 0.28;
const BONES = [ // name, parent, position, scale
  ['hips', null, [0, HIP, 0]], ['chest', 'hips', [0, 0, 0]], ['upper', 'chest', [0, BEND, 0]],
  ['tie', 'upper', [0, 0.5 - BEND, 0.112]],
  ['neck', 'upper', [0, 0.58 - BEND, -0.004], 1.18], ['skull', 'neck', [0, 0.28, 0]], ['pout', 'skull', [0, -0.12, 0.1]], ['scream', 'skull', [0, -0.12, 0.1]],
  ...[['L', -1], ['R', 1]].flatMap(([n, s]) => [
    ['arm' + n, 'upper', [s * 0.232, 0.45 - BEND, -0.005]], ['fore' + n, 'arm' + n, [0, -UPPER, 0]], ['hand' + n, 'fore' + n, [0, -FORE, 0]],
    ['thigh' + n, 'hips', [s * 0.095, -0.015, 0]], ['shin' + n, 'thigh' + n, [0, -THIGH, 0]], ['foot' + n, 'shin' + n, [0, -SHIN, 0]],
  ]),
];
const INDEX = Object.fromEntries(BONES.map((b, i) => [b[0], i]));
function skeleton() {
  const bones = BONES.map(([name, parent, p, s], i) => { const b = new THREE.Bone(); b.name = name; b.position.set(...p); if (s) b.scale.setScalar(s); return b; });
  BONES.forEach(([, parent], i) => parent && bones[INDEX[parent]].add(bones[i]));
  bones[0].updateMatrixWorld(true);
  return bones;
}

// --- Head -------------------------------------------------------------------
const HEAD = [[-0.24, 0.05, 0.05, 0.052], [-0.224, 0.088, 0.093, 0.037], [-0.17, 0.131, 0.145, 0.016], [-0.1, 0.147, 0.16, 0.006], [-0.03, 0.153, 0.166, 0], [0.06, 0.157, 0.168, -0.004], [0.15, 0.149, 0.159, -0.008], [0.21, 0.108, 0.117, -0.01], [0.234, 0.04, 0.045, -0.01]];
const EYE = 0.069, EYE_Y = 0.018;
const bell = (x, y, cx, cy, rx, ry) => Math.exp(-(((x - cx) / rx) ** 2) - ((y - cy) / ry) ** 2);
// Sunken sockets, sharp cheekbones, hollow cheeks and a heavy brow
const features = (x, y) => { const a = Math.abs(x); return -0.013 * bell(a, y, EYE, 0.012, 0.05, 0.04) + 0.01 * bell(a, y, 0.112, -0.043, 0.035, 0.02) - 0.017 * bell(a, y, 0.108, -0.105, 0.028, 0.034) + 0.009 * bell(a, y, 0.07, 0.085, 0.07, 0.022) + 0.008 * bell(x, y, 0, -0.195, 0.05, 0.025); };
const flatFace = surface(HEAD, 2.7);
const face = (x, y) => flatFace(x, y) + features(x, y);

// Scalp: a rounded box just outside the skull that hair is combed over.
const SC = V(0, 0.02, -0.006), SR = [0.163, 0.222, 0.174];
const onScalp = (p, lift) => {
  p.sub(SC);
  const k = (Math.abs(p.x / SR[0]) ** 3 + Math.abs(p.y / SR[1]) ** 3 + Math.abs(p.z / SR[2]) ** 3) ** (1 / 3);
  return p.multiplyScalar((1 + lift / 0.18) / k).add(SC);
};
const scalpNormal = (p, out) => {
  const x = (p.x - SC.x) / SR[0], y = (p.y - SC.y) / SR[1], z = (p.z - SC.z) / SR[2];
  return out.set((x * Math.abs(x)) / SR[0], (y * Math.abs(y)) / SR[1], (z * Math.abs(z)) / SR[2]).normalize();
};
// Lowest point hair grows at, by angle from the front: forehead, temple,
// sideburn, round the ear, nape.
const HAIRLINE = [[0, 0.15], [34, 0.152], [52, 0.112], [62, 0.06], [68, -0.04], [83, -0.045], [90, 0.045], [108, 0.06], [120, -0.02], [138, -0.115], [160, -0.15], [180, -0.16]];
const hairline = (x, z) => {
  const a = THREE.MathUtils.radToDeg(Math.abs(Math.atan2(x, z)));
  const i = Math.max(1, HAIRLINE.findIndex((h) => h[0] >= a)), [a0, y0] = HAIRLINE[i - 1], [a1, y1] = HAIRLINE[i];
  return lerp(y0, y1, smoothstep(a, a0, a1));
};

function hair(add) {
  const rand = rng(77), far = Q < 1;
  const lock = (root, dir, len, wide, { lift, wave = 0, waves = 1, sink = 0.3, flat = 0.5, gloss = 0.5 }) => {
    const n = far ? 4 : len > 0.12 ? 9 : 5, pts = [], p = root.clone(), N = V(), side = V(), d = dir.clone(), ph = rand() * 6.28;
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1);
      scalpNormal(p, N);
      d.addScaledVector(N, -d.dot(N)).normalize();
      side.crossVectors(d, N);
      const s = onScalp(p.clone(), lift(t)).addScaledVector(side, Math.sin(ph + t * 6.28 * waves) * wave * t ** 0.6);
      pts.push(s);
      p.addScaledVector(d, len / (n - 1));
      d.y -= sink / n; // hair gets heavier towards the tip
    }
    const k = 0.82 + rand() * 0.36, dust = rand() < 0.12 ? 0.35 : 0, sides = far ? 4 : 5;
    add(sweep(pts, (t) => wide * (0.62 + 0.45 * Math.sin(Math.min(1, t * 1.3) * Math.PI)) * (1 - t ** 2.2), {
      sides, flat, normal: scalpNormal, kind: HAIR,
      color: (t, j, c) => c.lerpColors(col.hairDark, col.hairLight, clamp(smoothstep(t, 0, 0.7) * gloss + [0.28, -0.02, 0.16, -0.1, 0.06][j % 5], 0, 1)).lerp(col.soil, dust * t).multiplyScalar(k),
    }), 'skull');
  };
  const N = far ? 420 : 1500, thick = far ? 1.75 : 1;
  for (let i = 0; i < N; i++) {
    const oy = 1 - (i / N) * 1.95, r = Math.sqrt(Math.max(0, 1 - oy * oy)), a = i * 2.39996;
    const p = onScalp(V(Math.cos(a) * r * 0.17, oy * 0.23, Math.sin(a) * r * 0.17).add(SC), 0);
    if (p.y < hairline(p.x, p.z) + 0.004) continue;
    const high = smoothstep(p.y, 0.085, 0.165), back = smoothstep(-p.z, -0.02, 0.12);
    if (high < 0.5) {
      // Cropped sides and back: rows of short locks combed back and down,
      // tighter towards the neck and the ears
      const grow = smoothstep(p.y, -0.15, 0.12);
      p.y += (rand() - 0.5) * 0.014; p.x += (rand() - 0.5) * 0.01;
      onScalp(p, 0);
      const part = Math.sin(p.y * 30 + p.x * 24) * 0.45; // neighbouring locks fall together
      const dir = V(-Math.sign(p.x) * back * 0.3 + part * back + (rand() - 0.5) * 0.4, -0.85, lerp(-0.6, -0.1, back) + part * (1 - back) + (rand() - 0.5) * 0.4);
      const thickness = lerp(0.005, 0.024, grow) * (0.55 + rand() * 0.75);
      lock(p, dir, lerp(0.04, 0.115, grow) * (0.75 + rand() * 0.5), lerp(0.0058, 0.0105, grow) * thick, { lift: (t) => 0.001 + thickness * Math.sin(Math.min(1, t * 0.95 + 0.06) * 2.9), wave: 0.0075 * grow + 0.002, waves: 0.9, sink: 0.4, flat: 0.6, gloss: lerp(0.2, 0.62, grow) * (0.7 + rand() * 0.5) });
    } else if (far || i % 5 < 4) {
      // Top: long wavy locks swept forward and to his left, over the sides
      const front = smoothstep(p.z, -0.07, 0.03), layer = rand();
      const dir = V(p.x * 4.5 + 0.42 + (rand() - 0.5) * 0.7, 0.1, lerp(-0.85, 0.75, front) + (rand() - 0.5) * 0.5);
      const tall = lerp(0.03, 0.068, layer) * lerp(0.72, 1, front);
      lock(p, dir, lerp(0.13, 0.21, rand()) * (1 - 0.5 * smoothstep(p.z, 0.04, 0.13)), lerp(0.0105, 0.0185, rand()) * thick, { lift: (t) => 0.006 + tall * Math.sin(Math.min(1, 0.12 + t * 1.05) * 2.75) ** 0.8, wave: 0.019, waves: 0.9 + rand() * 0.7, sink: 1.0, flat: 0.6, gloss: lerp(0.4, 0.8, layer) });
    }
  }
  // Ragged fringe over the forehead, in two layers
  for (let row = 0; row < 2; row++) for (let i = 0; i < (far ? 9 : 20); i++) {
    const x = lerp(-0.137, 0.137, i / (far ? 8 : 19)) + (rand() - 0.5) * 0.01;
    const p = onScalp(V(x, 0.18 + row * 0.018, 0.15), 0);
    lock(p, V(0.35 + (rand() - 0.5) * 0.9, -1, 0.1), 0.04 + rand() * 0.026 + row * 0.01, (0.0105 + rand() * 0.005) * thick, { lift: (t) => 0.012 + row * 0.014 + 0.02 * Math.sin(Math.min(1, t + 0.15) * 2.9), wave: 0.009, waves: 0.7, gloss: 0.6 + row * 0.15 });
  }
}

const stitches = (add, bone, z, pts, n, size) => {
  const path = new THREE.CatmullRomCurve3(pts.map(([x, y]) => V(x, y, z(x, y) + 0.002)));
  add(sweep(path.getPoints(q(14, 4)), (t) => 0.0034 * (1 - (2 * t - 1) ** 4), { sides: 5, color: C.wound }), bone);
  if (Q < 1) return;
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n, p = path.getPoint(t), d = path.getTangent(t), c = V(-d.y, d.x, 0).normalize().multiplyScalar(size * (0.8 + (i % 2) * 0.35));
    const a = [-1, 0, 1].map((k) => { const s = p.clone().addScaledVector(c, k); s.z = z(s.x, s.y) + (k ? 0 : 0.006); return s; });
    add(sweep(curve(a, 5), () => 0.0021, { sides: 4, color: C.ink }), bone);
  }
};

function head(add) {
  const z = face;
  add(loft(HEAD, (x, y, zz, c) => {
    const front = smoothstep(zz, -0.04, 0.06), a = Math.abs(x);
    c.lerpColors(col.skinDark, col.skin, clamp(smoothstep(y, -0.25, -0.12) * 0.5 + 0.5, 0, 1) * smoothstep(zz, -0.2, 0.03));
    c.lerp(col.bruise, front * 0.72 * bell(a, y, EYE, 0.002, 0.058, 0.044)); // dark rings
    c.lerp(col.skinDark, front * 0.75 * bell(a, y, 0.11, -0.105, 0.035, 0.035)); // hollow cheeks
    c.lerp(col.rot, 0.5 * bell(x, y, -0.04, 0.13, 0.07, 0.03) * front);
    c.lerp(col.hairDark, smoothstep(y - hairline(x, zz), -0.026, 0.012) * 0.94); // cropped hair fades into the skin
  }, SKIN, { seg: 52, rows: 44, n: 2.7, shape: (v) => { if (v.z > 0.02) v.z += features(v.x, v.y) * smoothstep(v.z, 0.02, 0.09); } }), 'skull');

  for (const s of [-1, 1]) {
    // Ears: rim, bowl, lobe. His right one has been chewed.
    const ex = s * 0.166, bitten = s < 0, rimPts = [];
    for (let i = 0; i <= 10; i++) { const a = lerp(bitten ? 0.75 : -0.5, 4.1, i / 10); rimPts.push(V(ex + s * (0.012 + 0.012 * Math.sin(a * 0.75)), -0.005 + Math.sin(a) * 0.043, -0.026 + Math.cos(a) * -0.029)); }
    add(sweep(rimPts, (t) => 0.0098 * (1 - 0.5 * t ** 4), { sides: q(7, 4), color: C.skin, kind: SKIN }), 'skull');
    add(place(ball(10, 8), C.skinDark, SKIN, ex + s * 0.008, -0.006, -0.026, 0.011, 0.04, 0.028, 0, s * 0.3, 0), 'skull');
    add(place(ball(8, 6), C.skin, SKIN, ex + s * 0.006, -0.046, -0.012, 0.011, 0.015, 0.012), 'skull');
    add(place(ball(6, 5), C.wound, PLAIN, ex + s * 0.0165, -0.004, -0.022, 0.005, 0.015, 0.009), 'skull');

    // Heavy-lidded eyes. The left one went blind and glows with the chain.
    const x = s * EYE, y = EYE_Y, blind = s > 0;
    add(oval(z, x, y, 0.053, 0.039, 0.003, C.ink), 'skull');
    add(oval(z, x, y - 0.001, 0.047, 0.033, 0.005, (px, py, pz, c) => c.set(blind ? C.blind : C.eye).lerp(col.lipDark, 0.55 * smoothstep(Math.hypot((px - x) / 0.047, (py - y) / 0.033), 0.6, 1.05)), PLAIN, { dome: 0.012 }), 'skull');
    if (blind) {
      add(oval(z, x - 0.003, y - 0.002, 0.0235, 0.024, 0.0165, '#5b4dff', GLOW, { dome: 0.002 }), 'skull');
      add(oval(z, x - 0.003, y - 0.002, 0.0135, 0.014, 0.0195, '#cfcaff', GLOW), 'skull');
    } else {
      add(oval(z, x + 0.004, y - 0.001, 0.0225, 0.026, 0.0165, '#0b0d0c'), 'skull');
      add(oval(z, x + 0.011, y + 0.002, 0.0065, 0.0075, 0.02, '#ffffff'), 'skull');
    }
    if (Q === 1) for (let i = 0; i < 4; i++) { // burst veins in the whites
      const a = [2.6, 3.5, 5.9, 0.35][i], p0 = V(x + Math.cos(a) * 0.045, y + Math.sin(a) * 0.026, 0), p1 = V(x + Math.cos(a + 0.2) * 0.027, y + Math.sin(a + 0.3) * 0.016, 0);
      for (const p of [p0, p1]) p.z = z(p.x, p.y) + 0.0155;
      add(sweep([p0, p0.clone().lerp(p1, 0.5).add(V(0, 0.003, 0.002)), p1], (t) => 0.0013 * (1 - t * 0.7), { sides: 4, color: '#b8434c' }), 'skull');
    }
    const lidCut = blind ? 0.42 : 0.2;
    add(oval(z, x, y, 0.054, 0.04, 0.014, (px, py, pz, c) => c.lerpColors(col.skinDark, col.bruise, 0.45), SKIN, { from: lidCut, dome: 0.01 }), 'skull');
    const ly = y + 0.04 * lidCut, half = 0.054 * Math.sqrt(1 - lidCut * lidCut);
    add(sweep(curve([-1, -0.4, 0.4, 1].map((k) => V(x + k * half, ly, z(x + k * half, ly) + 0.0155 + 0.009 * (1 - k * k))), 10), (t) => 0.0036, { sides: 5, color: C.ink }), 'skull');
    // Bags under the eyes
    for (const [dy, w] of [[-0.043, 0.04], [-0.055, 0.028]]) add(sweep(curve([-1, 0, 1].map((k) => V(x + k * w, y + dy + k * k * 0.01, z(x + k * w, y + dy + k * k * 0.01) + 0.002)), 8), (t) => 0.0028 * Math.sin(Math.PI * clamp(t, 0.06, 0.94)), { sides: 4, color: C.skinDark }), 'skull');

    // Wide, flat brows made of hair, over a solid base
    const tilt = s * 0.12, bx = s * 0.074, by = 0.076;
    const B = (u, v) => { const px = bx + u * Math.cos(tilt) - v * Math.sin(tilt), py = by + u * Math.sin(tilt) + v * Math.cos(tilt); return V(px, py, face(px, py)); };
    const base = cloth(() => 0, -0.02, 0.02, () => -0.06, () => 0.06, 0, C.brow, HAIR, { rows: 4, cols: 10 }), bp = base.attributes.position;
    for (let i = 0; i < bp.count; i++) { const p = B(bp.getX(i), bp.getY(i)); bp.setXYZ(i, p.x, p.y, p.z + 0.012); }
    base.computeVertexNormals();
    add(base, 'skull');
    for (let i = 0; i < (Q < 1 ? 7 : 22); i++) {
      const u = lerp(-0.056, 0.05, i / (Q < 1 ? 6 : 21)) * s, up = i % 2 ? 0.008 : -0.008;
      const pts = [B(u, up - 0.01), B(u + s * 0.012, up + 0.002), B(u + s * 0.024, up + 0.011)];
      pts[0].z += 0.011; pts[1].z += 0.019; pts[2].z += 0.013;
      add(sweep(pts, (t) => (Q < 1 ? 0.012 : 0.0075) * (1 - t * 0.75), { sides: 4, flat: 0.5, color: (t, j, c) => c.lerpColors(col.hairDark, col.hair, t * 0.7), kind: HAIR }), 'skull');
    }
  }
  // Sewn-up gash from the corner of his mouth, another through one brow
  stitches(add, 'skull', z, [[0.062, -0.108], [0.09, -0.085], [0.128, -0.04]], 6, 0.013);
  stitches(add, 'skull', z, [[-0.104, 0.128], [-0.112, 0.06], [-0.126, -0.02]], 6, 0.011);
  // Hole in the other cheek, with teeth behind it
  add(oval(z, -0.1, -0.112, 0.03, 0.021, 0.0035, C.wound), 'skull');
  add(oval(z, -0.1, -0.112, 0.024, 0.0155, 0.0055, C.mouth), 'skull');
  for (let i = 0; i < 4; i++) { const tx = -0.116 + i * 0.0108; for (const k of [-1, 1]) add(place(ball(6, 5), C.tooth, PLAIN, tx, -0.112 + k * 0.0065, z(tx, -0.112) + 0.006, 0.005, 0.0062, 0.004), 'skull'); }
  hair(add);
  // One neck, running from under the jaw into the shoulders beneath the collar
  const follow = (x, y) => { const low = 1 - smoothstep(y, -0.38, -0.27), high = smoothstep(y, -0.25, -0.14); return [['upper', low], ['neck', Math.max(0, 1 - low - high)], ['skull', high]]; };
  add(loft([[-0.46, 0.15, 0.092, -0.026], [-0.4, 0.108, 0.086, -0.022], [-0.34, 0.077, 0.077, -0.014], [-0.27, 0.067, 0.071, -0.01], [-0.2, 0.069, 0.076, -0.006], [-0.15, 0.084, 0.094, 0.002], [-0.1, 0.1, 0.108, 0.004]], (x, y, zz, c) => {
    c.lerpColors(col.skinDark, col.skin, 0.62 * smoothstep(zz, -0.11, 0.05));
    c.lerp(col.skinDark, 0.5 * smoothstep(y, -0.2, -0.13)); // shade under the jaw
  }, SKIN, {
    rows: 22, seg: 34, n: 2.1,
    // Muscles from behind the ears to the collarbone, and a windpipe between them
    shape: (v) => { if (v.z > -0.02) { const t = smoothstep(v.y, -0.38, -0.14), c = lerp(0.018, 0.074, t); v.z += (0.011 * bell(Math.abs(v.x), 0, c, 0, 0.016, 1) + 0.007 * bell(v.x, 0, 0, 0, 0.014, 1)) * smoothstep(v.z, -0.02, 0.03) * Math.sin(Math.PI * clamp((v.y + 0.42) / 0.3, 0, 1)); } },
  }), 'skull', follow);
}

// Two mouths, swapped by scaling their bones: a pout, and a scream with teeth.
function mouth(add, open) {
  const z = face, bone = open ? 'scream' : 'pout', cy = open ? -0.132 : -0.115, a = open ? 0.054 : 0.058, b = open ? 0.068 : 0.014;
  add(oval(z, 0, cy, a, b + 0.006, 0.008, C.mouth), 'skull', bone);
  const pts = [];
  for (let i = 0; i < 20; i++) {
    const t = (i / 20) * Math.PI * 2, x = Math.cos(t) * a * (open ? 1 - 0.14 * Math.sin(t) : 1);
    const y = cy + Math.sin(t) * b * (1 + 0.14 * Math.sin(t * 2 + 0.5)) - (open ? 0 : 0.003 * Math.cos(t * 2));
    pts.push(V(x, y, z(x, y) + 0.01));
  }
  const cracked = (x, y, zz, c) => { c.set(C.lip).lerp(col.lipDark, smoothstep(Math.sin(x * 330 + y * 40), 0.55, 0.95) * 0.55 + smoothstep(y - cy, 0, b + 0.02) * 0.22); };
  add(tube(pts, open ? 0.0175 : 0.019, cracked, PLAIN, true, 44), 'skull', bone);
  if (open) {
    add(place(ball(), C.lipDark, PLAIN, 0.004, cy - 0.04, z(0, cy - 0.04) + 0.008, 0.032, 0.02, 0.011), 'skull', bone);
    for (let i = 0; i < 6; i++) { // crooked teeth, one gone
      const x = -0.034 + i * 0.0136, up = cy + 0.047 - x * x * 9;
      if (i !== 4) add(place(ball(7, 6), C.tooth, PLAIN, x, up, z(x, up) + 0.012, 0.0074, 0.0125 + (i % 2) * 0.004, 0.006, 0, 0, (i % 3 - 1) * 0.2), 'skull', bone);
      const lo = cy - 0.052 + x * x * 9;
      if (i !== 1) add(place(ball(7, 6), C.tooth, PLAIN, x * 0.85, lo, z(x, lo) + 0.013, 0.0066, 0.0105 + ((i + 1) % 2) * 0.003, 0.006), 'skull', bone);
    }
  } else add(sweep(curve([-1, -0.5, 0, 0.5, 1].map((t) => V(t * 0.052, cy + 0.004 - t * t * 0.006, z(t * 0.052, cy) + 0.0275)), 12), (t) => 0.0036, { sides: 5, color: C.ink }), 'skull', bone);
}

// --- Suit -------------------------------------------------------------------
const TORSO = [[-0.23, 0.232, 0.163, 0], [-0.08, 0.212, 0.15, 0], [0.1, 0.18, 0.126, 0.002], [0.28, 0.212, 0.146, 0.004], [0.4, 0.236, 0.146, 0], [0.465, 0.234, 0.13, -0.006], [0.505, 0.196, 0.114, -0.01], [0.55, 0.128, 0.1, -0.012], [0.59, 0.092, 0.088, -0.01]];
const spine = (x, y) => { const a = smoothstep(y, -0.1, 0.1), b = smoothstep(y, BEND - 0.12, BEND + 0.1); return [['hips', 1 - a], ['chest', a * (1 - b)], ['upper', b]]; };

// A hole ripped in cloth: dark inside, frayed edge bent outwards.
function rip(add, bone, weights, z, cx, cy, a, b, inside, edge) {
  add(oval(z, cx, cy, a, b, 0.003, inside), bone, weights);
  const n = q(15, 8);
  for (let i = 0; i < n; i++) {
    const t = (i / n) * Math.PI * 2 + 0.2, r = 1.02 + (i % 3) * 0.04, p = (k, l) => { const x = cx + Math.cos(t + l * 0.12) * a * k, y = cy + Math.sin(t + l * 0.12) * b * k; return V(x, y, z(x, y) + l * 0.012 + 0.002); };
    add(sweep([p(r + 0.16, 0), p(r, 0.6), p(0.72 - (i % 2) * 0.14, 1)], (u) => (Math.min(a, b) * 0.3) * (1 - u * 0.85), { sides: 4, flat: 0.22, normal: (_, o) => o.set(0, 0, 1), color: edge, kind: CLOTH }), bone, weights);
  }
}

function torso(add) {
  const z = surface(TORSO, 2.5), back = surface(TORSO, 2.5, -1), put = (g) => add(g, 'chest', spine);
  const jacket = (x, y, zz, c) => {
    c.copy(col.suit).lerp(col.suitDark, smoothstep(-zz, -0.05, 0.16) * 0.3);
    c.lerp(col.suitDark, 0.55 * smoothstep(y, -0.2, -0.212)); // turned hem
    c.lerp(col.soil, 0.5 * smoothstep(-y, 0.08, 0.24) + 0.25 * smoothstep(y, 0.47, 0.52) * (Math.sin(x * 31) * 0.5 + 0.5));
  };
  // Cut to the waist and fastened there: soft folds pull towards the button,
  // the skirt flares and its two fronts curve away from each other.
  const drape = (v) => {
    const a = Math.abs(v.x), front = smoothstep(v.z, 0.02, 0.1), pull = bell(a, v.y, 0.1, 0.09, 0.075, 0.1);
    const out = 0.0045 * Math.sin((v.y - 0.07) * 105 - a * 30) * pull * front // from the button
      + 0.0055 * Math.sin(v.y * 88 + a * 22) * bell(0, v.y, 0, 0.1, 1, 0.07) * (1 - front) // small of the back
      + 0.007 * Math.cos(Math.atan2(v.z, v.x) * 7) * smoothstep(-v.y, 0.04, 0.23); // skirt
    const r = Math.hypot(v.x, v.z) || 1; v.x *= 1 + out / r; v.z *= 1 + out / r;
    if (v.z > 0) v.y += 0.13 * Math.max(0, 1 - a / 0.12) ** 1.5 * smoothstep(-v.y, 0.1, 0.23);
  };
  put(loft(TORSO, jacket, CLOTH, { seg: 60, rows: 46, rag: 0.01, shape: drape }));
  const edge = (y) => lerp(0.004, 0.092, smoothstep(y, 0.085, 0.52));
  // Shirt front, with its button band
  put(cloth(z, 0.09, 0.56, (y) => -edge(y) - 0.004, (y) => edge(y) + 0.004, 0.005, (x, y, zz, c) => c.copy(col.shirt).lerp(col.shirtDark, 0.25 + 0.3 * smoothstep(Math.abs(x), 0.02, 0.09)).lerp(col.soil, 0.3 * smoothstep(-y, -0.22, -0.1)), FINE, { rows: 16 }));
  put(cloth(z, 0.1, 0.52, () => -0.014, () => 0.014, 0.0085, C.shirt, FINE, { rows: 12, cols: 2 }));
  // Edge of a piece of cloth: a thin rolled seam, so it has a thickness
  const roll = (pts, r, color = C.lapel) => put(sweep(curve(pts, 16), () => r, { sides: 6, flat: 0.7, color, kind: CLOTH }));
  for (const s of [-1, 1]) {
    const xs = (f, g) => (s > 0 ? [f, g] : [(y) => -g(y), (y) => -f(y)]), P = (x, y, up) => V(s * x, y, z(s * x, y) + up);
    const lapel = (x, y, zz, c) => c.copy(col.lapel).lerp(col.suitDark, 0.35 * smoothstep(Math.abs(x) - edge(y), 0.02, 0));
    // Notched lapel: rolls out of the button, widest below the notch
    const wide = (y) => edge(y) + lerp(0.003, 0.092, smoothstep(y, 0.075, 0.4) ** 0.85), NOTCH = 0.405;
    put(cloth(z, 0.085, NOTCH, ...xs(edge, wide), 0.017, lapel, CLOTH, { rows: 18, cols: 7, dome: 0.006 }));
    roll([0.085, 0.15, 0.22, 0.3, 0.36, NOTCH].map((y) => P(wide(y), y, 0.012)), 0.0045);
    roll([P(wide(NOTCH), NOTCH, 0.012), P(lerp(edge(NOTCH), wide(NOTCH), 0.45), NOTCH + 0.008, 0.02)], 0.0042);
    // Collar above it, running round the neck
    const over = (y) => edge(y) + lerp(0.062, 0.036, smoothstep(y, 0.43, 0.56));
    put(cloth(z, 0.424, 0.572, ...xs((y) => edge(y) - 0.006, over), 0.02, lapel, CLOTH, { rows: 10, cols: 6, dome: 0.005 }));
    roll([P(edge(0.424), 0.424, 0.019), P(over(0.424), 0.424, 0.013), P(over(0.45), 0.452, 0.013), P(over(0.5), 0.5, 0.013), P(over(0.56), 0.56, 0.012)], 0.0042);
    // Shadow the lapel throws on the jacket
    put(cloth(z, 0.1, NOTCH, ...xs((y) => wide(y) - 0.002, (y) => wide(y) + 0.008), 0.003, C.suitDark, CLOTH, { rows: 14, cols: 1 }));
    // Shirt collar: two sharp points folded down over the tie
    const inner = (y) => 0.006 + (0.575 - y) * 0.3, tipY = 0.462;
    put(cloth(z, tipY, 0.584, ...xs(inner, (y) => lerp(inner(tipY) + 0.004, 0.088, smoothstep(y, tipY - 0.02, 0.55))), 0.028, C.shirt, FINE, { rows: 8, cols: 5 }));
    // Pocket: welt, flap with a rolled edge
    const fx = [() => 0.098, (y) => 0.183];
    put(cloth(z, -0.052, 0.012, ...xs(...fx), 0.011, (x, y, zz, c) => c.copy(col.suit).lerp(col.lapel, 0.5), CLOTH, { rows: 3, cols: 6 }));
    roll([P(0.098, 0.008, 0.008), P(0.1, -0.045, 0.009), P(0.14, -0.054, 0.01), P(0.181, -0.045, 0.009), P(0.183, 0.008, 0.008)], 0.0036, C.suitDark);
    roll([P(0.094, 0.015, 0.006), P(0.14, 0.017, 0.007), P(0.187, 0.015, 0.006)], 0.0048);
    // Dart from under the chest to the pocket
    put(sweep(curve([P(0.118, 0.25, 0), P(0.112, 0.13, 0), P(0.12, 0.02, 0)], 8), (t) => 0.0022 * Math.sin(Math.PI * clamp(t, 0.08, 0.92)), { sides: 4, color: C.suitDark }));
  }
  // Where the fronts overlap, and two buttons sewn on with thread
  roll([V(0.004, 0.088), V(0.007, 0.02), V(0.012, -0.05), V(0.026, -0.11)].map((p) => p.setZ(z(p.x, p.y) + 0.003)), 0.0042, C.suitDark);
  for (const y of [0.068, -0.02]) {
    const bz = z(0.026, y);
    put(place(new THREE.CylinderGeometry(1, 1, 1, q(14, 7)), C.ink, PLAIN, 0.026, y, bz + 0.006, 0.0155, 0.007, 0.0155, Math.PI / 2));
    put(place(new THREE.TorusGeometry(1, 0.16, 5, q(14, 7)), C.shoe, PLAIN, 0.026, y, bz + 0.0095, 0.0125));
    for (const k of [-1, 1]) put(place(ball(5, 4), C.lapel, PLAIN, 0.026 + k * 0.0035, y, bz + 0.0105, 0.0022));
  }
  // Breast pocket with what was once a white handkerchief
  put(cloth(z, 0.292, 0.312, () => 0.128, () => 0.192, 0.009, C.lapel, CLOTH, { rows: 2, cols: 5, dome: 0.003 }));
  for (const [x, h, w] of [[0.145, 0.032, 0.014], [0.161, 0.042, 0.016], [0.177, 0.029, 0.013]]) put(cloth(z, 0.308, 0.308 + h, (y) => x - w * (1 - (y - 0.308) / h), (y) => x + w * (1 - (y - 0.308) / h), 0.008 + (x === 0.161 ? 0.003 : 0), (px, py, pz, c) => c.copy(col.shirt).lerp(col.soil, 0.25), FINE, { rows: 4, cols: 3 }));
  // Back: centre seam down to a vent, side seams, collar
  put(cloth(back, -0.21, 0.5, () => -0.0022, (y) => 0.0022 + 0.018 * smoothstep(-y, 0.05, 0.2), 0.004, C.suitDark, CLOTH, { rows: 18, cols: 1, side: -1 }));
  put(cloth(back, 0.5, 0.592, (y) => -lerp(0.15, 0.094, smoothstep(y, 0.5, 0.58)), (y) => lerp(0.15, 0.094, smoothstep(y, 0.5, 0.58)), 0.016, C.lapel, CLOTH, { rows: 6, cols: 12, side: -1, dome: 0.004 }));
  for (const s of [-1, 1]) put(sweep(curve([[0.185, 0.44], [0.16, 0.3], [0.128, 0.1], [0.14, -0.1], [0.15, -0.2]].map(([x, y]) => V(s * x, y, back(s * x, y) - 0.001)), 14), () => 0.0024, { sides: 4, color: C.suitDark }));
  // Ribs through a rip in his side
  rip(add, 'chest', spine, z, -0.165, 0.205, 0.04, 0.066, C.wound, C.suit);
  for (let i = 0; i < 4; i++) {
    const y = 0.16 + i * 0.03, w = 0.036 * Math.sqrt(1 - ((y - 0.205) / 0.07) ** 2);
    put(sweep(curve([-1, 0, 1].map((k) => V(-0.165 + k * w, y + k * 0.008, z(-0.165 + k * w, y) + 0.006 + 0.006 * (1 - k * k))), 7), () => 0.0078, { sides: 6, color: (t, j, c) => c.copy(col.bone).multiplyScalar(j < 3 ? 1 : 0.7) }));
  }
  add(loft([[0.5, 0.12, 0.104, -0.008], [0.56, 0.098, 0.099, -0.006], [0.604, 0.088, 0.094, -0.004]], C.shirt, FINE, { rows: 4, seg: 30, n: 2.1 }), 'chest', 'upper'); // collar stand
  // Seat of the trousers: runs into both legs, so the hips bend as one piece
  add(loft([[-0.2, 0.05, 0.05, -0.004], [-0.16, 0.115, 0.095, -0.006], [-0.08, 0.175, 0.126, -0.008], [0.02, 0.19, 0.13, -0.004], [0.1, 0.18, 0.12, 0]], worn(() => 0.12), CLOTH, { rows: 12, seg: 30 }), 'hips',
    (x, y) => { const l = 0.5 * (1 - smoothstep(y, -0.17, 0.0)) * smoothstep(Math.abs(x), 0.01, 0.12); return [['hips', 1 - l], [x < 0 ? 'thighL' : 'thighR', l]]; });

  // Tie: a proper knot between the collar points, the blade lies on the shirt
  // and slips behind the button
  const silk = (x, y, c) => c.set(Math.sin((x * 0.8 + y) * 190) > 0.55 ? C.tieDark : C.tie);
  add(loft([[-0.056, 0.016, 0.014, 0.026], [-0.032, 0.025, 0.019, 0.025], [0.0, 0.033, 0.022, 0.02], [0.018, 0.028, 0.016, 0.014]], (x, y, zz, c) => silk(x, y, c), FINE, { rows: 5, seg: 14, n: 2.6 }), 'tie');
  const drop = [V(0, -0.035, 0.03), V(0.001, -0.075, 0.037), V(0.002, -0.13, 0.042), V(0.004, -0.22, 0.044), V(0.003, -0.31, 0.034), V(0.002, -0.4, 0.024), V(0.001, -0.45, 0.02)];
  add(sweep(curve(drop, 18), (t) => lerp(0.016, 0.04, smoothstep(t, 0, 0.75)) * (t > 0.9 ? (1 - t) / 0.1 : 1), { sides: 8, flat: 0.17, normal: (_, o) => o.set(0, 0.1, 1), kind: FINE, color: (t, j, c) => silk([1, 0.7, 0, -0.7, -1, -0.7, 0, 0.7][j] * 0.035, -t * 0.4, c).lerp(col.soil, 0.25 * smoothstep(t, 0.6, 1)) }), 'tie');
}

// --- Limbs ------------------------------------------------------------------
const blend = (a, b, y0, r) => (x, y) => { const w = smoothstep(y, y0 - r, y0 + r); return [[a, w], [b, 1 - w]]; };
const worn = (dirt) => (x, y, z, c) => { c.copy(col.suit).lerp(col.suitDark, (z < -0.02 ? 0.35 : 0) + 0.12 * smoothstep(Math.sin(y * 62 + x * 25 + z * 18), 0.55, 1)); c.lerp(col.soil, dirt(y)); };

function hand(add, s, n) {
  const bone = 'hand' + n;
  const finger = (a, b, c, d, r) => {
    const path = curve([a, b, c, d], 9);
    add(sweep(path, (t) => r * (1.06 + 0.16 * Math.max(0, Math.sin(t * 9.4 + 0.3))) * (1 - 0.32 * t), { sides: q(7, 4), color: (t, j, k) => k.lerpColors(col.skin, col.skinDark, smoothstep(t, 0.45, 1) * 0.6), kind: SKIN }), bone);
    const dir = d.clone().sub(c).normalize(), e = d.clone();
    add(sweep([e.clone().addScaledVector(dir, -0.012), e.clone().addScaledVector(dir, 0.006), e.clone().addScaledVector(dir, 0.026)], (t) => r * 0.85 * (1 - t * 0.9), { sides: 5, flat: 0.6, color: C.nail }), bone); // claws
  };
  for (let f = 0; f < 4; f++) {
    const z = 0.037 - f * 0.0245, l = [0.092, 0.104, 0.098, 0.076][f], fan = (1.5 - f) * 0.2;
    const a = V(0, -0.072, z * 0.94), b = V(s * 0.006, -0.092 - l * 0.42, z + Math.sin(fan) * l * 0.45), c = b.clone().add(V(-s * 0.016, -l * 0.4, Math.sin(fan) * l * 0.3)), d = c.clone().add(V(-s * 0.034, -l * 0.28, 0));
    finger(a, b, c, d, 0.0118);
    if (Q === 1) add(sweep(curve([V(s * 0.02, 0.0, z * 0.5), V(s * 0.027, -0.05, z * 0.85), V(s * 0.012, -0.095, z)], 5), () => 0.0052, { sides: 5, color: C.skin, kind: SKIN }), bone); // tendons
  }
  finger(V(0, -0.008, 0.02), V(-s * 0.009, -0.045, 0.058), V(-s * 0.02, -0.078, 0.076), V(-s * 0.034, -0.104, 0.08), 0.0158);
  add(place(ball(12, 9), C.skin, SKIN, -s * 0.01, -0.034, 0.03, 0.019, 0.036, 0.022, 0.35), bone); // ball of the thumb
}

// Skin from inside the sleeve to the knuckles in one piece, so the wrist bends
// instead of hinging. Bare on his right side, worn to the bone.
function arm(add, s, n) {
  const up = 'arm' + n, low = 'fore' + n, hnd = 'hand' + n, torn = s < 0;
  const elbow = blend(up, low, -UPPER, 0.075), wrist = blend(low, hnd, -FORE, 0.04);
  const sleeve = worn((y) => 0.1 + 0.4 * bell(0, y, 0, -UPPER, 1, 0.07));
  // The sleeve starts inside the chest, rounds the shoulder and runs down the arm
  const cut = torn ? [[0, -0.36, 0, 0.051, 0.055], [0, -0.415, 0, 0.054, 0.058]] : [[0, -0.37, 0, 0.05, 0.054], [0, -0.45, 0, 0.046, 0.051], [0, -0.53, 0, 0.0455, 0.051]];
  add(limb([[-s * 0.15, -0.03, 0, 0.058, 0.08], [-s * 0.085, -0.016, 0, 0.064, 0.088], [-s * 0.028, -0.018, 0, 0.066, 0.086], [s * 0.01, -0.062, 0, 0.064, 0.078], [s * 0.01, -0.13, 0, 0.06, 0.07], [0.004 * s, -0.21, 0, 0.055, 0.062], [0, -UPPER, -0.002, 0.052, 0.058], ...cut], sleeve, CLOTH, {
    rows: 64, seg: 28, rag: torn ? 0.045 : 0.003,
    // Cloth gathers inside the elbow, twists down the arm and bunches a little at the cuff
    fold: (u, a) => 0.0052 * Math.sin(u * 9.5 + Math.cos(a) * 1.6) * bell(u, 0, 6.1, 0, 0.85, 1) * (0.55 + 0.45 * Math.sin(a)) + 0.003 * Math.sin(u * 5 + a * 2) * bell(u, 0, 4.2, 0, 0.9, 1) + (torn ? 0 : 0.0028 * Math.sin(u * 11 + a) * smoothstep(u, 7.6, 8.4)),
  }), up, (x, y, z, u) => {
    const a = smoothstep(u, 0.25, 2.5);
    return a < 1 ? [['upper', 1 - a], [up, a]] : elbow(x, y, z);
  });
  // Seam where the sleeve is set into the shoulder
  add(sweep(Array.from({ length: q(22, 9) + 1 }, (_, i, A = (i / q(22, 9)) * Math.PI * 2) => V(-s * (0.034 + 0.02 * Math.cos(A)), -0.018 + Math.cos(A) * 0.0655, Math.sin(A) * 0.088)), () => 0.0036, { sides: 5, color: C.suitDark, kind: CLOTH }), up, () => [['upper', 0.62], [up, 0.38]]);
  const gone = (y) => (torn ? bell(0, y, 0, -0.15, 1, 0.046) : 0);
  add(loft([[-0.374, 0.013, 0.036], [-0.362, 0.02, 0.046], [-0.335, 0.0245, 0.05], [-0.3, 0.0255, 0.045], [-0.272, 0.0245, 0.0345], [-0.25, 0.0255, 0.0325], [-0.2, 0.032, 0.037], [-0.12, 0.042, 0.046], [-0.05, 0.046, 0.05], [0.02, 0.043, 0.047], [0.06, 0.04, 0.043]], (x, y, z, c) => {
    c.copy(col.skin).lerp(col.skinDark, 0.35 * smoothstep(-z, -0.01, 0.04) + 0.25 * smoothstep(-y, 0.3, 0.37)).lerp(col.wound, smoothstep(-x, 0.012, 0.028) * gone(y));
  }, SKIN, {
    seg: 24, n: 2.15, levels: levels([-0.374, 3], [-0.35, 10], [-0.24, 8], [-0.1, 6], [0.06, 0]),
    shape: (v) => { v.x += 0.02 * smoothstep(-v.x, 0, 0.03) * gone(v.y); },
  }), low, (x, y, z) => (y > -0.1 ? blend(up, low, 0, 0.075)(x, y) : wrist(x, y)));
  if (torn) for (const z of [-0.012, 0.013]) add(sweep(curve([V(-0.02, -0.08, z), V(-0.0265, -0.15, z), V(-0.02, -0.22, z * 0.9)], 8), (t) => 0.0085 + 0.004 * (2 * t - 1) ** 4, { sides: 7, color: (t, j, c) => c.copy(col.bone).lerp(col.wound, 0.4 * (2 * t - 1) ** 4) }), low);
  else {
    add(loft([[-FORE - 0.004, 0.0385, 0.044], [-FORE + 0.04, 0.041, 0.046]], C.shirt, FINE, { rows: 1, seg: 20, rag: 0.002 }), low);
    for (let i = 0; i < 3; i++) add(place(ball(6, 5), C.ink, PLAIN, 0.0455, -FORE + 0.05 + i * 0.019, -0.014, 0.006), low);
  }
  hand(add, s, n);
}

function leg(add, s, n) {
  const up = 'thigh' + n, low = 'shin' + n, foot = 'foot' + n, bare = s > 0;
  const bend = blend(up, low, -THIGH, 0.085), end = bare ? -THIGH - 0.21 : -THIGH - SHIN + 0.03;
  // Cloth over the hip gives way between pelvis and thigh
  const knee = (x, y) => { const h = smoothstep(y, -0.13, 0.07); return h > 0 ? [['hips', h], [up, 1 - h]] : bend(x, y); };
  const muddy = worn((y) => 0.1 + 0.5 * smoothstep(-y, THIGH + 0.12, THIGH + SHIN - 0.02) + 0.4 * bell(0, y, 0, -THIGH, 1, 0.06));
  add(loft([[end, 0.067, 0.076, 0.002], [-THIGH - 0.2, 0.063, 0.074, -0.008], [-THIGH - 0.1, 0.066, 0.078, -0.01], [-THIGH, 0.063, 0.073, 0.002], [-0.3, 0.07, 0.08, 0.004], [-0.16, 0.084, 0.098, 0.002], [-0.04, 0.094, 0.114, -0.004], [0.04, 0.092, 0.12, -0.006], [0.1, 0.08, 0.11, -0.002]], (x, y, z, c) => { muddy(x, y, z, c); if (z > 0.05 && Math.abs(x) < 0.008 && y < -0.05) c.lerp(col.lapel, 0.75); }, CLOTH, {
    rows: 60, seg: 32, n: 2.2, rag: bare ? 0.085 : 0.006, shape: (v) => {
      if (v.z > 0) v.z += 0.007 * bell(v.x, v.y, 0, -THIGH, 0.045, 0.05);
      // Pressed crease front and back, folds behind the knee, a break over the shoe
      v.z += Math.sign(v.z) * 0.009 * bell(v.x, 0, 0, 0, 0.014, 1) * smoothstep(-v.y, 0.06, 0.2);
      const r = Math.hypot(v.x, v.z) || 1, out = 0.0048 * Math.sin(v.y * 130 + v.x * 22) * bell(0, v.y, 0, -THIGH - 0.03, 1, 0.075) * (v.z < 0 ? 1 : 0.45) + (bare ? 0 : 0.0065 * Math.sin(v.y * 120 + v.x * 14 + 1) * bell(0, v.y, 0, end + 0.05, 1, 0.055)) + 0.003 * Math.sin(v.y * 60 - v.x * 40) * bell(0, v.y, 0, -0.14, 1, 0.09);
      v.x *= 1 + out / r; v.z *= 1 + out / r;
    },
  }), up, knee);
  if (!bare) { // blown-out knee
    const front = (x) => 0.0815 * Math.sqrt(Math.max(0, 1 - (x / 0.075) ** 2));
    rip(add, up, knee, front, 0.004, -THIGH - 0.005, 0.03, 0.036, C.skinDark, C.suitDark);
    add(place(ball(12, 9), C.skin, SKIN, 0.004, -THIGH - 0.005, 0.068, 0.027, 0.031, 0.019), up, knee);
  }
  // Calf, ankle, heel and instep in one piece
  const ankle = blend(low, foot, -SHIN + 0.012, 0.04);
  add(loft([[-0.504, 0.04, 0.098, 0.036], [-0.492, 0.047, 0.108, 0.037], [-0.47, 0.0465, 0.101, 0.033], [-0.448, 0.041, 0.078, 0.016], [-0.424, 0.037, 0.055, 0.001], [-0.395, 0.0345, 0.044, -0.004], [-0.35, 0.0325, 0.0405, -0.003], [-0.27, 0.039, 0.047, -0.005], [-0.16, 0.052, 0.063, -0.012], [-0.07, 0.05, 0.06, -0.006], [0.02, 0.048, 0.055, 0]], (x, y, z, c) => {
    c.copy(col.skin).lerp(col.skinDark, (bare ? 0.1 : 0.8) + 0.2 * smoothstep(-z, -0.01, 0.05)).lerp(col.soil, 0.75 * smoothstep(-y, 0.455, 0.5));
  }, SKIN, {
    seg: 28, n: 2.2, levels: levels([-0.504, 2], [-0.49, 12], [-0.39, 5], [-0.27, 8], [0.02, 0]),
    // Ankle bones, the shin's edge, and a narrow heel under wide toes
    shape: (v) => {
      v.x += Math.sign(v.x) * 0.0065 * bell(v.y, v.z, -0.405, -0.004, 0.016, 0.018);
      if (v.z > 0) v.z += 0.005 * bell(v.x, 0, 0, 0, 0.013, 1) * smoothstep(v.y, -0.39, -0.3);
      const f = smoothstep(-v.y, 0.43, 0.47); v.x *= lerp(1, lerp(0.74, 1.08, smoothstep(v.z, -0.05, 0.09)), f);
    },
  }), low, ankle);
  if (bare) {
    add(sweep(curve([V(0.008, -0.19, 0.041), V(0.005, -0.25, 0.043), V(0.002, -0.31, 0.037)], 7), (t) => 0.011 * Math.sin(Math.PI * clamp(t, 0.12, 0.88)), { sides: 7, color: C.bone }), low); // shin bone
    for (let i = 0; i < 5; i++) { // lost a shoe: toes with claws
      const x = -0.036 + i * 0.0185, r = [0.0165, 0.0125, 0.012, 0.0112, 0.0102][i], z0 = [0.122, 0.126, 0.119, 0.109, 0.096][i], mid = V(x, -0.061, z0 + 0.012);
      add(sweep(curve([V(x * 0.9, -0.056, z0 - 0.05), mid, V(x, -0.07, z0 + 0.03)], 5), (t) => r * (1 - 0.3 * t * t), { sides: 7, color: C.skin, kind: SKIN }), foot);
      add(sweep([V(x, -0.064, z0 + 0.024), V(x, -0.072, z0 + 0.044)], (t) => r * 0.75 * (1 - t * 0.9), { sides: 5, color: C.nail }), foot);
    }
  } else {
    const leather = (x, y, z, c) => c.set(C.shoe).lerp(col.soil, 0.5 * smoothstep(-y, 0.03, 0.08) + 0.2 * smoothstep(Math.sin(z * 90 + x * 40), 0.5, 1));
    add(loft([[-0.078, 0.056, 0.126, 0.044], [-0.05, 0.06, 0.128, 0.044], [-0.02, 0.054, 0.094, 0.018], [0.01, 0.047, 0.063, 0.001], [0.04, 0.045, 0.056, -0.004]], leather, PLAIN, { rows: 14, seg: 28, n: 2.3, shape: (v) => { v.x *= lerp(0.86, 1.04, smoothstep(v.z, -0.06, 0.08)); } }), foot);
    add(loft([[-0.088, 0.061, 0.133, 0.044], [-0.068, 0.061, 0.133, 0.044]], '#050908', PLAIN, { rows: 1, seg: 28, n: 2.3, shape: (v) => { v.x *= lerp(0.86, 1.04, smoothstep(v.z, -0.06, 0.08)); } }), foot);
    for (let i = 0; i < 3; i++) add(sweep([V(-0.028, -0.013 - i * 0.009, 0.066 + i * 0.02), V(0, -0.003 - i * 0.009, 0.072 + i * 0.02), V(0.028, -0.013 - i * 0.009, 0.066 + i * 0.02)], () => 0.0042, { sides: 4, color: C.shirtDark }), foot); // laces
  }
}

// --- Assembly ---------------------------------------------------------------
function geometry(detail) {
  Q = detail;
  const rest = skeleton(), parts = [];
  // frame: the bone a piece is modelled around. follow: which bones move it, a
  // name or (x, y, z) => [[bone, weight], …], defaulting to the frame itself.
  const add = (g, frame, follow = frame) => {
    const p = g.attributes.position, idx = new Uint16Array(p.count * 4), w = new Float32Array(p.count * 4);
    for (let i = 0; i < p.count; i++) {
      const list = typeof follow === 'string' ? [[follow, 1]] : follow(p.getX(i), p.getY(i), p.getZ(i), g.userData.along?.[i]);
      list.forEach(([b, v], k) => { idx[i * 4 + k] = INDEX[b]; w[i * 4 + k] = v; });
    }
    g.setAttribute('skinIndex', new THREE.BufferAttribute(idx, 4));
    g.setAttribute('skinWeight', new THREE.BufferAttribute(w, 4));
    g.deleteAttribute('uv'); g.userData = {};
    g.applyMatrix4(rest[INDEX[frame]].matrixWorld);
    parts.push(g);
  };
  torso(add); head(add); mouth(add, false); mouth(add, true);
  for (const [n, s] of [['L', -1], ['R', 1]]) { arm(add, s, n); leg(add, s, n); }
  Q = 1;
  return mergeGeometries(parts);
}

function material() {
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, emissive: '#ffffff', emissiveIntensity: 0.2 });
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uNoise: uniforms.uNoise, uBeat: uniforms.uBeat, uPulse: { value: PULSE } });
    s.vertexShader = 'attribute float kind; varying float vKind; varying vec3 vRest;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvKind = kind; vRest = position;');
    s.fragmentShader = 'varying float vKind; varying vec3 vRest; uniform float uBeat; uniform vec3 uPulse;\n' + NOISE + s.fragmentShader
      .replace('void main() {', BUMP + '\nvoid main() {')
      .replace('#include <color_fragment>', /* glsl */ `
        #include <color_fragment>
        float isSkin = step(.5, vKind) * step(vKind, 1.5), isCloth = step(1.5, vKind) * step(vKind, 2.5), isGlow = step(3.5, vKind);
        float nearby = smoothstep(15., 5., vViewPosition.z); // fine detail only where it can be seen
        float blotch = fbm(vRest * 26.), fine = fbm(vRest * 95.);
        float vr = abs(vnoise(vRest * 21. + fbm2(vRest * 40.) * 1.2) - .5);
        float vein = smoothstep(.026, .006, vr) * smoothstep(.52, .66, vnoise(vRest * 11. + 9.)) * isSkin;
        float pore = 0.;
        if (isSkin > .5) {
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.2, .29, .13), smoothstep(.57, .74, blotch) * .42); // rot
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.07, .075, .14), smoothstep(.4, .26, blotch) * .4); // bruises
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.03, .05, .13), vein * .5);
          diffuseColor.rgb *= .95 + fine * .18;
          pore = blotch * .006 + fine * .0016 * nearby + vein * .003;
        } else if (isCloth > .5) {
          float weave = sin((vRest.x + vRest.y) * 900.) * sin((vRest.z - vRest.y) * 900.);
          float folds = fbm2(vRest * vec3(17., 6., 17.));
          float coarse = 1. - .75 * step(2.2, vKind);
          diffuseColor.rgb *= mix(1., .74 + folds * .52, coarse) + weave * .08 * nearby;
          // Grave dirt: caked below the knees, only dusted above
          float low = smoothstep(1.15, .25, vRest.y);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.085, .06, .05), smoothstep(.56, .74, blotch) * mix(.16, .7, low) * mix(.6, 1., coarse));
          pore = folds * .01 * coarse + fine * .0014 * nearby;
        }`)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n if (pore != 0.) normal = bumpNormal(normal, pore);')
      .replace('#include <emissivemap_fragment>', /* glsl */ `
        #include <emissivemap_fragment>
        totalEmissiveRadiance *= diffuseColor.rgb;
        float edge = pow(1. - clamp(dot(normal, normalize(vViewPosition)), 0., 1.), 3.);
        totalEmissiveRadiance += (diffuseColor.rgb * .7 + vec3(.04, .06, .13) * (1. - .75 * step(2.5, vKind))) * edge * .7;
        totalEmissiveRadiance += uPulse * vein * (.12 + uBeat * .55); // the chain is what keeps him moving
        totalEmissiveRadiance += vColor.rgb * isGlow * (1.3 + uBeat * 1.6);`);
  };
  return mat;
}

let kit = null; // shared by every Benny
export const NEAR = 2, MIDDLE = 1, FAR = 0;
const parts = () => {
  if (kit) return kit;
  const middle = geometry(0.42);
  return (kit = { mat: material(), detail: [coarsen(middle, 0.04), middle, geometry(1)], bounds: new THREE.Sphere(V(0, 1.4, 0), 3.6) });
};

// --- Rig --------------------------------------------------------------------
// Value at k along [[k, value], …], easing in and out of every pose.
const keys = (k, list) => {
  let i = 1;
  while (i < list.length - 1 && k > list[i][0]) i++;
  const [a, x] = list[i - 1], [b, y] = list[i];
  return lerp(x, y, smoothstep(k, a, b));
};
// How far in front of the hole he lands, in body units
export const OUT = 0.72;

export function createBenny() {
  const K = parts(), root = new THREE.Group(), rig = new THREE.Group(), bones = skeleton();
  const mesh = new THREE.SkinnedMesh(K.detail[NEAR], K.mat);
  mesh.bind(new THREE.Skeleton(bones), new THREE.Matrix4());
  mesh.boundingSphere = K.bounds.clone();
  mesh.castShadow = mesh.receiveShadow = true;
  rig.add(bones[0]);
  root.add(rig, mesh);
  const B = Object.fromEntries(bones.map((b) => [b.name, b]));
  const arms = [['L', -1], ['R', 1]].map(([n, s]) => ({ s, up: B['arm' + n], low: B['fore' + n], hand: B['hand' + n] }));
  const legs = [['L', -1], ['R', 1]].map(([n, s]) => ({ s, up: B['thigh' + n], low: B['shin' + n], foot: B['foot' + n] }));

  let phase = Math.random() * 6, run = 0, swing = 0, swingV = 0;
  const gait = Math.random() * 6; // no two stagger alike
  const now = { lean: 0, reach: 0 };

  // Put a hand or a foot at a point (in the rig's space) and let the elbow or
  // knee find its place, on the side `pole` points to. w: how firmly.
  const M = new THREE.Matrix4(), N = new THREE.Matrix4(), T = V(), D = V(), P = V(), U = V(), Z = V(), X = V(), E = V();
  const qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), qc = new THREE.Quaternion();
  const reachFor = (up, low, L1, L2, x, y, z, px, py, pz, w, knee) => {
    if (w <= 0) return;
    up.parent.updateWorldMatrix(true, false);
    N.copy(up.parent.matrixWorld).invert().multiply(rig.matrixWorld);
    D.set(x, y, z).applyMatrix4(N).sub(up.position);
    const d = clamp(D.length(), Math.abs(L1 - L2) + 0.12, L1 + L2 - 0.004);
    D.normalize();
    P.set(px, py, pz).transformDirection(N);
    P.addScaledVector(D, -P.dot(D)).normalize();
    const c = clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1), bend = Math.PI - Math.acos(clamp((L1 * L1 + L2 * L2 - d * d) / (2 * L1 * L2), -1, 1));
    U.copy(D).multiplyScalar(-c).addScaledVector(P, -Math.sqrt(1 - c * c)); // the bone's +Y, back towards its root
    Z.copy(P).multiplyScalar(knee ? 1 : -1); Z.addScaledVector(U, -Z.dot(U)).normalize();
    X.crossVectors(U, Z);
    qa.setFromRotationMatrix(M.makeBasis(X, U, Z));
    up.quaternion.slerp(qa, w);
    qb.setFromAxisAngle(E.set(1, 0, 0), knee ? bend : -bend);
    low.quaternion.slerp(qb, w);
  };
  // Turn a hand palm down with the fingers pointing ahead, whatever the arm does
  const flat = (a, w, curl = 0) => {
    if (w <= 0) return;
    a.low.updateWorldMatrix(true, false);
    a.low.matrixWorld.decompose(T, qa, X); rig.matrixWorld.decompose(T, qb, X);
    M.makeBasis(X.set(0, a.s, 0), U.set(0, 0, -1), Z.set(-a.s, 0, 0));
    qc.setFromRotationMatrix(M).premultiply(qb).premultiply(qa.invert());
    qa.setFromAxisAngle(E.set(0, 0, 1), -a.s * curl);
    a.hand.quaternion.slerp(qc.multiply(qa), w);
  };
  // Poses melt into each other whenever he starts doing something else
  const joints = bones.filter((b) => !['pout', 'scream', 'tie'].includes(b.name));
  const from = { mode: 'off', t: 1, q: joints.map(() => new THREE.Quaternion()), p: V() };
  return {
    root, rig, mesh,
    lunge: 0, // 1 while he throws himself at Pip
    reset() { this.lunge = 0; run = 0; now.lean = now.reach = 0; from.mode = 'off'; from.t = 1; },
    detail(level) { const g = K.detail[level]; if (mesh.geometry !== g) mesh.geometry = g; },
    // mode: 'climb' (k 0..1), 'run', 'gloat', 'tired', 'sink' (k 0..1)
    update(dt, mode, k, speed, time) {
      if (mode !== from.mode) {
        if (from.mode !== 'off') { joints.forEach((b, i) => from.q[i].copy(b.quaternion)); from.p.copy(B.hips.position); if (from.mode === 'climb') from.p.z -= OUT; from.t = 0; }
        from.mode = mode;
      }
      const running = mode === 'run', fast = smoothstep(speed, 4.8, 8.2);
      run = damp(run, running ? 1 : 0, 9, dt);
      phase += dt * lerp(2.1 + speed * 0.95, 3.2 + speed * 0.92, fast) * run;
      const sw = Math.sin(phase), hop = Math.abs(Math.cos(phase)), slow = (1 - fast) * run;
      const loud = (running && (fast > 0.5 || Math.sin(time * 1.3 + gait) > -0.2)) || mode === 'tired' || (mode === 'climb' && k > 0.3);
      B.pout.scale.setScalar(loud ? 1e-4 : 1); B.scream.scale.setScalar(loud ? 1 : 1e-4);

      rig.position.y = 0; rig.rotation.set(0, 0, 0);
      B.hips.position.set(sw * 0.045 * slow, HIP + run * (hop * lerp(0.025, 0.07, fast) - 0.05), 0);
      B.hips.rotation.set(0, sw * 0.16 * run, sw * 0.07 * slow);
      legs.forEach((l, i) => {
        // Slow ones drag the barefoot leg behind them
        const p = phase + i * Math.PI, f = Math.sin(p), drag = i ? slow : 0;
        l.up.rotation.set((-f * lerp(0.52, 0.95, fast) - 0.18) * run * (1 - drag * 0.45) + drag * 0.22, l.s * 0.12 * slow + drag * 0.3, l.s * 0.03);
        l.low.rotation.x = (0.28 + Math.max(0, Math.cos(p + 0.5)) * lerp(0.75, 1.45, fast)) * run * (1 - drag * 0.6);
        l.foot.rotation.x = run * (0.12 - Math.max(0, Math.cos(p + 0.9)) * -0.35 + f * 0.2) + drag * 0.3;
      });
      now.lean = damp(now.lean, (lerp(0.16, 0.3, fast) + 0.3 * this.lunge) * run, 9, dt);
      now.reach = damp(now.reach, run, 7, dt);
      const loll = Math.sin(time * 1.7 + gait);
      B.chest.rotation.set(now.lean * 0.6, -sw * 0.2 * run, sw * lerp(0.1, 0.04, fast) * run);
      B.upper.rotation.set(now.lean * 0.9 + 0.1, -sw * 0.08 * run, loll * 0.05 * slow);
      B.neck.rotation.set(-now.lean * 1.15 - 0.08, sw * 0.1 * run, loll * 0.12 * slow);
      B.skull.rotation.set(0, loll * 0.1 * slow, lerp(0.06, Math.sin(gait) * 0.3, slow) + (running ? Math.sin(phase * 0.5) * 0.06 : 0));
      arms.forEach((a, i) => { // both hands grabbing at Pip
        const f = Math.sin(phase + i * Math.PI), paw = Math.sin(time * 3.1 + i * 2 + gait);
        a.up.rotation.set(lerp(0.05, lerp(-1.42 + paw * 0.12 - i * 0.14, -1.2 + f * 0.5, fast), now.reach), 0, a.s * lerp(0.1, lerp(0.03, 0.2, fast), now.reach));
        a.low.rotation.set(lerp(-0.18, lerp(-0.22 + paw * 0.12, -0.55 + f * 0.25, fast), now.reach), 0, 0);
        a.hand.rotation.set(lerp(0.05, lerp(0.35 + paw * 0.3, -0.2 + f * 0.3, fast), now.reach), 0, 0);
      });

      if (mode === 'climb') {
        // Hands burst through, slap down on the edge, one hard push brings his
        // chest over it, a foot follows, and he comes up already grabbing.
        const work = smoothstep(k, 0.3, 0.38) * (1 - smoothstep(k, 0.8, 0.92)), strain = Math.sin(time * 33 + gait) * 0.01 * work;
        const y = keys(k, [[0, -1.6], [0.12, -0.98], [0.23, -0.84], [0.31, -0.92], [0.49, -0.3], [0.55, -0.34], [0.72, 0.2], [0.78, 0.22], [1, 0.84]]);
        const z = keys(k, [[0, 0], [0.24, 0.1], [0.5, 0.1], [0.74, 0.28], [1, OUT]]);
        const pitch = keys(k, [[0, 0], [0.31, 0.12], [0.49, 0.36], [0.72, 1.02], [0.79, 1.0], [1, 0.2]]);
        const sway = keys(k, [[0, -0.5], [0.14, -0.7], [0.25, 0.6], [0.36, 0], [0.5, 0.12], [0.7, -0.45], [0.84, 0.25], [1, 0]]);
        B.hips.position.set(sway * 0.09, y + strain, z);
        B.hips.rotation.set(pitch, sway * 0.3, 0);
        B.chest.rotation.set(keys(k, [[0, 0.1], [0.5, 0.08], [0.75, 0.1], [1, 0.18]]), 0, -sway * 0.4);
        B.upper.rotation.set(keys(k, [[0, 0.12], [0.4, 0.2], [0.72, 0.05], [1, 0.36]]), 0, -sway * 0.45);
        // Eyes on Pip as soon as they are above the soil
        B.neck.rotation.set(keys(k, [[0, 0.5], [0.2, 0.4], [0.31, -0.2], [0.5, -0.4], [0.74, -0.7], [1, -0.42]]), 0, sway * 0.35);
        B.skull.rotation.set(keys(k, [[0, 0.35], [0.2, 0.3], [0.31, -0.05], [0.5, -0.12], [0.74, -0.42], [1, 0]]), 0, sway * 0.5 + strain * 4);
        // [k, x, y, z] of each hand
        const path = [
          [[0, 0.2, -0.75, 0.15], [0.13, 0.23, 0.2, 0.2], [0.21, 0.26, 0.44, 0.34], [0.28, 0.37, 0.14, 0.6], [0.5, 0.37, 0.13, 0.6], [0.56, 0.4, 0.32, 0.72], [0.62, 0.39, 0.13, 0.8], [0.84, 0.36, 0.13, 0.82], [1, 0.2, 1.5, 1.36]],
          [[0, 0.2, -0.5, 0.15], [0.08, 0.22, 0.35, 0.2], [0.14, 0.25, 0.46, 0.34], [0.2, 0.37, 0.14, 0.6], [0.6, 0.37, 0.13, 0.62], [0.66, 0.4, 0.3, 0.76], [0.71, 0.38, 0.13, 0.82], [0.77, 0.36, 0.14, 0.82], [0.94, 0.2, 1.42, 1.36], [1, 0.18, 1.5, 1.38]],
        ];
        arms.forEach((a, i) => {
          const h = path[i], at = (c) => keys(k, h.map((e) => [e[0], e[c]])), hy = at(2), let0 = i ? 0.77 : 0.84;
          const down = smoothstep(k, i ? 0.13 : 0.21, i ? 0.2 : 0.28) * (1 - smoothstep(k, let0, let0 + 0.08));
          if (down < 1) a.hand.rotation.set(k < 0.3 ? Math.sin(time * 19 + i * 2) * 0.4 : 0.1, 0, a.s * 0.2);
          reachFor(a.up, a.low, UPPER, FORE, a.s * at(1), hy, at(3), a.s * 0.95, lerp(0.35, -0.5, smoothstep(k, 0.85, 1)), -0.55, 1, false);
          flat(a, down, 0.35 + 0.45 * smoothstep(hy, 0.14, 0.3));
        });
        // Right foot up on to the edge, push, and the left one swings through
        const tread = [
          [[0, 0.1, -2, 0], [0.74, 0.11, -0.45, 0.02], [0.85, 0.15, 0.36, 0.34], [1, 0.1, 0.16, 0.46]],
          [[0, 0.1, -2, 0], [0.5, 0.1, -0.9, 0.05], [0.6, 0.24, -0.1, 0.3], [0.67, 0.26, 0.32, 0.6], [0.74, 0.2, 0.15, 0.74], [1, 0.12, 0.1, 0.9]],
        ];
        legs.forEach((l, i) => {
          const h = tread[i], at = (c) => keys(k, h.map((e) => [e[0], e[c]])), m = smoothstep(k, i ? 0.52 : 0.76, i ? 0.66 : 0.9), kick = Math.sin(k * 40 + i * Math.PI) * work;
          l.up.rotation.set(-0.3 - 0.35 * kick, 0, l.s * 0.08); l.low.rotation.set(0.5 + 0.4 * kick, 0, 0); l.foot.rotation.set(0.6, 0, 0);
          reachFor(l.up, l.low, THIGH, SHIN, l.s * at(1), at(2), at(3), l.s * 0.35 * (1 - smoothstep(k, 0.8, 1)), 0.15, 0.8, m, true);
          l.low.updateWorldMatrix(true, false);
          l.low.matrixWorld.decompose(T, qa, X); rig.matrixWorld.decompose(T, qb, X);
          qc.setFromAxisAngle(E.set(1, 0, 0), i ? 0.1 : 0.55).premultiply(qb).premultiply(qa.invert());
          l.foot.quaternion.slerp(qc, m);
        });
      } else if (mode === 'gloat') {
        // Straightens what is left of his tie over the fresh grave
        const t = smoothstep(k, 0, 0.5), fix = Math.sin(time * 5) * 0.05;
        arms[1].up.rotation.set(-0.62 * t, 0, -0.1 * t); arms[1].low.rotation.set((-2.0 + fix) * t, 0, -0.55 * t); arms[1].hand.rotation.set(0.3 * t, 0, 0);
        arms[0].up.rotation.set(0.1 * t, 0, -0.16 * t); arms[0].low.rotation.set(-0.3 * t, 0, 0); arms[0].hand.rotation.set(Math.sin(time * 9) * 0.06, 0, 0);
        B.neck.rotation.set(0.3 * t, Math.sin(time * 0.9) * 0.14, 0);
        B.skull.rotation.set(0, 0, 0.16 * t);
        B.hips.rotation.y = 0.12 * t;
      } else if (mode === 'tired' || mode === 'sink') {
        // Out of breath, hands on knees, then the ground takes him back
        const t = mode === 'sink' ? 1 : smoothstep(k, 0, 0.3), puff = Math.sin(time * 8) * 0.05;
        B.chest.rotation.x = (0.42 + puff) * t; B.upper.rotation.x = 0.1 + 0.32 * t; B.neck.rotation.x = (-0.4 - puff) * t;
        arms.forEach((a) => { a.up.rotation.set(-0.95 * t, 0, a.s * 0.18); a.low.rotation.x = -0.2 * t; a.hand.rotation.x = 0; });
        legs.forEach((l) => { l.up.rotation.x = -0.4 * t; l.low.rotation.x = 0.7 * t; l.foot.rotation.x = -0.3 * t; });
        B.hips.position.y = HIP - 0.05 * t;
        if (mode === 'sink') { rig.position.y = -2.6 * k * k * rig.scale.y; arms.forEach((a) => { a.up.rotation.x = lerp(-0.95, -2.9, smoothstep(k, 0.1, 0.5)); a.hand.rotation.x = Math.sin(time * 14) * 0.4; }); }
      }
      if (from.t < 1) {
        from.t = Math.min(1, from.t + dt / 0.22);
        const w = smoothstep(from.t, 0, 1);
        joints.forEach((b, i) => { qa.copy(b.quaternion); b.quaternion.copy(from.q[i]).slerp(qa, w); });
        P.copy(B.hips.position); B.hips.position.lerpVectors(from.p, P, w);
      }
      // The tie hangs straight down whatever he does, and swings
      const prone = smoothstep(B.hips.rotation.x, 0.5, 1.1), tilt = (B.hips.rotation.x + B.chest.rotation.x + B.upper.rotation.x) * (1 - prone) + 0.15 * prone, d = Math.min(dt, 0.04);
      swingV += (-swing * 60 - swingV * 5 + (running ? Math.sin(phase * 2) * 16 * (0.5 + fast) : 0)) * d;
      swing += swingV * d;
      B.tie.rotation.set(-Math.max(0, tilt) - Math.abs(swing) * 0.6, 0, swing * 0.5 - B.chest.rotation.z);
    },
  };
}
export const BENNY_HEIGHT = 2.05;
