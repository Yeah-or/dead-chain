// The Premier Ninjas. Head, crown and flames keep the pixels of their
// portraits; everything else is cut from much smaller cubes: wrapped
// forearms, a jacket folded over, a knotted belt, split-toed shoes, fingers.
// One grid per body part, skinned like everybody else, so nothing comes apart.
import * as THREE from 'three';
import { Q, PLAIN, GLOW, UPPER, FORE, THIGH, SHIN, at, blend, bell, spine } from './zombie.js';

const { lerp, clamp, smoothstep } = THREE.MathUtils;
const P = 0.036; // a pixel of the portrait
const NEXT = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
const QUADS = [[[1, 0, 0], [1, 1, 0], [1, 1, 1], [1, 0, 1]], [[0, 0, 1], [0, 1, 1], [0, 1, 0], [0, 0, 0]], [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]], [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]], [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]], [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]]];
const noise = (x, y, z = 0) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
const size = () => (Q === 1 ? P / 3 : Q > 0.4 ? P / 2 : P);

// Fill a box with cubes: fn(x, y, z) gives the colour at that point, or null.
// A colour starting with * glows.
function cubes([x0, x1, y0, y1, z0, z1], fn) {
  const u = size(), I = Math.floor(x0 / u), J = Math.floor(y0 / u), K = Math.floor(z0 / u);
  const nx = Math.ceil(x1 / u) - I, ny = Math.ceil(y1 / u) - J, nz = Math.ceil(z1 / u) - K, cells = new Uint8Array(nx * ny * nz), names = [null], known = new Map();
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const c = fn((I + i + 0.5) * u, (J + j + 0.5) * u, (K + k + 0.5) * u);
    if (!c) continue;
    if (!known.has(c)) { known.set(c, names.length); names.push(c); }
    cells[i + nx * (j + ny * k)] = known.get(c);
  }
  const full = (i, j, k) => i >= 0 && j >= 0 && k >= 0 && i < nx && j < ny && k < nz && cells[i + nx * (j + ny * k)] > 0;
  const pos = [], nor = [], col = [], kind = [], idx = [], c = new THREE.Color(), shade = names.map((n) => n && new THREE.Color(n.replace('*', '')));
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const id = cells[i + nx * (j + ny * k)];
    if (!id || (full(i + 1, j, k) && full(i - 1, j, k) && full(i, j + 1, k) && full(i, j - 1, k) && full(i, j, k + 1) && full(i, j, k - 1))) continue;
    const glow = names[id][0] === '*';
    c.copy(shade[id]); if (!glow) c.multiplyScalar(0.9 + 0.17 * noise(I + i, J + j, K + k));
    NEXT.forEach((n, f) => {
      if (full(i + n[0], j + n[1], k + n[2])) return;
      // Darker in the corners, where another cube stands over this face
      let covered = 0; if (!glow && Q > 0.4) NEXT.forEach((m) => { if (m[0] * n[0] + m[1] * n[1] + m[2] * n[2] === 0 && full(i + n[0] + m[0], j + n[1] + m[1], k + n[2] + m[2])) covered++; });
      const d = 1 - 0.13 * covered, b = pos.length / 3;
      for (const v of QUADS[f]) { pos.push((I + i + v[0]) * u, (J + j + v[1]) * u, (K + k + v[2]) * u); nor.push(...n); col.push(c.r * d, c.g * d, c.b * d); kind.push(glow ? GLOW : PLAIN); }
      idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
    });
  }
  const g = new THREE.BufferGeometry(), set = (name, a, n) => g.setAttribute(name, new THREE.Float32BufferAttribute(a, n));
  g.setIndex(idx); set('position', pos, 3); set('normal', nor, 3); set('color', col, 3); set('kind', kind, 1);
  return g;
}
// How far out a point is in a body of sections [y, halfWidth, halfDepth, z]: 1 on the surface
const rows = new WeakMap(); // sections by height: every cube of a layer asks for the same ones
const out = (secs, n, x, y, z) => {
  let known = rows.get(secs); if (!known) rows.set(secs, known = new Map());
  let s = known.get(y); if (!s) known.set(y, s = at(secs, y));
  const a = Math.abs(x) / s[0], b = Math.abs(z - (s[2] || 0)) / s[1];
  return a > 1.6 || b > 1.6 ? 9 : (a ** n + b ** n) ** (1 / n);
};
// Distance to a rod from a to b, and how far along it
const rod = (a, b) => { const d = b.map((v, i) => v - a[i]), l = d[0] ** 2 + d[1] ** 2 + d[2] ** 2; return (x, y, z) => { const t = clamp(((x - a[0]) * d[0] + (y - a[1]) * d[1] + (z - a[2]) * d[2]) / l, 0, 1); const p = x - a[0] - d[0] * t, q = y - a[1] - d[1] * t, r = z - a[2] - d[2] * t; return [Math.sqrt(p * p + q * q + r * r), t]; }; };

