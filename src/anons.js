// Cult of Anons: four men from the collection, unburied. They share a head
// and a cut of clothes (benny.js), and differ in everything worn on top.
import * as THREE from 'three';
import { rng } from './sphere.js';
import {
  Q, q, V, PLAIN, SKIN, CLOTH, FINE, HAIR, FUR, GLOW, bell, spine, palette, tint,
  loft, surface, cloth, oval, place, ball, tube, sweep, curve, stitches, at,
} from './zombie.js';
import { suited, TORSO } from './benny.js';

const { lerp, clamp, smoothstep } = THREE.MathUtils;
const BASE = { ink: '#0a0a0c', wound: '#4a1520', bone: '#d9d2b4', soil: '#4b3a34', nail: '#3a3a2c', tooth: '#d8cf9f', mouth: '#1c070b', blind: '#b9c6dd', eye: '#f0f0e6' };

// --- Head -------------------------------------------------------------------
const HEAD = [[-0.222, 0.05, 0.044, 0.058], [-0.208, 0.084, 0.082, 0.046], [-0.165, 0.112, 0.128, 0.022], [-0.11, 0.126, 0.148, 0.01], [-0.04, 0.136, 0.158, 0.002], [0.05, 0.142, 0.165, -0.006], [0.13, 0.138, 0.16, -0.012], [0.19, 0.112, 0.13, -0.016], [0.225, 0.068, 0.08, -0.018], [0.238, 0.02, 0.024, -0.018]];
const ROUND = 2.35, EYE = 0.054, EYE_Y = 0.016;
const features = (x, y) => { const a = Math.abs(x); return -0.015 * bell(a, y, EYE, 0.014, 0.04, 0.026) + 0.01 * bell(a, y, 0.095, -0.035, 0.032, 0.02) - 0.014 * bell(a, y, 0.09, -0.1, 0.026, 0.036) + 0.009 * bell(a, y, 0.045, 0.054, 0.06, 0.018) + 0.01 * bell(x, y, 0, -0.185, 0.042, 0.024) + 0.006 * bell(x, y, 0, -0.1, 0.05, 0.02); };
const flat = surface(HEAD, ROUND), face = (x, y) => flat(x, y) + features(x, y);
const angle = (x, z) => THREE.MathUtils.radToDeg(Math.abs(Math.atan2(x, z)));
// Lowest point hair grows at, by angle from the front
const LINE = [[0, 0.128], [32, 0.132], [48, 0.1], [60, 0.05], [68, -0.03], [82, -0.035], [90, 0.045], [108, 0.055], [122, -0.02], [140, -0.1], [180, -0.13]];
const hairline = (x, z) => { const a = angle(x, z), i = Math.max(1, LINE.findIndex((h) => h[0] >= a)), [a0, y0] = LINE[i - 1], [a1, y1] = LINE[i]; return lerp(y0, y1, smoothstep(a, a0, a1)); };
// 1 where the beard grows: jaw, chin and upper lip, round the mouth
const beardAt = (x, y, z) => {
  const a = Math.abs(x), edge = lerp(-0.112, -0.02, smoothstep(a, 0.045, 0.125)), jaw = smoothstep(edge - y, -0.008, 0.016) * smoothstep(z, -0.02, 0.03);
  const lip = bell(a, y, 0.026, -0.089, 0.036, 0.013) > 0.45 && z > 0 ? 1 : 0, gap = 1 - smoothstep(Math.hypot(x / 0.04, (y + 0.122) / 0.022), 0.8, 1.1);
  return Math.max(lip, jaw * (1 - gap));
};

