// Block Party: what there is to do on a planet that has come back to life.
// Every transaction on Injective worth ten dollars or more is one more dead
// man, there is no limit to them, and Pip has no stone on his back. He runs
// until somebody has hold of him.
import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { loadMarkets } from '../chain.js';
import { R, buildCourse } from './course.js';
import { createRunner } from './runner.js';
import { createGround, createCrowd, SKY } from './scenery.js';
import { createCrew } from './crew.js';

const { clamp, damp } = THREE.MathUtils;
const TICK = 1 / 30, BEST = 'dead-chain:party';
const clockOf = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const money = (n) => `$${n >= 1e6 ? `${(n / 1e6).toFixed(1)}M` : Math.round(n).toLocaleString('en-US')}`;
export function readBest() { try { const b = JSON.parse(localStorage.getItem(BEST)); return { time: Number(b?.time) || 0, crowd: Number(b?.crowd) || 0 }; } catch { return { time: 0, crowd: 0 }; } }

export function createParty({ renderer, sound, input, pip, pipSize, free, $, onLeave }) {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(66, 1, 0.1, 420);
  let active = false, stage = 'off', built = false, home = null, crowd = null, course = null, me = null, disc = null, target = null, quad = null;
  let crew = null, post = null, waiting = false, run = 0, acc = 0, gone = 0, span = TICK, got = null, spare = null, skip = false, heights = 0, extra = [];
  let time = 0, clock = 0, loading = 0, tilt = 0.4, camAlt = 0, shown = {}, last = 0, over = 0, tail = '', beat = 0, shownAt = 0;
  const pos = new THREE.Vector3(), right = new THREE.Vector3(), up = new THREE.Vector3(), fwd = new THREE.Vector3(), eye = new THREE.Vector3(), look = new THREE.Vector3(), basis = new THREE.Matrix4(), size = new THREE.Vector2();
  const hemi = new THREE.HemisphereLight('#ffffff', '#9ccf8a', 2.3), sun = new THREE.DirectionalLight('#fff4dc', 1.9);
  const still = { x: 0, y: 0, active: false };

  // The crowd on its own thread. Opened as a file on disk there is no such thread, and it walks on this one
  function hire() {
    const inline = () => { const c = createCrew((m) => arrive(m)); post = (m) => c(m); waiting = false; };
    try {
      crew = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
      crew.onmessage = (e) => arrive(e.data);
      crew.onerror = () => { crew?.terminate(); crew = null; inline(); if (active) post({ reset: true }); };
      post = (m, give) => crew.postMessage(m, give || []);
    } catch { inline(); }
    loadMarkets().then((markets) => { if (markets) post({ markets }); });
  }
  function build() {
    built = true;
    course = buildCourse(); me = createRunner(course); crowd = createCrowd();
    disc = new THREE.Mesh(new THREE.CircleGeometry(0.42, 20).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#0d2b1c', transparent: true, opacity: 0.35, depthWrite: false }));
    scene.background = SKY;
    scene.add(createGround(course), ...crowd.meshes, disc, hemi, sun, sun.target);
    target = new THREE.WebGLRenderTarget(4, 4, { samples: 4, colorSpace: THREE.SRGBColorSpace, generateMipmaps: false });
    quad = new FullScreenQuad(new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, uniforms: { map: { value: target.texture } },
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: 'uniform sampler2D map; varying vec2 vUv; void main() { gl_FragColor = vec4(texture2D(map, vUv).rgb, 1.0);\n#include <colorspace_fragment>\n}' }));
    hire();
  }
  function arrive(m) {
    waiting = false;
    if (m.run !== run || !active) { spare = m; return; }
    spare = got; got = m; span = Math.max(TICK, gone); shownAt = 0;
    crowd.take(m);
    if (stage !== 'play') return;
    if (m.stomp >= 0 && !me.grounded && me.vy < 2) { me.bounce(); sound.play('stomp', { gain: 0.7, rate: 1.5 }); }
    else if (m.caught >= 0) caught();
  }

  const set = (id, text) => { if (shown[id] !== text) { shown[id] = text; $(id).textContent = text; } };
  const show = (id, on) => { if (shown[id + '!'] !== on) { shown[id + '!'] = on; $(id).hidden = !on; } };
  const veil = (secs) => { const v = $('veil'); v.style.transition = 'none'; v.style.opacity = 1; if (!secs) return; void v.offsetWidth; v.style.transition = `opacity ${secs}s ease`; v.style.opacity = 0; };

  function enter() {
    if (active) return;
    active = true; stage = 'load'; loading = 0; shown = {}; veil();
    $('party').hidden = false; for (const id of ['party-hud', 'party-over', 'party-say']) show(id, false);
  }
  function begin() {
    if (!built) build();
    home = pip.root.parent; scene.add(pip.root); pip.unburden(true); pip.root.visible = true;
    camera.updateMatrixWorld(); renderer.compile(scene, camera);
    again(); veil(0.8);
  }
  function again() {
    me.reset(); run++; got = null; acc = gone = clock = 0; over = 0; tilt = 0.4; camAlt = 0; skip = false; extra = []; heights = 0; tail = '';
    crowd.take({ near: null, nearCount: 0, far: null, farCount: 0 });
    post({ reset: true });
    stage = 'play'; show('party-over', false); show('party-hud', true);
    set('party-big', 'Block Party'); set('party-small', 'Every Injective transaction from $10 is one more zombie. Climb, jump, keep moving.'); show('party-say', true);
    input.takeJump(); input.takeSlide(); input.takeLook(); input.takeTilt(); sound.score(true);
    if (free()) input.lock();
  }
  function caught() {
    stage = 'over'; over = 0; me.speed = 0; me.slide = 0; show('party-say', false);
    const best = readBest(), crowdNow = got.count, record = clock > best.time;
    try { localStorage.setItem(BEST, JSON.stringify({ time: Math.max(best.time, clock), crowd: Math.max(best.crowd, crowdNow) })); } catch { /* private mode */ }
    set('party-result', clockOf(clock)); set('party-final', `${crowdNow.toLocaleString('en-US')} ${crowdNow === 1 ? 'zombie' : 'zombies'} on the planet`);
    set('party-record', record ? 'Your longest run yet' : `Longest run ${clockOf(best.time)}`);
    sound.play('caught', { gain: 0.9 }); sound.score(false);
  }
  function leave() {
    if (!active) return;
    active = false; stage = 'off'; run++; sound.score(false);
    pip.unburden(false); home?.add(pip.root); $('party').hidden = true; input.unlock(); veil(0.6); onLeave();
  }
  $('party-again').addEventListener('click', again);
  $('party-leave').addEventListener('click', leave);

  function update(dt) {
    if (stage === 'load') { if (++loading > 2) begin(); return; }
    const now = performance.now(); if (last && now - last > 1000) skip = true; last = now;
    time += dt;
    const playing = stage === 'play', stick = playing ? input.steer() : still, swing = input.takeLook(), tip = input.takeTilt(), jump = input.takeJump(), slide = input.takeSlide();
    if (playing) {
      clock += dt; me.look(swing); tilt = clamp(tilt + tip, 0.12, 1.15);
      if (clock > 5) show('party-say', false);
      // The camera that follows him comes round after his heading
      if (!free() && stick.active) { const c = me.view, h = me.heading, u = me.up, s = u.x * (c.y * h.z - c.z * h.y) + u.y * (c.z * h.x - c.x * h.z) + u.z * (c.x * h.y - c.y * h.x), d = c.x * h.x + c.y * h.y + c.z * h.z; if (d > -0.75) me.look(-Math.atan2(s, d) * (1 - Math.exp(-1.5 * dt))); }
      for (let n = Math.max(1, Math.ceil(dt / 0.0175)), i = 0; i < n; i++) {
        const heard = me.step(dt / n, stick, jump && !i, slide && !i);
        if (heard === 'jump') sound.play('jump'); else if (heard === 'vault') sound.play('heave', { gain: 0.5 }); else if (heard === 'slide') sound.play('scrape', { rate: 1.5 });
        else if (heard === 'pad') sound.play('unfurl', { gain: 0.8, rate: 1.4 }); else if (heard === 'land' && me.fell > 7) sound.play('land', { gain: 0.6 });
      }
    } else if ((over += dt) > 0.9 && $('party-over').hidden) { show('party-over', true); show('party-hud', false); input.unlock(); $('party-again').focus(); }

    // Pip
    up.set(me.up.x, me.up.y, me.up.z); fwd.set(me.heading.x, me.heading.y, me.heading.z); right.crossVectors(up, fwd);
    const sunk = playing ? 0 : clamp(over / 0.7, 0, 1) * 0.9 * pipSize;
    pip.root.position.copy(up).multiplyScalar(R + me.alt - sunk); pip.root.quaternion.setFromRotationMatrix(basis.makeBasis(right, up, fwd));
    const foot = pip.update(dt, { speed: me.speed, turn: clamp(me.turn, -4, 4), airborne: !me.grounded, beat: 0, time, slide: me.slide > 0 ? 1 : 0 });
    if (foot && me.grounded && playing) sound.play('step', { gain: 0.6 });
    disc.visible = playing; const floor = course.probe(me.up.x, me.up.y, me.up.z, me.alt, 0.3, 0.1, 0.3).floor;
    disc.position.copy(up).multiplyScalar(R + floor + 0.04); disc.quaternion.copy(pip.root.quaternion); disc.scale.setScalar(1 - 0.09 * Math.min(5, me.alt - floor));

    // The camera: behind and above, closer where something would stand between
    camAlt = damp(camAlt, me.alt, me.grounded ? 9 : 5, dt);
    const back = camera.aspect < 1 ? 9.5 : 8, cs = Math.cos(tilt), sn = Math.sin(tilt); look.copy(up).multiplyScalar(R + camAlt + 1.1);
    let reach = back;
    for (let d = 1.5; d <= back; d += 0.8) {
      eye.copy(look).addScaledVector(fwd.set(me.view.x, me.view.y, me.view.z), -d * cs).addScaledVector(up, d * sn); const high = eye.length() - R; eye.normalize();
      if (course.probe(eye.x, eye.y, eye.z, high, 0, 0.3, 0.35).wall) { reach = Math.max(2, d - 0.8); break; }
    }
    beat = beat ? (reach < beat ? damp(beat, reach, 18, dt) : damp(beat, reach, 4, dt)) : reach;
    camera.position.copy(look).addScaledVector(fwd, -beat * cs).addScaledVector(up, beat * sn);
    if (camera.position.length() < R + 0.5) camera.position.setLength(R + 0.5);
    camera.up.copy(up); camera.lookAt(look.addScaledVector(fwd, 1.6)); camera.updateMatrixWorld();
    hemi.position.copy(up); sun.position.copy(pip.root.position).addScaledVector(up, 6).addScaledVector(fwd, -3).addScaledVector(right, 3); sun.target.position.copy(pip.root.position);
    sound.listen(camera.position, right.setFromMatrixColumn(camera.matrixWorld, 0));

    // The crowd is asked to take its next step, and is drawn on its way there meanwhile
    acc += dt; shownAt += dt;
    if (acc >= TICK && !waiting) {
      camera.getWorldDirection(fwd); const wide = Math.atan(Math.tan(camera.fov * Math.PI / 360) * Math.hypot(1, camera.aspect));
      gone = Math.min(acc, 0.1); acc = 0; waiting = true;
      const m = { run, dt: gone, pace: 1 + Math.min(0.2, clock / 1500), target: { x: me.up.x, y: me.up.y, z: me.up.z, alt: me.alt - (playing ? 0 : 3), falling: !me.grounded && me.vy < 1, low: me.slide > 0 },
        cam: { x: camera.position.x, y: camera.position.y, z: camera.position.z }, look: { x: fwd.x, y: fwd.y, z: fwd.z }, cone: Math.cos(Math.min(1.5, wide + 0.3)), close: 17 };
      if (heights) { m.height = heights; heights = 0; } if (skip) { m.skip = true; skip = false; } if (extra.length) { m.extra = extra; extra = []; }
      if (spare?.near) { m.near = spare.near; m.far = spare.far; spare = null; post(m, [m.near.buffer, m.far.buffer]); } else post(m);
    }
    const u = crowd.uniforms; u.k.value = Math.min(1, shownAt / span); u.time.value = time; u.stride.value = span; u.pip.value.copy(pip.root.position);

    if (!playing) return;
    set('party-count', (got?.count || 0).toLocaleString('en-US')); set('party-clock', clockOf(clock));
    if (got) {
      const words = got.waiting ? 'Listening for the next block' : got.live ? `Live · ${got.rate.toFixed(1)} a second · last ${money(got.latest)}` : 'Chain out of reach · sample transactions';
      if (words !== tail) set('party-source', tail = words);
      if (shown.live !== got.live) { shown.live = got.live; $('party-source').classList.toggle('live', got.live); }
    }
  }
  return {
    get active() { return active; },
    get looking() { return active && stage === 'play'; },
    enter, leave, update,
    block(height) { heights = height; },
    render() {
      if (stage === 'load' || stage === 'off') return;
      renderer.getDrawingBufferSize(size); if (target.width !== size.x || target.height !== size.y) target.setSize(size.x, size.y);
      renderer.setRenderTarget(target); renderer.render(scene, camera); renderer.setRenderTarget(null); quad.render(renderer);
    },
    resize(aspect) { camera.aspect = aspect; camera.fov = aspect < 1 ? 78 : 62; camera.updateProjectionMatrix(); },
    // For the checks in the browser
    debug: { get me() { return me; }, get got() { return got; }, get course() { return course; }, get stage() { return stage; }, get clock() { return clock; }, get threaded() { return !!crew; }, camera, flood(n) { for (let i = 0; i < n; i++) extra.push(10 ** (1 + Math.random() * 3.5)); }, view(t) { tilt = t; } },
  };
}
