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
  const trunk = []; // its centre line, with the radius there
  const perches = []; // level twigs where a bird can sit: { at, along }
  const tips = []; // where the boughs fork for the last time: blossom comes out here
  const up = new THREE.Vector3(0, 1, 0);
  const grow = (from, dir, len, rad, depth) => {
    const segs = depth > 2 ? 3 : 2;
    let p = from.clone();
    const d = dir.clone();
    for (let i = 0; i < segs; i++) {
      const r0 = rad * (1 - (i / segs) * 0.38);
      const r1 = rad * (1 - ((i + 1) / segs) * 0.38);
      const l = len / segs;
      if (depth === 3) { if (!i) trunk.push({ p: p.clone(), r: r0 }); trunk.push({ p: p.clone().addScaledVector(d, l), r: r1 }); }
      const g = new THREE.CylinderGeometry(r1, r0, l * 1.08, depth > 2 ? 8 : 5, 1);
      const q = new THREE.Quaternion().setFromUnitVectors(up, d);
      g.applyQuaternion(q);
      const mid = p.clone().addScaledVector(d, l / 2);
      parts.push(paint(g, '#4a3f42', { x: mid.x, y: mid.y, z: mid.z }));
      if (depth < 3 && depth > 0 && i === 0 && perches.length < 9) {
        const along = new THREE.Vector3(-d.z, 0, d.x).normalize().multiplyScalar(perches.length % 2 ? 1 : -1);
        const l2 = 0.62, r2 = 0.04, c = mid.clone().addScaledVector(along, l2 / 2);
        const twig = new THREE.CylinderGeometry(r2 * 0.7, r2 * 1.3, l2, 6).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, along));
        parts.push(paint(twig, '#4a3f42', { x: c.x, y: c.y, z: c.z }));
        perches.push({ at: mid.clone().addScaledVector(along, l2 * 0.66).addScaledVector(up, r2 * 0.93), along });
      }
      p = p.clone().addScaledVector(d, l);
      d.add(new THREE.Vector3(rand() - 0.5, rand() * 0.25 - 0.05, rand() - 0.5).multiplyScalar(0.55)).normalize();
    }
    if (depth === 1) tips.push(p.clone());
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
  tree.userData.perches = perches; tree.userData.trunk = trunk; tree.userData.tips = tips;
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

