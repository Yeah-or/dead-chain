// Ninja, a shiba who was buried in his black gi: orange fur gone thin, the
// steel-blue headband plate, a curled tail and one eye that glows with the chain.
import * as THREE from 'three';
import { Q, q, V, PLAIN, SKIN, CLOTH, FINE, FUR, GLOW, bell, at, loft, limb, surface, cloth, oval, place, ball, tube, sweep, curve, stitches, mend, palette } from './zombie.js';
import { barrel, along, flank, ribs, paw, mange, teeth } from './beast.js';

const { lerp, clamp, smoothstep } = THREE.MathUtils;
const C = {
  fur: '#d97a26', shade: '#9a4d17', light: '#efdfbf', rot: '#7f8a5c', wound: '#4a1520', bone: '#ddd5b6', claw: '#2d2b24', soil: '#4b3a34', ink: '#0b0b10',
  eye: '#eef3ee', iris: '#2fb4e6', pink: '#c25a66', mouth: '#23090e', tooth: '#e2d9ab', inner: '#3a8fd0',
  gi: '#23242d', giDark: '#101118', dye: '#34609f', trim: '#e6e6de', belt: '#4b5162', plate: '#43bfe6', steel: '#a9c3cf',
};
const col = palette(C);

const HEAD = [[-0.2, 0.06, 0.06, 0.05], [-0.185, 0.125, 0.12, 0.035], [-0.13, 0.205, 0.175, 0.015], [-0.05, 0.25, 0.2, 0], [0.04, 0.25, 0.2, -0.005], [0.12, 0.226, 0.186, -0.01], [0.18, 0.162, 0.14, -0.015], [0.215, 0.06, 0.055, -0.015]];
const flat = surface(HEAD, 2.2);
// Muzzle, brow and the dips the eyes sit in
const bumps = (x, y) => 0.125 * bell(x, y, 0, -0.082, 0.085, 0.062) + 0.045 * bell(x, y, 0, -0.01, 0.045, 0.06) + 0.012 * bell(Math.abs(x), y, 0.085, 0.075, 0.06, 0.02) - 0.012 * bell(Math.abs(x), y, 0.108, 0.02, 0.05, 0.035);
const face = (x, y) => flat(x, y) + bumps(x, y);

