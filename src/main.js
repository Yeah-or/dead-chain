import '@fontsource/grenze-gotisch/700.css';
import '@fontsource/barlow-condensed/400.css';
import '@fontsource/barlow-condensed/500.css';
import './style.css';
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { SMAAPass } from 'three/addons/postprocessing/SMAAPass.js';
import { R, SPAWN, height, surfacePoint, flatten, walk, signedAngle, anyTangent } from './sphere.js';
import { uniforms, FOG } from './materials.js';
import { createWorld, skyMoon } from './world.js';
import { createPip } from './pip.js';
import { createInput } from './input.js';
import { createHeartbeat } from './heartbeat.js';
import { connectChain, explorerLink } from './chain.js';
import { createEnemies, dollars } from './enemies.js';

const RUN_SPEED = 10.5;
const GRAVITY = 27;
const JUMP = 10.6;
const PIP = 0.74; // how big Pip is next to the model he was drawn as
const BODY = 0.4;

const $ = (id) => document.getElementById(id);
const { damp, lerp, clamp, smoothstep } = THREE.MathUtils;

// Headstones are drawn with the title font, so it has to be ready first.
await Promise.all(['700 40px "Grenze Gotisch"', '500 40px "Barlow Condensed"'].map((f) => document.fonts.load(f))).catch(() => {});

const renderer = new THREE.WebGLRenderer({ canvas: $('view'), powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.25;

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(FOG, 0.017);
const camera = new THREE.PerspectiveCamera(58, 1, 0.1, 900);

const hemi = new THREE.HemisphereLight('#7fa6d8', '#1d2333', 1.15);
const moonLight = new THREE.DirectionalLight('#b4cfff', 3.1);
moonLight.castShadow = true;
moonLight.shadow.mapSize.set(2048, 2048);
Object.assign(moonLight.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 1, far: 130 });
moonLight.shadow.bias = -0.0004;
moonLight.shadow.normalBias = 0.05;
const rim = new THREE.DirectionalLight('#7a6bff', 0.9);
scene.add(hemi, moonLight, moonLight.target, rim, rim.target);

const world = createWorld(scene);
const pip = createPip();
pip.root.scale.setScalar(PIP);
scene.add(pip.root);

const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 }));
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.42, 0.55, 0.85);
const bloomSize = bloom.setSize.bind(bloom);
bloom.setSize = (w, h) => bloomSize(w / 2, h / 2); // soft glow doesn't need full resolution
composer.addPass(bloom);
composer.addPass(new OutputPass());
composer.addPass(new SMAAPass()); // catches bright edges that MSAA misses

// Render as sharp as the screen allows, within a sane pixel budget.
const sharpest = () => Math.min(devicePixelRatio, 2, Math.sqrt(3.4e6 / (innerWidth * innerHeight)));
const softest = () => Math.min(sharpest(), 1.25);
let quality = 1; // 1 = sharpest, 0 = softest
function resize() {
  const ratio = lerp(softest(), sharpest(), quality);
  camera.aspect = innerWidth / innerHeight;
  camera.fov = camera.aspect < 1 ? 72 : 58;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(ratio); renderer.setSize(innerWidth, innerHeight, false);
  composer.setPixelRatio(ratio); composer.setSize(innerWidth, innerHeight);
}
addEventListener('resize', resize);
resize();

// --- Player state -----------------------------------------------------------
const up = SPAWN.clone(); // Pip's position as a unit vector, also his "up"
const heading = anyTangent(up);
const view = heading.clone(); // where the camera looks, along the ground
const moonDir = heading.clone().applyAxisAngle(up, 0.55); // carried along with Pip
const state = { mode: 'title', paused: false, distance: 0, speed: 0, alt: 0, vy: 0, grounded: true, turn: 0, blend: 0, jam: 0, dead: 0 };

const heart = createHeartbeat(() => uniforms.uWaveOrigin.value.copy(up));
const input = createInput($('view'), { onPause: () => state.mode === 'run' && setPaused(!state.paused) });

