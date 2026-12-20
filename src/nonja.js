// Nonja, dug up again: a long hooded head carried far out in front, sidelong
// eyes in a slit, the white headband, black cloth with grey bands and a sword
// he forgot how to use. Built in code around the skeleton in zombie.js.
import * as THREE from 'three';
import {
  Q, q, V, PLAIN, SKIN, CLOTH, FINE, GLOW, UPPER, FORE, THIGH, SHIN, bell, blend, spine, palette,
  at, loft, limb, surface, cloth, oval, place, ball, tube, sweep, curve, rip, stitches, mend, hand, forearm, shank,
} from './zombie.js';

const { lerp, clamp, smoothstep } = THREE.MathUtils;
const BAND_TEXT = 'CUMUNITY'; // as on his own headband
const C = {
  skin: '#b79c84', skinDark: '#656a52', bruise: '#574257', wound: '#4a1520', bone: '#d9d2b4', nail: '#3a3a2c',
  mouth: '#1c070b', tooth: '#d8cf9f', gum: '#7c2f38', eye: '#f1f3ea', blind: '#c3cbdc', ink: '#08080b',
  suit: '#2b2c33', suitDark: '#131319', grey: '#696b76', band: '#eceae0', bandDark: '#b7b2a2', soil: '#4b3a34',
  sheath: '#b23a1e', sheathDark: '#6d1f10', steel: '#8d929c',
};
const col = palette(C);

// --- Hood -------------------------------------------------------------------
// Head and neck are one piece of cloth that widens into a heavy jaw
const HOOD = [[-0.47, 0.17, 0.105, -0.026], [-0.39, 0.126, 0.1, -0.022], [-0.31, 0.113, 0.106, -0.012], [-0.235, 0.122, 0.132, 0.006], [-0.16, 0.15, 0.168, 0.022], [-0.07, 0.17, 0.187, 0.022], [0.03, 0.175, 0.186, 0.008], [0.12, 0.162, 0.172, -0.004], [0.185, 0.126, 0.134, -0.01], [0.225, 0.07, 0.076, -0.012], [0.238, 0.02, 0.022, -0.012]];
const ROUND = 2.2, SLIT = { y: 0.026, a: 0.132, b: 0.061 };
const bare = surface(HOOD, ROUND), behind = surface(HOOD, ROUND, -1);
const inSlit = (x, y) => Math.hypot(x / SLIT.a, (y - SLIT.y) / SLIT.b);
// The cloth is stretched over the jaw and sinks in round the eyes
const sunk = (x, y) => -0.013 * (1 - smoothstep(inSlit(x, y), 0.75, 1.15)) + 0.006 * bell(x, y, 0, -0.1, 0.09, 0.05);
const mask = (x, y) => bare(x, y) + sunk(x, y);
const follow = (x, y) => { const low = 1 - smoothstep(y, -0.39, -0.28), high = smoothstep(y, -0.27, -0.13); return [['upper', low], ['neck', Math.max(0, 1 - low - high)], ['skull', high]]; };

// Letters as pen strokes in a unit box
const GLYPHS = {
  C: [[[1, 0.85], [0.6, 1], [0.12, 0.8], [0, 0.5], [0.12, 0.2], [0.6, 0], [1, 0.15]]],
  U: [[[0, 1], [0, 0.3], [0.25, 0], [0.75, 0], [1, 0.3], [1, 1]]],
  M: [[[0, 0], [0.05, 1], [0.5, 0.3], [0.95, 1], [1, 0]]],
  N: [[[0, 0], [0, 1], [1, 0], [1, 1]]],
  I: [[[0, 0], [0, 1]]],
  T: [[[0, 1], [1, 1]], [[0.5, 1], [0.5, 0]]],
  Y: [[[0, 1], [0.5, 0.5], [1, 1]], [[0.5, 0.5], [0.5, 0]]],
};

