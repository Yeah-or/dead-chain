// What each of them does to Pip once they have him. Everybody has a way of his
// own, all of it is over in two seconds, and all of it ends under a stone:
//   Nonja, Premier Ninjas   three strokes, and he comes apart in cubes
//   Kira                    claws; he spins like a top and falls over
//   Ninja                   takes him by the leaves, and the leaves come off
//   Anons, the King         a shovel: a pit, a clout, and the pit filled in again
//   Benny                   more money than anyone can stand up under
//   Santa                   a sack
//   XIII                    a mallet, and three goes at it
import * as THREE from 'three';

const { clamp, lerp, smoothstep: ss } = THREE.MathUtils;
const KINDS = { nonja: 'dice', kira: 'claw', ninja: 'bite', benny: 'cash', santa: 'sack', xiii: 'mallet' };
export const fateOf = (who) => KINDS[who] || (who.startsWith('block') ? 'dice' : 'dig');
export const SAID = { dice: 'diced Pip', claw: 'clawed Pip to ribbons', bite: 'bit his leaves off', dig: 'dug Pip a grave', cash: 'buried Pip in money', sack: 'bagged Pip', mallet: 'hammered Pip into the ground' };
const LONG = { dice: 1.95, claw: 1.9, bite: 2.05, dig: 2.1, cash: 1.85, sack: 1.9, mallet: 1.95 };
const BITS = 48, GRAVITY = 15, EARTH = '#4a3a2e';

