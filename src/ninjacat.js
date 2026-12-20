// Ninja Cat, nine lives spent: a black cat on his hind legs, slanted green eyes
// that still burn, a torn purple headband with a white swirl, a ragged robe,
// bandaged paws, a tail, and a sword on his back. Built in code around the
// skeleton in zombie.js.
import * as THREE from 'three';
import {
  Q, q, V, PLAIN, SKIN, CLOTH, FINE, FUR, GLOW, UPPER, FORE, THIGH, SHIN, bell, blend, spine, palette,
  at, loft, limb, surface, cloth, oval, place, ball, tube, sweep, curve, rip, stitches, mend, hand, forearm, shank,
} from './zombie.js';

const { lerp, clamp, smoothstep } = THREE.MathUtils;
const C = {
  fur: '#1a1a21', furDark: '#0b0b0e', muzzle: '#3c3b46', pink: '#8d6a76', nose: '#9a6f7c', ink: '#050507',
  eye: '#6dff5a', eyeCore: '#d2ffc4', eyeRim: '#1f6b2c', mouth: '#1c070b', tongue: '#b5566a', tooth: '#e6dfbd', claw: '#cfc8a8', whisker: '#e9e7dc',
  band: '#7b3fd1', bandDark: '#4a2390', swirl: '#f2f0ea',
  robe: '#25232b', robeDark: '#121116', strap: '#3a2616', belt: '#6b4426', beltDark: '#3f2715',
  wrap: '#cfc7b2', wrapDark: '#8f8672', soil: '#4b3a34', wound: '#4a1520', bone: '#d9d2b4',
  sheath: '#0e0e12', sheathLight: '#2a2a33', gold: '#d9a93a',
};
const col = palette(C);
// What the shared arm and leg pieces are told his skin is: fur
const pelt = { ...col, skin: col.fur, skinDark: col.furDark, nail: col.claw };
const furry = (add) => (g, f, w) => { g.attributes.kind.array.fill(FUR); add(g, f, w); };
const pw = (u, n) => Math.sign(u) * Math.abs(u) ** (2 / n);

// --- Head -------------------------------------------------------------------
const HEAD = [[-0.215, 0.07, 0.06, 0.022], [-0.19, 0.14, 0.115, 0.014], [-0.13, 0.198, 0.16, 0.006], [-0.05, 0.22, 0.178, 0], [0.04, 0.214, 0.176, -0.004], [0.12, 0.186, 0.158, -0.008], [0.175, 0.13, 0.112, -0.012], [0.207, 0.05, 0.045, -0.012]];
const NECK = [[-0.47, 0.17, 0.105, -0.026], [-0.39, 0.13, 0.104, -0.022], [-0.31, 0.118, 0.108, -0.012], [-0.235, 0.12, 0.118, 0], [-0.17, 0.1, 0.095, 0.004], [-0.14, 0.06, 0.06, 0.004]];
const ROUND = 2.2, flat = surface(HEAD, ROUND);
// A short muzzle, and the eyes set a little into the skull
const bumps = (x, y) => 0.03 * bell(x, y, 0, -0.078, 0.062, 0.04) - 0.006 * bell(Math.abs(x), y, 0.092, 0.012, 0.06, 0.045);
const face = (x, y) => flat(x, y) + bumps(x, y);
const follow = (x, y) => { const low = 1 - smoothstep(y, -0.39, -0.28), high = smoothstep(y, -0.27, -0.13); return [['upper', low], ['neck', Math.max(0, 1 - low - high)], ['skull', high]]; };

// A lens lying on the face with its outer corner lifted: cy rises by tilt for every metre of x
function almond(cx, cy, a, b, tilt, lift, color, kind = PLAIN, { dome = 0, from = -1, sharp = 1.4 } = {}) {
  const w = (y) => a * Math.max(0, 1 - Math.abs((y - cy) / b) ** sharp), z = (x, y) => face(x, y + tilt * (x - cx));
  const g = cloth(z, cy + b * from * 0.999, cy + b * 0.999, (y) => cx - w(y), (y) => cx + w(y), lift, color, kind, { rows: 10, cols: 10, dome });
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + tilt * (p.getX(i) - cx));
  g.computeVertexNormals();
  return g;
}