function headband(add) {
  const y0 = 0.1, y1 = 0.162, rise = (y, up) => { const [w, d, z] = at(HOOD, y); return [w + up, d + up, z]; };
  const secs = [[y0, 0.003], [y0 + 0.005, 0.012], [0.131, 0.014], [y1 - 0.005, 0.013], [y1, 0.003]].map(([y, up]) => [y, ...rise(y, up)]);
  add(loft(secs, (x, y, z, c) => c.copy(col.band).lerp(col.bandDark, 0.5 * smoothstep(Math.sin(x * 70 + z * 45 + y * 30), 0.2, 1)).lerp(col.soil, 0.4 * smoothstep(-z, 0.02, 0.17)), FINE, { seg: 56, rows: 8, n: ROUND }), 'skull');
  const on = surface(secs, ROUND);
  if (Q > 0.3) for (const y of [y0, y1]) { // dark edge, as drawn
    const [w, d, z] = rise(y, 0.006), pts = [];
    for (let i = 0; i < 32; i++) { const a = (i / 32) * Math.PI * 2, pw = (u) => Math.sign(u) * Math.abs(u) ** (2 / ROUND); pts.push(V(pw(Math.cos(a)) * w, y, z + pw(Math.sin(a)) * d)); }
    add(tube(pts, 0.0046, C.ink, PLAIN, true, 56), 'skull');
  }
  if (Q > 0.3) {
    const size = 0.034, gap = 0.0085, wide = (g) => (g === 'I' ? 0.002 : g === 'M' ? 0.03 : 0.0215), all = [...BAND_TEXT];
    let x = -(all.reduce((a, g) => a + wide(g) + gap, 0) - gap) / 2;
    for (const g of all) {
      for (const stroke of GLYPHS[g]) {
        const pts = stroke.map(([u, v]) => { const px = x + u * wide(g) + (v - 0.5) * 0.006, py = 0.1315 + (v - 0.5) * size; return V(px, py, on(px, py) + 0.0022); });
        add(sweep(pts, () => 0.0031, { sides: 4, flat: 0.6, normal: (_, o) => o.set(0, 0, 1), color: C.ink }), 'skull');
      }
      x += wide(g) + gap;
    }
  }
  // Knot with two leaf-shaped ends that stream behind him
  add(place(ball(12, 9), C.ink, FINE, 0, 0, 0, 0.032, 0.029, 0.026), 'knot');
  add(sweep(curve([V(-0.02, -0.024, 0.004), V(0.004, 0, -0.026), V(0.018, 0.024, 0.004)], 7), () => 0.011, { sides: 6, color: C.band, kind: FINE }), 'knot');
  for (const [tip, mid, w] of [[V(0.15, 0.1, -0.15), V(0.06, 0.06, -0.09), 0.03], [V(0.14, -0.085, -0.16), V(0.07, -0.012, -0.1), 0.034]]) {
    const pts = curve([V(0.006, 0, -0.012), mid, tip], 12), face = (_, o) => o.set(-0.5, 0.25, 0.8), leaf = (t) => Math.sin(Math.PI * clamp(t * 0.93 + 0.05, 0, 1)) ** 0.75;
    add(sweep(pts, (t) => 0.003 + (w + 0.006) * leaf(t), { sides: 8, flat: 0.1, normal: face, color: C.ink, kind: FINE }), 'knot');
    add(sweep(pts.map((p, i) => p.clone().lerp(pts[Math.floor(pts.length / 2)], 0.07)), (t) => w * leaf(t), { sides: 8, flat: 0.24, normal: face, color: (t, j, c) => c.copy(col.band).lerp(col.bandDark, 0.6 * (1 - t)).lerp(col.soil, 0.3 * smoothstep(t, 0.7, 1)), kind: FINE }), 'knot');
  }
}

