// XIII, the bandit: a stitched grey hood with rabbit ears pulled down to his
// chest, a grin painted across it, a blue egg of a body, and a cold flame that
// has outlived him burning between the ears.
import * as THREE from 'three';
import {
  Q, q, V, PLAIN, SKIN, CLOTH, FINE, GLOW, UPPER, FORE, THIGH, SHIN, blend, spine, palette, bell,
  at, loft, limb, surface, cloth, oval, place, ball, tube, sweep, curve, rip, stitches,
} from './zombie.js';

const { lerp, clamp, smoothstep } = THREE.MathUtils;
const C = {
  hood: '#56565c', hoodDark: '#2b2933', skin: '#1a7fd6', skinDark: '#0c4687', wound: '#3d1228', bone: '#d9d2b4', nail: '#2b2b26', ink: '#0a0a0e',
  suit: '#28282a', suitDark: '#121214', glove: '#ecebe2', gloveDark: '#a5a3ad', boot: '#80564f', bootDark: '#4f3136', sole: '#2a2023', soil: '#4b3a34', gold: '#d8ab52', eye: '#f3f4ee', tooth: '#d8cf9f',
};
const col = palette(C);

const HOOD = [[-0.48, 0.206, 0.184, -0.006], [-0.44, 0.226, 0.2, -0.006], [-0.35, 0.22, 0.19, -0.004], [-0.2, 0.224, 0.2, 0], [0, 0.228, 0.2, 0], [0.1, 0.213, 0.188, -0.004], [0.18, 0.17, 0.15, -0.008], [0.236, 0.1, 0.09, -0.01], [0.262, 0.03, 0.028, -0.01]];
const ROUND = 2.15, HOLE = { y: 0.03, a: 0.176, b: 0.094 };
const bare = surface(HOOD, ROUND), inHole = (x, y) => (Math.abs(x / HOLE.a) ** 2.5 + Math.abs((y - HOLE.y) / HOLE.b) ** 2.5) ** 0.4;
const face = (x, y) => bare(x, y) - 0.012 * (1 - smoothstep(inHole(x, y), 0.8, 1.12));
const follow = (x, y) => { const low = 1 - smoothstep(y, -0.42, -0.28), high = smoothstep(y, -0.3, -0.12); return [['upper', low], ['neck', Math.max(0, 1 - low - high)], ['skull', high]]; };

