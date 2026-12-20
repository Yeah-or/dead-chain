// Objects used only in the last scene. Local +Y points away from the heart,
// +Z looks back along Pip's approach. All distances are in metres.
import * as THREE from 'three';
import { leafGeometry, leafMaps } from './leaf.js';
import { R } from './sphere.js';

const { smoothstep: ease, lerp } = THREE.MathUtils;
const TURN = 2 * Math.PI;
const G = 9.81, RADIUS = .073, REST = .13 + RADIUS;
export const DROP_HEIGHT = 1.52;
const release = .6, dragTime = 1.45;
const contact = Math.sqrt(release * release + 2 * G * (DROP_HEIGHT - REST));
const fall = (release + contact) / G, hop = 2 * .37 * contact / G, skip = .4 * hop;
const run = fall + .72 * hop + .55 * skip;
const duration = fall + hop + skip + dragTime;
export const impacts = [fall, fall + hop, fall + hop + skip].map(t => t / duration);

// Sample analytical motion from the film clock so dropped frames cannot
// change the landing, the number of bounces or the final planting point.
export function seedFlight(from, progress, out) {
  const t = THREE.MathUtils.clamp(progress, 0, 1) * duration;
  // The light draws it through the final ring. Retain forward speed after
  // the little skips, even over the last half-metre of soil.
  const speed = from / (run + .45 * dragTime);
  let air, height, roll = 0;
  if (t < fall) {
    height = DROP_HEIGHT + release * t - G * t * t / 2;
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
    // Mild drag yields to attraction at the centre. The zero-integral
    // sine keeps both the velocity at contact and the end point exact.
    roll = speed * .45 * dragTime * (u + .36 * (Math.cos(TURN * u) - 1) / TURN);
    air = run;
    height = REST;
  }
  const travel = speed * air + roll, x = Math.max(0, from - travel);
  // The two raised metal hoops in the soil lift the seed as it rolls across.
  const ridge = (r, halfWidth) => 1 - ease(Math.abs(x - r), 0, halfWidth);
  const contactY = REST + .055 * ridge(.95, .135) + .035 * ridge(1.6, .12);
  out.x = x;
  out.y = Math.max(height, contactY) + .02 * (1 - ease(x, .53, .65)) - .17 * (1 - ease(x, 0, .125));
  out.z = .075 * Math.sin(Math.PI * travel / from);
  out.spin = (.55 * speed * air + roll) / RADIUS;
  out.loose = ease(t, 0, .29);
  return out;
}

// The largest sprouts around the clearing are 14 m tall. The crown of the
// first sprout rises well above them, on a stem Pip can walk around.
export const SPROUT_HEIGHT = 42, SPROUT_RADIUS = .59;
export const FORK = 32;

// Keep the base centred inside its collision radius. Further up, the stem
// sways back towards the beam. Its ribs twist slightly along the length.
function stalk() {
  const geometry = new THREE.CylinderGeometry(1, 1, 1, 48, 52);
  const p = geometry.attributes.position, tint = new Float32Array(3 * p.count);
  const base = new THREE.Color('#167645'), tip = new THREE.Color('#bcf957'), colour = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const y = 1.03 * (p.getY(i) + .5) - .03, u = Math.max(0, y);
    const x = p.getX(i), z = p.getZ(i), a = Math.atan2(z, x) + u * 1.3;
    const rib = (.5 + .5 * Math.sin(8 * a)) ** 3;
    const radius = SPROUT_RADIUS * (1 - .24 * ease(u, 0, .04) + .42 * ease(u, .05, .28) -
      .32 * ease(u, .32, .9) + .26 * u ** 22) * (.91 + .09 * rib);
    const sway = Math.sin(u * TURN) * Math.sin(u * Math.PI) * ease(u, .05, .4);
    p.setXYZ(i, x * radius + sway, y, z * radius - sway * .38);
    colour.copy(base).lerp(tip, .07 + .78 * u + .14 * rib).multiplyScalar(.93 + .07 * Math.cos(16 * a + u));
    colour.toArray(tint, i * 3);
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(tint, 3));
  geometry.computeVertexNormals();
  return geometry;
}

// The normal veil hides scenery as cells are retired at 50–60 m. This
// permanent landmark is nearly that tall on its own. Keep the world's
// distance and altitude falloff, but let the crown clear the local mist.
export function crownMist(shader) {
  const fog = THREE.ShaderChunk.fog_fragment.replace('length(vFogView)', '(.45 * length(vFogView))');
  shader.fragmentShader = shader.fragmentShader.replace('#include <fog_fragment>', fog);
}