function head(add) {
  add(loft(HOOD, (x, y, z, c) => {
    c.copy(col.suit).lerp(col.suitDark, 0.5 * smoothstep(-y, 0.18, 0.3) * smoothstep(z, -0.02, 0.08)); // shade under the jaw
    c.lerp(col.grey, 0.75 * smoothstep(y, 0.165, 0.175)); // lighter cap above the headband
    c.lerp(col.soil, 0.3 * smoothstep(Math.sin(x * 19 + y * 33 + z * 12), 0.75, 1));
  }, CLOTH, {
    seg: 64, rows: 56, n: ROUND,
    shape: (v) => {
      if (v.z > 0.02) v.z += sunk(v.x, v.y) * smoothstep(v.z, 0.02, 0.08);
      // Folds gathered round the neck
      const r = Math.hypot(v.x, v.z) || 1, out = 0.006 * Math.sin(v.y * 75 + v.x * 14) * bell(0, v.y, 0, -0.31, 1, 0.085);
      v.x *= 1 + out / r; v.z *= 1 + out / r;
    },
  }), 'skull', follow);
  // Seams: over the crown, and the grey panel down the back of his neck
  add(sweep([-1, -0.7, -0.35, 0, 0.35, 0.7, 1].map((t) => { const y = 0.239 - 0.073 * t * t; return V(0, y, t < 0 ? behind(0, Math.min(y, 0.236)) : bare(0, Math.min(y, 0.236))); }), () => 0.0045, { sides: 5, color: C.ink, kind: CLOTH }), 'skull');
  const half = (y) => lerp(0.085, 0.05, smoothstep(y, -0.4, 0.06));
  add(cloth(behind, -0.42, 0.07, (y) => -half(y), half, 0.006, C.grey, CLOTH, { rows: 18, cols: 6, side: -1 }), 'skull', follow);
  for (const s of [-1, 1]) add(sweep(curve([-0.42, -0.3, -0.18, -0.05, 0.07].map((y) => V(s * half(y), y, behind(s * half(y), y) - 0.004)), 16), () => 0.0046, { sides: 5, color: C.ink, kind: CLOTH }), 'skull', follow);

  // The slit: rotten skin, with the cloth rolled round it
  const { y: sy, a, b } = SLIT, z = (x, y) => mask(x, y) + 0.004;
  add(oval(z, 0, sy, a, b, 0.004, (x, y, zz, c) => {
    const e = Math.abs(x);
    c.copy(col.skin).lerp(col.skinDark, smoothstep(inSlit(x, y), 0.6, 1)).lerp(col.bruise, 0.7 * bell(e, y, 0.06, sy, 0.056, 0.042));
  }, SKIN, { dome: 0.003 }), 'skull');
  const rim = [];
  for (let i = 0; i < 24; i++) { const t = (i / 24) * Math.PI * 2, x = Math.cos(t) * a, y = sy + Math.sin(t) * b; rim.push(V(x, y, mask(x, y) + 0.006)); }
  add(tube(rim, 0.0105, (x, y, zz, c) => c.copy(col.suitDark).lerp(col.grey, 0.25 * smoothstep(y, sy, sy + b)), CLOTH, true, 60), 'skull');

  for (const s of [-1, 1]) {
    // Looking sideways out of heavy lids. The left one glows with the chain.
    const x = s * 0.059, y = sy - 0.002, blind = s > 0;
    add(oval(z, x, y, 0.05, 0.039, 0.007, C.ink), 'skull');
    add(oval(z, x, y, 0.0435, 0.0325, 0.009, (px, py, pz, c) => c.set(blind ? C.blind : C.eye).lerp(col.gum, 0.45 * smoothstep(Math.hypot((px - x) / 0.0435, (py - y) / 0.0325), 0.65, 1.05)), PLAIN, { dome: 0.011 }), 'skull');
    const look = x - 0.013, py = y + 0.004;
    if (blind) {
      add(oval(z, look, py, 0.0195, 0.0235, 0.0195, '#5b4dff', GLOW, { dome: 0.002 }), 'skull');
      add(oval(z, look, py, 0.0105, 0.0135, 0.0225, '#cfcaff', GLOW), 'skull');
    } else {
      add(oval(z, look, py, 0.0185, 0.0245, 0.0195, C.ink), 'skull');
      add(oval(z, look + 0.006, py + 0.007, 0.0055, 0.0065, 0.0225, '#ffffff'), 'skull');
    }
    // Lids: straight, dropping towards the nose
    const cut = 0.26, ly = (u) => y + 0.039 * cut + s * u * 0.007, w = 0.05 * Math.sqrt(1 - cut * cut);
    add(oval(z, x, y, 0.051, 0.04, 0.016, (px, yy, pz, c) => c.lerpColors(col.skinDark, col.bruise, 0.4), SKIN, { from: cut, dome: 0.009 }), 'skull');
    add(sweep(curve([-1, -0.4, 0.4, 1].map((u) => V(x + u * w, ly(u), z(x + u * w, ly(u)) + 0.018 + 0.008 * (1 - u * u))), 10), () => 0.0046, { sides: 5, color: C.ink }), 'skull');
    for (const dy of [-0.046]) add(sweep(curve([-1, 0, 1].map((u) => V(x + u * 0.034, y + dy + u * u * 0.011, z(x + u * 0.034, y + dy + u * u * 0.011) + 0.003)), 8), (t) => 0.003 * Math.sin(Math.PI * clamp(t, 0.06, 0.94)), { sides: 4, color: C.skinDark }), 'skull');
  }
  headband(add);
  stitches(add, 'skull', mask, [[0.07, -0.16], [0.1, -0.11], [0.128, -0.07]], 5, 0.014);
}

