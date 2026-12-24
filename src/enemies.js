// Orders on the chain raise zombies at a measured pace. Anybody may
// come for it; how much money it is decides how big he is, see TIERS. The bigger the order, the bigger,
// faster and more tireless he is. They find their way round walls, change their
// minds about how to come at Pip, and each kind has tricks of its own:
//   Nonja, Premier Ninjas   swords; Nonja also clears walls the way Pip does
//   Kira                    drops on him from above
// All of them climb, slowly: a wall holds a man up far longer than it does Pip.
//   Ninja                   faster than Pip, but can't take a corner
//   Benny                   now and then, a gun that fires money
//   XIII                    feints to one side, then comes straight
// Each pursuer belongs to one order. Give one the slip for long enough and
// its place can go to a new arrival.
import * as THREE from 'three';
import { R, height, surfacePoint, flatten, walk, signedAngle } from './sphere.js';
import { createZombie, swordsman, wardrobe, enamel, OUT, NEAR, MIDDLE, FAR } from './zombie.js';
import { benny } from './benny.js';
import { nonja } from './nonja.js';
import { ninjacat } from './ninjacat.js';
import { xiii } from './xiii.js';
import { createBeast, BONES as BEAST_BONES, LEAP } from './beast.js';
import { ninja } from './ninja.js';
import { kira } from './kira.js';
import { anonRed, anonDenim, anonBeanie, king, santa } from './anons.js';
import { blockPale, blockKing, blockCross, blockSkull } from './blocks.js';
import { createProps } from './props.js';
import { createWeapons } from './weapons.js';
import { CLIMB as ANYWHERE } from './places.js';
import { malletSwing, actFor, strokeAt } from './fates.js';
import { uniforms, HOLES } from './materials.js';
import { pitGeometry, pitMaterials } from './pit.js';
import { createPacing, MAX_ACTIVE, packLimit } from './pacing.js';
import { createSeedRun } from './seed-run.js';
import { coarsen } from './shapes.js';
import { blockDepth } from './skin-cache.js';
import { crowdDepth, packInfluences, prepareSkin, batchCrowd } from './crowd.js';

const { lerp, clamp, smoothstep } = THREE.MathUtils;
const POOL = HOLES;
const CLIMB = 2.05, DESCENT = 1.9;
const STEADY = 9.7; // what the fast ones settle down to in the long run, a little slower than Pip

const power = (usd) => Math.log10(Math.max(1, usd)); // $1 → 0, $1,000 → 3
// Getting out is hard work, a little less so for the big ones
const haste = (usd) => 1 + 0.12 * Math.min(4, power(usd));
const speedOf = (usd, distance, who) => (who === 'ninja' ? 10.6 + Math.min(1.5, 0.35 * power(usd)) * clamp(distance / 400, 0.2, 1) : Math.min(11.2, (4 + 2 * power(usd)) * lerp(0.74, 1, clamp(distance / 350, 0, 1)) + Math.min(2.4, distance / 450)));
const G = 27, STRIKE = 0.74; // gravity, as for Pip; how long a stroke of the sword takes
const PETS = { kira: 1, ninja: 1 }, HOPS = { kira: 1, ninja: 1, nonja: 1, ninjacat: 1 }; // who goes on four legs, and who clears a low thing in one jump
// Everybody gets up a wall in the end, hand over hand. Metres a second, and how long he stands in front of it first
const scaleOf = (who) => (PETS[who] ? [1.7, 0.4] : who === 'nonja' || who === 'ninjacat' ? [1.3, 0.6] : [0.85, 0.9]); // they come up after him, but it is slow work
const BEASTS = { ninja, kira };
// Who comes for how many dollars. A name that is itself a key here stands for one of that group
const CAST = {
  all: ['benny', 'benny', 'nonja', 'nonja', 'anon', 'anon', 'anon', 'block', 'block', 'block', 'xiii', 'xiii', 'pet', 'santa', 'ninjacat', 'ninjacat'], pet: ['kira', 'ninja'],
  anon: ['anonRed', 'anonDenim', 'anonBeanie', 'king'], block: ['blockPale', 'blockKing', 'blockCross', 'blockSkull'], dread: ['blockSkull', 'king', 'anonRed'],
};
// size: the smallest and the biggest of them. One is two metres for a man, and half of that for a dog
export const TIERS = [
  { from: 0, who: 'all', size: [1, 1.6] }, { from: 50, who: 'all', size: [2, 2.2] }, { from: 100, who: 'all', size: [2.2, 2.45] },
  { from: 300, who: 'all', size: [2.5, 2.85] }, { from: 1000, who: 'all', size: [3.2, 3.8] }, { from: 5000, who: 'dread', size: [4.4, 5.4] },
];
const KEEPS = 3; // original pursuit rule used by the 20-zombie showcase
const SMALL = 5; // dollars: an order under this is not worth a grave
export const tierOf = (usd) => TIERS.findLastIndex((t) => usd >= t.from);
export function sizeOf(usd, who) {
  const i = tierOf(usd), { from, size: [a, b] } = TIERS[i], to = TIERS[i + 1]?.from || 50000;
  if (PETS[who]) return (who === 'kira' ? 0.68 : 0.78) + 0.04 * Math.min(4, power(usd));
  if (who === 'ninjacat') return 0.92 + 0.08 * Math.min(4, power(usd)); // a cat on his hind legs: up to Pip's leaves, never a giant // the cat and the dog never stand taller than Pip
  return lerp(a, b, clamp(power(usd / Math.max(from, 0.5)) / power(to / Math.max(from, 0.5)), 0, 1));
}
// Everybody gets a turn before anybody comes twice
const bags = {};
const draw = (from) => {
  if (!bags[from]?.length) bags[from] = [...CAST[from]].sort(() => Math.random() - 0.5);
  const who = bags[from].pop();
  if (who === 'pet' && Math.random() < 0.5) return draw(from); // the cat and the dog are a rare sight
  return CAST[who] && who !== from ? draw(who) : who;
};
// What each of them says when the others groan, and how high
const VOICE = { ninja: { groan: 'bark', strain: 'growl' }, kira: { groan: 'meow', strain: 'hiss' }, ninjacat: { groan: 'meow', strain: 'hiss' } }, PITCH = { nonja: 1.16, xiii: 0.9, ninjacat: 0.82 };
export const dollars = (usd) => (usd < 10 ? '$' + usd.toFixed(2) : '$' + Math.round(usd).toLocaleString('en-US'));

// A low ring of splinters with a dark hole in the middle, for trees
function holeGeometry() {
  const g = new THREE.TorusGeometry(0.66, 0.25, 10, 72).rotateX(-Math.PI / 2), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x), rr = Math.hypot(x, z);
    const n = 1 + 0.07 * Math.sin(a * 5 + 1) + 0.04 * Math.sin(a * 11) + 0.025 * Math.sin(a * 23 + rr * 30);
    // Worn down at the front, where he hauls himself over the edge
    const worn = 1 - 0.62 * smoothstep(Math.sin(a), 0.2, 0.9);
    const crumbs = 0.028 * Math.sin(a * 17 + rr * 24) * Math.sin(a * 9 - rr * 38);
    p.setXYZ(i, x * n, y > 0 ? (y * (0.5 + 0.22 * Math.sin(a * 7) ** 2) + crumbs) * worn : y, z * n);
  }
  g.computeVertexNormals();
  return g;
}