// XIII's mallet: three blows. How high it is raised (0 down on him, 1 back over the bandit's head), and where his hands are, in his own measure
const BLOWS = [0.3, 0.66, 1.02], ss0 = THREE.MathUtils.smoothstep;
export function malletSwing(t) {
  const n = BLOWS.findLastIndex((a) => t >= a), nextAt = BLOWS[n + 1], since = n < 0 ? 9 : t - BLOWS[n];
  let u = n < 0 ? ss0(t, 0, 0.16) : ss0(since, 0.03, 0.2); if (nextAt !== undefined) u *= 1 - ss0(t, nextAt - 0.1, nextAt); else u *= 0.25;
  return { u, n, since, y: 1.0 + 0.85 * u, z: 0.44 - 0.36 * u };
}
export function createFates(scene, { pip, size, sound, dust, shake, camera }) {
  const stage = new THREE.Group(); stage.visible = false; scene.add(stage); // stands where he stood: y up, z towards the one who has him
  const solid = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, emissive: color, emissiveIntensity: 0.14, ...o });
  const bright = (color) => new THREE.MeshBasicMaterial({ color, toneMapped: false, transparent: true, depthWrite: false });
  const add = (g, m, parent = stage) => { const o = new THREE.Mesh(g, m); o.visible = false; parent.add(o); return o; };
  const group = (parent = stage) => { const g = new THREE.Group(); g.visible = false; parent.add(g); return g; };

  // What is left at the end of every one of them
  const mound = add(new THREE.IcosahedronGeometry(1, 2), solid(EARTH, { flatShading: true })); mound.castShadow = true;
  const stone = pip.epitaph('Pip'); stone.visible = false; stage.add(stone); // his own name on it, this time
  const pit = add(new THREE.CircleGeometry(0.46, 22).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#07060a' }));
  const rim = add(new THREE.TorusGeometry(0.47, 0.06, 5, 18).rotateX(Math.PI / 2), solid(EARTH, { flatShading: true }));

  // Loose things: cubes of him, leaves, clods, banknotes. One pool, thrown and left to fall
  const bits = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), solid('#ffffff', { emissiveIntensity: 0 }), BITS); bits.frustumCulled = false; bits.castShadow = true; bits.visible = false; stage.add(bits);
  const loose = Array.from({ length: BITS }, () => ({ on: false, p: new THREE.Vector3(), v: new THREE.Vector3(), s: new THREE.Vector3(), q: new THREE.Quaternion(), axis: new THREE.Vector3(), spin: 0, drag: 0, shrink: 0 }));
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), tint = new THREE.Color(), NONE = new THREE.Matrix4().makeScale(0, 0, 0), X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);
  let next = 0;
  const toss = (color, sx, sy, sz, px, py, pz, vx, vy, vz, { spin = 9, drag = 0 } = {}) => {
    const i = next++ % BITS, o = loose[i]; o.on = true; o.p.set(px, py, pz); o.v.set(vx, vy, vz); o.s.set(sx, sy, sz); o.q.identity(); o.axis.randomDirection(); o.spin = spin * (0.5 + Math.random()); o.drag = drag; o.shrink = 0;
    bits.setColorAt(i, tint.set(color)); bits.instanceColor.needsUpdate = true; return o;
  };
  const fall = (dt) => {
    for (let i = 0; i < BITS; i++) { const o = loose[i];
      if (!o.on) { bits.setMatrixAt(i, NONE); continue; }
      o.v.y -= GRAVITY * dt; if (o.drag) { o.v.multiplyScalar(Math.exp(-o.drag * dt)); o.v.x += Math.sin(o.p.y * 9 + i) * 3 * dt; }
      o.p.addScaledVector(o.v, dt); const low = Math.min(o.s.x, o.s.y, o.s.z) * 0.5 + 0.01;
      if (o.p.y < low) { o.p.y = low; if (o.v.y < -1.5) { o.v.y *= -0.32; o.v.x *= 0.6; o.v.z *= 0.6; o.spin *= 0.5; } else { o.v.set(0, 0, 0); o.spin = 0; } }
      if (o.spin) o.q.premultiply(q.setFromAxisAngle(o.axis, o.spin * dt));
      if (o.shrink) { o.s.multiplyScalar(Math.exp(-o.shrink * dt)); if (o.s.x < 0.004) o.on = false; }
      bits.setMatrixAt(i, m4.compose(o.p, o.q, o.s));
    }
    bits.instanceMatrix.needsUpdate = true;
  };
  const melt = (rate = 9) => { for (const o of loose) if (o.on) o.shrink = rate; };

  // Marks in the air: a blade going through, or four claws
  const cuts = group(); const blade = add(new THREE.BoxGeometry(1.9, 0.06, 0.01), bright('#ffffff'), cuts); blade.visible = true;
  const claws = group(); for (let i = 0; i < 4; i++) { const c = add(new THREE.TorusGeometry(0.62, 0.034 - Math.abs(i - 1.5) * 0.006, 5, 16, 1.25).rotateZ(-0.62), bright('#fff1ec'), claws); c.position.set(-0.6, -0.42 + i * 0.13, 0); c.visible = true; }

  // The shovel: its origin is the tip of the blade
  const shovel = group(); const WOOD = solid('#8a6238'), STEEL = solid('#aab4c2', { roughness: 0.4, metalness: 0.6 });
  { const b = add(new THREE.BoxGeometry(0.24, 0.3, 0.022), STEEL, shovel); b.position.y = 0.15; b.visible = true; const sh = add(new THREE.CylinderGeometry(0.03, 0.04, 0.1, 8), STEEL, shovel); sh.position.y = 0.33; sh.visible = true;
    const h = add(new THREE.CylinderGeometry(0.022, 0.022, 0.95, 8), WOOD, shovel); h.position.y = 0.82; h.visible = true; const g = add(new THREE.TorusGeometry(0.07, 0.018, 6, 12, Math.PI), WOOD, shovel); g.position.y = 1.29; g.visible = true; shovel.traverse((o) => { o.castShadow = true; }); }
  // The mallet: held at the far end of the handle, head out over him
  const mallet = group(); { const h = add(new THREE.CylinderGeometry(0.035, 0.035, 1.5, 8).rotateX(Math.PI / 2), WOOD, mallet); h.position.z = -0.75; h.visible = true; const head = add(new THREE.CylinderGeometry(0.24, 0.24, 0.5, 14), solid('#6b4a2a'), mallet); head.position.z = -1.5; head.visible = true;
    for (const k of [-1, 1]) { const band = add(new THREE.CylinderGeometry(0.25, 0.25, 0.05, 14), STEEL, mallet); band.position.set(0, k * 0.2, -1.5); band.visible = true; } mallet.traverse((o) => { o.castShadow = true; }); }
  // The sack, its white trim, and the cord round its neck
  const sack = group(); { const RED = solid('#b3262b'); const bag = add(new THREE.SphereGeometry(0.62, 18, 14), RED, sack); bag.scale.set(1, 1.12, 1); bag.position.y = 0.62; bag.visible = true; bag.castShadow = true;
    const neck = add(new THREE.ConeGeometry(0.24, 0.34, 12, 1, true), RED, sack); neck.position.y = 1.42; neck.rotation.x = Math.PI; neck.visible = true; const cord = add(new THREE.TorusGeometry(0.11, 0.03, 6, 14).rotateX(Math.PI / 2), solid('#f3d27a'), sack); cord.position.y = 1.29; cord.visible = true;
    const fur = add(new THREE.TorusGeometry(0.2, 0.06, 6, 16).rotateX(Math.PI / 2), solid('#f4f4f1'), sack); fur.position.y = 1.56; fur.visible = true; }
  const things = [mound, stone, pit, rim, cuts, claws, shovel, mallet, sack];

  const P = { x: 0, y: 0, z: 0, spin: 0, tip: 0, roll: 0, sx: 1, sy: 1, hide: false, bald: false, stretch: 1 }; // what is being done to him
  const upv = new THREE.Vector3(), xw = new THREE.Vector3(), zw = new THREE.Vector3(), basis = new THREE.Matrix4(), done = new Set(), spot = new THREE.Vector3();
  let kind = '', t = 0, seed = 0, yaw = 0, big = 1;
  const once = (key) => (done.has(key) ? false : (done.add(key), true));
  const rnd = (a, b) => a + (b - a) * Math.random();
  const face = (o) => { o.quaternion.copy(stage.quaternion).invert().multiply(camera.quaternion); o.position.copy(camera.position).sub(stage.position).applyQuaternion(q.copy(stage.quaternion).invert()).setY(0).normalize().multiplyScalar(0.62 * size / 0.74).setY(0.62); }; // turned to whoever is watching, and on their side of him
  const S = size * 1.2;

  // Earth heaped at `spot`, then the stone comes down behind it
  function grave(from, h = 0.3, color = EARTH) {
    const g = ss(t, from, from + 0.32); mound.visible = g > 0; mound.material.color.set(color); mound.material.emissive.set(color); mound.position.copy(spot); mound.scale.set(0.66 * g, h * g, 0.5 * g);
    const land = from + 0.62, d = clamp((t - from - 0.3) / 0.32, 0, 1), after = t - land; stone.visible = d > 0;
    if (d > 0 && once('turn')) { v.copy(camera.position).sub(stage.position).applyQuaternion(q.copy(stage.quaternion).invert()); yaw = Math.atan2(-v.x, -v.z); } // its face to whoever is watching, the earth in front of it
    stone.position.set(spot.x + Math.sin(yaw) * 0.36, 0.47 * S + (1 - d * d) * 3.4 + (after > 0 ? Math.abs(Math.sin(after * 22)) * 0.09 * Math.exp(-after * 9) : 0), spot.z + Math.cos(yaw) * 0.36);
    stone.scale.setScalar(S); stone.rotation.set(0.05 - (1 - d) * 0.9, yaw, (1 - d) * 0.5 + (after > 0 ? Math.sin(after * 30) * 0.06 * Math.exp(-after * 8) : 0), 'YXZ');
    if (after > 0 && once('stone')) { sound.play('slab', { gain: 1.1 }); sound.play('tamp', { rate: 0.7 }); shake(0.3); dust(12, 1.5, '#8a7b6c'); }
  }
  const sink = (from, to = from + 0.3, deep = 1.15) => { const k = ss(t, from, to); P.y -= deep * k * k; if (t >= to) P.hide = true; };

  const FATES = {
    dice() {
      const at = [0.08, 0.24, 0.4], roll = [0.5, -0.62, 0.12];
      at.forEach((a, i) => { if (t >= a && once('cut' + i)) { sound.play('slap', { rate: 1.9 - i * 0.15, gain: 0.9 }); shake(0.12); dust(3, 1, '#ffffff'); } });
      const i = at.findLastIndex((a) => t >= a), u = i < 0 ? 1 : (t - at[i]) / 0.13; cuts.visible = u < 1;
      if (cuts.visible) { face(cuts); blade.rotation.z = roll[i]; blade.scale.set(0.15 + 1.2 * Math.min(1, u * 2.4), 1 + 2 * (1 - u), 1); blade.material.opacity = 1 - u * u; }
      if (t < 0.5) { P.sx = 1 + 0.03 * Math.sin(t * 90); P.spin = 0.06 * Math.sin(t * 70); return; }
      P.hide = true;
      if (once('apart')) { // twenty seven of him, a few of them stone
        sound.play('burst', { rate: 1.3 }); sound.play('slab', { rate: 1.7, gain: 0.7 }); dust(8, 1.3, '#00c277');
        for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) for (let c = 0; c < 3; c++) {
          const grey = c === 0 && b > 0 && a !== 1 - (b % 2), leafy = b === 2 && a === 1 && c === 1, e = 0.29 * size / 0.74;
          toss(grey ? '#98a2b0' : leafy ? '#7be08f' : ['#00c277', '#06a868', '#12cf86'][(a + b + c) % 3], e, e, e, (a - 1) * e * 1.04, 0.2 + b * e * 1.04, (c - 1) * e * 1.04, (a - 1) * rnd(0.6, 1.6), rnd(0.4, 2.4) + b * 0.9, (c - 1) * rnd(0.6, 1.6), { spin: 5 });
        }
      }
      if (t > 1.2 && once('melt')) melt(7);
      grave(1.15, 0.26);
    },
    claw() {
      const at = [0.06, 0.26, 0.46], roll = [0.2, 2.6, -1.1];
      at.forEach((a, i) => { if (t >= a && once('claw' + i)) { sound.play('scrape', { rate: 1.7 + i * 0.2, gain: 1 }); sound.play('slap', { rate: 1.3, gain: 0.5 }); shake(0.14); dust(4, 1.2, '#00c277');
        for (let n = 0; n < 5; n++) toss(n % 2 ? '#00c277' : '#7be08f', 0.16, 0.012, 0.07, rnd(-0.2, 0.2), rnd(0.4, 0.9), rnd(-0.2, 0.2), rnd(-2.6, 2.6), rnd(1.5, 4), rnd(-2.6, 2.6), { drag: 2.2 }); } });
      const i = at.findLastIndex((a) => t >= a), u = i < 0 ? 1 : (t - at[i]) / 0.17; claws.visible = u < 1;
      if (claws.visible) { face(claws); claws.rotateZ(roll[i] + u * 1.1); claws.scale.setScalar(0.75 + 0.4 * u); for (const c of claws.children) c.material.opacity = 1 - u * u * u; }
      const whirl = ss(t, 0.06, 0.2) * (1 - ss(t, 0.62, 0.95)); P.spin = seed + 26 * (ss(t, 0.06, 0.95) * 0.9); P.sx = 1 + 0.1 * whirl; P.sy = 1 - 0.12 * whirl; P.y += 0.12 * whirl;
      const down = ss(t, 0.95, 1.2); P.tip = -1.45 * down * down; P.y += 0.28 * Math.sin(down * Math.PI) * 0.4 + 0.3 * down; // dizzy, then flat on his back
      if (down >= 1 && once('flat')) { sound.play('land', { gain: 1.2 }); dust(6, 1.1); shake(0.12); }
      sink(1.3, 1.55, 1.3); if (t > 1.5 && once('melt')) melt(8);
      grave(1.35);
    },
    bite() {
      const held = ss(t, 0, 0.16) * (t < 0.8 ? 1 : 0), strain = t < 0.8 ? ss(t, 0.1, 0.8) : 0;
      if (once('grab')) { sound.play('rope', { gain: 1.1 }); sound.play('heave', { rate: 1.3 }); }
      if (t > 0.42 && once('tug')) sound.play('rope', { rate: 1.3, gain: 1.1 });
      // Up by the leaves, worried from side to side like a slipper
      P.y += 0.5 * held + 0.05 * Math.sin(t * 40) * strain; P.z += 0.34 * held; P.roll = Math.sin(t * 17) * 0.5 * held; P.tip = 0.35 * held; P.stretch = 1 + (1.1 * strain + 0.12 * Math.sin(t * 50) * strain); P.sy = 1 + 0.1 * strain; P.sx = 1 - 0.05 * strain;
      if (t < 0.8) return;
      P.bald = true;
      if (once('snap')) { sound.play('burst', { rate: 1.5, gain: 1.1 }); sound.play('wings', { rate: 1.4, gain: 0.7 }); shake(0.18);
        for (let n = 0; n < 10; n++) toss(n % 3 ? '#35d07c' : '#8be89b', 0.2, 0.012, 0.1, rnd(-0.15, 0.15), 1.45, 0.34 + rnd(-0.1, 0.1), rnd(-1.6, 1.6), rnd(1.5, 4.5), rnd(0.4, 2.4), { drag: 3, spin: 7 }); }
      const drop = clamp((t - 0.8) / 0.2, 0, 1), sat = t - 1.0; P.y += 0.5 * (1 - drop * drop); P.z += 0.34 * (1 - drop);
      if (sat > 0) { if (once('sat')) { sound.play('land'); dust(5, 1); } const b = Math.exp(-sat * 9) * Math.cos(sat * 24); P.sy = 1 - 0.3 * b; P.sx = 1 + 0.18 * b; P.spin = 0.05 * Math.sin(t * 60) * ss(sat, 0.1, 0.3); } // sits there, bald and shaking
      sink(1.45, 1.72); if (t > 1.6 && once('melt')) melt(6);
      grave(1.5);
    },
    dig() {
      spot.set(0, 0, 0.66); shovel.visible = t < 1.98; pit.position.set(spot.x, 0.02, spot.z); rim.position.copy(pit.position);
      const dug = clamp(Math.floor((t - 0.02) / 0.24) + ss(((t - 0.02) / 0.24) % 1, 0.3, 0.6), 0, 3) / 3, filled = ss(t, 1.18, 1.5);
      pit.visible = rim.visible = dug > 0 && filled < 1; pit.scale.setScalar(Math.max(0.01, dug * (1 - filled))); rim.scale.set(dug * (1 - filled * 0.5), (1 - filled) * dug + 0.01, dug * (1 - filled * 0.5));
      if (t < 0.74) { // three spadefuls, thrown over his shoulder
        const n = Math.floor((t - 0.02) / 0.24), c = clamp(((t - 0.02) / 0.24) % 1, 0, 1), stab = ss(c, 0, 0.32), lift = ss(c, 0.38, 0.8);
        shovel.position.set(spot.x + 0.02, lerp(0.62, -0.16, stab) + 0.5 * lift, spot.z + 0.1 - 0.1 * lift); shovel.rotation.set(0.5 + 0.2 * stab - 1.1 * lift, 0, 0.9 * lift);
        if (c > 0.3 && once('stab' + n)) { sound.play('tamp', { rate: 1.3 + n * 0.1 }); shake(0.08); }
        if (c > 0.55 && once('throw' + n)) { sound.play('scrape', { rate: 0.9, gain: 0.6 }); dust(4, 1.1, '#6b5443'); for (let k = 0; k < 6; k++) toss(k % 2 ? EARTH : '#5d4a3a', rnd(0.05, 0.1), rnd(0.05, 0.09), rnd(0.05, 0.1), spot.x + 0.1, 0.5, spot.z, rnd(1.5, 3.6), rnd(2.5, 4.5), rnd(-1.2, 1.2), { spin: 12 }).shrink = 1.6; }
      } else if (t < 1.16) { // the flat of it, and in he goes
        const sw = ss(t, 0.74, 0.9), hit = t >= 0.88;
        shovel.position.set(lerp(0.55, -0.05, sw), 0.78, lerp(-0.5, 0.05, sw)); shovel.rotation.set(1.5, 0, lerp(1.9, -0.5, sw));
        if (hit && once('clout')) { sound.play('slap', { rate: 0.8, gain: 1.3 }); sound.play('slab', { rate: 1.5, gain: 0.7 }); shake(0.28); dust(6, 1.3, '#ffffff'); }
        const fly = clamp((t - 0.88) / 0.26, 0, 1); P.z += spot.z * fly; P.y += 0.5 * Math.sin(fly * Math.PI) - 1.3 * ss(fly, 0.55, 1); P.tip = 2.6 * fly; P.sy = hit ? 1 - 0.25 * Math.exp(-(t - 0.88) * 14) : 1; if (fly >= 1) P.hide = true;
      } else { // earth back over him, patted down twice, and the shovel left standing in it
        P.hide = true; P.z += spot.z; P.y -= 1.3;
        const pat = t < 1.62 ? Math.abs(Math.sin((t - 1.16) * Math.PI / 0.23)) : 0, stand = ss(t, 1.62, 1.8);
        if (t > 1.27 && once('pat0')) { sound.play('tamp'); dust(4, 0.9, '#6b5443'); } if (t > 1.5 && once('pat1')) { sound.play('tamp', { rate: 1.15 }); dust(4, 0.9, '#6b5443'); shake(0.08); }
        shovel.position.set(lerp(spot.x, spot.x + 0.62, stand), lerp(0.36 + 0.4 * pat, -0.18, stand), lerp(spot.z + 0.05, spot.z - 0.1, stand)); shovel.rotation.set(lerp(1.35, -0.12, stand), 0, lerp(0, 0.1, stand));
        if (t > 1.5 && once('melt')) melt(8);
      }
      grave(1.2, 0.34);
    },
    cash() {
      if (once('rain')) sound.play('notes', { gain: 1.2 });
      if (t > 0.45 && once('rain2')) sound.play('notes', { rate: 1.2, gain: 1.2 });
      const due = Math.floor(clamp(t / 0.85, 0, 1) * BITS); // it comes down in bundles
      while (seed < due) { seed++; const gold = seed % 7 === 0; toss(gold ? '#f3c84a' : seed % 3 ? '#57b06e' : '#8fd6a0', gold ? 0.1 : 0.24, gold ? 0.03 : 0.012, gold ? 0.1 : 0.12, rnd(-0.42, 0.42), rnd(3, 4.2), rnd(-0.42, 0.42), rnd(-0.3, 0.3), -rnd(5, 8), rnd(-0.3, 0.3), { spin: 5, drag: gold ? 0 : 0.5 }); }
      const load = ss(t, 0.22, 1.0); P.sy = 1 - 0.7 * load + 0.03 * Math.sin(t * 50) * (1 - load); P.sx = 1 + 0.32 * load; P.y -= 0.16 * load; // knees first
      if (t > 0.3 && once('oof')) { sound.play('heave', { rate: 0.8 }); shake(0.1); } if (t > 0.7 && once('oof2')) { sound.play('land', { gain: 1.2 }); shake(0.16); }
      if (t > 1.0) P.hide = true; if (t > 1.5 && once('melt')) melt(2.2);
      grave(0.55, 0.42, '#3f9a5c'); mound.scale.multiplyScalar(lerp(1, 1.15, ss(t, 0.55, 1.1)));
    },
    sack() {
      sack.visible = true; const over = ss(t, 0.04, 0.3), gone = ss(t, 1.12, 1.42);
      if (over >= 1) P.hide = true; else { P.sy = 1 - 0.12 * over; P.sx = 1 - 0.06 * over; }
      if (once('whoosh')) sound.play('wings', { rate: 0.8 }); if (over >= 1 && once('in')) { sound.play('land', { gain: 1.1 }); sound.play('rope', { rate: 1.5 }); dust(6, 1.1, '#ffffff'); shake(0.14); }
      // He goes on kicking in there; then it is over a shoulder and away
      const kick = over >= 1 && !gone ? 1 : 0, w = (t - 0.3) * 19; [0, 1, 2].forEach((n) => { if (t > 0.42 + n * 0.22 && once('kick' + n)) { sound.play('heave', { rate: 1.5 + n * 0.1, gain: 0.8 }); shake(0.07); } });
      sack.position.set(Math.sin(w * 0.7) * 0.06 * kick, (1 - over * over) * 3.2 + Math.abs(Math.sin(w)) * 0.16 * kick + 0.7 * Math.sin(gone * Math.PI) * 0.6 + 0.5 * gone, 1.9 * gone * gone);
      sack.rotation.set(0.9 * gone, 0, Math.sin(w * 1.3) * 0.14 * kick); const sq = size / 0.74 * (1 - 0.75 * ss(t, 1.3, 1.5));
      sack.scale.set(sq * (1 + 0.1 * Math.sin(w * 2) * kick + 0.2 * (1 - over)), sq * (1 - 0.08 * Math.sin(w * 2) * kick), sq * (1 + 0.1 * Math.cos(w * 2.3) * kick + 0.2 * (1 - over)));
      if (gone > 0 && once('off')) { sound.play('heave', { rate: 0.75 }); sound.play('jump'); } if (t > 1.5) sack.visible = false;
      grave(1.22, 0.12);
    },
    mallet() {
      // In the bandit's two hands the whole time: back over his head, then down on Pip, and each blow lands lower than the last
      const at = BLOWS, { u, n, since, y, z } = malletSwing(t), far = 1.15 + 0.35 * big, hy = y * big, hz = far - z * big;
      const reach = Math.hypot(far - 0.44 * big, big - 0.78 * size / 0.74), top = Math.max(0.06, (0.78 - 0.3 * Math.max(0, n + (since < 0.2 ? 0 : 1))) * size / 0.74);
      mallet.visible = t < 1.5; mallet.position.set(0, hy, hz); mallet.scale.setScalar((reach / 1.5) * (1 - ss(t, 1.3, 1.5)) + 0.001);
      mallet.rotation.x = lerp(Math.asin(clamp((top - hy) / reach, -1, 1)), 1.95, u);
      at.forEach((a, i) => { if (t >= a && once('hit' + i)) { sound.play('slab', { rate: 1.25 - i * 0.12, gain: 1.2 }); sound.play('tamp', { rate: 0.8 }); shake(0.3 + i * 0.06); dust(9, 1.6, i < 2 ? '#d8dbe6' : '#6b5443'); for (let k = 0; k < 5; k++) toss('#ffe58a', 0.07, 0.07, 0.02, 0, 0.9 - i * 0.3, 0, rnd(-3, 3), rnd(2, 4), rnd(-3, 3), { spin: 14 }).shrink = 3.5; } });
      const hits = n + 1, jolt = n < 0 ? 0 : Math.exp(-since * 13); P.y -= 0.37 * (hits - jolt * 0.25); P.sy = 1 - 0.34 * jolt; P.sx = 1 + 0.2 * jolt; P.spin = 0.1 * Math.sin(t * 60) * jolt; // driven in like a tent peg
      if (hits >= 3 && since > 0.12) P.hide = true;
      grave(1.2, 0.1);
    },
  };

  return {
    get on() { return !!kind; },
    get long() { return LONG[kind] || 1.3; },
    // from: where on the planet the one who caught him is standing
    start(who, up, heading, from, by = 1) {
      this.reset(); big = by; kind = fateOf(who); t = 0; seed = kind === 'cash' ? 0 : Math.random() * 6;
      upv.copy(up); zw.copy(from || heading).sub(up); zw.addScaledVector(up, -zw.dot(up)); if (zw.lengthSq() < 1e-9) zw.copy(heading); zw.normalize(); xw.crossVectors(upv, zw).normalize();
      stage.quaternion.setFromRotationMatrix(basis.makeBasis(xw, upv, zw)); stage.visible = bits.visible = true;
      return kind;
    },
    // Call once he has been put where he stands and has struck his pose: feet is that place
    update(dt, feet) {
      if (!kind) return;
      t += dt; stage.position.copy(feet); spot.set(0, 0, 0);
      Object.assign(P, { x: 0, y: 0, z: 0, spin: 0, tip: 0, roll: 0, sx: 1, sy: 1, hide: false, bald: false, stretch: 1 });
      FATES[kind](); fall(dt);
      const r = pip.root; r.visible = !P.hide;
      if (P.hide) return;
      r.position.addScaledVector(xw, P.x).addScaledVector(upv, P.y).addScaledVector(zw, P.z);
      if (P.spin) r.quaternion.multiply(q.setFromAxisAngle(Y, P.spin));
      if (P.tip || P.roll) { // about the middle of him, so he tumbles instead of swinging on his heels
        v.set(0, 0.6 * size, 0).applyQuaternion(r.quaternion); r.position.add(v);
        if (P.tip) r.quaternion.multiply(q.setFromAxisAngle(X, P.tip)); if (P.roll) r.quaternion.multiply(q.setFromAxisAngle(Z, P.roll));
        r.position.sub(v.set(0, 0.6 * size, 0).applyQuaternion(r.quaternion));
      }
      r.scale.set(size * P.sx, size * P.sy, size * P.sx);
      pip.sprout.visible = !P.bald; if (P.stretch !== 1) pip.sprout.scale.y *= P.stretch;
    },
    reset() {
      kind = ''; t = 0; done.clear(); next = 0; for (const o of loose) o.on = false; for (const o of things) o.visible = false;
      stage.visible = bits.visible = false; pip.root.visible = true; pip.root.scale.setScalar(size); pip.sprout.visible = true;
    },
  };
}
