// Kira, the blue kitten, some lives later: huge round eyes, a white muzzle, a
// tuft between the ears, and fur that has seen better days.
import * as THREE from 'three';
import { Q, q, V, PLAIN, SKIN, FUR, GLOW, bell, at, loft, limb, surface, cloth, oval, place, ball, sweep, curve, stitches, palette } from './zombie.js';
import { barrel, along, flank, ribs, paw, mange, teeth } from './beast.js';

const { lerp, clamp, smoothstep } = THREE.MathUtils;
const C = {
  fur: '#1493ea', shade: '#0a55b4', light: '#1493ea', white: '#f1f1e6', rot: '#6f8f78', wound: '#4a1530', bone: '#ddd5b6', claw: '#26303a', soil: '#3d3640', ink: '#060a14',
  nose: '#ee8f96', pink: '#c2566c', mouth: '#23090e', tooth: '#efe8c4',
};
const col = palette(C);

const HEAD = [[-0.2, 0.1, 0.08, 0.02], [-0.18, 0.18, 0.145, 0.01], [-0.12, 0.262, 0.192, 0], [-0.04, 0.287, 0.206, -0.002], [0.05, 0.268, 0.2, -0.006], [0.13, 0.222, 0.176, -0.01], [0.185, 0.15, 0.125, -0.014], [0.215, 0.05, 0.045, -0.014]];
const flat = surface(HEAD, 2.2);
const bumps = (x, y) => 0.052 * bell(x, y, 0, -0.07, 0.07, 0.045) - 0.008 * bell(Math.abs(x), y, 0.115, 0.01, 0.07, 0.06);
const face = (x, y) => flat(x, y) + bumps(x, y);

function head(add) {
  add(loft(HEAD, (x, y, z, c) => c.copy(col.fur).lerp(col.shade, 0.65 * smoothstep(-z, 0.0, 0.17) + 0.45 * smoothstep(-x * 0.6 - y, 0.1, 0.2)), FUR, { seg: 60, rows: 46, n: 2.2, shape: (v) => { if (v.z > 0.02) v.z += bumps(v.x, v.y) * smoothstep(v.z, 0.02, 0.09); } }), 'skull');
  const lock = (pts, r, bone = 'skull', color = C.fur) => add(sweep(curve(pts, 8), (t) => r * Math.sin(Math.PI * clamp(0.3 + t * 0.66, 0, 1)), { sides: 7, color, kind: FUR }), bone);
  // Tuft between the ears, a stray curl on each cheek
  for (const [x, h, r] of [[-0.045, 0.06, 0.026], [0.0, 0.085, 0.03], [0.045, 0.062, 0.026]]) lock([V(x * 0.6, 0.19, 0.0), V(x, 0.2 + h * 0.75, 0.035), V(x * 1.5 - 0.012, 0.2 + h, 0.085), V(x * 1.7 - 0.02, 0.2 + h * 0.6, 0.12)], r);
  for (const s of [-1, 1]) for (const [y, l] of [[-0.03, 0.042], [-0.075, 0.034]]) lock([V(s * 0.265, y + 0.02, 0.03), V(s * 0.297, y, 0.02), V(s * (0.29 + l), y - 0.012, 0.005)], 0.021);

  for (const s of [-1, 1]) {
    const bone = s < 0 ? 'earL' : 'earR', torn = s > 0, secs = [[-0.07, 0.1, 0.052, 0], [0.0, 0.1, 0.05, 0], [0.07, 0.07, 0.036, 0], [0.13, 0.035, 0.02, 0], ...(torn ? [[0.137, 0.026, 0.014, 0]] : [[0.165, 0.011, 0.009, 0], [0.175, 0.003, 0.003, 0]])];
    const turn = (g) => g.rotateZ(-s * 0.36).rotateY(s * 0.2).translate(s * 0.02, 0, 0), z = surface(secs, 2.1);
    add(turn(loft(secs, (x, y, zz, c) => c.copy(col.fur).lerp(col.shade, 0.5 * smoothstep(-zz, 0, 0.03)), FUR, { seg: 22, rows: 12, n: 2.1 })), bone);
    add(turn(cloth(z, -0.035, 0.115, (y) => -0.072 * (1 - (y + 0.035) / 0.18), (y) => 0.072 * (1 - (y + 0.035) / 0.18), 0.005, (x, y, zz, c) => c.copy(col.shade).lerp(col.pink, torn ? 0.45 : 0.12), SKIN, { rows: 6, cols: 5 })), bone);
    if (torn && Q > 0.5) add(turn(sweep(curve([V(0.045, 0.11, 0.012), V(0.01, 0.075, 0.034), V(0.03, 0.045, 0.044)], 6), (t) => 0.012 * (1 - t), { sides: 5, color: C.wound })), bone);

    // Enormous eyes. One still shines, the other glows with the chain.
    const x = s * 0.122, y = 0.012, blind = s < 0;
    add(oval(face, x, y, 0.078, 0.08, 0.003, C.ink), 'skull');
    add(oval(face, x, y, 0.07, 0.072, 0.006, blind ? '#b9cbe6' : '#f4f6f2', PLAIN, { dome: 0.016 }), 'skull');
    const px = x - s * 0.012;
    if (blind) {
      add(oval(face, px, y, 0.043, 0.048, 0.0225, '#5b4dff', GLOW, { dome: 0.003 }), 'skull');
      add(oval(face, px, y, 0.02, 0.03, 0.0275, '#cfcaff', GLOW), 'skull');
    } else {
      add(oval(face, px, y, 0.05, 0.056, 0.0215, C.ink, PLAIN, { dome: 0.004 }), 'skull');
      add(oval(face, px + 0.014, y + 0.024, 0.0175, 0.0185, 0.0285, '#ffffff'), 'skull');
      add(oval(face, px - 0.017, y - 0.02, 0.0095, 0.01, 0.0285, '#ffffff'), 'skull');
    }
    // A heavy, sleepless lid
    add(oval(face, x, y, 0.079, 0.081, 0.023, (a, b, d, c) => c.copy(col.shade).lerp(col.fur, 0.35), FUR, { from: blind ? 0.42 : 0.62, dome: 0.008 }), 'skull');
    for (const [dy, w] of [[-0.087, 0.045]]) add(sweep(curve([-1, 0, 1].map((u) => V(x + u * w, y + dy + u * u * 0.016, face(x + u * w, y + dy + u * u * 0.016) + 0.002)), 8), (t) => 0.0042 * Math.sin(Math.PI * clamp(t, 0.06, 0.94)), { sides: 4, color: C.shade }), 'skull');
    // White muzzle, whiskers
    add(place(ball(14, 10), C.white, FUR, s * 0.031, -0.083, face(0.031, -0.083) - 0.004, 0.041, 0.031, 0.03), 'skull');
    if (Q > 0.3) for (const [dy, up] of [[0, 0.014], [-0.014, -0.02]]) add(sweep(curve([V(s * 0.055, -0.08 + dy, face(0.055, -0.08) + 0.018), V(s * 0.15, -0.078 + dy + up * 0.6, 0.235), V(s * 0.26, -0.1 + dy + up, 0.2)], 7), (t) => 0.0028 * (1 - t * 0.8), { sides: 3, color: C.white }), 'skull');
  }
  add(place(ball(10, 8), C.nose, PLAIN, 0, -0.06, face(0, -0.06) + 0.024, 0.023, 0.014, 0.014), 'skull');
  stitches(add, 'skull', face, [[-0.04, 0.155], [0.02, 0.135], [0.07, 0.15]], 5, 0.018);
  mange(add, face, 'skull', 0.2, -0.095, 0.042, 0.032, C);
}

