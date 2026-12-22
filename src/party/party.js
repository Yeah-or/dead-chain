// Block Party: what there is to do on a planet that has come back to life.
// Every transaction on Injective worth ten dollars or more is one more dead
// man, there is no limit to them, and Pip has no stone on his back. He runs
// until somebody has hold of him.
import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { loadMarkets } from '../chain.js';
import { R, buildCourse } from './course.js';
import { createRunner } from './runner.js';
import { createGround, createSigns, createCoins, createRing, createCrowd, SKY } from './scenery.js';
import { createTally, FULL } from './goals.js';
import { createCrew } from './crew.js';

const { clamp, damp } = THREE.MathUtils;
const TICK = 1 / 30, BEST = 'dead-chain:party', GOAL = 'dead-chain:party-goal', WHALE = 100000, BACK = 25; // a coin is there again after so many seconds
const store = (key, v) => { try { localStorage.setItem(key, v); } catch { /* private mode */ } };
const clockOf = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const money = (n) => `$${n >= 1e6 ? `${(n / 1e6).toFixed(1)}M` : Math.round(n).toLocaleString('en-US')}`;
export function readBest() { try { const b = JSON.parse(localStorage.getItem(BEST)); return { time: Number(b?.time) || 0, crowd: Number(b?.crowd) || 0, score: Number(b?.score) || 0 }; } catch { return { time: 0, crowd: 0, score: 0 }; } }

