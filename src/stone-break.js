// The stone breaks along the same seams that light up on its face. Build
// the pieces once, in the original inscription's local coordinates.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { R, rng } from './sphere.js';

const { smoothstep } = THREE.MathUtils;
export const FRACTURE_TIME = .54;
const FINISH = 1.74;
const V = (x, y) => new THREE.Vector2(x, y);

// Keep the half of a polygon nearer to site a. Clipping both the granite and
// the ink against the same bisectors keeps parts of letters on the right chips.
function clip(poly, a, b) {
  const dx = a.x - b.x, dy = a.y - b.y, c = .5 * (a.lengthSq() - b.lengthSq());
  const side = p => dx * p.x + dy * p.y - c;
  const out = [];
  let p = poly.at(-1);
  for (const q of poly) {
    const u = side(p), v = side(q);
    if ((u < 0) !== (v < 0)) out.push(p.clone().lerp(q, u / (u - v)));
    if (v >= 0) out.push(q);
    p = q;
  }
  return out;
}

// Two small vertex streams for the whole shattering pack, irrespective of
// the number of pieces. The original granite and inscription maps stay in use.
function stream(chunks, material) {
  const geometry = mergeGeometries(chunks);
  const { position, normal } = geometry.attributes;
  const rest = position.clone(), axes = normal.clone(), v = new THREE.Vector3();
  position.setUsage(THREE.DynamicDrawUsage);
  normal.setUsage(THREE.DynamicDrawUsage);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  const lengths = chunks.map(part => part.attributes.position.count);
  return { mesh, move(pieces) {
    let i = 0;
    for (let n = 0; n < lengths.length; n++) {
      const end = i + lengths[n], piece = pieces[n];
      for (; i < end; ++i) {
        v.fromBufferAttribute(rest, i).sub(piece.anchor).multiplyScalar(piece.scale).applyQuaternion(piece.q).add(piece.pos);
        position.setXYZ(i, v.x, v.y, v.z);
        v.fromBufferAttribute(axes, i).applyQuaternion(piece.q);
        normal.setXYZ(i, v.x, v.y, v.z);
      }
    }
    position.needsUpdate = normal.needsUpdate = true;
  } };
}

