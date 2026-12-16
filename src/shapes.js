// Procedural geometry for every prop in the graveyard.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

// Give a geometry one flat vertex colour and a common attribute layout.
export function paint(geo, color, { x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1 } = {}) {
  let g = geo.index ? geo.toNonIndexed() : geo;
  for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
  const m = new THREE.Matrix4().compose(
    new THREE.Vector3(x, y, z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)),
    Array.isArray(s) ? new THREE.Vector3(...s) : new THREE.Vector3(s, s, s));
  g.applyMatrix4(m);
  const c = new THREE.Color(color);
  const n = g.attributes.position.count;
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.toArray(arr, i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return g;
}
export const merge = (list) => mergeGeometries(list, false);
const box = (w, h, d, r = 0.05) => new RoundedBoxGeometry(w, h, d, 2, r);
const cyl = (a, b, h, n = 8) => new THREE.CylinderGeometry(a, b, h, n);

const STONE = ['#8d97a6', '#78838f', '#9a9a9c'];
const IRON = '#20262e';

function slab(shape, depth) {
  const g = new THREE.ExtrudeGeometry(shape, {
    depth, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 2, curveSegments: 10 });
  g.translate(0, 0, -depth / 2);
  return g;
}
const plinth = (w, c) => paint(box(w, 0.3, 0.62), c, { y: 0.08 });
const mound = () =>
  paint(new THREE.SphereGeometry(1, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), '#4a3a36', { z: 1.35, y: -0.06, s: [0.6, 0.24, 1.05] });

export function roundStone() {
  const s = new THREE.Shape();
  s.moveTo(-0.5, 0); s.lineTo(-0.5, 1.05); s.absarc(0, 1.05, 0.5, Math.PI, 0, true); s.lineTo(0.5, 0);
  return merge([paint(slab(s, 0.2), STONE[0]), plinth(1.35, STONE[1]), mound()]);
}
export function gothicStone() {
  const s = new THREE.Shape();
  s.moveTo(-0.5, 0); s.lineTo(-0.5, 1.1);
  s.quadraticCurveTo(-0.46, 1.6, 0, 1.95); s.quadraticCurveTo(0.46, 1.6, 0.5, 1.1); s.lineTo(0.5, 0);
  return merge([paint(slab(s, 0.2), STONE[1]), plinth(1.35, STONE[1]), mound()]);
}
export function brokenStone() {
  const s = new THREE.Shape();
  s.moveTo(-0.5, 0); s.lineTo(-0.5, 0.95); s.lineTo(-0.22, 0.78); s.lineTo(-0.05, 0.9); s.lineTo(0.2, 0.55); s.lineTo(0.5, 0.48); s.lineTo(0.5, 0);
  const t = new THREE.Shape();
  t.moveTo(-0.4, 0); t.lineTo(-0.1, 0.16); t.lineTo(0.3, 0.02); t.lineTo(0.42, 0.4); t.quadraticCurveTo(0, 0.75, -0.42, 0.4);
  return merge([
    paint(slab(s, 0.2), STONE[2]), plinth(1.3, STONE[1]), mound(),
    paint(slab(t, 0.18), STONE[2], { x: 0.75, y: 0.1, z: 0.7, rx: -1.45, rz: 0.4 })]);
}
export function crossStone() {
  return merge([
    paint(box(0.26, 1.9, 0.24), STONE[0], { y: 1.1 }),
    paint(box(1.05, 0.26, 0.24), STONE[0], { y: 1.45 }),
    paint(new THREE.TorusGeometry(0.34, 0.055, 6, 20), STONE[1], { y: 1.45 }),
    paint(box(0.75, 0.32, 0.6), STONE[1], { y: 0.12 }), mound()]);
}
export function obelisk() {
  return merge([
    paint(box(1.25, 0.35, 1.25), STONE[1], { y: 0.12 }),
    paint(box(0.95, 0.4, 0.95), STONE[0], { y: 0.46 }),
    paint(cyl(0.27, 0.44, 2.6, 4), STONE[0], { y: 1.95, ry: Math.PI / 4 }),
    paint(cyl(0, 0.27, 0.4, 4), STONE[2], { y: 3.45, ry: Math.PI / 4 })]);
}
export function rock(rand) {
  const g = new THREE.IcosahedronGeometry(0.6, 1);
  const p = g.attributes.position;
  const seen = new Map();
  for (let i = 0; i < p.count; i++) {
    const k = [p.getX(i), p.getY(i), p.getZ(i)].map((v) => v.toFixed(3)).join();
    if (!seen.has(k)) seen.set(k, 0.75 + rand() * 0.5);
    const f = seen.get(k);
    p.setXYZ(i, p.getX(i) * f * 1.2, p.getY(i) * f * 0.75, p.getZ(i) * f);
  }
  g.computeVertexNormals();
  return paint(g, '#5d6672', { y: 0.12 });
}

