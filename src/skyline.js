// During the orbital shot the camera sees several hundred ground patches
// at once. Reuse their exact perimeter samples and the original planting
// transforms, with one draw for the planet and one per kind of tree.
import * as THREE from 'three';
import { paint, merge } from './shapes.js';
import { R } from './sphere.js';

// At a mixed-resolution edge every fine vertex must be present on both
// sides, including its height and normal. Triangulate the boundary strips
// as fans from an interior corner. Build that topology only once per globe.
function patchGrid(size) {
  const steps = Math.ceil((size - 1) / 3), sample = i => Math.round(i * (size - 1) / steps);
  const samples = [], indices = [], map = new Map();
  const corner = (x, y) => {
    const slot = y * size + x;
    if (!map.has(slot)) { map.set(slot, samples.length); samples.push(slot); }
    return map.get(slot);
  };
  for (let y = 0; y < steps; y++) for (let x = 0; x < steps; x++) {
    const l = sample(x), r = sample(x + 1), b = sample(y), t = sample(y + 1);
    const perimeter = [corner(l,b)];
    if (!y) for (let i = l + 1; i < r; i++) perimeter.push(corner(i,b));
    perimeter.push(corner(r,b));
    if (x === steps - 1) for (let i = b + 1; i < t; i++) perimeter.push(corner(r,i));
    perimeter.push(corner(r,t));
    if (y === steps - 1) for (let i = r - 1; i > l; i--) perimeter.push(corner(i,t));
    perimeter.push(corner(l,t));
    if (!x) for (let i = t - 1; i > b; i--) perimeter.push(corner(l,i));
    const anchor = corner(x ? l : r, y ? b : t), start = perimeter.indexOf(anchor);
    const at = i => perimeter[(start + i) % perimeter.length];
    for (let i = 2; i < perimeter.length; i++) indices.push(anchor, at(i - 1), at(i));
  }
  return { samples, indices };
}

export function horizonGround(patches) {
  const size = Math.round(Math.sqrt(patches[0].geometry.attributes.position.count));
  const { samples, indices } = patchGrid(size);
  const vertices = samples.length * patches.length;
  const pos = new Float32Array(vertices * 3), normal = new Float32Array(pos.length);
  const index = new (vertices > 65535 ? Uint32Array : Uint16Array)(indices.length * patches.length);
  let vertex = 0, cursor = 0;
  for (const { geometry } of patches) {
    const { position: p, normal: n } = geometry.attributes;
    for (const i of indices) index[cursor++] = vertex + i;
    for (const i of samples) {
      const k = 3 * vertex++;
      pos[k] = p.getX(i); pos[k+1] = p.getY(i); pos[k+2] = p.getZ(i);
      normal[k] = n.getX(i); normal[k+1] = n.getY(i); normal[k+2] = n.getZ(i);
    }
  }
  const mesh = new THREE.BufferGeometry();
  mesh.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  mesh.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
  mesh.setIndex(new THREE.BufferAttribute(index, 1).setUsage(THREE.DynamicDrawUsage));
  return mesh;
}

// The angle to the apparent rim is asin(radius / distance), not atan.
// Leave room for the skyline even on a narrow portrait screen.
export function globeFov(distance, aspect) {
  const radius = R + 27;
  const tangent = radius / Math.sqrt(distance * distance - radius * radius);
  return 2 * THREE.MathUtils.RAD2DEG * Math.atan(tangent / (.91 * Math.min(1, aspect)));
}

// Once fog starts to lift, keep full patches around the camera while the
// orbital layer fills everything beyond them. The near set shrinks with
// altitude instead of expanding by hundreds of meshes in a single frame.
export function approachLimit(height) {
  return 1 - (105 * 105 - height * height) / (2 * R * (R + height));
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

export function orbitalView(patches, soil, batches, chunks) {
  const group = new THREE.Group(), foliage = [];
  const terrain = new THREE.Mesh(horizonGround(patches), soil);
  terrain.renderOrder = 1;
  group.add(terrain);
  const index = terrain.geometry.index, original = index.array.slice();
  const stride = index.count / patches.length;
  // Ground patches and chunk keys were inserted in the same cube-face order.
  const cells = [...chunks.values()];
  // Keep the visible patches in a dense prefix. Replacing a disappearing
  // patch with the last visible one changes at most one block of indices.
  // The position and normal buffers never move, including at mixed edges.
  const slots = new Int32Array(cells.length), owners = new Int32Array(cells.length);
  const blocks = cells.map((_, i) => {
    slots[i] = owners[i] = i;
    return original.subarray(i * stride, (i + 1) * stride);
  });
  let used = cells.length;
  function place(i, slot) {
    owners[slot] = i;
    slots[i] = slot;
    index.array.set(blocks[i], slot * stride);
    index.addUpdateRange(slot * stride, stride);
  }
  for (const b of batches) {
    if (!b.skyline) continue;
    let count = 0;
    for (const list of b.cells.values()) count += list.length;
    if (!count) continue;
    const mesh = new THREE.InstancedMesh(b.skyline, b.material, count), ranges = [];
    let i = 0;
    for (const [key, list] of b.cells) {
      ranges.push({ cell: chunks.get(key), start: i, end: i + list.length, offset: i * 16 });
      for (const m of list) mesh.setMatrixAt(i++, m);
    }
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = false;
    foliage.push({ mesh, ranges, transforms: mesh.instanceMatrix.array.slice() });
    group.add(mesh);
  }
  group.visible = false;
  group.sync = (eye, height) => {
    // Allow for the tallest foliage beyond the true horizon, plus the
    // half-diagonal of a patch. Never cull inside that angular margin.
    const rim = Math.cos(Math.acos((R - 2) / (R + height)) + .69);
    let changed = false;
    for (let i = 0; i < cells.length; i++) {
      const cell = cells[i];
      cell.farVisible = !cell.group.visible && cell.center.dot(eye) > rim;
      const slot = slots[i];
      if (cell.farVisible === (slot >= 0)) continue;
      changed = true;
      if (cell.farVisible) place(i, used++);
      else {
        slots[i] = -1;
        used--;
        if (slot !== used) place(owners[used], slot);
      }
    }
    if (!changed) return;
    terrain.geometry.setDrawRange(0, used * stride);
    if (index.updateRanges.length) index.needsUpdate = true;
    // Preserve planting order. A change to a distant patch doesn't need
    // to re-upload the transforms of every tree on the planet.
    for (const { mesh, ranges, transforms } of foliage) {
      const target = mesh.instanceMatrix;
      let n = 0, first = Infinity, last = 0;
      for (const r of ranges) {
        if (!r.cell.farVisible) { r.offset = -1; continue; }
        const length = (r.end - r.start) * 16;
        if (r.offset !== n) {
          r.offset = n;
          first = Math.min(first, n);
          last = n + length;
          for (let i = 0; i < length; i++) target.array[n + i] = transforms[r.start * 16 + i];
        }
        n += length;
      }
      mesh.count = n / 16;
      if (last > first) {
        target.addUpdateRange(first, last - first);
        target.needsUpdate = true;
      }
    }
  };
  return group;
}