function headband(add) {
  const y0 = 0.08, y1 = 0.142, rise = (y, up) => { const [w, d, z] = at(HEAD, y); return [w + up, d + up, z]; };
  const secs = [[y0, 0.003], [y0 + 0.005, 0.011], [0.111, 0.013], [y1 - 0.005, 0.012], [y1, 0.003]].map(([y, up]) => [y, ...rise(y, up)]);
  const dye = (x, y, z, c) => c.copy(col.band).lerp(col.bandDark, 0.75 * smoothstep(Math.sin(x * 64 + z * 41 + y * 34), 0.1, 0.9)).lerp(col.soil, 0.35 * smoothstep(-z, 0.03, 0.17));
  add(loft(secs, dye, FINE, {
    seg: 56, rows: 8, n: ROUND,
    shape: (v) => { v.y += 0.006 * Math.sin(Math.atan2(v.z, v.x) * 7 + 1) * (v.y > 0.11 ? 1 : -0.6) * smoothstep(Math.abs(v.y - 0.111), 0.02, 0.031); }, // frayed edges
  }), 'skull');
  const on = surface(secs, ROUND);
  if (Q > 0.3) { // the swirl, in white
    const pts = [];
    for (let i = 0; i <= 26; i++) { const t = i / 26, a = 0.6 + t * Math.PI * 4.6, r = 0.0025 + 0.0215 * t, x = Math.cos(a) * r, y = 0.111 + Math.sin(a) * r; pts.push(V(x, y, on(x, y) + 0.0024)); }
    add(sweep(pts, (t) => 0.0034 * (1 - 0.5 * t ** 6), { sides: 4, flat: 0.6, normal: (_, o) => o.set(0, 0, 1), color: C.swirl }), 'skull');
  }
  // Knot, and two long torn tails streaming straight back from it
  add(place(ball(12, 9), C.bandDark, FINE, 0, 0, 0, 0.03, 0.028, 0.026), 'knot');
  add(sweep(curve([V(-0.02, -0.024, 0.004), V(0.004, 0, -0.026), V(0.018, 0.024, 0.004)], 7), () => 0.011, { sides: 6, color: C.band, kind: FINE }), 'knot');
  const tails = [
    [[V(0, 0, -0.008), V(0.012, 0.012, -0.1), V(0.03, 0.004, -0.22), V(0.036, -0.022, -0.34), V(0.044, -0.06, -0.45)], 0.028, V(0.3, 0.9, 0.1), 0],
    [[V(0, 0, -0.008), V(-0.014, -0.012, -0.09), V(-0.034, -0.035, -0.2), V(-0.042, -0.075, -0.31), V(-0.036, -0.125, -0.41)], 0.031, V(-0.45, 0.85, 0.15), 1.7],
  ];
  for (const [path, w, n, seed] of tails) {
    const pts = curve(path, 18), torn = (t) => 1 - 0.3 * Math.abs(Math.sin(t * 21 + seed)) * smoothstep(t, 0.25, 0.6) - 0.55 * smoothstep(t, 0.9, 1) * Math.abs(Math.sin(t * 60 + seed));
    add(sweep(pts, (t) => (0.008 + w * smoothstep(t, 0, 0.3)) * torn(t), {
      sides: 8, flat: 0.12, normal: (_, o) => o.copy(n), kind: FINE,
      color: (t, j, c) => c.copy(col.band).lerp(col.bandDark, 0.7 * smoothstep(Math.sin(t * 17 + j * 0.8 + seed), 0, 1)).lerp(col.soil, 0.4 * smoothstep(t, 0.7, 1)),
    }), 'knot');
  }
}