function head(add) {
  add(loft(HOOD, (x, y, z, c) => {
    c.copy(col.hood).lerp(col.hoodDark, 0.65 * smoothstep(x * 0.7 - z * 0.5, 0.06, 0.2) + 0.5 * smoothstep(-y, 0.3, 0.46));
    c.lerp(col.soil, 0.3 * smoothstep(Math.sin(x * 17 + y * 29 + z * 13), 0.75, 1));
  }, CLOTH, {
    seg: 64, rows: 60, n: ROUND, shape: (v) => {
      if (v.z > 0.02) v.z += (face(v.x, v.y) - bare(v.x, v.y)) * smoothstep(v.z, 0.02, 0.08);
      const r = Math.hypot(v.x, v.z) || 1, out = 0.011 * Math.sin(v.y * 62 + v.x * 13 + v.z * 9) * bell(0, v.y, 0, -0.39, 1, 0.07); // the hood bunches up on his shoulders
      v.x *= 1 + out / r; v.z *= 1 + out / r;
    },
  }), 'skull', follow);
  const hem = [];
  for (let i = 0; i < 28; i++) { const a = (i / 28) * Math.PI * 2; hem.push(V(Math.cos(a) * 0.212, -0.478 - 0.03 * Math.max(0, Math.sin(a)) + 0.007 * Math.sin(a * 5), -0.004 + Math.sin(a) * 0.19)); }
  add(tube(hem, 0.018, C.hoodDark, CLOTH, true, 60), 'skull', follow);

  // The eye hole, cut by hand and sewn round
  const { y: hy, a, b } = HOLE, z = (x, y) => face(x, y) + 0.003, edge = (t, k = 1) => { const p = (u) => Math.sign(u) * Math.abs(u) ** 0.8, x = p(Math.cos(t)) * a * k, y = hy + p(Math.sin(t)) * b * k; return V(x, y, bare(x, y) - 0.012 * (1 - smoothstep(k, 0.8, 1.12)) + 0.006); };
  const wide = (y) => a * Math.max(0, 1 - Math.abs((y - hy) / b) ** 2.5) ** 0.4;
  add(cloth(z, hy - b * 0.998, hy + b * 0.998, (y) => -wide(y), wide, 0.004, (x, y, zz, c) => c.copy(col.skin).lerp(col.skinDark, 0.8 * smoothstep(inHole(x, y), 0.6, 1)), SKIN, { rows: 14, cols: 16, dome: 0.004 }), 'skull');
  const rim = [];
  for (let i = 0; i < 28; i++) rim.push(edge((i / 28) * Math.PI * 2));
  add(tube(rim, 0.0085, C.hoodDark, CLOTH, true, 64), 'skull');
  if (Q > 0.3) for (let i = 0; i < 16; i++) { const t = ((i + 0.5) / 16) * Math.PI * 2, pts = [edge(t, 0.93), edge(t, 1.02), edge(t + 0.02, 1.17)]; pts[1].z += 0.008; add(sweep(curve(pts, 5), () => 0.0034, { sides: 5, color: C.ink }), 'skull'); }

  for (const s of [-1, 1]) {
    const x = s * 0.096, y = hy + 0.002, lit = s > 0;
    add(oval(z, x, y, 0.0585, 0.0765, 0.006, C.ink), 'skull');
    add(oval(z, x, y, 0.052, 0.07, 0.009, lit ? '#c3d3ee' : C.eye, PLAIN, { dome: 0.013 }), 'skull');
    const px = x - s * 0.004;
    if (lit) { add(oval(z, px, y, 0.031, 0.041, 0.0215, '#5b4dff', GLOW, { dome: 0.002 }), 'skull'); add(oval(z, px, y, 0.0155, 0.022, 0.025, '#cfcaff', GLOW), 'skull'); } else {
      add(oval(z, px, y, 0.03, 0.04, 0.0215, C.ink, PLAIN, { dome: 0.002 }), 'skull');
      add(oval(z, px + 0.01, y + 0.015, 0.007, 0.0085, 0.0245, '#ffffff'), 'skull');
    }
    // Wide awake as long as he is calm; lids come down in a scowl when he is after you
    const A = 0.0595, B = 0.0775, w = (yy) => A * Math.sqrt(Math.max(0, 1 - ((yy - y) / B) ** 2)), line = (yy) => x + (s * (yy - y - 0.022)) / 0.55;
    add(cloth(z, y - 0.012, y + B * 0.998, (yy) => (s > 0 ? x - w(yy) : clamp(line(yy), x - w(yy), x + w(yy))), (yy) => (s > 0 ? clamp(line(yy), x - w(yy), x + w(yy)) : x + w(yy)), 0.022, (a1, b1, c1, c) => c.copy(col.skin).lerp(col.skinDark, 0.35), SKIN, { rows: 12, cols: 8, dome: 0.006 }), 'skull', 'scream');
    add(sweep(curve([-1, 0, 1].map((u) => { const xx = x + u * 0.054, yy = y + 0.022 + s * u * 0.054 * 0.55; return V(xx, yy, z(xx, yy) + 0.028); }), 8), () => 0.0052, { sides: 6, color: C.ink }), 'skull', 'scream');
    add(sweep(curve([-1, 0, 1].map((u) => { const xx = x + u * 0.04, yy = y - 0.085 + u * u * 0.014; return V(xx, yy, z(xx, yy) + 0.003); }), 7), (t) => 0.0032 * Math.sin(Math.PI * clamp(t, 0.06, 0.94)), { sides: 4, color: C.skinDark }), 'skull');

    // Little horns, long ears
    add(sweep(curve([V(s * 0.1, 0.185, 0.07), V(s * 0.112, 0.222, 0.088), V(s * 0.102, 0.258, 0.09)], 7), (t) => 0.026 * (1 - t) ** 0.8 + 0.002, { sides: q(9, 5), color: C.ink, kind: FINE }), 'skull');
    const bone = s < 0 ? 'earL' : 'earR', chewed = s < 0, secs = [[-0.07, 0.052, 0.04], [0.04, 0.054, 0.038], [0.16, 0.073, 0.044], [0.27, 0.083, 0.045], [0.34, 0.072, 0.038], ...(chewed ? [[0.355, 0.066, 0.034]] : [[0.385, 0.045, 0.026], [0.402, 0.012, 0.01]])];
    add(loft(secs, (xx, yy, zz, c) => c.copy(col.hood).lerp(col.hoodDark, 0.6 * smoothstep(xx, 0.01, 0.07) + 0.3 * smoothstep(-zz, 0, 0.03)), CLOTH, { seg: 30, rows: 26, n: 2.1, shape: (v) => { if (chewed && v.y > 0.335) v.y -= 0.045 * Math.abs(Math.sin(v.x * 48 + 0.6)); v.x += s * 0.05 * smoothstep(v.y, 0, 0.36); } }), bone, (xx, yy) => { const t = smoothstep(yy, -0.03, 0.12); return [['skull', 1 - t], [bone, t]]; });
    const zz = (xx, yy) => surface(secs, 2.1)(xx - s * 0.05 * smoothstep(yy, 0, 0.36), yy);
    if (chewed) stitches(add, bone, zz, [[-0.02, 0.2], [-0.045, 0.245], [-0.05, 0.29]], 4, 0.017);
    else { const ringAt = []; for (let i = 0; i < 12; i++) { const t = (i / 12) * Math.PI * 2; ringAt.push(V(0.1 + Math.cos(t) * 0.034, 0.185 + Math.sin(t) * 0.016, Math.sin(t) * 0.036)); } add(tube(ringAt, 0.0075, C.gold, PLAIN, true, 24), bone); }
  }
  // The grin, scratched on in white
  const paint = (pts, w) => add(sweep(curve(pts.map(([x, y]) => V(x, y, bare(x, y) + 0.004)), pts.length > 2 ? 18 : 8), () => w, { sides: 6, flat: 0.5, normal: (_, o) => o.set(0, 0, 1), color: C.glove }), 'skull', follow);
  paint([[-0.186, -0.096], [-0.12, -0.15], [0, -0.176], [0.12, -0.15], [0.186, -0.096]], 0.0056);
  const zig = [[-0.166, -0.189], [-0.095, -0.112], [-0.064, -0.229], [0, -0.122], [0.066, -0.229], [0.1, -0.112], [0.166, -0.182]];
  zig.slice(1).forEach((p, i) => paint([zig[i], p], 0.005));
  // Worn through on one cheek: these teeth are his own
  const put = (g) => add(g, 'skull', follow);
  rip(put, 'skull', null, bare, -0.1, -0.3, 0.052, 0.036, C.wound, C.hood);
  for (const k of [-1, 1]) for (let i = 0; i < 4; i++) { const x = -0.1 + (i - 1.5) * 0.021, y = -0.3 + k * 0.0125; put(place(ball(7, 6), C.tooth, PLAIN, x, y, bare(x, y) + 0.008, 0.0095, 0.0125, 0.007, 0, 0, (i % 2 - 0.5) * 0.2)); }
  stitches((g) => put(g), 'skull', bare, [[0.14, -0.36], [0.13, -0.31], [0.145, -0.26]], 5, 0.02);

  // Flame: built at its own root, so it can flicker and stream
  const tongue = (pts, r, color, n = 10) => add(sweep(curve(pts, 14), (t) => r * (t < 0.3 ? Math.sin(((0.12 + t) / 0.42) * (Math.PI / 2)) : (1 - (t - 0.3) / 0.7) ** 0.85), { sides: q(n, 6), flat: 0.7, normal: (_, o) => o.set(0, 0, 1), color, kind: GLOW }), 'knot');
  tongue([V(0, -0.045, 0), V(0.004, 0.02, 0), V(-0.018, 0.09, -0.005), V(0.02, 0.16, -0.01), V(-0.004, 0.235, -0.02)], 0.05, (t, j, c) => c.set('#0a5cff').lerp(new THREE.Color('#1fa8ff'), 0.6 * (1 - t)));
  tongue([V(0.02, -0.02, 0.012), V(0.044, 0.04, 0.012), V(0.034, 0.1, 0)], 0.022, '#128cff', 7);
  tongue([V(0, -0.036, 0.024), V(0.002, 0.01, 0.028), V(-0.008, 0.065, 0.02)], 0.029, '#8fe9ff', 8);
  add(place(ball(6, 5), '#1a7dff', GLOW, 0.03, 0.235, -0.02, 0.009, 0.014, 0.009), 'knot');
}

