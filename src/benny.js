// Benny from QUNT: teal skin, thick brows, pink lips, no nose, a full head of
// hair and a dark green suit. Built from code, about 2.05 units tall at scale 1.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng } from './sphere.js';

const C = {
  skin: '#4fb08a', skinDark: '#34806a', hair: '#48484e', hairLight: '#68686f', hairDark: '#28282c', brow: '#2c2c30',
  lip: '#f07f86', lipDark: '#c9565f', mouth: '#2a0f14', eye: '#f4f8f5', ink: '#071410',
  suit: '#1b5040', suitDark: '#0e3026', lapel: '#23614d', shirt: '#dcefea', tie: '#d22a1f', tieDark: '#9c1a13',
  shoe: '#10201b', soil: '#4b3a34',
};
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const { lerp, clamp, smoothstep, damp } = THREE.MathUtils;

// --- Geometry helpers -------------------------------------------------------
// A body made of stacked rounded-box sections: [y, halfWidth, halfDepth, zOffset].
const at = (secs, y) => {
  let i = 0;
  while (i < secs.length - 2 && y > secs[i + 1][0]) i++;
  const a = secs[i], b = secs[i + 1], p = secs[Math.max(0, i - 1)], n = secs[Math.min(secs.length - 1, i + 2)];
  const t = clamp((y - a[0]) / (b[0] - a[0]), 0, 1), h = b[0] - a[0];
  return [1, 2, 3].map((k) => { // monotone-ish cubic through the sections
    const g = (u) => u[k] ?? 0, m0 = ((g(b) - g(p)) / (b[0] - p[0])) * h * 0.8, m1 = ((g(n) - g(a)) / (n[0] - a[0])) * h * 0.8;
    const t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * g(a) + (t3 - 2 * t2 + t) * m0 + (-2 * t3 + 3 * t2) * g(b) + (t3 - t2) * m1;
  });
};
const tint = (g, color) => { // color: css colour or (x, y, z, Color) => void
  const p = g.attributes.position, a = new Float32Array(p.count * 3), c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    if (typeof color === 'function') color(p.getX(i), p.getY(i), p.getZ(i), c); else c.set(color);
    c.toArray(a, i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return g;
};
function loft(secs, color, { seg = 22, n = 2.5, rows = 18 } = {}) {
  const pos = [], idx = [], y0 = secs[0][0], y1 = secs[secs.length - 1][0];
  const pw = (v) => Math.sign(v) * Math.abs(v) ** (2 / n);
  for (let r = 0; r <= rows; r++) {
    const y = lerp(y0, y1, r / rows), [w, d, cz] = at(secs, y);
    for (let i = 0; i < seg; i++) { const a = (i / seg) * Math.PI * 2; pos.push(pw(Math.cos(a)) * Math.max(w, 0.001), y, cz + pw(Math.sin(a)) * Math.max(d, 0.001)); }
  }
  for (let r = 0; r < rows; r++) for (let i = 0; i < seg; i++) {
    const a = r * seg + i, b = r * seg + ((i + 1) % seg);
    idx.push(a, a + seg, b, b, a + seg, b + seg);
  }
  const lo = pos.length / 3, top = rows * seg;
  pos.push(0, y0, at(secs, y0)[2], 0, y1, at(secs, y1)[2]);
  for (let i = 0; i < seg; i++) { const j = (i + 1) % seg; idx.push(lo, i, j, lo + 1, top + j, top + i); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return tint(g, color);
}
// A piece of cloth or skin lying on the front (or back) of a loft.
const surface = (secs, n, side = 1) => (x, y) => {
  const [w, d, cz] = at(secs, y);
  return cz + side * d * (1 - Math.min(0.999, Math.abs(x / w)) ** n) ** (1 / n);
};
function cloth(z, y0, y1, xl, xr, lift, color, { rows = 12, cols = 8, side = 1 } = {}) {
  const pos = [], idx = [];
  for (let r = 0; r <= rows; r++) for (let c = 0; c <= cols; c++) {
    const v = r / rows, u = c / cols, y = lerp(y0, y1, v), x = lerp(xl(y), xr(y), u);
    pos.push(x, y, z(x, y) + side * lift * (0.3 + 0.7 * Math.min(1, u * 5, (1 - u) * 5)));
    if (r < rows && c < cols) {
      const a = r * (cols + 1) + c, b = a + 1, e = a + cols + 1, f = e + 1;
      if (side > 0) idx.push(a, b, e, b, f, e); else idx.push(a, e, b, b, e, f);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return tint(g, color);
}
const oval = (z, cx, cy, a, b, lift, color, from = -1) => {
  const w = (y) => a * Math.sqrt(Math.max(0, 1 - ((y - cy) / b) ** 2));
  return cloth(z, cy + b * from * 0.999, cy + b * 0.999, (y) => cx - w(y), (y) => cx + w(y), lift, color, { rows: 10, cols: 10 });
};
const place = (g, color, x = 0, y = 0, z = 0, sx = 1, sy = sx, sz = sx, rx = 0, ry = 0, rz = 0) => {
  g.applyMatrix4(new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), V(sx, sy, sz)));
  return tint(g, color);
};
const ball = (w = 12, h = 9) => new THREE.SphereGeometry(1, w, h);
const tube = (pts, r, color, closed = false, seg = 24) => tint(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, closed), seg, r, 8, closed), color);
const join = (parts) => mergeGeometries(parts.map((g) => {
  const o = g.index ? g.toNonIndexed() : g;
  for (const k of Object.keys(o.attributes)) if (!['position', 'normal', 'color'].includes(k)) o.deleteAttribute(k);
  return o;
}));