function head(add) {
  add(loft(NECK, (x, y, z, c) => c.copy(col.robe).lerp(col.robeDark, 0.45 * smoothstep(z, -0.02, 0.08) + 0.2 * smoothstep(Math.sin(y * 70 + x * 20), 0.4, 1)).lerp(col.soil, 0.12), CLOTH, {
    seg: 40, rows: 20, n: ROUND,
    shape: (v) => { const r = Math.hypot(v.x, v.z) || 1, out = 0.007 * Math.sin(v.y * 75 + v.x * 14) * bell(0, v.y, 0, -0.31, 1, 0.09); v.x *= 1 + out / r; v.z *= 1 + out / r; }, // a scarf, bunched up
  }), 'skull', follow);
  add(loft(HEAD, (x, y, z, c) => {
    c.copy(col.fur).lerp(col.furDark, 0.6 * smoothstep(-z, 0, 0.17) + 0.4 * smoothstep(-y, 0.12, 0.2));
    c.lerp(col.muzzle, 0.35 * bell(x, y, 0, -0.1, 0.1, 0.06) * smoothstep(z, 0.05, 0.12));
    c.lerp(col.soil, 0.25 * smoothstep(Math.sin(x * 19 + y * 33 + z * 12), 0.8, 1));
  }, FUR, { seg: 60, rows: 46, n: ROUND, shape: (v) => { if (v.z > 0.02) v.z += bumps(v.x, v.y) * smoothstep(v.z, 0.02, 0.09); } }), 'skull');
  const lock = (pts, r, color = C.fur) => add(sweep(curve(pts, 8), (t) => r * Math.sin(Math.PI * clamp(0.3 + t * 0.66, 0, 1)), { sides: 7, color, kind: FUR }), 'skull');
  // Fur on end between the ears, ruffs on the cheeks
  for (const [x, h, r] of [[-0.03, 0.035, 0.02], [0.012, 0.05, 0.022], [0.045, 0.03, 0.018]]) lock([V(x * 0.6, 0.185, 0), V(x, 0.195 + h * 0.8, 0.02), V(x * 1.4 + 0.008, 0.2 + h, 0.055)], r);
  for (const s of [-1, 1]) for (const [y, l, r] of [[-0.035, 0.05, 0.024], [-0.085, 0.04, 0.021], [-0.13, 0.026, 0.017]]) lock([V(s * (0.2 + y * 0.25), y + 0.025, 0.035), V(s * (0.225 + y * 0.3), y, 0.025), V(s * (0.225 + y * 0.3 + l), y - 0.03, 0.008)], r);

  for (const s of [-1, 1]) {
    // Pointed ears; something took a bite out of the left one
    const bone = s < 0 ? 'earL' : 'earR', bitten = s < 0;
    const secs = [[-0.07, 0.078, 0.034, 0], [0, 0.07, 0.03, 0], [0.07, 0.048, 0.021, 0], [0.125, 0.025, 0.012, 0], [0.16, 0.008, 0.006, 0], [0.168, 0.002, 0.002, 0]];
    const bite = (x, y) => (bitten && x * s > 0 ? 1 - 0.62 * bell(y, 0, 0.078, 0, 0.02, 1) : 1); // on the outer edge
    const turn = (g) => g.rotateZ(-s * 0.4).rotateY(s * 0.22).translate(s * 0.034, 0, 0), z = surface(secs, 2.1);
    const root = (x, y) => { const t = smoothstep(y, -0.04, 0.04); return [['skull', 1 - t], [bone, t]]; };
    add(turn(loft(secs, (x, y, zz, c) => c.copy(col.fur).lerp(col.furDark, 0.5 * smoothstep(-zz, 0, 0.02)), FUR, { seg: 22, rows: 14, n: 2.1, shape: (v) => { v.x *= bite(v.x, v.y); } })), bone, root);
    const half = (y, k) => 0.66 * at(secs, y)[0] * bite(k * s, y);
    add(turn(cloth(z, -0.03, 0.12, (y) => -half(y, -s) * 1, (y) => half(y, s) * 1, 0.004, (x, y, zz, c) => c.copy(col.pink).lerp(col.furDark, 0.25 + 0.5 * smoothstep(-y, -0.03, 0.03)).lerp(col.wound, bitten ? 0.5 * bell(x * s, y, 0.03, 0.078, 0.02, 0.025) : 0), SKIN, { rows: 7, cols: 5 })), bone, root);
    if (Q > 0.3) for (const k of [-1, 1]) add(turn(sweep(curve([V(k * 0.03, -0.035, 0.026), V(k * 0.034, 0.005, 0.042), V(k * 0.02, 0.045, 0.03)], 6), (t) => 0.009 * (1 - t * 0.8), { sides: 5, color: C.muzzle, kind: FUR })), bone, root);

    // Big slanted eyes, green and alight, with a slit for a pupil
    const x = s * 0.094, y = 0.012, tilt = s * 0.34, a = 0.064, b = 0.043;
    add(almond(x, y, a + 0.007, b + 0.007, tilt, 0.007, C.ink), 'skull');
    add(almond(x, y, a, b, tilt, 0.009, C.eyeRim, PLAIN, { dome: 0.011 }), 'skull');
    add(almond(x, y, a * 0.9, b * 0.88, tilt, 0.0185, (px, py, pz, c) => c.copy(col.eye).lerp(col.eyeCore, 0.5 * bell(px, py, x, y, 0.02, 0.03)), GLOW, { dome: 0.003 }), 'skull');
    const px = x - s * 0.006, wide = s > 0 ? 0.0075 : 0.011; // one pupil has stopped answering to the light
    add(almond(px, y + 0.001, wide, b * 0.8, 0, 0.0225, C.ink, PLAIN, { sharp: 1.8 }), 'skull');
    if (Q > 0.3) add(oval(face, px + 0.017, y + 0.02 + tilt * 0.017, 0.006, 0.007, 0.0245, '#ffffff'), 'skull');
    // Heavy lids of fur that come down towards the nose
    add(almond(x, y, a + 0.008, b + 0.008, tilt, 0.024, (ax, ay, az, c) => c.copy(col.fur).lerp(col.furDark, 0.4), FUR, { from: 0.42, dome: 0.006 }), 'skull');
    add(sweep(curve([-1, -0.35, 0.35, 1].map((u) => { const xx = x + u * (a - 0.002), yy = y + b * 0.47 * (1 - 0.6 * u * u) + tilt * u * a; return V(xx, yy, face(xx, yy) + 0.027 + 0.006 * (1 - u * u)); }), 10), (t) => 0.0042 * Math.sin(Math.PI * clamp(t, 0.1, 0.9)) + 0.0012, { sides: 5, color: C.ink }), 'skull');

    // Muzzle, whiskers (one snapped)
    add(place(ball(14, 10), C.muzzle, FUR, s * 0.028, -0.083, face(0.028, -0.083) - 0.007, 0.037, 0.027, 0.024), 'skull');
    if (Q > 0.3) for (const [dy, up, len] of [[0.008, 0.03, 1], [-0.004, 0.004, 1.08], [-0.016, -0.03, s < 0 ? 0.45 : 0.95]]) {
      const z0 = face(0.05, -0.083) + 0.012;
      add(sweep(curve([V(s * 0.05, -0.083 + dy, z0), V(s * (0.05 + 0.09 * len), -0.083 + dy + up * 0.5, z0 - 0.005 * len), V(s * (0.05 + 0.19 * len), -0.09 + dy + up, z0 - 0.045 * len)], 7), (t) => 0.0026 * (1 - t * 0.8), { sides: 3, color: C.whisker }), 'skull');
    }
  }
  add(place(ball(10, 8), C.nose, PLAIN, 0, -0.057, face(0, -0.057) + 0.012, 0.018, 0.011, 0.011), 'skull');
  headband(add);
  stitches(add, 'skull', face, [[0.115, -0.05], [0.145, -0.085], [0.15, -0.125]], 5, 0.015);
  if (Q > 0.3 && !mend.on) add(oval(face, -0.15, -0.1, 0.03, 0.022, 0.003, (x, y, z, c) => c.copy(col.pink).lerp(col.wound, 0.45), SKIN), 'skull'); // mange on a cheek
}