export function createParty({ touch: TOUCH = false, renderer, sound, input, pip, pipSize, free, $, onLeave }) {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(66, 1, 0.1, 420);
  let active = false, stage = 'off', built = false, home = null, crowd = null, course = null, me = null, disc = null, target = null, quad = null;
  let crew = null, post = null, waiting = false, run = 0, acc = 0, gone = 0, span = TICK, got = null, spare = null, skip = false, heights = 0, extra = [];
  let time = 0, clock = 0, loading = 0, tilt = 0.4, camAlt = 0, shown = {}, last = 0, over = 0, tail = '', beat = 0, shownAt = 0;
  let coins = null, ring = null, taken = null, blast = null, tally = createTally((() => { try { return Math.max(0, parseInt(localStorage.getItem(GOAL), 10) || 0); } catch { return 0; } })()), toast = 0, shake = 0, wait = 0, close = 17, whaled = 0;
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
    coins = createCoins(course.coins); taken = new Float32Array(course.coins.length); ring = createRing();
    scene.add(createGround(course), createSigns(course), coins.mesh, ring.mesh, ...crowd.meshes, disc, hemi, sun, sun.target);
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
    // Faces only as far off as the card can afford them
    close = clamp(close * (m.nearCount > 1100 ? 0.9 : m.nearCount < 800 ? 1.03 : 1), 6, 19);
    if (stage !== 'play') return;
    if (m.tossed) { tally.count('tossed', m.tossed); const got = tally.trick('toss', Math.min(40, m.tossed)); cheer(`${m.tossed} flying`, got); sound.play('slap', { gain: 0.8 }); }
    if (m.whale >= WHALE && clock - whaled > 15) { whaled = clock; call(`Whale! ${money(m.whale)}`); sound.play('quake', { gain: 0.35 }); }
    if (m.stomp >= 0 && !me.grounded && me.vy < 2) { me.bounce(); trick('stomp', 'Head bounce', 'stomps'); sound.play('stomp', { gain: 0.7, rate: 1.5 }); }
    else if (m.caught >= 0) caught();
  }

  const set = (id, text) => { if (shown[id] !== text) { shown[id] = text; $(id).textContent = text; } };
  const show = (id, on) => { if (shown[id + '!'] !== on) { shown[id + '!'] = on; $(id).hidden = !on; } };
  // Words in the middle, for a while; and the short ones under them for every trick
  const say = (big, small, secs = 2.6) => { set('party-big', big); set('party-small', small); show('party-say', true); wait = secs; };
  const cheer = (text, got) => call(`${text} +${got}`);
  function call(text) { const t = $('party-toast'); set('party-toast', text); show('party-toast', true); t.classList.remove('up'); void t.offsetWidth; t.classList.add('up'); toast = 1.1; }
  function trick(what, text, stat) { tally.count(stat); const was = tally.times, got = tally.trick(what); if (text) cheer(text, got); if (tally.times > was) sound.play('notes', { gain: 0.3, rate: Math.min(1.8, 0.95 + 0.09 * tally.times) }); }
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
    me.reset(); run++; got = null; acc = gone = clock = 0; over = 0; tilt = 0.4; camAlt = 0; skip = false; extra = []; heights = 0; tail = ''; blast = null; toast = shake = whaled = 0;
    tally.reset(); taken.fill(0); for (let i = 0; i < taken.length; i++) coins.set(i, true);
    crowd.take({ near: null, nearCount: 0, far: null, farCount: 0 });
    post({ reset: true });
    stage = 'play'; show('party-over', false); show('party-hud', true);
    show('party-toast', false); say('Block Party', TOUCH ? 'Jump twice: somersault, or climb the wall ahead. Slide in the air: come down hard.' : 'Space twice: somersault, or climb the wall ahead. Shift: slide, and in the air come down hard.', 6);
    input.takeJump(); input.takeSlide(); input.takeLook(); input.takeTilt(); sound.score(true);
    if (free()) input.lock();
  }
  function caught() {
    stage = 'over'; over = 0; me.speed = 0; me.slide = 0; show('party-say', false); show('party-toast', false);
    const best = readBest(), crowdNow = got.count, record = clock > best.time;
    try { localStorage.setItem(BEST, JSON.stringify({ time: Math.max(best.time, clock), crowd: Math.max(best.crowd, crowdNow), score: Math.max(best.score, tally.score) })); } catch { /* private mode */ }
    set('party-result', clockOf(clock)); set('party-final', `${tally.score.toLocaleString('en-US')} points · ${crowdNow.toLocaleString('en-US')} ${crowdNow === 1 ? 'zombie' : 'zombies'}`);
    set('party-record', `${record ? 'Your longest run yet' : `Longest run ${clockOf(best.time)}`} · ${tally.score > best.score ? 'best score yet' : `best score ${best.score.toLocaleString('en-US')}`} · chain ×${tally.bestChain} · places ${tally.found.size} of ${course.places}`);
    set('party-next', `Goal ${tally.level + 1}: ${tally.goal.text}`);
    sound.play('caught', { gain: 0.9 }); sound.score(false);
  }
  function leave() {
    if (!active) return;
    active = false; stage = 'off'; run++; sound.score(false);
    pip.unburden(false); home?.add(pip.root); $('party').hidden = true; input.unlock(); veil(0.6); onLeave();
  }
  $('party-again').addEventListener('click', again);
  $('party-leave').addEventListener('click', leave);

  // What Pip has just done, and what it was worth
  function did(heard) {
    if (heard === 'flip') { trick('flip', 'Somersault', 'flips'); sound.play('unfurl', { gain: 0.45, rate: 1.7 }); }
    else if (heard === 'climb') { trick('climb', 'Climb', 'climbs'); sound.play('heave', { gain: 0.6 }); }
    else if (heard === 'under') trick('under', 'Under it', 'unders');
    else if (heard === 'vault') trick('vault', 'Vault', 'vaults');
    else if (heard === 'pad') trick('pad', '', 'pads');
    else if (heard === 'slam') {
      const full = tally.charge >= FULL; blast = full ? { reach: 13, power: 17 } : { reach: 3.4, power: 8 };
      ring.start(up.set(me.up.x, me.up.y, me.up.z), me.alt, blast.reach, full ? '#7a3cff' : '#ffffff'); shake = full ? 1.4 : 0.6;
      if (full) { tally.charge = 0; tally.count('burns'); say('Burn!', '', 1.1); }
      sound.play('quake', { gain: full ? 0.9 : 0.4 }); if (full) sound.play('burst', { gain: 0.9 });
    }
  }
  // Coins within reach, the place he is standing in, and the goal
  function gather(dt) {
    const { x, y, z } = me.up, near = Math.cos(1.25 / R);
    for (let i = 0; i < taken.length; i++) {
      if (taken[i] > 0) { if ((taken[i] -= dt) <= 0) coins.set(i, true); continue; }
      const c = course.coins[i]; if (c.x * x + c.y * y + c.z * z < near || Math.abs(c.h - me.alt - 0.5) > 1.35) continue;
      taken[i] = BACK; coins.set(i, false); const was = tally.charge; tally.charge = Math.min(FULL, tally.charge + c.worth); tally.count('coins'); tally.trick('coin', c.worth);
      sound.play('notes', { gain: 0.32, rate: 1.3 + 0.05 * (tally.stats.coins % 8) }); if (was < FULL && tally.charge >= FULL) sound.play('bell', { gain: 0.6, rate: 1.4 });
    }
    const site = course.siteAt(x, y, z);
    if (site?.name && !tally.found.has(site.name)) { tally.found.add(site.name); tally.stats.places = tally.found.size; tally.trick('place'); say(site.name, `Place ${tally.found.size} of ${course.places}`, 2); sound.play('bell', { gain: 0.6 }); }
    const met = tally.pass(dt, { alt: me.alt, grounded: me.grounded });
    if (met) { store(GOAL, tally.level); say('Goal!', `${met.text}. Next: ${tally.goal.text.toLowerCase()}`, 3); sound.play('notes', { gain: 0.8, rate: 1.5 }); }
  }

  function update(dt) {
    if (stage === 'load') { if (++loading > 2) begin(); return; }
    const now = performance.now(); if (last && now - last > 1000) skip = true; last = now;
    time += dt;
    const playing = stage === 'play', stick = playing ? input.steer() : still, swing = input.takeLook(), tip = input.takeTilt(), jump = input.takeJump(), slide = input.takeSlide();
    if (playing) {
      clock += dt; me.look(swing); tilt = clamp(tilt + tip, 0.12, 1.15);
      // The camera that follows him comes round after his heading
      if (!free() && stick.active) { const c = me.view, h = me.heading, u = me.up, s = u.x * (c.y * h.z - c.z * h.y) + u.y * (c.z * h.x - c.x * h.z) + u.z * (c.x * h.y - c.y * h.x), d = c.x * h.x + c.y * h.y + c.z * h.z; if (d > -0.75) me.look(-Math.atan2(s, d) * (1 - Math.exp(-1.5 * dt))); }
      for (let n = Math.max(1, Math.ceil(dt / 0.0175)), i = 0; i < n; i++) {
        const heard = me.step(dt / n, stick, jump && !i, slide && !i);
        did(heard);
        if (heard === 'jump') sound.play('jump'); else if (heard === 'vault') sound.play('heave', { gain: 0.5 }); else if (heard === 'slide') sound.play('scrape', { rate: 1.5 });
        else if (heard === 'pad') sound.play('unfurl', { gain: 0.8, rate: 1.4 }); else if (heard === 'land' && me.fell > 7) sound.play('land', { gain: 0.6 });
      }
      gather(dt);
    } else if ((over += dt) > 0.9 && $('party-over').hidden) { show('party-over', true); show('party-hud', false); input.unlock(); $('party-again').focus(); }

    // Pip
    up.set(me.up.x, me.up.y, me.up.z); fwd.set(me.heading.x, me.heading.y, me.heading.z); right.crossVectors(up, fwd);
    const sunk = playing ? 0 : clamp(over / 0.7, 0, 1) * 0.9 * pipSize;
    pip.root.position.copy(up).multiplyScalar(R + me.alt - sunk); pip.root.quaternion.setFromRotationMatrix(basis.makeBasis(right, up, fwd));
    const foot = pip.update(dt, { speed: me.speed, turn: clamp(me.turn, -4, 4), airborne: !me.grounded, beat: 0, time, slide: me.slide > 0 ? 1 : 0 });
    // Head over heels, about his middle; and hands to the wall while he climbs
    const roll = me.climb ? -0.35 : me.spin > 0 ? (1 - me.spin) ** 0.85 * Math.PI * 2 : me.slam ? 0.5 : 0;
    if (roll) { pip.root.rotateX(roll); const h = pipSize * 0.5; pip.root.position.addScaledVector(up, h * (1 - Math.cos(roll))).addScaledVector(fwd, -h * Math.sin(roll)); }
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
    ring.update(dt); shake = damp(shake, 0, 7, dt); if (shake > 0.01) camera.position.addScaledVector(up, Math.sin(time * 70) * shake * 0.25).addScaledVector(right, Math.sin(time * 57) * shake * 0.2);
    camera.up.copy(up); camera.lookAt(look.addScaledVector(fwd, 1.6)); camera.updateMatrixWorld();
    hemi.position.copy(up); sun.position.copy(pip.root.position).addScaledVector(up, 6).addScaledVector(fwd, -3).addScaledVector(right, 3); sun.target.position.copy(pip.root.position);
    sound.listen(camera.position, right.setFromMatrixColumn(camera.matrixWorld, 0));

    // The crowd is asked to take its next step, and is drawn on its way there meanwhile
    acc += dt; shownAt += dt;
    if (acc >= TICK && !waiting) {
      camera.getWorldDirection(fwd); const wide = Math.atan(Math.tan(camera.fov * Math.PI / 360) * Math.hypot(1, camera.aspect));
      gone = Math.min(acc, 0.1); acc = 0; waiting = true;
      const m = { run, dt: gone, pace: 0.8 + 0.2 * Math.min(1, clock / 60) + Math.min(0.2, clock / 1500), target: { x: me.up.x, y: me.up.y, z: me.up.z, alt: me.alt - (playing ? 0 : 3), falling: !me.grounded && me.vy < 1, low: me.slide > 0 },
        cam: { x: camera.position.x, y: camera.position.y, z: camera.position.z }, look: { x: fwd.x, y: fwd.y, z: fwd.z }, cone: Math.cos(Math.min(1.5, wide + 0.3)), close };
      if (blast) { m.blast = blast; blast = null; }
      if (heights) { m.height = heights; heights = 0; } if (skip) { m.skip = true; skip = false; } if (extra.length) { m.extra = extra; extra = []; }
      if (spare?.near) { m.near = spare.near; m.far = spare.far; spare = null; post(m, [m.near.buffer, m.far.buffer]); } else post(m);
    }
    const u = crowd.uniforms; u.k.value = Math.min(1, shownAt / span); u.time.value = time; u.stride.value = span; u.pip.value.copy(up).multiplyScalar(R + me.alt); u.dance.value = damp(u.dance.value, playing ? 0 : 1, 4, dt); coins.uniforms.time.value = time;

    if (!playing) return;
    if (wait > 0 && (wait -= dt) <= 0) show('party-say', false); if (toast > 0 && (toast -= dt) <= 0) show('party-toast', false);
    set('party-score', tally.score.toLocaleString('en-US')); set('party-times', `×${tally.times}`); set('party-goal', `${tally.goal.text} · ${tally.done.toLocaleString('en-US')}/${tally.goal.need.toLocaleString('en-US')}`);
    const chain = clamp(tally.left / 3.2, 0, 1).toFixed(2), burn = Math.min(1, tally.charge / FULL).toFixed(2); if (shown.chain !== chain) $('party-times').style.setProperty('--left', shown.chain = chain); if (shown.burn !== burn) { $('party-burn').style.setProperty('--full', shown.burn = burn); $('party-burn').classList.toggle('ready', burn === '1.00'); set('party-burn', burn === '1.00' ? (TOUCH ? 'Burn: jump, then slide' : 'Burn: jump, then Shift') : 'Burn'); }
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
    debug: { get me() { return me; }, get got() { return got; }, get course() { return course; }, get stage() { return stage; }, get clock() { return clock; }, get threaded() { return !!crew; }, get tally() { return tally; }, get close() { return close; }, camera, flood(n) { for (let i = 0; i < n; i++) extra.push(10 ** (1 + Math.random() * 3.5)); }, view(t) { tilt = t; } },
  };
}
