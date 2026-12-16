// The liquidity pool: Pip swims in it, climbs into a ring and floats about, and
// nobody follows him in.
import * as THREE from 'three';
import { R, flatten, signedAngle } from './sphere.js';
import { uniforms } from './materials.js';

const { damp, lerp, clamp } = THREE.MathUtils;
const SWIM = 4.8, DRAFT = 0.74, SEAT = 0.5, JUMP = 10.6, GRAVITY = 27; // how deep he floats by himself, and in a ring
const TUBE = 0.25, WIDE = 0.98;

function ringMesh(color) {
  const g = new THREE.TorusGeometry(WIDE, TUBE, 18, 64).rotateX(Math.PI / 2), p = g.attributes.position, a = new Float32Array(p.count * 3), c = new THREE.Color();
  const part = new THREE.TorusGeometry(WIDE, TUBE + 0.012, 18, 12, 0.34).rotateX(Math.PI / 2);
  for (let i = 0; i < p.count; i++) c.set(color).multiplyScalar(0.92 + 0.08 * Math.sign(p.getY(i))).toArray(a, i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  const soft = (o) => new THREE.MeshStandardMaterial({ roughness: 0.32, emissiveIntensity: 0.16, ...o }), group = new THREE.Group();
  const add = (geo, mat) => { const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; group.add(m); return m; };
  add(g, soft({ vertexColors: true, emissive: color }));
  const white = soft({ color: '#f4f2ea', emissive: '#f4f2ea' });
  for (let i = 0; i < 4; i++) add(part, white).rotation.y = i * Math.PI / 2;
  const rope = new THREE.MeshStandardMaterial({ color: '#d8c79a', roughness: 0.9 });
  for (let i = 0; i < 4; i++) { // a grab line from band to band
    const pts = Array.from({ length: 9 }, (_, j) => { const t = j / 8, w = i * Math.PI / 2 - 0.17 - t * (Math.PI / 2 - 0.34) + Math.PI, r = WIDE + TUBE + 0.02 + 0.07 * Math.sin(t * Math.PI); return new THREE.Vector3(Math.cos(w) * r, -0.02 - 0.05 * Math.sin(t * Math.PI), Math.sin(w) * r); });
    add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, 0.018, 6), rope);
  }
  add(new THREE.CylinderGeometry(0.03, 0.035, 0.07, 10), white).position.set(WIDE * 0.71, TUBE * 0.92, WIDE * 0.71);
  return group;
}