export function deadTree(rand) {
  const parts = [];
  const perches = []; // spots on top of the flatter branches where a bird can sit
  const up = new THREE.Vector3(0, 1, 0);
  const grow = (from, dir, len, rad, depth) => {
    const segs = depth > 2 ? 3 : 2;
    let p = from.clone();
    const d = dir.clone();
    for (let i = 0; i < segs; i++) {
      const r0 = rad * (1 - (i / segs) * 0.38);
      const r1 = rad * (1 - ((i + 1) / segs) * 0.38);
      const l = len / segs;
      const g = new THREE.CylinderGeometry(r1, r0, l * 1.08, depth > 2 ? 8 : 5, 1);
      const q = new THREE.Quaternion().setFromUnitVectors(up, d);
      g.applyQuaternion(q);
      const mid = p.clone().addScaledVector(d, l / 2);
      parts.push(paint(g, '#4a3f42', { x: mid.x, y: mid.y, z: mid.z }));
      if (depth < 3 && depth > 0 && Math.abs(d.y) < 0.8) perches.push(mid.clone().addScaledVector(up, ((r0 + r1) / 2) * 1.05));
      p = p.clone().addScaledVector(d, l);
      d.add(new THREE.Vector3(rand() - 0.5, rand() * 0.25 - 0.05, rand() - 0.5).multiplyScalar(0.55)).normalize();
    }
    if (depth === 0) return;
    const n = depth > 2 ? 4 : 2 + Math.floor(rand() * 2);
    const a0 = rand() * 6.28;
    for (let i = 0; i < n; i++) {
      const a = a0 + (i / n) * 6.28 + rand() * 0.7;
      const out = new THREE.Vector3(Math.cos(a), 0.3 + rand() * 0.5, Math.sin(a));
      grow(p, d.clone().multiplyScalar(0.55).add(out.multiplyScalar(0.8)).normalize(), len * (0.6 + rand() * 0.2), rad * 0.56, depth - 1);
    }
  };
  grow(new THREE.Vector3(0, -0.2, 0), new THREE.Vector3(0.08, 1, 0.04).normalize(), 2.7, 0.34, 3);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * 6.28 + rand();
    parts.push(paint(cyl(0.05, 0.19, 1.1, 5), '#4a3f42', { x: Math.cos(a) * 0.45, y: 0.12, z: Math.sin(a) * 0.45, rz: -Math.cos(a) * 1.1, rx: Math.sin(a) * 1.1 }));
  }
  const tree = merge(parts);
  tree.userData.perches = perches;
  return tree;
}

export function fence() {
  const parts = [];
  for (const x of [-1.5, 1.5]) {
    parts.push(paint(box(0.15, 1.55, 0.15, 0.02), IRON, { x, y: 0.7 }));
    parts.push(paint(new THREE.OctahedronGeometry(0.14), IRON, { x, y: 1.6, s: [1, 1.5, 1] }));
  }
  for (const y of [0.3, 1.05]) parts.push(paint(new THREE.BoxGeometry(3, 0.06, 0.06), IRON, { y }));
  for (let i = 1; i < 10; i++) {
    const x = -1.5 + i * 0.3;
    parts.push(paint(cyl(0.022, 0.022, 1.3, 5), IRON, { x, y: 0.62 }));
    parts.push(paint(new THREE.ConeGeometry(0.05, 0.17, 5), IRON, { x, y: 1.35 }));
  }
  return merge(parts);
}