function head(add) {
  add(loft(HEAD, (x, y, z, c) => {
    const a = Math.abs(x), front = smoothstep(z, 0.0, 0.07);
    // Cream cheeks, muzzle and throat; the orange runs down between the eyes
    const cheek = smoothstep(0.004 + 0.1 * smoothstep(a, 0.16, 0.25) * (z > 0 ? 1 : -1) - y, -0.008, 0.018) * smoothstep(z, -0.06, 0.02);
    const bridge = (1 - smoothstep(a, 0.026, 0.044)) * smoothstep(y, -0.058, -0.04);
    c.copy(col.fur).lerp(col.shade, 0.6 * smoothstep(-z, 0.02, 0.18)).lerp(col.light, cheek * (1 - bridge) * Math.max(front, 0.7));
    c.lerp(col.light, 0.9 * front * bell(a, y, 0.068, 0.074, 0.026, 0.015)); // dots over the eyes
    c.lerp(col.inner, 0.22 * front * smoothstep(-y, 0.12, 0.18)); // blue shade under the chin
  }, FUR, { seg: 60, rows: 50, n: 2.2, shape: (v) => { if (v.z > 0.02) v.z += bumps(v.x, v.y) * smoothstep(v.z, 0.02, 0.09); } }), 'skull');
  // Fluffy cheeks
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const y = -0.02 - i * 0.034, w = at(HEAD, y)[0]; add(sweep(curve([V(s * (w - 0.03), y + 0.02, 0.05), V(s * (w + 0.012), y, 0.025), V(s * (w + 0.034), y - 0.032, 0.005)], 5), (t) => 0.026 * (1 - t) + 0.001, { sides: 6, flat: 0.6, color: i < 1 ? C.fur : C.light, kind: FUR }), 'skull'); }

  for (const s of [-1, 1]) {
    const bone = s < 0 ? 'earL' : 'earR', chewed = s < 0, secs = [[-0.05, 0.078, 0.046, 0], [0.02, 0.079, 0.044, 0], [0.09, 0.056, 0.032, 0], [0.145, 0.03, 0.018, 0], ...(chewed ? [[0.155, 0.02, 0.012, 0]] : [[0.18, 0.01, 0.008, 0], [0.19, 0.003, 0.003, 0]])];
    const turn = (g) => g.rotateZ(-s * 0.2).rotateY(s * 0.25), z = surface(secs, 2.2);
    add(turn(loft(secs, (x, y, zz, c) => c.copy(col.fur).lerp(col.shade, 0.5 * smoothstep(-zz, 0, 0.03)).lerp(col.ink, 0.5 * smoothstep(y, 0.12, 0.17)), FUR, { seg: 22, rows: 12, n: 2.2, rag: 0 })), bone);
    add(turn(cloth(z, -0.03, chewed ? 0.125 : 0.142, (y) => -0.062 * (1 - (y + 0.03) / 0.19), (y) => 0.062 * (1 - (y + 0.03) / 0.19), 0.004, C.ink, PLAIN, { rows: 6, cols: 4 })), bone);
    add(turn(cloth(z, -0.02, 0.11, (y) => -0.042 * (1 - (y + 0.02) / 0.15), (y) => 0.042 * (1 - (y + 0.02) / 0.15), 0.009, (x, y, zz, c) => c.copy(col.inner).lerp(col.pink, chewed ? 0.45 : 0), SKIN, { rows: 6, cols: 4 })), bone);

    // Narrow, angry eyes; the left one glows
    const x = s * 0.107, y = 0.022, blind = s > 0 && !mend.on;
    add(oval(face, x, y, 0.056, 0.04, 0.004, C.ink), 'skull');
    add(oval(face, x, y - 0.002, 0.048, 0.032, 0.007, blind ? '#c3d3e6' : C.eye, PLAIN, { dome: 0.01 }), 'skull');
    const px = x - s * 0.007;
    add(oval(face, px, y, 0.026, 0.029, 0.0165, blind ? '#5b4dff' : C.iris, blind ? GLOW : PLAIN, { dome: 0.002 }), 'skull');
    add(oval(face, px, y + 0.002, 0.0145, 0.018, 0.02, blind ? '#cfcaff' : C.ink, blind ? GLOW : PLAIN), 'skull');
    if (!blind) add(oval(face, px + 0.009, y + 0.011, 0.006, 0.007, 0.0225, '#ffffff'), 'skull');
    const inX = x - s * 0.062, outX = x + s * 0.06, L = [V(inX, y - 0.004, 0), V(x - s * 0.02, y + 0.014, 0), V(x + s * 0.025, y + 0.03, 0), V(outX, y + 0.036, 0)];
    for (const p of L) p.z = face(p.x, p.y) + 0.017;
    add(sweep(curve(L, 10), (t) => 0.017 * Math.sin(Math.PI * clamp(0.12 + t * 0.8, 0, 1)), { sides: 7, flat: 0.75, color: (t, j, c) => c.copy(col.ink).lerp(col.shade, 0.15), kind: FUR }), 'skull');
    add(sweep(curve([V(x + s * 0.045, y + 0.02, face(x + s * 0.045, y + 0.02) + 0.006), V(x + s * 0.07, y + 0.034, face(x + s * 0.07, y + 0.034) + 0.005), V(x + s * 0.088, y + 0.05, face(x + s * 0.088, y + 0.05) + 0.003)], 6), (t) => 0.009 * (1 - t), { sides: 5, color: C.ink }), 'skull');
  }
  if (Q > 0.3) for (const s of [-1, 1]) for (const [dy, up] of [[0, 0.018], [-0.016, -0.004], [-0.03, -0.03]]) add(sweep(curve([V(s * 0.05, -0.075 + dy, face(0.05, -0.075 + dy) + 0.004), V(s * 0.15, -0.07 + dy + up * 0.6, 0.27), V(s * 0.25, -0.085 + dy + up, 0.23)], 7), (t) => 0.0026 * (1 - t * 0.8), { sides: 4, color: '#f4eede' }), 'skull');
  for (let i = 0; i < 9; i++) { const u = (i / 8) * 2 - 1, x = u * 0.15, y = -0.155 - 0.03 * (1 - u * u); add(sweep(curve([V(x * 0.85, y + 0.04, 0.09 - Math.abs(u) * 0.05), V(x, y, 0.115 - Math.abs(u) * 0.07), V(x * 1.08, y - 0.05, 0.095 - Math.abs(u) * 0.07)], 6), (t) => 0.024 * Math.sin(Math.PI * clamp(0.25 + t * 0.72, 0, 1)), { sides: 5, flat: 0.6, color: C.light, kind: FUR }), 'skull'); }
  // Nose
  const nz = face(0, -0.048);
  add(place(ball(14, 10), C.ink, PLAIN, 0, -0.046, nz + 0.006, 0.034, 0.025, 0.022), 'skull');
  add(place(ball(6, 5), '#8c98a8', PLAIN, 0.008, -0.034, nz + 0.021, 0.011, 0.005, 0.006), 'skull');
  add(sweep([-0.066, -0.08, -0.094].map((y) => V(0, y, face(0, y) + 0.003)), () => 0.0038, { sides: 4, color: C.ink }), 'skull');
  stitches(add, 'skull', face, [[0.11, -0.045], [0.14, -0.085], [0.15, -0.125]], 5, 0.016);
  mange(add, face, 'skull', -0.165, -0.06, 0.036, 0.03, C);

  // Headband: wrapped cloth, a riveted plate, two long ends
  const y0 = 0.078, y1 = 0.152, rise = (y, up) => { const [w, d, z] = at(HEAD, y); return [y, w + up, d + up, z]; };
  const band = [rise(y0, 0.004), rise(y0 + 0.006, 0.017), rise(0.097, 0.02), rise(0.102, 0.015), rise(0.12, 0.021), rise(0.125, 0.016), rise(y1 - 0.007, 0.02), rise(y1, 0.004)];
  add(loft(band, (x, y, z, c) => c.copy(col.giDark).lerp(col.belt, 0.4 * smoothstep(Math.sin(y * 260 + x * 12), 0.2, 1)), FINE, { seg: 52, rows: 20, n: 2.2 }), 'skull');
  const on = surface(band.map(([y, w, d, z]) => [y, w, d, z]), 2.2), smooth = (x) => on(x, 0.115) + 0.002;
  const plateZ = (x, y) => smooth(x) + (y - 0.115) * -0.25;
  add(cloth(plateZ, 0.074, 0.158, () => -0.104, () => 0.104, 0.014, C.steel, PLAIN, { rows: 4, cols: 12 }), 'skull');
  add(cloth(plateZ, 0.081, 0.151, () => -0.096, () => 0.096, 0.018, (x, y, z, c) => c.copy(col.plate).lerp(col.dye, 0.35 * smoothstep(Math.sin(x * 60 + y * 30), 0.3, 1)), PLAIN, { rows: 5, cols: 14 }), 'skull');
  if (Q > 0.3) {
    for (const s of [-1, 1]) for (const y of [0.09, 0.142]) add(place(ball(7, 5), '#39464f', PLAIN, s * 0.086, y, plateZ(s * 0.086, y) + 0.02, 0.0055), 'skull');
    // His emblem, 忍者, brushed on stroke by stroke
    const nin = [[[0.12, 0.93], [0.84, 0.95], [0.78, 0.6], [0.62, 0.5]], [[0.48, 0.92], [0.4, 0.68], [0.1, 0.48]], [[0.14, 0.76], [0.3, 0.64]], [[0.1, 0.3], [0.02, 0.1]], [[0.26, 0.36], [0.32, 0.08], [0.5, 0.0], [0.74, 0.03], [0.76, 0.2]], [[0.46, 0.42], [0.56, 0.25]], [[0.82, 0.36], [0.98, 0.18]]];
    const sha = [[[0.2, 0.85], [0.72, 0.87]], [[0.46, 1.0], [0.46, 0.65]], [[0.02, 0.64], [0.98, 0.66]], [[0.88, 0.95], [0.5, 0.6], [0.04, 0.32]], [[0.32, 0.43], [0.32, -0.02]], [[0.32, 0.43], [0.8, 0.43], [0.8, -0.02]], [[0.32, 0.22], [0.8, 0.22]], [[0.32, 0.0], [0.8, 0.0]]];
    for (const [glyph, x0] of [[nin, -0.06], [sha, 0.008]]) for (const stroke of glyph) add(sweep(stroke.map(([u, v]) => { const x = x0 + u * 0.052, y = 0.0885 + v * 0.054; return V(x, y, plateZ(x, y) + 0.0195); }), (t) => 0.0032 * (1.15 - 0.4 * t), { sides: 4, flat: 0.5, normal: (_, o) => o.set(0, 0, 1), color: C.ink }), 'skull');
  }
  add(place(ball(10, 8), C.giDark, FINE, 0, 0, 0, 0.036, 0.034, 0.03), 'knot');
  for (const [mid, tip, w] of [[V(0.09, 0.035, -0.07), V(0.19, 0.0, -0.13), 0.034], [V(0.07, -0.05, -0.08), V(0.13, -0.17, -0.14), 0.038]]) {
    const pts = curve([V(0.01, 0, -0.01), mid, tip], 10), n = (_, o) => o.set(-0.4, 0.2, 0.85);
    add(sweep(pts, (t) => w * (0.45 + 0.6 * t) + 0.004, { sides: 8, flat: 0.12, normal: n, color: C.belt, kind: FINE }), 'knot');
    add(sweep(pts.slice(0, -1), (t) => w * (0.45 + 0.6 * t), { sides: 8, flat: 0.2, normal: n, color: C.giDark, kind: FINE }), 'knot');
  }
}