export function stoneBreak(root, tomb, stone, ink, face) {
  const burst = new THREE.Group(), random = rng(417);
  burst.name = 'Shattered headstone';
  burst.matrixAutoUpdate = false;
  const granite = [], print = [], seams = [], pieces = [];
  const sites = [
    [-.245, .2], [-.06, .34], [.18, .25], [.24, .03], [-.02, .11],
    [-.25, .01], [-.13, -.1], [.064, -.036], [.16, -.2], [.273, -.313],
    [-.01, -.31], [-.23, -.23], [-.212, -.397], [.103, -.417],
  ].map(([x, y]) => V(x, y));
  const outside = [V(-.38, -.477), V(-.351, .175)];
  for (let i = 0; i <= 18; i++) {
    const t = Math.PI * i / 18;
    outside.push(V(-.317 * Math.cos(t), .185 + .317 * Math.sin(t)));
  }
  outside.push(V(.351, .175), V(.38, -.477));
  const inside = face.getPoints(22);
  for (const site of sites) {
    let block = outside, label = inside;
    for (const other of sites) if (site !== other) {
      block = clip(block, site, other);
      label = clip(label, site, other);
    }
    const anchor = new THREE.Vector3(site.x, site.y, -.02);
    const direction = new THREE.Vector3(site.x, site.y, 0).normalize();
    const speed = direction.multiplyScalar(.56 + .98 * random());
    speed.z = -1.2 - .8 * random();
    const axis = new THREE.Vector3(random() - .5, random() - .5, random() - .5).normalize();
    const hull = block.map(p => V(p.x - site.x, p.y - site.y));
    pieces.push({ anchor, hull, speed, axis, spin: 3 + 6 * random(), fade: .2 * random(), q: new THREE.Quaternion(), pos: new THREE.Vector3(), scale: 1 });

    const slab = new THREE.ExtrudeGeometry(new THREE.Shape(block), {
      depth: .126, bevelThickness: .006, bevelSize: .003, bevelSegments: 1,
    }).translate(0, 0, -.067);
    granite.push(slab);
    const plate = new THREE.ShapeGeometry(new THREE.Shape(label)).translate(0, 0, -.074);
    const { position, uv } = plate.attributes;
    for (let i = 0; i < position.count; i++) uv.setXY(i, .5 - position.getX(i) / .64, .5 + (position.getY(i) - .045) / .83);
    const ix = plate.index.array;
    for (let i = 0; i < ix.length; i += 3) [ix[i], ix[i + 1]] = [ix[i + 1], ix[i]];
    plate.computeVertexNormals();
    print.push(plate);

    // Clip the lit fractures to internal edges. Illuminate from the middle
    // outward, first a hairline and then its green penumbra.
    let p = block.at(-1);
    for (const q of block) {
      const length = p.distanceTo(q);
      const mid = p.clone().lerp(q, .5);
      const shared = sites.some(b => b !== site && b.x < site.x && Math.abs(mid.distanceToSquared(site) - mid.distanceToSquared(b)) < 1e-6);
      if (shared && length > .01) {
        const side = V(q.y - p.y, p.x - q.x).normalize();
        const steps = Math.ceil(length / .022);
        for (let i = 0; i < steps; i++) {
          const a = p.clone().lerp(q, i / steps), b = p.clone().lerp(q, (i + 1) / steps);
          seams.push({ a, b, side, distance: a.length() + .03 * random() });
        }
      }
      p = q;
    }
  }
  const lines = [], colors = [];
  seams.sort((a, b) => a.distance - b.distance);
  for (const { a, b, side } of seams) {
    for (const width of [.004, .017]) {
      const k = width > .01 ? .18 : 1;
      for (const [at, sign] of [[a, -1], [a, 1], [b, 1], [a, -1], [b, 1], [b, -1]]) {
        const rim = Math.abs(at.x) > .283 || at.y < -.35 || at.y > .13 && Math.hypot(at.x, at.y - .17) > .245;
        lines.push(at.x + side.x * sign * width, at.y + side.y * sign * width, rim ? -.116 : -.079);
        colors.push(k * .9, k * 4.2, k * 1.53);
      }
    }
  }
  const cracks = new THREE.BufferGeometry();
  cracks.setAttribute('position', new THREE.Float32BufferAttribute(lines, 3));
  cracks.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  const glow = new THREE.Mesh(cracks, new THREE.MeshBasicMaterial({
    blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, vertexColors: true, side: THREE.DoubleSide,
  }));
  glow.renderOrder = 2;
  glow.frustumCulled = false;
  const shell = stream(granite, stone.clone()), letters = stream(print, ink);
  shell.mesh.material.emissive.set('#7dffb9');
  burst.add(glow, shell.mesh, letters.mesh);
  const launch = new THREE.Matrix4(), up = new THREE.Vector3(), normal = new THREE.Vector3(), inverse = new THREE.Quaternion();
  let fired = false, floor = 0;
  return {
    warm(draw) {
      root.add(burst);
      try { draw(); } finally { root.remove(burst); }
    },
    update(t) {
      if (t < 0 || t >= FINISH) { burst.removeFromParent(); return; }
      if (!burst.parent) root.add(burst);
      // Before release the cracks follow Pip's breathing. Freeze the frame
      // of reference at the break so his later movement cannot drag the debris.
      if (!fired) {
        tomb.updateWorldMatrix(true, false);
        launch.copy(tomb.matrixWorld);
        if (t >= FRACTURE_TIME) {
          fired = true;
          up.setFromMatrixPosition(launch);
          floor = (.02 - (up.length() - R)) / root.scale.x;
          up.transformDirection(burst.matrix.copy(launch).invert());
        }
      } else root.updateWorldMatrix(true, false);
      burst.matrix.copy(root.matrixWorld).invert().multiply(launch);
      burst.matrixWorldNeedsUpdate = true;
      const age = t - FRACTURE_TIME;
      shell.mesh.visible = letters.mesh.visible = age >= 0;
      glow.visible = age < .1;
      glow.material.opacity = smoothstep(t, 0, .23) * (1 - smoothstep(age, 0, .1));
      cracks.setDrawRange(0, 12 * Math.ceil(seams.length * smoothstep(t, 0, .46)));
      if (age < 0) return;
      shell.mesh.material.emissiveIntensity = .13 + 2.6 * Math.exp(-10 * age);
      for (const piece of pieces) {
        const { speed, anchor, pos, axis } = piece;
        piece.scale = 1 - smoothstep(age, .54 + piece.fade, 1 + piece.fade);
        pos.copy(anchor).addScaledVector(speed, age).addScaledVector(up, age * (1.2 - 5.4 * age));
        // Each spinning chip makes contact at its own lowest corner.
        piece.q.setFromAxisAngle(axis, age * piece.spin);
        normal.copy(up).applyQuaternion(inverse.copy(piece.q).invert());
        let low = 0;
        for (const p of piece.hull) low = Math.min(low, p.dot(normal));
        low += Math.min(-.053 * normal.z, .085 * normal.z);
        const penetration = floor - pos.dot(up) - low * piece.scale;
        if (penetration > 0) pos.addScaledVector(up, penetration + .075 * Math.sin(Math.min(Math.PI, penetration * 4)));
      }
      shell.move(pieces);
      letters.move(pieces);
    },
  };
}
