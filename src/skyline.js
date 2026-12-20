// During the orbital shot the camera sees several hundred ground patches
// at once. Reuse their exact perimeter samples and the original planting
// transforms, with one draw for the planet and one per kind of tree.
import * as THREE from 'three';
import { paint, merge } from './shapes.js';

export function horizonGround(patches) {
  const pos = [], normal = [], indices = [];
  const size = Math.round(Math.sqrt(patches[0].geometry.attributes.position.count));
  const steps = Math.ceil((size - 1) / 3);
  const sample = i => Math.round(i * (size - 1) / steps);
  for (const {geometry} of patches) {
    const { position: p, normal: n } = geometry.attributes;
    for (let y = 0; y <= steps; y++) for (let x = 0; x <= steps; x++) {
      const i = sample(y) * size + sample(x), base = pos.length / 3;
      pos.push(p.getX(i), p.getY(i), p.getZ(i));
      normal.push(n.getX(i), n.getY(i), n.getZ(i));
      if (y === steps || x === steps) continue;
      const next = base + steps + 1;
      indices.push(base, base + 1, next + 1, base, next + 1, next);
    }
  }
  const mesh = new THREE.BufferGeometry();
  mesh.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  mesh.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  mesh.setIndex(indices);
  return mesh;
}

export function farFir(scary) {
  const parts = [];
  for (let i = 0; i < 4; i++) {
    const at = { x: scary ? Math.sin(i * 1.4) * .32 : 0, y: 1.3 + i, ry: i };
    parts.push(paint(new THREE.ConeGeometry(1.68 - .31 * i, 2.16, 8), scary ? '#254032' : '#28754a', at));
  }
  return merge(parts);
}

export function farTree(g, blossoms) {
  const parts = [], { trunk, tips } = g.userData;
  const top = trunk.at(-1).p;
  const up = new THREE.Vector3(0, 1, 0);
  function limb(a, b, width) {
    const axis = b.clone().sub(a), mid = a.clone().lerp(b, .5);
    const tube = new THREE.CylinderGeometry(width * .25, width, axis.length(), 4, 1, true);
    tube.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, axis.normalize()));
    parts.push(paint(tube, '#4d4143', mid));
  }
  if (!blossoms) limb(trunk[0].p, top, .38);
  const petal = ['#ffb3d1', '#ffd3e4', '#ff8fbd', '#ffe9f1', '#86d862'];
  tips.forEach((p, i) => {
    if (blossoms) parts.push(paint(new THREE.OctahedronGeometry(.96), petal[i % petal.length], p));
    else limb(top, p, .14);
  });
  return merge(parts);
}

export function orbitalView(patches, soil, batches) {
  const group = new THREE.Group();
  group.add(new THREE.Mesh(horizonGround(patches), soil));
  for (const b of batches) {
    if (!b.skyline) continue;
    let count = 0;
    for (const list of b.cells.values()) count += list.length;
    if (!count) continue;
    const mesh = new THREE.InstancedMesh(b.skyline, b.material, count);
    let i = 0;
    for (const list of b.cells.values()) for (const m of list) mesh.setMatrixAt(i++, m);
    mesh.frustumCulled = false;
    group.add(mesh);
  }
  group.visible = false;
  return group;
}