// The mask has rotted through over his mouth: clenched teeth, or a scream.
function mouth(add, open) {
  const bone = open ? 'scream' : 'pout', cx = -0.022, cy = open ? -0.118 : -0.11, a = open ? 0.062 : 0.052, b = open ? 0.056 : 0.026;
  rip((g, f, w) => add(g, 'skull', bone), 'skull', bone, mask, cx, cy, a, b, C.mouth, C.suit);
  const n = open ? 6 : 7;
  for (const k of [-1, 1]) {
    const gum = [-1, -0.5, 0, 0.5, 1].map((t) => { const x = cx + t * a * 0.8, y = cy + k * b * (open ? 0.86 : 0.8) * Math.sqrt(1 - 0.6 * t * t); return V(x, y, mask(x, y) + 0.006); });
    add(sweep(curve(gum, 10), () => (open ? 0.009 : 0.0065), { sides: 6, color: C.gum }), 'skull', bone);
    for (let i = 0; i < n; i++) {
      if (i === (k > 0 ? 4 : 1)) continue; // knocked out
      const t = (i + 0.5) / n * 2 - 1, x = cx + t * a * 0.78, h = open ? 0.0155 + (i % 2) * 0.004 : 0.0115, y = cy + k * (b * (open ? 0.84 : 0.5) * Math.sqrt(1 - 0.6 * t * t) - (open ? h * 0.7 : 0));
      add(place(ball(7, 6), C.tooth, PLAIN, x, y, mask(x, y) + 0.011, a * 0.125, h, 0.0065, 0, 0, (i % 3 - 1) * 0.16), 'skull', bone);
    }
  }
}

// --- Clothes ----------------------------------------------------------------
const TORSO = [[-0.2, 0.05, 0.05, -0.004], [-0.165, 0.12, 0.1, -0.006], [-0.09, 0.186, 0.135, -0.006], [0.01, 0.199, 0.138, -0.002], [0.12, 0.187, 0.13, 0.002], [0.28, 0.208, 0.144, 0.004], [0.4, 0.23, 0.144, 0], [0.465, 0.222, 0.126, -0.006], [0.51, 0.178, 0.112, -0.012], [0.555, 0.132, 0.104, -0.016], [0.6, 0.115, 0.1, -0.018]];
const gi = (dirt) => (x, y, z, c) => c.copy(col.suit).lerp(col.suitDark, (z < -0.02 ? 0.3 : 0) + 0.15 * smoothstep(Math.sin(y * 62 + x * 25 + z * 18), 0.55, 1)).lerp(col.soil, dirt(y));
// A grey band with a dark line on either side, d: distance from its middle
const stripe = (c, d, w) => { c.lerp(col.ink, 1 - smoothstep(Math.abs(Math.abs(d) - w), 0.003, 0.008)); c.lerp(col.grey, 1 - smoothstep(Math.abs(d), w - 0.004, w)); };