function mouth(add, open) {
  const bone = open ? 'scream' : 'pout', z = (x, y) => face(x, y) + 0.012;
  if (!open) {
    add(place(ball(10, 7), C.white, FUR, 0, -0.116, face(0, -0.116) + 0.004, 0.033, 0.02, 0.022), 'skull', bone);
    for (const s of [-1, 1]) add(sweep(curve([V(0, -0.086, z(0, -0.086) + 0.018), V(s * 0.022, -0.112, z(0.022, -0.112) + 0.015), V(s * 0.056, -0.106, z(0.056, -0.106) + 0.004), V(s * 0.082, -0.078, z(0.082, -0.078) - 0.008)], 9), () => 0.0042, { sides: 5, color: C.ink }), 'skull', bone);
    teeth(add, bone, (x, y) => z(x, y) + 0.006, [[-0.036, -0.113, 0.006, 0.0125]], C.tooth);
    return;
  }
  add(oval(z, 0, -0.135, 0.06, 0.043, 0.004, C.ink), 'skull', bone);
  add(oval(z, 0, -0.136, 0.052, 0.036, 0.007, C.mouth), 'skull', bone);
  add(place(ball(10, 7), C.pink, PLAIN, 0, -0.154, z(0, -0.154) + 0.01, 0.027, 0.014, 0.012), 'skull', bone);
  teeth(add, bone, z, [[-0.033, -0.115, 0.0085, 0.02], [0.033, -0.115, 0.0085, 0.02], [-0.011, -0.108, 0.005, 0.007], [0.011, -0.108, 0.005, 0.007], [-0.026, -0.16, 0.006, 0.011], [0.026, -0.16, 0.006, 0.011]], C.tooth);
}

