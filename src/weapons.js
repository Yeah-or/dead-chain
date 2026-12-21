// What some of them carry: katanas and the streak they leave in the air, and
// Benny's money gun with the notes that fly out of it.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { R, height } from './sphere.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const paint = (g, color, bright = 1) => {
  if (g.index) g = g.toNonIndexed();
  g.deleteAttribute('uv');
  const c = new THREE.Color(color).multiplyScalar(bright), n = g.attributes.position.count;
  g.setAttribute('color', new THREE.BufferAttribute(Float32Array.from({ length: n * 3 }, (_, i) => c.getComponent?.(i % 3) ?? [c.r, c.g, c.b][i % 3]), 3));
  return g;
};
export const BLADE = 1.02; // from the fist to the tip

// The blade runs along +z, its edge down
function katana() {
  const s = new THREE.Shape(), bend = (t) => 0.075 * t * t;
  for (let i = 0; i <= 12; i++) { const t = i / 12; s[i ? 'lineTo' : 'moveTo'](0.14 + t * (BLADE - 0.14), bend(t) + 0.019 * (t > 0.94 ? (1 - t) / 0.06 : 1)); }
  for (let i = 11; i >= 0; i--) { const t = i / 12; s.lineTo(0.14 + t * (BLADE - 0.14), bend(t) - 0.021); }
  const blade = new THREE.ExtrudeGeometry(s, { depth: 0.006, bevelEnabled: true, bevelSize: 0.004, bevelThickness: 0.004, bevelSegments: 1 }).translate(0, 0, -0.003).rotateY(-Math.PI / 2);
  const parts = [paint(blade, '#dfe8f5', 1.15)];
  parts.push(paint(new THREE.CylinderGeometry(0.062, 0.062, 0.014, 18).rotateX(Math.PI / 2).translate(0, 0, 0.13), '#b58a3a'));
  parts.push(paint(new THREE.CylinderGeometry(0.021, 0.024, 0.3, 10).rotateX(Math.PI / 2).scale(0.8, 1.15, 1).translate(0, 0, -0.03), '#1b1c26'));
  for (let i = 0; i < 6; i++) parts.push(paint(new THREE.TorusGeometry(0.024, 0.005, 5, 10).rotateX(i % 2 ? 0.5 : -0.5).translate(0, 0, -0.15 + i * 0.046), '#8d2b3c'));
  return mergeGeometries(parts);
}
// The same thing made of cubes
function cubes() {
  const parts = [];
  for (let i = 0; i < 15; i++) parts.push(paint(new THREE.BoxGeometry(0.03, 0.055, 0.062).translate(0, Math.floor((i / 15) ** 2 * 4) * 0.02, 0.17 + i * 0.06), i === 14 ? '#ffffff' : i % 4 === 1 ? '#b9c4d6' : '#dfe7f2', 1.1));
  parts.push(paint(new THREE.BoxGeometry(0.06, 0.15, 0.035), '#d9a838').translate(0, 0, 0.12));
  for (let i = 0; i < 5; i++) parts.push(paint(new THREE.BoxGeometry(0.045, 0.05, 0.055).translate(0, 0, -0.14 + i * 0.056), i % 2 ? '#15161d' : '#a12f3f'));
  return mergeGeometries(parts);
}
// Barrel along -y, the way the fingers point; +z is up
function gun() {
  const b = (w, l, h, x, y, z, c, k) => paint(new THREE.BoxGeometry(w, l, h).translate(x, y, z), c, k);
  const parts = [b(0.13, 0.36, 0.15, 0, -0.2, 0.1, '#d9a21e'), b(0.1, 0.1, 0.11, 0, -0.42, 0.1, '#18191f'), b(0.135, 0.05, 0.155, 0, -0.34, 0.1, '#fff0b8'), b(0.07, 0.085, 0.2, 0, -0.06, -0.05, '#1d1e26'), b(0.15, 0.2, 0.02, 0, -0.16, 0.185, '#1d1e26')];
  for (let i = 0; i < 6; i++) parts.push(b(0.1, 0.2, 0.011, 0, -0.16 + (i % 2) * 0.012, 0.2 + i * 0.013, i % 2 ? '#8fd08a' : '#cdeac4'));
  for (const k of [-1, 1]) parts.push(paint(new THREE.CylinderGeometry(0.045, 0.045, 0.012, 16).rotateZ(Math.PI / 2).translate(k * 0.068, -0.2, 0.1), '#2aa85a'));
  return mergeGeometries(parts);
}
let made = null;
const things = () => (made ||= {
  katana: katana(), cubes: cubes(), gun: gun(),
  steel: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.28, metalness: 0.25, emissive: '#5d77b8', emissiveIntensity: 0.28 }),
  toy: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, emissive: '#ffffff', emissiveIntensity: 0.04 }),
});
// One of each for a pair of hands
export function arm(hand) {
  const t = things(), sword = new THREE.Mesh(t.katana, t.steel), pistol = new THREE.Mesh(t.gun, t.toy);
  pistol.position.set(-0.045, 0.005, 0.05); // its handle in the palm, under the fingers
  sword.castShadow = pistol.castShadow = true; sword.visible = pistol.visible = false;
  hand.add(sword, pistol);
  return { sword, pistol, wear: (who) => { const cube = who.startsWith('block'); sword.geometry = cube ? t.cubes : t.katana; if (cube) sword.position.set(0.01, -0.085, 0); else sword.position.set(-0.031, -0.064, -0.055); } }; // in the palm, just behind the guard, where the fingers shut on it
}