function torso(add) {
  const z = surface(TORSO, 2.4), back = surface(TORSO, 2.4, -1);
  const body = (x, y) => {
    const l = 0.5 * (1 - smoothstep(y, -0.17, 0)) * smoothstep(Math.abs(x), 0.01, 0.12), s = spine(x, y);
    return [['hips', s[0][1] * (1 - l)], [x < 0 ? 'thighL' : 'thighR', s[0][1] * l], s[1], s[2]];
  };
  const put = (g) => add(g, 'chest', body);
  put(loft(TORSO, gi((y) => 0.12 + 0.2 * smoothstep(-y, 0, 0.15)), CLOTH, {
    seg: 60, rows: 54, n: 2.4,
    shape: (v) => {
      const r = Math.hypot(v.x, v.z) || 1, out = (0.0055 * Math.sin(v.y * 84 + v.x * 20) * bell(0, v.y, 0, 0.07, 1, 0.09) + 0.004 * Math.sin(v.y * 60 - Math.abs(v.x) * 40) * bell(0, v.y, 0, -0.08, 1, 0.06));
      v.x *= 1 + out / r; v.z *= 1 + out / r;
    },
  }));
  // Two sashes: the long one from his right shoulder to the left hip, front and
  // back, the short one tucked under it
  const side = (y) => at(TORSO, y)[0] * 0.975;
  const sash = (surf, dir, y0, y1, mid, w, lift, color, rows = 22) => put(cloth(surf, y0, y1, (y) => clamp(mid(y) - w, -side(y), side(y) - 0.002), (y) => clamp(mid(y) + w, -side(y) + 0.002, side(y)), lift, color, CLOTH, { rows, cols: 6, side: dir, dome: 0.003 }));
  const seam = (surf, dir, y0, y1, mid, lift) => {
    const pts = [];
    for (let i = 0; i <= 14; i++) { const y = lerp(y0, y1, i / 14), x = mid(y); if (Math.abs(x) < side(y)) pts.push(V(x, y, surf(x, y) + dir * lift)); }
    if (pts.length > 3) put(sweep(pts, () => 0.0046, { sides: 5, color: C.ink, kind: CLOTH }));
  };
  const long = (y) => lerp(0.23, -0.16, (y - 0.02) / 0.49), short = (y) => lerp(-0.03, 0.15, (y - 0.24) / 0.27);
  const black = (x, y, zz, c) => c.copy(col.suit).lerp(col.suitDark, 0.35).lerp(col.soil, 0.12), grey = (x, y, zz, c) => c.copy(col.grey).lerp(col.suit, 0.2 + 0.2 * Math.sin(x * 60 + y * 45)).lerp(col.soil, 0.15);
  for (const [surf, dir] of [[z, 1], [back, -1]]) {
    if (dir > 0) {
      sash(surf, dir, 0.3, 0.525, short, 0.078, 0.01, black, 14); sash(surf, dir, 0.3, 0.525, short, 0.03, 0.014, grey, 14);
      for (const k of [-0.078, -0.03, 0.03, 0.078]) seam(surf, dir, 0.31, 0.525, (y) => short(y) + k, 0.012);
    }
    sash(surf, dir, -0.06, 0.525, long, 0.1, 0.018, black); sash(surf, dir, -0.06, 0.525, long, 0.038, 0.022, grey);
    for (const k of [-0.1, -0.038, 0.038, 0.1]) seam(surf, dir, -0.06, 0.525, (y) => long(y) + k, 0.02);
  }
  // Ribs through a tear in his side
  rip((g) => put(g), 'chest', body, z, -0.135, 0.13, 0.042, 0.06, C.wound, C.suitDark);
  for (let i = 0; i < 4 && !mend.on; i++) {
    const y = 0.088 + i * 0.028, w = 0.037 * Math.sqrt(1 - ((y - 0.13) / 0.066) ** 2);
    put(sweep(curve([-1, 0, 1].map((k) => V(-0.135 + k * w, y + k * 0.008, z(-0.135 + k * w, y) + 0.006 + 0.006 * (1 - k * k))), 7), () => 0.0075, { sides: 6, color: (t, j, c) => c.copy(col.bone).multiplyScalar(j < 3 ? 1 : 0.7) }));
  }
  // Sword across his back, hilt over the left shoulder
  const A = V(-0.2, -0.02, -0.185), Z = V(0.19, 0.56, -0.19), along = (t) => A.clone().lerp(Z, t), flat = (_, o) => o.set(0, 0, 1);
  const sword = (g) => add(g, 'chest', (x, y) => { const t = smoothstep(y, 0.1, 0.4); return [['chest', 1 - t], ['upper', t]]; });
  sword(sweep([0, 0.04, 0.35, 0.7, 1].map(along), (t) => (t < 0.02 ? 0.014 : 0.026), { sides: 8, flat: 0.6, normal: flat, color: (t, j, c) => c.copy(col.sheath).lerp(col.sheathDark, j < 4 ? 0.1 : 0.6) }));
  for (const t of [0.3, 0.62]) sword(sweep([along(t - 0.02), along(t), along(t + 0.02)], () => 0.0305, { sides: 8, flat: 0.68, normal: flat, color: C.ink }));
  sword(sweep([along(1), along(1.012), along(1.03)], () => 0.05, { sides: q(12, 6), flat: 0.75, normal: flat, color: C.steel }));
  sword(sweep([along(1.02), along(1.16), along(1.32), along(1.35)], (t) => (t > 0.95 ? 0.016 : 0.021), { sides: 8, flat: 0.75, normal: flat, color: C.ink }));
  if (Q > 0.4) for (let i = 0; i < 6; i++) sword(sweep([along(1.06 + i * 0.044), along(1.072 + i * 0.044), along(1.084 + i * 0.044)], () => 0.0235, { sides: 6, flat: 0.78, normal: flat, color: i % 2 ? C.sheathDark : C.sheath }));
}