// look.paint(x, y, z, c): make-up over the skin. brow: inner end up for the sad ones.
function head(add, c0, { paint = null, bald = false, beard = 0, brow = 0.2, eyes = true, crop = true } = {}) {
  const col = palette(c0), z = face;
  add(loft(HEAD, (x, y, zz, c) => {
    const front = smoothstep(zz, -0.04, 0.06), a = Math.abs(x);
    c.lerpColors(col.skinDark, col.skin, smoothstep(zz, -0.2, 0.04) * (0.6 + 0.4 * smoothstep(y, -0.24, -0.1)));
    paint?.(x, y, zz, c);
    c.lerp(col.skinDark, front * (0.65 * bell(a, y, EYE, 0.006, 0.045, 0.03) + 0.6 * bell(a, y, 0.092, -0.1, 0.03, 0.035)));
    if (!bald && crop) c.lerp(col.hair, smoothstep(y - hairline(x, zz), -0.03, 0.012) * 0.95);
    if (beard) c.lerp(col.hair, beardAt(x, y, zz) * beard);
  }, SKIN, { seg: 64, rows: 62, n: ROUND, shape: (v) => { if (v.z > 0.02) v.z += features(v.x, v.y) * smoothstep(v.z, 0.02, 0.09); } }), 'skull');

  // Nose: one ridge, two wings
  const skin = (x, y, zz, c) => { c.copy(col.skin); paint?.(x, y, zz, c); }, at2 = (y, up) => V(0, y, z(0, y) + up);
  add(tint(sweep(curve([at2(0.048, -0.006), at2(0.012, 0.008), at2(-0.026, 0.02), at2(-0.052, 0.028), at2(-0.068, 0.012)], 14), (t) => lerp(0.0125, 0.0215, smoothstep(t, 0.2, 0.8)) * (1 - 0.4 * smoothstep(t, 0.88, 1)), { sides: q(12, 7), color: C0 }), skin, SKIN), 'skull');
  for (const s of [-1, 1]) {
    add(place(ball(9, 7), skin, SKIN, s * 0.0185, -0.057, z(0.0185, -0.057) + 0.007, 0.0115, 0.0105, 0.014), 'skull');
    add(place(ball(6, 5), c0.ink, PLAIN, s * 0.0115, -0.0675, z(0.0115, -0.067) + 0.011, 0.0055, 0.003, 0.006), 'skull');
    // Ears
    const ex = s * 0.145, rim = [], bitten = s < 0;
    for (let i = 0; i <= 10; i++) { const a = lerp(bitten ? 0.9 : -0.5, 4.1, i / 10); rim.push(V(ex + s * (0.011 + 0.012 * Math.sin(a * 0.75)), -0.005 + Math.sin(a) * 0.04, -0.024 + Math.cos(a) * -0.026)); }
    add(tint(sweep(rim, (t) => 0.009 * (1 - 0.5 * t ** 4), { sides: q(7, 4), color: C0 }), skin, SKIN), 'skull');
    add(place(ball(10, 8), c0.skinDark, SKIN, ex + s * 0.006, -0.006, -0.024, 0.011, 0.037, 0.026, 0, s * 0.3, 0), 'skull');
    add(place(ball(8, 6), skin, SKIN, ex + s * 0.005, -0.043, -0.012, 0.01, 0.014, 0.011), 'skull');

    if (eyes) {
      const x = s * EYE, y = EYE_Y, blind = s > 0;
      add(oval(z, x, y, 0.037, 0.0225, 0.003, c0.ink), 'skull');
      add(oval(z, x, y - 0.001, 0.032, 0.0175, 0.005, (px, py, pz, c) => c.set(blind ? c0.blind : c0.eye).lerp(col.wound, 0.4 * smoothstep(Math.hypot((px - x) / 0.032, (py - y) / 0.0175), 0.6, 1.05)), PLAIN, { dome: 0.009 }), 'skull');
      add(oval(z, x, y, 0.0165, 0.0165, 0.013, blind ? '#5b4dff' : c0.iris || '#3c2c20', blind ? GLOW : PLAIN, { dome: 0.002 }), 'skull');
      add(oval(z, x, y, 0.0085, 0.009, 0.0155, blind ? '#cfcaff' : c0.ink, blind ? GLOW : PLAIN), 'skull');
      if (!blind) add(oval(z, x + 0.006, y + 0.005, 0.0035, 0.004, 0.018, '#ffffff'), 'skull');
      // Tired lids, slanting the way his brows do
      add(oval(z, x, y, 0.038, 0.0235, 0.0125, (px, py, pz, c) => { c.copy(col.skinDark); paint?.(px, py, pz, c); c.lerp(col.ink, 0.15); }, SKIN, { from: 0.25, dome: 0.007 }), 'skull');
      const ly = y + 0.0235 * 0.25; add(sweep(curve([-1, -0.4, 0.4, 1].map((u) => V(x + u * 0.037, ly, z(x + u * 0.037, ly) + 0.014 + 0.007 * (1 - u * u))), 9), () => 0.0034, { sides: 5, color: c0.ink }), 'skull');
      add(sweep(curve([-1, 0, 1].map((u) => V(x + u * 0.03, y - 0.032 + u * u * 0.008, z(x + u * 0.03, y - 0.032) + 0.002)), 7), (t) => 0.0025 * Math.sin(Math.PI * clamp(t, 0.06, 0.94)), { sides: 4, color: c0.skinDark }), 'skull');
    }
    // Brows: heavy strokes of ink
    const B = [[0.018, 0.046 + brow * 0.05], [0.042, 0.058 + brow * 0.02], [0.068, 0.06 - brow * 0.03], [0.1, 0.045 - brow * 0.09]].map(([x, y]) => V(s * x, y, z(s * x, y) + 0.009));
    add(sweep(curve(B, 12), (t) => 0.0135 * Math.sin(Math.PI * clamp(0.2 + t * 0.78, 0, 1)) ** 0.8, { sides: 7, flat: 0.7, color: c0.brow || c0.hair, kind: HAIR }), 'skull');
    add(sweep([V(s * 0.009, 0.03, z(s * 0.009, 0.03) + 0.003), V(s * 0.0115, 0.05, z(s * 0.0115, 0.05) + 0.003), V(s * 0.009, 0.068, z(s * 0.009, 0.068) + 0.001)], (t) => 0.0026 * Math.sin(Math.PI * clamp(t, 0.1, 0.9)), { sides: 4, color: c0.skinDark }), 'skull');
  }
  // Hole in one cheek, a seam in the other
  add(oval(z, -0.086, -0.085, 0.024, 0.018, 0.0035, c0.wound), 'skull');
  add(oval(z, -0.086, -0.085, 0.0185, 0.013, 0.0055, c0.mouth), 'skull');
  for (let i = 0; i < 4; i++) { const tx = -0.099 + i * 0.0088; for (const k of [-1, 1]) add(place(ball(6, 5), c0.tooth, PLAIN, tx, -0.085 + k * 0.0055, z(tx, -0.085) + 0.006, 0.0042, 0.0052, 0.0035), 'skull'); }
  stitches(add, 'skull', z, [[0.066, -0.05], [0.09, -0.025], [0.112, 0.02]], 5, 0.011);

  for (const open of [false, true]) {
    const bone = open ? 'scream' : 'pout', cy = open ? -0.128 : -0.12, put = (g) => add(g, 'skull', bone);
    if (!open) {
      put(oval(z, 0, cy - 0.009, 0.034, 0.009, 0.004, c0.lip || c0.skinDark, SKIN, { dome: 0.004 }));
      put(sweep(curve([[-0.044, -0.004], [-0.02, 0.002], [0, 0], [0.02, 0.002], [0.044, -0.004]].map(([x, y]) => V(x, cy + y, z(x, cy + y) + 0.006)), 12), (t) => 0.0038 * Math.sin(Math.PI * clamp(0.1 + t * 0.8, 0, 1)), { sides: 5, color: c0.ink }));
      continue;
    }
    put(oval(z, 0, cy, 0.041, 0.046, 0.006, c0.ink)); put(oval(z, 0, cy, 0.036, 0.041, 0.009, c0.mouth));
    put(place(ball(9, 7), c0.wound, PLAIN, 0.003, cy - 0.026, z(0, cy - 0.026) + 0.012, 0.022, 0.013, 0.009));
    for (let i = 0; i < 6; i++) for (const k of [-1, 1]) { if (i === (k > 0 ? 4 : 1)) continue; const x = (i - 2.5) * 0.0108, y = cy + k * (0.034 - x * x * 11); put(place(ball(7, 6), c0.tooth, PLAIN, x, y, z(x, y) + 0.013, 0.0058, 0.0095 + (i % 2) * 0.003, 0.005, 0, 0, (i % 3 - 1) * 0.18)); }
  }
}
const C0 = '#fff';