// Two beats, one plant. Germination is visible at Pip's feet before the
// burst. The same pair of leaves then folds for the ascent and unfurls.
export function createBloom() {
  const root = new THREE.Group();
  const shoot = new THREE.Group();
  const stem = new THREE.Mesh(stalk(), new THREE.MeshStandardMaterial({
    vertexColors: true, emissive: '#3e952b', roughness: .53,
  }));
  const blade = leafGeometry(1, .28, 52, 28), maps = leafMaps();
  const leaf = new THREE.MeshStandardMaterial({
    ...maps, bumpScale: .025, roughness: .45, emissive: '#faffac', emissiveMap: maps.map,
  });
  stem.material.onBeforeCompile = leaf.onBeforeCompile = crownMist;
  const leaves = [new THREE.Mesh(blade, leaf), new THREE.Mesh(blade, leaf)];
  shoot.add(stem, ...leaves); shoot.visible = false;
  // The twelve proofs wind up the shoot. Give each a trail only for the
  // eruption. All the motes share one draw, with no simulation after it.
  const trails = 4;
  const sparks = new THREE.InstancedMesh(
    new THREE.OctahedronGeometry(1, 0),
    new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }),
    12 * (trails + 1)
  );
  sparks.frustumCulled = false;
  sparks.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  for (let i = 0; i < sparks.count; i++) sparks.setColorAt(i, new THREE.Color(i % 3 ? '#adffc2' : '#ffe591').multiplyScalar(1.8));
  const slot = new THREE.Object3D();
  root.name = 'First sprout'; root.add(shoot, sparks); root.visible = false;
  function update(time, raise) {
    root.visible = time > -2.4;
    if (!root.visible) return;
    const grow = ease(time, .04, .94);
    shoot.visible = grow > .001;
    if (shoot.visible) {
      const height = grow * lerp(.71, FORK, raise), girth = grow * lerp(.1, 1, raise);
      const flare = 1 - ease(time, 5.8, 10);
      stem.scale.set(girth, height, girth);
      stem.material.emissiveIntensity = .18 + .78 * flare;
      leaf.emissiveIntensity = .23 + (.7 + .7 * raise) * flare;
      for (let i = 0; i < leaves.length; i++) {
        const l = leaves[i], open = ease(time, .15 + i * .05, .92 + i * .08);
        const fold = ease(raise, 0, .16) * (1 - ease(raise, .24 + i * .07, .9 + i * .06));
        const extent = grow * (.24 + .76 * open) * lerp(.77, i ? 16.1 : 17.8, raise * (1 - .42 * fold));
        const sway = .013 * Math.sin(time * 2.24 + i) + .038 * Math.sin(time * 8 + i) * flare;
        l.position.y = height - .24 * girth;
        l.rotation.set(-.21, .64 + i * Math.PI, lerp(1.39, i ? .31 : .47, open) + .78 * fold + sway, 'YXZ');
        l.scale.set(extent, extent * (1 - .67 * fold), extent);
      }
    }
    sparks.visible = time < 8;
    if (!sparks.visible) return;
    const gather = ease(time, -2.1, .12), rise = ease(time, .12, 1.85), scatter = ease(time, 5.6, 8);
    const spin = gather * 1.5 + rise * 2 + scatter * .4;
    sparks.material.opacity = ease(time, -2.4, -1.65) * (1 - scatter);
    sparks.count = raise > 0 ? 12 * (trails + 1) : 12;
    for (let i = 0; i < sparks.count; i++) {
      const trail = Math.floor(i / 12), k = i % 12;
      const t = raise * (1 - .026 * trail), angle = TURN * k / 12 + spin + t * 4.8;
      const r = lerp(1.52, .08, gather) + rise * .79 + 3 * t + ease(t, .36, 1) * (6 + k % 4 * 2) + scatter * 5;
      const y = .026 + .24 * Math.sin(gather * Math.PI) + rise * (.42 + k % 5 * .13) + t * (SPROUT_HEIGHT - 9 + k % 5 * 2.8) + scatter * 3;
      const size = (.023 + .009 * Math.sin(time * 7 + k) + .14 * t) * (trail ? (1 - trail * .19) * ease(t, 0, .16) * (1 - scatter) : 1);
      slot.position.set(Math.cos(angle) * r, y, Math.sin(angle) * r);
      slot.rotation.set(0, -angle, -.58 * t);
      slot.scale.set(size, size * (1.45 + 2.2 * t), size);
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