// --- What the morning puts in their place ------------------------------------
const flat = (w, h, d) => new THREE.BoxGeometry(w, h, d);
// A cottage on the footing of a crypt. roof: its colour
export function cottage(roof = '#c8553a', wall = '#f4e7cf') {
  const p = [], timber = '#7a5234', dark = new THREE.Color(roof).multiplyScalar(0.72);
  p.push(paint(box(4.5, 0.36, 4.3), '#9a9a9c', { y: 0.12 }), paint(flat(4, 2.5, 3.6), wall, { y: 1.5 }));
  for (const x of [-2, 2]) for (const z of [-1.8, 1.8]) p.push(paint(flat(0.2, 2.56, 0.2), timber, { x, y: 1.5, z }));
  for (const z of [-1.8, 1.8]) p.push(paint(flat(4.1, 0.16, 0.16), timber, { y: 2.72, z }), paint(flat(4.1, 0.14, 0.14), timber, { y: 1.42, z: z * 1.005 }));
  for (const x of [-2, 2]) p.push(paint(flat(0.16, 0.16, 3.7), timber, { x, y: 2.72 }));
  const gable = new THREE.Shape(); gable.moveTo(-2.05, 0); gable.lineTo(0, 1.7); gable.lineTo(2.05, 0);
  p.push(paint(slab(gable, 3.5), wall, { y: 2.75 }));
  for (const s of [-1, 1]) { // two sides of the roof, a ridge, and eaves that hang over
    p.push(paint(flat(3.1, 0.16, 4.5), roof, { x: s * 1.2, y: 3.56, rz: -s * 0.692 }));
    for (let i = 0; i < 4; i++) p.push(paint(flat(0.62, 0.05, 4.52), dark, { x: s * (0.35 + i * 0.6), y: 4.4 - i * 0.5 + 0.02, rz: -s * 0.692 }));
  }
  p.push(paint(flat(0.3, 0.2, 4.6), dark, { y: 4.52 }));
  p.push(paint(flat(0.6, 1.5, 0.6), '#b9a79a', { x: 1.1, y: 4.3, z: -0.9 }), paint(flat(0.74, 0.14, 0.74), '#8c7d72', { x: 1.1, y: 5.08, z: -0.9 }));
  const door = new THREE.Shape(); door.moveTo(-0.5, 0); door.lineTo(-0.5, 1.4); door.absarc(0, 1.4, 0.5, Math.PI, 0, true); door.lineTo(0.5, 0);
  p.push(paint(slab(door, 0.14), '#8a5a34', { y: 0.28, z: 1.8 }), paint(new THREE.SphereGeometry(0.06, 8, 6), '#e8c15a', { x: 0.3, y: 1.2, z: 1.93 }));
  p.push(paint(flat(1.5, 0.1, 0.7), '#b5aa9c', { y: 0.2, z: 2.3 }), paint(flat(1.2, 0.08, 0.6), '#c2b8aa', { y: 0.08, z: 2.85 }));
  for (const [x, z, ry] of [[-1.35, 1.82, 0], [1.35, 1.82, 0], [-2.02, 0, 1.571], [2.02, 0, 1.571], [0, -1.82, 0]]) { // frames, and a box of flowers under each
    p.push(paint(flat(0.86, 0.1, 0.1), timber, { x, y: 2.08, z, ry }), paint(flat(0.86, 0.1, 0.1), timber, { x, y: 1.26, z, ry }));
    const out = ry ? [Math.sign(x) * 0.14, 0] : [0, Math.sign(z) * 0.14];
    p.push(paint(flat(0.9, 0.18, 0.22), '#8a5a34', { x: x + out[0], y: 1.14, z: z + out[1], ry }));
    for (let i = 0; i < 5; i++) { const u = (i - 2) * 0.17; p.push(paint(new THREE.IcosahedronGeometry(0.085, 0), ['#ff6fa3', '#ffd84a', '#ffffff', '#ff8a3c', '#c9a0ff'][(i + Math.abs(Math.round(x * 3 + z))) % 5], { x: x + out[0] + (ry ? 0 : u), y: 1.3, z: z + out[1] + (ry ? u : 0) })); }
  }
  return merge(p);
}
// The lit windows of the same cottage
export function cottagePanes() {
  const p = [];
  for (const [x, z, ry] of [[-1.35, 1.815, 0], [1.35, 1.815, 0], [-2.015, 0, 1.571], [2.015, 0, 1.571], [0, -1.815, 0]]) p.push(paint(flat(0.74, 0.72, 0.04), '#ffffff', { x, y: 1.67, z, ry }));
  return merge(p);
}
// Where a headstone stood: a bed of flowers, or a young tree in blossom
export function flowerBed(rand, tree = false) {
  const p = [], petals = ['#ff6fa3', '#ffd84a', '#ffffff', '#ff8a3c', '#c9a0ff', '#ff4f6a'];
  p.push(paint(new THREE.SphereGeometry(1, 9, 3, 0, 6.2832, 0, Math.PI / 2), '#6a4a32', { y: -0.04, s: [0.62, 0.2, 0.42] }));
  for (let i = 0; i < 7; i++) { const a = (i / 7) * 6.283; p.push(paint(new THREE.IcosahedronGeometry(0.09, 0), i % 2 ? '#b9b3aa' : '#d6d0c6', { x: Math.cos(a) * 0.64, y: 0.03, z: Math.sin(a) * 0.44, s: [1.2, 0.7, 1] })); }
  if (tree) {
    p.push(paint(new THREE.CylinderGeometry(0.035, 0.06, 1.25, 5), '#7a5234', { y: 0.6 }));
    for (const [x, y, z, r, c] of [[0, 1.5, 0, 0.5, '#ffb3d1'], [0.3, 1.25, 0.1, 0.36, '#ff8fbd'], [-0.28, 1.3, -0.12, 0.38, '#ffd3e4'], [0.02, 1.2, -0.3, 0.3, '#7fd45e']]) p.push(paint(new THREE.IcosahedronGeometry(r, 1), c, { x, y, z, ry: rand() * 6 }));
  } else for (let i = 0; i < 6; i++) {
    const a = rand() * 6.283, d = rand() * 0.42, h = 0.3 + rand() * 0.38, x = Math.cos(a) * d, z = Math.sin(a) * d * 0.66;
    p.push(paint(new THREE.CylinderGeometry(0.014, 0.018, h, 4), '#3f9a3c', { x, y: h / 2 + 0.1, z }));
    p.push(paint(new THREE.IcosahedronGeometry(0.085 + rand() * 0.04, 0), petals[Math.floor(rand() * petals.length)], { x, y: h + 0.12, z, s: [1, 0.6, 1] }));
    p.push(paint(new THREE.IcosahedronGeometry(0.07, 0), '#4fb04a', { x: x + 0.06, y: h * 0.45 + 0.1, z, s: [1.3, 0.35, 0.7] }));
  }
  return merge(p);
}
// Blossom on a dead tree, wherever its boughs fork for the last time
// With `more` (dice of its own) each is a crown and not a ball: a heart of blossom, smaller clouds of it round that, young leaves
// underneath, and single flowers standing out of it: { near }, and { far }, the plain shape of the same size that is seen from far off
export function blossom(tree, rand, more = null) {
  const p = [], plain = [], tints = ['#ffb3d1', '#ffd3e4', '#ff8fbd', '#ffe9f1', '#86d862'], LEAF = ['#6fc24a', '#86d862', '#58a83c'], BUD = ['#ffffff', '#fff3b8', '#ff6fa8', '#ffe1ee'];
  tree.userData.tips.forEach((t, i) => {
    const r = 0.55 + rand() * 0.45, ry = rand() * 6, y = t.y + r * 0.2;
    plain.push(paint(new THREE.IcosahedronGeometry(r, 1), tints[i % tints.length], { x: t.x, y, z: t.z, s: [1, 0.78, 1], ry })); if (!more) return;
    p.push(paint(new THREE.IcosahedronGeometry(r * 0.74, 2), tints[i % tints.length], { x: t.x, y, z: t.z, s: [1, 0.8, 1], ry }));
    for (let k = 0; k < 5; k++) { const a = ry + k * 1.257 + more() * 0.6, d = r * (0.48 + more() * 0.24), rr = r * (0.34 + more() * 0.2); p.push(paint(new THREE.IcosahedronGeometry(rr, 1), tints[(i + k + 1) % 4], { x: t.x + Math.cos(a) * d, y: y + (more() - 0.35) * r * 0.5, z: t.z + Math.sin(a) * d, s: [1, 0.8, 1], ry: a })); }
    for (let k = 0; k < 4; k++) { const a = ry + 0.6 + k * 1.571 + more() * 0.5, d = r * (0.55 + more() * 0.3); p.push(paint(new THREE.IcosahedronGeometry(r * (0.26 + more() * 0.1), 0), LEAF[(i + k) % 3], { x: t.x + Math.cos(a) * d, y: y - r * (0.3 + more() * 0.15), z: t.z + Math.sin(a) * d, s: [1.3, 0.45, 1], ry: a, rz: 0.4 })); }
    for (let k = 0; k < 7; k++) { const a = more() * 6.283, up = 0.15 + more() * 0.75, w = Math.sqrt(1 - up * up), d = r * 0.86; p.push(paint(new THREE.IcosahedronGeometry(0.06 + more() * 0.045, 0), BUD[Math.floor(more() * BUD.length)], { x: t.x + Math.cos(a) * w * d, y: y + up * d * 0.8, z: t.z + Math.sin(a) * w * d })); }
  });
  return more ? { near: merge(p), far: merge(plain) } : merge(plain);
}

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

