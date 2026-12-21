// Moving pieces live outside the baked height map. Keep their meshes and
// collisions on the same simulation clock as Pip, including pause and retry.
import * as THREE from 'three';
import { R } from '../sphere.js';
import { Build, pipe, signal } from './kit.js';

const smooth = THREE.MathUtils.smoothstep;
const NEAR = Math.cos(102 / R);
const STEPS = 18, RISE = 0.47, RAD = 4.38, LOCK = 15;
export const HELIX_TOP = STEPS * RISE + 0.4;

function mount(scene, matrix) {
  const root = new THREE.Group();
  root.matrixAutoUpdate = false;
  root.matrix.copy(matrix);
  scene.add(root);
  return root;
}

function leverAt(scene, site, { frame, state, world }, length) {
  const lever = site.spots.lever, here = {};
  const base = mount(scene, frame(site, lever.x, lever.y, lever.z));
  const arm = new THREE.Group(), r = length * 0.05;
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.8, r, length, 12), new THREE.MeshStandardMaterial({ color: '#cfd4dc', metalness: 0.7, roughness: 0.3 }));
  const knob = new THREE.Mesh(new THREE.SphereGeometry(r * 3, 18, 12), new THREE.MeshStandardMaterial({ color: '#e3271d', roughness: 0.3, emissive: '#7a0d08' }));
  rod.position.y = length / 2;
  knob.position.y = length;
  rod.castShadow = knob.castShadow = true;
  arm.add(rod, knob);
  base.add(arm);
  arm.rotation.x = -0.55;
  return {
    where: site.at(lever.x, lever.z),
    near(up) {
      if (state.alt >= 1.6 || site.dir.dot(up) < site.near || world.places.find(up) !== site) return false;
      site.local(up, here);
      return Math.hypot(here.x - lever.x, here.z - lever.z) < lever.near;
    },
    update(visible, t, duration) {
      base.visible = visible;
      const pull = smooth(t, 0, 0.24) * (1 - smooth(t, duration - 0.6, duration));
      arm.rotation.x = -0.55 + 1.1 * pull;
      knob.material.emissiveIntensity = 0.8 + pull;
    },
  };
}

function buildStairs(scene, site) {
  const b = new Build(site, {}, { sheet: [8, 8] });
  b.site.right.copy(site.right);
  b.site.forward.copy(site.forward);
  const spin = (i, k) => i * 2 * Math.PI / (STEPS - 1) + k * Math.PI;
  for (const k of [0, 1]) {
    const pts = [], color = k ? '#62d9d4' : '#4f93f3';
    for (let i = -1; i <= STEPS; i += 0.5) {
      const a = spin(i, k);
      pts.push([Math.sin(a) * (RAD + 1.1), (i + 1) * RISE + 0.48, Math.cos(a) * (RAD + 1.1)]);
    }
    const end = new THREE.Color(k ? '#4f93f3' : '#62d9d4');
    b.put('logo', pipe(pts, 0.16, 110, 10), (x, y, z, c) => c.set(color).lerp(end, y / 11));
    for (let i = 0; i < STEPS; i++) {
      const a = spin(i, k), x = Math.sin(a) * RAD, z = Math.cos(a) * RAD, y = (i + 1) * RISE;
      // A tread with its riser under it, and wide enough to meet the next at the outer edge: a closed stair, nothing to slip between
      b.box(x, z, 2.06, 2.2, RISE + 0.04, { y: y - RISE - 0.04, ry: a, mat: 'plain', color: '#2a3850' });
      b.at('glow', new THREE.BoxGeometry(1.68, 0.05, 0.06).translate(0, y - 0.03, 1.1), color, { x, z, ry: a }, 1.5);
      if (i % 2) b.put('plain', pipe([[x * 0.9, y - 0.1, z * 0.9], [x * 0.1, y - 0.1, z * 0.1]], 0.06, 2, 6, false), '#6f8fc0');
    }
  }
  const glow = signal(null), { group } = b.finish(scene, { glow });
  const steps = b.site.solids, rest = steps.map(({ s, c }) => ({ s, c }));
  // Underneath, each is solid for two steps down. He was getting in under a tread from the side in the middle of a jump,
  // and from there the way is straight to the ground
  for (const step of steps) step.y0 = Math.max(-0.5, step.y1 - RISE * 2.2);
  // The enemies' long-range navigation grid is static. Only the live
  // collision pass should see the treads, never an old angle baked in.
  if (!site.map) site.chart();
  site.solids.push(...steps);
  return {
    group, glow,
    turn(angle) {
      group.quaternion.setFromAxisAngle(site.dir, angle);
      const s = Math.sin(angle), c = Math.cos(angle);
      for (let i = 0; i < steps.length; i++) {
        const step = steps[i], start = rest[i];
        step.s = start.s * c + start.c * s;
        step.c = start.c * c - start.s * s;
        step.x = step.s * RAD;
        step.z = step.c * RAD;
      }
    },
    riding(local, floor) {
      for (const step of steps) {
        if (Math.abs(step.y1 - floor) > 0.01) continue;
        const x = local.x - step.x, z = local.z - step.z;
        if (Math.abs(x * step.c - z * step.s) < step.hw + 0.3 &&
            Math.abs(x * step.s + z * step.c) < step.hd + 0.3) return true;
      }
      return false;
    },
  };
}