// A tooth that comes to a point, k: -1 hanging, 1 standing
const fang = (add, bone, x, y, z, len, r, k = -1) => add(sweep([V(x, y, z), V(x, y + k * len * 0.5, z + 0.002), V(x, y + k * len, z)], (t) => r * (1 - 0.92 * t), { sides: 5, color: C.tooth }), 'skull', bone);

function mouth(add, open) {
  const bone = open ? 'scream' : 'pout', z = (x, y) => face(x, y) + 0.016;
  if (!open) {
    // A cat's mouth: a line down from the nose and a curl to either side, one fang left out
    add(place(ball(10, 7), C.muzzle, FUR, 0, -0.118, face(0, -0.118) + 0.004, 0.03, 0.018, 0.02), 'skull', bone);
    for (const s of [-1, 1]) add(sweep(curve([V(0, -0.066, z(0, -0.066) + 0.006), V(0, -0.092, z(0, -0.092) + 0.004), V(s * 0.024, -0.109, z(0.024, -0.109) + 0.002), V(s * 0.052, -0.1, z(0.052, -0.1) - 0.008), V(s * 0.068, -0.082, z(0.068, -0.082) - 0.016)], 9), () => 0.0038, { sides: 5, color: C.ink }), 'skull', bone);
    fang(add, bone, -0.024, -0.106, z(0.024, -0.106) + 0.006, 0.017, 0.0058);
    return;
  }
  add(oval(z, 0, -0.132, 0.05, 0.04, 0.003, C.ink), 'skull', bone);
  add(oval(z, 0, -0.133, 0.043, 0.034, 0.006, C.mouth), 'skull', bone);
  add(place(ball(10, 7), C.tongue, PLAIN, 0.004, -0.152, z(0, -0.152) + 0.009, 0.023, 0.013, 0.01), 'skull', bone);
  const zz = (x, y) => z(x, y) + 0.011;
  for (const s of [-1, 1]) {
    fang(add, bone, s * 0.028, -0.103, zz(0.028, -0.103), 0.03, 0.0085);
    fang(add, bone, s * 0.022, -0.163, zz(0.022, -0.163), 0.017, 0.0062, 1);
  }
  for (const x of [-0.01, 0.01]) if (x < 0 || Q > 0.3) fang(add, bone, x, -0.1, zz(x, -0.1), 0.009, 0.0048); // little ones between; one is gone at a distance, who would know
}

