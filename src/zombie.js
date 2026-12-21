// What every zombie is made of: the tools to model one in code, a skeleton, the
// shader for rotten skin and grave cloth, and the rig that claws its way out of
// the ground and runs. Who it looks like is in benny.js, nonja.js and
// xiii.js; the four-legged ones are in beast.js.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { coarsen } from './shapes.js';
import { uniforms, PULSE, NOISE, BUMP } from './materials.js';
import { arm } from './weapons.js';

// What a surface is made of; the shader adds the matching fine detail.
export const PLAIN = 0, SKIN = 1, RAW = 1.3 /* skin that keeps its colour: less rot */, CLOTH = 2, FINE = 2.4 /* shirt: no heavy folds */, HAIR = 3, FUR = 3.3, GLOW = 4;
export const V = (x, y, z) => new THREE.Vector3(x, y, z);
const { lerp, clamp, smoothstep, damp } = THREE.MathUtils;
export const palette = (names) => Object.fromEntries(Object.entries(names).map(([k, c]) => [k, new THREE.Color(c)]));

export let Q = 1; // geometry detail: 1 close up, lower for the far model
export const q = (n, min) => Math.max(min, Math.round(n * Q));

// --- Geometry helpers -------------------------------------------------------
// A body made of stacked rounded-box sections: [y, halfWidth, halfDepth, zOffset].
export const at = (secs, y) => {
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
export const tint = (g, color, kind = PLAIN) => { // color: css colour or (x, y, z, Color) => void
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
export function loft(secs, color, kind, { seg = 22, n = 2.5, rows = 18, rag = 0, shape = null, levels = null } = {}) {
  if (mend.on) rag = Math.min(rag, 0.004); // a hem, not a tear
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
export const levels = (...spans) => {
  const out = [];
  spans.forEach(([y, n], i) => { const b = spans[i + 1]; if (!b) { out.push(y); return; } n = q(n, 1); for (let k = 0; k < n; k++) out.push(lerp(y, b[0], k / n)); });
  return out;
};
// A limb that follows a bent centre line: [x, y, z, halfWidth, halfDepth], depth
// along z. Remembers how far along each vertex is, counted in sections.
export function limb(secs, color, kind, { seg = 22, rows = 30, rag = 0, fold = null } = {}) {
  if (mend.on) rag = Math.min(rag, 0.004);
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
export const surface = (secs, n, side = 1) => (x, y) => {
  const [w, d, cz] = at(secs, y);
  return cz + side * d * (1 - Math.min(0.999, Math.abs(x / w)) ** n) ** (1 / n);
};
// A piece of cloth or skin lying on the front (or back) of a loft.
export function cloth(z, y0, y1, xl, xr, lift, color, kind, { rows = 12, cols = 8, side = 1, dome = 0 } = {}) {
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
export const oval = (z, cx, cy, a, b, lift, color, kind = PLAIN, { from = -1, dome = 0 } = {}) => {
  const w = (y) => a * Math.sqrt(Math.max(0, 1 - ((y - cy) / b) ** 2));
  return cloth(z, cy + b * from * 0.999, cy + b * 0.999, (y) => cx - w(y), (y) => cx + w(y), lift, color, kind, { rows: 10, cols: 10, dome });
};
export const place = (g, color, kind, x = 0, y = 0, z = 0, sx = 1, sy = sx, sz = sx, rx = 0, ry = 0, rz = 0) => {
  g.applyMatrix4(new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), V(sx, sy, sz)));
  return tint(g, color, kind);
};
export const ball = (w = 12, h = 9) => new THREE.SphereGeometry(1, q(w, 5), q(h, 4));
export const tube = (pts, r, color, kind, closed = false, seg = 24) => tint(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, closed), q(seg, 6), r, q(8, 5), closed), color, kind);
// A tapering strip along a path: hair, fingers, ribs, stitches, the tie.
// width(t) is the half width, flat squashes it along normal(p).
export function sweep(pts, width, { sides = 6, flat = 1, normal = null, color, kind = PLAIN } = {}) {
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
export const curve = (pts, n) => new THREE.CatmullRomCurve3(pts).getPoints(q(n, 3));

// --- Skeleton ---------------------------------------------------------------
export const UPPER = 0.29, FORE = 0.27, THIGH = 0.4, SHIN = 0.42, HIP = 0.9, BEND = 0.28;
const BONES = [ // name, parent, position, scale
  ['hips', null, [0, HIP, 0]], ['chest', 'hips', [0, 0, 0]], ['upper', 'chest', [0, BEND, 0]],
  ['tie', 'upper', [0, 0.5 - BEND, 0.112]],
  ['neck', 'upper', [0, 0.58 - BEND, -0.004], 1.18], ['skull', 'neck', [0, 0.28, 0]], ['pout', 'skull', [0, -0.12, 0.1]], ['scream', 'skull', [0, -0.12, 0.1]],
  ['knot', 'skull', [0.075, 0.125, -0.165]], // Nonja's headband is tied here, XIII's flame burns from it
  ['earL', 'skull', [-0.092, 0.2, -0.01]], ['earR', 'skull', [0.092, 0.2, -0.01]],
  ...[['L', -1], ['R', 1]].flatMap(([n, s]) => [
    ['arm' + n, 'upper', [s * 0.232, 0.45 - BEND, -0.005]], ['fore' + n, 'arm' + n, [0, -UPPER, 0]], ['hand' + n, 'fore' + n, [0, -FORE, 0]], ['grip' + n, 'hand' + n, [0, 0, 0]], // grip: the four fingers, which close round whatever he is holding
    ['thigh' + n, 'hips', [s * 0.095, -0.015, 0]], ['shin' + n, 'thigh' + n, [0, -THIGH, 0]], ['foot' + n, 'shin' + n, [0, -SHIN, 0]],
  ]),
];
export const numbered = (list) => Object.fromEntries(list.map((b, i) => [b[0], i]));
export function skeleton(list = BONES) {
  const index = numbered(list), bones = list.map(([name, parent, p, s], i) => { const b = new THREE.Bone(); b.name = name; b.position.set(...p); if (s) b.scale.setScalar(s); return b; });
  list.forEach(([, parent], i) => parent && bones[index[parent]].add(bones[i]));
  bones[0].updateMatrixWorld(true);
  return bones;
}

// Both rigs face along +Z. Turn the neck first, then solve again at the
// displaced skull, after the world rotation and the dive have been applied.
// Share scratch storage across the cast. The running animation has no IK cost.
const sight = V(), angles = new THREE.Euler(), turnTo = new THREE.Quaternion(), tiltPalm = new THREE.Quaternion();
function turnJoint(joint, target, weight, share, limit) {
  joint.parent.worldToLocal(sight.copy(target)).sub(joint.position);
  const yaw = Math.atan2(sight.x, sight.z), pitch = -Math.atan2(sight.y, Math.hypot(sight.x, sight.z));
  angles.set(clamp(pitch * share, -limit, limit), clamp(yaw * share, -limit, limit), joint.rotation.z, 'YXZ');
  joint.quaternion.slerp(turnTo.setFromEuler(angles), weight);
}
export function watch(target, weight = 1) {
  if (weight <= 0) return;
  turnJoint(this.bones.neck, target, weight, .51, .64);
  turnJoint(this.bones.skull, target, weight, 1, .78);
}

// --- Shared pieces ----------------------------------------------------------
export const bell = (x, y, cx, cy, rx, ry) => Math.exp(-(((x - cx) / rx) ** 2) - ((y - cy) / ry) ** 2);
export const blend = (a, b, y0, r) => (x, y) => { const w = smoothstep(y, y0 - r, y0 + r); return [[a, w], [b, 1 - w]]; };
export const spine = (x, y) => { const a = smoothstep(y, -0.1, 0.1), b = smoothstep(y, BEND - 0.12, BEND + 0.1); return [['hips', 1 - a], ['chest', a * (1 - b)], ['upper', b]]; };
// A hole ripped in cloth: dark inside, frayed edge bent outwards.
// While this is on, bodies are made as they were before the grave: no wounds, no seams, no rags. See wardrobe()
export const mend = { on: false };
export function rip(add, bone, weights, z, cx, cy, a, b, inside, edge) {
  if (mend.on) return;
  add(oval(z, cx, cy, a, b, 0.003, inside), bone, weights);
  const n = q(15, 8);
  for (let i = 0; i < n; i++) {
    const t = (i / n) * Math.PI * 2 + 0.2, r = 1.02 + (i % 3) * 0.04, p = (k, l) => { const x = cx + Math.cos(t + l * 0.12) * a * k, y = cy + Math.sin(t + l * 0.12) * b * k; return V(x, y, z(x, y) + l * 0.012 + 0.002); };
    add(sweep([p(r + 0.16, 0), p(r, 0.6), p(0.72 - (i % 2) * 0.14, 1)], (u) => (Math.min(a, b) * 0.3) * (1 - u * 0.85), { sides: 4, flat: 0.22, normal: (_, o) => o.set(0, 0, 1), color: edge, kind: CLOTH }), bone, weights);
  }
}

export const stitches = (add, bone, z, pts, n, size) => {
  if (mend.on) return;
  const path = new THREE.CatmullRomCurve3(pts.map(([x, y]) => V(x, y, z(x, y) + 0.002)));
  add(sweep(path.getPoints(q(14, 4)), (t) => 0.0034 * (1 - (2 * t - 1) ** 4), { sides: 5, color: '#4a1520' }), bone);
  if (Q < 1) return;
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n, p = path.getPoint(t), d = path.getTangent(t), c = V(-d.y, d.x, 0).normalize().multiplyScalar(size * (0.8 + (i % 2) * 0.35));
    const a = [-1, 0, 1].map((k) => { const s = p.clone().addScaledVector(c, k); s.z = z(s.x, s.y) + (k ? 0 : 0.006); return s; });
    add(sweep(curve(a, 5), () => 0.0021, { sides: 4, color: '#071410' }), bone);
  }
};

// look: { skin, skinDark, nail } as colours, kind: what it is covered in.
// Fingers of three bones each, curling a little, with knuckles and broken nails.
export function hand(add, s, n, look, kind = SKIN) {
  const bone = 'hand' + n, shade = (t, k) => k.copy(look.skin).lerp(look.skinDark, 0.1 + 0.45 * smoothstep(t, 0.55, 1));
  // root, radius, bones' lengths, how far each turns towards the palm, and sideways
  const finger = (root, r, bonesOf, curl, fan, nailSize = 1, to = bone) => {
    const pts = [root.clone()], p = root.clone(), d = V(), joints = [];
    bonesOf.forEach((l, i) => {
      d.set(-s * Math.sin(curl[i]), -Math.cos(curl[i]), Math.sin(fan) * (1 - 0.25 * i)).normalize();
      pts.push(p.clone().addScaledVector(d, l * 0.5)); p.addScaledVector(d, l); pts.push(p.clone()); joints.push((i + 1) / bonesOf.length);
    });
    const path = curve(pts, 15), knuckle = (t) => joints.slice(0, -1).reduce((m, j) => m + Math.exp(-(((t - j) / 0.07) ** 2)), 0);
    add(sweep(path, (t) => r * (1 - 0.2 * t + 0.1 * knuckle(t)) * Math.sqrt(Math.max(0.03, 1 - Math.max(0, (t - 0.86) / 0.14) ** 2)), { sides: q(9, 4), color: (t, j, k) => shade(t, k).lerp(look.skinDark, 0.22 * knuckle(t)), kind }), to);
    if (Q < 0.4 || !nailSize) return;
    // Nail: a flat plate on the back of the last bone, grown past the tip
    const back = V(s * d.y * -1, s * d.x, 0).normalize();
    const at = p.clone().addScaledVector(back, r * 0.62);
    add(sweep([at.clone().addScaledVector(d, -0.017), at.clone().addScaledVector(d, -0.007), at.clone().addScaledVector(d, 0.003), at.clone().addScaledVector(d, 0.007).addScaledVector(back, -0.002)], (t) => r * 0.66 * (1 - 0.35 * t ** 3), { sides: 6, flat: 0.3, normal: (_, o) => o.copy(back), color: look.nail }), to);
  };
  const Z = [0.0305, 0.0105, -0.0095, -0.028], L = [[0.037, 0.024, 0.019], [0.041, 0.027, 0.02], [0.038, 0.025, 0.019], [0.029, 0.019, 0.017]], R = [0.0094, 0.0097, 0.0092, 0.0079];
  for (let f = 0; f < 4; f++) {
    const c = 0.1 + f * 0.05;
    finger(V(0, -0.084 + 0.004 * Math.abs(f - 1), Z[f]), R[f], [0.014 + L[f][0], L[f][1], L[f][2]], [c, c + 0.3, c + 0.55], [0.12, 0.03, -0.05, -0.15][f], kind === SKIN || kind > 1 && kind < 1.5 ? 1 : 0, 'grip' + n);
    if (Q < 1) continue;
    add(place(ball(8, 6), look.skin, kind, s * 0.0062, -0.088, Z[f] * 0.98, 0.0066, 0.012, 0.0082), bone); // knuckle
    add(sweep(curve([V(s * 0.0135, -0.012, Z[f] * 0.45), V(s * 0.0165, -0.048, Z[f] * 0.8), V(s * 0.013, -0.085, Z[f])], 6), (t) => 0.0029 * Math.sin(Math.PI * clamp(0.12 + t * 0.8, 0, 1)), { sides: 5, color: look.skin, kind }), bone); // tendon
  }
  finger(V(-s * 0.002, -0.022, 0.02), 0.0125, [0.037, 0.03, 0.024], [0.18, 0.28, 0.45], 0.72, kind === SKIN || kind > 1 && kind < 1.5 ? 1 : 0);
  add(place(ball(12, 9), look.skin, kind, -s * 0.0075, -0.037, 0.023, 0.0125, 0.032, 0.0165, 0.4), bone); // ball of the thumb
}


// Skin from inside the sleeve to the knuckles in one piece, so the wrist bends
// instead of hinging. torn: worn through to the bone.
export function forearm(add, s, n, look, torn) {
  const up = 'arm' + n, low = 'fore' + n, wrist = blend(low, 'hand' + n, -FORE, 0.04);
  const gone = (y) => (torn ? bell(0, y, 0, -0.15, 1, 0.046) : 0);
  add(loft([[-0.37, 0.0085, 0.034], [-0.36, 0.0125, 0.04], [-0.335, 0.0155, 0.0425], [-0.3, 0.0172, 0.0365], [-0.274, 0.0182, 0.0268], [-0.25, 0.0192, 0.0258], [-0.2, 0.0238, 0.0288], [-0.13, 0.032, 0.0355], [-0.06, 0.0362, 0.0395], [0.02, 0.035, 0.0385], [0.06, 0.033, 0.036]], (x, y, z, c) => {
    c.copy(look.skin).lerp(look.skinDark, 0.35 * smoothstep(-z, -0.01, 0.04) + 0.25 * smoothstep(-y, 0.3, 0.37)).lerp(look.wound, smoothstep(-x, 0.008, 0.02) * gone(y));
  }, SKIN, {
    seg: 24, n: 2.15, levels: levels([-0.37, 3], [-0.35, 10], [-0.24, 8], [-0.1, 6], [0.06, 0]),
    shape: (v) => { v.x += 0.0155 * smoothstep(-v.x, 0, 0.022) * gone(v.y); },
  }), low, (x, y, z) => (y > -0.1 ? blend(up, low, 0, 0.075)(x, y) : wrist(x, y)));
  if (torn) for (const z of [-0.012, 0.013]) add(sweep(curve([V(-0.0165, -0.08, z), V(-0.02, -0.15, z), V(-0.0135, -0.22, z * 0.85)], 8), (t) => 0.0066 + 0.003 * (2 * t - 1) ** 4, { sides: 7, color: (t, j, c) => c.copy(look.bone).lerp(look.wound, 0.4 * (2 * t - 1) ** 4) }), low);
}

// Everything below the knee. bare: lost a shoe, toes with claws and the shin bone show.
export function shank(add, s, n, look, bare) {
  const low = 'shin' + n, foot = 'foot' + n;
  // Calf, ankle, heel and instep in one piece
  const ankle = blend(low, foot, -SHIN + 0.012, 0.04);
  add(loft([[-0.504, 0.04, 0.098, 0.036], [-0.492, 0.047, 0.108, 0.037], [-0.47, 0.0465, 0.101, 0.033], [-0.448, 0.041, 0.078, 0.016], [-0.424, 0.037, 0.055, 0.001], [-0.395, 0.0345, 0.044, -0.004], [-0.35, 0.0325, 0.0405, -0.003], [-0.27, 0.039, 0.047, -0.005], [-0.16, 0.052, 0.063, -0.012], [-0.07, 0.05, 0.06, -0.006], [0.02, 0.048, 0.055, 0]], (x, y, z, c) => {
    c.copy(look.skin).lerp(look.skinDark, (bare ? 0.1 : 0.8) + 0.2 * smoothstep(-z, -0.01, 0.05)).lerp(look.soil, 0.75 * smoothstep(-y, 0.455, 0.5));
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
    add(sweep(curve([V(0.008, -0.19, 0.041), V(0.005, -0.25, 0.043), V(0.002, -0.31, 0.037)], 7), (t) => 0.011 * Math.sin(Math.PI * clamp(t, 0.12, 0.88)), { sides: 7, color: look.bone }), low); // shin bone
    for (let i = 0; i < 5; i++) { // lost a shoe: toes with claws
      const x = -0.036 + i * 0.0185, r = [0.0165, 0.0125, 0.012, 0.0112, 0.0102][i], z0 = [0.122, 0.126, 0.119, 0.109, 0.096][i], mid = V(x, -0.061, z0 + 0.012);
      add(sweep(curve([V(x * 0.9, -0.056, z0 - 0.05), mid, V(x, -0.07, z0 + 0.03)], 5), (t) => r * (1 - 0.3 * t * t), { sides: 7, color: look.skin, kind: SKIN }), foot);
      add(sweep([V(x, -0.064, z0 + 0.024), V(x, -0.072, z0 + 0.044)], (t) => r * 0.75 * (1 - t * 0.9), { sides: 5, color: look.nail }), foot);
    }
  }
}

// Contact shading stays on the same vertices when a sleeve or paw bends.
// Darken the feet at the soil line and the cloth under the chin or muzzle.
// No extra material, triangles, texture lookup or per-frame CPU work.
function contactTint(g, quadruped) {
  const {position, color, kind} = g.attributes;
  for (let i = 0; i < position.count; i++) {
    const y = position.getY(i);
    if (kind.getX(i) >= 3.5) continue;
    let shadow = .24*(1-smoothstep(y,.015,.15));
    if (quadruped) {
      if (y > .32 && y < .63) shadow += .17*(1-smoothstep(y,.32,.63));
    } else if (y > 1.28 && y < 1.62) {
      const neck = Math.max(0,1 - Math.abs(1.48-y)*5);
      shadow += .23*neck*(1-smoothstep(Math.abs(position.getX(i)),.1,.29));
    }
    if (shadow > 0) {
      const c = i*3, rgb = color.array;
      rgb[c] *= 1-shadow; rgb[c+1] *= 1-.91*shadow; rgb[c+2] *= 1-.68*shadow;
    }
  }
  return g;
}

// Height of the lower of toe and heel in the rig's local space. Working from
// the joint transforms avoids a recursive matrix walk + inverse per foot.
const support = V(), down = V();
export function soleHeight(hips, thigh, shin, foot, chest = null, toe = .17) {
  const half = (toe + .085)/2;
  support.set(0,-.084,toe-half);
  down.set(0,0,half);
  support.applyQuaternion(foot.quaternion).add(foot.position).applyQuaternion(shin.quaternion)
    .add(shin.position).applyQuaternion(thigh.quaternion).add(thigh.position);
  down.applyQuaternion(foot.quaternion).applyQuaternion(shin.quaternion).applyQuaternion(thigh.quaternion);
  if (chest) {
    support.applyQuaternion(chest.quaternion).add(chest.position);
    down.applyQuaternion(chest.quaternion);
  }
  return hips.position.y + support.applyQuaternion(hips.quaternion).y - Math.abs(down.applyQuaternion(hips.quaternion).y);
}

// --- Assembly ---------------------------------------------------------------
function geometry(model, detail, list) {
  Q = detail;
  const rest = skeleton(list), INDEX = numbered(list), parts = [];
  // frame: the bone a piece is modelled around, null for the ground he stands on. follow: which bones move it, a
  // name or (x, y, z) => [[bone, weight], …], defaulting to the frame itself.
  const add = (g, frame, follow = frame) => {
    // Both skeletons have fewer than 256 bones. Use 12 instead of 24 bytes
    // per skinned vertex. Quantise cumulative weights so the sum stays 1.
    const p = g.attributes.position, idx = new Uint8Array(p.count * 4), w = new Uint16Array(p.count * 4);
    if (typeof follow === 'string') {
      const joint = INDEX[follow];
      for (let i = 0; i < idx.length; i += 4) { idx[i] = joint; w[i] = 65535; }
    } else for (let i = 0; i < p.count; i++) {
      const influences = follow(p.getX(i), p.getY(i), p.getZ(i), g.userData.along?.[i]);
      let partial = 0, assigned = 0;
      for (let k = 0; k < influences.length; k++) {
        const [b, v] = influences[k];
        partial += v;
        const next = k === influences.length - 1 ? 65535 : clamp(Math.round(partial * 65535), assigned, 65535);
        idx[i * 4 + k] = INDEX[b]; w[i * 4 + k] = next - assigned; assigned = next;
      }
    }
    g.setAttribute('skinIndex', new THREE.BufferAttribute(idx, 4));
    g.setAttribute('skinWeight', new THREE.BufferAttribute(w, 4, true));
    g.deleteAttribute('uv'); g.userData = {};
    if (frame) g.applyMatrix4(rest[INDEX[frame]].matrixWorld);
    parts.push(g);
  };
  model(add);
  Q = 1;
  return contactTint(mergeGeometries(parts), list !== BONES);
}

function material(voxel = false) {
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, emissive: '#ffffff', emissiveIntensity: 0.2 });
  // The voxel models contain only enamel and emissive faces. Compile
  // away the skin, cloth and hair paths, preserving the same patina.
  if (voxel) mat.defines.VOXEL_ENAMEL = 1;
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uNoise: uniforms.uNoise, uBeat: uniforms.uBeat, uHeal: uniforms.uHeal, uPulse: { value: PULSE } });
    s.vertexShader = 'attribute float kind; varying float vKind; varying vec3 vRest; varying float vAbove;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvKind = kind; vRest = position;')
      .replace('#include <project_vertex>', 'vAbove = transformed.y;\n#include <project_vertex>');
    s.fragmentShader = 'varying float vKind, vAbove; varying vec3 vRest; uniform float uBeat, uHeal; uniform vec3 uPulse;\n' + NOISE + s.fragmentShader
      .replace('void main() {', BUMP + '\nvoid main() {')
      .replace('#include <color_fragment>', /* glsl */ `
        #include <color_fragment>
        // The footprint follows the actual projected scale, including larger
        // bosses. Suppress subpixel thread/vein patterns before they shimmer.
        vec3 footprint = fwidth(vRest);
        float pixel = max(max(footprint.x, footprint.y), footprint.z);
        float detail = (1. - smoothstep(.008, .029, pixel)) * (1. - smoothstep(10., 19., vViewPosition.z));
        float micro = 1. - smoothstep(.002, .007, pixel);
        float sick = 1. - uHeal, vein = 0., relief = 0., finish = .62, nap = 0.;
        float isGlow = step(3.5, vKind);
        // Rest coordinates keep the grain anchored as clothing stretches.
        // A distant character samples no volume textures.
        #ifndef VOXEL_ENAMEL
        if (vKind > .5 && vKind < 1.5) {
          float rot = (1. - .8 * step(1.2, vKind)) * sick;
          float stain = .5, grain = .5;
          if (detail > 0.) {
            stain = fbm2(vRest * 20.);
            if (micro > 0.) grain = vnoise(vRest * 84.);
            // Explicit-LOD reads only where a mask can affect the pixel.
            // Leave the relief derivatives below outside these branches.
            if (sick > 0.) {
              float vessel = abs(vnoise(vRest * 16. + stain * 1.4) - .5);
              if (vessel < .047) {
                vein = (1. - smoothstep(.014, .047, vessel)) * smoothstep(.45, .68, vnoise(vRest * 8. + 9.));
                vein *= (.28 + .72 * rot) * sick * detail;
              }
            }
          }
          float bruise = (1. - smoothstep(.21, .43, stain)) * rot * detail;
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.22,.28,.088), smoothstep(.56,.78,stain) * .51 * rot * detail);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.061,.045,.13), bruise * .55);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.025,.045,.12), vein * .66);
          diffuseColor.rgb *= 1.04 + (grain - .5) * .26 * micro;
          if (vKind < 1.2) {
            float lum = dot(diffuseColor.rgb, vec3(.3,.55,.15));
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.,.5,.33) * (.2 + lum * 2.7), uHeal * .88);
          } else diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 1.16 + .015, uHeal);
          finish = .62 - .22 * bruise - .13 * vein;
          relief = (stain - .5) * .005 * detail + (grain - .5) * .0015 * micro + vein * .002;
        } else if (vKind >= 1.5 && vKind < 2.5) {
          float coarse = 1. - .75 * step(2.2, vKind);
          float low = 1. - smoothstep(.25, 1.15, vRest.y);
          float folds = .5, twill = 0., grit = 0.;
          if (detail > 0.) {
            folds = fbm2(vRest * vec3(15., 5., 15.));
            if (sick > 0.) {
              float dirt = vnoise(vRest * 26. + folds);
              grit = smoothstep(.54,.76,dirt) * mix(.15,.71,low) * mix(.6,1.,coarse) * sick * detail;
            }
            // Offset diagonal ridges between the threads like a heavy twill.
            vec2 uv = vec2(vRest.x + .67*vRest.z, vRest.y - .33*vRest.z) * 480.;
            if (micro > 0.) twill = sin(uv.x + uv.y + folds * 5.) * cos(uv.y - uv.x * .45) * micro;
          }
          diffuseColor.rgb *= 1. + (folds - .5) * .78 * coarse * detail + twill * .14;
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.078,.051,.036), grit);
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 1.22 + .012, uHeal);
          relief = (folds - .5) * .013 * coarse * detail + twill * .00036 + grit * .002;
          finish = .74 + .15 * coarse - .22 * grit;
          nap = .4;
        } else if (vKind >= 2.5 && vKind < 3.5) {
          float fur = step(3.1, vKind);
          float locks = .5, strand = .5;
          if (detail > 0.) {
            vec3 axis = mix(vec3(22., 5., 16.), vec3(23., 14., 7.), fur);
            locks = vnoise(vRest * axis);
            if (micro > 0.) strand = fbm2(vRest * axis * vec3(4.4,3.5,3.) + locks * 1.4);
          }
          float pile = (locks - .5) * .37 * detail + (strand - .5) * .54 * micro;
          diffuseColor.rgb *= 1. + pile;
          float mud = (1. - smoothstep(.1,.55,vRest.y)) * smoothstep(.55,.8,locks) * sick * fur;
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.09,.065,.05), mud * .68 * detail);
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 1.2 + .01, uHeal * fur);
          relief = pile * .006;
          finish = .51 + .22 * fur - .17 * pile;
          nap = .78 + pile;
        } else
        #endif
        if (isGlow < .5 && detail > 0.) {
          // Enamel on buckles, masks and the pixel-art fighters.
          float patina = (vnoise(vRest * 40.) - .5) * detail;
          diffuseColor.rgb *= 1. + .19 * patina;
          finish = .49 + .24 * patina;
        }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = finish;')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = bumpNormal(normal, relief);')
      .replace('#include <emissivemap_fragment>', /* glsl */ `
        #include <emissivemap_fragment>
        totalEmissiveRadiance *= diffuseColor.rgb;
        float grazing = 1. - clamp(dot(normal, normalize(vViewPosition)), 0., 1.);
        float edge = grazing * grazing;
        totalEmissiveRadiance += (diffuseColor.rgb * .48 + vec3(.042,.087,.14) * (.72 + nap)) * edge;
        totalEmissiveRadiance += uPulse * vein * (.12 + uBeat * .55); // the chain is what keeps him moving
        float daylight = mix(.04, 1., smoothstep(-1.15, .12, vAbove)); // little light gets down into his hole
        diffuseColor.rgb *= daylight; totalEmissiveRadiance *= daylight;
        totalEmissiveRadiance += vColor.rgb * isGlow * (1.3 + uBeat * 1.6);`);
  };
  return mat;
}

export const NEAR = 2, MIDDLE = 1, FAR = 0;
export let cloak = null;
export let enamel = null;
// Everything that is shared by all the zombies of one kind
export function wardrobe(models, list = BONES, well = false) {
  cloak ??= material();
  enamel ??= material(true);
  if (well) { // the same people, mended: made with the flag up, and their skin keeps the colour it is, Benny's green included
    mend.on = true; const out = wardrobe(models, list); mend.on = false;
    for (const levels of Object.values(out)) for (const g of levels) { const k = g.attributes.kind?.array; if (k) for (let i = 0; i < k.length; i++) if (k[i] === SKIN) k[i] = RAW; }
    return out;
  }
  return Object.fromEntries(Object.entries(models).map(([who, model]) => {
    if (model.blocks) return [who, [0.3, 0.42, 1].map((detail) => geometry(model, detail, list))]; // made of cubes: smaller ones up close
    const middle = geometry(model, 0.42, list);
    const [detail, cell] = model.far || [0.42, 0.04];
    return [who, [coarsen(detail === 0.42 ? middle : geometry(model, detail, list), cell), middle, geometry(model, 1, list)]];
  }));
}

// --- Rig --------------------------------------------------------------------
// Value at k along [[k, value], …], easing in and out of every pose.
export const keys = (k, list) => {
  let i = 1;
  while (i < list.length - 1 && k > list[i][0]) i++;
  const [a, x] = list[i - 1], [b, y] = list[i];
  return lerp(x, y, smoothstep(k, a, b));
};
export const swordsman = (who) => who === 'nonja' || who === 'ninjacat' || who.startsWith('block');
// How far in front of the hole he lands, in body units
export const OUT = 0.72;

// Cadence, weight transfer, roll of the leading shoulder and head carriage.
// These affect the performance of a step only. Chase speed and damage stay
// entirely in the simulation. Variants on one skeleton keep different gaits.
const MOVEMENT = {
  benny:      [1,    .91,  .04, -.04],
  nonja:      [1.09, .79, -.09,  .03],
  ninjacat:   [1.11, .70,  .06, -.07],
  xiii:       [.97,  .89, -.07,  .08],
  anonRed:    [1.03, .99, -.09,  .03],
  anonDenim:  [.94, 1.12,  .11,  .06],
  anonBeanie: [1.07, .81, -.05, -.04],
  king:       [.92, 1.16,  .05, -.09],
  santa:      [.89, 1.26, -.06,  .02],
  blockPale:  [1.05, .89,  .05,  .04],
  blockKing:  [.96, 1.11, -.06, -.07],
  blockCross: [1.08, .92, -.04,  .02],
  blockSkull: [.93, 1.09,  .06,  .08],
};

// clothes: what wardrobe() made. One rig can be anybody, see wear().
export function createZombie(clothes, mended = null) {
  let who = Object.keys(clothes)[0], level = NEAR;
  const root = new THREE.Group(), rig = new THREE.Group(), bones = skeleton();
  const mesh = new THREE.SkinnedMesh(clothes[who][NEAR], cloak);
  mesh.bind(new THREE.Skeleton(bones), new THREE.Matrix4());
  mesh.boundingSphere = new THREE.Sphere(V(0, 1.4, 0), 3.6);
  mesh.castShadow = mesh.receiveShadow = true;
  rig.add(bones[0]);
  root.add(rig, mesh);
  const B = Object.fromEntries(bones.map((b) => [b.name, b]));
  const arms = [['L', -1], ['R', 1]].map(([n, s]) => ({ s, up: B['arm' + n], low: B['fore' + n], hand: B['hand' + n] }));
  const legs = [['L', -1], ['R', 1]].map(([n, s]) => ({ s, up: B['thigh' + n], low: B['shin' + n], foot: B['foot' + n] }));

  const held = arm(B.handR), wrist = V();
  let phase = Math.random() * 6, run = 0, swing = 0, swingV = 0, drawn = 0, gun = 0;
  const gait = Math.random() * 6; // no two stagger alike
  const tempo = 1 + .027*Math.sin(gait*2);
  let stride = MOVEMENT[who] || MOVEMENT.benny, sprint = 0;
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
  const flat = (a, w, curl = 0, pitch = 0) => {
    if (w <= 0) return;
    a.low.updateWorldMatrix(true, false);
    a.low.matrixWorld.decompose(T, qa, X); rig.matrixWorld.decompose(T, qb, X);
    M.makeBasis(X.set(0, a.s, 0), U.set(0, 0, -1), Z.set(-a.s, 0, 0));
    qc.setFromRotationMatrix(M);
    if (pitch) qc.premultiply(tiltPalm.setFromAxisAngle(E.set(1, 0, 0), -pitch));
    qc.premultiply(qb).premultiply(qa.invert());
    qa.setFromAxisAngle(E.set(0, 0, 1), -a.s * curl);
    a.hand.quaternion.slerp(qc.multiply(qa), w);
  };
  const fists = [B.gripL, B.gripR], shut = [0, 0];
  const clench = (i, w) => {
    const g = fists[i], k = i ? 1 : -1, a = -k * 1.8 * (shut[i] += (w - shut[i]) * 0.35), px = -k * 0.004, py = -0.086, c = Math.cos(a), n = Math.sin(a);
    g.rotation.set(0, 0, a); g.position.set(px - (px * c - py * n), py - (px * n + py * c), 0);
  };
  // Point whatever is in his fist along a direction given in the rig's space
  const grip = (a, x, y, z, w) => {
    if (w <= 0) return;
    a.low.updateWorldMatrix(true, false);
    a.low.matrixWorld.decompose(T, qa, X); rig.matrixWorld.decompose(T, qb, X);
    Z.set(x, y, z).normalize();
    U.set(0, 1, 0).applyQuaternion(qa).applyQuaternion(qc.copy(qb).invert());
    U.addScaledVector(Z, -U.dot(Z)).normalize(); X.crossVectors(U, Z);
    qc.setFromRotationMatrix(M.makeBasis(X, U, Z)).premultiply(qb).premultiply(qa.invert());
    a.hand.quaternion.slerp(qc, w);
  };
  // Poses melt into each other whenever he starts doing something else
  const joints = bones.filter((b) => !['pout', 'scream', 'tie'].includes(b.name));
  const from = { mode: 'off', t: 1, q: joints.map(() => new THREE.Quaternion()), p: V() };
  return {
    root, rig, mesh, height: HEIGHT, bones: B, watch,
    // Solve from each shoulder to the outside of one foot, keeping the
    // wrist a palm's length short. The grip follows both bodies in flight.
    catchFeet(target, weight = 1) {
      if (weight <= 0) return;
      held.sword.visible = held.pistol.visible = false;
      const centre = rig.worldToLocal(T.copy(target));
      const half = .23 / rig.scale.x;
      for (let i = 0; i < arms.length; i++) {
        const a = arms[i];
        const shoulder = rig.worldToLocal(a.up.getWorldPosition(D));
        const hand = E.copy(centre);
        hand.x += a.s * half;
        shoulder.sub(hand).normalize(); // palm +Y points back along the arm
        hand.addScaledVector(shoulder, .083);
        const dx = shoulder.x, dy = shoulder.y, dz = shoulder.z;
        reachFor(a.up, a.low, UPPER, FORE, hand.x, hand.y, hand.z, a.s, -.23, .65, weight, false);
        U.set(dx, dy, dz);
        Z.crossVectors(X.set(1, 0, 0), U).normalize();
        X.crossVectors(U, Z);
        a.low.getWorldQuaternion(qa).invert();
        rig.getWorldQuaternion(qb);
        qc.setFromRotationMatrix(M.makeBasis(X, U, Z)).premultiply(qb).premultiply(qa);
        a.hand.quaternion.slerp(qc, weight);
        clench(i, .78 * weight);
      }
    },
    mirror: false, // which hand comes out first
    lunge: 0, // 1 while he throws himself at Pip
    slash: 0, // how far through a stroke of the sword, 0 to 1
    aim: 0, // 1 while he points the money gun
    get sword() { return held.sword; }, get pistol() { return held.pistol; },
    reset() { this.lunge = this.close = this.slash = this.aim = 0; run = sprint = drawn = gun = swing = swingV = shut[0] = shut[1] = 0; held.sword.visible = held.pistol.visible = false; now.lean = now.reach = 0; from.mode = 'off'; from.t = 1; },
    close: 0, // 1 within reach of Pip
    get tread() { return Math.floor(phase / Math.PI - 0.5); }, // goes up by one with every foot he puts down
    wear(name) {
      who = name;
      mesh.material = who.startsWith('block') ? (mesh.outfit?.enamel ?? enamel) : (mesh.outfit?.cloak ?? cloak);
      stride = MOVEMENT[name] || MOVEMENT.benny; this.well = false; held.wear(who); this.detail(level); },
    well: false, // himself again: the body without a mark on it
    mend(on) { this.well = on; this.detail(level); },
    detail(l) { level = l; const g = ((this.well && mended?.[who]) || clothes[who])[l]; if (mesh.geometry !== g) mesh.geometry = g; },
    // mode: 'climb' (k 0..1), 'run', 'gloat'
    update(dt, mode, k, speed, time) {
      if (mode !== from.mode) {
        if (from.mode !== 'off') { joints.forEach((b, i) => from.q[i].copy(b.quaternion)); from.p.copy(B.hips.position); if (from.mode === 'climb') from.p.z -= OUT; from.t = 0; }
        from.mode = mode;
      }
      const running = mode === 'run';
      // Quicken the steps over a fraction of a stride at the start of a dash.
      // Instant gait switches would teleport the supporting foot.
      const fast = sprint = damp(sprint, smoothstep(speed,4.8,8.2),14,dt);
      run = damp(run, running ? smoothstep(speed,0,1.35) : 0, 9, dt);
      phase += dt * lerp(2.1 + speed * .95, 3.2 + speed * .92, fast) * run * tempo * stride[0];
      const sw = Math.sin(phase), push = Math.cos(phase), hop = push*push, slow = (1-fast)*run;
      const breath = Math.sin(time * (1.98*tempo) + gait) * (1-run);
      const carry = stride[1], shift = stride[2]*run;
      const loud = (running && (fast > 0.5 || Math.sin(time * 1.3 + gait) > -0.2)) || (mode === 'climb' && k > 0.3) || mode === 'shock' || mode === 'grab';
      B.pout.scale.setScalar(loud ? 1e-4 : 1); B.scream.scale.setScalar(loud ? 1 : 1e-4);

      rig.position.y = 0; rig.rotation.set(0, 0, 0);
      B.hips.position.set((sw*.041*slow - .016*push*run)*carry, HIP + run*(hop*lerp(.027,.065,fast) - .05)*carry, 0);
      B.hips.rotation.set(0, sw * 0.16 * run, sw * 0.07 * slow);
      // Each foot that comes down takes his weight: the hips sink on to it and ride forward over it
      const land = Math.max(0, Math.sin(phase * 2 + 0.7)); B.hips.position.y -= land * lerp(.018,.035,fast) * run * carry; B.hips.position.z = Math.sin(phase * 2 - 0.4) * lerp(0.012, 0.03, fast) * run; B.hips.rotation.z += -sw * 0.05 * fast * run;
      legs.forEach((l, i) => {
        // Slow ones drag the barefoot leg behind them
        const p = phase + i * Math.PI, f = i ? -sw : sw, drag = i ? slow : 0;
        l.up.rotation.set((-f * lerp(0.52, 0.95, fast) - 0.18) * run * (1 - drag * 0.45) + drag * 0.22, l.s * 0.12 * slow + drag * 0.3, l.s * 0.03);
        l.low.rotation.x = (0.28 + Math.max(0, Math.cos(p + 0.5)) * lerp(0.75, 1.45, fast)) * run * (1 - drag * 0.6);
        // Roll across the heel at contact, peeling the toe up on recovery.
        const plant = smoothstep(i ? push : -push,-.28,.64);
        const lift = (.1 + Math.max(0,Math.cos(p+.9))*.39 + f*.17)*run + drag*.24;
        l.foot.rotation.x = lerp(lift, -.83*(l.up.rotation.x + l.low.rotation.x) - .13*f*run, plant);
      });
      now.lean = damp(now.lean, (lerp(0.16, 0.3, fast) + 0.3 * this.lunge) * run, 9, dt);
      now.reach = damp(now.reach, run, 7, dt);
      const loll = Math.sin(time * 1.7 + gait);
      B.chest.rotation.set(now.lean*.6 - breath*.028, -sw*.2*run + shift*.52, sw*lerp(.1,.04,fast)*run + shift);
      B.upper.rotation.set(now.lean * 0.9 + 0.1, -sw * 0.08 * run, loll * .05 * slow - push*.034*run*carry);
      B.neck.rotation.set(-now.lean * 1.15 - 0.08, sw * 0.1 * run, loll * 0.12 * slow);
      B.skull.rotation.set(stride[3] + breath*.032, loll*(.1*slow + .085*(1-run)) - shift*.46, lerp(0.06, Math.sin(gait) * 0.3, slow) + (running ? Math.sin(phase * 0.5) * 0.06 : 0));
      arms.forEach((a, i) => { // both hands grabbing at Pip
        const f = Math.sin(phase + i * Math.PI), paw = Math.sin(time * 3.1 + i * 2 + gait);
        a.up.rotation.set(lerp(0.05, lerp(-1.42 + paw * 0.12 - i * 0.14, -1.2 + f * 0.5, fast), now.reach), 0, a.s * lerp(0.1, lerp(0.03, 0.2, fast), now.reach));
        a.low.rotation.set(lerp(-0.18, lerp(-0.22 + paw * 0.12, -0.55 + f * 0.25, fast), now.reach), 0, 0);
        a.hand.rotation.set(lerp(0.05, lerp(0.35 + paw * 0.3, -0.2 + f * 0.3, fast), now.reach), 0, 0);
        // What hangs off him arrives late: elbows and wrists a beat behind the shoulders, more the faster he goes
        const late = (i ? -1 : 1)*(.62161*sw-.78333*push), later = (i ? -1 : 1)*(-.12884*sw-.99166*push);
        a.up.rotation.z += a.s*.032*breath;
        a.low.rotation.x += late * lerp(0.07, 0.2, fast) * run; a.hand.rotation.x += later * lerp(0.16, 0.34, fast) * run; a.hand.rotation.z = a.s * later * 0.12 * run; a.up.rotation.z += a.s * Math.max(0, late) * 0.06 * run;
      });
      // and the head, which the body carries along and which nods as each foot lands
      B.neck.rotation.x += Math.sin(phase * 2 - 0.5) * lerp(0.025, 0.06, fast) * run; B.skull.rotation.x += Math.sin(phase * 2 - 1.3) * 0.04 * run; B.upper.rotation.z += -sw * 0.045 * fast * run;

      if (who === 'nonja' && running) {
        // Small orders swagger with their arms swinging wide; big ones sprint
        // bent low, arms trailing, and only reach out for the last few metres
        const free = 1 - this.close;
        B.chest.rotation.x += 0.24 * fast * free * run; B.neck.rotation.x -= 0.2 * fast * free * run;
        arms.forEach((a, i) => {
          const f = Math.sin(phase + i * Math.PI), w = free * now.reach;
          a.up.rotation.x = lerp(a.up.rotation.x, lerp(f * 0.62, 0.95 + f * 0.1, fast), w);
          a.up.rotation.z = lerp(a.up.rotation.z, a.s * lerp(0.42, 0.3, fast), w);
          a.low.rotation.x = lerp(a.low.rotation.x, lerp(-0.45 + f * 0.2, -0.12, fast), w);
          a.hand.rotation.x = lerp(a.hand.rotation.x, lerp(-0.2, 0.25, fast), w);
          a.hand.rotation.z = a.s * lerp(0.5, 0, fast) * w;
        });
      }

      if (who === 'xiii' && running) {
        // Creeps up on tiptoe like a burglar, or sprints with his fists pumping
        const free = (1 - this.close) * now.reach, creep = (1 - fast) * free;
        B.chest.rotation.x += 0.16 * creep; B.neck.rotation.x -= 0.1 * creep; B.hips.position.y += 0.03 * creep;
        legs.forEach((l, i) => { const f = Math.sin(phase + i * Math.PI); l.up.rotation.x = lerp(l.up.rotation.x, -0.5 - f * 0.62, creep); l.up.rotation.z = lerp(l.up.rotation.z, l.s * 0.08, creep); l.low.rotation.x = lerp(l.low.rotation.x, 0.75 + Math.max(0, Math.cos(phase + i * Math.PI)) * 0.8, creep); l.foot.rotation.x = lerp(l.foot.rotation.x, 0.45, creep); });
        arms.forEach((a, i) => {
          const f = Math.sin(phase + i * Math.PI);
          a.up.rotation.x = lerp(a.up.rotation.x, lerp(-0.85 + f * 0.12, f * 0.95, fast), free); a.up.rotation.z = lerp(a.up.rotation.z, a.s * lerp(0.42, 0.36, fast), free);
          a.low.rotation.x = lerp(a.low.rotation.x, lerp(-1.35, -1.45 + f * 0.2, fast), free); a.hand.rotation.x = lerp(a.hand.rotation.x, lerp(0.95 + Math.sin(time * 5 + i) * 0.2, 0, fast), free);
        });
      } else if (who === 'xiii') arms.forEach((a) => { a.up.rotation.z = a.s * 0.34; });

      if (mode === 'climb') {
        // Hands burst through, slap down on the edge, one hard push brings his
        // chest over it, a foot follows, and he comes up already grabbing.
        const work = smoothstep(k, 0.3, 0.38) * (1 - smoothstep(k, 0.8, 0.92)), strain = Math.sin(time * 33 + gait) * 0.01 * work;
        const y = keys(k, [[0, -1.6], [0.12, -0.98], [0.23, -0.84], [0.31, -0.92], [0.4, -0.58], [0.45, -0.74], [0.55, -0.3], [0.6, -0.32], [0.72, 0.2], [0.78, 0.22], [1, 0.84]]);
        const z = keys(k, [[0, 0], [0.24, 0.1], [0.5, 0.1], [0.74, 0.28], [1, OUT]]);
        const pitch = keys(k, [[0, 0], [0.31, 0.12], [0.49, 0.36], [0.72, 1.02], [0.79, 1.0], [1, 0.2]]);
        const flip = this.mirror ? -1 : 1, slip = smoothstep(k, 0.39, 0.43) * (1 - smoothstep(k, 0.5, 0.55)); // one hand loses its hold
        const sway = flip * keys(k, [[0, -0.5], [0.14, -0.7], [0.25, 0.6], [0.36, 0], [0.5, 0.12], [0.7, -0.45], [0.84, 0.25], [1, 0]]);
        B.hips.position.set(sway * 0.09, y + strain, z);
        B.hips.rotation.set(pitch, sway * 0.3, 0);
        B.chest.rotation.set(keys(k, [[0, 0.1], [0.5, 0.08], [0.75, 0.1], [1, 0.18]]), 0, -sway * 0.4);
        B.upper.rotation.set(keys(k, [[0, 0.12], [0.4, 0.2], [0.72, 0.05], [1, 0.36]]), 0, -sway * 0.45);
        // Eyes on Pip as soon as they are above the soil
        B.neck.rotation.set(keys(k, [[0, 0.5], [0.2, 0.4], [0.31, -0.2], [0.5, -0.4], [0.74, -0.7], [1, -0.42]]), 0, sway * 0.35);
        const shake = smoothstep(k, 0.82, 0.87) * (1 - smoothstep(k, 0.95, 1)), toss = Math.sin(time * 34) * shake; // gets the soil out of his face
        B.skull.rotation.set(keys(k, [[0, 0.35], [0.2, 0.3], [0.31, -0.05], [0.5, -0.12], [0.74, -0.42], [1, 0]]) + 0.2 * shake, toss * 0.4, sway * 0.5 + strain * 4 + toss * 0.22);
        B.upper.rotation.y = -toss * 0.14;
        // [k, x, y, z] of each hand
        const path = [
          [[0, 0.2, -0.75, 0.15], [0.13, 0.23, 0.2, 0.2], [0.21, 0.26, 0.44, 0.34], [0.28, 0.37, 0.14, 0.6], [0.38, 0.37, 0.13, 0.62], [0.44, 0.35, 0.09, 0.47], [0.5, 0.4, 0.34, 0.62], [0.56, 0.4, 0.16, 0.76], [0.62, 0.39, 0.13, 0.8], [0.84, 0.36, 0.13, 0.82], [1, 0.2, 1.5, 1.36]],
          [[0, 0.2, -0.5, 0.15], [0.08, 0.22, 0.35, 0.2], [0.14, 0.25, 0.46, 0.34], [0.2, 0.4, 0.14, 0.64], [0.24, 0.36, 0.24, 0.58], [0.28, 0.37, 0.13, 0.62], [0.6, 0.37, 0.13, 0.62], [0.66, 0.4, 0.3, 0.76], [0.71, 0.38, 0.13, 0.82], [0.77, 0.36, 0.14, 0.82], [0.94, 0.2, 1.42, 1.36], [1, 0.18, 1.5, 1.38]],
        ];
        arms.forEach((a, n) => {
          const i = this.mirror ? 1 - n : n, h = path[i], at = (c) => keys(k, h.map((e) => [e[0], e[c]])), hy = at(2), let0 = i ? 0.77 : 0.84;
          const down = smoothstep(k, i ? 0.13 : 0.21, i ? 0.2 : 0.28) * (1 - smoothstep(k, let0, let0 + 0.08));
          if (down < 1) a.hand.rotation.set(k < 0.3 ? Math.sin(time * 19 + i * 2) * 0.4 : 0.1, 0, a.s * 0.2);
          reachFor(a.up, a.low, UPPER, FORE, a.s * at(1), hy, at(3), a.s * 0.95, lerp(0.35, -0.5, smoothstep(k, 0.85, 1)), -0.55, 1, false);
          flat(a, down * (1 - (i ? 0 : 0.6) * slip), 0.35 + 0.45 * smoothstep(hy, 0.14, 0.3));
        });
        // Right foot up on to the edge, push, and the left one swings through
        const tread = [
          [[0, 0.1, -2, 0], [0.74, 0.11, -0.45, 0.02], [0.85, 0.15, 0.36, 0.34], [1, 0.1, 0.16, 0.46]],
          [[0, 0.1, -2, 0], [0.5, 0.1, -0.9, 0.05], [0.6, 0.24, -0.1, 0.3], [0.67, 0.26, 0.32, 0.6], [0.74, 0.2, 0.15, 0.74], [1, 0.12, 0.1, 0.9]],
        ];
        legs.forEach((l, n) => {
          const i = this.mirror ? 1 - n : n, h = tread[i], at = (c) => keys(k, h.map((e) => [e[0], e[c]])), m = smoothstep(k, i ? 0.52 : 0.76, i ? 0.66 : 0.9), kick = Math.sin(k * 40 + i * Math.PI) * work;
          l.up.rotation.set(-0.3 - 0.35 * kick, 0, l.s * 0.08); l.low.rotation.set(0.5 + 0.4 * kick, 0, 0); l.foot.rotation.set(0.6, 0, 0);
          reachFor(l.up, l.low, THIGH, SHIN, l.s * at(1), at(2), at(3), l.s * 0.35 * (1 - smoothstep(k, 0.8, 1)), 0.15, 0.8, m, true);
          l.low.updateWorldMatrix(true, false);
          l.low.matrixWorld.decompose(T, qa, X); rig.matrixWorld.decompose(T, qb, X);
          qc.setFromAxisAngle(E.set(1, 0, 0), i ? 0.1 : 0.55).premultiply(qb).premultiply(qa.invert());
          l.foot.quaternion.slerp(qc, m);
        });
      } else if (mode === 'dance') {
        // The one dance everybody knows: side to side, one fist up and then the other. Tired, he is late for every beat and looks at his feet
        const tired = Math.min(1, k), limp = k > 1.5 ? 1 : 0, w = 1 - limp, beat = time * 7.14 - tired * (1.2 + 0.9 * Math.sin(time * 1.7 + gait)), amp = (1 - 0.55 * tired) * w, sw2 = Math.sin(beat), hit = Math.sign(sw2) * Math.abs(sw2) ** (0.5 + tired);
        B.hips.position.x = hit * 0.09 * amp; B.hips.position.y = HIP - (0.07 + 0.05 * Math.abs(Math.cos(beat)) + 0.09 * tired) * w; B.hips.rotation.set(0, hit * 0.3 * amp, 0);
        B.upper.rotation.set(0.08 + 0.34 * tired * w, hit * 0.2 * amp, -hit * 0.16 * amp); B.skull.rotation.z = hit * 0.14 * amp; B.neck.rotation.x = 0.45 * tired * w;
        // Four figures, a bar and a bit each, and everybody on the floor changes at once
        const move = Math.floor((time * 7.14) / (Math.PI * 4)) % 4, droop = 0.55 * tired, knee = move === 2 ? 0.34 : 0.12;
        legs.forEach((l) => reachFor(l.up, l.low, THIGH, SHIN, l.s * (move === 3 ? 0.36 : 0.27), 0.05 + knee * Math.max(0, l.s * hit) * amp, move === 2 ? 0.12 * Math.max(0, l.s * hit) * amp : 0.02, l.s * 0.6, 0.1, 0.8, w, true));
        arms.forEach((a) => {
          const high = 0.5 + 0.5 * a.s * hit;
          if (move === 1) reachFor(a.up, a.low, UPPER, FORE, a.s * lerp(-0.22, 0.78, high), lerp(0.8, 1.82 - droop, high), 0.16, a.s, -0.1, -0.3, w, false); // one finger at the ceiling, then across at the floor
          else if (move === 2) reachFor(a.up, a.low, UPPER, FORE, a.s * 0.3, 1.12 - 0.3 * droop, lerp(0.02, 0.52, high), a.s, -0.1, -0.3, w, false); // knees up, fists pumping
          else if (move === 3) reachFor(a.up, a.low, UPPER, FORE, a.s * 0.36 + hit * 0.26 * amp, 1.84 - droop - 0.06 * Math.abs(hit), 0.1, a.s, -0.1, -0.3, w, false); // both hands in the air, side to side
          else reachFor(a.up, a.low, UPPER, FORE, a.s * lerp(0.5, 0.3, high), lerp(0.95, 1.72 - droop, high), 0.22, a.s, -0.1, -0.3, w, false);
          a.hand.rotation.set(0, 0, -a.s * 0.3 * high * w);
        });
        if (move === 3) B.hips.position.x = hit * 0.15 * amp;
      } else if (mode === 'laugh') {
        // Doubled up, one hand on his belly and the other pointing at whoever is on the floor
        const sh = Math.sin(time * 26 + gait) * 0.035, bend = 0.3 + 0.16 * Math.sin(time * 3.1 + gait);
        B.hips.position.y = HIP - 0.06 + sh * 0.3; B.upper.rotation.set(bend, 0, sh); B.chest.rotation.x = 0.12 + sh; B.neck.rotation.x = -0.35; B.skull.rotation.set(-0.15 + sh * 2, 0, sh * 2);
        arms.forEach((a, i) => { if (i) reachFor(a.up, a.low, UPPER, FORE, a.s * 0.2, 1.02 + sh, 0.62, a.s, -0.1, -0.3, 1, false); else reachFor(a.up, a.low, UPPER, FORE, -a.s * 0.02, 0.98 + sh, 0.22, a.s, -0.1, -0.3, 1, false); });
      } else if (mode === 'shock') {
        // Stopped dead, both hands at his head, watching something he can do nothing about
        const sh = Math.sin(time * 31 + gait) * 0.012;
        B.hips.position.y = HIP - 0.05; B.hips.rotation.set(0, 0, 0); B.upper.rotation.set(-0.2, 0, sh); B.chest.rotation.x = -0.08; B.neck.rotation.set(-0.1, 0, 0); B.skull.rotation.set(-0.12, 0, sh * 3);
        legs.forEach((l) => reachFor(l.up, l.low, THIGH, SHIN, l.s * 0.3, 0.02, l.s > 0 ? 0.1 : -0.16, l.s * 0.6, 0.1, 0.8, 1, true));
        arms.forEach((a) => { reachFor(a.up, a.low, UPPER, FORE, a.s * 0.2, 1.74, 0.1, a.s, -0.1, -0.3, 1, false); a.hand.rotation.set(0, 0, a.s * 0.5); });
      } else if (mode === 'grab') {
        // The trailing legs drop after impact and the palms brace on the
        // ground as the grip lets go. Local +Z points down during the dive.
        const sink = who === 'santa' ? .26 : who === 'xiii' || who === 'ninjacat' ? .30 : .34;
        B.hips.position.set(0, HIP, sink * k);
        B.hips.rotation.set(0, 0, 0); B.upper.rotation.set(-.25, 0, 0); B.chest.rotation.set(0, 0, 0);
        B.neck.rotation.set(-.5, 0, 0); B.skull.rotation.set(-.3, 0, 0);
        legs.forEach((l, i) => {
          l.up.rotation.set(lerp(.35 + .25 * i, .06, k), 0, l.s * (.06 + .12 * k));
          l.low.rotation.x = lerp(.3 + .5 * (1 - i), .31, k);
          l.foot.rotation.x = .7 - .31 * k;
        });
        arms.forEach(a => {
          reachFor(a.up, a.low, UPPER, FORE, a.s * (.1 + .26 * k), 1.55 - .16 * k, .62 + .03 * k, a.s, -.3, .95, 1, false);
          a.hand.rotation.set(-.3, 0, 0);
          if (k > 0) flat(a, k, 0, 1.29);
        });
      } else if (mode === 'cheer') {
        // Himself again: up and down on the spot with both arms in the air
        const p = time * 5.2 + gait, j = Math.abs(Math.sin(p)), s2 = Math.sin(p);
        rig.position.y = j * 0.3; B.hips.position.y = HIP - 0.1 * (1 - j); B.hips.rotation.set(0, s2 * 0.12, 0); B.upper.rotation.set(-0.16 * j, s2 * 0.1, 0); B.chest.rotation.x = 0; B.neck.rotation.set(-0.25, 0, 0); B.skull.rotation.set(-0.1, 0, s2 * 0.1);
        legs.forEach((l) => reachFor(l.up, l.low, THIGH, SHIN, l.s * 0.24, 0.02 + 0.16 * j * (l.s * s2 > 0 ? 1 : 0.3), 0.02, l.s * 0.6, 0.1, 0.8, 1, true));
        arms.forEach((a) => { reachFor(a.up, a.low, UPPER, FORE, a.s * (0.34 + 0.12 * s2 * a.s), 1.86 + 0.06 * j, 0.06, a.s, -0.1, -0.3, 1, false); a.hand.rotation.set(0, 0, -a.s * 0.4 * j); });
      } else if (mode === 'wonder') {
        // Looks at his own two hands, turns them over, and then looks up. k: 0 to 1
        const lookUp = smoothstep(k, 0.6, 1), over = Math.sin(time * 3 + gait);
        B.hips.position.y = HIP - 0.03; B.hips.rotation.set(0, 0, 0); B.upper.rotation.set(0.14 * (1 - lookUp) - 0.1 * lookUp, 0, 0); B.chest.rotation.x = 0; B.neck.rotation.set(0.5 * (1 - lookUp) - 0.35 * lookUp, 0, 0); B.skull.rotation.set(0.2 * (1 - lookUp), 0, 0);
        legs.forEach((l) => reachFor(l.up, l.low, THIGH, SHIN, l.s * 0.24, 0.02, 0.02, l.s * 0.6, 0.1, 0.8, 1, true));
        arms.forEach((a) => { reachFor(a.up, a.low, UPPER, FORE, a.s * 0.17, lerp(1.12, 1.25, lookUp), 0.36, a.s, -0.4, -0.2, 1, false); a.hand.rotation.set(-0.8, a.s * over * 0.9, 0); });
      } else if (mode === 'build') {
        // A hammer he hasn't got, coming down on a nail that isn't there
        const hit = Math.max(0, Math.sin(time * 7 + gait));
        B.hips.position.y = HIP - 0.08; B.hips.rotation.set(0, 0, 0); B.upper.rotation.set(0.25 + 0.12 * hit, 0, 0); B.chest.rotation.x = 0; B.neck.rotation.set(0.1, 0, 0); B.skull.rotation.set(0, 0, 0);
        legs.forEach((l) => reachFor(l.up, l.low, THIGH, SHIN, l.s * 0.27, 0.02, l.s > 0 ? 0.14 : -0.1, l.s * 0.6, 0.1, 0.8, 1, true));
        reachFor(arms[1].up, arms[1].low, UPPER, FORE, 0.2, 1.5 - 0.5 * hit, 0.25 + 0.2 * hit, 1, -0.3, -0.3, 1, false);
        reachFor(arms[0].up, arms[0].low, UPPER, FORE, -0.16, 1.0, 0.42, -1, -0.3, -0.3, 1, false);
      } else if (mode === 'gloat' && who === 'nonja') {
        // Palms together, a slow and not very sincere bow
        const t = smoothstep(k, 0.7, 1.15), bow = smoothstep(Math.sin(time * 1.3), -0.2, 0.9) * t;
        B.chest.rotation.x = 0.2 * bow; B.upper.rotation.x = 0.1 + 0.3 * bow; B.neck.rotation.x = 0.1 * bow;
        arms.forEach((a) => {
          reachFor(a.up, a.low, UPPER, FORE, a.s * 0.045, 1.2 - 0.1 * bow, 0.4 + 0.14 * bow, a.s, -0.35, -0.2, t, false);
          a.hand.rotation.set(-1.0 * t, 0, 0);
        });
      } else if (mode === 'gloat' && who === 'xiii' && this.grip) {
        // Both hands on the end of the mallet: up over his head, and down with his whole back in it
        const g = this.grip, u = g.u;
        B.hips.position.y = HIP - 0.12 * (1 - u); B.hips.rotation.set(0, 0, 0); B.upper.rotation.set(lerp(0.5, -0.28, u), 0, 0); B.chest.rotation.x = lerp(0.2, -0.15, u); B.skull.rotation.set(lerp(0.25, -0.2, u), 0, 0);
        legs.forEach((l) => reachFor(l.up, l.low, THIGH, SHIN, l.s * 0.3, 0.02, l.s > 0 ? 0.18 : -0.12, l.s * 0.6, 0.1, 0.8, 1, true));
        arms.forEach((a) => { reachFor(a.up, a.low, UPPER, FORE, a.s * 0.05, g.y, g.z, a.s, -0.2, -0.4, 1, false); a.hand.rotation.set(-0.6, 0, -a.s * 0.3); });
      } else if (mode === 'gloat' && who === 'xiii') {
        // Wide stance, fists swinging across his chest: the bandit's victory dance
        const t = smoothstep(k, 0, 0.45), beat = time * 6.2, sw2 = Math.sin(beat), hit = Math.sign(sw2) * Math.abs(sw2) ** 0.5;
        B.hips.position.x = hit * 0.07 * t; B.hips.position.y = HIP - (0.1 + 0.04 * Math.cos(beat * 2)) * t; B.hips.rotation.set(0, hit * 0.22 * t, 0);
        B.upper.rotation.set(0.1, hit * 0.2 * t, -hit * 0.1 * t); B.skull.rotation.z = hit * 0.12 * t;
        legs.forEach((l) => reachFor(l.up, l.low, THIGH, SHIN, l.s * 0.3, 0.09, 0.02, l.s * 0.6, 0.1, 0.8, t, true));
        arms.forEach((a) => {
          const inn = 0.5 + 0.5 * a.s * hit;
          reachFor(a.up, a.low, UPPER, FORE, a.s * lerp(0.62, -0.06, inn), lerp(1.1, 1.22, inn), lerp(0.12, 0.44, inn), a.s, -0.1, -0.3, t, false);
          a.hand.rotation.set(0, 0, -a.s * 0.5 * inn * t);
        });
      } else if (mode === 'gloat') {
        // Straightens what is left of his tie over the fresh grave
        const t = smoothstep(k, 0, 0.5), fix = Math.sin(time * 5) * 0.05;
        arms[1].up.rotation.set(-0.62 * t, 0, -0.1 * t); arms[1].low.rotation.set((-2.0 + fix) * t, 0, -0.55 * t); arms[1].hand.rotation.set(0.3 * t, 0, 0);
        arms[0].up.rotation.set(0.1 * t, 0, -0.16 * t); arms[0].low.rotation.set(-0.3 * t, 0, 0); arms[0].hand.rotation.set(Math.sin(time * 9) * 0.06, 0, 0);
        B.neck.rotation.set(0.3 * t, Math.sin(time * 0.9) * 0.14, 0);
        B.skull.rotation.set(0, 0, 0.16 * t);
        B.hips.rotation.y = 0.12 * t;
      }
      const act = mode === 'gloat' ? this.act : null;
      if (act && act.w > 0.01 && (act.kind === 'dig' || act.kind === 'cash' || act.kind === 'sack')) {
        // Whatever is being done to him is in these two hands: the back bends to wherever they have to be, and the knees with it
        const w = act.w, midY = (act.ry + act.ly) / 2, midZ = (act.rz + act.lz) / 2, lean = clamp((midZ - 0.26) * 1.25 + (1.25 - midY) * 0.5, -0.35, 1.0) * w, drop = clamp((1.0 - midY) * 0.5, 0, 0.3) * w;
        B.hips.position.y = HIP - drop - 0.05 * lean; B.hips.rotation.set(0.22 * lean, 0, 0); B.upper.rotation.set(lerp(B.upper.rotation.x, 0.62 * lean, w), lerp(B.upper.rotation.y, clamp((act.lx + act.rx) * 0.5, -0.5, 0.5), w), 0); B.chest.rotation.x = lerp(B.chest.rotation.x, 0.3 * lean, w);
        B.neck.rotation.set(lerp(B.neck.rotation.x, 0.25 - 0.3 * lean, w), 0, 0); B.skull.rotation.set(lerp(B.skull.rotation.x, 0.12, w), 0, 0);
        legs.forEach((l) => reachFor(l.up, l.low, THIGH, SHIN, l.s * 0.27, 0.02, l.s > 0 ? 0.2 : -0.14, l.s * 0.6, 0.1, 0.8, w, true));
        // the shoulders have gone forward with the back: reach from where they are now
        const fz = Math.sin(0.92 * lean) * 0.5, fy = (1 - Math.cos(0.92 * lean)) * 0.5 + drop + 0.05 * lean;
        reachFor(arms[1].up, arms[1].low, UPPER, FORE, act.rx, act.ry + fy, act.rz - fz, 0.8, -0.4, -0.3, w, false); reachFor(arms[0].up, arms[0].low, UPPER, FORE, act.lx, act.ly + fy, act.lz - fz, -0.8, -0.4, -0.3, w, false);
        arms.forEach((a) => a.hand.rotation.set(lerp(a.hand.rotation.x, -0.5, w), 0, lerp(a.hand.rotation.z, -a.s * 0.25, w)));
      }
      // Swords: dragged behind, trailed at a sprint, raised when it matters
      const out = swordsman(who) && (running || (mode === 'gloat' && (this.slash > 0 || who !== 'nonja')));
      drawn = damp(drawn, out ? 1 : 0, 10, dt); gun = damp(gun, running ? this.aim : 0, 13, dt);
      held.sword.visible = drawn > 0.03; held.sword.scale.setScalar(Math.max(0.01, smoothstep(drawn, 0, 0.7)));
      held.pistol.visible = gun > 0.06; held.pistol.scale.setScalar(Math.max(0.01, smoothstep(gun, 0, 0.6)));
      let two = 0, hold = 0; // how far the cat's other paw is on the hilt as well, and how far anybody's is while he cuts
      if (out) {
        const a = arms[1], near = this.close * (1 - fast * 0.3), s = this.slash;
        if (who === 'ninjacat') { // through a cut as well: the stroke is laid over this, so neither paw ever jumps to it
          // The cat carries it in both paws, blade up over his right shoulder, and brings the point forward as he closes.
          // With room to spare he lets go with the left and spins it once round his wrist
          const spin = this.close < 0.2 && s <= 0 ? smoothstep(Math.sin(time * 0.9 + gait), 0.9, 1) : 0, c = Math.cos(spin * 6.283), sn = Math.sin(spin * 6.283), bob = 0.03 * Math.sin(phase * 2);
          const hx = lerp(0.2, 0.1, near), hy = lerp(1.2, 1.12, near) + bob, hz = lerp(0.3, 0.44, near), bx = lerp(0.25, 0, near), y0 = lerp(0.9, 0.5, near), z0 = lerp(-0.35, 0.85, near), by = y0 * c - z0 * sn, bz = y0 * sn + z0 * c;
          two = drawn * (1 - Math.min(1, spin * 5));
          reachFor(a.up, a.low, UPPER, FORE, hx, hy, hz, 0.8, -0.5, -0.3, drawn, false); grip(a, bx, by, bz, 0.95 * drawn);
          reachFor(arms[0].up, arms[0].low, UPPER, FORE, hx - bx * 0.13, hy - by * 0.13, hz - bz * 0.13, -0.8, -0.4, -0.2, two * 0.9, false);
          B.upper.rotation.x += 0.12 * fast * run; // low, the way his kind runs
        } else {
          reachFor(a.up, a.low, UPPER, FORE, 0.34, 1.12, 0.34, 0.8, -0.6, -0.3, near * now.reach, false);
          grip(a, lerp(0.22, -0.12, near), lerp(lerp(-0.5, 0.22, fast), 0.9, near), lerp(-0.85, 0.42, near), 0.95 * drawn);
        }
        if (s > 0) {
          // Over the right shoulder, across, and down past the left hip
          const on = smoothstep(s, 0, 0.2) * (1 - smoothstep(s, 0.82, 1)), at = (l) => keys(s, l), cut = at([[0, 0], [0.36, 0], [0.56, 1], [1, 1]]);
          B.upper.rotation.y = lerp(B.upper.rotation.y, lerp(-0.6, 0.65, cut), on); B.chest.rotation.y = lerp(B.chest.rotation.y, lerp(-0.25, 0.3, cut), on);
          B.upper.rotation.x += lerp(-0.22, 0.34, cut) * on; B.neck.rotation.y = lerp(0.5, -0.5, cut) * on;
          const hx = at([[0, 0.34], [0.34, 0.4], [0.46, 0.26], [0.58, -0.34], [1, -0.3]]), hy = at([[0, 1.1], [0.34, 1.86], [0.46, 1.5], [0.58, 0.86], [1, 0.95]]), hz = at([[0, 0.3], [0.34, -0.06], [0.46, 0.56], [0.58, 0.4], [1, 0.3]]);
          const bx = at([[0, -0.1], [0.34, 0.25], [0.46, 0.45], [0.58, -0.8], [1, -0.7]]), by = at([[0, 0.9], [0.34, 0.45], [0.46, 0.35], [0.58, -0.4], [1, -0.5]]), bz = at([[0, 0.4], [0.34, -0.85], [0.46, 0.85], [0.58, 0.4], [1, -0.2]]);
          reachFor(a.up, a.low, UPPER, FORE, hx, hy, hz, 0.8, -0.3, -0.4, on, false); grip(a, bx, by, bz, on);
          // The other hand goes to where the hilt really is, just under the first, not to where it was meant to be: it stays shut on it right through the cut
          a.hand.updateWorldMatrix(true, false); rig.worldToLocal(wrist.setFromMatrixPosition(a.hand.matrixWorld)); const l = 0.13 / Math.hypot(bx, by, bz); hold = on;
          reachFor(arms[0].up, arms[0].low, UPPER, FORE, wrist.x - bx * l, wrist.y - by * l, wrist.z - bz * l, -0.8, -0.4, -0.2, on, false);
        }
      }
      if (gun > 0.02) { // Benny takes aim, other hand on his hip
        const a = arms[1], kick = Math.max(0, Math.sin(time * 44)) * 0.06 * smoothstep(this.aim, 0.9, 1);
        B.upper.rotation.y = lerp(B.upper.rotation.y, 0.25, gun); B.neck.rotation.y = lerp(B.neck.rotation.y, -0.2, gun); B.skull.rotation.z = lerp(B.skull.rotation.z, 0.2, gun);
        reachFor(a.up, a.low, UPPER, FORE, 0.2, 1.3 + kick, 0.62 - kick, 0.6, -0.8, 0, gun, false); grip(a, 0, 1, 0.08 - kick * 3, gun);
        reachFor(arms[0].up, arms[0].low, UPPER, FORE, -0.26, 0.93, 0.02, -1, 0, -0.5, gun, false);
      }
      // Silhouettes signal the next move even if the sound is muted.
      if (running && this.windup > 0) {
        const w = smoothstep(this.windup, 0, .78);
        B.chest.rotation.x += .3*w; B.upper.rotation.y -= .28*w;
        B.neck.rotation.x -= .24*w;
        for (const l of legs) {
          l.up.rotation.x -= .56*w; l.low.rotation.x += 1.08*w; l.foot.rotation.x -= .52*w;
        }
        arms[1].up.rotation.x -= 1.15*w; arms[0].up.rotation.z -= .36*w;
      }
      if (running && this.stumble > 0) {
        const t = 1 - this.stumble / .84, w = Math.sin(Math.PI * Math.sqrt(t));
        B.upper.rotation.x += .6*w; B.chest.rotation.z += .23*w;
        B.neck.rotation.x -= .39*w;
        for (const a of arms) {
          a.up.rotation.z += a.s*.88*w;
          a.up.rotation.x += .55*w*Math.sin(9*t + a.s);
        }
      }
      if (running && this.shoulder > 0) {
        B.upper.rotation.y += .53*this.shoulder;
        B.neck.rotation.y -= .32*this.shoulder;
        arms[0].up.rotation.z -= .61*this.shoulder;
      }
      // Whatever is in a hand, the fingers are shut round it: they fold at the knuckles, across the palm
      const both = mode === 'gloat' && who === 'xiii' && this.grip ? 1 : 0;
      clench(0, Math.max(both, smoothstep(Math.max(two, hold), 0.3, 0.8))); clench(1, Math.max(both, smoothstep(drawn, 0.15, 0.7), 0.62 * smoothstep(gun, 0.15, 0.7))); // a thick handle: the fingers go round it but cannot shut
      // Nonja carries his head far out in front, cocked to one side
      const ninja = who === 'nonja' ? 1 : 0, human = who === 'king' || who === 'santa' || who.startsWith('anon'), peer = mode === 'climb' ? 0.2 : 0.42;
      B.skull.position.set(0, 0.28 + 0.05 * ninja - (human ? 0.018 : 0), 0.035 * ninja); B.skull.scale.setScalar(human ? 0.86 : 1);
      if (ninja) {
        B.neck.rotation.x += peer; B.skull.rotation.x -= peer * 0.95;
        B.skull.rotation.z += 0.13 * Math.cos(gait * 3);
        const gust = Math.sin(time * 9 + gait) * 0.12 * (0.4 + run) + Math.sin(time * 2.3 + gait) * 0.1;
        B.knot.rotation.set(0.35 * fast * run - gust, gust * 1.4, gust * 0.7);
      }
      if (!ninja) B.knot.rotation.set(0,0,0);
      if (who !== 'ninjacat' && who !== 'xiii') {
        B.earL.rotation.set(0,0,0); B.earR.rotation.set(0,0,0);
      }
      B.knot.position.set(0.075, 0.125, -0.165); B.knot.scale.setScalar(1);
      if (who === 'ninjacat') B.skull.scale.multiplyScalar(1.24); // the cat's head is big for his body, as he is drawn
      if (who === 'ninjacat') { // the ends of his headband stream out behind, and his tail keeps his balance for him
        const gust = Math.sin(time * 9 + gait) * 0.14 * (0.4 + run) + Math.sin(time * 2.3 + gait) * 0.1;
        B.knot.position.set(0, 0.13, -0.2); B.knot.rotation.set(0.5 * (1 - fast * run) - gust, gust * 1.2, gust * 0.6);
        // His ears go back flat at a sprint, and one or the other flicks now and then
        const flick = (k) => smoothstep(Math.sin(time * 1.3 + gait * 2 + k), 0.88, 1) * Math.sin(time * 38) * 0.3;
        B.earL.rotation.set(-0.35 * fast * run, 0, flick(0)); B.earR.rotation.set(-0.35 * fast * run, 0, flick(2.4));
      }
      if (who === 'xiii') {
        const flop = Math.sin(phase * 2) * 0.16 * run + Math.sin(time * 1.9 + gait) * 0.05, flick = Math.sin(time * 17 + gait) * 0.5 + Math.sin(time * 29) * 0.3;
        B.earL.rotation.set(-0.55 * fast * run + flop, 0, 0.06 + flop * 0.3); B.earR.rotation.set(-0.5 * fast * run + flop * 0.8, 0, -0.06 - flop * 0.4);
        B.knot.position.set(0, 0.35, -0.01); B.knot.scale.set(1.25 - flick * 0.05, 1.25 + flick * 0.16, 1.25 - flick * 0.05);
        B.knot.rotation.set(-B.hips.rotation.x * 0.6 - now.lean * 0.4 - 1.0 * fast * run, 0, Math.sin(time * 7 + gait) * 0.12);
      }
      if (from.t < 1) {
        from.t = Math.min(1, from.t + dt / 0.22);
        const w = smoothstep(from.t, 0, 1);
        joints.forEach((b, i) => { qa.copy(b.quaternion); b.quaternion.copy(from.q[i]).slerp(qa, w); });
        P.copy(B.hips.position); B.hips.position.lerpVectors(from.p, P, w);
      }
      // A trotting ankle can look clear of the ground even with the toes
      // through it. Support the full sole and allow flight only in a sprint.
      if (running || mode === 'go' || mode === 'dance' || mode === 'laugh' || mode === 'greet') {
        let low = Infinity;
        for (const l of legs) low = Math.min(low,soleHeight(B.hips,l.up,l.low,l.foot,null,who === 'xiii' ? .242 : .17));
        const float = running ? .065*fast*hop : 0;
        B.hips.position.y += Math.max(0,-low) - (running ? Math.min(.15,Math.max(0,low-float)) : 0);
      }
      // The tie hangs straight down whatever he does, and swings
      const prone = smoothstep(B.hips.rotation.x, 0.5, 1.1), tilt = (B.hips.rotation.x + B.chest.rotation.x + B.upper.rotation.x) * (1 - prone) + 0.15 * prone, d = Math.min(dt, 0.04);
      swingV += (-swing * 60 - swingV * 5 + (running ? Math.sin(phase * 2) * 16 * (0.5 + fast) : 0)) * d;
      swing += swingV * d;
      B.tie.position.set(0, 0.5 - BEND, 0.112);
      if (who === 'king') { // his cape hangs from the same bone and streams out behind
        const fly = (0.12 + 0.75 * fast) * run, wave = Math.sin(time * 7 + gait) * (0.04 + 0.1 * run);
        B.tie.position.set(0, 0.47 - BEND, -0.13);
        B.tie.rotation.set(mode === 'climb' ? 0.06 : fly + wave - Math.min(0.1, tilt) , 0, swing * 0.3 + wave * 0.3);
      } else if (who === 'ninjacat') {
        B.tie.position.set(0, -BEND - 0.03, -0.1);
        B.tie.rotation.set(-0.25 * fast * run + Math.sin(time * 2.1 + gait) * 0.12 - B.upper.rotation.x - B.chest.rotation.x, Math.sin(time * 1.7 + gait) * 0.3 + Math.sin(phase - 1.1) * 0.3 * run + Math.sin(time * 11 + gait) * 0.4 * this.close, swing * 0.4); // and lashes when he is near enough to strike
      } else B.tie.rotation.set(-Math.max(0, tilt) - Math.abs(swing) * 0.6, 0, swing * 0.5 - B.chest.rotation.z);
    },
  };
}
export const HEIGHT = 2.05;
