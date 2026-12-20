// Objects used only in the last scene. Local +Y points away from the heart,
// +Z looks back along Pip's approach. All distances are in metres.
import * as THREE from 'three';
import { leafGeometry, leafMaps } from './leaf.js';
import { R } from './sphere.js';

const { smoothstep: ease, lerp } = THREE.MathUtils;
const TURN = 2 * Math.PI;
const G = 9.81, RADIUS = .073, RIM = .655, REST = .13 + RADIUS;
const release = .55, dragTime = 1.7;
const contact = Math.sqrt(release * release + 2 * G * (.95 - REST));
const fall = (release + contact) / G, hop = 2 * .37 * contact / G, skip = .4 * hop;
const run = fall + .72 * hop + .55 * skip;
const duration = fall + hop + skip + dragTime;
export const impacts = [fall, fall + hop, fall + hop + skip].map(t => t / duration);

// Sample analytical motion from the film clock so dropped frames cannot
// change the landing, the number of bounces or the final planting point.
export function seedFlight(from, progress, out) {
  const t = THREE.MathUtils.clamp(progress, 0, 1) * duration;
  const speed = (from - RIM) / (run + .45 * dragTime / 2);
  let air, height, roll = 0;
  if (t < fall) {
    height = .95 + release * t - G * t * t / 2;
    air = t;
  } else if (t < fall + hop) {
    const u = t - fall;
    height = REST + G * u * (hop - u) / 2;
    air = fall + .72 * u;
  } else if (t < fall + hop + skip) {
    const u = t - fall - hop;
    height = REST + G * u * (skip - u) / 2;
    air = fall + .72 * hop + .55 * u;
  } else {
    const u = (t - fall - hop - skip) / dragTime;
    roll = speed * .45 * dragTime * (u - .5 * u * u);
    air = run;
    height = REST;
  }
  const travel = speed * air + roll, x = from - travel;
  // The two raised metal hoops in the soil lift the seed as it rolls across.
  const ridge = (r, halfWidth) => 1 - ease(Math.abs(x - r), 0, halfWidth);
  const contactY = REST + .055 * ridge(.95, .135) + .035 * ridge(1.6, .12);
  out.x = x;
  out.y = Math.max(height, contactY);
  out.z = .038 * (travel / (from - RIM)) ** 2;
  out.spin = (.55 * speed * air + roll) / RADIUS;
  out.loose = ease(t, 0, .29);
  return out;
}

// The twelve proofs gather in the seed, then rise through its two leaves.
// Reuse the actual vein maps on Pip's leaves. The sprout stays at the foot
// of the monument when control returns to the player.
export function createBloom() {
  const root = new THREE.Group();
  const shoot = new THREE.Group();
  const stem = new THREE.Mesh(
    new THREE.CylinderGeometry(.043, .065, .74, 12).translate(0, .37, 0),
    new THREE.MeshStandardMaterial({ color: '#87cb53', emissive: '#427425', roughness: .55 })
  );
  const blade = leafGeometry(.95, .26, 22, 12);
  const leaf = new THREE.MeshStandardMaterial({ ...leafMaps(), bumpScale: .025, roughness: .45, emissive: '#155928' });
  const leaves = [new THREE.Mesh(blade, leaf), new THREE.Mesh(blade, leaf)];
  shoot.add(stem, ...leaves); shoot.visible = false;
  const sparks = new THREE.InstancedMesh(
    new THREE.OctahedronGeometry(1, 0),
    new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }),
    12
  );
  sparks.frustumCulled = false;
  sparks.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  for (let i = 0; i < 12; i++) sparks.setColorAt(i, new THREE.Color(i % 3 ? '#adffc2' : '#ffe591').multiplyScalar(1.8));
  const slot = new THREE.Object3D();
  root.name = 'First sprout'; root.add(shoot, sparks); root.visible = false;
  function update(time, raise) {
    root.visible = time > -2.4;
    if (!root.visible) return;
    const grow = ease(time, .05, 1.55);
    shoot.visible = grow > .001;
    if (shoot.visible) {
      const rebound = Math.sin(10 * time) * Math.exp(-2 * Math.max(0, time - 1.45));
      const height = grow * (1 + .08 * rebound + .26 * raise);
      stem.scale.y = height;
      for (let i = 0; i < leaves.length; i++) {
        const l = leaves[i], open = ease(time, .48 + i * .09, 1.6 + i * .07);
        l.position.y = .71 * height;
        l.rotation.set(-.18, i ? Math.PI : 0, 1.48 - 1.18 * open + .13 * rebound - .17 * raise, 'YXZ');
        l.scale.setScalar(grow * (.18 + .82 * open) * (1 + .6 * raise));
      }
    }
    sparks.visible = time < 4.6;
    if (!sparks.visible) return;
    const gather = ease(time, -2.1, .12), ascend = ease(time, .2, 3.8);
    const spin = gather * 1.5 + ascend * 6;
    sparks.material.opacity = ease(time, -2.4, -1.65) * (1 - ease(time, 3.1, 4.6));
    for (let i = 0; i < 12; i++) {
      const angle = TURN * i / 12 + spin;
      const r = lerp(1.52, .08, gather) + ascend * (i % 2 ? 2.8 : 1.65);
      const y = .026 + .24 * Math.sin(gather * Math.PI) + ascend * (7 + i % 5);
      const size = .023 + .009 * Math.sin(time * 7 + i) + .034 * ascend;
      slot.position.set(Math.cos(angle) * r, y, Math.sin(angle) * r);
      slot.rotation.set(0, angle, .2 * Math.sin(angle));
      slot.scale.set(size, size * (1.45 + 2.2 * ascend), size);
      slot.updateMatrix(); sparks.setMatrixAt(i, slot.matrix);
    }
    sparks.instanceMatrix.needsUpdate = true;
  }
  return { root, update };
}

