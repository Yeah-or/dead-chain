// Every order on the chain raises a zombie the moment it arrives: Benny for a
// buy, Nonja for a sell. Small ones shuffle; the bigger the order, the bigger,
// faster and more tireless he is.
import * as THREE from 'three';
import { R, surfacePoint, flatten, walk, signedAngle, standMatrix } from './sphere.js';
import { createZombie, wardrobe, OUT, HEIGHT, NEAR, MIDDLE, FAR } from './zombie.js';
import { benny } from './benny.js';
import { nonja } from './nonja.js';
import { uniforms } from './materials.js';

const { lerp, clamp, smoothstep } = THREE.MathUtils;
const POOL = 18;
const CLIMB = 1.9, TIRED = 1.5, SINK = 1.3;

const power = (usd) => Math.log10(Math.max(1, usd)); // $1 → 0, $1,000 → 3
export const sizeOf = (usd) => (usd < 1 ? lerp(0.72, 0.88, usd) : Math.min(2, 0.88 + 0.2 * power(usd)));
// Getting out is hard work, a little less so for the big ones
const haste = (usd) => 1 + 0.12 * Math.min(4, power(usd));
const speedOf = (usd, distance) => Math.min(10.8, (2.1 + 2.3 * power(usd)) * lerp(0.7, 1, clamp(distance / 300, 0, 1)) + Math.min(2.6, distance / 500));
export const whoFor = (order) => (order.side === 'sell' ? 'nonja' : 'benny');
export const dollars = (usd) => (usd < 10 ? '$' + usd.toFixed(2) : '$' + Math.round(usd).toLocaleString('en-US'));