// His right sleeve is torn off at the elbow; the other one ends in a glove.
function arm(add, s, n) {
  const up = 'arm' + n, low = 'fore' + n, torn = s < 0 && !mend.on, elbow = blend(up, low, -UPPER, 0.075);
  const cloth0 = gi((y) => 0.08 + 0.3 * bell(0, y, 0, -UPPER, 1, 0.06));
  const cut = torn ? [[0, -0.36, 0, 0.0415, 0.0455], [0, -0.41, 0, 0.0435, 0.048]] : [[0, -0.37, 0, 0.0405, 0.0445], [0, -0.45, 0, 0.0365, 0.0415], [0, -0.545, 0, 0.033, 0.039]];
  add(limb([[-s * 0.15, -0.03, 0, 0.058, 0.08], [-s * 0.085, -0.02, 0, 0.058, 0.08], [-s * 0.034, -0.03, 0, 0.057, 0.073], [-s * 0.002, -0.07, 0, 0.052, 0.062], [s * 0.002, -0.14, 0, 0.0485, 0.055], [0.002 * s, -0.21, 0, 0.0455, 0.05], [0, -UPPER, -0.002, 0.0425, 0.047], ...cut], (x, y, z, c) => { cloth0(x, y, z, c); stripe(c, y + (torn ? 0.2 : 0.37) + s * x * 0.75 - z * 0.15, 0.024); }, CLOTH, {
    rows: 76, seg: 30, rag: torn ? 0.05 : 0.004,
    fold: (u, a) => 0.004 * Math.sin(u * 9.5 + Math.cos(a) * 1.6) * bell(u, 0, 6.1, 0, 0.85, 1) * (0.55 + 0.45 * Math.sin(a)) + 0.003 * Math.sin(u * 5 + a * 2) * bell(u, 0, 4.2, 0, 0.9, 1),
  }), up, (x, y, z, u) => { const a = smoothstep(u, 0.25, 2.5); return a < 1 ? [['upper', 1 - a], [up, a]] : elbow(x, y, z); });
  if (torn) { forearm(add, s, n, col, true); hand(add, s, n, col); return; }
  // Glove: the same hand, a size up and in cloth
  const glove = { ...col, skin: col.suit, skinDark: col.suitDark, wound: col.suitDark };
  forearm((g, f, w) => { g.attributes.kind.array.fill(CLOTH); add(g, f, w); }, s, n, glove, false);
  hand(add, s, n, glove, CLOTH);
  add(loft([[-FORE - 0.012, 0.0285, 0.0355], [-FORE + 0.004, 0.0325, 0.0395], [-FORE + 0.02, 0.0335, 0.0395]], C.grey, CLOTH, { rows: 4, seg: 22 }), low);
}