// --- Head -------------------------------------------------------------------
const ROWS = [3, 4, 5, 5, 5, 5, 5, 5, 5, 4]; // half width by row: the outline of the portraits
const CROWN = [4, 2, 1, 2, 5, 5, 2, 1, 2, 4], FIRE = [3, 5, 3, 5, 3, 3, 5, 4, 3, 2];
function head(add, look) {
  const { cloth, dark, light, skin, belt } = look, u = size();
  add(cubes([-0.2, 0.2, -0.2, 0.42, -0.2, 0.2], (x, y, z) => {
    const i = Math.floor(x / P), j = Math.floor(y / P) + 5, k = Math.floor(z / P), a = Math.min(i + 5, 4 - i), b = Math.min(k + 5, 4 - k), front = z > 0.1, ax = Math.abs(x);
    if (look.crown && j >= 8) {
      if (a < 0 || b < 0) return null;
      const ring = Math.min(a, b) === 0, tall = b === 0 ? CROWN[i + 5] : CROWN[k + 5];
      if (ring && j < 9 + tall) {
        if (j === 10 && ((b === 0 && a === 1) || (a === 0 && b === 1))) return noise(Math.floor(x / u), Math.floor(y / u)) > 0.82 ? '#ff6a72' : '#c8102e';
        if (Q > 0.4 && y - (j - 5) * P < u && (j === 8 || j === 9)) return '#b58d1c';
        return j === 8 ? '#e3c144' : (i + j + k) % 3 === 0 ? '#f2d75c' : '#ffe876';
      }
      if (j > 9) return null;
    }
    if (look.skull && j >= 8) {
      if (a < 0 || b < 0 || (a === 0 && b === 0)) return null;
      const fine = Q > 0.4 ? noise(Math.floor(x / u), 7, Math.floor(z / u)) : 0.5;
      const top = 1 + Math.max(1, FIRE[i + 5] * (1 - Math.abs(z + 0.02) * 2.2) + (noise(i, 3, k) - 0.5) * 2) + (fine - 0.5) * 1.4, h = (y + 5 * P) / P - 8;
      return h > top ? null : ['*#2731c9', '*#2f45d8', '*#2a6fd6', '*#1c9ccb', '*#27b8c4'][clamp(Math.floor(h * 0.95 + noise(i, j, k) * 1.5 - 0.3), 0, 4)];
    }
    const w = ROWS[j]; if (!w) return null;
    const ea = Math.min(i + w, w - 1 - i), eb = Math.min(k + w, w - 1 - k);
    if (ea < 0 || eb < 0 || (ea === 0 && eb === 0)) return null;
    // Rounded a little further with the small cubes
    if (Q > 0.4 && Math.hypot(Math.max(0, ax - (w - 2) * P), Math.max(0, Math.abs(z) - (w - 2) * P)) > 1.86 * P) return null;
    const px = i;
    if (look.skull) {
      if (z < 0.02 || j < 1) return ax > 0.13 || j < 2 || j > 6 ? dark : cloth; // hood behind the bone
      const eye = (px === -3 || px === -2 || px === 1 || px === 2) && (j === 5 || j === 6);
      if (eye && front) { if (z > 0.144 - (Q > 0.4 ? 0.012 : 0)) return null; if (z > 0.1) return px > 0 ? '*#5b4dff' : '#16141a'; }
      if (front && ax < 0.02 && j === 4 && z > 0.15 && Math.abs(y + 0.02) < 0.014 + 0.3 * (0.02 - ax)) return null; // nose
      if (front && j === 2 && ax < 0.11 && Q > 0.4) { const gap = Math.abs(((x / 0.024) % 1 + 1) % 1 - 0.5) > 0.38; return Math.abs(y + 0.09) < u * 0.6 || gap ? '#4a4238' : '#e6dfc9'; } // teeth
      if (front && bell(ax, y, 0.1, -0.05, 0.02, 0.03) > 0.6 && z > 0.15) return null; // hollow cheeks
      if (front && z > 0.15 && Q > 0.4 && Math.abs(x - 0.09 - 0.25 * Math.sin(y * 60) * 0.06) < u * 0.6 && y > 0.06) return '#5d564a'; // crack
      return px <= -4 || ax > 0.15 ? '#8b8f84' : px === 4 || j < 2 ? '#b3ab96' : skin;
    }
    // The slit, two pixels tall, with a hem folded round it
    const slit = px >= -3 && px <= 3 && (j === 5 || j === 6) && !(px === -3 && j === 5);
    if (slit && front) {
      if (z > P * 4) return null;
      const bar = look.bars && (px === -1 || px === 2);
      if (bar) return cloth;
      const e = look.bars ? null : px === -1 ? 0 : px === 2 ? 1 : null;
      if (e === null) return Q > 0.4 && !look.bars && Math.abs(y - 2 * P + u * 0.5) < u * 0.6 ? look.brow : skin;
      const py = y - P;
      return Q > 0.4 && Math.abs(py) < P * 0.55 && Math.abs(x - (px + 0.5) * P) < u * 0.7 ? (e ? '*#8f86ff' : '#120c0c') : e ? '*#5b4dff' : look.eye;
    }
    if (front && Q > 0.4) {
      const near = ax < 0.145 && (Math.abs(y - 2 * P - u * 0.5) < u * 0.55 || Math.abs(y + u * 0.5) < u * 0.55); // hem
      if (near) return light;
      // Rotted through at the jaw, his teeth behind it
      if (bell(x, y, 0.065, -0.105, 0.04, 0.026) > 0.45) { if (z > P * 4 + (j < 2 ? -P : 0)) return null; return Math.abs(y + 0.105) < u * 0.6 ? '#2a0a10' : Math.abs(((x / 0.024) % 1 + 1) % 1 - 0.5) > 0.36 ? '#4a1520' : '#d8cf9f'; }
    }
    // Cloth wound round the head: every turn overlaps the one below
    const turn = Math.sin((y + x * 0.22 + z * 0.1) * 95);
    if (k < -2 || i < -3) return turn < -0.8 && Q > 0.4 ? cloth : dark;
    return turn > 0.8 && Q > 0.4 ? dark : turn < -0.88 && Q > 0.4 ? light : cloth;
  }), 'skull');
  // Neck and a cowl that slopes on to the shoulders, as in the portraits
  const cowl = [[-0.47, 0.19, 0.115, -0.02], [-0.42, 0.155, 0.112, -0.018], [-0.36, 0.118, 0.104, -0.012], [-0.3, 0.098, 0.096, -0.008], [-0.22, 0.092, 0.094, -0.004], [-0.14, 0.1, 0.105, 0]];
  add(cubes([-0.2, 0.2, -0.47, -0.14, -0.15, 0.12], (x, y, z) => {
    const r = out(cowl, 2.3, x, y, z), fold = Math.sin(y * 92 + x * 9 + Math.sin(x * 22) * 0.7);
    if (r > 1 + 0.07 * (fold > 0.2 ? 1 : 0)) return null;
    return fold < -0.55 ? dark : fold > 0.85 && z > 0 ? light : z < 0 ? dark : cloth;
  }), 'skull', (x, y) => { const low = 1 - smoothstep(y, -0.4, -0.29), high = smoothstep(y, -0.26, -0.15); return [['upper', low], ['neck', Math.max(0, 1 - low - high)], ['skull', high]]; });
}