const BODY = [[-0.5, 0.07, 0.08, 0.63], [-0.44, 0.15, 0.155, 0.61], [-0.3, 0.188, 0.19, 0.6], [-0.1, 0.166, 0.165, 0.6], [0.1, 0.172, 0.178, 0.62], [0.25, 0.18, 0.19, 0.645], [0.35, 0.145, 0.16, 0.68], [0.41, 0.07, 0.08, 0.7]];
function body(add) {
  const fur = (x, y, z, c) => c.copy(col.fur).lerp(col.shade, 0.75 * smoothstep(0.6 - y, -0.02, 0.15)).lerp(col.shade, 0.35 * smoothstep(Math.sin(z * 26 + Math.abs(x) * 9), 0.7, 1) * smoothstep(y, 0.66, 0.74));
  add(barrel(BODY, fur, FUR, { seg: 46, rows: 40 }), null, along);
  add(limb([[0, 0.6, 0.22, 0.15, 0.15], [0, 0.74, 0.32, 0.142, 0.135], [0, 0.86, 0.4, 0.14, 0.12], [0, 0.95, 0.43, 0.14, 0.12]], (x, y, z, c) => c.copy(col.fur).lerp(col.shade, 0.35), FUR, { seg: 28, rows: 12 }), null, (x, y) => { const a = 1 - smoothstep(y, 0.64, 0.78), b = smoothstep(y, 0.84, 0.94); return [['chest', a], ['neck', Math.max(0, 1 - a - b)], ['skull', b]]; });
  // Bib of fluff on the chest
  for (let i = 0; i < 5; i++) { const x = (i - 2) * 0.048, low = 0.6 - 0.02 * (2 - Math.abs(i - 2)); add(sweep(curve([V(x * 0.8, 0.74, 0.43 - x * x * 2), V(x, 0.67, 0.455 - x * x * 3), V(x * 1.1, low, 0.43 - x * x * 3)], 7), (t) => 0.032 * Math.sin(Math.PI * clamp(0.3 + t * 0.68, 0, 1)), { sides: 7, flat: 0.7, color: C.fur, kind: FUR }), 'chest' && null, () => [['chest', 1]]); }
  ribs(add, BODY, 1, -0.12, 0.6, 0.056, 0.064, col, C.shade);
  const { z, put } = flank(add, BODY, -1);
  mange((g) => put(g), z, null, -0.3, 0.64, 0.07, 0.055, C);
  stitches((g) => put(g), null, z, [[0.02, 0.69], [0.07, 0.63], [0.13, 0.57]], 6, 0.022);
  // Tail up in an S with a curl at the tip
  add(sweep(curve([V(0, -0.06, 0.05), V(0, 0, -0.04), V(0, 0.12, -0.13), V(0, 0.28, -0.13), V(0, 0.42, -0.1), V(0, 0.52, -0.15), V(0, 0.55, -0.25), V(0, 0.49, -0.3)], 22), (t) => 0.04 + 0.016 * smoothstep(t, 0.6, 0.9) - 0.03 * smoothstep(t, 0.93, 1), { sides: q(12, 7), color: (t, j, c) => c.copy(col.fur).lerp(col.shade, (j % 4 ? 0 : 0.15) + 0.3 * smoothstep(Math.sin(t * 30), 0.6, 1)), kind: FUR }), 'tail');
}

export function kira(add) {
  body(add); head(add); mouth(add, false); mouth(add, true);
  for (const [n, s] of [['L', -1], ['R', 1]]) for (const hind of [false, true]) {
    const up = (hind ? 'thigh' : 'arm') + n, low = (hind ? 'shin' : 'fore') + n, trunk = hind ? 'hips' : 'chest';
    const secs = hind ? [[-0.3, 0.062, 0.07, -0.004], [-0.2, 0.084, 0.108, 0.006], [-0.08, 0.1, 0.142, 0.012], [0.04, 0.092, 0.14, 0.012], [0.12, 0.05, 0.08, 0.01]] : [[-0.3, 0.06, 0.068, 0], [-0.16, 0.068, 0.078, 0], [-0.04, 0.08, 0.1, 0], [0.06, 0.072, 0.1, -0.004], [0.13, 0.04, 0.06, -0.008]];
    add(loft(secs, (x, y, z, c) => c.copy(col.fur).lerp(col.shade, 0.5 * smoothstep(-z, 0, 0.1) + 0.15 * smoothstep(-s * x, 0, 0.06)), FUR, { seg: 28, rows: 18, n: 2.15 }), up, (x, y) => { const a = 0.7 * smoothstep(y, -0.06, 0.11), b = 1 - smoothstep(y, -0.33, -0.2); return [[trunk, a], [up, 1 - a - b * 0.85], [low, b * 0.85]]; });
    paw(add, n, hind, col, { bony: hind && s < 0, fat: 0.98 });
  }
}
kira.far = [0.3, 0.03];
