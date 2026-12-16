// Every order on the chain raises a Benny the moment it arrives. Small ones
// shuffle; the bigger the order, the bigger, faster and more tireless he is.
import * as THREE from 'three';
import { R, surfacePoint, flatten, walk, signedAngle, anyTangent, standMatrix } from './sphere.js';
import { createBenny, BENNY_HEIGHT, NEAR, FAR } from './benny.js';
import { uniforms } from './materials.js';

const { lerp, clamp, smoothstep } = THREE.MathUtils;
const POOL = 18;
const CLIMB = 1.5, TIRED = 1.5, SINK = 1.3;

const power = (usd) => Math.log10(Math.max(1, usd)); // $1 → 0, $1,000 → 3
export const sizeOf = (usd) => clamp(0.88 + 0.2 * power(usd), 0.88, 2);
const speedOf = (usd, distance) => Math.min(10.8, (2.1 + 2.3 * power(usd)) * lerp(0.7, 1, clamp(distance / 300, 0, 1)) + Math.min(2.6, distance / 500));
export const dollars = (usd) => (usd < 10 ? '$' + usd.toFixed(2) : '$' + Math.round(usd).toLocaleString('en-US'));

function createTag() {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 176;
  const x = c.getContext('2d'), map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false, fog: false, toneMapped: false }));
  sprite.center.set(0.5, 0);
  return {
    sprite,
    write(order) {
      x.clearRect(0, 0, 512, 176);
      x.textAlign = 'center'; x.lineJoin = 'round'; x.strokeStyle = 'rgba(4,9,18,.85)';
      const line = (t, font, y, w, color) => { x.font = font; x.lineWidth = w; x.strokeText(t, 256, y, 490); x.fillStyle = color; x.fillText(t, 256, y, 490); };
      line(dollars(order.usd), '700 104px "Grenze Gotisch", serif', 92, 14, '#e6edf5');
      line(`${order.side} ${order.ticker}`, '500 46px "Barlow Condensed", sans-serif', 150, 9, order.side === 'buy' ? '#7fe3a1' : '#ff8d80');
      map.needsUpdate = true;
    },
  };
}

// A low ring of torn-up soil with a dark hole in the middle
function holeGeometry() {
  const g = new THREE.TorusGeometry(0.62, 0.2, 9, 30).rotateX(-Math.PI / 2), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const a = Math.atan2(p.getZ(i), p.getX(i)), n = 1 + 0.16 * Math.sin(a * 5 + 1) + 0.1 * Math.sin(a * 11);
    p.setXYZ(i, p.getX(i) * n, p.getY(i) * (0.8 + 0.5 * Math.sin(a * 7) ** 2), p.getZ(i) * n);
  }
  g.computeVertexNormals();
  return g;
}