// --- Parts ------------------------------------------------------------------
const HEAD = [[-0.238, 0.052, 0.05, 0.05], [-0.222, 0.092, 0.095, 0.035], [-0.17, 0.133, 0.146, 0.016], [-0.1, 0.148, 0.16, 0.006], [-0.03, 0.152, 0.166, 0], [0.06, 0.158, 0.17, -0.004], [0.15, 0.154, 0.165, -0.008], [0.21, 0.118, 0.125, -0.01], [0.236, 0.05, 0.055, -0.01]];
const HEAD_Y = 0.3; // centre of the head above the neck joint
// Torso: origin at the hip joint, hem hangs a little below it
const TORSO = [[-0.16, 0.222, 0.15, 0], [-0.06, 0.214, 0.146, 0], [0.12, 0.188, 0.126, 0.002], [0.3, 0.222, 0.145, 0.004], [0.42, 0.25, 0.145, -0.002], [0.5, 0.235, 0.122, -0.01], [0.55, 0.15, 0.098, -0.012], [0.585, 0.082, 0.078, -0.008]];

function torso() {
  const z = surface(TORSO, 2.5), back = surface(TORSO, 2.5, -1), P = [];
  const worn = (base) => (x, y, zz, c) => { // a little graveyard soil on shoulders and hem
    const s = Math.sin(x * 31 + zz * 17) * Math.sin(y * 23 + x * 9);
    c.set(base).lerp(new THREE.Color(C.suitDark), smoothstep(-zz, -0.05, 0.16) * 0.45 + (s > 0.45 ? 0.25 : 0));
    if (s > 0.6 && (y > 0.46 || y < -0.08)) c.lerp(new THREE.Color(C.soil), 0.55);
  };
  P.push(loft(TORSO, worn(C.suit), { seg: 32, rows: 26 }));
  // Shirt in the V of the jacket, tie, collar
  const edge = (y) => lerp(0.012, 0.094, smoothstep(y, 0.13, 0.5));
  P.push(cloth(z, 0.13, 0.555, (y) => -edge(y), edge, 0.006, C.shirt, { rows: 18 }));
  const tie = (y) => (y < 0.2 ? lerp(0.002, 0.038, smoothstep(y, 0.135, 0.2)) : lerp(0.038, 0.019, smoothstep(y, 0.2, 0.5)));
  P.push(cloth(z, 0.137, 0.5, (y) => -tie(y), tie, 0.022, (x, y, zz, c) => c.set(x < -0.012 ? C.tieDark : C.tie), { rows: 20 }));
  P.push(place(ball(), C.tie, 0, 0.512, z(0, 0.512) + 0.014, 0.032, 0.028, 0.02));
  for (const s of [-1, 1]) {
    const xs = (f, g) => (s > 0 ? [f, g] : [(y) => -g(y), (y) => -f(y)]);
    // Lapel with its notch
    const outer = (y) => edge(y) + (y > 0.43 ? lerp(0.05, 0.03, smoothstep(y, 0.43, 0.56)) : lerp(0.004, 0.084, smoothstep(y, 0.12, 0.42)));
    P.push(cloth(z, 0.12, 0.425, ...xs(edge, outer), 0.02, C.lapel, { rows: 16 }));
    P.push(cloth(z, 0.437, 0.57, ...xs(edge, outer), 0.022, C.lapel, { rows: 8 }));
    P.push(cloth(z, 0.12, 0.425, ...xs((y) => outer(y) - 0.001, (y) => outer(y) + 0.005), 0.009, C.ink, { rows: 16, cols: 1 }));
    // Shirt collar wings
    P.push(cloth(z, 0.475, 0.575, ...xs((y) => 0.012 + (0.575 - y) * 0.1, (y) => lerp(0.052, 0.078, smoothstep(y, 0.475, 0.57))), 0.03, '#eef8f5', { rows: 6, cols: 5 }));
    // Pocket flap and jacket creases
    P.push(cloth(z, -0.025, 0.018, ...xs(() => 0.105, () => 0.185), 0.012, C.lapel, { rows: 2, cols: 4 }));
    P.push(cloth(z, -0.031, -0.025, ...xs(() => 0.105, () => 0.185), 0.006, C.ink, { rows: 1, cols: 4 }));
    for (const [y, x0, x1] of [[0.1, 0.03, 0.1], [0.065, 0.045, 0.085], [0.2, 0.13, 0.17]]) P.push(cloth((x, yy) => z(x, yy), y, y + 0.006, ...xs(() => x0, () => x1), 0.004, C.ink, { rows: 1, cols: 4 }));
  }
  P.push(cloth(z, -0.16, 0.12, () => -0.004, (y) => 0.004 + (y < 0.02 ? (0.02 - y) * 0.2 : 0), 0.005, C.ink, { rows: 8, cols: 2 }));
  for (const y of [0.1, 0.02]) P.push(place(ball(8, 6), C.ink, 0.022, y, z(0.022, y) + 0.006, 0.013, 0.013, 0.007));
  P.push(cloth(back, -0.155, 0.46, () => -0.003, () => 0.003, 0.004, C.ink, { rows: 12, cols: 1, side: -1 })); // back seam
  P.push(loft([[0.53, 0.082, 0.084, -0.004], [0.6, 0.074, 0.075, 0.002]], C.shirt, { rows: 2 })); // collar stand
  return join(P);
}