// A lighter copy for looking at from afar: vertices closer together than `cell`
// become one, unless they face different ways or sit elsewhere on the texture.
export function coarsen(g, cell) {
  const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv, index = g.index;
  const part = g.attributes.aPart, bone = g.attributes.skinIndex, weight = g.attributes.skinWeight;
  // A hand hanging next to the hip must not be welded to it
  const limb = (i) => { let b = 0; for (let j = 1; j < 4; j++) if (weight.getComponent(i, j) > weight.getComponent(i, b)) b = j; return bone.getComponent(i, b); };
  const first = new Map(), to = new Uint32Array(p.count), keep = [];
  const q = (v, s) => Math.round(v / s);
  for (let i = 0; i < p.count; i++) {
    let key = `${q(p.getX(i), cell)},${q(p.getY(i), cell)},${q(p.getZ(i), cell)}`;
    if (n) key += `,${n.getX(i) > 0 ? 1 : 0}${n.getY(i) > 0 ? 1 : 0}${n.getZ(i) > 0 ? 1 : 0}`;
    if (uv) key += `,${q(uv.getX(i), 0.12)},${q(uv.getY(i), 0.12)}`;
    if (part) key += `,${part.getX(i)}`;
    if (bone) key += `,${limb(i)}`;
    let k = first.get(key);
    if (k === undefined) { k = keep.length; first.set(key, k); keep.push(i); }
    to[i] = k;
  }
  const idx = [], count = index ? index.count : p.count;
  for (let i = 0; i < count; i += 3) {
    const [a, b, c] = [0, 1, 2].map((j) => to[index ? index.getX(i + j) : i + j]);
    if (a !== b && b !== c && a !== c) idx.push(a, b, c);
  }
  const out = new THREE.BufferGeometry();
  for (const [name, at] of Object.entries(g.attributes)) {
    const s = at.itemSize, data = new at.array.constructor(keep.length * s);
    keep.forEach((from, i) => { for (let j = 0; j < s; j++) data[i * s + j] = at.array[from * s + j]; });
    out.setAttribute(name, new THREE.BufferAttribute(data, s, at.normalized));
  }
  out.setIndex(idx);
  return out;
}