// Short hairs lying on the face or the scalp. where: () => [x, y] on the front
function whiskers(add, col, n, len, wide, lift, seed) {
  const rand = rng(seed); n = q(n, 24);
  for (let i = 0, t = 0; i < n && t < n * 20; t++) {
    const x = (rand() * 2 - 1) * 0.108, y = lerp(-0.215, -0.02, rand()), zz = face(x, y);
    if (!(zz > 0) || beardAt(x, y, zz) < 0.7) continue;
    i++;
    const l = len * (0.7 + rand() * 0.6), dx = x * 3.2 * len + (rand() - 0.5) * 0.4 * len, k = 0.7 + rand() * 0.7;
    const a = V(x, y, zz - 0.002), b = V(x + dx * 0.5, y - l * 0.5, Math.max(zz - 0.02, face(clamp(x, -0.1, 0.1), Math.max(-0.2, y - l * 0.5))) + lift), c = V(x + dx, y - l, b.z - 0.004);
    add(sweep(curve([a, b, c], 5), (u) => wide * (Q < 1 ? 1.8 : 1) * (1 - u * 0.85), { sides: 4, flat: 0.6, color: (u, j, o) => o.copy(col.hair).lerp(col.hairLight, u * 0.6).multiplyScalar(k), kind: HAIR }), 'skull');
  }
}
// A close shell over the skull, above a line that may wave
const cap = (add, lift, line, color, kind, secs = HEAD) => add(loft(secs.filter((s) => s[0] > -0.17), color, kind, { seg: 60, rows: 46, n: ROUND, shape: (v) => {
  const up = smoothstep(v.y - line(v.x, v.z), -0.006, 0.02), r = Math.hypot(v.x, v.y * 0.6, v.z) || 1, o = lerp(-0.016, lift, up) / r;
  v.x *= 1 + o; v.z *= 1 + o; v.y += Math.max(0, v.y) * o;
} }), 'skull');
// What every jacket has in common
const z0 = surface(TORSO, 2.5), b0 = surface(TORSO, 2.5, -1);
const ring = (r, n, fn) => Array.from({ length: n }, (_, i) => fn((i / n) * Math.PI * 2, r));