function hairGeometry(rand) {
  const P = [], cap = [[-0.11, 0.1, 0.08, -0.095], [-0.02, 0.15, 0.115, -0.07], [0.07, 0.171, 0.16, -0.03], [0.15, 0.176, 0.182, -0.008], [0.215, 0.156, 0.165, -0.006], [0.265, 0.09, 0.1, -0.005], [0.275, 0.03, 0.03, -0.005]];
  P.push(loft(cap, C.hairDark, { rows: 14 }));
  // One chunky lock, bent along its length
  const lock = (pos, dir, out, len, wide, bend, curl = 0) => {
    const g = new THREE.ConeGeometry(1, 1, 5, 4, true).translate(0, 0.5, 0), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const t = p.getY(i), swell = 1 + Math.sin(Math.min(1, t * 1.15) * Math.PI) * 0.9; // fat middle, quick point
      p.setXYZ(i, p.getX(i) * wide * swell + curl * len * t * t, t * len * (1 - 0.18 * t), p.getZ(i) * wide * 0.62 * swell + bend * len * t * t);
    }
    const y = dir.clone().normalize(), x = new THREE.Vector3().crossVectors(y, out).normalize(), zz = new THREE.Vector3().crossVectors(x, y);
    const root = new THREE.Color(C.hairDark), tip = new THREE.Color(rand() < 0.5 ? C.hairLight : C.hair), k = 0.85 + rand() * 0.3;
    tint(g, (a, t, b, c) => c.lerpColors(root, tip, smoothstep(t / len, 0.05, 0.75)).multiplyScalar(k));
    g.applyMatrix4(new THREE.Matrix4().makeBasis(x, y, zz).setPosition(pos));
    g.computeVertexNormals();
    P.push(g);
  };
  const N = 170;
  for (let i = 0; i < N; i++) {
    const y = 1 - (i / N) * 1.35, r = Math.sqrt(Math.max(0, 1 - y * y)), a = i * 2.39996;
    const o = V(Math.cos(a) * r, y, Math.sin(a) * r);
    if (o.z > 0.28 && y < 0.42) continue; // the face
    if (Math.abs(o.x) > 0.75 && y < 0.02 && o.z > -0.35) continue; // around the ears
    const high = smoothstep(y, 0.05, 0.6);
    const pos = V(o.x * 0.165, 0.095 + o.y * 0.17 + high * (0.03 + Math.max(0, o.z) * 0.035), -0.012 + o.z * 0.172);
    const swirl = V(Math.sin(a * 3 + y * 5), 0, Math.cos(a * 2.3)).multiplyScalar(0.8);
    const dir = o.clone().multiplyScalar(lerp(0.3, 0.42, high)).add(V(0.2, lerp(-0.8, 0.62, high), lerp(-0.12, 0.45, high))).add(swirl.multiplyScalar(high));
    lock(pos, dir, o, lerp(0.085, 0.135, high) * (0.85 + rand() * 0.35), lerp(0.021, 0.034, high), -0.55 - rand() * 0.35, (rand() - 0.5) * 1.3);
  }
  // Ragged fringe over the forehead
  for (let row = 0; row < 2; row++) for (let i = 0; i < 11; i++) {
    const x = lerp(-0.15, 0.15, i / 10) + (rand() - 0.5) * 0.012, zf = surface(HEAD, 2.7)(clamp(x, -0.14, 0.14), 0.14);
    lock(V(x, 0.205 + row * 0.03, zf + 0.004 + row * 0.018), V(x * 1.5 + (rand() - 0.5) * 0.5, -1, 0.28), V(x, 0.2, 1), (row ? 0.105 : 0.108) + rand() * 0.026, 0.023, -0.3, (rand() - 0.5) * 0.9);
  }
  return P;
}