// A latitude circle, centred on the grove rather than the planet's axis.
// Its rim stays just clear of the hills even on the far side of the world.
export function pulseRing() {
  const geometry = new THREE.RingGeometry(.972, 1, 128, 4).rotateX(-Math.PI / 2);
  const p = geometry.attributes.position, c = [];
  for (let i = 0; i < p.count; i++) {
    const w = [0, .17, .45, 1, 0][Math.floor(i / 129)];
    c.push(.6 * w, 1.6 * w, .85 * w);
  }
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
  const ring = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ vertexColors: true, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false }));
  ring.visible = false;
  return ring;
}

export function setWave(ring, distance, alpha) {
  ring.visible = distance > 0 && distance < Math.PI * R && alpha > .001;
  if (!ring.visible) return;
  const theta = distance / R, radius = R + .24 + 1.44 * ease(distance, 4.8, 15);
  ring.scale.setScalar(radius * Math.sin(theta));
  ring.position.y = radius * Math.cos(theta) - R;
  ring.material.opacity = alpha;
}

// Several short cylinders per rope give a readable silhouette even at
// reduced resolution. Both ends follow their anchors, with gravity in between.
export function makeRopes(count) {
  const sections = 5;
  const ropes = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(.019, .019, 1, 5, 1, true),
    new THREE.MeshStandardMaterial({ color: '#f9df8f', roughness: .84 }), sections * count
  );
  ropes.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  ropes.frustumCulled = false; ropes.visible = false;
  const hand = new THREE.Vector3(), anchor = new THREE.Vector3(), right = new THREE.Vector3();
  const start = new THREE.Vector3(), end = new THREE.Vector3(), axis = new THREE.Vector3();
  const vertical = new THREE.Vector3(0, 1, 0), joint = new THREE.Object3D();
  function attach(haulers, logo, up, slack) {
    if (!ropes.visible) return;
    ropes.count = 0;
    for (const e of haulers) {
      const bones = e.zombie.bones;
      bones.handL.getWorldPosition(hand);
      bones.handR.getWorldPosition(right);
      hand.lerp(right, .5);
      anchor.set(0, 7.48, 0); logo.localToWorld(anchor);
      start.copy(anchor);
      for (let j = 1; j <= sections; j++) {
        const u = j / sections;
        end.lerpVectors(anchor, hand, u).addScaledVector(up, -4 * slack * u * (1 - u));
        joint.position.lerpVectors(start, end, .5);
        axis.subVectors(end, start);
        joint.scale.y = axis.length() + .004;
        joint.quaternion.setFromUnitVectors(vertical, axis.normalize());
        joint.updateMatrix();
        ropes.setMatrixAt(ropes.count++, joint.matrix);
        start.copy(end);
      }
    }
    ropes.instanceMatrix.needsUpdate = true;
  }
  return { ropes, attach };
}