const BODY = [[-0.262, 0.05, 0.045], [-0.24, 0.125, 0.11], [-0.17, 0.218, 0.188], [-0.05, 0.28, 0.235], [0.08, 0.298, 0.246], [0.22, 0.286, 0.232], [0.36, 0.256, 0.205], [0.48, 0.2, 0.165], [0.56, 0.12, 0.1]];
function body(add) {
  const z = surface(BODY, 2.1), put = (g) => add(g, 'chest', spine);
  put(loft(BODY, (x, y, zz, c) => c.copy(col.skin).lerp(col.skinDark, 0.75 * smoothstep(x * 0.6 - y * 0.5 - zz * 0.4, 0.06, 0.24) + 0.5 * smoothstep(y, 0.3, 0.4)), SKIN, { seg: 56, rows: 46, n: 2.1 }));
  rip(put, null, null, z, 0.12, 0.1, 0.07, 0.085, C.wound, C.skinDark);
  for (let i = 0; i < 4; i++) { const y = 0.045 + i * 0.038, w = 0.062 * Math.sqrt(1 - ((y - 0.1) / 0.095) ** 2); put(sweep(curve([-1, 0, 1].map((k) => V(0.12 + k * w, y - k * 0.008, z(0.12 + k * w, y) + 0.006 + 0.01 * (1 - k * k))), 8), () => 0.0105, { sides: 7, color: (t, j, c) => c.copy(col.bone).multiplyScalar(j < 3 ? 1 : 0.7) })); }
  stitches((g) => put(g), null, z, [[-0.16, 0.06], [-0.11, 0.0], [-0.04, -0.03]], 6, 0.026);
}