// --- Clothes ----------------------------------------------------------------
const TORSO = [[-0.2, 0.05, 0.05, -0.004], [-0.165, 0.12, 0.1, -0.006], [-0.09, 0.186, 0.135, -0.006], [0.01, 0.199, 0.138, -0.002], [0.12, 0.187, 0.13, 0.002], [0.28, 0.208, 0.144, 0.004], [0.4, 0.23, 0.144, 0], [0.465, 0.222, 0.126, -0.006], [0.51, 0.178, 0.112, -0.012], [0.555, 0.132, 0.104, -0.016], [0.6, 0.115, 0.1, -0.018]];
const SKIRT = [[-0.275, 0.24, 0.182, -0.004], [-0.16, 0.228, 0.17, -0.005], [-0.05, 0.208, 0.15, -0.004], [0.03, 0.192, 0.132, -0.002]];
const robe = (dirt) => (x, y, z, c) => c.copy(col.robe).lerp(col.robeDark, (z < -0.02 ? 0.3 : 0) + 0.2 * smoothstep(Math.sin(y * 62 + x * 25 + z * 18), 0.5, 1)).lerp(col.soil, dirt(y));
const linen = (seed) => (t, j, c) => c.copy(col.wrap).lerp(col.wrapDark, (j % 3 ? 0.1 : 0.55) + 0.25 * Math.sin(t * 31 + seed) ** 2).lerp(col.soil, 0.5 * smoothstep(Math.sin(t * 13 + seed * 2), 0.55, 1));
// A bandage wound round a limb whose sections are secs, from y0 to y1
const wound = (secs, y0, y1, turns, w, seed, n = 2.2) => {
  const pts = [], N = q(turns * 12, turns * 7);
  for (let i = 0; i <= N; i++) { const t = i / N, y = lerp(y0, y1, t), a = seed + t * turns * Math.PI * 2, [hw, hd, cz] = at(secs, y), up = 0.004 + 0.0015 * Math.sin(t * 47 + seed); pts.push(V(pw(Math.cos(a), n) * (hw + up), y, cz + pw(Math.sin(a), n) * (hd + up))); }
  return sweep(pts, (t) => w * (0.85 + 0.15 * Math.sin(t * 23 + seed)) * smoothstep(t, 0, 0.03) * (1 - smoothstep(t, 0.97, 1)) + 0.002, { sides: 6, flat: 0.28, normal: (p, o) => o.set(p.x, 0, p.z + 0.004).normalize(), color: linen(seed), kind: FINE });
};
const LOWER_ARM = [[-0.3, 0.0172, 0.0365], [-0.274, 0.0182, 0.0268], [-0.25, 0.0192, 0.0258], [-0.2, 0.0238, 0.0288], [-0.13, 0.032, 0.0355], [-0.06, 0.0362, 0.0395], [0.02, 0.035, 0.0385]];
const LOWER_LEG = [[-0.448, 0.041, 0.078, 0.016], [-0.424, 0.037, 0.055, 0.001], [-0.395, 0.0345, 0.044, -0.004], [-0.35, 0.0325, 0.0405, -0.003], [-0.27, 0.039, 0.047, -0.005], [-0.16, 0.052, 0.063, -0.012], [-0.07, 0.05, 0.06, -0.006]];