export function createHelixRide(scene, site, options) {
  const { state, enemies, sound, announce, heading, view, deed } = options;
  const lever = leverAt(scene, site, options, 2.3), stairs = buildStairs(scene, site);
  const summit = site.spots.top;
  let angle = 0, cool = 0;
  return {
    site,
    reset(keep = false) {
      // A paid continue resamples the floor at the position of death.
      // Keep that exact tread underneath Pip until the run resumes.
      if (keep) return;
      angle = cool = 0;
      lever.update(false, 0, LOCK);
      stairs.turn(0);
      stairs.glow.color.setRGB(1, 1, 1);
    },
    offer(up) { return cool <= 0 && lever.near(up) ? '100× halt · Lock stairs for 15s' : ''; },
    act() {
      cool = 23;
      enemies.shock(lever.where, 34, 0, 7);
      sound.play('gate', { rate: 0.68 });
      sound.play('bell', { gain: 0.6, rate: 1.4 });
      announce('100× halt · Zombies stunned · Stairs locked for 15s');
    },
    update(dt, local, inside, up) {
      const visible = site.dir.dot(up) > NEAR;
      stairs.group.visible = visible;
      if (state.mode === 'dead') return;
      cool = Math.max(0, cool - dt);
      const t = 23 - cool, locked = t < LOCK;
      lever.update(visible, t, LOCK);
      if (!visible) return;
      if (locked) {
        const pulse = t > LOCK - 3 ? 0.75 * Math.sin(t * 9) : 0;
        stairs.glow.color.setRGB(0.3, 2.9 + pulse, 0.45);
      } else {
        stairs.glow.color.setRGB(1, 1, 1);
        const delta = dt * 0.18 * smooth(t, LOCK, LOCK + 0.65);
        if (inside && state.grounded && stairs.riding(local, state.floor)) {
          up.applyAxisAngle(site.dir, delta);
          heading.applyAxisAngle(site.dir, delta);
          view.applyAxisAngle(site.dir, delta);
        }
        angle = (angle + delta) % (2 * Math.PI);
        stairs.turn(angle);
      }
      if (inside && state.grounded && state.alt > summit.y - 0.3 && Math.hypot(local.x, local.z) < summit.r)
        deed('helix', 'Order filled at the top');
    },
  };
}

const IMPACT = 2.1, END = 5.2, SWING = 1.33, REACH = 10;