function arm(add, s, n) {
  const up = 'arm' + n, low = 'fore' + n, end = 'hand' + n, elbow = blend(up, low, -UPPER, 0.085);
  add(limb([[-s * 0.1, 0.0, 0, 0.058, 0.07], [-s * 0.04, -0.012, 0, 0.064, 0.072], [s * 0.006, -0.06, 0, 0.061, 0.066], [0, -0.16, 0, 0.056, 0.059], [0, -UPPER, 0, 0.053, 0.056], [0, -0.42, 0, 0.051, 0.054], [0, -0.55, 0, 0.049, 0.052]], (x, y, z, c) => c.copy(col.suit).lerp(col.suitDark, 0.5 * smoothstep(-z, 0, 0.05)), CLOTH, {
    rows: 50, seg: 26, fold: (u, a) => 0.005 * Math.sin(u * 10 + Math.cos(a) * 1.5) * bell(u, 0, 4, 0, 0.8, 1),
  }), up, (x, y, z, u) => { const a = smoothstep(u, 0.2, 1.8); return a < 1 ? [['upper', 1 - a], [up, a]] : elbow(x, y, z); });
  // Fat white cartoon gloves. One has lost the tip of a finger, and the finger
  const white = (x, y, z, c) => c.copy(col.glove).lerp(col.gloveDark, 0.45 * smoothstep(-z, 0.005, 0.05)).lerp(col.soil, 0.4 * smoothstep(Math.sin(x * 60 + y * 47 + z * 31), 0.5, 1));
  const cuff = []; for (let i = 0; i < 12; i++) { const t = (i / 12) * Math.PI * 2; cuff.push(V(Math.cos(t) * 0.053, -FORE + 0.012, Math.sin(t) * 0.056)); }
  add(tube(cuff, 0.022, white, FINE, true, 28), low);
  add(loft([[-0.125, 0.028, 0.048], [-0.105, 0.042, 0.063], [-0.06, 0.048, 0.07], [-0.015, 0.043, 0.056], [0.03, 0.04, 0.044]], white, FINE, { seg: 24, rows: 14, n: 2.1 }), end);
  for (let f = 0; f < 3; f++) {
    const z = (1 - f) * 0.04, lost = s < 0 && f === 1, l = [0.085, 0.095, 0.082][f], pts = [V(0, -0.09, z * 0.9), V(s * 0.006, -0.09 - l * 0.5, z * 1.3), V(-s * 0.014, -0.09 - l, z * 1.5)];
    add(sweep(curve(lost ? [pts[0], pts[0].clone().lerp(pts[1], 0.6), pts[1]] : pts, 9), (t) => (lost ? 0.0245 : 0.0265 * (1 - 0.15 * t) * Math.sqrt(Math.max(0.02, 1 - Math.max(0, (t - 0.72) / 0.28) ** 2))), { sides: q(10, 5), color: (t, j, c) => c.copy(col.glove).lerp(col.gloveDark, 0.25 * (j % 2) + 0.2 * t), kind: FINE }), end);
    if (lost) { add(sweep(curve([pts[1].clone().lerp(pts[0], 0.2), pts[1].clone().lerp(pts[2], 0.5), pts[2]], 7), (t) => 0.0085 + 0.0045 * (2 * t - 1) ** 4, { sides: 7, color: C.bone }), end); add(sweep([pts[2], pts[2].clone().add(V(-s * 0.01, -0.03, 0))], (t) => 0.008 * (1 - t * 0.9), { sides: 5, color: C.nail }), end); }
  }
  add(sweep(curve([V(0, -0.03, 0.042), V(-s * 0.006, -0.055, 0.085), V(-s * 0.016, -0.085, 0.11)], 8), (t) => 0.027 * (1 - 0.1 * t) * Math.sqrt(Math.max(0.02, 1 - Math.max(0, (t - 0.7) / 0.3) ** 2)), { sides: q(10, 5), color: C.glove, kind: FINE }), end);
  if (Q > 0.3) for (const z of [-0.022, 0, 0.022]) add(sweep([V(s * 0.047, -0.04, z), V(s * 0.0485, -0.06, z * 1.1), V(s * 0.045, -0.082, z * 1.2)], (t) => 0.0034 * Math.sin(Math.PI * clamp(t, 0.1, 0.9)), { sides: 4, color: C.ink }), end);
}

