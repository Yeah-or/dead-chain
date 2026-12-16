// What the animals leave behind: a stream of drops, puddles, and the cloud of
// dust that swallows a cat and a dog having an argument.
import * as THREE from 'three';
import { R, height, flatten, standMatrix } from './sphere.js';

const { clamp, smoothstep } = THREE.MathUtils;

function starGeometry() {
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2, r = i % 2 ? 0.45 : 1; s[i ? 'lineTo' : 'moveTo'](Math.sin(a) * r, Math.cos(a) * r); }
  return new THREE.ExtrudeGeometry(s, { depth: 0.22, bevelEnabled: false }).translate(0, 0, -0.11);
}

// A lump of dust, so it reads as a cloud and not as a ball
function puffGeometry() {
  const g = new THREE.SphereGeometry(1, 20, 14), p = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const lumps = Math.abs(Math.sin(v.x * 3.1 + 1) * Math.sin(v.y * 3.4 + 2) * Math.sin(v.z * 3.2 + 0.5)) ** 0.5;
    v.multiplyScalar(0.78 + 0.34 * lumps); p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}

export function createProps(scene) {
  const DROPS = 120, PUFFS = 66, STARS = 15, POOLS = 5;
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), v = new THREE.Vector3(), x = new THREE.Vector3(), z = new THREE.Vector3(), up = new THREE.Vector3();
  const many = (g, mat, n) => { const o = new THREE.InstancedMesh(g, mat, n); o.frustumCulled = false; for (let i = 0; i < n; i++) o.setMatrixAt(i, m.makeScale(0, 0, 0)); o.visible = false; scene.add(o); return o; };
  const wetness = { color: '#d9d24a', emissive: '#8f8a10', emissiveIntensity: 0.5, roughness: 0.2 };
  const drops = many(new THREE.SphereGeometry(0.016, 7, 5), new THREE.MeshStandardMaterial(wetness), DROPS);
  const puffs = many(puffGeometry(), new THREE.MeshStandardMaterial({ color: '#c8bfc6', emissive: '#6b6888', emissiveIntensity: 0.35, roughness: 1 }), PUFFS);
  const stars = many(starGeometry(), new THREE.MeshStandardMaterial({ color: '#ffd34d', emissive: '#ffb300', emissiveIntensity: 0.9 }), STARS);
  puffs.castShadow = true;
  const bits = Array.from({ length: DROPS }, () => ({ life: 0, p: new THREE.Vector3(), v: new THREE.Vector3() }));
  let at = 0, owed = 0, poolAt = 0, clouds = [], shown = 0;
  const pools = Array.from({ length: POOLS }, () => {
    const o = new THREE.Mesh(new THREE.CircleGeometry(1, 26).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ ...wetness, roughness: 0.08, transparent: true, depthWrite: false }));
    o.matrixAutoUpdate = false; o.visible = false; o.receiveShadow = true; scene.add(o);
    return { o, t: 99, dir: null, f: null, r: 1 };
  });

  return {
    // from: where, out: which way he is aiming
    drop(from, out, dir, dt) {
      owed += dt * 95;
      for (; owed >= 1; owed--) {
        const b = bits[at++ % DROPS];
        b.p.copy(from).addScaledVector(dir, (Math.random() - 0.5) * 0.02);
        b.v.copy(out).multiplyScalar(1.25 + Math.random() * 0.2).addScaledVector(dir, 0.9 + Math.random() * 0.15); b.life = 1.2;
      }
    },
    puddle(dir, heading, r) { const u = pools[poolAt++ % POOLS]; u.dir = dir.clone(); u.f = heading.clone(); u.r = r; u.t = 0; u.o.visible = true; },
    // Call every frame while they fight; k: 0..1
    cloud(dir, size, k) { clouds.push({ dir: dir.clone(), size, k }); },
    reset() { bits.forEach((b) => { b.life = 0; }); pools.forEach((u) => { u.t = 99; u.o.visible = false; }); clouds = []; drops.visible = puffs.visible = stars.visible = false; },
    warm(on) { drops.visible = puffs.visible = stars.visible = on; pools.forEach((u) => { u.o.visible = on; }); },
    update(dt, time) {
      let wet = false;
      bits.forEach((b, i) => {
        if (b.life <= 0) return;
        wet = true;
        b.life -= dt;
        up.copy(b.p).normalize();
        b.v.addScaledVector(up, -9 * dt); b.p.addScaledVector(b.v, dt);
        if (b.p.length() < R + height(up) + 0.02) b.life = 0;
        drops.setMatrixAt(i, b.life > 0 ? m.compose(b.p, q.identity(), v.setScalar(0.7 + (i % 3) * 0.25)) : m.makeScale(0, 0, 0));
      });
      if (wet) drops.instanceMatrix.needsUpdate = true;
      drops.visible = wet;
      for (const u of pools) {
        if (!u.o.visible) continue;
        u.t += dt;
        u.o.material.opacity = 0.75 * (1 - smoothstep(u.t, 7, 10));
        const r = u.r * Math.max(0.01, smoothstep(u.t, 0.1, 1.6));
        u.o.matrix.copy(standMatrix(u.dir, u.f, v.set(r, 1, r * 0.72), 0.035)); u.o.matrixWorldNeedsUpdate = true;
        if (u.t > 10) u.o.visible = false;
      }
      // Puffs boil up and over, stars fly off
      let n = 0, s = 0;
      for (const c of clouds) {
        if (n + 22 > PUFFS) break;
        x.set(0.3, 0.5, 0.8); flatten(x, c.dir); z.crossVectors(x, c.dir);
        const big = c.size * smoothstep(c.k, 0, 0.12) * (1 - smoothstep(c.k, 0.9, 1)), base = R + height(c.dir);
        const put = (a, r, h, o) => o.copy(c.dir).multiplyScalar(base + h * c.size).addScaledVector(x, Math.cos(a) * r * c.size).addScaledVector(z, Math.sin(a) * r * c.size);
        for (let i = 0; i < 22; i++) {
          const a = i * 2.4 + time * (i % 2 ? 5 : -4), t = (time * 1.9 + i * 0.37) % 1;
          put(a, 0.42 + 0.2 * Math.sin(i * 5 + time * 9), 0.25 + 0.75 * ((i % 4) / 3) + 0.1 * Math.sin(time * 14 + i * 2), p);
          puffs.setMatrixAt(n++, m.compose(p, q.setFromAxisAngle(up.copy(c.dir), a), v.setScalar(Math.max(0.001, big * (0.24 + 0.16 * Math.sin(Math.PI * t))))));
        }
        for (let i = 0; i < 5; i++) {
          const t = (time * 1.5 + i / 5) % 1;
          put(i * 1.256 + Math.floor(time * 1.5 + i / 5) * 2, 0.5 + t * 0.9, 0.7 + t * 1.3 - t * t * 1.1, p);
          stars.setMatrixAt(s++, m.compose(p, q.setFromAxisAngle(up.set(0.4, 0.8, 0.45).normalize(), time * 7 + i), v.setScalar(Math.max(0.001, 0.13 * big * Math.sin(Math.PI * clamp(t, 0, 1))))));
        }
      }
      for (let i = n; i < shown; i++) puffs.setMatrixAt(i, m.makeScale(0, 0, 0));
      for (let i = s; i < STARS && shown; i++) stars.setMatrixAt(i, m.makeScale(0, 0, 0));
      puffs.visible = stars.visible = n > 0;
      if (n || shown) puffs.instanceMatrix.needsUpdate = stars.instanceMatrix.needsUpdate = true;
      shown = n; clouds = [];
    },
  };
}