function torso(add) {
  const z = surface(TORSO, 2.4), back = surface(TORSO, 2.4, -1);
  const body = (x, y) => {
    const l = 0.5 * (1 - smoothstep(y, -0.17, 0)) * smoothstep(Math.abs(x), 0.01, 0.12), s = spine(x, y);
    return [['hips', s[0][1] * (1 - l)], [x < 0 ? 'thighL' : 'thighR', s[0][1] * l], s[1], s[2]];
  };
  const put = (g) => add(g, 'chest', body);
  put(loft(TORSO, robe((y) => 0.1 + 0.15 * smoothstep(-y, 0, 0.15)), CLOTH, {
    seg: 60, rows: 54, n: 2.4,
    shape: (v) => {
      const r = Math.hypot(v.x, v.z) || 1, out = (0.0055 * Math.sin(v.y * 84 + v.x * 20) * bell(0, v.y, 0, 0.16, 1, 0.09) + 0.004 * Math.sin(v.y * 60 - Math.abs(v.x) * 40) * bell(0, v.y, 0, -0.08, 1, 0.06));
      v.x *= 1 + out / r; v.z *= 1 + out / r;
    },
  }));
  // The robe hangs to mid thigh, in rags, with the grave still on its hem
  add(loft(SKIRT, robe((y) => 0.1 + 0.6 * smoothstep(-y, 0.12, 0.27)), CLOTH, {
    seg: 56, rows: 16, n: 2.4, rag: 0.075,
    shape: (v) => { const r = Math.hypot(v.x, v.z) || 1, out = 0.009 * Math.sin(Math.atan2(v.z, v.x) * 9 + v.y * 6) * smoothstep(-v.y, -0.02, 0.2); v.x *= 1 + out / r; v.z *= 1 + out / r; },
  }), 'chest', (x, y) => { const t = 0.75 * smoothstep(-y, 0, 0.22) * smoothstep(Math.abs(x), 0, 0.09); return [['hips', 1 - t], [x < 0 ? 'thighL' : 'thighR', t]]; });

  // Two straps crossed over the chest and the back
  const side = (y) => at(TORSO, y)[0] * 0.975;
  const sash = (surf, dir, y0, y1, mid, w, lift, color, rows = 22) => put(cloth(surf, y0, y1, (y) => clamp(mid(y) - w, -side(y), side(y) - 0.002), (y) => clamp(mid(y) + w, -side(y) + 0.002, side(y)), lift, color, CLOTH, { rows, cols: 6, side: dir, dome: 0.003 }));
  const seam = (surf, dir, y0, y1, mid, lift) => {
    const pts = [];
    for (let i = 0; i <= 14; i++) { const y = lerp(y0, y1, i / 14), x = mid(y); if (Math.abs(x) < side(y)) pts.push(V(x, y, surf(x, y) + dir * lift)); }
    if (pts.length > 3) put(sweep(pts, () => 0.004, { sides: 5, color: C.ink, kind: CLOTH }));
  };
  const cross = (k) => (y) => k * lerp(-0.175, 0.2, (y - 0.06) / 0.465);
  const leather = (x, y, zz, c) => c.copy(col.strap).lerp(col.belt, 0.3 * smoothstep(Math.sin(x * 55 + y * 48), 0.2, 1)).lerp(col.soil, 0.15);
  for (const [surf, dir] of [[z, 1], [back, -1]]) for (const k of [-1, 1]) {
    const mid = cross(k * dir), lift = k > 0 ? 0.017 : 0.011;
    sash(surf, dir, 0.06, 0.525, mid, 0.036, lift, leather);
    if (Q > 0.3) for (const e of [-0.036, 0.036]) seam(surf, dir, 0.07, 0.525, (y) => mid(y) + e, lift + 0.002);
  }
  if (Q > 0.3) put(place(ball(10, 7), C.gold, PLAIN, 0.012, 0.28, z(0.012, 0.28) + 0.02, 0.02, 0.02, 0.008)); // a stud where they cross

  // Brown sash round the waist, knotted on his left, one end hanging
  const rise = (y, up) => { const [w, d, cz] = at(TORSO, y); return [y, w + up, d + up, cz]; };
  const brown = (x, y, zz, c) => c.copy(col.belt).lerp(col.beltDark, 0.6 * smoothstep(Math.sin(y * 210 + x * 12 + zz * 9), 0, 1)).lerp(col.soil, 0.15 * smoothstep(-zz, 0, 0.1));
  put(loft([rise(-0.022, 0.004), rise(-0.014, 0.015), rise(0.025, 0.018), rise(0.064, 0.015), rise(0.072, 0.004)], brown, CLOTH, { seg: 56, rows: 8, n: 2.4 }));
  const kx = -0.1, kz = z(kx, 0.025) + 0.024;
  put(place(ball(12, 9), C.belt, CLOTH, kx, 0.025, kz, 0.03, 0.028, 0.02));
  for (const [dx, len, w] of [[-0.012, 0.24, 0.024], [0.02, 0.15, 0.02]]) {
    put(sweep(curve([V(kx, 0.02, kz + 0.004), V(kx + dx, -0.04, kz + 0.02), V(kx + dx * 1.6, -len * 0.6, kz + 0.03), V(kx + dx * 2, -len, kz + 0.022)], 10), (t) => (0.01 + w * smoothstep(t, 0, 0.35)) * (1 - 0.5 * smoothstep(t, 0.9, 1) * Math.abs(Math.sin(t * 50))), {
      sides: 8, flat: 0.16, normal: (_, o) => o.set(0, 0.15, 1), kind: CLOTH, color: (t, j, c) => c.copy(col.belt).lerp(col.beltDark, 0.5 * smoothstep(Math.sin(t * 19 + j), 0, 1)).lerp(col.soil, 0.5 * smoothstep(t, 0.6, 1)),
    }));
  }

  // Ribs through a tear in his side, and a place where somebody sewed him up
  rip((g) => put(g), 'chest', body, z, -0.135, 0.16, 0.04, 0.056, C.wound, C.robeDark);
  for (let i = 0; i < 4 && !mend.on; i++) {
    const y = 0.12 + i * 0.027, w = 0.035 * Math.sqrt(1 - ((y - 0.16) / 0.062) ** 2);
    put(sweep(curve([-1, 0, 1].map((k) => V(-0.135 + k * w, y + k * 0.008, z(-0.135 + k * w, y) + 0.006 + 0.006 * (1 - k * k))), 7), () => 0.0072, { sides: 6, color: (t, j, c) => c.copy(col.bone).multiplyScalar(j < 3 ? 1 : 0.7) }));
  }
  stitches((g) => put(g), 'chest', z, [[0.11, 0.17], [0.135, 0.12], [0.13, 0.085]], 5, 0.016);

  // Sword across his back, hilt over the left shoulder: black scabbard, gold guard, purple wrapping
  const A = V(-0.2, -0.02, -0.19), Z = V(0.19, 0.56, -0.195), along = (t) => A.clone().lerp(Z, t), lying = (_, o) => o.set(0, 0, 1);
  const sword = (g) => add(g, 'chest', (x, y) => { const t = smoothstep(y, 0.1, 0.4); return [['chest', 1 - t], ['upper', t]]; });
  sword(sweep([0, 0.04, 0.35, 0.7, 1].map(along), (t) => (t < 0.02 ? 0.014 : 0.026), { sides: 8, flat: 0.6, normal: lying, color: (t, j, c) => c.copy(col.sheath).lerp(col.sheathLight, j < 4 ? 0.1 : 0.7) }));
  sword(sweep([along(-0.004), along(0.012), along(0.03)], () => 0.0285, { sides: 8, flat: 0.64, normal: lying, color: C.gold })); // cap on its end
  for (const t of [0.3, 0.62]) sword(sweep([along(t - 0.02), along(t), along(t + 0.02)], () => 0.0305, { sides: 8, flat: 0.68, normal: lying, color: C.bandDark }));
  sword(sweep([along(1), along(1.012), along(1.03)], () => 0.05, { sides: q(12, 6), flat: 0.75, normal: lying, color: C.gold }));
  sword(sweep([along(1.02), along(1.16), along(1.32), along(1.35)], (t) => (t > 0.95 ? 0.016 : 0.021), { sides: 8, flat: 0.75, normal: lying, color: C.ink }));
  if (Q > 0.4) for (let i = 0; i < 6; i++) sword(sweep([along(1.06 + i * 0.044), along(1.072 + i * 0.044), along(1.084 + i * 0.044)], () => 0.0235, { sides: 6, flat: 0.78, normal: lying, color: i % 2 ? C.bandDark : C.band }));
  sword(sweep([along(1.33), along(1.35), along(1.365)], () => 0.02, { sides: 6, flat: 0.75, normal: lying, color: C.gold })); // pommel
}