// --- Body -------------------------------------------------------------------
const TORSO = [[-0.24, 0.212, 0.148, 0], [-0.1, 0.196, 0.136, 0], [0.06, 0.162, 0.112, 0.002], [0.2, 0.18, 0.122, 0.004], [0.34, 0.212, 0.134, 0.002], [0.43, 0.222, 0.126, -0.004], [0.49, 0.196, 0.112, -0.01], [0.54, 0.142, 0.098, -0.012], [0.58, 0.1, 0.088, -0.01]];
function body(add, look) {
  const { cloth, dark, light, belt, beltDark } = look, u = size(), fine = Q > 0.4;
  const legs = (x, y) => { const l = 0.55 * (1 - smoothstep(y, -0.2, -0.02)) * smoothstep(Math.abs(x), 0.01, 0.12), s = spine(x, y); return [['hips', s[0][1] * (1 - l)], [x < 0 ? 'thighL' : 'thighR', s[0][1] * l], s[1], s[2]]; };
  add(cubes([-0.26, 0.26, -0.26, 0.58, -0.2, 0.2], (x, y, z) => {
    const r = out(TORSO, 2.6, x, y, z), reach = 0.15, front = z > 0.02, ax = Math.abs(x);
    if (r > 1.35) return null;
    const up = (thick) => r <= 1 + thick / reach;
    // Torn skirt
    if (y < -0.2 + 0.05 * noise(Math.floor(x / P), z > 0 ? 1 : 2)) return null;
    if (y < 0.0 && front && Math.abs(x - 0.03) < 0.012 + 0.1 * -y && r > 0.82) return null; // it opens over one leg
    // Belt wound twice, knotted, two ends hanging
    if (front && Math.hypot((x + 0.045) / 1.2, y - 0.055) < 0.027 && up(0.036)) return y - 0.055 > 0.012 ? beltDark : belt;
    for (const [dx, len, lean] of [[-0.075, 0.2, 0.12], [-0.02, 0.15, -0.1]]) if (front && y < 0.045 && y > 0.045 - len + (fine ? 0.02 * noise(Math.floor(x / u), 5) : 0) && Math.abs(x - dx - (0.045 - y) * -lean) < 0.0185 && up(0.028)) return Math.abs(x - dx - (0.045 - y) * -lean) > 0.011 ? beltDark : belt;
    if (y > 0.018 && y < 0.094) { const edge = Math.abs(y - 0.056) < u * 0.6; if (up(edge ? 0.012 : 0.02)) return edge ? beltDark : belt; }
    // Strap of the sword, front and back
    const strap = x * (front ? 1 : -1) * look.side - lerp(0.17, -0.15, (y - 0.09) / 0.42);
    if (look.hilt && y > 0.09 && Math.abs(strap) < 0.022 && up(0.014)) return Math.abs(strap) > 0.013 ? '#1d1209' : '#4a3018';
    // Jacket folded left over right, its edge turned out
    const edge = lerp(-0.07, 0.115, smoothstep(y, 0.1, 0.56)), other = -lerp(-0.07, 0.115, smoothstep(y, 0.1, 0.56));
    if (front && y > 0.09) {
      if (Math.abs(x - edge) < 0.019 && up(0.018)) return Math.abs(x - edge) < u * 0.6 ? dark : light;
      if (x < edge && y > 0.3 && Math.abs(x - other) < 0.019 && up(0.01)) return light;
      if (x < edge && x > other && y > 0.3) { if (r > 0.97) return null; return fine && (Math.floor(x / u) + Math.floor(y / u)) % 2 ? '#0b0a0c' : '#2b2a2f'; } // mesh shirt
    }
    if (!up(0)) return null;
    // Ribs through a hole in his side
    const hole = Math.hypot((x + 0.115) / 0.048, (y - 0.225) / 0.062);
    if (front && hole < 1) { if (r > 0.86) return null; const bone = Math.sin((y + x * 0.2) * 190) > -0.1; if (r > 0.76) return bone ? '#ddd5b6' : null; return '#3a0d16'; }
    if (front && hole < 1.18) return dark;
    // Folds pulled towards the belt, and a seam down the back
    if (!front && ax < u && fine) return dark;
    const fold = Math.sin(y * 70 - ax * 46) * bell(0, y, 0, 0.06, 1, 0.17) + 0.8 * Math.sin(Math.atan2(z, x) * 11) * smoothstep(-y, 0.0, 0.16);
    if (fine && fold > 0.55) return r > 0.955 ? null : dark;
    return z < -0.02 ? dark : fold < -0.6 ? light : cloth;
  }), 'chest', legs);
  const high = (x, y) => { const t = smoothstep(y, 0.1, 0.42); return [['chest', 1 - t], ['upper', t]]; };
  if (look.beads) { // a chain round the neck, with or without a cross
    const hang = (x) => 0.375 + 2.1 * x * x * (Math.abs(x) > 0.02 ? 1 : 0);
    add(cubes([-0.16, 0.16, 0.2, 0.56, 0.05, 0.19], (x, y, z) => {
      const ax = Math.abs(x), front = 0.112 + 0.012 * (1 - ax / 0.16) - Math.max(0, y - 0.44) * 0.25;
      if (z < front || z > front + 0.034) return null;
      if (ax < 0.145 && Math.abs(y - hang(x)) < 0.0135 + 0.045 * ax) return fine && (Math.floor(x / u) + Math.floor(y / u)) % 3 === 0 ? '#9a977a' : look.beads;
      if (look.cross && ((ax < 0.02 && y > 0.165 && y < 0.375) || (ax < 0.066 && Math.abs(y - 0.295) < 0.019))) return ax > 0.02 - u && ax < 0.02 && y < 0.27 ? '#a5a27f' : look.beads;
      return null;
    }), 'chest', high);
  }
  if (look.hilt === 'sword') {
    // Sheath down his back, square guard, cord wound over the grip
    const all = rod([0.2 * look.side, -0.08, -0.165], [-0.235 * look.side, 0.7, -0.165]);
    add(cubes([-0.3, 0.3, -0.13, 0.75, -0.24, -0.09], (x, y, z) => {
      const [d, t] = all(x, y, z);
      if (t > 0.735 && t < 0.765) return d < 0.05 ? '#8c8f98' : null;
      if (t >= 0.765) { if (d > 0.0235) return null; return t > 0.97 ? '#8c8f98' : Math.abs(Math.sin(t * 96)) < 0.42 ? '#e6cf9c' : '#57390f'; }
      if (d > 0.025) return null;
      return t < 0.04 || (t > 0.5 && t < 0.53) || t > 0.71 ? '#8c8f98' : z < -0.175 ? '#2a1a0c' : '#3d2712';
    }), 'chest', high);
  }
  if (look.hilt === 'branch') {
    const twigs = [rod([0.12, 0.05, -0.16], [-0.2, 0.62, -0.17]), rod([-0.14, 0.5, -0.17], [-0.28, 0.56, -0.16]), rod([-0.2, 0.62, -0.17], [-0.19, 0.74, -0.19]), rod([-0.2, 0.62, -0.17], [-0.3, 0.69, -0.17]), rod([-0.17, 0.57, -0.17], [-0.1, 0.68, -0.2])];
    add(cubes([-0.33, 0.16, 0.0, 0.77, -0.23, -0.12], (x, y, z) => { for (const [i, t] of twigs.entries()) { const [d, k] = t(x, y, z); if (d < (i ? 0.0165 - 0.006 * k : 0.024)) return noise(Math.floor(x / u), Math.floor(y / u / 3)) > 0.7 ? '#33210b' : '#523813'; } return null; }), 'chest', high);
  }
}