export function createPool(scene, world, { sound, splash }) {
  const site = world.sites.sites.find((s) => s.pools.length), o = site.pools[0], UP = new THREE.Vector3(0, 1, 0);
  const rings = [['#e8462e', -1.9, -1.5], ['#4d3dff', 2.0, 1.7]].map(([color, x, z], i) => { const mesh = ringMesh(color); scene.add(mesh); return { mesh, x, z, vx: 0.1, vz: -0.06, spin: i, rate: 0.1, dip: 0, dv: 0, seed: i * 2.4 }; });
  const p = { x: 0, z: 0 }, dir = new THREE.Vector3(), q = new THREE.Quaternion(), shore = new THREE.Vector3(), want = new THREE.Vector3(), side = new THREE.Vector3(), moved = new THREE.Vector3(), from = { x: 0, z: 0 };
  let rider = null, hop = null, wet = false, swim = 0, sit = 0, angle = 0, out = 0;
  const local = (up) => { site.local(up, p); p.x -= o.x; p.z -= o.z; return Math.hypot(p.x, p.z); };
  const close = (up) => up.dot(site.dir) > site.near;
  const put = (x, z, up) => site.at(o.x + x, o.z + z, up);
  const wave = (x, z) => 0.028 * Math.sin(uniforms.uTime.value * 1.9 + x * 0.8) + 0.018 * Math.sin(uniforms.uTime.value * 2.7 + z);
  const level = (x, z) => o.water - DRAFT + wave(x, z);
  function wall(b, r) { const l = Math.hypot(b.x, b.z); if (l <= r) return; const nx = b.x / l, nz = b.z / l, v = b.vx * nx + b.vz * nz; b.x = nx * r; b.z = nz * r; if (v > 0) { b.vx -= nx * v * 1.5; b.vz -= nz * v * 1.5; b.rate += (b.vx * nz - b.vz * nx) * 0.4; } }
  function drift(dt) {
    const t = uniforms.uTime.value;
    for (const b of rings) {
      const k = Math.exp(-dt * (b === rider ? 0.9 : 0.5));
      b.vx = b.vx * k + Math.sin(t * 0.13 + b.seed) * 0.03 * dt; b.vz = b.vz * k + Math.cos(t * 0.11 + b.seed) * 0.03 * dt;
      b.x += b.vx * dt; b.z += b.vz * dt; b.rate = damp(b.rate, 0.07, 0.4, dt); b.spin += b.rate * dt;
      wall(b, o.r - WIDE - TUBE);
      b.dv += (-(b.dip - (b === rider ? 0.07 : 0)) * 60 - b.dv * 5) * dt; b.dip += b.dv * dt;
    }
    const [a, b] = rings, dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1, gap = 2 * (WIDE + TUBE) - l;
    if (gap > 0) { const nx = dx / l, nz = dz / l, v = (b.vx - a.vx) * nx + (b.vz - a.vz) * nz; a.x -= nx * gap / 2; a.z -= nz * gap / 2; b.x += nx * gap / 2; b.z += nz * gap / 2; if (v < 0) { a.vx += nx * v * 0.9; a.vz += nz * v * 0.9; b.vx -= nx * v * 0.9; b.vz -= nz * v * 0.9; } }
  }
  const nearest = (max) => rings.filter((b) => b !== rider).map((b) => [Math.hypot(b.x - p.x, b.z - p.z), b]).filter(([d]) => d < max).sort((a, b) => a[0] - b[0])[0]?.[1];
  function climb(b, up, state) { // over the water and into the ring
    local(up); from.x = p.x; from.z = p.z;
    hop = { ring: b, t: 0, alt: state.alt, T: 0.42 + 0.035 * Math.hypot(b.x - p.x, b.z - p.z) };
    rider = null; wet = false; state.grounded = false; sound.play('jump'); if (state.alt < 0) { sound.play('splash', { gain: 0.6 }); splash(5); }
  }
  function leave(state, v) { if (rider) { rider.dv -= 1.6; } rider = null; wet = false; out = 0.25; state.vy = v; state.grounded = false; sound.play('jump'); sound.play('splash', { gain: 0.7 }); splash(8); }

  return {
    site,
    get busy() { return wet || !!rider || !!hop; },
    get floating() { return rider ? 1 : 0; },
    pose: { swim: 0, sit: 0 },
    // Out of everybody's reach: in the water, over it, or on the way into a ring
    safe(up) { return !!hop || (close(up) && local(up) < o.r); },
    // The dry spot closest to him, which is as near as they get
    shore(up) { const l = local(up); if (l > 0.4) angle = Math.atan2(p.x, p.z); return put(Math.sin(angle) * (o.r + 1.5), Math.cos(angle) * (o.r + 1.5), shore); },
    rim: o.rim,
    reset() { rider = hop = null; wet = false; swim = sit = 0; },
    // What the button offers here, if anything
    offer(up, state) { if (hop || !close(up)) return ''; if (rider) return 'Slide into the water'; const l = local(up); return l < o.r + 2 && state.alt < 1 && nearest(wet ? 2.6 : 4.6) ? 'Climb into the ring' : ''; },
    act(up, state) { if (rider) { leave(state, 5.5); state.speed = 2.6; return; } local(up); const b = nearest(9); if (b) climb(b, up, state); },
    // A click: into the ring that was hit, if he is near enough to jump
    pick(ray, up, state, go) {
      if (hop || !close(up) || local(up) > o.r + 6 || state.alt > 2.5) return false;
      const rr = R + o.water, b = ray.origin.dot(ray.direction), c = ray.origin.lengthSq() - rr * rr, d = b * b - c;
      if (d < 0) return false;
      site.local(dir.copy(ray.origin).addScaledVector(ray.direction, -b - Math.sqrt(d)).normalize(), from);
      const hit = rings.filter((r) => r !== rider).map((r) => [Math.hypot(r.x + o.x - from.x, r.z + o.z - from.z), r]).filter(([l]) => l < WIDE + TUBE + 0.35).sort((m, n) => m[0] - n[0])[0];
      if (hit && go) climb(hit[1], up, state);
      return !!hit;
    },
    // Is it the water that moves him now?
    takes(up, state, dt) {
      out = Math.max(0, out - dt);
      if (hop || rider || wet) return true;
      if (out > 0 || !close(up) || local(up) > o.r || state.grounded || state.vy > 0 || state.alt > level(p.x, p.z) + 0.25) return false;
      wet = true; splash(clamp(Math.round(-state.vy * 1.6), 6, 18)); sound.play('splash', { gain: clamp(-state.vy / 9, 0.5, 1.3), rate: clamp(1.25 + state.vy * 0.03, 0.8, 1.2) });
      const b = nearest(WIDE); if (b) { const l = Math.hypot(b.x - p.x, b.z - p.z) || 1; b.vx += (b.x - p.x) / l; b.vz += (b.z - p.z) / l; b.dv -= 2; }
      return true;
    },
    // s: steer(); jump: just asked for. Moves up, heading and state
    move(dt, { up, heading, view, state, s, jump }) {
      if (s.active) { side.crossVectors(view, up); want.copy(view).multiplyScalar(s.y).addScaledVector(side, s.x).normalize(); }
      if (hop) {
        hop.t += dt / hop.T; const k = Math.min(1, hop.t), b = hop.ring, e = k * k * (3 - 2 * k), seat = o.water - SEAT;
        flatten(moved.copy(put(b.x, b.z, dir)).sub(up), up); if (k < 0.8 && moved.lengthSq() > 0.5) heading.applyAxisAngle(up, clamp(signedAngle(heading, moved, up), -9 * dt, 9 * dt));
        put(lerp(from.x, b.x, e), lerp(from.z, b.z, e), up); state.alt = lerp(hop.alt, seat, k) + 4 * k * (1 - k) * (1.15 + Math.max(0, hop.alt) * 0.2);
        b.vx *= Math.exp(-dt * 6); b.vz *= Math.exp(-dt * 6); state.speed = 0; state.vy = 0;
        if (k >= 1) { rider = b; hop = null; b.dv -= 3.4; state.grounded = true; splash(7); sound.play('splash', { gain: 0.7, rate: 1.15 }); }
      } else if (rider) {
        const b = rider;
        if (jump) { state.speed = 6.5; b.vx *= 0.4; b.vz *= 0.4; leave(state, JUMP); return; }
        if (s.active) {
          heading.applyAxisAngle(up, clamp(signedAngle(heading, want, up), -3.2 * dt, 3.2 * dt));
          const x = want.dot(site.right), z = want.dot(site.forward), l = Math.hypot(x, z) || 1; b.vx += (x / l) * 3.1 * dt; b.vz += (z / l) * 3.1 * dt;
        }
        put(b.x, b.z, up); state.alt = o.water - SEAT + wave(b.x, b.z) - b.dip; state.vy = 0; state.grounded = true; state.speed = Math.hypot(b.vx, b.vz);
      } else {
        if (jump && state.alt > level(p.x, p.z) - 0.35) { state.speed = Math.max(state.speed, 6.5); if (s.active) heading.copy(want); leave(state, JUMP); return; }
        if (s.active) heading.applyAxisAngle(up, clamp(signedAngle(heading, want, up), -6 * dt, 6 * dt));
        state.speed = s.active ? damp(state.speed, SWIM, 2.6, dt) : damp(state.speed, 0, 2, dt);
        local(up); const x = heading.dot(site.right), z = heading.dot(site.forward), l = Math.hypot(x, z) || 1;
        p.x += (x / l) * state.speed * dt; p.z += (z / l) * state.speed * dt;
        for (const b of rings) { // nudges the rings out of his way
          const dx = b.x - p.x, dz = b.z - p.z, d = Math.hypot(dx, dz) || 1e-3, gap = WIDE + TUBE + 0.42 - d;
          if (gap <= 0) continue;
          b.x += (dx / d) * gap * 0.5; b.z += (dz / d) * gap * 0.5; b.vx += (dx / d) * gap * 6 * dt + (x / l) * state.speed * dt; b.vz += (dz / d) * gap * 6 * dt + (z / l) * state.speed * dt; b.rate += ((dx * z - dz * x) / d) * dt * 2;
          const k = Math.min(gap * 0.5, 3 * dt); p.x -= (dx / d) * k; p.z -= (dz / d) * k;
        }
        const d = Math.hypot(p.x, p.z), most = o.r - 0.82; if (d > most) { p.x *= most / d; p.z *= most / d; }
        put(p.x, p.z, up);
        const deep = level(p.x, p.z) - state.alt; state.vy += (clamp(deep, -0.6, 1.4) * 34 - state.vy * (deep > 0.1 ? 3.4 : 5.5)) * dt; state.alt = Math.max(o.deep + 0.06, state.alt + state.vy * dt); state.grounded = true;
      }
      for (const v of [heading, view]) flatten(v, up);
      state.floor = o.water - DRAFT; state.boost = 0;
    },
    update(dt, up, state) {
      const here = close(up) || rings[0].mesh.visible;
      swim = damp(swim, wet ? 1 : 0, wet ? 7 : 12, dt); sit = damp(sit, rider || (hop && hop.t > 0.55) ? 1 : 0, 9, dt);
      this.pose.swim = swim; this.pose.sit = sit;
      uniforms.uWet.value = damp(uniforms.uWet.value, wet ? 0.35 + 0.5 * clamp(state.speed / SWIM, 0, 1) : rider ? 0.35 : 0, 4, dt);
      if (!here) return;
      drift(dt);
      if (rider) put(rider.x, rider.z, up);
    },
    draw(eye) {
      const on = eye.angleTo(site.dir) * R < 90;
      for (const b of rings) {
        b.mesh.visible = on; if (!on) continue;
        put(b.x, b.z, dir); b.mesh.position.copy(dir).multiplyScalar(R + o.water + 0.06 + wave(b.x, b.z) - b.dip);
        b.mesh.quaternion.setFromUnitVectors(UP, dir).multiply(q.setFromAxisAngle(UP, b.spin)); b.mesh.rotateX(0.035 * Math.sin(uniforms.uTime.value * 1.6 + b.seed) + b.vz * 0.03); b.mesh.rotateZ(0.03 * Math.sin(uniforms.uTime.value * 1.3 + b.seed) - b.vx * 0.03);
      }
    },
  };
}