// Tail: built at its own root, back and up into a curl
function tail(add) {
  add(sweep(curve([V(0, 0, 0), V(0, -0.025, -0.1), V(0, -0.01, -0.21), V(0.006, 0.07, -0.3), V(0.012, 0.18, -0.32), V(0.012, 0.25, -0.27)], 22), (t) => (0.031 - 0.015 * t) * Math.sqrt(Math.max(0.002, 1 - smoothstep(t, 0.9, 1) ** 2)) + 0.004 * bell(t, 0, 0.62, 0, 0.05, 1), {
    sides: q(11, 6), kind: FUR, color: (t, j, c) => c.copy(col.fur).lerp(col.furDark, (j % 4 ? 0.1 : 0.35) + 0.3 * t).lerp(col.soil, 0.2 * smoothstep(Math.sin(t * 26), 0.7, 1)),
  }), 'tie');
  // Broken once, and bound up
  const P = V(0.004, 0.035, -0.272), d = V(0, 0.72, -0.69).normalize(), u = V(1, 0, 0), w = V().crossVectors(d, u), ring = [];
  for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; ring.push(P.clone().addScaledVector(u, Math.cos(a) * 0.027).addScaledVector(w, Math.sin(a) * 0.027).addScaledVector(d, 0.006 * Math.sin(a * 2))); }
  add(tube(ring, 0.0085, (x, y, z, c) => c.copy(col.wrap).lerp(col.wrapDark, 0.4 * smoothstep(x, -0.01, 0.03)), FINE, true, 20), 'tie');
}

// Sleeves torn off below the elbow, the forearms bound, paws bare.
function arm(add, s, n) {
  const up = 'arm' + n, low = 'fore' + n, elbow = blend(up, low, -UPPER, 0.075), wrist = blend(low, 'hand' + n, -FORE, 0.04);
  const cloth0 = robe((y) => 0.08 + 0.3 * bell(0, y, 0, -UPPER, 1, 0.06) + 0.25 * smoothstep(-y, 0.34, 0.42));
  add(limb([[-s * 0.15, -0.03, 0, 0.058, 0.08], [-s * 0.085, -0.02, 0, 0.058, 0.08], [-s * 0.034, -0.03, 0, 0.057, 0.073], [-s * 0.002, -0.07, 0, 0.052, 0.062], [s * 0.002, -0.14, 0, 0.0485, 0.055], [0.002 * s, -0.21, 0, 0.0455, 0.05], [0, -UPPER, -0.002, 0.0425, 0.047], [0, -0.36, 0, 0.0415, 0.0455], [0, s < 0 ? -0.4 : -0.425, 0, 0.0445, 0.049]], cloth0, CLOTH, {
    rows: 76, seg: 30, rag: s < 0 ? 0.055 : 0.035,
    fold: (u, a) => 0.004 * Math.sin(u * 9.5 + Math.cos(a) * 1.6) * bell(u, 0, 6.1, 0, 0.85, 1) * (0.55 + 0.45 * Math.sin(a)) + 0.003 * Math.sin(u * 5 + a * 2) * bell(u, 0, 4.2, 0, 0.9, 1),
  }), up, (x, y, z, u) => { const a = smoothstep(u, 0.25, 2.5); return a < 1 ? [['upper', 1 - a], [up, a]] : elbow(x, y, z); });
  forearm(furry(add), s, n, pelt, false);
  hand(add, s, n, pelt, FUR);
  add(wound(LOWER_ARM, -0.262, -0.075, 5, 0.0135, s * 1.3 + 2, 2.15), low, wrist);
  // The end of it has come loose on one arm
  if (s > 0) add(sweep(curve([V(0.02, -0.25, 0.012), V(0.036, -0.275, 0.02), V(0.042, -0.325, 0.016), V(0.036, -0.375, 0.024)], 8), (t) => 0.011 * (1 - 0.5 * smoothstep(t, 0.8, 1)), { sides: 6, flat: 0.2, normal: (_, o) => o.set(1, 0, 0.2), color: linen(4), kind: FINE }), low, wrist);
  if (Q > 0.4) for (let f = 0; f < 4; f++) { // claws that no longer go back in
    const zf = [0.036, 0.013, -0.011, -0.032][f], y = -0.155 - (f === 1 ? 0.008 : f === 3 ? -0.014 : 0);
    add(sweep([V(-s * 0.024, y, zf), V(-s * 0.03, y - 0.008, zf), V(-s * 0.037, y - 0.012, zf)], (t) => 0.0042 * (1 - 0.9 * t), { sides: 4, color: C.claw }), 'hand' + n);
  }
}