// --- Limbs ------------------------------------------------------------------
const ARM = [[-0.58, 0.0255, 0.03], [-0.5, 0.028, 0.0325], [-0.4, 0.0365, 0.0395], [-0.32, 0.039, 0.042], [-UPPER, 0.0385, 0.042], [-0.2, 0.0475, 0.0525], [-0.1, 0.053, 0.06], [-0.03, 0.054, 0.066], [0.03, 0.04, 0.055], [0.05, 0.02, 0.03]];
const LEG = [[-0.84, 0.042, 0.052, 0], [-0.76, 0.0395, 0.0475, -0.004], [-0.66, 0.049, 0.058, -0.009], [-0.56, 0.058, 0.068, -0.01], [-0.47, 0.062, 0.07, -0.002], [-THIGH, 0.067, 0.075, 0.002], [-0.26, 0.079, 0.089, 0.003], [-0.12, 0.09, 0.106, 0], [0.0, 0.094, 0.115, -0.004], [0.07, 0.08, 0.1, -0.002]];
function limbs(add, look) {
  const { cloth, dark, light, belt, beltDark, hand } = look, u = size(), fine = Q > 0.4;
  for (const [n, s] of [['L', -1], ['R', 1]]) {
    const bare = s < 0, elbow = blend('arm' + n, 'fore' + n, -UPPER, 0.06);
    // Sleeve tied at the elbow, bandages to the wrist; the other arm is down to the bone
    add(cubes([-0.075, 0.075, -0.585, 0.05, -0.08, 0.08], (x, y, z) => {
      const r = out(ARM, 2.2, x, y, z), up = (t) => r <= 1 + t / 0.045;
      if (y < -0.585 + 0.01) return null;
      if (bare && y < -0.345) {
        if (y > -0.345 - 0.03 * noise(Math.floor(x / u), Math.floor(z / u)) && up(0.004)) return dark; // torn sleeve
        const open = bell(0, y, 0, -0.45, 1, 0.055), bones = [0.014, -0.014].some((bz) => Math.hypot(x + 0.004, z - bz) < Math.max(0.0085, u * 0.55));
        if (open > 0.3) { if (bones) return '#ddd5b6'; return x > 0.004 && up(-0.004) && open < 0.75 ? '#4a1520' : null; }
        return up(-0.002) ? (open > 0.12 ? '#4a1520' : hand) : null;
      }
      if (Math.abs(y + 0.325) < 0.013) return up(0.012) ? (Math.abs(y + 0.325) < u * 0.5 ? beltDark : belt) : null;
      if (y < -0.335) { const wrap = Math.sin((y + x * 0.35 * s + z * 0.2) * 165); if (!up(wrap > 0 ? 0.006 : 0)) return null; return wrap < -0.5 ? beltDark : belt; }
      const fold = Math.sin(y * 105 + Math.atan2(z, x) * 2) * bell(0, y, 0, -0.25, 1, 0.06);
      if (!up(fine && fold > 0.35 ? 0.006 : 0)) return null;
      return fold < -0.35 && fine ? dark : z < -0.012 ? dark : fold > 0.5 || y > 0.02 ? light : cloth;
    }), 'arm' + n, (x, y) => (y > -0.12 ? (() => { const a = 1 - smoothstep(y, -0.1, 0.05) * 0.6; return [['upper', 1 - a], ['arm' + n, a]]; })() : elbow(x, y)));
    // A hand with four fingers of three bones, and a thumb
    const min = u * 0.56, bonesOf = [];
    [0.0315, 0.0105, -0.0105, -0.0315].forEach((z, f) => { const l = [0.078, 0.088, 0.08, 0.06][f], c = 0.12 + 0.05 * f; let p = [0, -0.085, z]; [[0.5, c], [0.28, c + 0.35], [0.22, c + 0.65]].forEach(([k, a], i) => { const e = [p[0] - s * Math.sin(a) * l * k, p[1] - Math.cos(a) * l * k, p[2] + z * 0.06]; bonesOf.push([rod(p, e), 0.0098 - 0.0008 * i, i === 2]); p = e; }); });
    bonesOf.push([rod([0, -0.02, 0.026], [-s * 0.008, -0.058, 0.05]), 0.0125, false], [rod([-s * 0.008, -0.058, 0.05], [-s * 0.017, -0.096, 0.056]), 0.0105, true]);
    const PALM = [[-0.1, 0.0135, 0.042], [-0.06, 0.0165, 0.042], [-0.02, 0.018, 0.034], [0.02, 0.02, 0.0275]], wear = look.gloves && !bare;
    add(cubes([-0.05, 0.05, -0.185, 0.02, -0.055, 0.075], (x, y, z) => {
      for (const [d, r, last] of bonesOf) { const [far, t] = d(x, y, z); if (far < Math.max(min, r)) return last && t > 0.75 && s * x > -0.045 && fine ? (wear ? hand : '#2b2b26') : wear && !last ? dark : hand; }
      if (y > -0.1 && out(PALM, 2.4, x, y, z) <= 1) return wear ? (s * x > 0.006 ? cloth : dark) : hand;
      return null;
    }), 'hand' + n);

    // Loose trousers gathered under the knee, cross-tied shins
    const low = blend('thigh' + n, 'shin' + n, -THIGH, 0.07), torn = !bare;
    add(cubes([-0.115, 0.115, -0.84, 0.07, -0.13, 0.13], (x, y, z) => {
      const r = out(LEG, 2.3, x, y, z), up = (t) => r <= 1 + t / 0.065, a = Math.atan2(x, z);
      if (torn && y < -0.5 && y > -0.72 && z > 0.01 && Math.abs(x) < 0.03 + 0.008 * Math.sin(y * 80)) { // shin bone
        if (Math.hypot(x, z - 0.03) < Math.max(0.0135, u * 0.55)) return '#ddd5b6'; return z < 0.022 && up(0) ? '#4a1520' : null;
      }
      if (Math.abs(y + 0.485) < 0.015) return up(0.02) ? (Math.abs(y + 0.485) < u * 0.5 ? beltDark : belt) : null;
      if (y < -0.5) {
        const A = Math.abs(((y * 9 + a / Math.PI) % 1 + 1) % 1 - 0.5), B = Math.abs(((y * 9 - a / Math.PI) % 1 + 1) % 1 - 0.5), cord = Math.min(A, B) < 0.085;
        if (!up(cord ? 0.009 : 0)) return null;
        return cord ? belt : y < -0.79 ? dark : z < -0.02 ? dark : cloth;
      }
      // Knee guard on one side, a patch on the other
      const knee = Math.hypot(x / 0.052, (y + THIGH + 0.005) / 0.056);
      if (z > 0.02 && knee < 1 && up(bare ? 0.018 : 0.008)) return bare ? (knee > 0.74 ? '#3c3f46' : knee < 0.3 ? '#a3a7b0' : '#747882') : fine && (Math.floor(x / u) + Math.floor(y / u)) % 3 === 0 ? light : beltDark;
      const fold = Math.sin(y * 75 + x * 30) * bell(0, y, 0, -0.43, 1, 0.07) + 0.7 * Math.sin(a * 5 + y * 8) * bell(0, y, 0, -0.2, 1, 0.13), puff = 0.016 * bell(0, y, 0, -0.445, 1, 0.04);
      if (!up(puff + (fine && fold > 0.4 ? 0.007 : 0))) return null;
      return fold < -0.42 && fine ? dark : z < -0.03 ? dark : fold > 0.62 ? light : cloth;
    }), 'thigh' + n, (x, y) => { const h = smoothstep(y, -0.13, 0.07); return h > 0 ? [['hips', h], ['thigh' + n, 1 - h]] : low(x, y); });
    // Split-toed shoe; the other foot has lost the front of it
    const FOOT = [[-0.09, 0.05, 0.118, 0.038], [-0.06, 0.05, 0.114, 0.036], [-0.035, 0.046, 0.092, 0.02], [-0.005, 0.043, 0.066, 0.002], [0.04, 0.042, 0.052, 0]];
    add(cubes([-0.07, 0.07, -0.09, 0.04, -0.1, 0.19], (x, y, z) => {
      const wide = lerp(0.82, 1.06, smoothstep(z, -0.04, 0.1)), toes = z > 0.075;
      if (out(FOOT, 2.5, x / wide, y, z) > 1) return null;
      if (toes && Math.abs(x + s * 0.017) < Math.max(u * 0.5, 0.004) && y > -0.08) return null;
      if (y < -0.072) return torn && toes ? null : '#0c0a0c';
      if (torn && z > 0.085) { if (Math.abs(((x / 0.024) % 1 + 1) % 1 - 0.5) > 0.42 && fine) return null; return z > 0.135 ? '#2b2b26' : hand; }
      return Math.abs(z - 0.03 + y * 0.4) < 0.012 || Math.abs(y - 0.015) < 0.01 ? belt : y > -0.03 ? cloth : dark;
    }), 'foot' + n);
  }
}
const ninja = (look) => { const model = (add) => { head(add, look); body(add, look); limbs(add, look); }; model.blocks = true; return model; };