export function createEnemies(scene, world, { onCatch, eye }) {
  const soil = new THREE.MeshStandardMaterial({ color: '#5a4a44', roughness: 1 });
  const pitch = new THREE.MeshBasicMaterial({ color: '#04050f' });
  const ring = holeGeometry(), disc = new THREE.CircleGeometry(0.62, 26).rotateX(-Math.PI / 2);

  const pool = Array.from({ length: POOL }, () => {
    const benny = createBenny(), tag = createTag(), hole = new THREE.Group();
    const rim = new THREE.Mesh(ring, soil), dark = new THREE.Mesh(disc, pitch);
    rim.receiveShadow = rim.castShadow = true; dark.position.y = 0.05;
    hole.add(rim, dark);
    scene.add(benny.root, tag.sprite, hole);
    return { benny, tag, hole, mode: 'off', t: 0, up: new THREE.Vector3(), heading: new THREE.Vector3(), exit: new THREE.Vector3(), order: null, size: 1, speed: 9, life: 0, grow: 0 };
  });
  const clear = (e) => { e.mode = 'off'; e.benny.root.visible = e.tag.sprite.visible = e.hole.visible = false; };
  pool.forEach(clear);

  // Flying clods of earth
  const CLODS = 220;
  const clods = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.1, 0), soil, CLODS);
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

  let hit = 0, prey = null, hunting = false, near = 20;
  const side = new THREE.Vector3(), aim = new THREE.Vector3(), push = new THREE.Vector3(), next = new THREE.Vector3(), tmp = new THREE.Vector3(), right = new THREE.Vector3(), pos = new THREE.Vector3();
  const metres = (a, b) => a.distanceTo(b) * R;

  const free = (dir) => pool.every((e) => e.mode === 'off' || metres(e.exit, dir) > 2.6);
  // Somewhere ahead of Pip: in front of a headstone if one is handy, otherwise
  // straight out of the ground.
  function findExit(pip, heading) {
    let best = null, score = Infinity;
    if (Math.random() < 0.5) for (const g of world.tombs) {
      const d = metres(g.dir, pip);
      if (d < near || d > 38) continue;
      flatten(tmp.copy(g.dir).sub(pip), pip);
      const a = Math.abs(signedAngle(heading, tmp, pip));
      if (a > 0.9 || !free(g.dir)) continue;
      const s = Math.random();
      if (s < score) { score = s; best = g; }
    }
    if (best) return best.dir;
    let dir;
    for (let i = 0; i < 16; i++) {
      tmp.copy(heading).applyAxisAngle(pip, (Math.random() - 0.5) * 2 * (1.15 + i * 0.03));
      dir = walk(pip, tmp, near + Math.random() * (37 - near));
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
    Object.assign(e, { order, mode: 'climb', t: 0, grow: 0, size: sizeOf(order.usd) });
    e.up.copy(exit); e.exit.copy(exit);
    flatten(e.heading.copy(pip).sub(exit), exit);
    e.benny.reset(); e.benny.rig.scale.setScalar(e.size);
    e.hole.matrixAutoUpdate = false;
    e.tag.write(order);
    e.benny.root.visible = e.tag.sprite.visible = e.hole.visible = true;
    e.life = 8 + 2 * power(order.usd);
    // The ground lights up where the order landed
    uniforms.uHits.value[hit++ % uniforms.uHits.value.length].set(exit.x, exit.y, exit.z, uniforms.uTime.value);
    dig(exit, 9, 1.1);
  }

  function chase(e, dt, pip, alt) {
    const gap = metres(e.up, pip.up);
    // Run to where Pip will be, not where he is
    walk(pip.up, pip.heading, pip.speed * clamp(gap / 24, 0, 0.9), aim);
    flatten(aim.sub(e.up), e.up);
    const turn = (e.speed < 5 ? 1.1 : lerp(1.9, 1.25, clamp((e.size - 0.88) / 1.1, 0, 1))) * (gap < 4 ? 0.65 : 1);
    e.heading.applyAxisAngle(e.up, clamp(signedAngle(e.heading, aim, e.up), -turn * dt, turn * dt));
    const pace = e.speed * smoothstep(e.t, 0, 0.7);
    walk(e.up, e.heading, pace * dt, next);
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
    return metres(e.up, pip.up) < 0.26 + 0.26 * e.size && alt < e.size * BENNY_HEIGHT * 0.74;
  }

  return {
    pool,
    // An order just landed on the chain
    offer(order) { if (hunting) rise(order, prey.up, prey.heading); },
    // Draw everyone once while loading, so the first Benny doesn't stall the game.
    warm(draw) {
      const meshes = [];
      for (const e of pool) {
        e.benny.root.visible = e.tag.sprite.visible = e.hole.visible = true;
        for (const part of [e.benny.root, e.tag.sprite, e.hole]) part.traverse((o) => { if (o.frustumCulled) { o.frustumCulled = false; meshes.push(o); } });
      }
      draw();
      pool.forEach((e) => e.benny.detail(FAR));
      draw();
      meshes.forEach((o) => { o.frustumCulled = true; });
      pool.forEach(clear);
    },
    reset() { pool.forEach(clear); },
    // pip: { up, heading, speed }, playing: is anyone there to hunt
    update(dt, time, pip, { playing, alt, distance }) {
      prey = pip; hunting = playing;
      near = distance < 80 ? 29 : 20; // a little more room while the run is young

      for (const e of pool) {
        if (e.mode === 'off') continue;
        e.t += dt;
        let k = 0;
        if (e.mode === 'climb') {
          k = e.t / CLIMB;
          if (Math.random() < dt * (k < 0.75 ? 30 : 4)) dig(e.exit, 1, lerp(0.7, 1.1, e.size - 0.88));
          if (k > 0.35 && k - dt / CLIMB <= 0.35) dig(e.exit, 8, 1.1);
          flatten(aim.copy(pip.up).sub(e.up), e.up);
          e.heading.applyAxisAngle(e.up, clamp(signedAngle(e.heading, aim, e.up), -2 * dt, 2 * dt));
          if (k >= 1) { e.mode = 'run'; e.t = 0; e.speed = speedOf(e.order.usd, distance); }
        } else if (e.mode === 'run') {
          if (playing && chase(e, dt, pip, alt)) {
            onCatch(e);
            e.mode = 'gloat'; e.t = 0;
            // step back so the fresh grave can be seen
            flatten(aim.copy(e.up).sub(pip.up), pip.up);
            walk(pip.up, aim, 1.15 + 0.35 * e.size, e.up);
            flatten(e.heading.copy(pip.up).sub(e.up), e.up);
          } else if (!playing || e.t > e.life || metres(e.up, pip.up) > 45) { e.mode = 'tired'; e.t = 0; }
        } else if (e.mode === 'gloat') k = e.t;
        else if (e.mode === 'tired') { k = e.t / TIRED; if (k >= 1) { e.mode = 'sink'; e.t = 0; e.exit.copy(e.up); e.grow = 0; } }
        else if (e.mode === 'sink') {
          k = e.t / SINK;
          if (Math.random() < dt * 22) dig(e.up, 1, 0.7);
          if (k >= 1.25) { clear(e); continue; }
          k = Math.min(1, k);
        }

        const away = metres(e.up, pip.up), body = e.benny.mesh;
        e.benny.detail(away < 11 ? NEAR : FAR);
        body.castShadow = away < 24;
        e.benny.update(dt, e.mode, k, e.speed, time);
        surfacePoint(e.up, 0, pos);
        right.crossVectors(e.up, e.heading);
        e.benny.root.position.copy(pos);
        e.benny.root.quaternion.setFromRotationMatrix(m.makeBasis(right, e.up, e.heading));
        const shown = e.mode === 'climb' ? smoothstep(k, 0.05, 0.3) : e.mode === 'sink' ? 1 - k : 1;
        e.tag.sprite.position.copy(pos).addScaledVector(e.up, e.size * BENNY_HEIGHT * (e.mode === 'climb' ? lerp(0.45, 1.16, smoothstep(k, 0.3, 0.86)) : 1.16));
        // Labels stay small on screen, even when he is right behind the camera's back
        e.tag.sprite.scale.set(1.05, 0.36, 1).multiplyScalar((0.8 + e.size * 0.3) * clamp(eye.distanceTo(pos) / 13, 0.35, 1.15));
        e.tag.sprite.material.opacity = shown * (1 - smoothstep(away, 26, 36));
        e.grow = Math.min(1, e.grow + dt * 2.4);
        const far = metres(e.exit, e.up) > 0.5 && e.mode !== 'sink';
        const g = Math.max(0.01, e.grow * (0.75 + 0.45 * e.size) * (e.mode === 'sink' ? 1 - smoothstep(k, 0.8, 1) * 0.9 : 1));
        if (!far || e.mode !== 'off') e.hole.matrix.copy(standMatrix(e.exit, anyTangent(e.exit), new THREE.Vector3(g, g, g), 0.02));
        e.hole.matrixWorldNeedsUpdate = true;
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
