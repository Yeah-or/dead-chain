// Every order on the chain raises a zombie the moment it arrives. Buy and sell
// orders have their own cast, see CAST. Small ones shuffle; the bigger the order, the bigger,
// faster and more tireless he is.
import * as THREE from 'three';
import { R, height, surfacePoint, flatten, walk, signedAngle, standMatrix } from './sphere.js';
import { createZombie, wardrobe, OUT, HEIGHT, NEAR, MIDDLE, FAR } from './zombie.js';
import { benny } from './benny.js';
import { nonja } from './nonja.js';
import { xiii } from './xiii.js';
import { createBeast, BONES as BEAST_BONES, LEAP } from './beast.js';
import { ninja } from './ninja.js';
import { kira } from './kira.js';
import { anonRed, anonDenim, anonBeanie, king } from './anons.js';
import { blockPale, blockKing, blockCross, blockSkull } from './blocks.js';
import { createProps } from './props.js';
import { uniforms } from './materials.js';
import { pitGeometry, pitMaterials } from './pit.js';

const { lerp, clamp, smoothstep } = THREE.MathUtils;
const POOL = 18;
const CLIMB = 2.05, DESCENT = 1.9, TIRED = 1.5, SINK = 1.3;

const power = (usd) => Math.log10(Math.max(1, usd)); // $1 → 0, $1,000 → 3
export const sizeOf = (usd) => (usd < 1 ? lerp(0.72, 0.88, usd) : Math.min(2, 0.88 + 0.2 * power(usd)));
const TALL = 1.35; // everyone on two legs towers over Pip; the cat and the dog keep their size
// Getting out is hard work, a little less so for the big ones
const haste = (usd) => 1 + 0.12 * Math.min(4, power(usd));
const speedOf = (usd, distance) => Math.min(10.8, (2.1 + 2.3 * power(usd)) * lerp(0.7, 1, clamp(distance / 300, 0, 1)) + Math.min(2.6, distance / 500));
const CAST = { sell: ['nonja', 'ninja', 'xiii', 'block'], buy: ['benny', 'kira', 'anon'], block: ['blockPale', 'blockKing', 'blockCross', 'blockSkull'], anon: ['anonRed', 'anonDenim', 'anonBeanie', 'king'] }, BEASTS = { ninja, kira };
// Everybody gets a turn before anybody comes twice
const bags = {};
const draw = (from) => {
  if (!bags[from]?.length) bags[from] = [...CAST[from]].sort(() => Math.random() - 0.5);
  const who = bags[from].pop();
  return CAST[who] ? draw(who) : who;
};
export const whoFor = (order) => draw(order.side === 'sell' ? 'sell' : 'buy');
// What each of them says when the others groan, and how high
const VOICE = { ninja: { groan: 'bark', strain: 'growl' }, kira: { groan: 'meow', strain: 'hiss' } }, PITCH = { nonja: 1.16, xiii: 0.9 };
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