export function lanternPost() {
  return merge([
    paint(cyl(0.16, 0.24, 0.3, 8), IRON, { y: 0.1 }),
    paint(cyl(0.05, 0.08, 3, 8), IRON, { y: 1.6 }),
    paint(new THREE.TorusGeometry(0.34, 0.035, 6, 14, Math.PI), IRON, { x: 0.34, y: 3.08 }),
    paint(cyl(0.05, 0.23, 0.2, 6), IRON, { x: 0.68, y: 2.98 }),
    paint(cyl(0.17, 0.12, 0.06, 6), IRON, { x: 0.68, y: 2.48 }),
    ...[0, 1, 2, 3, 4, 5].map((i) =>
      paint(cyl(0.012, 0.012, 0.42, 4), IRON, { x: 0.68 + Math.cos(i * 1.047) * 0.17, y: 2.7, z: Math.sin(i * 1.047) * 0.17 }))]);
}
export const lanternGlass = () => paint(cyl(0.14, 0.11, 0.36, 6), '#ffffff', { x: 0.68, y: 2.7 });

export function crypt() {
  const p = [];
  const [a, b, c] = STONE;
  p.push(paint(box(5.2, 0.4, 5.6), b, { y: 0.1 }), paint(box(4.8, 0.3, 5.1), c, { y: 0.42 }));
  p.push(paint(box(3.8, 3, 3.9), a, { y: 1.9, z: -0.45 }));
  for (const x of [-1.75, -0.95, 0.95, 1.75]) {
    p.push(paint(cyl(0.19, 0.22, 2.7, 12), c, { x, y: 1.9, z: 2 }));
    p.push(paint(box(0.56, 0.18, 0.56, 0.03), b, { x, y: 3.25, z: 2 }), paint(box(0.56, 0.18, 0.56, 0.03), b, { x, y: 0.64, z: 2 }));
  }
  p.push(paint(box(4.6, 0.35, 5), b, { y: 3.5 }));
  const roof = new THREE.Shape();
  roof.moveTo(-2.45, 0); roof.lineTo(0, 1.35); roof.lineTo(2.45, 0);
  p.push(paint(slab(roof, 4.9), a, { y: 3.7 }));
  p.push(paint(box(0.16, 1.1, 0.16, 0.03), b, { y: 5.4, z: 2.2 }), paint(box(0.65, 0.16, 0.16, 0.03), b, { y: 5.55, z: 2.2 }));
  p.push(paint(box(1.6, 2.3, 0.2), b, { y: 1.65, z: 1.5 }));
  return merge(p);
}
export function cryptDoor() {
  // Light leaking around a closed door.
  return merge([
    paint(new THREE.PlaneGeometry(0.06, 2), '#fff', { y: 1.6, z: 1.63 }),
    paint(new THREE.PlaneGeometry(0.05, 2), '#fff', { x: -0.6, y: 1.6, z: 1.63 }),
    paint(new THREE.PlaneGeometry(0.05, 2), '#fff', { x: 0.6, y: 1.6, z: 1.63 }),
    paint(new THREE.PlaneGeometry(1.25, 0.05), '#fff', { y: 2.6, z: 1.63 })]);
}

export function openGrave(rand) {
  const p = [];
  for (let i = 0; i < 26; i++) {
    const t = i / 26;
    const side = t * 4;
    const u = (side % 1) * 2 - 1;
    const x = side < 1 ? u : side < 2 ? 1 : side < 3 ? -u : -1;
    const z = side < 1 ? -1 : side < 2 ? u : side < 3 ? 1 : -u;
    p.push(paint(box(0.5 + rand() * 0.2, 0.32, 0.42), STONE[i % 3], { x: x * 1.15, y: 0.06 + rand() * 0.08, z: z * 1.85, ry: (side < 1 || (side >= 2 && side < 3) ? 0 : 1.57) + rand() * 0.3 }));
  }
  p.push(paint(new THREE.SphereGeometry(1, 14, 7, 0, 6.283, 0, 1.571), '#4a3a36', { x: 2.5, y: -0.1, s: [1.05, 0.85, 1.8] }));
  p.push(paint(cyl(0.04, 0.04, 1.6, 6), '#6b4a32', { x: 2.5, y: 1.3, rz: 0.25 }));
  p.push(paint(box(0.34, 0.45, 0.05, 0.02), '#7c8894', { x: 2.7, y: 0.55, rz: 0.25 }));
  return merge(p);
}