// Bone white with red behind the slit; the crowned one; the one with the cross; the burning skull
export const blockPale = ninja({ cloth: '#eee8b4', dark: '#c4bc86', light: '#fbf7d2', skin: '#d4002a', eye: '#7a0018', brow: '#8a0018', bars: true, belt: '#cf0a2c', beltDark: '#7d0519', hand: '#cfc896', side: 1 });
export const blockKing = ninja({ cloth: '#3d171d', dark: '#1d0b0f', light: '#5c2730', skin: '#d99e78', brow: '#5a3322', eye: '#f2f0ea', crown: true, beads: '#e0dcc2', belt: '#c19a2c', beltDark: '#74581a', hand: '#a58a6e', gloves: true, side: 1 });
export const blockCross = ninja({ cloth: '#303035', dark: '#141417', light: '#4a4a52', skin: '#d99e78', brow: '#4a2e20', eye: '#f2f0ea', beads: '#dcd9b8', cross: true, hilt: 'sword', side: 1, belt: '#6a6a72', beltDark: '#3a3a42', hand: '#9fae84', gloves: true });
export const blockSkull = ninja({ cloth: '#3f2670', dark: '#23143f', light: '#5a3a95', skin: '#d6cfbb', skull: true, hilt: 'branch', side: 1, belt: '#8f7ab8', beltDark: '#54427c', hand: '#d6cfbb' });