function leg(add, s, n) {
  const up = 'thigh' + n, low = 'shin' + n, foot = 'foot' + n, lost = s > 0, bend = blend(up, low, -THIGH, 0.085);
  const knee = (x, y) => { const h = smoothstep(y, -0.13, 0.07); return h > 0 ? [['hips', h], [up, 1 - h]] : bend(x, y); };
  const end = lost ? -THIGH - 0.2 : -THIGH - SHIN + 0.02, dirt = gi((y) => 0.08 + 0.4 * smoothstep(-y, THIGH + 0.12, THIGH + SHIN) + 0.35 * bell(0, y, 0, -THIGH, 1, 0.06));
  add(loft([[end, lost ? 0.07 : 0.056, lost ? 0.078 : 0.063, -0.002], [-THIGH - 0.24, 0.063, 0.073, -0.006], [-THIGH - 0.12, 0.07, 0.081, -0.01], [-THIGH, 0.067, 0.076, 0.001], [-0.28, 0.076, 0.086, 0.003], [-0.16, 0.086, 0.1, 0.002], [-0.04, 0.096, 0.116, -0.004], [0.04, 0.093, 0.12, -0.006], [0.1, 0.08, 0.11, -0.002]].filter((r, i) => !i || r[0] > end + 0.02), (x, y, z, c) => { dirt(x, y, z, c); stripe(c, y + (lost ? 0.3 : 0.2) - s * x * 0.7 - z * 0.12, 0.028); }, CLOTH, {
    rows: 80, seg: 34, n: 2.15, rag: lost ? 0.08 : 0, shape: (v) => {
      const r = Math.hypot(v.x, v.z) || 1, out = 0.005 * Math.sin(v.y * 125 + v.x * 22) * bell(0, v.y, 0, -THIGH - 0.03, 1, 0.08) * (v.z < 0 ? 1 : 0.5) + 0.0035 * Math.sin(v.y * 60 - v.x * 40) * bell(0, v.y, 0, -0.13, 1, 0.09);
      v.x *= 1 + out / r; v.z *= 1 + out / r;
    },
  }), up, knee);
  if (lost) { shank(add, s, n, col, true); return; }
  // Soft boot, tied round the shin, with a big toe of its own
  const ankle = blend(low, foot, -SHIN + 0.012, 0.045);
  add(loft([[-0.508, 0.058, 0.132, 0.046], [-0.49, 0.064, 0.139, 0.047], [-0.46, 0.062, 0.122, 0.036], [-0.43, 0.054, 0.083, 0.012], [-0.4, 0.05, 0.063, 0], [-0.34, 0.053, 0.063, -0.003], [-0.25, 0.066, 0.077, -0.006]], (x, y, z, c) => {
    c.copy(col.suit).lerp(col.suitDark, 0.45).lerp(col.soil, 0.6 * smoothstep(-y, 0.45, 0.5));
    if (z > 0.1) c.lerp(col.ink, 1 - smoothstep(Math.abs(x + s * 0.02), 0.002, 0.007));
  }, CLOTH, { rows: 26, seg: 34, n: 2.2, shape: (v) => { v.x *= lerp(1, lerp(0.8, 1.06, smoothstep(v.z, -0.05, 0.09)), smoothstep(-v.y, 0.42, 0.47)); } }), low, ankle);
  for (const y of [-0.285, -0.315, -0.345]) { const pts = []; for (let i = 0; i < 12; i++) { const t = (i / 12) * Math.PI * 2; pts.push(V(Math.cos(t) * 0.06, y + 0.012 * Math.sin(t), -0.004 + Math.sin(t) * 0.07)); } add(tube(pts, 0.0085, C.grey, CLOTH, true, 24), low); }
}

export function nonja(add) {
  torso(add); head(add); mouth(add, false); mouth(add, true);
  for (const [n, s] of [['L', -1], ['R', 1]]) { arm(add, s, n); leg(add, s, n); }
}
nonja.far = [0.3, 0.03]; // seen from afar: fewer, cleaner shapes, no lettering