export function grassTuft(rand) {
  const pos = [], nor = [], col = [];
  const a = new THREE.Color('#12241f'), b = new THREE.Color('#4f7a5c');
  for (let i = 0; i < 7; i++) {
    const t = rand() * 6.28, r = rand() * 0.26, h = 0.4 + rand() * 0.5, w = 0.035 + rand() * 0.025;
    const x = Math.cos(t) * r, z = Math.sin(t) * r, f = rand() * 3.14;
    const dx = Math.cos(f) * w, dz = Math.sin(f) * w;
    const tx = x + Math.cos(t) * 0.18, tz = z + Math.sin(t) * 0.18;
    pos.push(x - dx, -0.05, z - dz, x + dx, -0.05, z + dz, tx, h, tz);
    for (let k = 0; k < 3; k++) nor.push(0, 1, 0);
    col.push(...a.toArray(), ...a.toArray(), ...b.toArray());
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return g;
}

export function mushroom() {
  const p = [];
  for (const [x, z, s] of [[0, 0, 1], [0.22, 0.1, 0.65], [-0.12, 0.2, 0.5]]) {
    p.push(paint(cyl(0.03 * s, 0.045 * s, 0.3 * s, 6), '#3f5a66', { x, z, y: 0.13 * s }));
    p.push(paint(new THREE.SphereGeometry(0.14 * s, 10, 5, 0, 6.283, 0, 1.6), '#ffffff', { x, z, y: 0.26 * s }));
  }
  return merge(p);
}

export const sproutMound = () =>
  paint(new THREE.SphereGeometry(1, 16, 6, 0, 6.2832, 0, Math.PI / 2), '#4a3a36', { y: -0.05, s: [1, 0.3, 1] });

// Golden mushroom, 1 unit tall: spotted gold cap, blue gills, dripping blue stem.
export function goldenMushroom(detail = 1) {
  const p = [];
  const around = Math.round(14 + detail * 26);
  const tint = (g, from, to, y0, y1) => { // vertical colour gradient
    const a = new THREE.Color(from), b = new THREE.Color(to), c = new THREE.Color();
    const pos = g.attributes.position, col = g.attributes.color;
    for (let i = 0; i < pos.count; i++) {
      c.lerpColors(a, b, THREE.MathUtils.smoothstep(pos.getY(i), y0, y1));
      col.setXYZ(i, c.r, c.g, c.b);
    }
    return g;
  };
  const lathe = (pts) => new THREE.LatheGeometry(new THREE.SplineCurve(pts.map(([x, y]) => new THREE.Vector2(x, y))).getPoints(Math.round(8 + detail * 16)), around);

  const RIM = 0.5, TOP = 1, EDGE = 0.6;
  const capY = (r) => EDGE + 0.03 + (TOP - EDGE - 0.03) * Math.sqrt(Math.max(0, 1 - (r / RIM) ** 2.2));
  const dome = [];
  for (let i = 0; i <= 14; i++) { const r = RIM * Math.sin((i / 14) * Math.PI / 2); dome.push([Math.max(r, 0.0005), capY(r)]); }
  p.push(tint(paint(lathe([[0.4, EDGE - 0.012], [0.475, EDGE - 0.022], [RIM, EDGE + 0.012], ...dome.reverse()]), '#fff'), '#c9780c', '#ffcf3a', EDGE - 0.02, 0.88));

  // Spots, pressed into the cap. Uneven on purpose.
  const up = new THREE.Vector3(0, 1, 0), n = new THREE.Vector3();
  const spots = [[0.02, 0.4, 0.085]];
  for (let i = 0; i < 6; i++) spots.push([0.27, i * 1.047 + 0.2, i % 2 ? 0.06 : 0.074]);
  for (let i = 0; i < 9; i++) spots.push([0.425, i * 0.698 + 0.5, i % 3 ? 0.045 : 0.058]);
  for (const [r, a, size] of spots) {
    const slope = (capY(r + 0.01) - capY(Math.max(0, r - 0.01))) / 0.02;
    n.set(-slope * Math.cos(a), 1, -slope * Math.sin(a)).normalize();
    for (const [k, color, lift] of [[1.22, '#8f4f08', 0], [1, '#0b1740', 0.003]]) {
      const g = new THREE.SphereGeometry(size * k, Math.round(8 + detail * 10), 6);
      g.scale(1, 0.16, 1);
      g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, n));
      p.push(paint(g, color, { x: r * Math.cos(a) + n.x * lift, y: capY(r) + n.y * lift, z: r * Math.sin(a) + n.z * lift }));
    }
  }

  // Gills: a pleated cone between the rim and the stem.
  const folds = Math.round(22 + detail * 22) * 2, pos = [];
  const at = (i, r) => { const a = (i / folds) * 6.28319, y = (r > 0.3 ? EDGE - 0.012 : EDGE - 0.1) + (i % 2 ? 0.035 : 0); return [Math.cos(a) * r, y, Math.sin(a) * r]; };
  for (let i = 0; i < folds; i++) pos.push(...at(i, 0.46), ...at(i + 1, 0.46), ...at(i, 0.1), ...at(i + 1, 0.46), ...at(i + 1, 0.1), ...at(i, 0.1));
  const gills = new THREE.BufferGeometry();
  gills.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  gills.computeVertexNormals();
  const painted = paint(gills, '#1d63c8');
  for (let i = 0; i < painted.attributes.color.count; i++) if (Math.floor(i / 6) % 2) painted.attributes.color.setXYZ(i, 0.12, 0.62, 0.85);
  p.push(painted);

  // Stem with a melted skirt and drips running down it
  p.push(tint(paint(lathe([[0.155, -0.06], [0.135, 0.05], [0.112, 0.25], [0.105, 0.45], [0.115, 0.6]]), '#fff'), '#123a9c', '#46d4ea', 0, 0.5));
  p.push(tint(paint(lathe([[0.112, 0.44], [0.165, 0.425], [0.17, 0.455], [0.125, 0.54], [0.112, 0.58]]), '#fff'), '#2fb4e0', '#9bf2f5', 0.42, 0.56));
  const drips = detail > 0.5 ? 9 : 6;
  for (let i = 0; i < drips; i++) {
    const a = (i / drips) * 6.2832 + 0.3, len = [0.2, 0.09, 0.15, 0.07, 0.24][i % 5], r = 0.118;
    const g = new THREE.CapsuleGeometry(0.02, len, 3, 7);
    p.push(paint(g, i % 2 ? '#7be9f3' : '#37bfe6', { x: Math.cos(a) * r, y: 0.44 - len / 2, z: Math.sin(a) * r, rz: -Math.cos(a) * 0.07, rx: Math.sin(a) * 0.07 }));
  }
  return merge(p);
}