// A low ring of torn-up soil with a dark hole in the middle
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
  const ring = holeGeometry(), disc = new THREE.CircleGeometry(0.62, 26).rotateX(-Math.PI / 2);

  const clothes = wardrobe({ benny, nonja });
  const pool = Array.from({ length: POOL }, () => {
    const zombie = createZombie(clothes), hole = new THREE.Group();
    const rim = new THREE.Mesh(ring, soil), dark = new THREE.Mesh(disc, pitch);
    rim.receiveShadow = rim.castShadow = true; dark.position.y = 0.05;
    hole.add(rim, dark);
    scene.add(zombie.root, hole);
    return { zombie, hole, who: 'benny', mode: 'off', t: 0, up: new THREE.Vector3(), heading: new THREE.Vector3(), exit: new THREE.Vector3(), face: new THREE.Vector3(), order: null, size: 1, speed: 9, life: 0, grow: 0 };
  });
  const clear = (e) => { e.mode = 'off'; uniforms.uPits.value[pool.indexOf(e)].w = 0; e.zombie.root.visible = e.hole.visible = false; };
  pool.forEach(clear);

  // Flying clods of earth
  const CLODS = 220;
  const clods = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.058, 0), soil, CLODS);
  clods.frustumCulled = false; clods.castShadow = true;
  const bits = Array.from({ length: CLODS }, () => ({ life: 0, p: new THREE.Vector3(), v: new THREE.Vector3(), s: 1 }));
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), one = new THREE.Vector3(), axis = new THREE.Vector3(0.5, 0.7, 0.3).normalize();
  bits.forEach((_, i) => clods.setMatrixAt(i, m.makeScale(0, 0, 0)));
  scene.add(clods);
  let bitAt = 0;
  function dig(dir, n, force) {
    for (let i = 0; i < n; i++) {
      const b = bits[bitAt++ % bits.length], out = new THREE.Vector3().randomDirection();
      flatten(out, dir);
      surfacePoint(dir, 0.15, b.p).addScaledVector(out, 0.3 + Math.random() * 0.3);
      b.v.copy(dir).multiplyScalar((2.5 + Math.random() * 4) * force).addScaledVector(out, (0.8 + Math.random() * 2) * force);
      b.life = 1.1; b.s = 0.5 + Math.random() * 1.1;
    }
  }

  let hit = 0, nearest = 99, prey = null, hunting = false, near = 20;
  const side = new THREE.Vector3(), aim = new THREE.Vector3(), push = new THREE.Vector3(), next = new THREE.Vector3(), tmp = new THREE.Vector3(), right = new THREE.Vector3(), pos = new THREE.Vector3();
  // Sounds come from where he is; bigger ones are deeper and carry further
  const noise = (kind, e, gain = 1, rate = 1) => { surfacePoint(e.up, 0.5, spot); sound.play(kind, { at: spot, gain, rate: rate * (e.who === 'nonja' ? 1.16 : 1) * lerp(1.14, 0.7, clamp((e.size - 0.72) / 1.2, 0, 1)), reach: 7 + 4 * e.size }); };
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
    const exit = findExit(pip, heading);
    Object.assign(e, { order, mode: 'climb', t: 0, grow: 0, size: sizeOf(order.usd), haste: haste(order.usd) });
    e.up.copy(exit); e.exit.copy(exit);
    flatten(e.heading.copy(pip).sub(exit), exit);
    e.face.copy(e.heading);
    e.who = whoFor(order); e.zombie.wear(e.who); e.zombie.reset(); e.zombie.rig.scale.setScalar(e.size);
    e.hole.matrixAutoUpdate = false;
    e.zombie.root.visible = e.hole.visible = true;
    e.life = 18 + 4 * power(order.usd); e.lunge = 0;
    // The ground lights up where the order landed
    uniforms.uHits.value[hit++ % uniforms.uHits.value.length].set(exit.x, exit.y, exit.z, uniforms.uTime.value);
    dig(exit, 12, 1.1); noise('dig', e);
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

  function chase(e, dt, pip, alt) {
    const gap = metres(e.up, pip.up);
    // Run to where Pip will be, not where he is
    walk(pip.up, pip.heading, pip.speed * clamp(gap / 24, 0, 0.9), aim);
    flatten(aim.sub(e.up), e.up);
    const turn = (e.speed < 5 ? 1.1 : lerp(1.9, 1.25, clamp((e.size - 0.88) / 1.1, 0, 1))) * (gap < 4 ? 0.65 : 1);
    e.heading.applyAxisAngle(e.up, clamp(signedAngle(e.heading, aim, e.up), -turn * dt, turn * dt));
    // Out of the hole and straight at him; close in he throws himself forward
    e.lunge -= dt;
    if (gap < 3.6 && gap > 1 && e.lunge < -2.2 && e.heading.dot(aim) > 0.7 * aim.length()) { e.lunge = 0.55; noise('strain', e, 1.1); }
    const leap = e.lunge > 0 ? Math.sin((Math.PI * e.lunge) / 0.55) : 0;
    e.zombie.lunge = leap; e.zombie.close = smoothstep(7.5 - gap, 0, 3);
    const pace = e.speed * lerp(0.55, 1, smoothstep(e.t, 0, 0.4)) * (1 + 0.4 * leap);
    walk(e.up, e.heading, pace * dt, next);
    settle(e, next, dt);
    return metres(e.up, pip.up) < 0.26 + 0.26 * e.size && alt < e.size * HEIGHT * 0.74;
  }

  function take(e, pip) {
    onCatch(e);
    e.mode = 'gloat'; e.t = 0;
    // step back so the fresh grave can be seen
    flatten(aim.copy(e.up).sub(pip.up), pip.up);
    walk(pip.up, aim, 1.15 + 0.35 * e.size, e.up);
    flatten(e.heading.copy(pip.up).sub(e.up), e.up);
  }

  return {
    pool,
    get nearest() { return nearest; }, // metres to the closest one on his feet
    // An order just landed on the chain
    offer(order) { if (hunting) rise(order, prey.up, prey.speed < 2 ? prey.view : prey.heading); },
    // Draw everyone once while loading, so the first zombie doesn't stall the game.
    warm(draw) {
      const meshes = [];
      for (const e of pool) {
        e.zombie.root.visible = e.hole.visible = true;
        for (const part of [e.zombie.root, e.hole]) part.traverse((o) => { if (o.frustumCulled) { o.frustumCulled = false; meshes.push(o); } });
      }
      for (const who of Object.keys(clothes)) for (const level of [NEAR, MIDDLE, FAR]) { pool.forEach((e) => { e.zombie.wear(who); e.zombie.detail(level); }); draw(); }
      meshes.forEach((o) => { o.frustumCulled = true; });
      pool.forEach(clear);
    },
    reset() { pool.forEach(clear); },
    // pip: { up, heading, view, speed }, playing: is anyone there to hunt
    update(dt, time, pip, { playing, alt, distance }) {
      prey = pip; hunting = playing;
      near = distance < 80 ? 33 : 26; // a little more room while the run is young

      nearest = 99;
      for (const e of pool) {
        if (e.mode === 'off') continue;
        e.t += dt;
        let k = 0;
        if (e.mode === 'climb') {
          // Bursts out, hauls himself over the edge and comes up running
          const length = CLIMB / e.haste;
          const before = (e.t - dt) / length;
          k = Math.min(1, e.t / length);
          const hit = (at) => before < at && k >= at;
          if (Math.random() < dt * (k < 0.8 ? 16 : 4)) dig(e.exit, 1, lerp(0.6, 1, e.size - 0.88));
          if (hit(0.05) || hit(0.11)) dig(e.exit, 9, 1.15);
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
          }
        } else if (e.mode === 'run') {
          if ((e.moan -= dt) <= 0) { e.moan = 2.6 + Math.random() * 4.5; noise('groan', e); }
          if (playing && chase(e, dt, pip, alt)) {
            take(e, pip);
          } else if (!playing || e.t > e.life || metres(e.up, pip.up) > 45 || lost(e, pip)) { e.mode = 'tired'; e.t = 0; }
        } else if (e.mode === 'gloat') k = e.t;
        else if (e.mode === 'tired') { k = e.t / TIRED; if (k >= 1) { e.mode = 'sink'; e.t = 0; noise('dig', e, 0.7, 0.85); e.exit.copy(e.up); e.face.copy(e.heading); e.grow = 0; } }
        else if (e.mode === 'sink') {
          k = e.t / SINK;
          if (Math.random() < dt * 22) dig(e.up, 1, 0.7);
          if (k >= 1.25) { clear(e); continue; }
          k = Math.min(1, k);
        }

        const away = metres(e.up, pip.up); if (e.mode === 'run') nearest = Math.min(nearest, away);
        const body = e.zombie.mesh;
        const seen = eye.distanceTo(body.parent.position);
        e.zombie.detail(seen < 8.5 ? NEAR : seen < 18 ? MIDDLE : FAR);
        body.castShadow = away < 15;
        e.zombie.update(dt, e.mode, k, e.speed, time);
        surfacePoint(e.up, 0, pos);
        right.crossVectors(e.up, e.heading);
        e.zombie.root.position.copy(pos);
        e.zombie.root.quaternion.setFromRotationMatrix(m.makeBasis(right, e.up, e.heading));
        e.grow = Math.min(1, e.grow + dt * 5);
        const far = metres(e.exit, e.up) > 0.5 && e.mode !== 'sink';
        const g = Math.max(0.01, e.grow * 0.98 * e.size * (e.mode === 'sink' ? 1 - smoothstep(k, 0.8, 1) * 0.9 : 1));
        if (!far || e.mode !== 'off') e.hole.matrix.copy(standMatrix(e.exit, e.face, new THREE.Vector3(g, g, g), 0.02));
        e.hole.matrixWorldNeedsUpdate = true;
        surfacePoint(e.exit, 0, spot);
        uniforms.uPits.value[pool.indexOf(e)].set(spot.x, spot.y, spot.z, e.mode === 'off' ? 0 : (0.95 * g) ** 2);
      }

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