// --- 1. The red one: pinstripes, an orange tie, a face painted on ------------
const RED = { ...BASE, skin: '#b9672a', skinDark: '#5b2416', hair: '#1c0f0c', brow: '#120809', lip: '#8d4a48', suit: '#25242f', suitDark: '#121119', lapel: '#2d2b38', shirt: '#cfc4dc', shirtDark: '#8078a0', tie: '#f29a1f', tieDark: '#c2660f', shoe: '#14121a' };
export function anonRed(add) {
  suited(add, RED);
  const red = new THREE.Color('#c20f22'), pale = new THREE.Color('#d9b3ae'), put = (g) => add(g, 'chest', spine), rand = rng(5);
  head(add, RED, { bald: true, brow: 0.55, paint: (x, y, z, c) => {
    const front = smoothstep(z, 0.0, 0.06), ragged = 0.012 * Math.sin(x * 60) + 0.007 * Math.sin(x * 143 + 1);
    c.lerp(red, front * smoothstep(0.125 + ragged - y, 0, 0.02) * smoothstep(y + ragged, -0.062, -0.04));
    c.lerp(pale, front * smoothstep(-0.052 - ragged - y, 0, 0.016) * smoothstep(0.1 - Math.abs(x), -0.01, 0.02));
  } });
  // Chalk stripes, half rubbed off
  for (const [surf, dir] of [[z0, 1], [b0, -1]]) for (let i = -6; i <= 6; i++) {
    const x = i * 0.034;
    if (dir > 0 && Math.abs(x) < 0.09) continue;
    for (let y = -0.2; y < 0.45; y += 0.07 + rand() * 0.06) {
      const l = 0.03 + rand() * 0.05, zz = (yy) => surf(x, yy) + dir * 0.0075;
      if (Math.abs(x) > at(TORSO, y)[0] * 0.93 || Q < 0.35) continue;
      put(sweep([V(x, y, zz(y)), V(x, y + l / 2, zz(y + l / 2)), V(x, y + l, zz(y + l))], (t) => 0.0017 * (1 - 0.5 * Math.abs(t - 0.5)), { sides: 4, color: '#b9b4c6', kind: PLAIN }));
    }
  }
}
anonRed.far = [0.3, 0.03];