function head() {
  const z = surface(HEAD, 2.7), P = [], rand = rng(77);
  const light = new THREE.Color(C.skin), dark = new THREE.Color(C.skinDark);
  P.push(loft(HEAD, (x, y, zz, c) => c.lerpColors(dark, light, clamp(smoothstep(y, -0.26, -0.12) * 0.6 + 0.4, 0, 1) * smoothstep(zz, -0.2, 0.02)), { seg: 30, rows: 24, n: 2.7 }));
  for (const s of [-1, 1]) {
    // Ears
    P.push(place(ball(), C.skin, s * 0.163, -0.01, -0.02, 0.024, 0.05, 0.034, 0, s * 0.35, 0));
    P.push(place(ball(8, 6), C.skinDark, s * 0.178, -0.008, -0.01, 0.012, 0.03, 0.018, 0, s * 0.35, 0));
    // Sleepy eyes: white, dark iris, glint, heavy lid
    const ex = s * 0.069, ey = 0.018;
    P.push(oval(z, ex, ey, 0.051, 0.036, 0.003, C.ink));
    P.push(oval(z, ex, ey - 0.001, 0.046, 0.031, 0.007, C.eye));
    P.push(oval(z, ex - s * 0.004, ey, 0.022, 0.026, 0.011, '#0b0d0c'));
    P.push(oval(z, ex - s * 0.004 + 0.006, ey - 0.002, 0.007, 0.008, 0.015, '#ffffff'));
    P.push(oval(z, ex, ey, 0.052, 0.037, 0.018, C.skinDark, 0.32));
    P.push(cloth(z, ey + 0.0085, ey + 0.0135, () => ex - 0.05, () => ex + 0.05, 0.02, C.ink, { rows: 1 }));
    // Wide, flat brows, slightly angry
    const by = 0.078;
    P.push(cloth((x, y) => z(x, y), by - 0.021, by + 0.021, () => Math.min(s * 0.014, s * 0.132), () => Math.max(s * 0.014, s * 0.132), 0.024, C.brow, { rows: 5, cols: 10 }).applyMatrix4(new THREE.Matrix4().makeTranslation(s * 0.072, by, 0).multiply(new THREE.Matrix4().makeRotationZ(s * 0.1)).multiply(new THREE.Matrix4().makeTranslation(-s * 0.072, -by, 0))));
  }
  P.push(...hairGeometry(rand));
  P.push(loft([[-0.36, 0.074, 0.074, -0.012], [-0.2, 0.074, 0.076, -0.012], [-0.14, 0.07, 0.07, -0.01]], C.skinDark, { rows: 3 })); // neck
  return join(P);
}
// Two mouths: a pout for strolling out of graves, a scream for the chase.
function mouth(open) {
  const z = surface(HEAD, 2.7), P = [], cy = open ? -0.128 : -0.115, a = open ? 0.05 : 0.058, b = open ? 0.062 : 0.014;
  P.push(oval(z, 0, cy, a, b + 0.006, 0.008, C.mouth));
  const pts = [];
  for (let i = 0; i < 18; i++) {
    const t = (i / 18) * Math.PI * 2, x = Math.cos(t) * a * (open ? 1 - 0.2 * Math.sin(t) + 0.1 * Math.sin(t * 3) : 1), y = cy + Math.sin(t) * b * (1 + 0.14 * Math.sin(t * 2 + 0.5));
    pts.push(V(x, y, z(x, y) + 0.01));
  }
  P.push(tube(pts, open ? 0.0165 : 0.0185, C.lip, true, 30));
  if (open) P.push(place(ball(), C.lipDark, 0, cy - 0.036, z(0, cy - 0.036) + 0.006, 0.034, 0.02, 0.008));
  else P.push(tube([-1, -0.5, 0, 0.5, 1].map((t) => V(t * 0.05, cy + 0.004 - t * t * 0.004, z(t * 0.05, cy) + 0.026)), 0.0032, C.ink, false, 8));
  return join(P);
}