// Closed: a sly curl of the lip with a fang. Open: everything he has left.
function mouth(add, open) {
  const bone = open ? 'scream' : 'pout', z = face;
  if (!open) {
    for (const s of [-1, 1]) add(sweep(curve([[0, -0.094], [0.03, -0.112], [0.066, -0.11], [0.1, -0.088], [0.115, -0.072]].map(([x, y]) => V(s * x, y, z(s * x, y) + 0.003)), 12), (t) => 0.0046 * (1 - t * 0.5), { sides: 5, color: C.ink }), 'skull', bone);
    teeth(add, bone, z, [[-0.05, -0.118, 0.0075, 0.013], [-0.068, -0.112, 0.006, 0.009], [0.052, -0.118, 0.0075, 0.012]], C.tooth);
    return;
  }
  add(oval(z, 0, -0.122, 0.086, 0.043, 0.004, C.ink), 'skull', bone);
  add(oval(z, 0, -0.124, 0.077, 0.036, 0.007, C.mouth), 'skull', bone);
  add(place(ball(10, 7), C.pink, PLAIN, 0.018, -0.142, z(0.018, -0.142) + 0.012, 0.032, 0.015, 0.014), 'skull', bone);
  teeth(add, bone, z, [[-0.052, -0.1, 0.0095, 0.019], [0.052, -0.1, 0.0095, 0.019], [-0.026, -0.094, 0.0065, 0.009], [0, -0.092, 0.0065, 0.008], [0.026, -0.094, 0.0065, 0.009], [-0.044, -0.146, 0.007, 0.013], [0.048, -0.146, 0.007, 0.013], [-0.016, -0.155, 0.006, 0.008]], C.tooth);
}