// --- 2. Denim: cropped hair, goatee, dark glasses, a silver chain ------------
const DENIM = { ...BASE, skin: '#b98e7e', skinDark: '#6b4c46', hair: '#0e0d10', hairLight: '#2c2a30', lip: '#8d5f58', suit: '#363c50', suitDark: '#1b1e2b', lapel: '#424a62', shirt: '#d6d1c6', shirtDark: '#98938a', shoe: '#17181d' };
const TEE = (y) => lerp(0.062, 0.084, smoothstep(y, 0.1, 0.5));
function tee(add, look, neck = 0.515) { // round neck of the T-shirt
  add(tube(ring(0, 18, (a) => V(Math.cos(a) * 0.098, neck + 0.035 * (0.5 - 0.5 * Math.sin(a)), -0.006 + Math.sin(a) * 0.104)), 0.011, look.shirt, FINE, true, 40), 'chest', 'upper');
}
// Frames: one shape per lens, hinged to the ears
function glasses(add, color, lens, shape, r) {
  const gz = (x) => face(0, 0.012) + 0.012 - Math.abs(x) * Math.abs(x) * 3.2;
  for (const s of [-1, 1]) {
    const cx = s * 0.06, pts = ring(0, 20, (a) => { const [x, y] = shape(a); return V(cx + x, 0.013 + y, gz(cx + x) + 0.004); });
    add(tube(pts, r, color, PLAIN, true, 44), 'skull');
    const w = Math.max(...pts.map((p) => p.x)) - cx, h = Math.max(...pts.map((p) => p.y)) - 0.013, glass = (x) => gz(x) + 0.002;
    const half = (y) => { let best = 0; for (let i = 0; i < 64; i++) { const [x, yy] = shape((i / 64) * Math.PI * 2); if (Math.abs(yy - (y - 0.013)) < h * 0.07) best = Math.max(best, Math.abs(x)); } return best || w * 0.4; };
    add(cloth(glass, 0.013 - h * 0.97, 0.013 + h * 0.97, (y) => cx - half(y), (y) => cx + half(y), 0.001, (x, y, zz, c) => c.set(lens).lerp(new THREE.Color('#8d8f9c'), 0.55 * smoothstep(Math.sin((x * 1.3 + y) * 95 + 1), 0.55, 0.8)), PLAIN, { rows: 10, cols: 10, dome: 0.004 }), 'skull');
    if (s > 0) { add(oval(glass, cx, 0.012, 0.0165, 0.0165, 0.0065, '#5b4dff', GLOW), 'skull'); add(oval(glass, cx, 0.012, 0.0085, 0.009, 0.009, '#cfcaff', GLOW), 'skull'); } else {
      for (const [a, b] of [[[-0.018, 0.02], [0.004, 0.002]], [[0.004, 0.002], [0.022, -0.012]], [[0.004, 0.002], [-0.006, -0.022]]]) add(sweep([a, b].map(([x, y]) => V(cx + x, 0.013 + y, glass(cx + x) + 0.005)), () => 0.0012, { sides: 4, color: '#c9ccd6' }), 'skull'); // cracked
    }
    add(sweep(curve([V(s * (0.06 + w), 0.022, gz(0.06 + w) + 0.003), V(s * 0.138, 0.022, 0.07), V(s * 0.15, 0.018, -0.005), V(s * 0.151, -0.004, -0.03)], 10), (t) => r * (1.5 - 0.6 * t), { sides: 6, color }), 'skull');
  }
  add(sweep(curve([V(-0.022, 0.018, gz(0.022) + 0.005), V(0, 0.026, gz(0) + 0.01), V(0.022, 0.018, gz(0.022) + 0.005)], 7), () => r, { sides: 6, color }), 'skull');
}
export function anonDenim(add) {
  const col = palette(DENIM), put = (g) => add(g, 'chest', spine);
  suited(add, DENIM, { tie: false, lapels: false, buttons: false, open: TEE });
  head(add, DENIM, { beard: 0.95, brow: 0.35, eyes: false });
  cap(add, 0.011, (x, z) => hairline(x, z) + 0.035 * smoothstep(angle(x, z), 40, 70), (x, y, z, c) => c.copy(col.hair).lerp(col.hairLight, 0.5 * smoothstep(Math.sin(x * 170 + z * 120) * Math.sin(y * 190), 0.2, 1)), HAIR);
  whiskers(add, col, 300, 0.012, 0.0032, 0.002, 21);
  const u = (a) => { const c = Math.cos(a), s = Math.sin(a), k = (v) => Math.sign(v) * Math.abs(v) ** 0.45; return [k(c) * 0.046, k(s) * 0.0255]; };
  glasses(add, '#1b1c24', '#17161d', u, 0.0042);
  for (const [x, y] of [[-0.162, -0.05], [-0.165, -0.034]]) add(tube(ring(0, 10, (a) => V(x + Math.cos(a) * 0.004, y + Math.sin(a) * 0.0105, -0.012 + Math.cos(a) * 0.0105)), 0.0032, '#cfd3da', PLAIN, true, 18), 'skull');
  tee(add, DENIM);
  // Silver links over the T-shirt
  const links = 17; for (let i = 0; i < links; i++) { const t = (i / (links - 1)) * 2 - 1, x = t * 0.088, y = 0.452 + 0.06 * t * t; put(place(ball(7, 5), i % 2 ? '#d9dce2' : '#a9adb8', PLAIN, x, y, z0(x, y) + 0.014, 0.0078, 0.0055, 0.0055, 0, 0, t * 0.6)); }
  // Chest pockets with a flap and a stud, seams in a paler thread
  for (const s of [-1, 1]) {
    const L = 0.105, R = 0.186, xs = s > 0 ? [() => L, () => R] : [() => -R, () => -L], P = (x, y, up = 0.012) => V(s * x, y, z0(s * x, y) + up);
    put(cloth(z0, 0.215, 0.34, ...xs, 0.008, (x, y, z, c) => c.copy(col.suit).lerp(col.suitDark, 0.25), CLOTH, { rows: 5, cols: 5 }));
    put(cloth(z0, 0.305, 0.35, ...xs, 0.016, (x, y, z, c) => c.copy(col.lapel), CLOTH, { rows: 3, cols: 5, dome: 0.003 }));
    put(sweep(curve([P(L, 0.35), P(L, 0.308), P((L + R) / 2, 0.292, 0.016), P(R, 0.308), P(R, 0.35)], 14), () => 0.0035, { sides: 5, color: DENIM.suitDark, kind: CLOTH }));
    put(place(ball(8, 6), '#8b909c', PLAIN, s * (L + R) / 2, 0.312, z0(s * 0.145, 0.312) + 0.019, 0.0085, 0.0085, 0.005));
    const front = [-0.19, -0.08, 0.05, 0.18, 0.32, 0.42].map((y) => P(TEE(y) + 0.004, y, 0.01));
    put(sweep(curve(front, 18), () => 0.0075, { sides: 6, flat: 0.6, color: DENIM.lapel, kind: CLOTH }));
    for (const y of [-0.12, 0.0, 0.12, 0.24]) put(place(ball(8, 6), '#8b909c', PLAIN, s * (TEE(y) + 0.02), y, z0(TEE(y) + 0.02, y) + 0.008, 0.0078, 0.0078, 0.005));
  }
}
anonDenim.far = [0.3, 0.03];