// --- The chain --------------------------------------------------------------
const enemies = createEnemies(scene, world, { eye: camera.position, onCatch: (e) => die(e.order) });
let replay = 0;
const chain = connectChain({
  onBlock(height) { heart.beat(); $('block').textContent = `Block ${height.toLocaleString('en-US')}`; },
  onOrder: (order) => enemies.offer(order),
  onStatus(live) {
    heart.setLive(live);
    $('chain').classList.toggle('live', live);
    if (!live) $('block').textContent = chain?.last.length ? 'Chain out of reach. Replaying the last orders' : 'Looking for the chain';
  },
});
// With no connection, the last real orders seen rise again.
function haunt(dt) {
  if (chain.live || !chain.last.length || (replay -= dt) > 0) return;
  replay = 0.55;
  const order = chain.last[Math.floor(Math.random() * chain.last.length)];
  enemies.offer({ ...order, at: Date.now(), again: true });
}

let best = 0;
try { best = Number(localStorage.getItem('dead-chain:best')) || 0; } catch { /* private mode */ }
function die(order) {
  state.mode = 'dead'; state.dead = 0; state.speed = 0;
  dust(12, 1.6);
  const run = Math.floor(state.distance), record = run > best;
  if (record) { best = run; try { localStorage.setItem('dead-chain:best', best); } catch { /* private mode */ } }
  $('killer').textContent = `Buried by a ${dollars(order.usd)} order`;
  $('details').textContent = `Someone placed a ${order.side} order on ${order.ticker} in block ${order.height.toLocaleString('en-US')}.`;
  $('score').textContent = record ? `${run} metres, your best yet` : `${run} metres. Your best is ${best}`;
  $('proof').href = explorerLink(order.hash);
  document.body.classList.add('dead');
  setTimeout(() => { if (state.mode === 'dead') { $('dead').hidden = false; $('again').focus(); } }, 1300);
}
function again() {
  if (state.mode !== 'dead') return;
  up.copy(SPAWN); heading.copy(anyTangent(up)); view.copy(heading); moonDir.copy(heading).applyAxisAngle(up, 0.55);
  Object.assign(state, { mode: 'title', distance: 0, speed: 0, alt: 0, vy: 0, grounded: true, turn: 0, jam: 0, dead: 0 });
  enemies.reset();
  $('dead').hidden = true;
  document.body.classList.remove('dead');
  start();
}
$('again').addEventListener('click', again);

function start() {
  if (state.mode === 'run') return;
  state.mode = 'run';
  input.takeJump();
  document.body.classList.add('running');
  $('start').blur();
}
function setPaused(p) {
  state.paused = p;
  $('paused').hidden = !p;
  if (p) $('resume').focus(); else $('resume').blur();
}
$('start').addEventListener('click', start);
$('resume').addEventListener('click', () => setPaused(false));
document.addEventListener('visibilitychange', () => document.hidden && state.mode === 'run' && setPaused(true));

// --- Dust -------------------------------------------------------------------
const puffs = Array.from({ length: 22 }, () => {
  const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.16, 1), new THREE.MeshStandardMaterial({ color: '#75727c', transparent: true, opacity: 0, roughness: 1, depthWrite: false }));
  m.visible = false; m.userData.v = new THREE.Vector3(); m.userData.life = 0;
  scene.add(m);
  return m;
});
let puffAt = 0;
function dust(n, power = 1) {
  for (let i = 0; i < n; i++) {
    const p = puffs[puffAt++ % puffs.length];
    surfacePoint(up, 0.12, p.position);
    p.userData.v.copy(heading).multiplyScalar(-1.4 * power).addScaledVector(up, 1 + Math.random())
      .add(new THREE.Vector3().randomDirection().multiplyScalar(1.1 * power));
    p.userData.life = 1; p.visible = true;
  }
}

// --- Simulation -------------------------------------------------------------
const side = new THREE.Vector3(), want = new THREE.Vector3(), push = new THREE.Vector3(), next = new THREE.Vector3();