const BODY = [[-0.52, 0.08, 0.09, 0.64], [-0.46, 0.17, 0.17, 0.625], [-0.32, 0.212, 0.21, 0.615], [-0.1, 0.198, 0.196, 0.605], [0.1, 0.21, 0.215, 0.625], [0.25, 0.225, 0.23, 0.655], [0.36, 0.19, 0.2, 0.69], [0.43, 0.1, 0.11, 0.72]];
// Black cotton, dip-dyed blue over the back and the shoulders
const gi = (x, y, z, c) => {
  const blot = Math.sin(x * 19 + z * 11 + 1) * Math.sin(z * 21 - y * 13) + 0.55 * Math.sin(y * 33 + x * 14 + z * 9);
  c.copy(col.gi).lerp(col.giDark, 0.5 * smoothstep(0.62 - y, 0, 0.16)).lerp(col.dye, 0.85 * smoothstep(blot, 0.42, 0.6) * smoothstep(y, 0.6, 0.72)).lerp(col.soil, 0.16 * smoothstep(Math.sin(z * 37 + y * 21), 0.6, 1));
};
function body(add) {
  const put = (g) => add(g, null, along);
  put(barrel(BODY, gi, CLOTH, { seg: 52, rows: 48, shape: (v) => { // folds round the belly (before it is laid down: y runs along the body)
    const r = Math.hypot(v.x, v.z + 0.62) || 1, out = 0.007 * Math.sin(v.y * 70 + v.x * 16) * bell(0, v.y, 0, 0.08, 1, 0.1) + 0.006 * Math.sin(v.y * 56 - v.x * 20) * bell(0, v.y, 0, -0.3, 1, 0.1);
    v.x *= 1 + out / r; v.z = -0.62 + (v.z + 0.62) * (1 + out / r);
  } }));
  // Belt with a knot on his side
  put(barrel([-0.085, -0.075, -0.03, 0.005, 0.015].map((z, i) => { const [w, h, y] = at(BODY, z), up = [0.002, 0.014, 0.017, 0.014, 0.002][i]; return [z, w + up, h + up, y]; }), C.belt, FINE, { seg: 44, rows: 8 }));
  put(place(ball(9, 7), C.belt, FINE, 0.205, 0.66, -0.035, 0.026, 0.034, 0.03));
  for (const [y, z] of [[0.5, -0.07], [0.52, 0.02]]) put(sweep(curve([V(0.21, 0.65, -0.035), V(0.232, 0.58, (z - 0.035) / 2), V(0.222, y, z)], 7), (t) => 0.02 + 0.006 * t, { sides: 6, flat: 0.25, normal: (_, o) => o.set(1, 0, 0), color: C.belt, kind: FINE }));
  // Loose hood of cloth round the neck with a white edge, fronts crossed below
  const COWL = [[0.5, 0.2, 0.2, 0.17], [0.6, 0.22, 0.215, 0.23], [0.7, 0.222, 0.21, 0.285], [0.775, 0.212, 0.196, 0.335], [0.82, 0.206, 0.19, 0.365]], lean = (x, y) => { const t = smoothstep(y, 0.64, 0.84); return [['chest', 1 - t], ['neck', t]]; };
  add(limb(COWL.map(([y, w, d, z]) => [0, y, z, w, d]), (x, y, z, c) => { gi(x, y, z, c); c.lerp(col.giDark, 0.3 * smoothstep(Math.sin(y * 70 + x * 10), 0, 1)); }, CLOTH, { seg: 46, rows: 22, fold: (u, a) => 0.009 * Math.sin(u * 5 + Math.sin(a * 2) * 2) }), null, lean);
  const skin = (x, y, up) => { const [w, d, z] = at(COWL, y); return V(x, y, z + d * Math.sqrt(Math.max(0, 1 - (x / w) ** 2)) + up); };
  const edge = [];
  for (let i = 0; i < 26; i++) { const a = (i / 26) * Math.PI * 2; edge.push(V(Math.cos(a) * 0.207, 0.822 - 0.02 * Math.max(0, Math.sin(a)) ** 3, 0.365 + Math.sin(a) * 0.192)); }
  add(tube(edge, 0.012, C.trim, FINE, true, 52), null, lean);
  for (const s of [-1, 1]) {
    const line = [[0.17, 0.805], [0.11, 0.745], [0.02, 0.665], [-0.07, 0.59], [-0.15, 0.53]].map(([x, y]) => skin(s * x, y, s > 0 ? 0.02 : 0.012));
    add(sweep(curve(line, 14), () => 0.036, { sides: 8, flat: 0.28, normal: (_, o) => o.set(0, 0.15, 1), color: C.giDark, kind: CLOTH }), null, lean);
    add(sweep(curve(line.map((p) => p.clone().add(V(s * 0.02, 0.022, 0.006))), 14), () => 0.0095, { sides: 6, color: C.trim, kind: FINE }), null, lean);
  }
  add(limb([[0, 0.62, 0.26, 0.15, 0.15], [0, 0.74, 0.33, 0.15, 0.145], [0, 0.86, 0.4, 0.15, 0.13], [0, 0.95, 0.43, 0.14, 0.12]], C.light, FUR, { seg: 26, rows: 10 }), null, (x, y) => { const a = 1 - smoothstep(y, 0.66, 0.78), b = smoothstep(y, 0.84, 0.94); return [['chest', a], ['neck', Math.max(0, 1 - a - b)], ['skull', b]]; });
  ribs(add, BODY, -1, 0.14, 0.6, 0.06, 0.07, col, C.giDark);
  const { z, put: side } = flank(add, BODY, 1);
  stitches((g) => side(g), null, z, [[0.2, 0.68], [0.24, 0.6], [0.3, 0.54]], 5, 0.022);

  // His short sword, still strapped across his back, and the cord that holds it
  const top = (zz) => { const [, h, y] = at(BODY, zz); return y + h; }, lie = (t) => { const zz = lerp(-0.36, 0.24, t); return V(lerp(-0.07, 0.085, t), top(zz) + 0.03, zz); };
  put(sweep([0, 0.25, 0.5, 0.75, 1].map(lie), (t) => 0.026 - 0.006 * (1 - t), { sides: 6, flat: 0.55, normal: (_, o) => o.set(0, 1, 0), color: (t, j, c) => c.set('#15161d').lerp(col.dye, 0.5 * smoothstep(Math.sin(t * 40), 0.75, 1)), kind: PLAIN }));
  put(place(new THREE.BoxGeometry(1, 1, 1), C.steel, PLAIN, 0.089, top(0.255) + 0.032, 0.255, 0.075, 0.012, 0.075, 0, 0.26));
  const hilt = [V(0.089, top(0.26) + 0.034, 0.26), V(0.118, top(0.3) + 0.075, 0.33), V(0.138, top(0.3) + 0.11, 0.39)];
  put(sweep(hilt, () => 0.019, { sides: 7, color: (t, j, c) => c.set('#1b1c24').lerp(col.trim, Math.floor(t * 9 + j * 0.5) % 2 ? 0.75 : 0), kind: FINE }));
  put(place(ball(8, 6), C.steel, PLAIN, 0.142, top(0.3) + 0.118, 0.402, 0.022));
  for (const zz of [-0.22, 0.12]) { const [w, h, y] = at(BODY, zz), loop = []; for (let i = 0; i < 18; i++) { const a = (i / 18) * Math.PI * 2; loop.push(V(Math.cos(a) * (w + 0.012), y + Math.sin(a) * (h + 0.012), zz + 0.05 * Math.cos(a))); } put(tube(loop, 0.009, C.trim, FINE, true, 36)); }
  // A throwing star that found him first, and the pouch he kept the rest in
  { const { z: fz, put: on } = flank(add, BODY, 1), u = -0.24, y = 0.73;
    for (let i = 0; i < 4; i++) on(place(new THREE.ConeGeometry(0.02, 0.052, 4).translate(0, 0.036, 0).rotateZ((i * Math.PI) / 2), C.steel, PLAIN, u, y, fz(u, y) + 0.014, 1, 1, 0.3, 0.5, 0.35, 0.4)); on(place(ball(6, 5), '#39464f', PLAIN, u, y, fz(u, y) + 0.03, 0.009));
    on(sweep([V(u - 0.03, y - 0.05, fz(u, y - 0.05) + 0.004), V(u - 0.02, y - 0.1, fz(u, y - 0.1) + 0.004), V(u - 0.025, y - 0.15, fz(u, y - 0.15) + 0.003)], (t) => 0.008 * (1 - t), { sides: 4, color: C.wound })); }
  put(place(new THREE.BoxGeometry(1, 1, 1), C.belt, FINE, -0.212, 0.62, -0.03, 0.05, 0.085, 0.07, 0, 0, 0.12)); put(place(new THREE.BoxGeometry(1, 1, 1), C.giDark, FINE, -0.222, 0.655, -0.03, 0.05, 0.03, 0.075, 0, 0, 0.12)); put(place(ball(6, 5), C.steel, PLAIN, -0.25, 0.64, -0.03, 0.009));
  // Tail, wound like a shell
  const coil = [];
  for (let i = 0; i <= 26; i++) { const t = i / 26, a = -1.15 - t * 6.6, r = lerp(0.135, 0.028, t ** 0.85); coil.push(V(lerp(0, 0.05, t), 0.13 + Math.sin(a) * r, -0.07 - Math.cos(a) * r * 1.02)); }
  coil.unshift(V(0, -0.06, 0.05));
  add(sweep(coil.filter((_, i) => Q > 0.5 || i % 2 === 0), (t) => 0.03 + 0.036 * Math.sin(Math.PI * clamp(0.12 + t * 0.82, 0, 1)), { sides: q(12, 7), color: (t, j, c) => c.copy(col.fur).lerp(col.light, smoothstep(t, 0.45, 0.8)).lerp(col.shade, j % 3 ? 0 : 0.12), kind: FUR }), 'tail');
}