const UPPER = 0.29, FORE = 0.25, THIGH = 0.4, SHIN = 0.42, HIP = 0.9;
const sleeve = (x, y, z, c) => { c.set(C.suit); if (z < -0.02) c.lerp(new THREE.Color(C.suitDark), 0.5); if (Math.sin(y * 140 + x * 40) > 0.93) c.set(C.suitDark); };
const upperArm = () => join([loft([[-UPPER - 0.03, 0.05, 0.052], [-0.2, 0.06, 0.062], [-0.06, 0.073, 0.076], [0.02, 0.07, 0.074], [0.055, 0.035, 0.04]], sleeve, { rows: 12, seg: 16 })]);
function foreArm(s) {
  const P = [loft([[-FORE + 0.01, 0.047, 0.05], [-0.12, 0.054, 0.056], [0, 0.056, 0.058], [0.045, 0.03, 0.03]], sleeve, { rows: 10, seg: 16 })];
  P.push(loft([[-FORE - 0.022, 0.042, 0.044], [-FORE + 0.02, 0.043, 0.046]], '#eef8f5', { rows: 1, seg: 16 }));
  for (let i = 0; i < 3; i++) P.push(place(ball(6, 5), C.ink, s * 0.046, -FORE + 0.035 + i * 0.024, -0.014, 0.008));
  // Hand, fingers spread and hooked
  const y = -FORE - 0.02;
  P.push(loft([[y - 0.1, 0.026, 0.046], [y - 0.05, 0.028, 0.048], [y + 0.015, 0.024, 0.032]], C.skin, { rows: 5, seg: 14 }));
  for (let f = 0; f < 4; f++) {
    const zz = 0.036 - f * 0.024, l = [0.07, 0.08, 0.076, 0.058][f], fan = (1.5 - f) * 0.16;
    const a = V(0, y - 0.095, zz), b = a.clone().add(V(-s * 0.012, -l * 0.6, Math.sin(fan) * l * 0.6)), c = b.clone().add(V(-s * 0.034, -l * 0.5, Math.sin(fan) * l * 0.3));
    P.push(tube([a, b, c], 0.0125, C.skin, false, 8), place(ball(6, 5), C.skin, c.x, c.y, c.z, 0.0125));
  }
  P.push(tube([V(0, y - 0.03, 0.035), V(-s * 0.012, y - 0.065, 0.074), V(-s * 0.024, y - 0.1, 0.084)], 0.0145, C.skin, false, 8), place(ball(6, 5), C.skin, -s * 0.024, y - 0.1, 0.084, 0.0145));
  return join(P);
}
const trouser = (x, y, z, c) => { c.set(C.suit).multiplyScalar(0.82); if (z < -0.02) c.lerp(new THREE.Color(C.suitDark), 0.5); if (z > 0.045 && Math.abs(x) < 0.012) c.set(C.lapel); };
const thigh = () => join([loft([[-THIGH - 0.03, 0.066, 0.072], [-0.2, 0.08, 0.09], [0, 0.098, 0.108], [0.08, 0.085, 0.1]], trouser, { rows: 12, seg: 18 })]);
function shin() {
  const soiled = (x, y, z, c) => { trouser(x, y, z, c); c.lerp(new THREE.Color(C.soil), smoothstep(-y, 0.2, 0.4) * 0.45 + (z > 0.03 && y > -0.07 ? 0.35 : 0)); };
  const P = [loft([[-SHIN + 0.045, 0.073, 0.083], [-0.2, 0.063, 0.071], [0, 0.066, 0.073], [0.05, 0.045, 0.05]], soiled, { rows: 12, seg: 18 })];
  P.push(loft([[-SHIN - 0.01, 0.044, 0.05], [-SHIN + 0.06, 0.044, 0.05]], '#eef8f5', { rows: 1, seg: 12 })); // white socks
  P.push(loft([[-SHIN - 0.078, 0.062, 0.128, 0.052], [-SHIN - 0.05, 0.066, 0.132, 0.052], [-SHIN - 0.015, 0.054, 0.09, 0.02], [-SHIN + 0.012, 0.046, 0.054, 0]], C.shoe, { rows: 8, seg: 18, n: 2.3 }));
  P.push(loft([[-SHIN - 0.085, 0.066, 0.135, 0.052], [-SHIN - 0.068, 0.066, 0.135, 0.052]], '#050908', { rows: 1, seg: 18, n: 2.3 }));
  return join(P);
}