export function createEnemies(scene, world, { onCatch, onDodge, onPerfect, onPaid, onSlip, onDread, onFoot, onStomp, camera, sound, shadowLayer = null }) {
  const crowd = [];
  const bySizeOnScreen = (a, b) => a.priority - b.priority;
  let frameIndex = 0;
  const { places } = world, eye = camera.position, weapons = createWeapons(scene);
  const soil = new THREE.MeshStandardMaterial({ color: '#5a4a44', roughness: 1 });
  const pitch = new THREE.MeshBasicMaterial({ color: '#04050f' });
  const pits = [5, 23].map((seed) => [pitGeometry(seed, false), pitGeometry(seed)]); // two kinds, each from afar and up close
  for (const g of pits.flat()) g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, -0.6, 0), 2.2);
  const ring = holeGeometry(), disc = new THREE.CircleGeometry(0.62, 26).rotateX(-Math.PI / 2);

  const clothes = wardrobe({ benny, nonja, ninjacat, xiii, anonRed, anonDenim, anonBeanie, king, santa, blockPale, blockKing, blockCross, blockSkull }), furs = wardrobe(BEASTS, BEAST_BONES);
  const well = wardrobe({ benny, nonja, ninjacat, xiii, anonRed, anonDenim, anonBeanie, king, santa }, undefined, true), tame = wardrobe(BEASTS, BEAST_BONES, true); // the same people, and their pets, as they are once the planet is alive again
  // A last resort for small figures in a crowd. Build once at load, sharing
  // the same skin, rig, shader and colours. Keep different materials apart,
  // in particular the points of light that pick out faces in the distance.
  const distant = {};
  for (const [who, levels] of Object.entries({ ...clothes, ...furs })) {
    const far = levels[FAR];
    far.setAttribute('aPart', far.attributes.kind);
    distant[who] = coarsen(far, who.startsWith('block') ? 0.066 : 0.088);
    far.deleteAttribute('aPart');
    distant[who].deleteAttribute('aPart');
  }
  for (const bank of [clothes, furs, well, tame])
    for (const levels of Object.values(bank)) for (const g of levels) packInfluences(g);
  for (const g of Object.values(distant)) packInfluences(g);
  // The four voxel models have distinct colours and normals on every
  // face, but can share the exact same skinned corner for the shadow.
  const depthShapes = new Map();
  if (shadowLayer !== null) for (const [who, levels] of Object.entries(clothes)) {
    if (who.startsWith('block')) for (const g of levels) depthShapes.set(g, blockDepth(g));
  }
  const props = createProps(scene);
  const skinDepth = crowdDepth();
  // Layer 1 belongs to the moon's shadow camera only. Its silhouette reuses
  // the very same bones, transforms and geometry bank as the colour pass.
  // No extra pose evaluation, animation state or cloned geometry.
  function shadowFor(actor) {
    const body = actor.mesh;
    const shape = new THREE.SkinnedMesh(body.geometry, body.material);
    shape.bind(body.skeleton, body.bindMatrix);
    shape.boundingSphere = body.boundingSphere;
    shape.customDepthMaterial = body.customDepthMaterial;
    // This child never has an offset from the body. Read its transforms
    // directly instead of computing the same inverse for every shadow.
    shape.matrixAutoUpdate = shape.matrixWorldAutoUpdate = false;
    shape.matrixWorld = body.matrixWorld;
    shape.bindMatrixInverse = body.bindMatrixInverse;
    shape.updateMatrixWorld = THREE.Object3D.prototype.updateMatrixWorld;
    shape.layers.set(shadowLayer);
    shape.visible = false; shape.castShadow = true;
    body.add(shape);
    actor.silhouette = shape;
  }
  const pool = Array.from({ length: POOL }, (_, n) => {
    const zombie = createZombie(clothes, well), beast = createBeast(furs, tame), hole = new THREE.Group();
    prepareSkin(zombie.mesh, skinDepth, enamel);
    prepareSkin(beast.mesh, skinDepth);
    if (shadowLayer !== null) { shadowFor(zombie); shadowFor(beast); }
    const rim = new THREE.Mesh(ring, soil), dark = new THREE.Mesh(disc, pitch);
    rim.receiveShadow = rim.castShadow = true; dark.position.y = 0.05;
    hole.add(rim, dark);
    const mats = pitMaterials(), pit = new THREE.Mesh(pits[n % 2][0], mats.soil);
    pit.customDepthMaterial = mats.shadow; pit.castShadow = pit.receiveShadow = true; pit.matrixAutoUpdate = false;
    return { n, shoulder: new THREE.Vector3(), zombie, man: zombie, beast, hole, pit, open: mats.own, lie: new THREE.Matrix4(), tree: null, plan: null, cool: 0, who: 'benny', mode: 'off', t: 0, up: new THREE.Vector3(), heading: new THREE.Vector3(), exit: new THREE.Vector3(), face: new THREE.Vector3(), order: null, size: 1, speed: 9, life: 0, grow: 0, alt: 0, vy: 0, ground: true, tilt: 0, scaling: null, mantle: 0, fly: 0, slash: 0, fire: 0, wall: new THREE.Vector3(), blocked: false };
  });
  // Invisible children still walk their entire bone hierarchy in updateMatrixWorld.
  // Keep unused bodies allocated, but detached from the scene until the next order.
  const clear = (e) => {
    e.mode = 'off'; e.plan = e.tree = null;
    e.man.root.visible = e.beast.root.visible = e.hole.visible = e.pit.visible = false;
    for (const part of [e.man.root, e.beast.root, e.hole, e.pit]) part.removeFromParent();
  };
  pool.forEach(clear);

  // Flying clods of earth
  const CLODS = 320;
  const lump = new THREE.IcosahedronGeometry(0.045, 1), lp = lump.attributes.position;
  for (let i = 0; i < lp.count; i++) { const k = 0.8 + 0.35 * Math.sin(lp.getX(i) * 95 + 1) * Math.sin(lp.getY(i) * 80) * Math.cos(lp.getZ(i) * 90); lp.setXYZ(i, lp.getX(i) * k * 1.2, lp.getY(i) * k * 0.85, lp.getZ(i) * k); }
  lump.computeVertexNormals();
  const clods = new THREE.InstancedMesh(lump, new THREE.MeshStandardMaterial({ color: '#80654f', roughness: 1 }), CLODS);
  clods.frustumCulled = false; clods.castShadow = true;
  const bits = Array.from({ length: CLODS }, () => ({ life: 0, p: new THREE.Vector3(), v: new THREE.Vector3(), s: 1 }));
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), one = new THREE.Vector3(), axis = new THREE.Vector3(0.5, 0.7, 0.3).normalize();
  clods.count = 0; clods.visible = false;
  clods.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  scene.add(clods);
  const scatter = new THREE.Vector3();
  let bitAt = 0, debris = false;
  function dig(dir, n, force, from = null) {
    debris = true;
    for (let i = 0; i < n; i++) {
      const b = bits[bitAt++ % bits.length], out = scatter.randomDirection();
      flatten(out, dir);
      if (from) b.p.copy(from).addScaledVector(out, 0.15); else surfacePoint(dir, 0.15, b.p).addScaledVector(out, 0.3 + Math.random() * 0.3);
      b.v.copy(dir).multiplyScalar((2.5 + Math.random() * 4) * force).addScaledVector(out, (0.8 + Math.random() * 2) * force);
      b.life = 1.1; b.s = 0.3 + Math.random() ** 2 * 1.5;
    }
  }

  // Earth running off him as he comes up
  const bone = new THREE.Vector3();
  function shed(e, part, n, force = 0.25) {
    const b = e.zombie.bones?.[part];
    if (!b) return;
    b.getWorldPosition(bone);
    if (bone.length() > R + height(e.up) + 0.05) dig(e.up, n, force, bone);
  }
  // The ground under a hole is rarely level: lay the rim along the slope
  function lay(e) {
    const r = 0.8 * e.size, level = height(e.exit);
    side.crossVectors(e.exit, e.face);
    const slope = (d) => (height(walk(e.exit, d, r, next)) - height(walk(e.exit, tmp.copy(d).negate(), r, next))) / (2 * r);
    const f = e.face.clone().addScaledVector(e.exit, slope(e.face)).normalize(), x = side.clone().addScaledVector(e.exit, slope(side)).normalize();
    const y = new THREE.Vector3().crossVectors(f, x).normalize();
    x.crossVectors(y, f);
    e.lie.makeBasis(x, y, f).setPosition(e.exit.x * (R + level), e.exit.y * (R + level), e.exit.z * (R + level));
    e.mouth.setFromMatrixPosition(e.lie);
  }

  let hit = 0, nearest = 99, prey = null, hunting = false, near = 20, level = 0; // level: how many proofs of life this run
  const side = new THREE.Vector3(), aim = new THREE.Vector3(), push = new THREE.Vector3(), next = new THREE.Vector3(), tmp = new THREE.Vector3(), before = new THREE.Vector3(), right = new THREE.Vector3(), pos = new THREE.Vector3();
  // Sounds come from where he is; bigger ones are deeper and carry further
  const noise = (kind, e, gain = 1, rate = 1) => { surfacePoint(e.up, 0.5, spot); sound.play(VOICE[e.who]?.[kind] || kind, { at: spot, gain, rate: rate * (PITCH[e.who] || 1) * lerp(1.14, 0.7, clamp((e.size - 1) / 2.6, 0, 1)), reach: 7 + 4 * e.size }); };
  const spot = new THREE.Vector3(), body3 = new THREE.Vector3();
  const metres = (a, b) => a.distanceTo(b) * R;

  // Orders whose zombie has no body to rise in yet
  const pacing = createPacing(), frustum = new THREE.Frustum(), ball = new THREE.Sphere();
  const warmBatches = batchCrowd(scene, camera, frustum, pool, shadowLayer);
  const finish = createSeedRun(world, pool);
  const free = (dir) => pool.every((e) => e.mode === 'off' || metres(e.exit, dir) > 2.6);
  // Leave the opening sprint lane clear. In particular, do not dig a pit
  // immediately under the point Pip will reach as the climb ends.
  function clearEntry(dir, room) {
    if (prey.speed > 4 && level < 3) {
      side.crossVectors(prey.up, prey.heading);
      const shoulder = pacing.intro ? 8 : level === 0 ? 4 : 2;
      if (Math.abs(dir.dot(side)) * R < room + shoulder) return false;
    }
    if (!free(dir) || !places.open(dir, room)) return false;
    for (const wall of world.solids.near(dir)) {
      if (metres(wall.dir, dir) <= wall.r + room - .1) return false;
    }
    return true;
  }
  // Somewhere ahead of Pip: in front of a headstone if one is handy, otherwise
  // straight out of the ground.
  function findExit(pip, heading, room, tight) { // tight: all round him, and close
    const still = prey.speed < 2, close = tight ? 9 : still ? 19 : near, far = tight ? 17 : still ? 35 : 44, spread = tight ? 3.5 : still ? 1.5 : 1;
    let best = null, score = Infinity;
    if (tight?.isVector3) { // round a place, and not on top of him
      let dir;
      for (let i = 0; i < 24; i++) {
        flatten(tmp.copy(heading), tight).applyAxisAngle(tight, Math.random() * 6.2832);
        dir = walk(tight, tmp, 6 + Math.random() * 10);
        if (metres(dir, pip) > 8.5 && clearEntry(dir, room)) return dir;
      }
      return null;
    }
    if (Math.random() < 0.5) for (const g of world.tombs) {
      const d = metres(g.dir, pip);
      if (d < close || d > far) continue;
      flatten(tmp.copy(g.dir).sub(pip), pip);
      const a = Math.abs(signedAngle(heading, tmp, pip));
      if (a > 0.9 * spread || !clearEntry(g.dir, room)) continue;
      const s = Math.random();
      if (s < score) { score = s; best = g; }
    }
    if (best) return best.dir;
    let dir;
    for (let i = 0; i < 16; i++) {
      tmp.copy(heading).applyAxisAngle(pip, (Math.random() - 0.5) * 2 * ((still ? 1.35 : 1) + i * 0.03));
      dir = walk(pip, tmp, close + Math.random() * (far - close));
      if (clearEntry(dir, room)) return dir;
    }
    return null;
  }
  // Ninja comes out of a tree, if there is a good one ahead
  function findTree(pip, heading) {
    let best = null, score = Infinity;
    for (const t of world.trees) {
      const d = metres(t.dir, pip);
      if (d < 18 || d > 46) continue;
      flatten(tmp.copy(t.dir).sub(pip), pip);
      const a = Math.abs(signedAngle(heading, tmp, pip));
      if (a > (prey.speed < 2 ? 1.2 : 0.95) || !free(t.dir)) continue;
      flatten(tmp.copy(pip).sub(t.dir), t.dir);
      walk(t.dir, tmp, LEAP, next);
      if (!clearEntry(next, .6)) continue;
      const s = a + Math.random() * 0.6;
      if (s < score) { score = s; best = t; }
    }
    return best;
  }
  // The trunk as he sees it from where he stands
  function measure(e) {
    right.crossVectors(e.up, e.heading);
    const frame = new THREE.Matrix4().makeBasis(right, e.up, e.heading).setPosition(surfacePoint(e.up, 0, pos)).invert().multiply(e.tree.m), s = new THREE.Vector3().setFromMatrixColumn(e.tree.m, 1).length();
    const line = e.tree.trunk.map(({ p, r }) => ({ p: p.clone().applyMatrix4(frame), r: r * s }));
    const on = (y) => { let i = 0; while (i < line.length - 2 && y > line[i + 1].p.y) i++; const a = line[i], b = line[i + 1], t = clamp((y - a.p.y) / (b.p.y - a.p.y), 0, 1); return [lerp(a.p.x, b.p.x, t), lerp(a.p.z, b.p.z, t), lerp(a.r, b.r, t)]; };
    return { top: line.at(-1).p.y * 0.92, on };
  }
  // At the ordinary cap, rotate a distant pursuer instead of borrowing a slot
  // reserved for a set piece. Never replace anyone on screen, in mid-air or
  // near Pip, and give priority to recent, scripted and high-value threats.
  function spare(order, pip, rotate) {
    let pick = rotate ? null : pool.find((e) => e.mode === 'off'), best = -Infinity;
    if (pick) return pick;
    camera.updateMatrixWorld();
    frustum.setFromProjectionMatrix(m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    for (const e of pool) {
      if (e.mode !== 'run' || e.scaling !== null || !e.ground || e.fly > 0 || e.horde) continue;
      const d = metres(e.up, pip);
      if (rotate && order.seed) {
        // Move only runners Pip has left well behind. The zombie and its
        // old opening must both be out of shot before reusing this slot.
        if (d < 16 || (e.order.note && !e.order.seed && e.age < 12) ||
            (e.pit.visible && frustum.intersectsSphere(ball.set(e.mouth, 1.6 + e.size)))) continue;
      } else {
        if (d < (rotate ? 26 : 13) || (e.order.note && e.age < 12)) continue;
        if (rotate && (e.age < 5 || e.tier > tierOf(order.usd) && e.age < e.life)) continue;
      }
      if (frustum.intersectsSphere(ball.set(surfacePoint(e.up, e.alt + e.size, spot), e.size * 2.2 + 1.5))) continue;
      const score = d + Math.min(16, e.age * 0.5) - 8 * e.tier;
      if (score > best) { best = score; pick = e; }
    }
    return pick;
  }

  function rise(e, order, pip, heading, formation = null, flank = null, limitGiant = false) {
    const who = order.who || draw(TIERS[tierOf(order.usd)].who);
    const size = Math.min(limitGiant ? 2.45 : Infinity, sizeOf(order.usd, who));
    const tree = !formation && !flank && who === 'ninja' && size < 2.3 ? findTree(pip, heading) : null;
    const exit = formation || flank || tree?.dir || findExit(pip, heading, Math.max(1.2, 0.62 * size), order.tight);
    // A blocked spawn must not erase the runner we hoped to rotate out.
    if (!exit) return false;
    if (e.mode !== 'off') clear(e);
    e.opening = !formation && !flank && pacing.intro;
    e.approaching = false;
    e.zombie = BEASTS[who] ? e.beast : e.man;
    Object.assign(e, { order, tree, plan: null, cool: 2 + Math.random() * 3, mode: tree ? 'tree' : 'climb', t: 0, grow: 0, size, haste: haste(order.usd) / lerp(1, 1.5, clamp((size - 2.4) / 2.4, 0, 1)) });
    Object.assign(e, { way: ANYWHERE, jeer: 0, cut: false, faint: 0, tired: 0, place: -1, hops: !!HOPS[who], coil: 0, grip: 0, daze: 0, slow: 0, alt: 0, vy: 0, ground: true, tilt: 0, scaling: null, mantle: 0, fly: 0, slash: 0, fire: 0, act2: swordsman(who) ? 0 : 1 + Math.random() * 2, think: 0, style: 'direct', hand: Math.random() < 0.5 ? 1 : -1, surge: 1, look: 0, sees: true, path: null, blocked: false, dash: 0, rest: 0, perch: null, how: '', stall: 0 });
    e.up.copy(exit); e.exit.copy(exit);
    e.brace = e.rush = e.trip = e.tripWait = e.shove = e.shoved = e.scan = e.veer = e.now = 0;
    e.zombie.windup = e.zombie.stumble = e.zombie.shoulder = 0;
    flatten(e.heading.copy(pip).sub(exit), exit);
    e.face.copy(e.heading);
    e.who = who; e.zombie.wear(who); e.zombie.reset(); e.zombie.rig.scale.setScalar(e.size);
    e.hole.matrixAutoUpdate = false;
    e.mouth ??= new THREE.Vector3();
    e.animDebt = 0; e.inView = true; e.seen = 0; e.level = -1; e.distant = false;
    e.pitReady = false;
    scene.add(e.zombie.root, tree ? e.hole : e.pit);
    e.zombie.root.visible = true; e.hole.visible = !!tree; e.pit.visible = !tree;
    e.zombie.mirror = Math.random() < 0.5;
    if (!tree && formation !== pip) lay(e); // gallery and finale stand directly at their mark
    if (tree) e.zombie.trunk = measure(e);
    e.life = 18 + 4 * power(order.usd); e.lunge = 0; e.lost = 0;
    e.horde = !!formation; e.tier = tierOf(order.usd); e.age = 0;
    if (flank) {
      // Late arrivals get their feet under them before Pip passes. Keep
      // the warning burst and the complete climb, then a weapon grace.
      e.haste = CLIMB / (1.48 - .43 * finish.pressure + .1 * Math.random());
      e.act2 = Math.max(e.act2, 1.1);
    }
    if (formation) {
      // No 20 simultaneous burst sounds or a frame of particles in a preview.
      e.mode = 'run'; e.speed = speedOf(order.usd, 100, who); e.grow = 1;
      e.moan = 0.8 + e.n * 0.23; e.think = 1 + 0.12 * e.n;
      e.look = e.n * 0.005; e.still = false;
      return;
    }
    // The ground lights up where the order landed
    uniforms.uHits.value[hit++ % uniforms.uHits.value.length].set(exit.x, exit.y, exit.z, uniforms.uTime.value);
    if (tree) { const [x, z, r] = e.zombie.trunk.on(e.zombie.trunk.top); e.knot = surfacePoint(exit, e.zombie.trunk.top).addScaledVector(right, x).addScaledVector(e.heading, z + r * 0.92); dig(exit, 12, 0.7, e.knot); } else dig(exit, 5, 0.5);
    noise('dig', e);
    if (!limitGiant && e.tier === TIERS.length - 1) onDread(order);
    e.moan = 0.4 + Math.random() * 2.5;
    return true;
  }

  // A king shoulders a smaller runner out of his lane. Apply the displacement
  // through settle so the same walls and slopes constrain both bodies.
  function yieldLane(e, o) {
    if (e.mode !== 'run' || e.horde || !hunting || prey.safe || finish.active ||
        !e.ground || e.scaling !== null || !o.ground || o.scaling !== null ||
        e.daze > 0 || o.daze > 0 || e.size < o.size || o.shoved > 0 ||
        metres(o.up, prey.up) < 4 || o.slash > 0 || o.fire > 0 || o.brace || o.rush) return;
    tmp.copy(o.up).sub(e.up);
    if (tmp.dot(e.heading) <= 0) return;
    o.shoulder.crossVectors(e.up, e.heading);
    if (o.shoulder.dot(tmp) < 0) o.shoulder.negate();
    e.shove = 2.4; o.shoved = .42;
    o.slow = Math.max(o.slow, .65);
    noise('strain', o, .5);
  }
  // Move to `next`, round headstones and past each other
  function settle(e, next, dt) {
    const site = places.find(next), body = site ? Math.min(0.45, 0.32 * e.size) : 0.32 * e.size;
    e.blocked = false;
    let clipped = false;
    for (const c of world.solids.near(next)) {
      if (c.h < 0.5 || e.alt > c.h - 0.15) continue;
      const min = c.r + body;
      if (2 - 2 * c.dir.dot(next) > (min * min) / (R * R)) continue;
      flatten(push.copy(next).sub(c.dir), next);
      const head = e.heading.dot(push);
      if (e.hops && e.ground && head < -0.3 && c.h < 1.95) { hopOver(e, c.h); continue; }
      if (head < -0.2) { // go round whichever side he is already leaning to
        if (head < -.65) clipped = true;
        side.crossVectors(push, next);
        e.heading.addScaledVector(side, (e.heading.dot(side) >= 0 ? 3.2 : -3.2) * dt);
      }
      next.copy(c.dir).multiplyScalar(R).addScaledVector(push, min).normalize();
    }
    if (site && e.scaling === null && places.push(next, e.alt, body, e.ground ? 0.5 : 0.42, 1.8, push)) {
      flatten(push, next);
      const head = e.heading.dot(push);
      if (head < -0.25) { e.blocked = true; e.wall.copy(push); if (e.stall > 1.6) e.heading.addScaledVector(side.crossVectors(push, next), (e.heading.dot(side) >= 0 ? 3.2 : -3.2) * dt); }
    }
    if (clipped && (e.rush || e.brace)) {
      e.rush = e.brace = 0; e.rest = .82; e.act2 = 1.6;
    }
    // Benny catches his toe on a hard stop, leaving a way past him.
    if ((clipped || e.blocked) && e.who === 'benny' && e.mode === 'run' && e.now > 4.5 &&
        e.tripWait <= 0 && e.ground && hunting && !e.horde && !prey.safe && !e.shoved) {
      e.trip = .84; e.tripWait = 5;
      e.rest = .84; e.fire = 0; e.act2 = 1.3; e.lunge = 0;
      dig(next, 4, .45); noise('scrape', e, .66);
    }
    const royal = (e.who === 'king' || e.who === 'blockKing') && e.now > 3;
    for (const o of pool) {
      if (o === e || o.mode !== 'run' || Math.abs(o.alt - e.alt) > 1.5) continue;
      const min = 0.4 * (o.size + e.size), d2 = o.up.distanceToSquared(next) * (R * R);
      if (royal && e.shove <= 0 && d2 < (min + .24) ** 2) yieldLane(e, o);
      if (d2 < min * min && d2 > 1e-6) next.addScaledVector(flatten(push.copy(next).sub(o.up), next), ((min - Math.sqrt(d2)) * 0.5) / R).normalize();
    }
    e.up.copy(next);
    flatten(e.heading, e.up);
  }
  const hopOver = (e, h) => { e.vy = Math.sqrt(2 * G * (h + 0.4)); e.ground = false; noise('strain', e, 0.7); dig(e.up, 2, 0.5); };
  // Up, down and over: what is under his feet decides how high he is
  function feet(e, dt) {
    if (e.scaling !== null && e.zombie === e.man) {
      // A man goes up with his hands on it: hanging from them while there is wall above him, then the same heave that got him out of his grave,
      // hands flat on the top, chest over, a foot after it. Over something low it is only the end of that: a hand down and a leg over
      const top = e.scaling, hang = 1.75 * e.size; e.ground = true; e.vy = 0;
      if (!(e.mantle > 0)) {
        e.alt += scaleOf(e.who)[0] * 1.5 * dt;
        if (e.alt + hang >= top) { const need = 0.85 - (top - e.alt) / e.size; e.mantle = clamp(0.31 + ((need + 0.9) / 1.12) * 0.44, 0.31, 0.76); noise('strain', e, 0.8); }
      } else if ((e.mantle += dt * 0.6 / Math.sqrt(Math.max(1, e.size / 1.6))) >= 1) {
        e.mantle = 0; e.alt = top + 0.02; e.scaling = null; e.up.copy(walk(e.up, tmp.copy(e.wall).negate(), Math.max(0.75, OUT * e.size), next)); flatten(e.heading, e.up);
      }
      return;
    }
    if (e.scaling !== null) { // a dog or a cat runs straight up it
      e.alt += scaleOf(e.who)[0] * dt; e.ground = true; e.vy = 0;
      if (e.alt >= e.scaling) { e.alt = e.scaling + 0.02; e.scaling = null; e.up.copy(walk(e.up, tmp.copy(e.wall).negate(), 0.75, next)); flatten(e.heading, e.up); }
      return;
    }
    e.mantle = 0;
    const floor = places.floor(e.up, e.alt, e.ground ? 0.55 : 0.42);
    if (e.ground) { if (floor < e.alt - 0.5) { e.ground = false; e.vy = 0; } else e.alt = floor > e.alt ? Math.min(floor, e.alt + 8 * dt) : floor; }
    if (!e.ground) {
      e.vy -= G * dt; e.alt += e.vy * dt;
      if (e.alt <= floor && e.vy <= 0) { e.alt = floor; e.ground = true; if (e.vy < -9) dig(e.up, 3, 0.6, surfacePoint(e.up, e.alt + 0.1, spot)); e.vy = 0; }
    }
    // Stopped by something he can get over
    if (e.blocked && e.ground && e.fly <= 0) {
      const top = places.ledge(walk(e.up, tmp.copy(e.wall).negate(), 0.85, body3), e.alt), up = top - e.alt;
      if (up < 1.95 && e.hops) hopOver(e, up);
      else if (top < 90 && up < 19 && (e.grip += dt) > scaleOf(e.who)[1]) { e.grip = 0; e.scaling = top; e.heading.copy(e.wall).negate(); noise('scrape', e); }
    } else if (!e.blocked) e.grip = 0;
  }

  // --- While Pip is in the water, where nobody can get at him, the animals find
  // other things to do. e.plan: { act, other, spot, at }. They walk up ('go'), do it,
  // and then remember Pip.
  const TURN = new THREE.Vector3();
  const face = (e, target, rate, dt) => { flatten(TURN.copy(target).sub(e.up), e.up); e.heading.applyAxisAngle(e.up, clamp(signedAngle(e.heading, TURN, e.up), -rate * dt, rate * dt)); flatten(e.heading, e.up); };
  const start = (e, mode, plan = null) => { e.mode = mode; e.t = 0; e.plan = plan; e.beat = 0; e.pace = 1; };
  const release = (e) => { const o = e.plan?.other; start(e, 'run'); e.cool = 9 + Math.random() * 6; if (o?.plan?.other === e) { start(o, 'run'); o.cool = 9 + Math.random() * 6; } };
  const idle = (o, who) => o.mode === 'run' && o.who === who && o.t > 0.3;
  const closest = (list, up, reach) => { let best = null, d = reach; for (const t of list) { const x = metres(t.dir, up) - t.r; if (x < d) { d = x; best = t; } } return best; };
  function sniffAt(e, o) { start(e, 'go', { act: 'sniff', other: o }); start(o, 'greet', { act: 'greet', other: e }); }
  function peeOn(e, t) {
    flatten(aim.copy(e.up).sub(t.dir), t.dir);
    start(e, 'go', { act: 'pee', at: t, spot: walk(t.dir, aim, t.r + 0.5 * e.size) });
  }
  function mischief(e, pip) {
    if (e.who === 'kira') { lurk(e, pip); return; }
    if (e.who !== 'ninja' || places.find(e.up) || metres(e.up, pip) < 9 || Math.random() < 0.4) return;
    const friend = pool.find((o) => o !== e && idle(o, 'ninja') && metres(o.up, e.up) < 15 && metres(o.up, pip) > 7);
    if (friend && Math.random() < 0.6) { sniffAt(e, friend); return; }
    const tree = closest(world.trees, e.up, 9), sprout = closest(world.sprouts, e.up, 9), t = sprout && (!tree || Math.random() < 0.5) ? sprout : tree;
    if (t) peeOn(e, t);
  }
  // Cat meets dog
  function quarrel(e, pip) {
    if (e.who !== 'kira' || e.cool > 0 || e.alt || places.find(e.up) || metres(e.up, pip) < 8) return;
    const dog = pool.find((o) => idle(o, 'ninja') && o.cool <= 0 && metres(o.up, e.up) < 18 && metres(o.up, pip) > 7);
    if (!dog) return;
    e.cool = 5;
    if (Math.random() < 0.2) return;
    start(e, 'go', { act: 'spat', other: dog }); start(dog, 'go', { act: 'spat', other: e });
  }
  // Ninja Cat and Kira cannot stand each other. The one thing they agree on is the dog
  function feud(e, pip) {
    if (e.cool > 0 || e.alt || e.daze > 0 || e.scaling !== null || metres(e.up, pip) < 14) return false;
    e.cool = 4;
    const near = (who) => pool.find((o) => o !== e && idle(o, who) && o.cool <= 0 && !o.alt && o.scaling === null && metres(o.up, e.up) < 22 && metres(o.up, pip) > 12);
    const cat = near('kira'), dog = near('ninja');
    if (cat && dog && Math.random() < 0.75) { // the two of them on the dog: she goes for him, he stands by and laughs
      start(cat, 'go', { act: 'spat', other: dog, free: true, bully: true }); start(dog, 'go', { act: 'spat', other: cat, free: true });
      start(e, 'go', { act: 'jeer', other: dog, free: true });
    } else if (cat && Math.random() < 0.65) { start(e, 'go', { act: 'spat', other: cat, free: true }); start(cat, 'go', { act: 'spat', other: e, free: true }); }
    else return false;
    return true;
  }
  // Kira waits up a trunk for Pip to come by
  function lurk(e, pip) {
    if (places.find(e.up) || Math.random() < 0.35) return;
    let best = null, score = 12;
    for (const t of world.trees) { const d = metres(t.dir, e.up), p = metres(t.dir, pip); if (d < 14 && p > 7 && p < 26 && d < score) { score = d; best = t; } }
    if (best) start(e, 'go', { act: 'lurk', at: best, spot: walk(best.dir, flatten(aim.copy(e.up).sub(best.dir), best.dir), best.r + 0.35 * e.size) });
  }
  function act(e, dt, pip) {
    const { act: what, other: o } = e.plan;
    if (what === 'lurk') {
      const gap = metres(e.up, pip.up);
      if (e.mode === 'go') {
        const left = metres(e.plan.spot, e.up);
        if (gap < 4.5 || e.t > 5) { release(e); return; }
        face(e, e.plan.spot, 7, dt); e.pace = 7;
        if (left > 0.35) { settle(e, walk(e.up, e.heading, Math.min(left, e.pace * dt), next), dt); if (left > 1.2 || !e.blocked) return; }
        flatten(e.heading.copy(e.plan.at.dir).sub(e.up), e.up); e.tree = e.plan.at; const line = measure(e); e.tree = null;
        e.plan.line = line; e.plan.high = Math.min(line.top, 2.2 + Math.random() * 1.4); start(e, 'cling', e.plan); noise('scrape', e);
      }
      e.tilt = Math.min(1, e.tilt + dt * 7); e.alt = Math.min(e.plan.high, e.alt + 5 * dt); e.ground = false;
      const ready = e.alt >= e.plan.high;
      if ((ready && gap < 7.5) || e.t > 6 || gap > 34) { const s = e.plan; release(e); e.tilt = 0; e.alt = s.high; if (gap < 14) pounce(e, pip, gap); else { e.vy = 0; e.act2 = 1; } }
      return;
    }
    if (metres(e.up, pip.up) < (e.plan.free ? 9 : 4.5) || (o && what !== 'jeer' && o.plan?.other !== e) || e.t > 7) { release(e); return; }
    const beat = (every) => { if ((e.beat -= dt) > 0) return false; e.beat = every; return true; };
    if (e.mode === 'go') {
      const flee = what === 'flee', hunt = what === 'hunt';
      e.pace = flee || hunt || what === 'jeer' ? 8.5 : what === 'spat' ? 6 : 3.6;
      if (flee) { // round and round, the dog on her tail
        if (e.t > 2.6) { release(e); return; }
        e.heading.applyAxisAngle(e.up, e.plan.way * 2.3 * dt);
        if (beat(0.6)) noise('strain', e, 1.1);
      } else {
        const goal = what === 'pee' ? e.plan.spot : what === 'sniff' ? walk(o.up, flatten(aim.copy(o.heading).negate(), o.up), 1.12 * (e.size + o.size) / 2, tmp) : o.up, left = metres(goal, e.up);
        face(e, goal, 7, dt);
        if (hunt) { e.pace *= left < 1.4 ? 0.75 : 1; if (beat(0.4)) noise('groan', e, 1.1); }
        else if (what === 'spat') { if (left < 1.62 * (e.size + o.size) / 2) { start(e, 'spat', e.plan); start(o, 'spat', o.plan); return; } }
        else if (what === 'jeer') { if (left < 3.2) { start(e, 'jeer', e.plan); return; } }
        else if (left < 0.22) { start(e, what, e.plan); return; }
        else e.pace = Math.min(e.pace, 0.8 + left * 2.5);
      }
      settle(e, walk(e.up, e.heading, e.pace * Math.min(1, e.t * 4) * dt, next), dt);
    } else if (e.mode === 'pee') {
      // His right side to the tree
      flatten(aim.copy(e.plan.at.dir).sub(e.up), e.up);
      face(e, walk(e.up, side.crossVectors(aim, e.up), 1, tmp), 6, dt);
      if (e.t > 0.5 && e.t < 1.75) {
        if (beat(1.4)) { noise('trickle', e, 1, 1); props.puddle(walk(e.plan.at.dir, flatten(push.copy(e.up).sub(e.plan.at.dir), e.plan.at.dir), e.plan.at.r * 0.9 + 0.12, tmp), e.heading, 0.42 * e.size); }
        right.crossVectors(e.up, e.heading);
        props.drop(surfacePoint(e.up, 0.56 * e.size, pos).addScaledVector(right, 0.2 * e.size).addScaledVector(e.heading, -0.36 * e.size), right, e.up, dt);
      }
      if (e.t > 2.35) release(e);
    } else if (e.mode === 'sniff') {
      face(e, o.up, 6, dt);
      if (beat(0.95)) noise('sniff', e, 1, 1);
      if (e.t > 2.5) { noise('groan', o); release(e); }
    } else if (e.mode === 'spat') {
      face(e, o.up, 9, dt);
      if (beat(e.who === 'kira' ? 0.8 : 0.45)) noise(e.who === 'kira' ? 'strain' : 'groan', e, 1.1);
      if (e.t > 1.4) { start(e, 'brawl', e.plan); start(o, 'brawl', o.plan); }
    } else if (e.mode === 'brawl') {
      // One ball of fur and dust
      e.heading.applyAxisAngle(e.up, 13 * dt);
      if (e.who === 'kira') {
        walk(e.up, flatten(aim.copy(o.up).sub(e.up), e.up), metres(e.up, o.up) / 2, tmp);
        props.cloud(tmp, (e.size + o.size) / 2, e.t / 1.9);
        if (Math.random() < dt * 14) dig(tmp, 1, 0.8);
        if (beat(0.22)) noise(Math.random() < 0.5 ? 'groan' : 'strain', Math.random() < 0.5 ? e : o, 1, 1.15);
        const gap = metres(e.up, o.up), want = 0.34 * (e.size + o.size) / 2; // pulled together
        if (gap > want) { walk(e.up, aim, (gap - want) * dt * 4, next); e.up.copy(next); }
        if (e.t > 1.9) {
          noise('dig', e, 0.8);
          const free = e.plan.free;
          if (e.plan.bully) { start(o, 'go', { act: 'flee', other: e, way: Math.random() < 0.5 ? 1 : -1, free }); start(e, 'go', { act: 'hunt', other: o, free }); } // the dog gets the worst of it
          else if (Math.random() < 0.6) { start(e, 'go', { act: 'flee', other: o, way: Math.random() < 0.5 ? 1 : -1, free }); start(o, 'go', { act: 'hunt', other: e, free }); } else release(e);
        }
      }
    } else if (e.mode === 'greet') { if (o.mode === 'sniff' && beat(1.6)) noise('groan', e, 0.5, 1.2); }
    else if (e.mode === 'jeer') { face(e, o.up, 8, dt); if (beat(0.42)) noise('groan', e, 0.9, 1.7); if (e.t > 5 || !o.plan) release(e); } // doubled up, pointing at the dog
  }

  // --- Coming for Pip ----------------------------------------------------
  // Every few seconds he thinks again about how to go about it
  function ponder(e, gap, pip) {
    const r = Math.random();
    e.think = 1.6 + Math.random() * 2.6;
    e.style = swordsman(e.who) && r > 0.62 && gap > 4 && gap < 22 ? 'pass' : r < 0.4 ? 'direct' : r < 0.72 ? 'cut' : 'flank';
    if (Math.random() < 0.4) e.hand = -e.hand;
    // He looks before he chooses. With Pip running at him he stands his line; left behind by a Pip who is quick he cuts the corner;
    // and with one of his own already nearer on the same line he goes round the other side instead of queueing behind
    if (pip && e.style !== 'pass' && gap > 5) {
      tmp.copy(e.up).sub(pip.up); const ahead = tmp.dot(pip.heading) * R;
      if (pip.speed > 4 && ahead > gap * 0.6) e.style = 'direct'; else if (pip.speed > 4 && ahead < 0 && r < 0.8) e.style = 'cut';
      flatten(tmp, pip.up); side.crossVectors(pip.up, tmp);
      for (const o of pool) {
        if (o === e || o.mode !== 'run' || o.daze > 0) continue;
        const far = metres(o.up, pip.up); if (far > gap - 1 || far < 1.5) continue;
        flatten(push.copy(o.up).sub(pip.up), pip.up); if (push.dot(tmp) < 0.9) continue; // not on his line
        e.style = 'flank'; e.hand = push.dot(side) >= 0 ? -1 : 1; break;
      }
    }
    e.surge = Math.random() < 0.35 && gap > 3 ? 1.12 + Math.random() * 0.12 : 0.94 + Math.random() * 0.1;
  }
  const flat2 = { x: 0, z: 0 }, pip2 = { x: 0, z: 0 }, way2 = { x: 0, z: 0 };
  // Leaves in `aim` which way to run
  function steer(e, pip, gap, alt, dt) {
    let lead = e.style === 'cut' ? clamp(gap / Math.max(8, e.speed * 1.15), 0, 1.7) : clamp(gap / 24, 0, 0.9); // cutting the corner: about as long as it will take him to get there
    // Kira cuts diagonally towards a point on Pip's route.
    if (e.who === 'kira' && pip.speed > 4 && !finish.active && !pip.safe && gap > 4 && gap < 18) {
      const ahead = tmp.copy(e.up).sub(pip.up).dot(pip.heading) * R;
      if (ahead > 1 && ahead < .9 * gap) {
        lead = Math.min(.9, ahead / pip.speed);
        e.style = 'cut';
      }
    }
    walk(pip.up, pip.heading, pip.speed * lead, aim);
    if (e.style === 'pass') { // alongside him, stride for stride, then past, and in from the side
      side.crossVectors(pip.up, pip.heading); tmp.copy(e.up).sub(pip.up); const ahead = tmp.dot(pip.heading) * R, across = tmp.dot(side) * R, hand = across < 0 ? -1 : 1;
      if (ahead > 2.4 || gap > 24 || pip.speed < 2.5) { e.style = 'direct'; e.think = 1.4; e.surge = 1.05; if (ahead > 2.4 && !e.order.seed) e.act2 = 0; }
      else { e.surge = 1.3; aim.copy(walk(walk(pip.up, pip.heading, ahead + 5.5, tmp), side.multiplyScalar(hand), 3.1, next)); }
    }
    if (e.style === 'flank' && gap > 6) aim.copy(walk(aim, flatten(side.crossVectors(pip.up, tmp.copy(e.up).sub(pip.up)), aim).multiplyScalar(e.hand), Math.min(7, gap * 0.45), tmp));
    const site = places.find(e.up);
    if (site?.solids.length) {
      if ((e.look -= dt) <= 0) {
        e.look = 0.1 + Math.random() * 0.08;
        site.local(e.up, flat2);
        const here = places.find(pip.up) === site;
        if (here) site.local(pip.up, pip2);
        e.sees = here && e.ground && gap < 18 && site.straight(e.way, flat2.x, flat2.z, e.alt, pip2.x, pip2.z, pip.floor);
        e.path = null;
        if (!e.sees && places.clock - (site.heard ?? -9) < 0.6 && site.guide(e.way, flat2.x, flat2.z, e.alt, way2)) { e.path = site.at(way2.x, way2.z, e.trail ||= new THREE.Vector3()); e.left = way2.left; }
      }
      if (e.sees) { if (gap < 9) walk(pip.up, pip.heading, pip.speed * clamp(gap / 24, 0, 0.5), aim); } else if (e.path && metres(e.path, e.up) > 0.2) aim.copy(e.path);
    } else e.sees = !places.find(pip.up) || gap < 5;
    flatten(aim.sub(e.up), e.up);
    // Out in the open he sees what stands in his way a few strides off and starts round it, instead of running into it and sliding along
    if (!site?.solids.length && e.ground && e.scaling === null) {
      if ((e.scan = (e.scan || 0) - dt) <= 0) { e.scan = 0.1 + Math.random() * 0.06; e.veer = around(e); }
      if (e.veer) { side.crossVectors(e.up, aim); aim.addScaledVector(side, e.veer).normalize(); }
    } else e.veer = 0;
  }
  const probe = new THREE.Vector3();
  function around(e) {
    const far = 1.8 + e.speed * 0.38; walk(e.up, e.heading, far * 0.6, probe); side.crossVectors(e.up, e.heading);
    let veer = 0, first = far;
    for (const c of world.solids.near(probe)) {
      if (c.h < 0.5 || e.alt > c.h - 0.15 || (e.hops && c.h < 1.95)) continue; // under his feet, or low enough to clear
      tmp.copy(c.dir).sub(e.up); const along = tmp.dot(e.heading) * R, off = tmp.dot(side) * R, room = c.r + 0.32 * e.size + 0.3;
      if (along < 0 || along - c.r > first || Math.abs(off) > room) continue;
      first = along - c.r; veer = (off >= 0 ? -1 : 1) * clamp(0.4 + (room - Math.abs(off)) / room, 0, 1.2);
    }
    return veer;
  }
  // Through the air at where he is going to be
  function pounce(e, pip, gap, locked = false) {
    const T = clamp(gap / 10.5, 0.36, 0.85);
    walk(pip.up, pip.heading, pip.speed * T * (0.6 + Math.random() * 0.35), aim);
    const far = metres(aim, e.up); flatten(aim.sub(e.up), e.up);
    if (!locked) e.heading.copy(aim);
    e.fly = T; e.leap = Math.min(14, far / T); e.vy = (prey.alt - e.alt) / T + 0.5 * G * T; e.ground = false; e.scaling = null; e.act2 = 2.2 + Math.random() * 2.5;
    noise('strain', e, 1.2);
  }
  // Straight up at a Pip who thinks he is out of reach: the cat any height, Nonja a storey
  function spring(e, pip, gap, rise) {
    const v = Math.sqrt(2 * G * (rise + 1.1)), T = v / G + Math.sqrt(2.2 / G);
    walk(pip.up, pip.heading, pip.speed * T * 0.6, aim); const far = metres(aim, e.up); flatten(aim.sub(e.up), e.up);
    e.heading.copy(aim); e.fly = T; e.leap = far / T; e.vy = v; e.ground = false; e.act2 = 2 + Math.random() * 2; dig(e.up, 8, 0.9); noise('strain', e, 1.2);
  }
  // They get in each other's way. A sword does not care whose arm it finds, and nobody lands softly on a friend
  function nick(e) { for (const o of pool) { if (o === e || o.mode !== 'run' || o.daze > 0 || metres(o.up, e.up) > reachOf(e) || e.heading.dot(flatten(tmp.copy(o.up).sub(e.up), e.up)) < 0.2 || Math.abs(o.alt - e.alt) > 1.5) continue; o.daze = 2.4; o.slash = o.fire = 0; o.scaling = null; dig(o.up, 6, 0.7, surfacePoint(o.up, o.alt + o.size, spot)); noise('groan', o, 1.3, 1.3); } }
  function bump(e) { for (const o of pool) { if (o === e || o.mode !== 'run' || metres(o.up, e.up) > 0.5 * (o.size + e.size)) continue; o.daze = Math.max(o.daze, 1.6); e.daze = 1.2; o.slash = o.fire = 0; dig(o.up, 5, 0.6); noise('groan', o, 1.2, 1.2); } }
  const behind = (e, pip) => pip.speed > 5 && tmp.copy(e.up).sub(pip.up).dot(pip.heading) < 0;
  const facing = (e, pip) => e.heading.dot(flatten(tmp.copy(pip.up).sub(e.up), e.up));
  // How far his sword gets
  const reachOf = (e) => 0.75 + 0.72 * e.size;
  // One conspicuous wind-up at a time. Once the feet plant there is no
  // homing, even when Pip cuts across the attacker's path.
  let warning = 0, dodgeWait = 0;
  // One reward per near miss, even if several attacks overlap in one
  // simulation step. Resolve after all contacts so a catch always wins.
  let perfectWait = 0, perfectKind = '', attacker = null, caught = false;
  const learning = e => e.opening && pacing.intro;
  function perfect(kind, e) {
    if (!onPerfect || perfectWait > 0 || attacker || !hunting || e.horde ||
        learning(e) || pacing.protected || prey.safe || prey.speed < 4) return;
    perfectKind = kind;
    attacker = e;
  }
  function cleanSlide(e, pip, alt) {
    if (dodgeWait > 0 || !onDodge || !hunting || e.horde || learning(e) || pacing.protected ||
        !pip.slide || pip.speed < 4 || Math.abs(alt - e.alt) > .9) return;
    dodgeWait = .8;
    if (onDodge('slide', e)) perfect('slide', e);
  }
  function tricks(e, dt, pip, gap, alt) {
    e.act2 -= dt;
    let pace = 1;
    // The final wave can flank a sprinting runner, but must not launch
    // a sword or ranged attack into his blind spot while he holds his line.
    if (finish.active && e.order.seed && pip.speed >= 8 && behind(e, pip) && e.fire <= 0 && e.slash <= 0)
      e.act2 = Math.max(e.act2, 0.4);
    const cat = e.who === 'kira', runner = e.who === 'nonja';
    if (e.brace > 0) {
      e.brace = Math.max(0, e.brace - dt);
      if (!e.sees || e.blocked || gap > 14 || e.slow > 0 || !e.ground || finish.active ||
          e.scaling !== null || behind(e, pip) || facing(e, pip) < .12) {
        e.brace = 0; e.rest = .6; e.act2 = 1.8;
      } else if (!e.brace) {
        if (cat) pounce(e, pip, gap, true);
        else {
          e.rush = .39; e.act2 = 2.3;
          dig(e.up, 4, .55); noise('wings', e, .85, 1.2);
        }
      }
      return .1;
    }
    if (e.rush > 0) {
      e.rush = Math.max(0, e.rush - dt);
      if (e.blocked || !e.ground || e.scaling !== null || finish.active) e.rush = 0;
      if (!e.rush) { e.rest = .82; e.act2 = 1.6; }
      return 1;
    }
    if ((runner || cat) && warning <= 0 && hunting && !e.horde && !finish.active &&
        !pacing.protected && e.ground && e.scaling === null && !e.blocked && e.sees &&
        e.slash <= 0 && e.act2 <= 0 && e.slow <= 0 && e.rest <= 0 && !behind(e, pip) &&
        e.t > .55 && gap > (cat ? 3.6 : 6) && gap < (cat ? 7 : 11.5) &&
        Math.abs(alt - e.alt) < 1.25 && facing(e, pip) > .82 &&
        tmp.copy(e.up).sub(pip.up).dot(pip.view || pip.heading) * R > gap * .55) {
      e.brace = cat ? .38 : .52;
      warning = 1.75;
      noise(cat ? 'strain' : 'draw', e, 1.2, .82);
      return .1;
    }
    const rise = pip.floor - e.alt;
    if (e.hops && e.ground && e.scaling === null && !e.sees && (!e.path || e.left < 4) && rise > 1.2 && rise < (e.who === 'nonja' || e.who === 'ninjacat' ? 4.6 : 14) && gap < 8) {
      if ((e.coil += dt) > 0.55) { e.coil = 0; spring(e, pip, gap, rise); return 1; }
      return 0.15; // crouches first
    }
    e.coil = 0;
    if (e.slash > 0) {
      const was = e.slash; e.slash += dt / STRIKE;
      if (was < 0.36 && e.slash >= 0.36) noise('slash', e, 1.1, 1);
      if (e.slash > 0.36 && e.slash < 0.66) weapons.streak(e, e.zombie.sword);
      if (e.slash > 0.42 && e.slash < 0.6 && gap < reachOf(e) && facing(e, pip) > 0.35 && alt - e.alt < 1.15 && alt - e.alt > -1.2 && e.sees) {
        if (!pip.low && !pip.slide) { e.how = 'slash'; return -1; }
        cleanSlide(e, pip, alt);
      }
      if (was < 0.5 && e.slash >= 0.5) nick(e);
      pace = e.slash < 0.45 ? (gap < 1.1 ? 0.5 : 1.04) : 0.45;
      if (e.slash >= 1) { e.slash = 0; e.act2 = 0.7 + Math.random() * 0.9; }
    } else if (swordsman(e.who) && (!runner || finish.active || e.horde) && e.act2 <= 0 && e.ground && e.scaling === null && gap > 3.4 && gap < 8 && e.sees && facing(e, pip) > 0.6 && Math.abs(alt - e.alt) < 1.2 && !behind(e, pip) && Math.random() < dt * 0.9) {
      pounce(e, pip, gap); e.cut = true; e.slash = 0.02; noise('draw', e, 0.9, 1.5); // off the ground with the sword over his head: duck, or be somewhere else
    } else if (swordsman(e.who)) {
      if (e.act2 <= 0 && gap < reachOf(e) + clamp(((e.now || 0) - pip.speed * pip.heading.dot(e.heading)) * 0.3, 0.3, 4.5) && facing(e, pip) > 0.7 && Math.abs(alt - e.alt) < 1.6 && e.sees) { e.slash = 0.001; noise('draw', e, 0.7, 1.3); }
    } else if (e.who === 'kira') {
      if ((finish.active || e.horde || e.alt - alt > 1.25) && e.act2 <= 0 && e.ground && e.scaling === null && gap > 2 && gap < (e.alt - alt > 1 ? 8.5 : 6) && (e.sees || e.alt - alt > 0.8) && facing(e, pip) > 0.2 && !behind(e, pip)) pounce(e, pip, gap);
    } else if (e.who === 'benny') {
      if (e.fire > 0) {
        const was = e.fire; e.fire -= dt; pace = 0.12;
        if (e.fire < 0.85 && Math.floor(was / 0.075) !== Math.floor(e.fire / 0.075)) {
          e.zombie.pistol.updateWorldMatrix(true, false); body3.set(0, -0.48, 0.1).applyMatrix4(e.zombie.pistol.matrixWorld);
          const v = 17, T = gap / v;
          surfacePoint(walk(pip.up, pip.heading, pip.speed * T * 0.9, tmp), alt + 0.7, aim).sub(body3).normalize().multiplyScalar(v).add(push.randomDirection().multiplyScalar(1.5)).addScaledVector(e.up, 1.5 * T);
          weapons.shoot(body3, aim, e.alt); noise('notes', e, 1, 1);
        }
        if (e.fire <= 0) e.act2 = 2 + Math.random() * 2.6;
      } else if (e.act2 <= 0) {
        if (gap > 4 && gap < 19 && e.sees && Math.abs(alt - e.alt) < 2.5 && facing(e, pip) > 0.75 && Math.random() < 0.85) { e.fire = 1.35; noise('draw', e, 0.6, 0.8); } else e.act2 = 1.2 + Math.random() * 1.6;
      }
    } else if (e.who === 'ninja') { // runs in bursts, then has to get his breath back
      if (e.dash > 0) { e.dash -= dt; pace = 0.62; } else if (e.act2 <= 0) { e.dash = 2.4 + Math.random() * 1.6; e.act2 = e.dash + 2.2 + Math.random() * 1.8; }
    } else if (e.who === 'xiii') {
      if (e.dash > 0) { e.dash -= dt; e.heading.applyAxisAngle(e.up, e.hand * 3.4 * dt * (e.dash > 0.22 ? 1 : -1.5)); pace = 1.45; } else if (e.act2 <= 0 && gap > 3 && gap < 13) { e.dash = 0.44; e.hand = Math.random() < 0.5 ? 1 : -1; e.act2 = 1.1 + Math.random() * 1.6; dig(e.up, 2, 0.5); }
    }
    return pace;
  }
  // At three proofs the old tier cutoff made most runners permanent. Keep
  // expensive orders dangerous for longer, but let a good escape count.
  function lost(e, dt, pip, gap) {
    if (e.scaling !== null || (e.horde && e.tier >= Math.max(1, KEEPS - Math.floor(level / 3)))) { e.lost = 0; return false; }
    const rear = tmp.copy(e.up).sub(pip.up).dot(pip.heading) < 0;
    if (e.horde) {
      e.lost = gap > 80 + 8 * level || (rear && gap > 50 + 6 * level) ? e.lost + dt : 0;
      return e.lost > 4;
    }
    const lead = 34 + 2 * e.tier + level;
    const escaped = rear && gap > lead || gap > lead + 22 || (e.age > e.life && gap > 24);
    e.lost = hunting && !e.inView && escaped ? e.lost + dt : 0;
    return e.lost > 2.5 + 0.35 * e.tier;
  }
  function chase(e, dt, pip, alt, gap) {
    e.still = false;
    const approaching = e.approaching;
    e.approaching = false;
    if ((e.think -= dt) <= 0) ponder(e, gap, pip);
    if (e.fly > 0) { // a cat in the air
      e.fly -= dt; e.zombie.lunge = 1;
      settle(e, walk(e.up, e.heading, e.leap * dt, next), dt); feet(e, dt);
      if (e.cut) { e.slash = clamp(0.56 - e.fly / STRIKE, 0.02, 0.6); if (e.slash > 0.36) weapons.streak(e, e.zombie.sword); }
      if (e.ground || e.fly < -1) {
        e.fly = 0; e.rest = 0.45;
        if (e.cut) { // down comes the sword. It gets whoever is under it
          e.cut = false; e.slash = 0.62; noise('slash', e, 1.3, 1); dig(e.up, 8, 0.9); nick(e);
          if (!pip.safe && gap < reachOf(e) + .25 && Math.abs(alt - e.alt) < 1.4) {
            if (!pip.low && !pip.slide) { e.how = 'slash'; return true; }
            cleanSlide(e, pip, alt);
          }
          e.rest = 1.2; e.act2 = 2.5 + Math.random() * 2; // buried it in the ground
        } else bump(e);
      }
      e.how = 'pounce';
    } else if (pip.safe && gap < (pip.ring || 0.8) + (e.n % 6) * 0.6) { // none of them can swim: they line up along the edge and stare. Or round his grave
      e.still = true; e.slash = e.fire = e.lunge = e.stall = 0; e.act2 = Math.max(e.act2, 0.6); e.zombie.lunge = 0; e.zombie.close = 0.6; e.now = 0;
      face(e, pip.at, 3, dt); settle(e, next.copy(e.up), dt); feet(e, dt);
    } else {
      steer(e, pip, gap, alt, dt);
      const angle = signedAngle(e.heading, aim, e.up), off = Math.abs(angle), dog = e.who === 'ninja';
      // Fast ones can't turn on a coin, and the dog least of all: he overshoots and has to skid round
      const wild = dog && off > 0.8 && gap < 11;
      const turn = e.path && !e.sees ? 8 : (dog ? (wild ? 2.6 : gap < 5 ? 0.4 : 0.95) : e.speed < 5.5 ? 1.5 : lerp(2.3, 1.5, clamp((e.size - 1.2) / 2, 0, 1)) * (gap < 4 ? 0.7 : 1)) * (e.fire > 0 ? 2.5 : 1);
      if (e.scaling === null && !e.brace && !e.rush) e.heading.applyAxisAngle(e.up, clamp(angle, -turn * dt, turn * dt));
      const trick = pip.safe || learning(e) ? 1 : tricks(e, dt, pip, gap, alt);
      if (trick < 0) return true;
      if (e.fly > 0) return false;
      // Close in he throws himself forward
      e.lunge -= dt;
      if (!e.brace && !e.trip && !swordsman(e.who) && e.fire <= 0 && gap < 3.6 && gap > 1 && e.lunge < -1.8 && facing(e, pip) > 0.7 && !behind(e, pip)) { e.lunge = 0.55; noise('strain', e, 1.1); }
      const leap = e.lunge > 0 ? Math.sin((Math.PI * e.lunge) / 0.55) : 0;
      e.zombie.lunge = e.ground ? leap : 0.5; e.zombie.close = smoothstep(7.5 - gap, 0, 3);
      e.rest -= dt;
      const cold = e.slow > 0 ? 0.42 : 1;
      const sprint = Math.max(e.t > e.life ? Math.min(e.speed, STEADY) : e.speed, gap > 34 ? Math.min(STEADY, pip.speed * 0.97) : 0);
      let base = cold * (1 + 0.006 * level) * sprint;
      if (!e.horde && !e.order.seed) {
        // Gradual fatigue replaces the permanent catch-up speed. A fresh
        // pursuer can still overtake Pip. A long clean run opens an escape.
        const tired = smoothstep(e.age, e.life * 0.55, e.life);
        const limit = lerp(10.65 + level * 0.05, 7.1 + level * 0.09, tired);
        base = cold * Math.min(limit, sprint * (1 + 0.003 * level)) * (1 - 0.28 * pacing.recovery);
      }
      // From behind he keeps up but does not close: what gets Pip should be something he could have seen coming
      const rear = e.style !== 'pass' && gap > 1.6 && pip.speed > 5 && tmp.copy(e.up).sub(pip.up).dot(pip.heading) < -0.2 * gap / R;
      let pace = (rear ? Math.min(1, (pip.speed * 0.9) / Math.max(1, base)) : 1) * base * e.surge * trick * lerp(0.55, 1, smoothstep(e.t, 0, 0.4)) * (1 + 0.4 * leap) * (wild ? 0.34 : 1) * (e.rest > 0 ? 0.3 : 1) * (e.path && !e.sees ? lerp(1, 0.4, smoothstep(off, 0.35, 1.3)) : 1);
      // Apply the rear limit after any dash or passing manoeuvre, so
      // even a pack of high-value orders leaves a runnable escape lane.
      if (finish.active && e.order.seed && pip.speed >= 8 && behind(e, pip)) {
        // Close the empty space at the back without a blind-side hit.
        // Slowing a zombie with a weapon still buys the full reprieve.
        const surge = 2.1 * finish.pressure * smoothstep(gap, 3, 12);
        pace = Math.min(pace, pip.speed * .95) + surge * cold * (e.rest > 0 || wild || e.fire > 0 ? 0 : 1);
      }
      if (e.rush > 0) pace = cold * Math.min(13, e.speed * 1.45);
      e.now = pace;
      if (e.scaling === null) {
        const from = before.copy(e.up);
        walk(e.up, e.heading, pace * dt, next);
        if (e.shoved > 0) next.addScaledVector(e.shoulder, 4.6 * dt * e.shoved / (.42 * R)).normalize();
        settle(e, next, dt);
        e.stall = metres(from, e.up) < pace * dt * .3 && e.fire <= 0 ? e.stall + dt : Math.max(0, e.stall - dt * 2);
      }
      feet(e, dt);
      e.how = dog ? 'run' : '';
    }
    // Four legs reach further ahead, but are easier to jump over. Nobody grabs him through a floor
    const up = alt - e.alt;
    if (pip.safe || learning(e) || e.cut || e.brace || e.trip > .22) return false;
    if (e.slash > 0 && e.slash < 0.42) return false; // the sword does it
    const radius = .26 + (e.zombie === e.beast ? .33 : .26) * e.size;
    const gap2 = e.up.distanceToSquared(pip.up) * R * R;
    const crown = e.size * e.zombie.height;
    // Cross a hostile runner's path within a hand's breadth of contact.
    // Skirting a wall, following a runner or standing still never qualifies.
    if (gap2 < (radius + .66) ** 2 && e.sees && !e.blocked && !e.still &&
        e.scaling === null && e.ground && e.rest <= 0 && e.now > 2 &&
        e.heading.dot(pip.heading) < -.2 && pip.speed >= 4 && !pip.slide) {
      const ahead = tmp.copy(e.up).sub(pip.up).dot(pip.heading) * R;
      e.approaching = ahead > 0;
      if (approaching && ahead <= 0 && ahead >= -.65) {
        if (gap2 >= radius * radius && gap2 < (radius + .36) ** 2 &&
            pip.grounded && Math.abs(up) < .75) perfect('sidestep', e);
        else if (!pip.grounded && gap2 < radius * radius && up >= crown * .74 &&
            up < crown * .74 + .52) perfect('jump', e);
      }
    }
    if (gap2 >= radius * radius || up <= -1) return false;
    if (pip.slide && (e.fly > 0 || e.lunge > 0 || e.rush > 0 || (e.slash > 0 && e.slash <= .65) || (e.size >= 2 && e.zombie !== e.beast))) {
      cleanSlide(e, pip, alt);
      return false;
    }
    if (!pip.grounded && pip.vy < 0 && up >= crown * .74 && up <= crown * 1.06 &&
        hunting && e.ground && e.scaling === null && !e.horde && !pacing.protected &&
        onDodge?.('rebound', e)) {
      perfect('rebound', e);
      e.daze = 1.4; e.rush = e.fire = e.slash = 0;
      dig(e.up, 3, .4);
      return false;
    }
    return up < Math.min(crown * .74, pip.grounded ? .95 : 9);
  }

  function take(e, pip) {
    if (e.plan) release(e);
    if (!e.horde && pacing.protected) { e.daze = 1.5; return; }
    const laid = onCatch(e); // a jump, an item save or the height of the burial
    if (laid === 'evade') perfect('jump', e);
    else caught = true;
    if (laid === false || laid === 'evade') { e.daze = 3.5; if (!e.horde) pacing.rescue(); return; }
    e.mode = 'gloat'; e.t = 0; if (swordsman(e.who)) e.slash = 0.01; // one more stroke, for the look of it
    // step back so the fresh grave can be seen
    flatten(aim.copy(e.up).sub(pip.up), pip.up);
    walk(pip.up, aim, 1.15 + 0.35 * e.size, e.up);
    e.alt = places.floor(e.up, (typeof laid === 'number' ? laid : pip.floor) + 0.3, 0.5); e.tilt = e.fly = e.fire = 0; e.scaling = null; e.ground = true;
    flatten(e.heading.copy(pip.up).sub(e.up), e.up);
  }

  let most = MAX_ACTIVE; // how many may be up at once
  function spawn(order, rotate = false, flank = null, limitGiant = false) {
    // All arrival lanes share the same pool, including guards, bells and
    // other landmark waves. At capacity, only an unseen slot may rotate.
    const cap = Math.min(most, finish.active ? MAX_ACTIVE : packLimit(level));
    let n = 0;
    for (const o of pool) if (o.mode !== 'off') n++;
    if (n > cap || !cap) return false;
    rotate ||= n === cap;
    const e = spare(order, prey.up, rotate);
    if (!e) return false;
    return rise(e, order, prey.up, prey.speed < 2 ? prey.view : prey.heading, null, flank, limitGiant);
  }

  return {
    pool,
    // One more of them, to stand somewhere that is not the planet: the playroom's Benny
    actor: () => createZombie(clothes, well),
    set most(n) { most = n; },
    sparse: false, // the fastest profile: those a little way off are posed every other frame
    dig,
    // A repeatable full-pool chase, started only by the local preview control.
    previewHorde(up, view) {
      this.reset();
      const forward = flatten(view.clone(), up), across = new THREE.Vector3().crossVectors(up, forward);
      const lineup = [
        'ninja', 'benny', 'nonja', 'kira', 'anonRed', 'ninjacat',
        'xiii', 'blockKing', 'king', 'anonDenim', 'santa', 'blockCross',
        'ninjacat', 'blockPale', 'anonBeanie', 'nonja', 'blockSkull', 'benny',
        'king', 'ninja',
      ];
      const at = new THREE.Vector3(), stride = new THREE.Vector3();
      for (const e of pool) {
        const row = Math.floor(e.n / 5), col = e.n % 5;
        const depth = 9 + 5.4 * row + 0.45 * (col % 3);
        const x = (col - 2 + (row % 2 ? 0.21 : -0.21)) * (2.8 + row * 0.8);
        stride.copy(forward).multiplyScalar(depth).addScaledVector(across, x);
        const length = stride.length();
        walk(up, stride.normalize(), length, at);
        const usd = [12, 42, 95, 380][row] + col;
        rise(e, { usd, who: lineup[e.n % lineup.length], side: 'buy', ticker: 'INJ', sample: true }, up, forward, at);
      }
    },
    feud: (e) => feud(e, prey.up),
    // For the ending. Everybody who is up stops hunting and waits to be told; the rest go back under
    stage() { pacing.reset(); const cast = []; for (const e of pool) { if (e.mode === 'off') continue; if (e.mode === 'climb' || e.mode === 'tree' || e.mode === 'cling' || e.size > 3.2) { clear(e); continue; } Object.assign(e, { mode: 'stage', plan: null, tree: null, faint: 0, tilt: 0, fly: 0, slash: 0, fire: 0, daze: 0, jeer: 0, scaling: null, cast: { pose: 'run', k: 0, speed: 0, rate: 1, pitch: 0, lift: 0 } }); e.zombie.lunge = 0; cast.push(e); } weapons.reset(); return cast; },
    dismiss(e) { clear(e); }, // one too many for the scene: gone
    // One more of them, standing at `at`, without the digging
    cast(who, at, facing, size) {
      const e = pool.find((o) => o.mode === 'off'); if (!e) return null;
      rise(e, { usd: 40, who, side: 'buy', ticker: 'INJ', sample: true, tight: true }, at, facing, at);
      e.horde = false;
      e.up.copy(at); e.exit.copy(at); flatten(e.heading.copy(facing), at); if (size) e.size = size; e.zombie.rig.scale.setScalar(e.size);
      Object.assign(e, { mode: 'stage', tree: null, grow: 1, cast: { pose: 'run', k: 0, speed: 0, rate: 1, pitch: 0, lift: 0 } }); e.zombie.trunk = null; e.pit.visible = e.hole.visible = false;
      return e;
    },
    // Light up the ground as if an order had landed there
    mark(dir) { uniforms.uHits.value[hit++ % uniforms.uHits.value.length].set(dir.x, dir.y, dir.z, uniforms.uTime.value); },
    get nearest() { return nearest; }, // metres to the closest one on his feet
    set level(n) {
      if (hunting && n > level) pacing.relief(5);
      level = clamp(n, 0, 12);
    },
    relief: pacing.relief,
    // An order just landed on the chain
    offer(order) {
      if (!hunting || !Number.isFinite(order.usd) || order.usd < 0) return;
      if (order.usd < SMALL * (1 - level / 12) && !order.sample && !order.note && !order.seed) return;
      pacing.offer(order);
    },
    // Every slot uses the same geometry bank. Warm all models side by side in
    // one pass per level instead of redrawing the planet for each one.
    warm(draw) {
      const meshes = [];
      for (const e of pool) {
        scene.add(e.man.root, e.beast.root, e.hole, e.pit);
        e.man.root.visible = e.beast.root.visible = e.hole.visible = e.pit.visible = true;
        for (const part of [e.man.root, e.beast.root, e.hole, e.pit]) part.traverse((o) => { if (o.frustumCulled) { o.frustumCulled = false; meshes.push(o); } });
      }
      const men = Object.keys(clothes), beasts = Object.keys(furs);
      props.warm(true); weapons.warm(true); warmBatches(true);
      // Compile the instanced material before the first burst of earth.
      clods.setMatrixAt(0, m.makeScale(0, 0, 0)); clods.visible = true; clods.count = 1;
      for (const e of pool) e.man.sword.visible = e.man.pistol.visible = true;
      pool.forEach((e, n) => {
        e.pit.geometry = pits[n % 2][n % 4 < 2 ? 0 : 1];
        e.man.wear(men[n % men.length]);
        e.beast.wear(beasts[n % beasts.length]);
      });
      for (const level of [NEAR, MIDDLE, FAR]) {
        for (const e of pool) {
          e.man.detail(e.n < men.length ? level : FAR);
          e.beast.detail(e.n < beasts.length ? level : FAR);
          if (e.man.silhouette) {
            const depth = e.n < men.length && depthShapes.get(e.man.mesh.geometry);
            e.man.silhouette.visible = !!depth;
            if (depth) e.man.silhouette.geometry = depth;
            e.man.mesh.castShadow = !depth;
          }
          // Use duplicate slots to upload the smaller meshes in the same
          // three passes, so entering a heavy wave never triggers an upload.
          if (e.n >= men.length) e.man.mesh.geometry = distant[men[(e.n + level * 5) % men.length]];
          if (e.n >= beasts.length) e.beast.mesh.geometry = distant[beasts[e.n % beasts.length]];
        }
        draw();
      }
      for (const { man } of pool) {
        if (man.silhouette) man.silhouette.visible = false;
        man.mesh.castShadow = true;
      }
      props.warm(false); weapons.warm(false); warmBatches(false); clods.visible = false; clods.count = 0;
      meshes.forEach((o) => { o.frustumCulled = true; });
      pool.forEach(clear);
    },
    // Whoever Pip would shoot at: on his feet, within reach, and rather in front of him than behind
    aim(from, facing, reach = 30) {
      let best = null, least = Infinity;
      for (const e of pool) {
        if (e.mode !== 'run') continue;
        const far = metres(e.up, from); if (far > reach) continue;
        const score = far * (tmp.copy(e.up).sub(from).dot(facing) > 0 ? 1 : 2.4) * (e.daze > 0 || e.slow > 0 ? 3 : 1); // not the one already dealt with
        if (score < least) { least = score; best = e; }
      }
      return best;
    },
    // A dance floor with places on it: whoever on two legs is nearest takes each empty one. How many are dancing
    dance(spots, at) {
      let n = 0;
      spots.forEach((s, i) => {
        let e = pool.find((o) => o.mode === 'dance' && o.place === i);
        if (!e) { let best = 20; for (const o of pool) { if (o.mode !== 'run' || o.zombie !== o.man || o.size > 2.4 || o.daze > 0 || o.fly > 0 || o.scaling !== null || !o.ground || o.shy > 0) continue; const d = metres(o.up, at); if (d < best) { best = d; e = o; } }
          if (e) { e.mode = 'dance'; e.t = 0; e.place = i; e.spot = s; e.here = false; e.tired = 0; e.slash = e.fire = e.lunge = 0; e.cut = false; e.path = null; } }
        if (e) n++;
      });
      return n;
    },
    tire(k) { for (const e of pool) if (e.mode === 'dance') e.tired = k; },
    // Everybody near `at` who is still on his feet stops to laugh
    jeer(at, secs) { for (const e of pool) if (e.mode === 'run' && metres(e.up, at) < 30) e.jeer = secs * (0.9 + Math.random() * 0.2); },
    // Enough: down they go. Or, if `up`, back to what they were doing
    drop(up = false) { let n = 0; for (const e of pool) if (e.mode === 'dance') { n++; e.place = -1; if (up || !e.here) { e.mode = 'run'; e.daze = 0.6; } else { e.mode = 'faint'; e.t = 0; e.faint = 0.001; noise('groan', e, 1.3, 0.8); dig(e.up, 10, 0.9); } } return n; },
    chest(e, out) { return surfacePoint(e.up, e.alt + e.size * 1.15, out); },
    // A stone drops the small ones and staggers the big
    strike(e) {
      if (e.mode !== 'run') return '';
      if (e.size < 3) { dig(e.up, 16, 0.9, surfacePoint(e.up, e.alt + e.size, spot)); clear(e); return 'down'; }
      e.daze = 2.5; e.slash = e.fire = 0; e.scaling = null; return 'dazed';
    },
    // Something very loud at `at`: of those within reach some fall to pieces, the rest stand dazed
    shock(at, reach, share, secs) {
      pacing.cancelWave(at);
      let n = 0;
      for (const e of pool) {
        if (e.mode === 'off' || metres(e.up, at) > reach) continue;
        n++;
        if (e.size < 3 && Math.random() < share) { dig(e.up, 16, 0.9, surfacePoint(e.up, e.alt + e.size, spot)); clear(e); } else { e.daze = secs * (0.85 + Math.random() * 0.3); e.slash = e.fire = 0; e.scaling = null; }
      }
      return n;
    },
    reset(options) {
      warning = dodgeWait = perfectWait = 0;
      attacker = null;
      pacing.reset(options); pool.forEach(clear); props.reset(); weapons.reset();
      finish.reset(options?.retry);
      uniforms.uPitN.value = 0;
      debris = false;
      for (const b of bits) b.life = 0;
      clods.visible = false; clods.count = 0;
    },
    // Run *after* the camera moves, including a camera jump or paused redraw.
    // Terrain tests every pit per fragment. Only pass those intersecting the
    // view, with room for blades bending over its edge. The actual holes and
    // shadow casters stay in the world when Pip looks away.
    prepareView() {
      camera.updateMatrixWorld();
      frustum.setFromProjectionMatrix(m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
      let open = 0;
      let pressure = false;
      if (this.emergency) {
        let active = 0;
        for (const e of pool) if (e.mode !== 'off' && e.mode !== 'stage' && ++active >= 9) { pressure = true; break; }
      }
      clods.castShadow = !pressure;
      crowd.length = 0;
      for (const e of pool) {
        if (e.mode === 'off') continue;
        // The practice lineup starts running immediately, without a dig.
        // Its decorative pits otherwise cost 20 extra checks per terrain
        // pixel and blade of grass. Gameplay emergence stays intact.
        if (e.horde && e.mode !== 'stage') e.pit.visible = !pressure;
        if (e.pit.visible) {
          const range2 = eye.distanceToSquared(e.mouth);
          e.pit.geometry = pits[e.n % 2][range2 < (pressure ? 81 : 225) ? 1 : 0];
          e.pit.castShadow = range2 < (pressure ? 100 : 400);
          if (e.cutRadius2 > 0 && frustum.intersectsSphere(ball.set(e.mouth, 1.6 + e.size))) {
            const p = e.mouth;
            uniforms.uPits.value[open++].set(p.x, p.y, p.z, e.cutRadius2);
          }
        }
        const root = e.zombie.root.position;
        e.seen = eye.distanceTo(root) / Math.max(1, 0.8 * e.size);
        e.inView = frustum.intersectsSphere(ball.set(spot.copy(root).addScaledVector(e.up, e.size), 2.2 * e.size + 1));
        // A small preference for existing detail keeps neighbours that are
        // nearly tied from swapping models every other frame.
        e.priority = (e.inView ? 0 : 500) + e.seen * (e.level === NEAR ? 0.91 : e.level === MIDDLE ? 0.96 : 1);
        // Reserve one existing close-up slot for the actor behind Pip. The
        // distant mesh merges his eyes and lips when the crowd fills the shot.
        if (e.mode === 'stage' && e.cast.featured && e.zombie.well && e.inView && e.seen < 10) e.priority = -1;
        crowd.push(e);
      }
      uniforms.uPitN.value = open;
      crowd.sort(bySizeOnScreen);
      const full = pressure || this.lean ? 1 : 2, some = pressure ? 3 : this.lean ? 5 : 12;
      for (let i = 0; i < crowd.length; i++) {
        const e = crowd[i], body = e.zombie.mesh;
        const near = (e.mode === 'stage' ? 6 : pressure ? 4.8 : 10) + (e.level === NEAR ? 0.55 : 0);
        const mid = (pressure ? 11 : 26) + (e.level === MIDDLE ? 1 : 0);
        const level = e.inView && i < full && (e.priority < 0 || e.seen < near) ? NEAR :
          e.inView && i < some && e.seen < mid ? MIDDLE : FAR;
        const switchAt = pressure ? 11 : this.lean ? 25 : 38;
        const small = level === FAR && crowd.length >= 9 && e.seen > switchAt - (e.distant ? 2 : 0) && !e.zombie.well && e.mode !== 'stage';
        if (e.level !== level || e.distant !== small) {
          e.zombie.detail(level);
          if (small) body.geometry = distant[e.who];
          e.level = level; e.distant = small;
        }
        const casts = i < (pressure ? 3 : this.lean ? 4 : 8) && e.away < (this.lean ? 6 : 10) + 3 * e.size;
        const shape = e.zombie.silhouette;
        // Only simplify the depth pass of a crowd. Keep hero close-ups and
        // the finale intact. Each body contributes at most one shadow draw.
        const simpler = casts && shape && crowd.length >= 9 && e.mode !== 'stage' && (pressure || e.seen > 6) && level > FAR;
        if (shape) {
          const bank = e.zombie === e.man ? clothes : furs;
          const source = simpler ? bank[e.who][pressure ? FAR : level - 1] : body.geometry;
          const compact = casts && depthShapes.get(source);
          shape.visible = simpler || !!compact;
          if (shape.visible) shape.geometry = compact || source;
        }
        body.castShadow = casts && !shape?.visible;
        // The skinned body is a sibling of the bone tree. Only hand props
        // render from inside that tree. Skip two renderer traversals of its
        // empty joints while Three still updates every bone's world matrix.
        e.zombie.rig.visible = e.zombie === e.man && (e.man.sword.visible || e.man.pistol.visible);
        if (e.zombie === e.man) {
          e.man.pistol.castShadow = e.man.sword.castShadow = !pressure || casts;
        }
        // The rig is scaled under the root, separately from the skinned mesh.
        // Account for this when Three culls giants at the edge of the screen.
        body.boundingSphere.radius = (e.zombie === e.man ? 3.6 : 3) * Math.max(1, e.size);
        tmp.copy(eye).sub(e.zombie.root.position);
        const tall = tmp.dot(e.up);
        body.visible = e.mode === 'climb' || tall > e.zombie.height * e.size || tmp.addScaledVector(e.up, -tall).lengthSq() > (0.36 * e.size) ** 2;
      }
    },
    // pip: { up, heading, view, speed, alt, floor, grounded }; with safe, up is as
    // near as anybody gets to him and at is where he really is. playing: is anyone there to hunt
    update(dt, time, pip, { playing, alt, distance, intermediate = false, heart = null, seedOrders = null }) {
      if (hunting && !playing) { pacing.reset(); finish.reset(); }
      prey = pip; hunting = playing;
      if (!intermediate) frameIndex++;
      near = distance < 80 ? 33 : 26; // a little more room while the run is young
      if (playing) {
        const approaching = finish.step(dt, pip, heart, seedOrders, pacing.protected, spawn, most);
        pacing.advance(dt, level, pool, pip.safe || approaching, spawn);
      }

      warning -= dt; dodgeWait -= dt;
      perfectWait -= dt;
      attacker = null;
      caught = false;
      nearest = 99;
      for (const e of pool) {
        if (e.mode === 'off') continue;
        e.t += dt; e.age += dt;
        let k = 0;
        e.cool -= dt;
        if (e.mode !== 'run' || pip.safe || e.daze > 0 || e.jeer > 0 || !hunting) {
          e.approaching = false;
          e.brace = e.rush = e.trip = e.shoved = e.shove = 0;
        }
        if (e.mode === 'tree') {
          // Out of a hollow, head first down the trunk, and off
          const before = (e.t - dt) / DESCENT, hit = (at) => before < at && k >= at;
          k = Math.min(1, e.t / DESCENT);
          if (k < 0.6 && Math.random() < dt * 14) dig(e.exit, 1, 0.4, e.knot);
          if (hit(0.1)) noise('groan', e); if (hit(0.3) || hit(0.5)) noise('scrape', e); if (hit(0.68)) noise('strain', e);
          if (k >= 1) {
            e.speed = speedOf(e.order.usd, distance, e.who); start(e, 'run');
            settle(e, walk(e.up, e.heading, LEAP, next), dt); dig(e.up, 6, 0.6);
            if (pip.safe) mischief(e, pip.up);
          }
        } else if (e.mode === 'climb') {
          // Bursts out, hauls himself over the edge and comes up running
          const length = CLIMB / e.haste;
          const before = (e.t - dt) / length;
          k = Math.min(1, e.t / length);
          const hit = (at) => before < at && k >= at;
          if (Math.random() < dt * (k < 0.8 ? 16 : 4)) dig(e.exit, 1, lerp(0.6, 1, e.size - 0.88));
          if (hit(0.05)) { dig(e.exit, 16, 1.2); noise('burst', e); } if (hit(0.1)) dig(e.exit, 9, 1.15);
          if (k > 0.24 && Math.random() < dt * 26 * (1 - k * 0.5)) shed(e, Math.random() < 0.5 ? 'skull' : Math.random() < 0.5 ? 'foreL' : 'foreR', 1);
          if (hit(0.9)) shed(e, 'skull', 5, 0.45); // shakes it out of his hair
          if (hit(0.2) || hit(0.28)) { dig(walk(e.up, e.heading, 0.6 * e.size, tmp), 3, 0.5); noise('scrape', e); }
          if (hit(0.36)) { dig(e.exit, 6, 0.8); noise('strain', e); }
          if (hit(0.7)) { dig(walk(e.up, e.heading, 0.7 * e.size, tmp), 5, 0.7); noise('groan', e, 1.2); }
          {
            flatten(aim.copy(pip.up).sub(e.up), e.up);
            const rate = k < 0.3 ? 2 : 0.9;
            e.heading.applyAxisAngle(e.up, clamp(signedAngle(e.heading, aim, e.up), -rate * dt, rate * dt));
          }
          // Running into his hands is as bad as being run down
          if (e.daze > 0) e.daze -= dt;
          else if (playing && !pip.safe && !learning(e) && k > 0.3 && alt < 0.5 * e.size && alt > -0.9 && metres(walk(e.up, e.heading, 0.75 * e.size, tmp), pip.up) < 0.2 + 0.32 * e.size) { take(e, pip); k = 0; }
          else if (k >= 1) {
            e.t = 0; e.mode = 'run';
            e.speed = speedOf(e.order.usd, distance, e.who);
            settle(e, walk(e.up, e.heading, OUT * e.size, next), dt); // he is standing in front of the hole now
            if (pip.safe) mischief(e, pip.up);
          }
        } else if (e.mode === 'run') {
          const gap = metres(e.up, pip.up);
          e.shove -= dt; e.tripWait -= dt;
          if (e.trip > 0) e.trip = Math.max(0, e.trip - dt);
          if (e.shoved > 0) e.shoved = Math.max(0, e.shoved - dt);
          if ((e.moan -= dt) <= 0) { e.moan = 2.6 + Math.random() * 4.5; noise('groan', e); }
          if (e.slow > 0) e.slow -= dt;
          if (e.jeer > 0) { e.jeer -= dt; e.still = true; e.zombie.lunge = 0; e.slash = e.fire = 0; if (e.scaling === null) { e.fly = 0; feet(e, dt); } if ((e.moan -= dt) <= 0) { e.moan = 0.35; noise('groan', e, 0.9, 1.7); } } // doubled up laughing at the ones on the floor
          else if (e.daze > 0) { e.daze -= dt; e.still = true; e.zombie.lunge = 0; if (e.scaling === null) { e.fly = 0; feet(e, dt); } e.heading.applyAxisAngle(e.up, Math.sin(time * 9 + e.size * 7) * 1.4 * dt); } // seeing stars
          else if (e.who === 'ninjacat' && e.cool <= 0 && feud(e, pip.up)) { /* something better to do */ }
          else if (lost(e, dt, pip, gap)) { clear(e); continue; } // left too far behind to matter
          else if (chase(e, dt, pip, alt, gap)) take(e, pip);
          else if (pip.safe) quarrel(e, pip.up);
        } else if (e.mode === 'dance') { // to his place on the floor, then whatever the music says
          const far = metres(e.up, e.spot); e.here = far < 0.4 || (e.here && far < 1.2);
          if (!e.here) { flatten(aim.copy(e.spot).sub(e.up), e.up); e.heading.applyAxisAngle(e.up, clamp(signedAngle(e.heading, aim, e.up), -7 * dt, 7 * dt)); settle(e, walk(e.up, e.heading, Math.min(5.5, far * 2.5 + 1) * dt, next), dt); e.still = false; }
          else { e.still = true; face(e, pip.at || pip.up, 4, dt); }
          if (!e.here && (e.t > 7 || e.blocked && e.t > 2.5)) { e.mode = 'run'; e.place = -1; e.shy = 12; } // could not find the door: he goes back to what he was doing, and nobody is put on the floor out of the air
          feet(e, dt); k = e.tired; e.zombie.lunge = 0;
        } else if (e.mode === 'stage') { e.still = true; k = e.cast.k; // the ending: every one of them is told where to stand and what to do
        } else if (e.mode === 'faint') { // flat on his back
          e.faint = Math.min(1, e.faint + dt / 0.75); e.still = true; feet(e, dt); k = 2;
          if (e.t > 10) { e.mode = 'run'; e.faint = 0; e.daze = 2; e.t = 1; }
        } else if (e.plan) {
          if (!pip.safe && !e.plan.free) release(e); else act(e, dt, pip);
          k = e.t;
        } else if (e.mode === 'gloat') { k = e.t; if (e.who === 'xiii') e.zombie.grip = e.t < 1.42 ? malletSwing(e.t) : null; e.zombie.act = actFor(e.size, e.doing || (e.doing = {})); } // his hands are on whatever is doing it

        if (e.shy > 0) e.shy -= dt;
        const away = metres(e.up, pip.up); if (e.mode === 'run') nearest = Math.min(nearest, away);
        e.away = away;
        if (e.mode === 'run' && e.ground && e.zombie === e.man && e.tread !== e.zombie.tread) {
          e.tread = e.zombie.tread;
          if (away < 30 && !e.still && e.alt < 0.05) onFoot(e.up, e.heading, e.tread % 2 ? 1 : -1, 0.3 * e.size, 0.1 * e.size);
          if (e.size > 3 && !e.still && e.t > 0.4) { // the ground feels every step of the giants
            noise('stomp', e, 0.35 * e.size); onStomp(e.size / 5 * Math.exp(-away / (4 * e.size))); if (e.size > 4) dig(e.up, 3, 0.6);
          }
        }
        const up = e.scaling !== null && e.zombie === e.beast;
        if (e.mode !== 'cling') e.tilt = clamp(e.tilt + (up ? 8 : -9) * dt, 0, 1);
        e.zombie.slash = e.mode === 'run' || e.mode === 'gloat' ? e.slash : 0; e.zombie.aim = e.mode === 'run' && e.fire > 0 ? 1 : 0;
        if (e.mode === 'gloat' && swordsman(e.who)) { e.slash = strokeAt(e.t); e.zombie.slash = e.slash; if (e.slash > 0 && e.t < 0.5) weapons.streak(e, e.zombie.sword); } // three strokes, one for each cut
        e.zombie.windup = e.brace ? 1 - e.brace / (e.who === 'kira' ? .38 : .52) : 0;
        e.zombie.stumble = e.trip;
        e.zombie.shoulder = e.shove > 1.95 ? Math.sin((2.4 - e.shove) * Math.PI / .45) : 0;
        // Long legs take long strides
        const feuding = e.plan && e.zombie === e.man ? (e.mode === 'go' || e.mode === 'brawl' ? 'run' : 'laugh') : null; // a two-legged one in a quarrel: he runs to it, and then he laughs
        const staged = e.mode === 'stage' ? e.cast : null;
        // A slow frame can have six physics substeps. Accumulate ordinary
        // strides until the picture is drawn. Never defer a weapon, climb,
        // lunge or jump. Movement and contacts use every substep.
        const offscreen = !e.inView && away > 10 + 3 * e.size;
        const stride = offscreen ? 5 : e.seen > (this.sparse ? 9 : this.emergency ? 15 : 34) ? 2 : 1;
        const elapsed = dt + e.animDebt;
        const skipPose = (this.lean && intermediate && elapsed < .068 && !e.plan && e.lunge <= 0 && e.jeer <= 0) ||
          (stride > 1 && (frameIndex + e.n) % stride && elapsed < (offscreen ? 0.08 : 0.034));
        if (skipPose && e.mode === 'run' && e.ground && e.scaling === null && e.fly <= 0 && e.fire <= 0 && e.slash <= 0 && e.size <= 3) {
          e.animDebt = elapsed;
          // AI and contact checks above already advanced on this substep.
          // The next visible pose uses the current position and orientation.
          if (intermediate && e.pitReady && !e.tree && e.grow === 1) continue;
        } else {
          e.animDebt = 0;
          if (staged) e.zombie.update(elapsed * staged.rate, e.zombie === e.beast ? (staged.pose === 'run' ? 'run' : 'greet') : staged.pose, k, staged.speed, time); else
          if (e.scaling !== null && e.zombie === e.man && !feuding) e.zombie.update(elapsed, 'climb', e.mantle > 0 ? e.mantle : 0.25 + 0.045 * Math.sin(time * 4.5 + e.n), 1, time); else
          e.zombie.update(elapsed / Math.sqrt(Math.max(1, e.size / 1.6)), feuding ? feuding : e.mode === 'run' && e.jeer > 0 && e.zombie === e.man ? 'laugh' : e.mode === 'dance' || e.mode === 'faint' ? (e.mode === 'dance' && !e.here ? 'run' : 'dance') : up ? 'go' : e.mode === 'cling' ? (e.alt < e.plan.high ? 'go' : 'greet') : e.still && e.mode === 'run' && e.zombie === e.beast ? 'greet' : e.mode, e.mode === 'cling' ? e.t : k, up || e.mode === 'cling' ? 5 : e.mode === 'go' ? e.pace : e.fire > 0 ? 1.2 : e.still ? 0.25 : e.brace || e.rush || e.trip || e.shoved ? e.now : e.speed, time);
        }
        if (e.mode === 'cling') { // flat against the bark
          const [x, z, r] = e.plan.line.on(e.alt); right.crossVectors(e.up, e.heading);
          surfacePoint(e.up, e.alt, pos).addScaledVector(right, x).addScaledVector(e.heading, z - r + 0.2 * e.size);
        } else { const heave = e.scaling !== null && e.zombie === e.man; surfacePoint(e.up, heave ? (e.mantle > 0 ? e.scaling : Math.min(e.scaling, e.alt + 1.75 * e.size)) : e.alt, pos); if (e.tilt > 0) pos.addScaledVector(e.heading, 0.3 * e.tilt); }
        right.crossVectors(e.up, e.heading);
        e.zombie.root.position.copy(pos);
        if (e.faint > 0) pos.addScaledVector(e.up, 0.16 * e.size * e.faint);
        if (staged && staged.lift) e.zombie.root.position.addScaledVector(e.up, staged.lift);
        if (e.tilt > 0 || e.fly > 0 || e.faint > 0 || (staged && staged.pitch)) { // up a wall, nose first through the air, flat on his back, or on his face
          const a = staged && staged.pitch ? -staged.pitch : e.faint > 0 ? smoothstep(e.faint, 0, 1) ** 2 * 1.5 : e.fly > 0 ? clamp(Math.atan2(e.vy, e.leap), -0.9, 0.8) : smoothstep(e.tilt, 0, 1) * Math.PI / 2, c = Math.cos(a), s = Math.sin(a);
          m.makeBasis(right, spot.copy(e.up).multiplyScalar(c).addScaledVector(e.heading, -s), tmp.copy(e.heading).multiplyScalar(c).addScaledVector(e.up, s));
        } else m.makeBasis(right, e.up, e.heading);
        e.zombie.root.quaternion.setFromRotationMatrix(m);
        e.grow = Math.min(1, e.grow + dt * 5);
        // How wide the mouth stands open
        const g = 0.98 * e.size;
        let cut = g;
        if (staged) {
          // Apply world targets only after this frame's floor, pitch and lift.
          if (staged.watch) e.zombie.watch(staged.watch, staged.watchWeight);
          if (staged.grip && e.zombie === e.man) e.man.catchFeet(staged.grip, staged.gripWeight);
          e.pit.visible = e.hole.visible = false;
          continue;
        }
        if (e.tree) { // a hollow in the trunk
          side.crossVectors(e.exit, e.face);
          e.hole.matrix.makeBasis(side, e.face, tmp.copy(e.exit).negate()).scale(one.setScalar(Math.max(0.01, e.grow) * g * 0.36 / e.size)).setPosition(e.knot);
          e.hole.matrixWorldNeedsUpdate = true;
        } else if (!e.pitReady) {
          const swell = e.mode === 'climb' ? smoothstep(k, 0, 0.045) : 1; // the turf lifts and shakes before it goes
          e.open.uOpen.value = e.mode === 'climb' ? clamp((k - 0.04) / 0.2, 0, 1) : 1;
          e.open.uGlow.value = e.mode === 'climb' ? 1.5 * (1 - smoothstep(k, 0.12, 0.6)) : 0;
          e.pit.matrix.copy(e.lie).scale(one.set(g, g * (0.25 + 0.75 * swell), g));
          if (e.mode === 'climb' && k < 0.06) e.pit.matrix.multiply(m.makeRotationY(Math.sin(time * 70) * 0.02));
          e.pit.matrixWorldNeedsUpdate = true;
          cut = g * swell;
          e.cutRadius2 = (0.95 * cut) ** 2;
          e.pitReady = e.mode !== 'climb';
        }
      }

      if (attacker && !caught) {
        perfectWait = 3.5;
        onPerfect(perfectKind, attacker);
      }
      props.update(dt, time);
      weapons.update(dt, time, playing && !pip.safe ? surfacePoint(pip.up, alt + 0.6, body3) : null, (at) => { sound.play('slap', { at }); onPaid?.(); });
      // Money on the ground is slippery, for him and for them alike
      if (weapons.littered) {
        if (playing && !pip.safe && pip.grounded && pip.speed > 3 && weapons.under(surfacePoint(pip.up, alt + 0.05, body3), 0.36)) onSlip?.();
        for (const e of pool) if (e.mode === 'run' && e.ground && e.zombie === e.man && !(e.daze > 0) && e.fire <= 0 && !e.still && weapons.under(surfacePoint(e.up, e.alt + 0.05, body3), 0.3 * e.size)) { e.daze = 1.2; e.slow = 2.5; e.slash = 0; noise('strain', e, 0.9); dig(e.up, 4, 0.5); }
      }
      if (!debris) return;
      let moving = 0;
      for (let i = 0; i < bits.length; i++) {
        const b = bits[i];
        if (b.life <= 0) continue;
        b.life -= dt;
        if (b.life <= 0) continue;
        one.copy(b.p).normalize();
        b.v.addScaledVector(one, -15 * dt);
        b.p.addScaledVector(b.v, dt);
        const s = b.s * clamp(b.life * 4, 0, 1);
        clods.setMatrixAt(moving++, m.compose(b.p, q.setFromAxisAngle(axis, b.life * 9 + i), push.setScalar(s)));
      }
      clods.count = moving;
      clods.visible = debris = moving > 0;
      if (moving) {
        clods.instanceMatrix.clearUpdateRanges();
        clods.instanceMatrix.addUpdateRange(0, moving * 16);
        clods.instanceMatrix.needsUpdate = true;
      }
    },
  };
}