function leg(add, s, n) {
  const up = 'thigh' + n, low = 'shin' + n, foot = 'foot' + n, bend = blend(up, low, -THIGH, 0.085), knee = (x, y) => { const h = smoothstep(y, -0.13, 0.07); return h > 0 ? [['hips', h], [up, 1 - h]] : bend(x, y); };
  const secs = [[-THIGH - 0.3, 0.052, 0.058, 0], [-THIGH - 0.13, 0.06, 0.068, -0.008], [-THIGH, 0.063, 0.07, 0.002], [-0.26, 0.072, 0.08, 0.002], [-0.12, 0.088, 0.1, 0], [0.0, 0.098, 0.116, -0.004], [0.08, 0.08, 0.1, -0.002]];
  add(loft(secs, (x, y, z, c) => c.copy(col.suit).lerp(col.suitDark, 0.5 * smoothstep(-z, 0, 0.07)).lerp(col.soil, 0.35 * smoothstep(-y, THIGH + 0.05, THIGH + 0.3)), CLOTH, { rows: 60, seg: 30, n: 2.1, shape: (v) => { const r = Math.hypot(v.x, v.z) || 1, out = 0.005 * Math.sin(v.y * 110 + v.x * 22) * bell(0, v.y, 0, -THIGH, 1, 0.07); v.x *= 1 + out / r; v.z *= 1 + out / r; } }), up, knee);
  if (s > 0) { const z = surface(secs, 2.1); rip((g) => add(g, up, bend), null, null, z, 0, -THIGH + 0.01, 0.034, 0.042, C.skinDark, C.suit); add(place(ball(9, 7), C.bone, PLAIN, 0, -THIGH + 0.012, z(0, -THIGH) - 0.002, 0.022, 0.026, 0.014), up, bend); }
  // Brown boots, turned over at the top
  const ankle = blend(low, foot, -SHIN + 0.03, 0.05), leather = (x, y, z, c) => c.copy(col.boot).lerp(col.bootDark, 0.7 * smoothstep(x * s * 0.6 - z * 0.25, -0.01, 0.06) + 0.25 * smoothstep(Math.sin(x * 40 + y * 30 + z * 22), 0.4, 1)).lerp(col.sole, smoothstep(-y, 0.479, 0.483)).lerp(col.soil, 0.4 * smoothstep(-y, 0.43, 0.47));
  add(loft([[-0.508, 0.083, 0.168, 0.062], [-0.484, 0.089, 0.176, 0.063], [-0.455, 0.087, 0.162, 0.056], [-0.42, 0.079, 0.122, 0.032], [-0.385, 0.072, 0.086, 0.006], [-0.34, 0.072, 0.078, 0], [-0.28, 0.08, 0.087, 0], [-0.262, 0.079, 0.086, 0], [-0.255, 0.06, 0.066, 0]], leather, FINE, { rows: 34, seg: 36, n: 2.15, shape: (v) => { v.x *= lerp(1, lerp(0.84, 1.07, smoothstep(v.z, -0.05, 0.1)), smoothstep(-v.y, 0.42, 0.47)); } }), low, ankle);
  const top = []; for (let i = 0; i < 14; i++) { const t = (i / 14) * Math.PI * 2; top.push(V(Math.cos(t) * 0.078, -0.268 + 0.008 * Math.sin(t * 2 + 1), Math.sin(t) * 0.085)); }
  add(tube(top, 0.013, C.bootDark, FINE, true, 28), low);
  if (s < 0) for (let i = 0; i < 4; i++) { const x = (i - 1.5) * 0.029, z0 = 0.2 - Math.abs(i - 1.5) * 0.013; add(sweep(curve([V(x, -0.052, z0 - 0.02), V(x, -0.048, z0 + 0.022), V(x, -0.066, z0 + 0.045)], 5), (t) => 0.0155 * (1 - 0.3 * t), { sides: 7, color: C.skin, kind: SKIN }), foot); add(sweep([V(x, -0.062, z0 + 0.04), V(x, -0.072, z0 + 0.062)], (t) => 0.01 * (1 - t * 0.9), { sides: 5, color: C.nail }), foot); }
}

export function xiii(add) {
  body(add); head(add);
  for (const [n, s] of [['L', -1], ['R', 1]]) { arm(add, s, n); leg(add, s, n); }
}
xiii.far = [0.3, 0.03];