function leg(add, s, n) {
  const up = 'thigh' + n, low = 'shin' + n, foot = 'foot' + n, bend = blend(up, low, -THIGH, 0.085), ankle = blend(low, foot, -SHIN + 0.012, 0.04);
  const knee = (x, y) => { const h = smoothstep(y, -0.13, 0.07); return h > 0 ? [['hips', h], [up, 1 - h]] : bend(x, y); };
  const end = -THIGH - (s < 0 ? 0.2 : 0.16), dirt = robe((y) => 0.08 + 0.45 * smoothstep(-y, THIGH + 0.05, THIGH + 0.2) + 0.35 * bell(0, y, 0, -THIGH, 1, 0.06));
  add(loft([[end, 0.068, 0.076, -0.004], [-THIGH - 0.1, 0.07, 0.081, -0.009], [-THIGH, 0.067, 0.076, 0.001], [-0.28, 0.076, 0.086, 0.003], [-0.16, 0.086, 0.1, 0.002], [-0.04, 0.096, 0.116, -0.004], [0.04, 0.093, 0.12, -0.006], [0.1, 0.08, 0.11, -0.002]], dirt, CLOTH, {
    rows: 70, seg: 34, n: 2.15, rag: 0.07, shape: (v) => {
      const r = Math.hypot(v.x, v.z) || 1, out = 0.005 * Math.sin(v.y * 125 + v.x * 22) * bell(0, v.y, 0, -THIGH - 0.03, 1, 0.08) * (v.z < 0 ? 1 : 0.5) + 0.0035 * Math.sin(v.y * 60 - v.x * 40) * bell(0, v.y, 0, -0.13, 1, 0.09);
      v.x *= 1 + out / r; v.z *= 1 + out / r;
    },
  }), up, knee);
  // Hind legs in fur, shins bound, long paws with the soil of the grave on them
  shank(furry(add), s, n, pelt, false);
  add(wound(LOWER_LEG, -0.385, -0.15, 5, 0.017, s * 0.9 + 1), low, ankle);
  if (s < 0) add(sweep(curve([V(-0.03, -0.375, -0.03), V(-0.05, -0.4, -0.045), V(-0.056, -0.445, -0.05), V(-0.048, -0.48, -0.07)], 8), (t) => 0.012 * (1 - 0.5 * smoothstep(t, 0.8, 1)), { sides: 6, flat: 0.2, normal: (_, o) => o.set(-1, 0, -0.6), color: linen(7), kind: FINE }), low, ankle);
  for (let i = 0; i < 4; i++) {
    const x = (i - 1.5) * 0.0235 + s * 0.002, z0 = 0.128 - Math.abs(i - 1.5) * 0.011, r = 0.0165 - Math.abs(i - 1.5) * 0.0015;
    add(sweep(curve([V(x * 0.85, -0.058, z0 - 0.045), V(x, -0.06, z0), V(x * 1.05, -0.069, z0 + 0.024)], 5), (t) => r * (1 - 0.25 * t * t), { sides: 7, kind: FUR, color: (t, j, c) => c.copy(col.fur).lerp(col.soil, 0.5 * t) }), foot);
    if (Q > 0.3) add(sweep([V(x * 1.05, -0.066, z0 + 0.026), V(x * 1.06, -0.071, z0 + 0.036), V(x * 1.07, -0.079, z0 + 0.043)], (t) => 0.0055 * (1 - t * 0.9), { sides: 4, color: C.claw }), foot);
  }
}

export function ninjacat(add) {
  torso(add); tail(add); head(add); mouth(add, false); mouth(add, true);
  for (const [n, s] of [['L', -1], ['R', 1]]) { arm(add, s, n); leg(add, s, n); }
}
ninjacat.far = [0.3, 0.03]; // seen from afar: fewer, cleaner shapes, no swirl or whiskers