export function ninja(add) {
  body(add); head(add); mouth(add, false); mouth(add, true);
  for (const [n, s] of [['L', -1], ['R', 1]]) {
    for (const hind of [false, true]) {
      const up = (hind ? 'thigh' : 'arm') + n, low = (hind ? 'shin' : 'fore') + n, trunk = hind ? 'hips' : 'chest';
      // Baggy sleeves and trousers, gathered at the cuff
      const secs = hind ? [[-0.315, 0.072, 0.078, -0.006], [-0.295, 0.1, 0.108, -0.006], [-0.2, 0.122, 0.138, 0.004], [-0.08, 0.126, 0.162, 0.006], [0.04, 0.108, 0.158, 0.006], [0.13, 0.06, 0.1, 0.01]] : [[-0.265, 0.075, 0.08, 0], [-0.245, 0.096, 0.104, 0], [-0.15, 0.104, 0.116, 0], [-0.04, 0.108, 0.13, 0], [0.07, 0.092, 0.126, -0.006], [0.15, 0.05, 0.08, -0.01]];
      add(loft(secs, (x, y, z, c) => { gi(x + s, y + 0.62, z, c); c.lerp(col.belt, 0.7 * (1 - smoothstep(y - secs[0][0], 0.012, 0.024))).lerp(col.soil, 0.25 * smoothstep(-y, 0.12, 0.3)); }, CLOTH, {
        seg: 30, rows: 26, n: 2.2, shape: (v) => { const r = Math.hypot(v.x, v.z) || 1, out = 0.007 * Math.sin(v.y * 62 + v.x * 25) * smoothstep(-v.y, 0.02, 0.14); v.x *= 1 + out / r; v.z *= 1 + out / r; },
      }), up, (x, y) => { const a = 0.75 * smoothstep(y, -0.06, 0.13), b = 1 - smoothstep(y, -0.31, -0.2); return [[trunk, a], [up, 1 - a - b * 0.7], [low, b * 0.7]]; });
      paw(add, n, hind, col, { bony: !hind && s > 0 });
      if (hind || s < 0) for (let i = 0; i < 4; i++) add(place(new THREE.TorusGeometry(1, 0.2, q(6, 4), q(16, 8)), hind ? C.belt : C.trim, FINE, 0, -0.085 - i * 0.03, hind ? -0.02 : 0, 0.062, 0.07, 0.062, Math.PI / 2 + (i % 2 ? 0.22 : -0.18), 0, 0.1), (hind ? 'shin' : 'fore') + n);
    }
  }
}
ninja.far = [0.3, 0.03];