// A canary, feet at the origin, facing +Z, about 1 unit tall. The half-dead kind
// is faded and scruffy, with hollow eyes and a broken wing.
// aPart tells the shader what moves: 0 body, 1 head, 2 left wing, 3 right wing.
export function canary(halfDead = false) {
  const C = halfDead
    ? { body: '#8f8048', belly: '#6f6442', head: '#a09257', edge: '#4d3b33', beak: '#8a6238', leg: '#3f302b' }
    : { body: '#ffb800', belly: '#e08a0c', head: '#ffd02e', edge: '#b4703f', beak: '#f58a1c', leg: '#86532f' };
  const parts = [];
  const put = (part, geo, color, o) => {
    const g = paint(geo, color, o);
    g.setAttribute('aPart', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(part), 1));
    parts.push(g);
    return g;
  };
  const ball = (r = 1, w = 16, h = 12) => new THREE.SphereGeometry(r, w, h);

  const body = put(0, ball(), C.body, { y: 0.47, rx: -0.62, s: [0.265, 0.285, 0.4] });
  const c = new THREE.Color(), lo = new THREE.Color(C.belly), hi = new THREE.Color(C.body);
  for (let i = 0; i < body.attributes.position.count; i++) {
    c.lerpColors(lo, hi, THREE.MathUtils.smoothstep(body.attributes.position.getY(i), 0.2, 0.5));
    body.attributes.color.setXYZ(i, c.r, c.g, c.b);
  }
  // Long tail, hanging down behind the perch
  put(0, new RoundedBoxGeometry(0.15, 0.05, 0.56, 2, 0.02), C.belly, { y: 0.14, z: -0.48, rx: -0.72 });
  put(0, new RoundedBoxGeometry(0.1, 0.05, 0.3, 2, 0.02), C.edge, { x: halfDead ? 0.07 : 0, y: -0.06, z: -0.67, rx: -0.78, ry: halfDead ? 0.3 : 0 });
  for (const s of [-1, 1]) {
    put(0, cyl(0.022, 0.022, 0.24, 6), C.leg, { x: s * 0.1, y: 0.11, z: 0.02 });
    for (const a of [-0.5, 0, 0.5]) put(0, new THREE.CapsuleGeometry(0.018, 0.1, 2, 5), C.leg, { x: s * 0.1 + Math.sin(a) * 0.06, y: 0.015, z: 0.07, rx: 1.45, rz: -a });
  }

  // Head
  const hy = 0.83, hz = 0.17;
  put(1, ball(), C.head, { y: hy, z: hz, s: [0.215, 0.205, 0.21] });
  put(1, ball(), C.edge, { y: hy + 0.075, z: hz - 0.06, s: [0.19, 0.15, 0.18] });
  put(1, new THREE.ConeGeometry(0.062, 0.15, 8), C.beak, { y: hy - 0.015, z: hz + 0.25, rx: Math.PI / 2, s: [1.25, 1, 0.8] });
  put(1, new THREE.ConeGeometry(0.05, 0.1, 8), C.belly, { y: hy - 0.06, z: hz + 0.21, rx: Math.PI / 2 + (halfDead ? 0.55 : 0.2), s: [1.2, 1, 0.7] });
  for (const s of [-1, 1]) {
    const e = { x: s * 0.125, y: hy + 0.03, z: hz + 0.155 };
    if (halfDead) {
      put(1, ball(0.062, 10, 8), '#1c1413', { ...e, z: e.z - 0.012 });
      put(1, ball(0.032, 8, 6), s > 0 ? '#e9e2c4' : '#a7352c', { ...e, x: e.x + s * 0.014, z: e.z + 0.034 });
    } else {
      put(1, ball(0.046, 10, 8), '#0c0b0d', e);
      put(1, ball(0.015, 6, 5), '#ffffff', { x: e.x + s * 0.012, y: e.y + 0.018, z: e.z + 0.038 });
    }
  }
  // Scruffy tufts
  if (halfDead) for (const [x, r] of [[-0.05, 0.5], [0.02, -0.1], [0.07, -0.6]]) put(1, new THREE.ConeGeometry(0.018, 0.15, 4), C.edge, { x, y: hy + 0.25, z: hz - 0.06, rz: r });

  // Wings: yellow with a brown trailing edge
  for (const s of [-1, 1]) {
    const part = s < 0 ? 2 : 3, broken = halfDead && s > 0;
    const o = { x: s * 0.245, y: broken ? 0.4 : 0.5, z: broken ? -0.02 : -0.05, rx: broken ? -1.25 : -0.6, rz: broken ? 0.3 : 0 };
    put(part, ball(1, 12, 10), C.edge, { ...o, y: o.y - 0.035, z: o.z - 0.05, s: [0.045, 0.15, 0.335] });
    put(part, ball(1, 12, 10), C.body, { ...o, x: o.x + s * 0.016, s: [0.048, 0.135, 0.27] });
  }
  return merge(parts);
}