export function createEnemies(scene, world, { onCatch, eye, sound }) {
  const soil = new THREE.MeshStandardMaterial({ color: '#5a4a44', roughness: 1 });
  const pitch = new THREE.MeshBasicMaterial({ color: '#04050f' });
  const pits = [5, 23].map((seed) => [pitGeometry(seed, false), pitGeometry(seed)]); // two kinds, each from afar and up close
  for (const g of pits.flat()) g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, -0.6, 0), 2.2);
  const ring = holeGeometry(), disc = new THREE.CircleGeometry(0.62, 26).rotateX(-Math.PI / 2);

  const clothes = wardrobe({ benny, nonja, xiii, anonRed, anonDenim, anonBeanie, king, blockPale, blockKing, blockCross, blockSkull }), furs = wardrobe(BEASTS, BEAST_BONES);
  const props = createProps(scene);
  const pool = Array.from({ length: POOL }, (_, n) => {
    const zombie = createZombie(clothes), beast = createBeast(furs), hole = new THREE.Group();
    const rim = new THREE.Mesh(ring, soil), dark = new THREE.Mesh(disc, pitch);
    rim.receiveShadow = rim.castShadow = true; dark.position.y = 0.05;
    hole.add(rim, dark);
    const mats = pitMaterials(), pit = new THREE.Mesh(pits[n % 2][0], mats.soil);
    pit.customDepthMaterial = mats.shadow; pit.castShadow = pit.receiveShadow = true; pit.matrixAutoUpdate = false;
    scene.add(zombie.root, beast.root, hole, pit);
    return { zombie, man: zombie, beast, hole, pit, open: mats.own, lie: new THREE.Matrix4(), tree: null, plan: null, cool: 0, who: 'benny', mode: 'off', t: 0, up: new THREE.Vector3(), heading: new THREE.Vector3(), exit: new THREE.Vector3(), face: new THREE.Vector3(), order: null, size: 1, bulk: 1, speed: 9, life: 0, grow: 0 };
  });
  const clear = (e) => { e.mode = 'off'; e.plan = e.tree = null; uniforms.uPits.value[pool.indexOf(e)].w = 0; e.man.root.visible = e.beast.root.visible = e.hole.visible = e.pit.visible = false; };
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
  bits.forEach((_, i) => clods.setMatrixAt(i, m.makeScale(0, 0, 0)));
  scene.add(clods);
  let bitAt = 0;
  function dig(dir, n, force, from = null) {
    for (let i = 0; i < n; i++) {
      const b = bits[bitAt++ % bits.length], out = new THREE.Vector3().randomDirection();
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
  }

  let hit = 0, nearest = 99, prey = null, hunting = false, near = 20;
  const side = new THREE.Vector3(), aim = new THREE.Vector3(), push = new THREE.Vector3(), next = new THREE.Vector3(), tmp = new THREE.Vector3(), right = new THREE.Vector3(), pos = new THREE.Vector3();
  // Sounds come from where he is; bigger ones are deeper and carry further
  const noise = (kind, e, gain = 1, rate = 1) => { surfacePoint(e.up, 0.5, spot); sound.play(VOICE[e.who]?.[kind] || kind, { at: spot, gain, rate: rate * (PITCH[e.who] || 1) * lerp(1.14, 0.7, clamp((e.size / e.bulk - 0.72) / 1.2, 0, 1)), reach: 7 + 4 * e.size }); };
  const spot = new THREE.Vector3();
  const metres = (a, b) => a.distanceTo(b) * R;

  // So far behind a running Pip that he will never be seen again
  const lost = (e, pip) => pip.speed > 5 && e.speed < pip.speed && metres(e.up, pip.up) > 24 && tmp.copy(e.up).sub(pip.up).dot(pip.view) < 0;
  const free = (dir) => pool.every((e) => e.mode === 'off' || metres(e.exit, dir) > 2.6);
  // Somewhere ahead of Pip: in front of a headstone if one is handy, otherwise
  // straight out of the ground.
  function findExit(pip, heading) {
    const still = prey.speed < 2, close = still ? 19 : near, far = still ? 35 : 44, spread = still ? 1.5 : 1;
    let best = null, score = Infinity;
    if (Math.random() < 0.5) for (const g of world.tombs) {
      const d = metres(g.dir, pip);
      if (d < close || d > far) continue;
      flatten(tmp.copy(g.dir).sub(pip), pip);
      const a = Math.abs(signedAngle(heading, tmp, pip));
      if (a > 0.9 * spread || !free(g.dir)) continue;
      const s = Math.random();
      if (s < score) { score = s; best = g; }
    }
    if (best) return best.dir;
    let dir;
    for (let i = 0; i < 16; i++) {
      tmp.copy(heading).applyAxisAngle(pip, (Math.random() - 0.5) * 2 * ((still ? 1.35 : 1) + i * 0.03));
      dir = walk(pip, tmp, close + Math.random() * (far - close));
      if (free(dir) && world.colliders.every((c) => metres(c.dir, dir) > c.r + 1.1)) break;
    }
    return dir;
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
      if (!world.colliders.every((c) => metres(c.dir, next) > c.r + 0.5)) continue;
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
  // Everyone is busy: the one Pip has left furthest behind makes room.
  function spare(pip, heading) {
    let pick = null, worst = -Infinity;
    for (const e of pool) {
      if (e.mode === 'off') return e;
      if (e.mode === 'gloat') continue;
      const d = metres(e.up, pip), behind = tmp.copy(e.up).sub(pip).dot(heading) < 0;
      const s = d + (behind ? 100 : 0) + (e.mode === 'sink' ? 30 : 0);
      if (s > worst) { worst = s; pick = e; }
    }
    return pick;
  }

  function rise(order, pip, heading) {
    const e = spare(pip, heading);
    if (e.mode !== 'off') clear(e);
    const who = whoFor(order), tree = who === 'ninja' ? findTree(pip, heading) : null, exit = tree?.dir || findExit(pip, heading);
    e.zombie = BEASTS[who] ? e.beast : e.man;
    Object.assign(e, { order, tree, plan: null, cool: 2 + Math.random() * 3, mode: tree ? 'tree' : 'climb', t: 0, grow: 0, bulk: BEASTS[who] ? 1 : TALL, size: sizeOf(order.usd) * (BEASTS[who] ? 1 : TALL), haste: haste(order.usd) });
    e.up.copy(exit); e.exit.copy(exit);
    flatten(e.heading.copy(pip).sub(exit), exit);
    e.face.copy(e.heading);
    e.who = who; e.zombie.wear(who); e.zombie.reset(); e.zombie.rig.scale.setScalar(e.size);
    e.hole.matrixAutoUpdate = false;
    e.zombie.root.visible = true; e.hole.visible = !!tree; e.pit.visible = !tree;
    e.zombie.mirror = Math.random() < 0.5;
    if (!tree) lay(e);
    if (tree) e.zombie.trunk = measure(e);
    e.life = 18 + 4 * power(order.usd); e.lunge = 0;
    // The ground lights up where the order landed
    uniforms.uHits.value[hit++ % uniforms.uHits.value.length].set(exit.x, exit.y, exit.z, uniforms.uTime.value);
    if (tree) { const [x, z, r] = e.zombie.trunk.on(e.zombie.trunk.top); e.knot = surfacePoint(exit, e.zombie.trunk.top).addScaledVector(right, x).addScaledVector(e.heading, z + r * 0.92); dig(exit, 12, 0.7, e.knot); } else dig(exit, 5, 0.5);
    noise('dig', e);
    e.moan = 0.4 + Math.random() * 2.5;
  }

  // Move to `next`, round headstones and past each other
  function settle(e, next, dt) {
    const body = 0.32 * e.size;
    for (const c of world.colliders) {
      if (c.h < 0.5) continue;
      const min = c.r + body;
      if (2 - 2 * c.dir.dot(next) > (min * min) / (R * R)) continue;
      flatten(push.copy(next).sub(c.dir), next);
      const head = e.heading.dot(push);
      if (head < -0.2) { // go round whichever side he is already leaning to
        side.crossVectors(push, next);
        e.heading.addScaledVector(side, (e.heading.dot(side) >= 0 ? 3.2 : -3.2) * dt);
      }
      next.copy(c.dir).multiplyScalar(R).addScaledVector(push, min).normalize();
    }
    for (const o of pool) {
      if (o === e || (o.mode !== 'run' && o.mode !== 'tired')) continue;
      const min = 0.4 * (o.size + e.size), d = metres(o.up, next);
      if (d < min && d > 1e-3) next.addScaledVector(flatten(push.copy(next).sub(o.up), next), ((min - d) * 0.5) / R).normalize();
    }
    e.up.copy(next);
    flatten(e.heading, e.up);
  }

  // --- Between crawling out and coming for Pip, the animals have other things
  // on their mind. e.plan: { act, other, spot, at }. They walk up ('go'), do it,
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
  // Fresh out of his tree: straight at Pip, or first things first?
  function mischief(e, pip) {
    if (e.who !== 'ninja' || metres(e.up, pip) < 9 || Math.random() < 0.4) return;
    const friend = pool.find((o) => o !== e && idle(o, 'ninja') && metres(o.up, e.up) < 15 && metres(o.up, pip) > 7);
    if (friend && Math.random() < 0.6) { sniffAt(e, friend); return; }
    const tree = closest(world.trees, e.up, 9), sprout = closest(world.sprouts, e.up, 9), t = sprout && (!tree || Math.random() < 0.5) ? sprout : tree;
    if (t) peeOn(e, t);
  }
  // Cat meets dog
  function quarrel(e, pip) {
    if (e.who !== 'kira' || e.cool > 0 || metres(e.up, pip) < 8) return;
    const dog = pool.find((o) => idle(o, 'ninja') && o.cool <= 0 && metres(o.up, e.up) < 18 && metres(o.up, pip) > 7);
    if (!dog) return;
    e.cool = 5;
    if (Math.random() < 0.2) return;
    start(e, 'go', { act: 'spat', other: dog }); start(dog, 'go', { act: 'spat', other: e });
  }
  function act(e, dt, pip) {
    const { act: what, other: o } = e.plan;
    if (metres(e.up, pip.up) < 4.5 || (o && o.plan?.other !== e) || e.t > 7) { release(e); return; }
    const beat = (every) => { if ((e.beat -= dt) > 0) return false; e.beat = every; return true; };
    if (e.mode === 'go') {
      const flee = what === 'flee', hunt = what === 'hunt';
      e.pace = flee || hunt ? 8.5 : what === 'spat' ? 6 : 3.6;
      if (flee) { // round and round, the dog on her tail
        if (e.t > 2.6) { release(e); return; }
        e.heading.applyAxisAngle(e.up, e.plan.way * 2.3 * dt);
        if (beat(0.6)) noise('strain', e, 1.1);
      } else {
        const goal = what === 'pee' ? e.plan.spot : what === 'sniff' ? walk(o.up, flatten(aim.copy(o.heading).negate(), o.up), 1.12 * (e.size + o.size) / 2, tmp) : o.up, left = metres(goal, e.up);
        face(e, goal, 7, dt);
        if (hunt) { e.pace *= left < 1.4 ? 0.75 : 1; if (beat(0.4)) noise('groan', e, 1.1); }
        else if (what === 'spat') { if (left < 1.62 * (e.size + o.size) / 2) { start(e, 'spat', e.plan); start(o, 'spat', o.plan); return; } }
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
          if (Math.random() < 0.6) { start(e, 'go', { act: 'flee', other: o, way: Math.random() < 0.5 ? 1 : -1 }); start(o, 'go', { act: 'hunt', other: e }); } else release(e);
        }
      }
    } else if (e.mode === 'greet') { if (o.mode === 'sniff' && beat(1.6)) noise('groan', e, 0.5, 1.2); }
  }

  function chase(e, dt, pip, alt) {
    const gap = metres(e.up, pip.up);
    // Run to where Pip will be, not where he is
    walk(pip.up, pip.heading, pip.speed * clamp(gap / 24, 0, 0.9), aim);
    flatten(aim.sub(e.up), e.up);
    const turn = (e.speed < 5 ? 1.1 : lerp(1.9, 1.25, clamp((e.size / e.bulk - 0.88) / 1.1, 0, 1))) * (gap < 4 ? 0.65 : 1);
    e.heading.applyAxisAngle(e.up, clamp(signedAngle(e.heading, aim, e.up), -turn * dt, turn * dt));
    // Out of the hole and straight at him; close in he throws himself forward
    e.lunge -= dt;
    if (gap < 3.6 && gap > 1 && e.lunge < -2.2 && e.heading.dot(aim) > 0.7 * aim.length()) { e.lunge = 0.55; noise('strain', e, 1.1); }
    const leap = e.lunge > 0 ? Math.sin((Math.PI * e.lunge) / 0.55) : 0;
    e.zombie.lunge = leap; e.zombie.close = smoothstep(7.5 - gap, 0, 3);
    const pace = e.speed * lerp(0.55, 1, smoothstep(e.t, 0, 0.4)) * (1 + 0.4 * leap);
    walk(e.up, e.heading, pace * dt, next);
    settle(e, next, dt);
    // Four legs reach further ahead, but are easier to jump over
    return metres(e.up, pip.up) < 0.26 + (e.zombie === e.beast ? 0.4 : 0.26) * e.size && alt < e.size * e.zombie.height * 0.74;
  }

  function take(e, pip) {
    if (e.plan) release(e);
    onCatch(e);
    e.mode = 'gloat'; e.t = 0;
    // step back so the fresh grave can be seen
    flatten(aim.copy(e.up).sub(pip.up), pip.up);
    walk(pip.up, aim, 1.15 + 0.35 * e.size, e.up);
    flatten(e.heading.copy(pip.up).sub(e.up), e.up);
  }

  return {
    pool,
    dig,
    // Light up the ground as if an order had landed there
    mark(dir) { uniforms.uHits.value[hit++ % uniforms.uHits.value.length].set(dir.x, dir.y, dir.z, uniforms.uTime.value); },
    get nearest() { return nearest; }, // metres to the closest one on his feet
    // An order just landed on the chain
    offer(order) { if (hunting) rise(order, prey.up, prey.speed < 2 ? prey.view : prey.heading); },
    // Draw everyone once while loading, so the first zombie doesn't stall the game.
    warm(draw) {
      const meshes = [];
      for (const e of pool) {
        e.man.root.visible = e.beast.root.visible = e.hole.visible = e.pit.visible = true;
        for (const part of [e.man.root, e.beast.root, e.hole, e.pit]) part.traverse((o) => { if (o.frustumCulled) { o.frustumCulled = false; meshes.push(o); } });
      }
      const men = Object.keys(clothes), beasts = Object.keys(furs);
      props.warm(true);
      pool.forEach((e, n) => { e.pit.geometry = pits[n % 2][1]; });
      men.forEach((who, i) => { for (const level of [NEAR, MIDDLE, FAR]) { pool.forEach((e) => { e.man.wear(who); e.man.detail(level); e.beast.wear(beasts[i % beasts.length]); e.beast.detail(level); }); draw(); } });
      props.warm(false);
      meshes.forEach((o) => { o.frustumCulled = true; });
      pool.forEach(clear);
    },
    reset() { pool.forEach(clear); props.reset(); },
    // pip: { up, heading, view, speed }, playing: is anyone there to hunt
    update(dt, time, pip, { playing, alt, distance }) {
      prey = pip; hunting = playing;
      near = distance < 80 ? 33 : 26; // a little more room while the run is young

      nearest = 99;
      for (const e of pool) {
        if (e.mode === 'off') continue;
        e.t += dt;
        let k = 0;
        e.cool -= dt;
        if (e.mode === 'tree') {
          // Out of a hollow, head first down the trunk, and off
          const before = (e.t - dt) / DESCENT, hit = (at) => before < at && k >= at;
          k = Math.min(1, e.t / DESCENT);
          if (k < 0.6 && Math.random() < dt * 14) dig(e.exit, 1, 0.4, e.knot);
          if (hit(0.1)) noise('groan', e); if (hit(0.3) || hit(0.5)) noise('scrape', e); if (hit(0.68)) noise('strain', e);
          if (k >= 1) {
            e.speed = speedOf(e.order.usd, distance); start(e, 'run');
            settle(e, walk(e.up, e.heading, LEAP, next), dt); dig(e.up, 6, 0.6);
            if (playing) mischief(e, pip.up);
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
          if (playing && k > 0.3 && alt < 0.5 * e.size && metres(walk(e.up, e.heading, 0.75 * e.size, tmp), pip.up) < 0.2 + 0.32 * e.size) { take(e, pip); k = 0; }
          else if (k >= 1) {
            e.t = 0; e.mode = 'run';
            e.speed = speedOf(e.order.usd, distance);
            settle(e, walk(e.up, e.heading, OUT * e.size, next), dt); // he is standing in front of the hole now
            if (playing) mischief(e, pip.up);
          }
        } else if (e.mode === 'run') {
          if ((e.moan -= dt) <= 0) { e.moan = 2.6 + Math.random() * 4.5; noise('groan', e); }
          if (playing && chase(e, dt, pip, alt)) {
            take(e, pip);
          } else if (!playing || e.t > e.life || metres(e.up, pip.up) > 45 || lost(e, pip)) { e.mode = 'tired'; e.t = 0; }
          else quarrel(e, pip.up);
        } else if (e.plan) {
          if (!playing || metres(e.up, pip.up) > 45) release(e); else act(e, dt, pip);
          k = e.t;
        } else if (e.mode === 'gloat') k = e.t;
        else if (e.mode === 'tired') { k = e.t / TIRED; if (k >= 1) { e.mode = 'sink'; e.t = 0; e.tree = null; noise('dig', e, 0.7, 0.85); e.exit.copy(e.up); e.face.copy(e.heading); e.grow = 0; lay(e); e.hole.visible = false; e.pit.visible = true; } }
        else if (e.mode === 'sink') {
          k = e.t / SINK;
          if (Math.random() < dt * 22) dig(e.up, 1, 0.7);
          if ((e.t - dt) / SINK < 0.45 && k >= 0.45) noise('scrape', e);
          if ((e.t - dt) / SINK < 1 && k >= 1) { dig(e.up, 10, 0.6); noise('dig', e, 0.6, 0.8); }
          if (k >= 1.25) { clear(e); continue; }
          k = Math.min(1, k);
        }

        const away = metres(e.up, pip.up); if (e.mode === 'run') nearest = Math.min(nearest, away);
        const body = e.zombie.mesh;
        const seen = eye.distanceTo(body.parent.position) / e.bulk;
        e.zombie.detail(seen < 8.5 ? NEAR : seen < 18 ? MIDDLE : FAR);
        body.castShadow = away < 15;
        e.zombie.update(dt, e.mode, k, e.mode === 'go' ? e.pace : e.speed, time);
        surfacePoint(e.up, 0, pos);
        right.crossVectors(e.up, e.heading);
        e.zombie.root.position.copy(pos);
        e.zombie.root.quaternion.setFromRotationMatrix(m.makeBasis(right, e.up, e.heading));
        e.grow = Math.min(1, e.grow + dt * 5);
        // How wide the mouth stands open: bursts when he climbs, gives way and
        // falls shut again when he sinks
        const sinking = e.mode === 'sink', shut = sinking ? smoothstep(e.t / SINK, 0.95, 1.22) : 0;
        const g = Math.max(0.01, (sinking ? smoothstep(e.t / SINK, 0, 0.22) * (1 - 0.97 * shut) : 1) * 0.98 * e.size);
        let cut = g;
        if (e.tree) { // a hollow in the trunk
          side.crossVectors(e.exit, e.face);
          e.hole.matrix.makeBasis(side, e.face, tmp.copy(e.exit).negate()).scale(one.setScalar(Math.max(0.01, e.grow) * g * 0.36 / e.size)).setPosition(e.knot);
          e.hole.matrixWorldNeedsUpdate = true;
        } else {
          const swell = e.mode === 'climb' ? smoothstep(k, 0, 0.045) : 1; // the turf lifts and shakes before it goes
          e.open.uOpen.value = e.mode === 'climb' ? clamp((k - 0.04) / 0.2, 0, 1) : 1;
          e.open.uTurf.value = sinking ? 0 : 1;
          e.open.uGlow.value = e.mode === 'climb' ? 1.5 * (1 - smoothstep(k, 0.12, 0.6)) : sinking ? 0.5 * (1 - shut) : 0;
          e.pit.matrix.copy(e.lie).scale(one.set(g, g * (0.25 + 0.75 * swell), g));
          if (e.mode === 'climb' && k < 0.06) e.pit.matrix.multiply(m.makeRotationY(Math.sin(time * 70) * 0.02));
          e.pit.matrixWorldNeedsUpdate = true;
          const range = eye.distanceTo(surfacePoint(e.exit, 0, spot));
          e.pit.geometry = pits[pool.indexOf(e) % 2][range < 15 ? 1 : 0]; e.pit.castShadow = range < 20;
          cut = g * swell;
        }
        surfacePoint(e.exit, 0, spot);
        uniforms.uPits.value[pool.indexOf(e)].set(spot.x, spot.y, spot.z, e.mode === 'off' || e.tree ? 0 : (0.95 * cut) ** 2);
      }

      props.update(dt, time);
      let moving = false;
      bits.forEach((b, i) => {
        if (b.life <= 0) return;
        moving = true;
        b.life -= dt;
        one.copy(b.p).normalize();
        b.v.addScaledVector(one, -15 * dt);
        b.p.addScaledVector(b.v, dt);
        const s = b.s * clamp(b.life * 4, 0, 1);
        clods.setMatrixAt(i, m.compose(b.p, q.setFromAxisAngle(axis, b.life * 9 + i), push.setScalar(s)));
      });
      if (moving) clods.instanceMatrix.needsUpdate = true;
    },
  };
}