function buildCrane(scene, site, frame) {
  const base = mount(scene, frame(site, 9.6, 9.25, -4.2));
  const pivot = new THREE.Group(), trolley = new THREE.Group(), load = new THREE.Group();
  base.add(pivot);
  pivot.add(trolley);
  trolley.add(load);
  const paint = new THREE.MeshStandardMaterial({ color: '#f9b524', metalness: 0.35, roughness: 0.5 });
  const steel = new THREE.MeshStandardMaterial({ color: '#373e4e', metalness: 0.52, roughness: 0.48 });
  const band = new THREE.MeshBasicMaterial({ color: '#ffbf47' });
  const box = (node, mat, w, h, d, x, y) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(x, y, 0);
    mesh.castShadow = mesh.receiveShadow = mat !== band;
    node.add(mesh);
    return mesh;
  };
  box(pivot, paint, 8.6, 0.5, 0.5, -2.9, 0);
  box(pivot, steel, 1.5, 0.92, 1, 1.6, -0.18);
  const extension = box(pivot, paint, 4.75, 0.32, 0.34, -5.1, 0);
  box(trolley, steel, 0.88, 0.32, 0.84, 0, -0.27);
  const cable = box(trolley, steel, 0.055, 1, 0.055, 0, 0);
  box(load, steel, 1.55, 1.1, 1.55, 0, 0);
  box(load, paint, 1.64, 0.2, 1.64, 0, 0.33);
  box(load, band, 1.61, 0.12, 1.61, 0, -0.32);
  // The floor is spherical. Derive the pulse direction from the magnet's
  // deployed transform so the game and the VFX share the same target.
  const target = new THREE.Vector3(-REACH * Math.cos(SWING), -6.9, REACH * Math.sin(SWING))
    .applyMatrix4(base.matrix).normalize();
  function pose(t) {
    const deployed = smooth(t, 0.2, 1.65) - smooth(t, 3.25, END);
    const raised = smooth(t, 0, 0.72) - smooth(t, 4.45, END);
    const drop = smooth(t, 1.65, IMPACT) - smooth(t, 2.5, 3.25);
    const length = 5.2 - 1.85 * raised + 3 * drop;
    pivot.rotation.y = SWING * deployed;
    trolley.position.x = -6 - (REACH - 6) * deployed;
    extension.position.x = trolley.position.x + 1.85;
    cable.scale.y = length;
    cable.position.y = -length / 2;
    load.position.y = -length;
    band.color.setRGB(1 - deployed * 0.8, 0.55 + deployed * 0.9, 0.07 + deployed * (1.8 + drop * 3));
  }
  pose(0);
  return { base, target, pose };
}