let kit = null; // shared by every Benny
function parts() {
  if (kit) return kit;
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, emissive: '#ffffff', emissiveIntensity: 0.2 });
  mat.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', /* glsl */ `
      #include <emissivemap_fragment>
      totalEmissiveRadiance *= vColor.rgb;
      float edge = pow(1. - clamp(dot(normal, normalize(vViewPosition)), 0., 1.), 3.);
      totalEmissiveRadiance += (vColor.rgb * .5 + vec3(.05, .13, .12)) * edge * .75;`);
  };
  kit = {
    mat, torso: torso(), head: head(), pout: mouth(false), scream: mouth(true), upper: upperArm(), fore: [foreArm(-1), foreArm(1)], thigh: thigh(), shin: shin(),
    crotch: join([loft([[-0.1, 0.13, 0.1], [0, 0.185, 0.125], [0.06, 0.18, 0.12]], trouser, { rows: 4 })]),
  };
  return kit;
}

// --- Rig --------------------------------------------------------------------
export function createBenny() {
  const K = parts(), root = new THREE.Group(), rig = new THREE.Group();
  root.add(rig);
  const joint = (parent, x, y, z, geo) => {
    const g = new THREE.Group();
    g.position.set(x, y, z); parent.add(g);
    if (geo) { const m = new THREE.Mesh(geo, K.mat); m.castShadow = true; m.receiveShadow = true; g.add(m); }
    return g;
  };
  const hips = joint(rig, 0, HIP, 0, K.crotch);
  const chest = joint(hips, 0, 0, 0, K.torso);
  const neck = joint(chest, 0, 0.58, -0.004, null);
  neck.scale.setScalar(1.16); // a touch of caricature
  const skull = joint(neck, 0, HEAD_Y - 0.02, 0, K.head);
  const pout = new THREE.Mesh(K.pout, K.mat), scream = new THREE.Mesh(K.scream, K.mat);
  skull.add(pout, scream);
  const arms = [-1, 1].map((s, i) => { const up = joint(chest, s * 0.262, 0.455, -0.005, K.upper); return { s, up, low: joint(up, 0, -UPPER, 0, K.fore[i]) }; });
  const legs = [-1, 1].map((s) => { const up = joint(hips, s * 0.095, -0.015, 0, K.thigh); return { s, up, low: joint(up, 0, -THIGH, 0, K.shin) }; });

  let phase = Math.random() * 6, run = 0;
  const now = { lean: 0, reach: 0, tilt: 0 };
  return {
    root, rig,
    reset() { run = 0; now.lean = now.reach = now.tilt = 0; },
    // mode: 'climb' (k 0..1), 'run', 'gloat', 'tired', 'sink' (k 0..1)
    update(dt, mode, k, speed, time) {
      const running = mode === 'run';
      run = damp(run, running ? 1 : 0, 9, dt);
      phase += dt * (3.2 + speed * 0.92) * run;
      const sw = Math.sin(phase), hop = Math.abs(Math.cos(phase));
      const loud = running || mode === 'tired' || (mode === 'climb' && k > 0.35 && k < 0.8);
      pout.visible = !loud; scream.visible = loud;
      scream.scale.y = 1; skull.rotation.z = now.tilt;

      rig.position.y = 0; rig.rotation.set(0, 0, 0);
      hips.position.set(0, HIP + run * (hop * 0.07 - 0.05), 0);
      hips.rotation.set(0, sw * 0.16 * run, 0);
      legs.forEach((l, i) => {
        const p = phase + i * Math.PI, f = Math.sin(p);
        l.up.rotation.set(-f * 0.95 * run - 0.18 * run, 0, l.s * 0.03);
        l.low.rotation.x = (0.35 + Math.max(0, Math.cos(p + 0.5)) * 1.45) * run;
      });
      const want = { lean: 0.3 * run, reach: run, tilt: running ? Math.sin(phase * 0.5) * 0.1 : 0 };
      for (const key in want) now[key] = damp(now[key], want[key], 9, dt);
      chest.rotation.set(now.lean, -sw * 0.24 * run, sw * 0.05 * run);
      neck.rotation.set(-now.lean * 0.85, sw * 0.1 * run, 0);
      arms.forEach((a, i) => { // one hand pumping, both grabbing at him
        const f = Math.sin(phase + i * Math.PI);
        a.up.rotation.set(lerp(0.05, -1.15 + f * 0.5, now.reach), 0, a.s * lerp(0.1, 0.2, now.reach));
        a.low.rotation.set(lerp(-0.18, -0.55 + f * 0.25, now.reach), 0, 0);
      });

      if (mode === 'climb') {
        // A hand breaks the soil, then he hauls himself out and shakes it off.
        const rise = smoothstep(k, 0.3, 0.86), heave = Math.sin(k * 26) * (1 - k) * 0.12;
        rig.position.y = lerp(-2.42, 0, rise) + smoothstep(k, 0, 0.16) * 0.42 * (1 - rise);
        rig.rotation.set(Math.sin(rise * Math.PI) * 0.3, heave, heave * 0.5);
        const high = 1 - smoothstep(k, 0.24, 0.5), press = Math.sin(clamp((k - 0.24) / 0.5, 0, 1) * Math.PI);
        arms.forEach((a, i) => {
          const lag = i ? smoothstep(k, 0.08, 0.24) : 1;
          a.up.rotation.set(-2.95 * high * lag - 0.35 * press, 0, a.s * (0.1 + press * 0.75));
          a.low.rotation.set(-0.25 * high + Math.sin(time * 15 + i * 2) * 0.22 * high - press * 0.5, 0, 0);
        });
        legs.forEach((l, i) => { const step = Math.sin(clamp((k - 0.55) / 0.35, 0, 1) * Math.PI) * (i ? 1 : 0.35); l.up.rotation.x = -step * 1.5; l.low.rotation.x = step * 1.7; });
        neck.rotation.set(-0.3 * press + 0.25 * high, Math.sin(k * 34) * smoothstep(k, 0.8, 0.9) * 0.35, 0);
      } else if (mode === 'gloat') {
        // Straightens his tie over the fresh grave
        const t = smoothstep(k, 0, 0.5), fix = Math.sin(time * 5) * 0.05;
        arms[1].up.rotation.set(-0.62 * t, 0, -0.1 * t); arms[1].low.rotation.set((-2.0 + fix) * t, 0, -0.55 * t);
        arms[0].up.rotation.set(0.35 * t, 0, -0.42 * t); arms[0].low.rotation.set(-0.75 * t, 0, 0.6 * t);
        neck.rotation.set(0.3 * t, Math.sin(time * 0.9) * 0.14, 0.12 * t);
        chest.rotation.set(-0.05 * t, 0, 0); hips.rotation.y = 0.12 * t;
      } else if (mode === 'tired' || mode === 'sink') {
        // Out of breath, hands on knees, then the ground takes him back
        const t = mode === 'sink' ? 1 : smoothstep(k, 0, 0.3), puff = Math.sin(time * 8) * 0.05;
        chest.rotation.x = (0.72 + puff) * t; neck.rotation.x = (-0.35 - puff) * t;
        arms.forEach((a) => { a.up.rotation.set(-0.95 * t, 0, a.s * 0.18); a.low.rotation.x = -0.2 * t; });
        legs.forEach((l) => { l.up.rotation.x = -0.4 * t; l.low.rotation.x = 0.7 * t; });
        hips.position.y = HIP - 0.05 * t;
        if (mode === 'sink') { rig.position.y = -2.5 * k * k; arms.forEach((a) => { a.up.rotation.x = lerp(-0.95, -2.9, smoothstep(k, 0.1, 0.5)); }); }
      }
    },
  };
}
export const BENNY_HEIGHT = 2.05;