function step(dt) {
  const running = state.mode === 'run';
  if (running) {
    const s = input.steer();
    const old = heading.clone();
    if (s.active) {
      side.crossVectors(view, up);
      want.copy(view).multiplyScalar(s.y).addScaledVector(side, s.x).normalize();
      const a = signedAngle(heading, want, up);
      heading.applyAxisAngle(up, clamp(a, -15 * dt, 15 * dt));
    }
    if (input.takeJump() && state.grounded) { state.vy = JUMP; state.grounded = false; dust(4); }
    state.speed = damp(state.speed, RUN_SPEED, 3.2, dt);
    walk(up, heading, state.speed * dt, next);

    // Slide around anything solid that is taller than his feet.
    let hit = false;
    for (const c of world.colliders) {
      const min = c.r + BODY;
      if (2 - 2 * c.dir.dot(next) > (min * min) / (R * R) || state.alt > c.h - 0.15) continue;
      push.copy(next).sub(c.dir);
      flatten(push, next);
      const head = heading.dot(push);
      if (head < 0) {
        heading.addScaledVector(push, -head * 0.5);
        if (head < -0.97) heading.addScaledVector(side.crossVectors(push, next), 0.2);
        flatten(heading, next);
        if (head < -0.5) hit = true;
      }
      next.copy(c.dir).multiplyScalar(R).addScaledVector(push, min).normalize();
    }
    if (hit) state.speed = Math.max(3.5, state.speed * Math.exp(-dt * 9));
    const moved = up.angleTo(next) * R;
    state.distance += moved;

    // Wedged between two obstacles with nobody steering: turn until he's free.
    state.jam = moved < state.speed * dt * 0.4 ? state.jam + dt : Math.max(0, state.jam - dt * 2);
    if (state.jam > 0.2 && !s.active) heading.applyAxisAngle(up, 5 * dt);

    // Keep feet continuous over terrain while airborne.
    const rise = height(next) - height(up);
    up.copy(next);
    for (const v of [heading, view, moonDir, old]) flatten(v, up);
    if (!state.grounded) {
      state.vy -= GRAVITY * dt;
      state.alt += state.vy * dt - rise;
      if (state.alt <= 0) { state.alt = 0; state.vy = 0; state.grounded = true; dust(5, 1.3); }
    }
    state.turn = signedAngle(old, heading, up) / Math.max(dt, 1e-3);

    // The camera swings in behind him. While he runs at the camera, it holds.
    const a = signedAngle(view, heading, up);
    const rate = s.active && s.y < -0.5 ? 0 : s.active ? 1.5 : 3;
    view.applyAxisAngle(up, a * (1 - Math.exp(-rate * dt)));
  }

  if (state.mode === 'dead') state.dead += dt;
  haunt(dt);
  enemies.update(dt, uniforms.uTime.value, { up, heading, speed: state.speed }, { playing: running, alt: state.alt, distance: state.distance });

  heart.update(dt);
  const foot = pip.update(dt, { speed: state.speed, turn: state.turn, airborne: !state.grounded, beat: heart.level, time: uniforms.uTime.value });
  if (foot) dust(1, 0.6);
  for (const p of puffs) {
    if (!p.visible) continue;
    p.userData.life -= dt * 1.9;
    p.position.addScaledVector(p.userData.v, dt);
    p.userData.v.multiplyScalar(Math.exp(-dt * 3));
    p.scale.setScalar(1 + (1 - p.userData.life) * 2.2);
    p.material.opacity = Math.max(0, p.userData.life) * 0.3;
    if (p.userData.life <= 0) p.visible = false;
  }
}

// --- Camera and lights ------------------------------------------------------
const basis = new THREE.Matrix4(), right = new THREE.Vector3(), pos = new THREE.Vector3();
const camA = new THREE.Vector3(), camB = new THREE.Vector3(), lookA = new THREE.Vector3(), lookB = new THREE.Vector3(), camUp = new THREE.Vector3();
let camAlt = 0;