function note() {
  const c = document.createElement('canvas'); c.width = 128; c.height = 64; const x = c.getContext('2d');
  x.fillStyle = '#a9d6a0'; x.fillRect(0, 0, 128, 64); x.strokeStyle = '#2f6b3c'; x.lineWidth = 4; x.strokeRect(5, 5, 118, 54);
  x.fillStyle = '#2f6b3c'; x.beginPath(); x.arc(64, 32, 18, 0, 7); x.fill(); x.fillStyle = '#c9ebc0'; x.font = '700 17px sans-serif'; x.textAlign = 'center'; x.fillText('INJ', 64, 38);
  x.fillStyle = '#2f6b3c'; x.font = '700 13px sans-serif'; x.fillText('100', 24, 22); x.fillText('100', 104, 54);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export function createWeapons(scene) {
  // --- Streaks: a ribbon between where the hilt and the tip have been
  const LONG = 12, FRAG = 'varying vec2 vA; void main(){ float a = vA.x * vA.x * smoothstep(0., .8, vA.y); gl_FragColor = vec4(vec3(.75, .85, 1.6) * a * 1.5, 1.); }';
  const streaks = Array.from({ length: 4 }, () => {
    const g = new THREE.BufferGeometry(), idx = [];
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(LONG * 6), 3)); g.setAttribute('a', new THREE.BufferAttribute(new Float32Array(LONG * 4), 2));
    for (let i = 0; i < LONG - 1; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    g.setIndex(idx);
    const o = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: 'attribute vec2 a; varying vec2 vA; void main(){ vA = a; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: FRAG }));
    o.frustumCulled = false; o.visible = false; o.renderOrder = 12; scene.add(o);
    return { o, g, by: null, past: [], cold: 0, slot: 0,
      samples: Array.from({ length: LONG }, () => [V(0, 0, 0), V(0, 0, 0)]) };
  });
  // --- Notes
  const MANY = 150, notes = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.34, 0.17, 4, 1), new THREE.MeshStandardMaterial({ map: note(), side: THREE.DoubleSide, roughness: 0.8, emissive: '#3f7a48', emissiveIntensity: 0.35 }), MANY);
  notes.frustumCulled = false; notes.castShadow = true; notes.visible = false; scene.add(notes);
  const bits = Array.from({ length: MANY }, () => ({ life: 0, hot: false, p: V(0, 0, 0), v: V(0, 0, 0), s: 0, floor: 0 }));
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), tilt = new THREE.Quaternion(), e = new THREE.Euler(), up = V(0, 0, 0), one = V(1, 1, 1);
  for (let i = 0; i < MANY; i++) notes.setMatrixAt(i, m.makeScale(0, 0, 0));
  const litter = [];
  let at = 0, busy = false;

  return {
    streak(who, sword) { // call while the blade is cutting
      const s = streaks.find((k) => k.by === who) || streaks.find((k) => !k.by);
      if (!s) return;
      s.by = who; s.cold = 0; s.fresh = true;
      sword.updateWorldMatrix(true, false);
      const sample = s.samples[s.slot];
      s.slot = (s.slot + 1) % LONG;
      sample[0].set(0, .02, .2).applyMatrix4(sword.matrixWorld);
      sample[1].set(0, .07, BLADE).applyMatrix4(sword.matrixWorld);
      s.past.unshift(sample);
      if (s.past.length > LONG) s.past.pop();
    },
    // from: where; v: metres a second; floor: how high the ground is there
    shoot(from, v, floor) { const b = bits[at++ % MANY]; b.p.copy(from); b.v.copy(v); b.life = 9; b.hot = true; b.still = false; b.s = Math.random() * 9; b.floor = floor; busy = true; },
    reset() { litter.length = 0; bits.forEach((b, i) => { b.life = 0; notes.setMatrixAt(i, m.makeScale(0, 0, 0)); }); notes.instanceMatrix.needsUpdate = true; notes.visible = busy = false; for (const s of streaks) { s.by = null; s.past.length = 0; s.o.visible = false; } },
    get littered() { return litter.length > 0; },
    // Is a note lying within r of this point? Whoever asks has just trodden on it, and it is kicked away
    under(at, r) { for (const b of litter) if (b.life > 0.4 && b.still && b.p.distanceToSquared(at) < r * r) { b.life = 0.4; b.still = false; return true; } return false; },
    warm(on) { notes.visible = on; for (const s of streaks) s.o.visible = on; },
    // target: the middle of Pip. hit() when a note slaps into him
    update(dt, time, target, hit) {
      for (const s of streaks) {
        if (!s.by) continue;
        // Keep the first sample until the blade has moved. Discarding it
        // here leaves the sword with no trail at any frame rate.
        if (s.fresh) s.fresh = false;
        else if ((s.cold += dt) > .02) s.past.pop();
        if (s.past.length < 2) {
          if (!s.past.length) s.by = null;
          s.o.visible = false;
          continue;
        }
        const p = s.g.attributes.position, a = s.g.attributes.a;
        for (let i = 0; i < LONG; i++) { const k = Math.min(i, s.past.length - 1), [lo, hi] = s.past[k], f = 1 - k / (s.past.length - 1); p.setXYZ(i * 2, lo.x, lo.y, lo.z); p.setXYZ(i * 2 + 1, hi.x, hi.y, hi.z); a.setXY(i * 2, f, 0); a.setXY(i * 2 + 1, f, 1); }
        p.needsUpdate = a.needsUpdate = true; s.o.visible = true;
      }
      if (!busy) return;
      litter.length = 0;
      let dirty = false;
      busy = false;
      for (let i = 0; i < MANY; i++) {
        const b = bits[i];
        if (b.life <= 0) continue;
        busy = true; b.life -= dt;
        // A settled note keeps its transform until its final fade.
        if (b.still && b.life > 1 / 3) {
          if (b.life > .4) litter.push(b);
          continue;
        }
        dirty = true;
        up.copy(b.p).normalize();
        const low = b.p.length() - R - height(up) - b.floor;
        if (b.hot) {
          b.v.addScaledVector(up, -3 * dt);
          if (target && b.p.distanceToSquared(target) < 0.5) { b.hot = false; b.v.multiplyScalar(0.12).addScaledVector(up, 1.6); hit(b.p); }
          else if (b.life < 8.25 || low < 0.06) { b.hot = false; b.v.multiplyScalar(0.3); }
        } else if (low > 0.04) { // drifts down, rocking
          b.v.multiplyScalar(Math.exp(-dt * 2.2)).addScaledVector(up, -3.4 * dt);
          b.v.x += Math.sin(time * 5 + b.s) * dt * 3; b.v.z += Math.cos(time * 4.3 + b.s) * dt * 3;
        } else b.v.set(0, 0, 0);
        b.p.addScaledVector(b.v, dt);
        const still = b.still = !b.hot && low <= 0.04, spin = still ? 0 : 1;
        if (still && b.life > .4) litter.push(b);
        q.setFromUnitVectors(one.set(0, 0, 1), up).multiply(tilt.setFromEuler(e.set(Math.sin(time * 9 + b.s) * 0.9 * spin + 0.06, Math.sin(time * 7 + b.s * 2) * 0.9 * spin, b.s)));
        notes.setMatrixAt(i, b.life > 0 ? m.compose(b.p, q, one.setScalar(Math.min(1, b.life * 3))) : m.makeScale(0, 0, 0));
      }
      if (dirty) notes.instanceMatrix.needsUpdate = true;
      notes.visible = busy;
    },
  };
}