const COLORS = ['#ffd76a', '#5ad0ff', '#ff8fb8', '#9d8cff', '#6fe0a8'];
function fireworks(scene, site) {
  // Two fountains and two shells per winner, plus the crane discharge,
  // all in one bounded point batch. No allocations per moving particle.
  const c = document.createElement('canvas');
  c.width = c.height = 32;
  const x = c.getContext('2d'), g = x.createRadialGradient(16, 16, 0, 16, 16, 16);
  g.addColorStop(0, '#fff');
  g.addColorStop(0.24, 'rgba(255,255,255,.82)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, 32, 32);
  const count = 1100, pos = new Float32Array(count * 3), col = new Float32Array(count * 3);
  const sparks = Array.from({ length: count }, () => ({ life: 0, v: new THREE.Vector3(), color: new THREE.Color() }));
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3).setUsage(THREE.DynamicDrawUsage));
  const sky = new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.57, map: new THREE.CanvasTexture(c), vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
  sky.frustumCulled = sky.visible = false;
  scene.add(sky);
  const point = new THREE.Vector3();
  let index = 0;
  function spray(origin, n, color, speed, fountain = false) {
    for (let j = 0; j < n; j++) {
      const k = index++ % count, p = sparks[k];
      origin.toArray(pos, k * 3);
      p.color.set(j % 5 === 0 ? '#ffffff' : color);
      p.v.randomDirection().multiplyScalar(speed * (0.55 + Math.random() * 0.45));
      if (fountain) p.v.addScaledVector(site.dir, 6 + Math.random() * 5);
      p.life = (fountain ? 0.5 : 1.22) + Math.random() * 0.66;
    }
  }
  return {
    reset() {
      index = 0;
      col.fill(0);
      for (const p of sparks) p.life = 0;
      sky.visible = false;
    },
    launch(i) {
      for (const side of [-1, 1]) {
        site.at(side * 9, 6, point).multiplyScalar(R + 0.46);
        spray(point, 44, i % 2 ? COLORS[i] : '#ffbd45', 2.6, true);
      }
    },
    burst(i) {
      for (const side of [-1, 1]) {
        site.at(site.spots.sky.x + side * (5 + i), site.spots.sky.z + 13, point).multiplyScalar(R + 11 + i * 1.1);
        spray(point, 100, COLORS[i], 6 + i);
      }
    },
    discharge(at) {
      spray(point.copy(at).multiplyScalar(R + 2.6), 120, '#67ebff', 12);
    },
    update(dt, visible) {
      let live = false;
      for (let k = 0; k < count; k++) {
        const p = sparks[k];
        if (p.life <= 0) continue;
        p.life -= dt;
        const i = k * 3;
        p.v.addScaledVector(site.dir, -7 * dt);
        pos[i] += p.v.x * dt; pos[i + 1] += p.v.y * dt; pos[i + 2] += p.v.z * dt;
        const alpha = Math.min(1, Math.max(0, 1.6 * p.life)) ** 2 * 2.2;
        col[i] = p.color.r * alpha; col[i + 1] = p.color.g * alpha; col[i + 2] = p.color.b * alpha;
        live ||= p.life > 0;
      }
      sky.visible = visible && live;
      if (sky.visible) geo.attributes.position.needsUpdate = geo.attributes.color.needsUpdate = true;
    },
  };
}

export function createHackerShow(scene, site, options) {
  const { enemies, sound, shake, dust, announce, deed, frame } = options;
  const lever = leverAt(scene, site, options, 1.3), crane = buildCrane(scene, site, frame), show = fireworks(scene, site);
  const stage = site.at(0, 6).multiplyScalar(R + 3);
  let cool = 0, launched = 0, burst = 0;
  return {
    site,
    reset() {
      cool = launched = burst = 0;
      lever.update(false, 0, 5);
      crane.pose(0);
      show.reset();
    },
    offer(up) { return cool <= 0 && lever.near(up) ? 'Pull the lever · Crane strike' : ''; },
    act() {
      cool = 22;
      launched = burst = 0;
      sound.play('gate', { rate: 0.8 });
      sound.play('rope', { rate: 0.65 });
      shake?.(0.4);
      dust(18, 2, '#ffd76a');
      enemies.shock(lever.where, 75, 0, 4.2);
      if (!deed('hackers', 'Fireworks for the top five')) announce('Once more for the winners');
    },
    update(dt, local, inside, up) {
      const visible = site.dir.dot(up) > NEAR;
      crane.base.visible = visible;
      const last = 22 - cool;
      cool = Math.max(0, cool - dt);
      const t = 22 - cool;
      lever.update(visible, t, 5);
      if (last > 6) return;
      if (last < END) crane.pose(t);
      if (launched < COLORS.length && t >= launched * 0.84) {
        show.launch(launched++);
        sound.play('salute', { at: stage, reach: 38 });
      }
      if (burst < launched && t >= burst * 0.84 + 0.25) show.burst(burst++);
      if (last < IMPACT && t >= IMPACT) {
        enemies.shock(crane.target, 14, 1, 5);
        show.discharge(crane.target);
        sound.play('quake', { at: stage, reach: 23, gain: 0.8 });
        if (inside) shake?.(0.65);
      }
      show.update(dt, visible);
    },
  };
}