function place(dt) {
  // Caught: he is pulled down until only his eyes and his own headstone show.
  const buried = smoothstep(state.dead, 0.1, 0.9) * 0.93 * PIP;
  if (buried) state.alt = damp(state.alt, 0, 14, dt);
  surfacePoint(up, state.alt - buried, pos);
  right.crossVectors(up, heading);
  pip.root.position.copy(pos);
  pip.root.quaternion.setFromRotationMatrix(basis.makeBasis(right, up, heading));

  state.blend = damp(state.blend, state.mode === 'title' ? 0 : 1, 3.4, dt);
  const k = smoothstep(state.blend, 0, 1);
  const wide = camera.aspect > 1.3;

  // Title: in front of Pip, drifting gently, with room for the title on the left.
  const a = Math.sin(uniforms.uTime.value * 0.22) * 0.22 - 0.35;
  const t = heading.clone().applyAxisAngle(up, a), tr = new THREE.Vector3().crossVectors(t, up);
  const square = smoothstep(camera.aspect, 0.5, 1); // lift Pip clear of the title below him
  camA.copy(pos).addScaledVector(t, (wide ? 4.3 : lerp(5.4, 6.4, square)) * PIP).addScaledVector(up, 1.45 * PIP);
  lookA.copy(pos).addScaledVector(up, (wide ? 1.35 : lerp(0.55, -0.55, square)) * PIP).addScaledVector(tr, wide ? 1.35 * PIP : 0);

  // Run: behind and above. The camera only half-follows jumps.
  camAlt = damp(camAlt, state.alt * 0.45, 10, dt);
  surfacePoint(up, camAlt, camB);
  lookB.copy(camB).addScaledVector(view, 5.5).addScaledVector(up, 1.25);
  camB.addScaledVector(view, -7.3).addScaledVector(up, 3.85);
  if (state.dead) { // drift round the grave, close and low
    const d = smoothstep(state.dead, 0, 1.6), orbit = view.clone().applyAxisAngle(up, Math.PI - 0.5 - state.dead * 0.05);
    surfacePoint(up, 0, camA).addScaledVector(orbit, 5.6).addScaledVector(up, 2.1);
    surfacePoint(up, 0, lookA).addScaledVector(up, wide ? 0.95 : 0.1).addScaledVector(side.crossVectors(orbit, up), wide ? 1.7 : 0);
    camB.lerp(camA, d); lookB.lerp(lookA, d);
  }

  camera.position.lerpVectors(camA, camB, k);
  camUp.copy(up);
  camera.up.copy(camUp);
  camera.lookAt(lookA.lerp(lookB, k));

  uniforms.uUp.value.copy(up);
  uniforms.uPip.value.copy(pos);
  uniforms.uBeat.value = heart.level;
  uniforms.uWaveR.value = heart.since * 72;
  skyMoon.value.copy(moonDir).addScaledVector(up, 0.16).normalize();

  moonLight.target.position.copy(pos).addScaledVector(view, 10 * k);
  moonLight.position.copy(moonLight.target.position).addScaledVector(up, 40).addScaledVector(moonDir, 42);
  hemi.position.copy(up);
  rim.target.position.copy(pos);
  rim.position.copy(pos).addScaledVector(up, 4).addScaledVector(side.crossVectors(view, up), 9).addScaledVector(view, 4);
}

// --- Loop -------------------------------------------------------------------
let last = performance.now(), shown = -1;
function frame(now) {
  const raw = (now - last) / 1000;
  last = now;
  const dt = Math.min(raw, 0.05);
  if (!state.paused) {
    uniforms.uTime.value += dt;
    step(dt);
    place(dt);
    world.update(uniforms.uTime.value, pos, camera.position);
  }
  composer.render(dt);

  const d = Math.floor(state.distance);
  if (d !== shown) $('distance').textContent = shown = d;

  tune(raw);
}

// Trade sharpness for speed only when it really helps. If a drop doesn't make
// frames faster (a throttled window, say), undo it and leave quality alone.
const tuner = { n: 0, sum: 0, before: 0, done: false };
function tune(raw) {
  if (raw > 0.2 || state.paused || tuner.done) { tuner.n = tuner.sum = 0; return; }
  if (++tuner.n <= 30) return; // let things settle
  tuner.sum += raw;
  if (tuner.n < 120) return;
  const avg = tuner.sum / 90;
  tuner.n = tuner.sum = 0;
  if (tuner.before && avg > tuner.before * 0.92) { quality = 1; tuner.done = true; resize(); return; }
  tuner.before = 0;
  if (avg > 0.0195 && quality > 0) { tuner.before = avg; quality = Math.max(0, quality - 0.34); resize(); }
}
place(0);
enemies.warm(() => composer.render(0));
last = performance.now();
renderer.setAnimationLoop(frame);

if (import.meta.env.DEV) window.__dead = { enemies, chain, die, again, state, up, heading, view, world, renderer, scene, camera, step, place, frame, stats: () => ({ quality, ratio: renderer.getPixelRatio() }) };