// --- 3. Beanie and round glasses, a long black coat ---------------------------
const COAT = { ...BASE, skin: '#d3a08a', skinDark: '#80564c', hair: '#1f1713', hairLight: '#4a382c', lip: '#a96f66', suit: '#303235', suitDark: '#17181b', lapel: '#3a3d41', shirt: '#dcdde2', shirtDark: '#9b9da8', shoe: '#1b1714' };
export function anonBeanie(add) {
  const col = palette(COAT), wool = new THREE.Color('#5a4740'), deep = new THREE.Color('#33261f');
  suited(add, COAT, { tie: false });
  head(add, COAT, { beard: 0.75, brow: 0.6, eyes: false });
  whiskers(add, col, 460, 0.014, 0.0028, 0.003, 8);
  glasses(add, '#dfe2e6', '#2b2220', (a) => [Math.cos(a) * 0.039, Math.sin(a) * 0.039], 0.0052);
  tee(add, COAT, 0.5);
  const knit = (x, y, z, c) => c.copy(wool).lerp(deep, 0.55 * smoothstep(Math.sin(Math.atan2(x, z) * 34), -0.2, 1) + 0.25 * smoothstep(-z, 0, 0.15)).lerp(col.soil, 0.4 * smoothstep(Math.sin(x * 50 + y * 64 + z * 41), 0.7, 1));
  const rib = (d) => (v) => { const r = Math.hypot(v.x, v.z) || 1, o = (d * Math.sin(Math.atan2(v.x, v.z) * 34)) / r; v.x *= 1 + o; v.z *= 1 + o; };
  add(loft([[0.1, 0.15, 0.176, -0.012], [0.16, 0.158, 0.182, -0.016], [0.22, 0.135, 0.154, -0.022], [0.265, 0.085, 0.096, -0.03], [0.284, 0.02, 0.022, -0.034]], knit, FINE, { seg: 68, rows: 18, n: 2.2, shape: rib(0.0035) }), 'skull');
  add(loft([[0.07, 0.142, 0.168, -0.01], [0.076, 0.162, 0.188, -0.01], [0.105, 0.168, 0.194, -0.012], [0.135, 0.168, 0.194, -0.013], [0.145, 0.15, 0.175, -0.014]], knit, FINE, { seg: 68, rows: 14, n: 2.2, shape: rib(0.0045) }), 'skull');
  // Coat skirts, split at the front, moving with his thighs
  for (const s of [-1, 1]) {
    const n = s < 0 ? 'L' : 'R', pos = [], idx = [], rows = q(12, 6), cols = q(14, 8);
    for (let r = 0; r <= rows; r++) for (let c = 0; c <= cols; c++) { const t = r / rows, a = lerp(0.18, Math.PI - 0.02, c / cols), w = lerp(0.222, 0.262, t), d = lerp(0.158, 0.2, t), tear = r === rows ? 0.03 * Math.abs(Math.sin(c * 2.6)) : 0; pos.push(s * Math.sin(a) * w, lerp(-0.12, -0.56, t) + tear, Math.cos(a) * d + 0.006 * Math.sin(c * 2.2) * t); if (r < rows && c < cols) { const i = r * (cols + 1) + c, j = i + cols + 1; idx.push(i, j, i + 1, i + 1, j, j + 1); idx.push(i, i + 1, j, i + 1, j + 1, j); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(s > 0 ? idx : idx); g.computeVertexNormals();
    const nrm = g.attributes.normal, p = g.attributes.position; for (let i = 0; i < p.count; i++) { const l = Math.hypot(p.getX(i), p.getZ(i)); nrm.setXYZ(i, p.getX(i) / l, 0.1, p.getZ(i) / l); }
    add(tint(g, (x, y, z, c) => c.copy(col.suit).lerp(col.suitDark, 0.3 + 0.3 * Math.sin(Math.atan2(x, z) * 9)).lerp(col.soil, 0.5 * smoothstep(-y, 0.35, 0.56)), CLOTH), 'hips', (x, y) => { const l = 0.62 * smoothstep(-y, 0.12, 0.42) * smoothstep(Math.abs(x), 0.0, 0.1); return [['hips', 1 - l], ['thigh' + n, l]]; });
  }
}
anonBeanie.far = [0.3, 0.03];

// --- 4. The king: gold to the skin, ermine, a crown that outlived him ---------
const KING = { ...BASE, skin: '#b99a22', skinDark: '#6a5510', hair: '#2f2409', hairLight: '#6a5218', lip: '#8a6d18', iris: '#e6b400', suit: '#2b2921', suitDark: '#15140f', lapel: '#35322a', shirt: '#3a372c', shirtDark: '#1d1b15', shoe: '#2a2010' };
export function king(add) {
  const col = palette(KING), gold = new THREE.Color('#f2c414'), dark = new THREE.Color('#8f6a08'), velvet = new THREE.Color('#8a1208'), wine = new THREE.Color('#420805'), put = (g) => add(g, 'chest', spine);
  suited(add, KING, { tie: false, lapels: false, buttons: false });
  head(add, KING, { beard: 0.95, brow: 0.5, crop: true });
  whiskers(add, col, 420, 0.036, 0.0048, 0.01, 3);
  for (const s of [-1, 1]) add(sweep(curve([V(0, -0.084, face(0, -0.084) + 0.012), V(s * 0.03, -0.088, face(0.03, -0.088) + 0.015), V(s * 0.062, -0.106, face(0.062, -0.106) + 0.012), V(s * 0.082, -0.1, face(0.082, -0.1) + 0.012)], 12), (t) => 0.0135 * (1 - t) ** 0.6 + 0.001, { sides: 7, color: (t, j, c) => c.copy(col.hair).lerp(col.hairLight, 0.4 * (j % 2)), kind: HAIR }), 'skull');
  // Hair to the collar, in heavy locks
  const rand = rng(12), N = q(90, 30);
  for (let i = 0; i < N; i++) {
    const a = lerp(0.95, Math.PI * 2 - 0.95, i / (N - 1)), long = 0.8 + rand() * 0.35, out = 0.012 + rand() * 0.022, P = (y, up) => { const [w, d, cz] = at(HEAD, Math.max(-0.14, y)); return V(Math.sin(a) * (w + up), y, cz + Math.cos(a) * (d + up)); };
    add(sweep(curve([P(0.16, 0.006), P(0.07, out + 0.006), P(-0.05, out + 0.012), P(-0.15, out + 0.006 + 0.02 * Math.sin(i)), P(-0.15 - 0.1 * long, out + 0.03 * rand())], 10), (t) => (Q < 1 ? 0.024 : 0.0135) * Math.sin(Math.PI * clamp(0.25 + t * 0.73, 0, 1)), { sides: 5, flat: 0.6, color: (t, j, c) => c.copy(col.hair).lerp(col.hairLight, (0.15 + 0.5 * (j % 2)) * (0.4 + rand() * 0.2)), kind: HAIR }), 'skull');
  }
  for (let i = 0; i < 9; i++) { const x = lerp(-0.1, 0.1, i / 8); add(sweep(curve([V(x, 0.13, face(x, 0.13) + 0.006), V(x + 0.008, 0.1, face(x, 0.1) + 0.018), V(x + 0.022, 0.066 + 0.02 * Math.abs(Math.sin(i * 2)), face(x, 0.07) + 0.012)], 7), (t) => 0.014 * (1 - t) ** 0.7, { sides: 5, flat: 0.6, color: KING.hair, kind: HAIR }), 'skull'); }

  // Crown
  const shine = (x, y, z, c) => c.copy(gold).lerp(dark, 0.55 * smoothstep(Math.sin(Math.atan2(x, z) * 5 + y * 22), -0.1, 0.9)), tilt = (g) => add(g.rotateZ(0.07).translate(0, 0.004, -0.012), 'skull'), W = 0.168, D = 0.188;
  tilt(loft([[0.112, W - 0.01, D - 0.01], [0.114, W + 0.006, D + 0.006], [0.132, W + 0.006, D + 0.006], [0.134, W - 0.01, D - 0.01]], '#7d140c', FINE, { seg: 48, rows: 6, n: 2.1 }));
  tilt(loft([[0.132, W - 0.004, D - 0.004], [0.134, W + 0.001, D + 0.001], [0.188, W + 0.006, D + 0.006], [0.19, W - 0.004, D - 0.004]], shine, PLAIN, { seg: 48, rows: 8, n: 2.1 }));
  tilt(loft([[0.17, W - 0.008, D - 0.008], [0.22, W - 0.012, D - 0.012], [0.262, W * 0.66, D * 0.66], [0.276, 0.02, 0.02]], (x, y, z, c) => c.copy(velvet).lerp(wine, 0.5 * smoothstep(Math.sin(Math.atan2(x, z) * 8), 0, 1)), FINE, { seg: 40, rows: 12, n: 2.1 }));
  for (let i = 0; i < 8; i++) {
    if (i === 3) continue; // snapped off
    const a = (i / 8) * Math.PI * 2, turn = (g) => tilt(g.rotateY(a)), r = lerp(D, W, Math.abs(Math.sin(a))) + 0.004, up = [0, 0, 1];
    const spike = (pts, w) => turn(sweep(curve(pts, 10), w, { sides: 8, flat: 0.45, normal: (_, o) => o.set(...up), color: (t, j, c) => c.copy(gold).lerp(dark, j % 3 === 0 ? 0.5 : 0), kind: PLAIN }));
    spike([V(0, 0.18, r), V(0, 0.225, r + 0.006), V(0, 0.262, r + 0.008), V(0, 0.305, r + 0.004)], (t) => 0.007 + 0.017 * Math.sin(Math.PI * clamp(t * 1.05, 0, 1)) ** 2 * (t > 0.3 ? 1 : 0.6) * (1 - smoothstep(t, 0.85, 1)));
    for (const s of [-1, 1]) spike([V(0, 0.19, r), V(s * 0.026, 0.212, r), V(s * 0.041, 0.236, r + 0.003), V(s * 0.03, 0.25, r + 0.005)], (t) => 0.0105 * (1 - 0.5 * t));
    turn(place(ball(8, 6), '#a3120f', PLAIN, 0, 0.264, r + 0.017, 0.0085, 0.017, 0.007));
    turn(place(ball(8, 6), '#a3120f', PLAIN, 0, 0.205, r + 0.012, 0.009, 0.009, 0.007));
  }
  for (let i = 0; i < q(26, 12); i++) { const a = (i / q(26, 12)) * Math.PI * 2; tilt(place(ball(6, 5), '#efe9d8', PLAIN, Math.sin(a) * (W + 0.006), 0.15, Math.cos(a) * (D + 0.006), 0.0068)); }

  // Breastplate, dented over the ribs
  const PLATE = TORSO.filter((s) => s[0] > -0.1 && s[0] < 0.5).map(([y, w, d, z]) => [y, w + 0.012, d + 0.02, z]), plate = surface(PLATE, 2.3);
  put(loft([[-0.09, 0.2, 0.15, 0], ...PLATE], (x, y, z, c) => c.copy(gold).lerp(dark, 0.8 * smoothstep(Math.sin(x * 34 + 0.6), 0.1, 1) + 0.25 * smoothstep(y, 0.05, -0.08)).lerp(col.soil, 0.2 * smoothstep(Math.sin(x * 23 + y * 31), 0.5, 1)), PLAIN, { seg: 56, rows: 30, n: 2.3, shape: (v) => { if (v.z > 0) { v.z += 0.01 * bell(Math.abs(v.x), v.y, 0.09, 0.3, 0.07, 0.08) - 0.03 * bell(v.x, v.y, -0.09, 0.12, 0.045, 0.06) + 0.007 * bell(v.x, 0, 0, 0, 0.012, 1); } } }));
  for (const y of [0.0, -0.075]) put(sweep(curve([-0.18, -0.09, 0, 0.09, 0.18].map((x) => V(x, y, plate(x, y) + 0.004)), 16), () => 0.006, { sides: 6, color: '#a87c0c' }));

  // Ermine over the shoulders, open at the front, held by a chain
  const snow = new THREE.Color('#f0eee6'), shade = new THREE.Color('#a9a8ae');
  const mantle = [[0.3, 0.315, 0.2, -0.02], [0.36, 0.34, 0.218, -0.02], [0.44, 0.32, 0.205, -0.02], [0.51, 0.235, 0.172, -0.016], [0.56, 0.15, 0.142, -0.01], [0.6, 0.112, 0.122, -0.006]];
  const gape = (x, y) => Math.abs(x) < lerp(0.11, 0.045, smoothstep(y, 0.3, 0.58));
  const fleece = (pos) => { const y = pos.y; return [['upper', smoothstep(y, 0.3, 0.42)], ['chest', 1 - smoothstep(y, 0.3, 0.42)]]; };
  add(loft(mantle, (x, y, z, c) => c.copy(snow).lerp(shade, 0.5 * smoothstep(0.4 - y, 0, 0.1) + 0.3 * smoothstep(Math.sin(x * 70 + y * 60), 0.5, 1)), FUR, { seg: 60, rows: 24, n: 2.1, rag: 0.018, shape: (v) => { const j = 0.008 * Math.sin(v.x * 70 + v.y * 40) * Math.sin(v.y * 90 + v.z * 50); v.x *= 1 + j * 3; v.z *= 1 + j * 3; if (v.z > 0 && gape(v.x, v.y)) v.z = Math.min(v.z, 0.05); } }), 'chest', (x, y) => fleece({ y }));
  const mz = surface(mantle, 2.1), tufts = q(90, 36);
  for (let i = 0; i < tufts; i++) { const a = (i / tufts) * Math.PI * 2, row = i % 2, y = row ? 0.315 : 0.4, [w, d, cz] = at(mantle, y), x = Math.cos(a) * w, z = cz + Math.sin(a) * d; if (z > 0 && gape(x, y)) continue; add(sweep([V(x * 0.97, y + 0.03, cz + (z - cz) * 0.97), V(x * 1.035, y, cz + (z - cz) * 1.035), V(x * 1.03, y - 0.04, cz + (z - cz) * 1.03)], (t) => 0.019 * (1 - t * 0.9), { sides: 5, flat: 0.5, color: i % 9 === 4 ? '#17151a' : '#eae8e0', kind: FUR }), 'chest', (xx, yy) => fleece({ y: yy })); }
  for (const s of [-1, 1]) add(tube(ring(0, 14, (a) => V(s * 0.135 + Math.cos(a) * 0.024, 0.395 + Math.sin(a) * 0.024, mz(0.135, 0.395) + 0.014)), 0.0062, '#d9ab12', PLAIN, true, 26), 'chest', 'upper');
  for (let i = 0; i < 11; i++) { const t = (i / 10) * 2 - 1, x = t * 0.116, y = 0.335 + 0.045 * t * t, z = lerp(plate(x, y) + 0.03, mz(0.135, 0.395) + 0.012, t * t); add(place(new THREE.TorusGeometry(1, 0.36, q(6, 4), q(12, 7)), i % 2 ? '#f0c420' : '#b98a0e', PLAIN, x, y, z, 0.0135, 0.0095, 0.0135, i % 2 ? 1.1 : 0, 0, t * 0.6), 'chest', 'upper'); }
  // The cape, modelled around the bone it swings from
  const pos = [], idx = [], rows = q(22, 8), cols = q(26, 10);
  for (let side = 0; side < 2; side++) for (let r = 0; r <= rows; r++) for (let c = 0; c <= cols; c++) {
    const t = r / rows, u = (c / cols) * 2 - 1, w = lerp(0.25, 0.46, t ** 0.8), tear = r === rows ? 0.07 * Math.abs(Math.sin(c * 1.9)) + 0.03 * (c % 2) : 0;
    pos.push(u * w, 0.0 - t * 1.12 + tear, -0.045 - 0.05 * t + 0.2 * u * u * (1 - 0.45 * t) + 0.03 * Math.sin(u * 13) * t - side * 0.006);
    if (r < rows && c < cols) { const i = side * (rows + 1) * (cols + 1) + r * (cols + 1) + c, j = i + cols + 1; if (side) idx.push(i, i + 1, j, i + 1, j + 1, j); else idx.push(i, j, i + 1, i + 1, j, j + 1); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  add(tint(g, (x, y, z, c) => c.copy(velvet).lerp(wine, 0.65 * smoothstep(Math.sin(x * 28), -0.4, 1)).lerp(col.soil, 0.6 * smoothstep(-y, 0.8, 1.12)), CLOTH), 'tie');
}
king.far = [0.3, 0.03];
