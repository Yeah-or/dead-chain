import '@fontsource/grenze-gotisch/700.css';
import '@fontsource/barlow-condensed/400.css';
import '@fontsource/barlow-condensed/500.css';
import '@fontsource/barlow-condensed/700.css';
import './style.css';
import './garden.css';
import './rankings.css';
import './social.css';
import { createSocial } from './social.js';
import { createRankings } from './rankings.js';
import { createBloomTour } from './bloom-tour.js';
import { createGarden } from './garden.js';
import { BOARD, createAtlasReader } from './sites/atlas.js';
import { createActivities } from './sites/activities.js';
import { createSurvival } from './survival.js';
import { createSeedClock } from './seed-clock.js';
import { checkpoint, createLeaf, createNavigation } from './route.js';
import { createPacer, createHordeStats, LITE } from './preview.js';
import { MAX_ACTIVE } from './pacing.js';
import { menuBackdrop, stackedPortrait } from './title-places.js';
import { moveIn } from './moved.js';
moveIn(); // before anything below reads what is saved
const filmOnly = new URLSearchParams(location.search).get('finale') === '1';
const standalone = filmOnly || location.protocol === 'file:' || document.documentElement.hasAttribute('data-local') || new URLSearchParams(location.search).has('offline');
import * as THREE from 'three';
import { createPipeline, settleUploads } from './render.js';
import { budgets, createFrameSize } from './frame-size.js';
import { installMoonCache } from './shadow-cache.js';
import { createOpeningProfile } from './opening-profile.js';
import { R, SPAWN, height, surfacePoint, flatten, walk, signedAngle, anyTangent } from './sphere.js';
import { uniforms, FOG, updatePitBounds } from './materials.js';
import { createFinale } from './finale.js';
import { createWorld, skyMoon } from './world.js';
import { createPip } from './pip.js';
import { createInput } from './input.js';
import { createArena } from './tag/arena.js';
import { createParty, readBest } from './party/party.js';
import { createHut } from './tag/hut.js';
import { createBoarding } from './tag/lift.js';
import { createHeartbeat } from './heartbeat.js';
import { connectChain, explorerLink } from './chain.js';
import { createFates, SAID } from './fates.js';
import { createEnemies, dollars } from './enemies.js';
import { createDoings } from './doings.js';
import { createSound } from './sound.js';
import { createBurial } from './burial.js';
import { createPool } from './pool.js';
import { createMoves } from './moves.js';
import { createPerfectEscape } from './perfect-escape.js';
import { canShareOrder } from './post-copy.js';
import { createSnow } from './snow.js';
import { createMinimap } from './minimap.js';

const RUN_SPEED = 10.5;
const JUMP = 10.6;
const PIP = 0.74; // how big Pip is next to the model he was drawn as
const BODY = 0.4, GRIP = 0.3; // how far over an edge his feet still hold
const GLIDE = 1.3; // under the leaves he is faster than on foot
const SWIFT = 1.3, SWIFTLY = 8; // how much a red gate speeds him up, and for how many seconds

const $ = (id) => document.getElementById(id);
const { damp, lerp, clamp, smoothstep } = THREE.MathUtils;

// The loading screen: what is being done, and how far along. Each stage hands the page back for a moment so that it is seen
const TIPS = [
  'Follow the blue-violet glow to an open grave.',
  'Slide across Times Square to take over the screens.',
  'Visit Pip’s greenhouse in Sprout Grove.',
  'Bounce on the trader’s bed to jump higher.',
  'Run through the red gates for a burst of speed.',
  'Every four proofs of life unlock a checkpoint.',
];
$('boot-tip').textContent = filmOnly ? 'The final seed · Best with headphones' : TIPS[Math.floor(Math.random() * TIPS.length)];
const loaderFrame = () => new Promise(done => {
  let fallback;
  const frame = requestAnimationFrame(() => { clearTimeout(fallback); setTimeout(done, 0); });
  fallback = setTimeout(() => { globalThis.cancelAnimationFrame?.(frame); done(); }, 90);
});
const boot = (stage, part) => { $('boot-stage').textContent = stage; $('boot-pct').textContent = `${Math.round(part * 100)}%`; $('boot-fill').style.transform = `scaleX(${part})`; return loaderFrame(); };
await boot('Cutting the letters', 0.18);
// Headstones are drawn with the title font, so it has to be ready first.
await Promise.all(['700 40px "Grenze Gotisch"', '500 40px "Barlow Condensed"', '700 40px "Barlow Condensed"'].map((f) => document.fonts.load(f))).catch(() => {});

// The only draw to the window is a fullscreen triangle. Keep depth, HDR
// and multisampling on the 3D render target, not a second set on the blit.
const presentation = { powerPreference: 'high-performance', alpha: true, antialias: false, depth: false, stencil: false };
if (!$('view').getContext('webgl2', presentation)) {
  $('boot').classList.add('failed');
  $('boot-stage').textContent = 'WebGL 2 is required. Enable graphics acceleration and reopen the file in Chrome.';
  $('boot-pct').textContent = '';
  await new Promise(() => {});
}
const renderer = new THREE.WebGLRenderer({ canvas: $('view'), ...presentation });
renderer.debug.checkShaderErrors = import.meta.env.DEV; // asking makes Safari stop and wait for each one
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.25;

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(FOG, 0.021); // materials.js adds a smooth veil at the horizon
const camera = new THREE.PerspectiveCamera(58, 1, 0.1, 900);

const hemi = new THREE.HemisphereLight('#7fa6d8', '#1d2333', 1.15);
const moonLight = new THREE.DirectionalLight('#b4cfff', 3.1);
moonLight.castShadow = true;
moonLight.shadow.camera.layers.enable(1);
moonLight.shadow.mapSize.set(2048, 2048);
Object.assign(moonLight.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 1, far: 130 });
moonLight.shadow.bias = -0.0004;
moonLight.shadow.normalBias = 0.05;
const rim = new THREE.DirectionalLight('#7a6bff', 0.9);
scene.add(hemi, moonLight, moonLight.target, rim, rim.target);

await boot('Digging the graves', 0.3);
const sound = createSound({ persist: !filmOnly });
const world = createWorld(scene, sound, renderer, filmOnly ? null : createHut);
await boot('Waking Pip', 0.62);
const snow = createSnow(scene, world);
const pip = createPip();
pip.root.scale.setScalar(PIP);
// Let the depth test reject expensive scenery hidden by the foreground.
pip.root.traverse(part => { if (part.isMesh && !part.material.transparent) part.renderOrder = -2; });
scene.add(pip.root);

const pipeline = createPipeline(renderer);
const profiling = new URLSearchParams(location.search).get('profile') === '1';
let renderProbe;

let quality = 1, under = 1; // quality: 1 = sharpest, 0 = softest; under: below one pixel to the pixel, when nothing else is enough
let arena = null; // the playroom under the hut, once there is one
let party = null; // and the block party, for after the ending
const room = () => (party?.active ? party : arena); // whichever of the two he is in
const frameSize = createFrameSize(renderer, pipeline, aspect => {
  camera.aspect = aspect;
  camera.fov = aspect < 1 ? 72 : 58;
  camera.updateProjectionMatrix();
  arena?.resize(aspect); party?.resize(aspect);
});
addEventListener('resize', frameSize.request);
window.visualViewport?.addEventListener('resize', frameSize.request);
frameSize.prepare(quality, under);
frameSize.draw();

// --- Player state -----------------------------------------------------------
const up = SPAWN.clone(); // Pip's position as a unit vector, also his "up"
const heading = anyTangent(up);
const view = heading.clone(); // where the camera looks, along the ground
const moonDir = heading.clone().applyAxisAngle(up, 0.55); // carried along with Pip
const state = { mode: 'title', paused: false, distance: 0, speed: 0, alt: 0, floor: 0, vy: 0, grounded: true, turn: 0, blend: 0, stuck: 0, boost: 0, dead: 0, orbit: 0, duck: 0, slide: 0, slid: 0 };

const burial = createBurial(scene, world, {
  pip, scale: PIP, sound, say,
  dust: (n, power) => dust(n, power),
  dig: (...a) => enemies.dig(...a), mark: (dir) => enemies.mark(dir),
});
const water = createPool(scene, world, { sound, splash: (n) => dust(n, 1.2, '#bfeaf2') });
const moves = createMoves(world, { sound, dust: (...a) => dust(...a), onCombo });
const escapeCue = createPerfectEscape();
function onPerfect() {
  if (state.mode !== 'run' || tour || horde || finale.after || state.paused) return;
  escapeCue.trigger(state, calm);
  pip.escape();
  sound.play('unfurl', { rate: 1.42, gain: .94 });
  sound.play('breath', { rate: .87, gain: .63 });
  dust(calm === 1 ? 9 : 2, 1.3, '#a9fff2');
  announce('Perfect Escape', 'escape');
}
// One line about what the stone is up to, and a smaller one below it
let said = '';
function say(text, more = '', tone = '') {
  const key = text ? `${text}|${more}` : '';
  if (key === said) return;
  said = key;
  $('bury').hidden = !text;
  if (!text) return;
  $('word').textContent = text; $('more').textContent = more;
  $('bury').classList.remove('hit', 'low');
  if (tone) { void $('bury').offsetWidth; $('bury').classList.add(tone); }
}

// The heart beats louder the closer the nearest zombie is
const heart = createHeartbeat(() => {
  uniforms.uWaveOrigin.value.copy(up);
  if (state.mode === 'run' && !state.paused) burial.block();
  const fear = state.mode === 'run' && !water.safe(up) ? 1 - smoothstep(enemies.nearest, 3, 16) : 0;
  sound.play('heart', { gain: state.mode === 'dead' ? 0.35 : lerp(0.4, 1.3, fear), rate: lerp(0.95, 1.12, fear) });
});
// Whose camera it is: his own to turn, or one that swings in behind him by itself (and is in the way more often)
const TOUCH = matchMedia('(pointer: coarse)').matches;
let freeCam = !TOUCH, tilt = 0; try { const c = localStorage.getItem('dead-chain:camera'); if (c) freeCam = c === 'free'; } catch { /* private mode */ }
function setCam(free) { freeCam = free; try { localStorage.setItem('dead-chain:camera', free ? 'free' : 'auto'); } catch { /* private mode */ } for (const b of document.querySelectorAll('.cams button[data-cam]')) b.setAttribute('aria-pressed', String((b.dataset.cam === 'free') === free)); if (!free) input.unlock(); }
let flowers;
const input = createInput($('view'), { stick: $('stick'), onMusic: () => setMusic(sound.quiet), free: () => (room()?.looking && !state.paused && (room() !== party || freeCam || TOUCH)) || (freeCam && state.mode === 'run' && !state.paused && !flowers?.open), onUnlock: () => { if ((arena?.looking || (party?.looking && freeCam) || (freeCam && state.mode === 'run')) && !state.paused && !flowers?.open) setPaused(true); }, onPause: () => (state.mode === 'run' || room()?.looking) && !finale.holdShot && !garden.open && setPaused(!state.paused), onMute: () => setMuted(!sound.muted),
  onTap(x, y, go) { // a click on a ring in the pool
    if (state.mode !== 'run' || state.paused || burial.busy || moves.busy) return false;
    ray.setFromCamera(mouse.set((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2), camera);
    return water.pick(ray.ray, up, state, go);
  } });
const ray = new THREE.Raycaster(), mouse = new THREE.Vector2();

// --- The chain --------------------------------------------------------------
// What shows on Pip's face: a fright when something dead is close, glad for a few seconds after a proof of life, hurt when he slips or is stuck
const mood = { fear: 0, joy: 0, ouch: 0 }; let glad = 0, proofs = 0;
const leaf = createLeaf();
const survival = createSurvival();
let resting = false;
const rankings = createRankings({ filmOnly, social: filmOnly ? null : createSocial(), offline: standalone || (import.meta.env.DEV && !import.meta.env.VITE_RANKINGS_API) });
let comboLeft = 0;
function onCombo(count, name) {
  if (state.mode !== 'run' || finale.after || horde || tour) return;
  const reward = count >= 3 && garden.rewardCombo();
  if (count < 2 && name !== 'Rebound' && name !== 'Perfect jump') return;
  const el = $('combo');
  comboLeft = 1.65;
  el.hidden = false;
  el.textContent = name + (count > 1 ? '  ×' + count : '') + (reward ? '  ·  +1 SEED' : '');
}
const delivery = createSeedClock(sound, $);
const garden = createGarden({ state, setPaused, sound, proofs: () => proofs });
flowers = createBloomTour(world.sites.sites.find(s => s.id === 'greenhouse'), camera, pip, input, state, garden.has);
const readBoard = createAtlasReader(world.sites.artwork, state, setPaused);
const activities = createActivities(world.places, {
  announce, sound, dust, onWin: id => !tour && !horde && !finale.after && garden.rewardActivity(id),
});
function showDeeds(n, of, id) {
  enemies.level = n;
  if (id && !tour && !horde) {
    leaf.record(n);
    if (n === 12) rankings.allProofs();
    const earned = garden.reward(id);
    if (earned) $('place').textContent += ' · +' + earned + ' SEED';
    if (n === 3 || n === 4 || n === 8) {
      $('place').textContent += n === 3 ? ' · Rescue leaf ready' : ' · Checkpoint saved';
    }
  }
  $('rescue').hidden = !leaf.ready;
  if (n > proofs) glad = 3;
  proofs = n;
  if (of && n === of && !tour && !horde) queueMicrotask(() => {
    // The last proof may teleport Pip, or a catch may have ended this frame.
    if (state.mode === 'run') finale.arm();
  });
  const d = $('deeds');
  d.innerHTML = '';
  for (let i = 0; i < of; i++) d.appendChild(document.createElement('i')).className = i < n ? 'on' : '';
  d.appendChild(document.createElement('span')).textContent = `${n} / ${of} proofs of life`;
  d.classList.remove('tick');
  void d.offsetWidth;
  if (n) d.classList.add('tick');
}
// Only local development builds accept test scenes. Old bookmarks always
// start a regular run on the published game.
// The one exception is ?scout: the peaceful world tour, with no zombies, no
// proofs and no ranking, also opens on the published game.
const query = new URLSearchParams(location.search), scout = query.has('scout');
const debugScene = (import.meta.env.DEV || scout) && query;
const tour = scout || !!debugScene && debugScene.has('tour');
const horde = !!debugScene && !tour && debugScene.has('horde');
const openingProfile = !horde && !filmOnly && (profiling || query.get('profile') === 'frames') ? createOpeningProfile() : null;
const order = pipeline.order();
const gather = () => order.gather(scene, camera);
order.passes(camera); world.warm(gather, true); // start compiling before the enemy rigs are built
await boot('Burying the dead', 0.72);
const enemies = createEnemies(scene, world, { sound, camera, shadowLayer: 1, onDread, onPerfect, onDodge: (kind, e) => kind === 'rebound' ? moves.evade(e, state) : moves.dodge(state), onSlip: () => { if (state.slip > 0 || state.slide > 0) return; state.slip = 0.5; state.speed *= 0.55; state.stuck = Math.max(state.stuck, 0.5); tremor = Math.max(tremor, 0.1); sound.play('slap', { gain: 0.7, rate: 0.8 }); dust(4, 1, '#bfe6c2'); }, onFoot: snow.track, onStomp: (power) => { tremor = Math.max(tremor, 0.16 * power); }, onCatch: (e) => { if (horde) return false;
  if (moves.evade(e, state)) return 'evade';
  // A fox charm is spent first. A leaf never cancels the same hit twice.
  const savedByCharm = doings.spare();
  if (savedByCharm || leaf.use()) {
    if (!savedByCharm) {
      $('rescue').hidden = true;
      announce('Rescue leaf · Go!', 'deed');
      dust(12, 1.4, '#a9ff91'); sound.play('wings');
    }
    state.stuck = state.slip = 0;
    enemies.shock(up, 12, 0, 3);
    return false;
  }
  die(e.order, e.who, e.up, e.how, e.size);
  return state.floor; }, onPaid: () => { if (state.stuck < 0.6) dust(3, 0.7); state.stuck = 1.3; } });
const doings = createDoings(scene, world, { enemies, sound, state, announce, jumpTo, dust, heading, view, shake: (p) => { tremor = Math.max(tremor, p); }, onDeed: showDeeds, onArm: (text) => { $('armed').textContent = text; $('arm').hidden = !text; $('pad-fire').classList.toggle('empty', !text); }, onMap: () => { $('map').hidden = false; }, feet: pip.root.position, pip, get peace() { return tour || horde; }, get practice() { return horde; } });
showDeeds(...doings.deeds);
const fates = createFates(scene, { pip, size: PIP, sound, dust, camera, shake: (p) => { tremor = Math.max(tremor, p); } });
// The ending: see finale.js
const finale = createFinale(scene, {
  pip, enemies, sound, camera, announce, dust, bloom, world,
  shake: (p) => { tremor = Math.max(tremor, p); },
  onEnd() {
    document.body.classList.remove('finale');
    document.body.classList.add('alive');
    if (!filmOnly) rankings.presentResult(true, { proofs, escapes: escapeCue.count });
  },
  onWalk() {
    state.mode = 'run';
    document.body.classList.remove('alive');
    if (!filmOnly) rankings.dismissResult();
    input.takeJump(); input.takeLook(); input.takeAct(); input.takeFire();
    flatten(heading.copy(finale.heart).sub(up), up);
    view.copy(heading);
    if (freeCam) input.lock();
  },
});
if (doings.deeds[1] && doings.deeds[0] === doings.deeds[1]) finale.arm();

// --- The hut by the grove, and Benny's playroom under it -----------------------
// The door opens to anyone who has planted the seed, on this visit or an earlier one, and on the tour
const { hut } = world;
let planted = false; try { planted = localStorage.getItem('dead-chain:finished') === '1'; } catch { /* private mode */ }
const roomOpen = () => tour || planted || !!finale.after;
arena = filmOnly ? null : createArena({ pipeline, sound, input, actor: enemies.actor, heal: uniforms.uHeal, shadowless: () => shadowless, $,
  boarding: createBoarding(hut, pip, camera, sound, (cut) => {
    moonLight.shadow.needsUpdate = !shadowless;
    const saved = uniforms.uCut.value;
    uniforms.uCut.value = cut;
    pipeline.render(scene, camera);
    uniforms.uCut.value = saved;
  }), onLeave() {
  state.mode = 'run'; document.body.classList.remove('arena');
  input.takeJump(); input.takeLook(); input.takeAct(); input.takeFire(); input.takeSlide(); input.takeLeaf(); input.takeTilt();
  last = performance.now(); redraw = true;
  if (freeCam && !flowers.open) input.lock();
} });
function enterRoom() {
  if (state.mode !== 'run' || state.paused || !arena || arena.active) return;
  state.mode = 'arena'; moves.reset(); say(null); sound.score(false);
  document.body.classList.add('arena');
  arena.resize(camera.aspect); arena.enter();
}
// Straight to its door, for looking it over
function toHut() {
  walk(hut.dir, hut.forward, 4.65, up); flatten(heading.copy(hut.dir).sub(up), up);
  view.copy(heading); moonDir.copy(heading).applyAxisAngle(up, 0.55);
  Object.assign(state, { speed: 0, alt: 0, floor: 0, vy: 0, grounded: true, turn: 0 });
  water.reset(); moves.reset();
}
$('leave-room').onclick = () => { setPaused(false); room()?.leave(); };

// --- The block party ------------------------------------------------------------
// Open to whoever has seen the planet turn green, from the last page of the story and from the menu. It gives back what it was called from
let partyFrom = 'title';
party = filmOnly ? null : createParty({ touch: TOUCH, renderer, sound, input, pip, pipSize: PIP, free: () => freeCam || TOUCH, $, onLeave() {
  state.mode = partyFrom; document.body.classList.remove('arena', 'party'); if (partyFrom === 'title') document.body.classList.remove('running');
  input.takeJump(); input.takeLook(); input.takeAct(); input.takeFire(); input.takeSlide(); input.takeLeaf(); input.takeTilt();
  last = performance.now(); redraw = true; offerParty();
} });
function enterParty() {
  if (!party || !roomOpen() || room()?.active || state.paused || rankings.open || (state.mode !== 'title' && !finale.holdShot)) return;
  partyFrom = state.mode; state.mode = 'arena'; document.activeElement?.blur?.();
  document.body.classList.add('running', 'arena', 'party'); sound.wake();
  party.resize(camera.aspect); party.enter();
}
function offerParty() {
  const { time } = readBest();
  // Shut until the story has been played to its end, and it says so
  const open = roomOpen(); $('party-start').disabled = !open;
  $('party-line').textContent = open ? 'Live transactions, live zombies' : 'Turn the planet green first';
  $('party-best').textContent = !open ? 'Locked' : time ? `${Math.floor(time / 60)}:${String(Math.floor(time % 60)).padStart(2, '0')}` : 'New';
}
$('party-start').onclick = $('party-after').onclick = enterParty;
offerParty();
const navigation = createNavigation(world.sites.sites, doings, finale.heart);
const mapCanvas = $('map'), minimap = createMinimap(mapCanvas, $('route'));
mapCanvas.hidden = !doings.mapped;
let replay = 0, offlineWait = 5, omen = 0, tremor = 0;

// The biggest ones darken the sky and shake the ground on their way up
function onDread(order) {
  omen = 17; tremor = Math.max(tremor, 0.1);
  sound.play('quake');
  announce(`${dollars(order.usd)} is coming up`, 'omen');
}
const DAY = { fog: FOG.clone(), moon: new THREE.Color('#b4cfff') }, DREAD = { fog: new THREE.Color('#0b0a12'), moon: new THREE.Color('#ff7a5c') };
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0.15 : 1;
function weather(dt) {
  omen = Math.max(0, omen - dt);
  if (omen > 13) tremor = Math.max(tremor, 0.075); // while he is hauling himself out
  tremor = damp(tremor, 0, 4.5, dt);
  const d = uniforms.uDread.value = damp(uniforms.uDread.value, omen > 0 ? 1 : 0, omen > 0 ? 1.6 : 0.6, dt);
  scene.fog.color.copy(FOG.lerpColors(DAY.fog, DREAD.fog, d));
  // Fade distant props into the fog before reducing their draw distance.
  const closeFog = crowded && !spring.on && state.mode !== 'finale' && camera.position.length() < R + 30;
  scene.fog.density = damp(scene.fog.density, closeFog ? .029 : .021, 5, dt);
  world.emergency = closeFog && scene.fog.density > .027;
  moonLight.color.lerpColors(DAY.moon, DREAD.moon, d); moonLight.intensity = lerp(3.1, 1.5, d); hemi.intensity = lerp(1.15, 0.6, d);
  // The morning after: the green goes round the planet from where the seed went in, and the light comes up behind it
  if (spring.on) { spring.r = Math.min(800, spring.r + dt * lerp(9, 46, smoothstep(spring.r, 0, 160))); uniforms.uLifeR.value = spring.r; }
  const day = uniforms.uDay.value = damp(uniforms.uDay.value, spring.on && spring.r > 30 ? 1 : 0, 0.28, dt);
  if (day > 0.001) {
    scene.fog.color.copy(FOG.lerp(MORNING.fog, day)); scene.fog.density = lerp(0.021, 0.0042, day) * (state.mode === 'finale' ? lerp(1, 0.1, smoothstep(camera.position.length() - R, 25, 220)) : 1); // from high above the whole planet is seen, not a haze
    moonLight.color.lerp(MORNING.sun, day); moonLight.intensity = lerp(moonLight.intensity, 4.4, day);
    hemi.color.lerpColors(NIGHT.sky, MORNING.sky, day); hemi.groundColor.lerpColors(NIGHT.ground, MORNING.ground, day); hemi.intensity = lerp(hemi.intensity, 2.1, day);
    rim.color.lerpColors(NIGHT.rim, MORNING.rim, day); renderer.toneMappingExposure = lerp(1.25, 1.02, day);
  }
}
const spring = { on: false, r: 0 };
const NIGHT = { sky: new THREE.Color('#7fa6d8'), ground: new THREE.Color('#1d2333'), rim: new THREE.Color('#7a6bff') }, MORNING = { fog: new THREE.Color('#6fa9d6'), sun: new THREE.Color('#fff0d2'), sky: new THREE.Color('#cfe8ff'), ground: new THREE.Color('#5f8a3c'), rim: new THREE.Color('#ffd7a0') };
function bloom(from) { spring.on = true; spring.r = 0.01; uniforms.uLifeO.value.copy(from).normalize(); }
// ?parade: made-up orders of every size in turn, to see who comes for how much. The chain is left out of it
const parade = standalone || import.meta.env.DEV && debugScene.has('parade') ? { in: 1, n: 0, usd: [20, 75, 180, 600, 2500, 9000] } : null;
const label = (text) => { $('block').textContent = parade ? 'Sample orders, not from the chain' : text; };
label('Looking for the chain');
if (filmOnly) {
  document.body.classList.add('screening');
  $('intro').textContent = 'The final seed · 00:55';
  $('title').querySelector('.mission').textContent = 'Twelve proofs of life. One last leap.';
  $('start').textContent = 'Watch finale';
  $('walk').hidden = true;
  $('anew').textContent = 'Replay finale';
} else if (parade) {
  $('intro').textContent = 'Practice run · sample orders';
  $('run-info').textContent = 'Sample orders bring zombies. Bigger orders wake bigger ones.';
}
function march(dt) {
  if (tour || horde || state.mode !== 'run' || (parade.in -= dt) > 0) return;
  const i = parade.n++ % parade.usd.length;
  parade.in = i === 5 ? 14 : 6;
  arrive({ usd: parade.usd[i] * (0.9 + Math.random() * 0.2), side: i % 2 ? 'sell' : 'buy', ticker: 'Sample', sample: true });
}
// Keep the same interaction when the existing offline feed takes over.
function arrive(order) {
  if (state.mode !== 'run' || state.paused || tour || horde) return;
  burial.order();
  if (!finale.after) enemies.offer(order);
}
let seedTick = 0;
const chain = parade ? { last: [], live: false } : connectChain({
  onBlock(height) {
    if (party?.looking && !state.paused) party.block(height);
    if (state.mode !== 'title') heart.beat();
    world.sites.live.block(height);
    if (chain.live) label(`Block ${height.toLocaleString('en-US')}`);
  },
  onOrder: (order) => { world.sites.live.order(order); arrive(order); },
  onStatus(live) {
    heart.setLive(live);
    $('chain').classList.toggle('live', live);
    if (!live) label(chain?.last.length ? 'Chain out of reach. Replaying the last orders' : 'Looking for the chain');
  },
});
// With no connection, the last real orders seen rise again.
function haunt(dt) {
  if (parade) { march(dt); return; }
  if (chain.live || state.mode !== 'run' || horde || tour) return;
  if (!chain.last.length) {
    // A first visit with no socket must still offer a playable chase.
    if ((offlineWait -= dt) <= 0) {
      offlineWait = 4.5;
      label('Offline · sample orders');
      arrive({ usd: 12 + Math.random() ** 2 * 265, ticker: 'Sample', side: 'buy', sample: true });
    }
    return;
  }
  if ((replay -= dt) > 0) return;
  replay = 0.55;
  const order = chain.last[Math.floor(Math.random() * chain.last.length)];
  arrive({ ...order, at: Date.now(), again: true });
}

let best = 0;
try { best = Number(localStorage.getItem('dead-chain:best')) || 0; } catch { /* private mode */ }
const NAMES = { benny: 'Benny', nonja: 'Nonja', ninjacat: 'Ninja Cat', ninja: 'Ninja', kira: 'Kira', xiii: 'XIII', king: 'The Anon King', santa: 'Santa' }, KIND = { anon: 'An Anon', block: 'A Premier Ninja' };
const HOW = { slash: 'cut Pip down', pounce: 'dropped on Pip', run: 'ran Pip down' };
let fallen = null;
function die(order, who, from = null, how = '', by = 1) {
  if (state.mode !== 'run') return; // two of them in one frame: the first one has him
  // A delivery timeout has no attacker and no corresponding transaction.
  const expired = order === null;
  delivery.stop();
  if (finale.armed) finale.suspend();
  // Watch from where the one who got him isn't standing in the way
  const a = from ? signedAngle(view, flatten(side.copy(from).sub(up), up), up) : 0, usual = Math.PI - 0.5, off = (x) => Math.atan2(Math.sin(x), Math.cos(x));
  state.orbit = burial.focus > 0.3 ? a + usual : Math.abs(off(usual - a)) > 1.5 ? usual : [a + 1.6, a - 1.6].sort((x, y) => Math.abs(off(x - usual)) - Math.abs(off(y - usual)))[0];
  // The burial camera may relocate Pip from a roof to open ground.
  fallen = { up: up.clone(), heading: heading.clone(), view: view.clone(), alt: state.alt, distance: state.distance, expired };
  if (!tour && !horde) garden.settle();
  rankings.finish(false, state.distance);
  survival.finish(false);
  state.mode = 'dead'; state.dead = 0; state.speed = 0; moves.reset(); input.unlock();
  // He is buried in the earth, never on a roof, a ledge or in the air: caught off the ground, he comes down to the nearest open earth first
  if (!expired && (state.alt > 0.5 || state.floor > 0.5)) {
    const earth = (d) => Math.abs(world.places.floor(d, 0.2, 0.25, GRIP)) < 0.3 && world.places.open(d, 2.4);
    let found = earth(up) ? probe.copy(up) : null;
    for (const r of [1.5, 2.5, 4, 6, 9, 13, 18, 26]) { if (found) break; for (let i = 0; i < 12 && !found; i++) { side.copy(heading).applyAxisAngle(up, (i / 12) * Math.PI * 2); if (earth(walk(up, side, r, probe))) found = probe; } }
    if (found) {
      surfacePoint(up, 0, dragged); surfacePoint(found, 0, side); dragged.sub(side); drag = 1;
      up.copy(found); flatten(heading, up); flatten(view, up);
      state.floor = world.places.floor(up, 0.2, 0.25, GRIP);
    }
  }
  const run = Math.floor(state.distance), record = run > best;
  if (record) { best = run; try { localStorage.setItem('dead-chain:best', best); } catch { /* private mode */ } }
  $('order').hidden = expired;
  if (expired) {
    dust(12, 1.1, '#ffdc88');
    sound.play('breath', { rate: .72 });
    $('caught').textContent = 'Out of time';
    const metres = Math.round(up.angleTo(finale.heart) * R);
    $('details').textContent = metres > 5
      ? `The seed faded ${metres} m from the heart of Sprout Grove.`
      : 'The seed faded just short of the light.';
  } else {
    dust(6, 1.2);
    const fate = fates.start(who, up, heading, from, by);
    sound.play('caught', { rate: clamp(1.2 - 0.2 * Math.log10(Math.max(1, order.usd)), 0.7, 1.2) });
    $('caught').textContent = `${NAMES[who] || KIND[who.match(/^[a-z]+/)[0]]} ${SAID[fate] || HOW[how] || 'got you'}`;
    $('amount').textContent = dollars(order.usd);
    $('side').textContent = `${order.side} order`;
    $('side').className = order.side;
    $('ticker').textContent = order.ticker;
    $('details').textContent = order.note ? order.note : order.sample ? 'A sample order, not from the chain.' : `Placed on Injective in block ${order.height.toLocaleString('en-US')}.`;
  }
  $('score').textContent = record ? `${run} metres, your best yet` : `${run} metres. Your best is ${best}`;
  if (burial.best > 0.005) $('score').textContent += `. The stone got ${Math.floor(burial.best * 100)}% of the way down`;
  const banked = checkpoint(proofs);
  $('again').textContent = banked ? 'Continue · ' + banked + '/12' : 'Run again';
  $('retry-note').textContent = banked === 12 ? 'All 12 proofs saved. Try again with a fresh countdown.' :
    banked ? 'Checkpoint saved. Finish ' + (12 - banked) + ' more proofs.' :
    'Reach 3 proofs for a rescue leaf and 4 for a checkpoint.';
  if (garden.earned) $('retry-note').textContent += '  ·  ' + garden.earned + ' SEED this run';
  const proven = canShareOrder(order);
  $('run-outcome').textContent = expired ? 'Seed delivery' : proven ? 'Caught by a live order' :
    order.sample ? 'Practice run' : 'End of run';
  $('escape-summary').hidden = !escapeCue.count;
  $('escape-summary').textContent = escapeCue.count + (escapeCue.count === 1 ? ' perfect escape' : ' perfect escapes');
  if (proven && order.parts > 1) {
    $('side').textContent = order.parts + ' orders';
    $('side').className = '';
    $('ticker').textContent = 'combined';
  }
  $('proof').hidden = !proven; if (proven) $('proof').href = explorerLink(order.hash);
  document.body.classList.add('dead');
  setTimeout(() => {
    if (state.mode !== 'dead') return;
    $('dead').hidden = false;
    if (!tour && !horde) rankings.presentResult(false, { proofs, order, escapes: escapeCue.count });
    $('again').focus({ preventScroll: true });
  }, fates.long * 1000 + 150);
}
function again() { restart(false); }
function restart(revive) {
  if (state.mode !== 'dead' || garden.open || rankings.open) return;
  if (revive && (!fallen || !garden.payRevive(proofs))) return;
  up.copy(revive ? fallen.up : SPAWN);
  heading.copy(revive ? fallen.heading : anyTangent(up));
  view.copy(revive ? fallen.view : heading);
  moonDir.copy(heading).applyAxisAngle(up, 0.55);
  Object.assign(state, { mode: 'title', distance: revive ? fallen.distance : 0, speed: 0, alt: 0, floor: 0,
    vy: 0, grounded: true, turn: 0, dead: 0, stuck: 0, boost: 0, slide: 0, slid: 0, slip: 0, edgeTime: 0, duck: 0 });
  sunk = null; pipDepth(false); omen = tremor = drag = 0; water.reset(); moves.reset(); visited = null;
  lesson = null; blessed = bathing = 0; bathed = false;
  enemies.reset({ retry: true, revive }); burial.reset();
  if (!revive) { leaf.retry(checkpoint(proofs)); garden.retry(); }
  activities.reset();
  doings.reset(revive || finale.armed); fates.reset(); finale.reset();
  // Resample moving surfaces and land a mid-jump catch on the floor below.
  if (revive) {
    state.alt = state.floor = world.places.floor(up, Math.max(0, fallen.alt), 0.25, GRIP);
    state.blend = 1;
  }
  camFloor = camAlt = state.floor; camHold = 0; fallen = null;
  rankings.dismissResult();
  $('dead').hidden = true;
  document.body.classList.remove('dead');
  start(revive);
  if (revive) { hint = 0; announce('Back on your feet · 4s protection', 'deed'); }
}
$('again').addEventListener('click', again);
$('revive').onclick = () => restart(true);

let hint = 0; // seconds the first directions stay up
function start(revived = false) {
  if (state.mode !== 'title' || rankings.open) return;
  openingProfile?.reset(performance.now());
  escapeCue.reset();
  titleLayout?.disconnect();
  // Only the camera was visiting a landmark. The player has never left
  // the spawn point (or the saved revive position).
  state.blend = 1;
  tilt = squeeze = 0; reach = 7.3; rise = FOLLOW_HEIGHT;
  uniforms.uWaveOrigin.value.copy(up);
  // A direct screening uses the game's own sequence. No ranked run,
  // rewards, pointer lock or mission state is needed to watch it.
  if (filmOnly) {
    freeCam = false;
    document.activeElement?.blur?.();
    document.body.classList.add('running', 'finale');
    sound.wake();
    up.copy(walk(finale.heart, anyTangent(finale.heart), 4.48));
    flatten(heading.copy(finale.heart).sub(up), up);
    view.copy(heading);
    world.meadow.update(up, view, true);
    state.mode = 'finale';
    finale.begin(up, 0);
    last = performance.now();
    return;
  }
  if (tour || horde) {
    document.body.classList.add('trial');
    $('next').hidden = false;
    $('next').textContent = horde ? 'Regroup (H)' : 'Next place (N)';
  }
  state.mode = 'run';
  renderProbe?.reset();
  survival.start(!tour && !horde);
  if (!tour && !horde) rankings.start(proofs, state.distance, revived === true);
  comboLeft = 0; $('combo').hidden = true;
  input.takeJump(); input.takeLook(); input.takeAct(); input.takeFire(); input.takeSlide(); input.takeLeaf(); input.takeTilt();
  hint = (tour || horde || proofs) ? 0 : 4;
  if (horde) { practiceStats = createHordeStats(); announce('Horde practice · invincible'); state.blend = 1; enemies.previewHorde(up, view); }
  document.activeElement?.blur?.();
  document.body.classList.add('running');
  $('start').blur();
  sound.wake();
  if (tour) nextPlace();
  if (tour && hut && query.get('scout') === 'playroom') {
    // The existing unranked preview starts within reach of the lift and
    // shows the post-win map without granting a win or saving a map unlock.
    toHut();
    pip.unburden(true);
    spring.on = true; spring.r = uniforms.uLifeR.value = 800;
    uniforms.uDay.value = 1;
    document.body.classList.add('grove-preview');
    $('place').textContent = '';
  }
  world.meadow.update(up, view, true);
  if (freeCam && !flowers.open) input.lock();
}
let practiceStats;
function setPaused(p) {
  if (rankings.open) return;
  if (horde && practiceStats) {
    const info = $('horde-stats');
    if (p) {
      const cache = renderProbe && moonCache ?
        'Static shadows · ' + (moonCache.disabled ? 'native fallback' : moonCache.hits + ' reuses · ' + moonCache.casters + ' cached casters') : '';
      info.textContent = [practiceStats.report(), renderProbe?.report(), cache].filter(Boolean).join('\n');
      info.hidden = !info.textContent;
    } else practiceStats.reset();
  }
  state.paused = p;
  $('paused').hidden = !p;
  if (openingProfile) {
    const info = $('horde-stats');
    info.textContent = p ? [openingProfile.report(), renderProbe?.report()].filter(Boolean).join('\n') : '';
    if (!p) openingProfile.reset(performance.now(), true);
    info.hidden = !info.textContent;
  }
  if (!p) renderProbe?.reset();
  $('tour-go').hidden = !tour || horde || doings.busy;
  if (p) input.unlock(); else if ((freeCam || arena?.active) && !flowers.open) input.lock();
  if (p) $('resume').focus(); else { $('resume').blur(); input.takeJump(); input.takeLook(); input.takeAct(); input.takeFire(); }
  redraw = true;
  if (p) sound.sleep(); else {
    input.takeSlide(); input.takeLeaf(); input.takeTilt();
    last = performance.now(); sound.wake();
  }
}
$('start').addEventListener('click', start);
addEventListener('keydown', (e) => { if (e.code === 'Enter' && state.mode === 'title' && !['BUTTON', 'SUMMARY'].includes(e.target.tagName) && !$('boot') && !e.repeat) { e.preventDefault(); start(); } });
for (const b of document.querySelectorAll('.cams button[data-cam]')) b.addEventListener('click', () => { setCam(b.dataset.cam === 'free'); b.blur(); }); // the camera's own two, not the graphics beside them
if (!filmOnly) setCam(freeCam);
$('resume').addEventListener('click', () => setPaused(false));
document.addEventListener('visibilitychange', () => {
  redraw = true;
  if (document.hidden && (state.mode === 'run' || room()?.looking) && !finale.holdShot) setPaused(true);
  else if (document.hidden) sound.sleep();
  else if (state.mode === 'dead' || state.mode === 'finale') sound.wake();
});
function setMuted(on) {
  sound.mute(on);
  $('sound').setAttribute('aria-pressed', String(!on));
  $('sound').title = on ? 'Turn sound on (M)' : 'Turn sound off (M)';
}
$('sound').addEventListener('click', () => { setMuted(!sound.muted); $('sound').blur(); });
setMuted(sound.muted);
// The music of the run has a switch of its own
function setMusic(on) { sound.hush(!on); $('music').setAttribute('aria-pressed', String(on)); $('music').title = on ? 'Turn music off (B)' : 'Turn music on (B)'; }
$('music').addEventListener('click', () => { setMusic(sound.quiet); $('music').blur(); });
setMusic(!sound.quiet);
// After a call an iPhone gives the sound back only to a finger
addEventListener('pointerdown', () => { if (!sound.asleep) sound.revive(); }, true);
// A phone short of memory takes the picture away while another app is open, and nothing would be left but a black screen
$('view').addEventListener('webglcontextlost', () => {
  if (state.mode === 'run' && !state.paused) setPaused(true);
  sound.sleep(); $('lost').hidden = false; $('lost-back').focus();
});
$('lost-back').addEventListener('click', () => location.reload());

// --- Pause menu and local scene checks --------------------------------------
$('meter').onclick = $('pause-btn').onclick = () => { if ((state.mode === 'run' || room()?.looking) && !state.paused && !finale.holdShot) setPaused(true); };
$('menu').onclick = () => location.reload();
let nextPlace;
if (tour || horde) {
  let at = -1;
  // Include one example of each trail. Extra stops never enter the proof list.
  const trailNames = { qunt: 'QUNT ruins', wardrobe: 'Benny’s wardrobe', inj: 'INJ steps',
    quants: '$QUNT yard', nonja: 'Nonja’s dojo', washout: 'Washout', flyover: 'Flyover', switchback: 'Switchback' };
  const all = world.sites.sites;
  // The camera starts behind the course boundary. Pick a clear approach
  // for the tour without clearing trees along the regular running routes.
  function tourTrail(kind) {
    const choices = all.filter(s => s.trail === kind);
    return choices.find(site => {
      const behind = site.at(0, site.radius + 3);
      const near = spot => behind.dot(spot.dir) > Math.cos(5.5 / R);
      return !world.trees.some(near) && !world.sprouts.some(s => s.r > .12 && near(s));
    }) || choices[0];
  }
  const tourSites = [...all.filter(s => s.name), null,
    ...Object.keys(trailNames).map(tourTrail).filter(Boolean), BOARD];
  const next = $('next'), choose = $('tour-go');
  const first = debugScene.get('tour') || debugScene.get('scout');
  let showBlooms = first === 'greenhouse' && debugScene.get('bloom') === '1';
  const beginAt = first && tourSites.findIndex(s => s?.id === first || s?.trail === first);
  if (beginAt > 0) at = beginAt - 1;
  $('intro').textContent = tour ? 'World tour' : 'Horde practice';
  for (const [index, s] of tourSites.entries()) {
    const item = document.createElement('option');
    item.value = String(index);
    item.textContent = !s ? 'Sprout Grove' : s.name || trailNames[s.trail];
    choose.appendChild(item);
  }
  choose.onchange = () => {
    if (!tour || !state.paused || horde || doings.busy) return;
    at = Number(choose.value) - 1;
    setPaused(false);
    nextPlace();
  };
  nextPlace = () => {
    if (state.mode !== 'run' || state.paused || doings.busy || finale.after) return;
    if (horde) { renderProbe?.reset(); practiceStats.reset(); enemies.previewHorde(up, view); return; }
    if (!tour) return;
    if (spring.on) {
      pip.unburden(false);
      spring.on = false; spring.r = uniforms.uLifeR.value = uniforms.uDay.value = 0;
      document.body.classList.remove('grove-preview');
      hemi.color.copy(NIGHT.sky); hemi.groundColor.copy(NIGHT.ground); rim.color.copy(NIGHT.rim);
      renderer.toneMappingExposure = 1.25;
    }
    flowers.close();
    const site = tourSites[at = (at + 1) % tourSites.length];
    choose.value = String(at);
    if (site === BOARD) {
      // Allow for the width of the frame and both posts in portrait.
      const distance = clamp(7.9 / camera.aspect - 7.3, 4.6, 9.85);
      walk(BOARD.dir, BOARD.front, distance, up);
      flatten(heading.copy(BOARD.dir).sub(up), up);
      view.copy(heading); moonDir.copy(view).applyAxisAngle(up, .55);
      Object.assign(state, { speed: 0, alt: 0, floor: 0, vy: 0, grounded: true, turn: 0 });
      water.reset(); moves.reset();
      $('place').textContent = '';
    } else if (site) {
      jumpTo(site);
      if (showBlooms && site.id === 'greenhouse') { showBlooms = false; flowers.show(); }
      if (site.trail) announce(trailNames[site.trail]);
    }
    else {
      const centre = finale.heart;
      walk(centre, anyTangent(centre), 14, up);
      flatten(heading.copy(centre).sub(up), up);
      view.copy(heading); moonDir.copy(view).applyAxisAngle(up, .55);
      Object.assign(state, { speed: 0, alt: 0, floor: 0, vy: 0, grounded: true, turn: 0 });
      water.reset(); moves.reset(); announce('Sprout Grove');
    }
    next.textContent = 'Next place (N)  ·  ' + (at + 1) + ' / ' + tourSites.length;
    state.boost = state.slide = state.slip = state.duck = state.stuck = 0;
    state.blend = 1; camFloor = camAlt = 0;
    activities.reset();
    burial.reset(); hint = 0; say(null);
  };
  next.addEventListener('click', () => { nextPlace(); next.blur(); });
  addEventListener('keydown', (e) => { if (e.code === (horde ? 'KeyH' : 'KeyN') && !e.repeat) nextPlace(); });
}

// --- Dust -------------------------------------------------------------------
const puffs = Array.from({ length: 22 }, () => {
  const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.16, 1), new THREE.MeshStandardMaterial({ color: '#75727c', transparent: true, opacity: 0, roughness: 1, depthWrite: false }));
  m.visible = false; m.userData.v = new THREE.Vector3(); m.userData.life = 0;
  scene.add(m);
  return m;
});
let puffAt = 0;
function dust(n, power = 1, color = '#75727c') {
  for (let i = 0; i < n; i++) {
    const p = puffs[puffAt++ % puffs.length];
    surfacePoint(up, 0.12 + Math.max(state.alt, -0.05), p.position); p.material.color.set(color);
    p.userData.v.copy(heading).multiplyScalar(-1.4 * power).addScaledVector(up, 1 + Math.random())
      .add(spray.randomDirection().multiplyScalar(1.1 * power));
    p.userData.life = 1; p.visible = true;
  }
}

// --- Simulation -------------------------------------------------------------
const STEP = 0.5, TALL = 0.95, SQUAT = 0.5; // what he walks up without jumping, how tall he is, and how low he can make himself
const was = new THREE.Vector3(), meant = new THREE.Vector3(), spray = new THREE.Vector3(), titleT = new THREE.Vector3(), titleR = new THREE.Vector3(), orbit = new THREE.Vector3(); // scratch
const probe = new THREE.Vector3(), back = new THREE.Vector3(), side = new THREE.Vector3(), want = new THREE.Vector3(), push = new THREE.Vector3(), next = new THREE.Vector3();

// The ending plays itself: everybody is where the scene puts him
let stageElapsed = 0;
function stage(dt, intermediate) {
  const k = finale.update(dt, uniforms.uTime.value), at = finale.where(up, heading);
  // The film controls Pip until the victory panel is dismissed.
  state.alt = state.floor = at.alt; state.speed = 0; state.turn = 0; state.grounded = true; view.copy(heading); flatten(moonDir, up);
  // The scripted pack has no collision simulation. Sample the skinned
  // bodies and their look targets once per picture, even on a late frame.
  stageElapsed += dt;
  if (!intermediate || finale.holdShot) {
    enemies.update(stageElapsed, uniforms.uTime.value, { up, at: up, safe: true, ring: 0, heading, view, speed: 0, alt: 0, floor: 0, grounded: true }, { playing: false, alt: state.alt, distance: state.distance });
    stageElapsed = 0;
  }
  heart.update(dt); weather(dt); renderer.toneMappingExposure = lerp(1.25, 1.02, uniforms.uDay.value) * finale.exposure;
  pip.update(dt * k, { speed: at.speed, turn: 0, airborne: at.air, mood: at.mood, beat: heart.level, time: uniforms.uTime.value });
  snow.update(dt, up, !spring.on, renderer.domElement.height * 1.2);
  drift(dt);
}
function drift(dt) {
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
function step(dt, intermediate = false) {
  if (state.mode === 'title') {
    // Keep this scene independent from the simulation, orders and footsteps.
    const time = uniforms.uTime.value;
    pip.update(dt, { speed: 0, turn: 0, airborne: false, beat: 0, time, titleTime: time });
    snow.update(dt, backdrop.up, true, renderer.domElement.height * 1.2);
    return;
  }
  if (flowers.open) { snow.update(dt, up, false, renderer.domElement.height * 1.2); return; }
  // Allow a late jump just off a ledge. Never turn a fall into a grave,
  // a slide or a second jump into another full launch.
  state.edgeTime = state.grounded || water.busy || moves.busy || burial.busy || doings.busy
    ? 0 : Math.max(0, (state.edgeTime || 0) - dt);
  if (finale.holdShot) return;
  if (state.mode === 'finale') { stage(dt, intermediate); return; }
  const running = state.mode === 'run';

  let asked = input.takeAct(), away = false, leap = false;
  if (running && asked) act();
  if (state.mode === 'arena') return;
  if (input.takeFire() && running && !burial.busy && !water.busy) doings.fire(up);
  if (input.takeLeaf() && running && !burial.busy && !doings.busy && !water.busy) moves.leaf(up, state);
  const stuck = running && (burial.busy || doings.busy);
  if (stuck) { away = input.steer().active; leap = input.takeJump(); state.speed = damp(state.speed, 0, 16, dt); state.turn = 0; view.applyAxisAngle(up, -input.takeLook()); }
  burial.update(dt, { up, heading, view, state, steering: away, jump: leap, playing: running && !finale.after && !doings.birdQuest });
  doings.update(dt, running, up, leap);
  if (stuck) flatten(moonDir, up);
  else if (running && water.takes(up, state, dt)) { // the water has him
    const old = was.copy(heading), s = input.steer();
    water.move(dt, { up, heading, view, state, s, jump: input.takeJump() });
    flatten(moonDir, up); flatten(old, up); state.stuck = 0;
    state.turn = signedAngle(old, heading, up) / Math.max(dt, 1e-3);
    world.places.update(dt, water.shore(up), water.rim); visit();
    view.applyAxisAngle(up, -input.takeLook());
    if (!freeCam && s.active && s.y >= -0.5 && !input.looking) view.applyAxisAngle(up, signedAngle(view, heading, up) * (1 - Math.exp(-1.2 * dt)));
  } else if (running && moves.busy) { // over a wall or up on to one
    const old = was.copy(heading), s = input.steer(); next.copy(up); if (input.takeJump()) moves.buffer();
    moves.move(dt, { up, heading, state });
    state.distance += up.angleTo(next) * R; gates(next, up);
    flatten(view, up); flatten(moonDir, up); flatten(old, up);
    state.turn = signedAngle(old, heading, up) / Math.max(dt, 1e-3); state.boost = Math.max(0, state.boost - dt); state.stuck = Math.max(0, state.stuck - dt);
    state.floor = world.places.floor(up, state.alt, 0.1, GRIP); world.places.update(dt, up, state.alt); visit();
    view.applyAxisAngle(up, -input.takeLook());
    if (!freeCam && s.active && s.y >= -0.5 && !input.looking) view.applyAxisAngle(up, signedAngle(view, heading, up) * (1 - Math.exp(-1.5 * dt)));
  } else if (running) {
    const s = input.steer();
    const old = was.copy(heading);
    if (s.active) {
      side.crossVectors(view, up);
      want.copy(view).multiplyScalar(s.y).addScaledVector(side, s.x).normalize();
      const a = signedAngle(heading, want, up);
      heading.applyAxisAngle(up, clamp(a, -(state.slide > 0 ? 7 : 15) * dt, (state.slide > 0 ? 7 : 15) * dt));
    }
    // Down on his back and along the snow: under a sword, between a big one's legs, and faster than running while it lasts
    state.slid -= dt;
    if (input.takeSlide() && state.grounded && !moves.busy && state.speed > 4 && state.slide <= 0 && state.slid <= 0 && state.stuck <= 0 && !sunk) { state.slide = 0.65; state.slid = 1.4; state.speed = Math.max(state.speed, RUN_SPEED * 1.2); sound.play('scrape', { gain: 0.6, rate: 1.7 }); sound.play('wings', { gain: 0.4, rate: 1.6 }); dust(7, 1.3, '#ffffff'); teach?.(4, 'Sliding', 'Under swords, and between the legs of the big ones'); }
    if (state.slide > 0) { state.slide -= dt; if (!state.grounded || state.speed < 3) state.slide = 0; else if (Math.random() < dt * 30) dust(1, 0.9, '#ffffff'); }
    // Something low overhead, here or a step ahead: he ducks and goes under without being asked
    const head = Math.min(world.places.ceiling(up, state.alt), world.places.ceiling(walk(up, heading, 0.7, probe), state.alt), world.places.ceiling(walk(up, heading, -0.45, probe), state.alt)) - state.alt;
    const under = state.grounded && head < TALL + 0.14 && head > SQUAT + 0.04, low = under || state.slide > 0, tall = low ? SQUAT : TALL; state.duck = damp(state.duck, low ? 1 : 0, 16, dt);
    const pressed = input.takeJump() && !under; if (pressed) state.slide = 0;
    if (pressed && state.edgeTime > 0 && !moves.spread && head > TALL + .14 && state.vy <= 0) {
      state.edgeTime = 0; state.vy = JUMP; sound.play('jump');
    } else if (pressed && !state.grounded) moves.press(up, heading, state);
    else if (state.grounded && (pressed || moves.queued()) && !moves.over(up, heading, state)) { dust(4); state.vy = JUMP; state.grounded = false; sound.play('jump'); }
    if (moves.busy) { for (const v of [view, moonDir]) flatten(v, up); } else {
    // He runs while told to, and stops to look around when not
    state.stuck = Math.max(0, state.stuck - dt); state.boost = Math.max(0, state.boost - dt); state.slip = Math.max(0, (state.slip || 0) - dt);
    state.speed = s.active ? damp(state.speed, RUN_SPEED * (moves.gliding ? GLIDE : 1) * (state.stuck > 0 ? 0.62 : 1) * Math.max(state.boost > 0 ? SWIFT : 1, moves.momentum(state)) * (under ? 0.72 : 1), state.stuck > 0 || under || state.slide <= 0 && state.speed > RUN_SPEED * SWIFT ? 9 : (state.grounded ? 5.4 : 3.2), dt) : state.speed < 0.15 ? 0 : damp(state.speed, 0, 9, dt);
    walk(up, heading, state.speed * dt, next);

    // Slide around anything solid that is taller than his feet.
    let hit = false; meant.copy(next);
    for (const c of world.solids.near(next)) {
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
    // Walls in the themed places. In the air he can still pull himself on to an edge
    if (world.places.push(next, state.alt, BODY, state.grounded ? STEP : 0.4, tall, push, true)) {
      flatten(push, next);
      const head = heading.dot(push);
      if (head < 0) { heading.addScaledVector(push, -head * 0.5); if (head < -0.97) heading.addScaledVector(side.crossVectors(push, next), 0.2); flatten(heading, next); if (head < -0.5) hit = true; }
    }
    if (hit) state.speed = Math.min(state.speed, Math.max(3.5, state.speed * Math.exp(-dt * 9)));
    // Out of something he came down on he slides, rather than jumps
    const shoved = meant.distanceTo(next) * R; if (shoved > 0.3) next.lerpVectors(meant, next, 0.3 / shoved).normalize();
    const moved = up.angleTo(next) * R;
    state.distance += moved;

    // Keep feet continuous over terrain while airborne.
    const rise = height(next) - height(up);
    moves.slope(rise, moved, state);
    gates(up, next);
    up.copy(next);
    // An open grave is as deep as it looks. Down in it there are four walls, and the only way out is up
    const grave = burial.busy || burial.pose ? null : graveAt(up, sunk && state.alt < -0.25 ? sunk : null);
    for (const v of [heading, view, moonDir, old]) flatten(v, up);
    let floor = world.places.floor(up, state.alt, state.grounded ? STEP + 0.05 : 0.42, GRIP);
    if (grave && floor < 0.2) { floor = -PIT; if (state.grounded && state.alt > -0.5) { state.grounded = false; state.vy = 0; state.slide = 0; } }
    sunk = grave;
    if (state.grounded) {
      if (floor < state.alt - 0.5) {
        state.grounded = false; state.vy = 0;
        if (!grave && state.slide <= 0 && state.alt > .5) state.edgeTime = .11;
      }
      else state.alt = floor > state.alt ? Math.min(floor, state.alt + 7 * dt) : floor;
    }
    if (!state.grounded) {
      state.vy = moves.fall(state.vy, dt);
      state.alt += state.vy * dt - rise;
      const roof = world.places.ceiling(up, state.alt - 0.3) - TALL - 0.03;
      if (state.alt > roof && state.vy > 0) { state.alt = roof; state.vy = 0; }
      if (state.alt <= floor && state.vy <= 0) { state.alt = floor; state.vy = 0; state.grounded = true; dust(5, 1.3); sound.play('land'); if (floor <= -PIT + 0.01) { state.stuck = 0.9; state.speed = 0; tremor = Math.max(tremor, 0.2); sound.play('slab', { gain: 0.7, rate: 0.8 }); dust(8, 1.4, '#6b5443'); announce('In a grave. Jump out'); } }
    }
    state.floor = floor; pipDepth(!!sunk && state.alt < -0.03);
    world.places.update(dt, up, state.alt);
    visit();
    state.turn = signedAngle(old, heading, up) / Math.max(dt, 1e-3);

    // The camera swings in behind him as he runs. While he runs at the camera,
    // stands still or the player is looking around, it stays where it was put.
    view.applyAxisAngle(up, -input.takeLook());
    if (!freeCam && s.active && s.y >= -0.5 && !input.looking) view.applyAxisAngle(up, signedAngle(view, heading, up) * (1 - Math.exp(-1.5 * dt)));
    }
  }
  moves.update(dt, up, heading, state, running && !stuck && !water.busy);
  activities.update(dt, up, state, heading, running && !horde && !stuck && !water.busy && !finale.after, doings.birdQuest);
  if (!running || stuck || water.busy || moves.busy || !state.grounded) state.duck = damp(state.duck, 0, 16, dt);

  if (state.mode === 'dead') state.dead += dt;
  haunt(dt); weather(dt);
  snow.update(dt, up, world.places.ceiling(up, state.alt) > 40 && !(spring.on && spring.r > up.angleTo(uniforms.uLifeO.value) * R), renderer.domElement.height * 1.2);
  const safe = running && water.safe(up), prey = state.mode === 'dead'
    ? { up, at: up, safe: true, ring: 6.8, heading, view, speed: 0, alt: state.floor, floor: state.floor, grounded: true } // they gather round the grave
    : running && doings.safe // shut in somewhere: they stand round it and wait
    ? { up: doings.safe.up, at: up, safe: true, ring: doings.safe.ring, heading, view, speed: 0, alt: state.floor, floor: state.floor, grounded: true }
    : safe
    ? { up: water.shore(up), at: up, safe, heading, view, speed: 0, alt: water.rim, floor: water.rim, grounded: true }
    : { up, heading, view: burial.busy ? back.copy(view).negate() : view, speed: state.speed, alt: state.alt, floor: state.floor, grounded: state.grounded, vy: state.vy, low: state.duck > 0.55, slide: state.slide > 0 };
  if (running && !finale.after && !tour && !horde) {
    const active = rankings.advance(dt, !!prey.safe, state.distance);
    survival.advance(active);
    if (resting !== !!prey.safe) {
      resting = !!prey.safe;
      $('survival').classList.toggle('resting', resting);
    }
    if (comboLeft > 0 && (comboLeft -= dt) <= 0) $('combo').hidden = true;
  }
  enemies.update(dt, uniforms.uTime.value, prey, { playing: running && !finale.after, alt: state.alt, distance: state.distance, intermediate,
    heart: finale.armed && !tour && !horde ? finale.heart : null, seedOrders: chain.last });

  if (state.mode === 'run' && !tour && !horde && !finale.after) {
    const bonus = garden.track(dt, !!prey.safe, state.speed, enemies.pool);
    if (bonus) announce(bonus, 'deed');
  }
  water.update(dt, up, state);
  heart.update(dt);
  glad = Math.max(0, glad - dt);
  mood.fear = state.mode === 'run' && !tour ? 1 - smoothstep(enemies.nearest, 3.5, 12) : 0; mood.joy = Math.min(1, glad / 0.5); mood.ouch = fallen?.expired || state.slip > 0 || state.stuck > 0.2 ? 1 : 0;
  const foot = pip.update(dt, {
    chase: state.mode === 'run' && !tour && !finale.after && !prey.safe && !doings.busy ? enemies.pool : null,
    heading, up, vy: state.vy, calm, speed: state.speed, turn: state.turn, airborne: !state.grounded, beat: heart.level, time: uniforms.uTime.value, stone: burial.pose, water: water.pose, slide: state.slide > 0 ? 1 : state.slip > 0 ? 0.5 * Math.sin(Math.PI * Math.min(1, state.slip / 0.5)) : 0, duck: state.slide > 0 ? 0 : state.duck, moves: moves.pose, mood });
  if (state.boost > 0 && state.grounded && Math.random() < dt * 26) dust(1, 1.1, '#ff7a4a');
  if (foot) { if (state.alt < 0.05) snow.track(up, heading, foot === 'L' ? 1 : -1, 0.4, 0.15); dust(1, 0.6, '#b9c6da'); sound.play('step', { gain: clamp(state.speed / RUN_SPEED, 0.4, 1), rate: foot === 'L' ? 1 : 1.07 }); }
  drift(dt);
}

// Open graves: which one he is over, if any. Once he is down in one he cannot walk out through its side
const PIT = 1.25, gd = new THREE.Vector3(); let sunk = null;
function graveAt(at, held) {
  for (const g of held ? [held] : world.graves) {
    if (!held && g.dir.dot(at) < 0.99992) continue;
    g.right ||= new THREE.Vector3().crossVectors(g.dir, g.forward).normalize();
    gd.copy(at).sub(g.dir); let x = gd.dot(g.right) * R, z = gd.dot(g.forward) * R;
    if (held) { const cx = clamp(x, -0.62, 0.62), cz = clamp(z, -1.3, 1.3); if (cx !== x || cz !== z) { at.copy(g.dir).addScaledVector(g.right, cx / R).addScaledVector(g.forward, cz / R).normalize(); state.speed = Math.min(state.speed, 2); } return g; }
    if (Math.abs(x) < 0.8 && Math.abs(z) < 1.5) return g;
  }
  return null;
}
// Below the ground he would be hidden by it: while he is in a grave he is drawn in front of what is level with him
const pipMats = new Set(); let deep = false;
function pipDepth(on) {
  if (on === deep) return; deep = on;
  if (!pipMats.size) pip.root.traverse((o) => { if (o.material) for (const m of [].concat(o.material)) pipMats.add(m); });
  for (const m of pipMats) { m.polygonOffset = on; m.polygonOffsetFactor = 0; m.polygonOffsetUnits = on ? -70000 : 0; }
}

// Running right through a red gate, from either side, gives him wings for a while
let chime = 0;
function gates(a, b) {
  for (const g of world.sites.gates) {
    if (g.p.dot(b) < 0.9985) continue;
    const from = a.dot(g.n), to = b.dot(g.n);
    if (from * to > 0 || from === to || Math.abs(b.dot(g.side)) * R > g.w / 2 || state.alt > g.h * 0.85) continue;
    const t = uniforms.uTime.value, streak = t - chime < 1.4; chime = t;
    sound.play('gate', { gain: streak ? 0.45 : 1, rate: streak ? 1.12 : 1 });
    if (state.boost <= 0) { dust(10, 1.6, '#ff7a4a'); blessed = 2.4; }
    state.boost = Math.max(state.boost, SWIFTLY);
  }
}

// Somewhere else, all at once
function jumpTo(s) {
  const z = s.trail ? s.radius - .8 : -s.radius + 2;
  up.copy(s.at(0, z)); heading.copy(flatten(s.facing(0, z, s.trail ? Math.PI : 0).clone(), up)); view.copy(heading); moonDir.copy(heading).applyAxisAngle(up, 0.55);
  Object.assign(state, { speed: 0, alt: 0, floor: 0, vy: 0, grounded: true, turn: 0 });
  water.reset(); moves.reset(); sound.play('gate');
}
// Say where he is when he comes upon one of the places
let visited = null;
const bearing = $('bearing'), objective = $('objective');
let routeClock = 0, mapElapsed = 0, lastTurn = null;
function guide(dt) {
  if (state.mode !== 'run' || state.paused || finale.holdShot) return;
  const playroom = finale.after || (tour && spring.on) ? hut : null;
  const hide = (!doings.mapped && !playroom) || horde;
  if (mapCanvas.hidden !== hide) mapCanvas.hidden = hide;
  if (horde || (tour && hide)) return;

  const previous = navigation.destination, inside = navigation.inside;
  navigation.update(up, view, visited, playroom);
  const changed = navigation.destination !== previous || navigation.inside !== inside;
  if (!hide && ((mapElapsed += dt) >= 1 / 30 || changed)) {
    minimap.draw(navigation);
    mapElapsed %= 1 / 30;
  }
  if (tour && !playroom) return;
  if ((routeClock -= dt) <= 0 || changed) {
    routeClock = .08;
    const text = navigation.label();
    if (objective.textContent !== text) objective.textContent = text;
  }
  if (bearing.hidden !== navigation.arrived) bearing.hidden = navigation.arrived;
  const turn = Math.round(navigation.angle * 1000);
  if (!navigation.arrived && turn !== lastTurn) {
    bearing.style.transform = 'rotate(' + turn / 1000 + 'rad)';
    lastTurn = turn;
  }
}
function visit() {
  const s = world.places.find(up);
  if (s === visited) return;
  visited = s;
  if (!s || !s.name || TOUCH) return; // on a phone the name would cover a third of the little there is to see; the chip in the corner says where he is going
  announce(s.name);
}
function announce(text, tone = '') {
  const p = $('place');
  p.textContent = text; p.className = tone; void p.offsetWidth; p.classList.add('shown');
}

// --- Camera and lights ------------------------------------------------------
const basis = new THREE.Matrix4(), right = new THREE.Vector3(), pos = new THREE.Vector3(), tipQ = new THREE.Quaternion(), tipX = new THREE.Vector3(1, 0, 0), sunAt = new THREE.Vector3();
const camA = new THREE.Vector3(), camB = new THREE.Vector3(), lookA = new THREE.Vector3(), lookB = new THREE.Vector3(), camUp = new THREE.Vector3();
const earSide = new THREE.Vector3();
// A little more height at full reach reveals the curve of the smaller planet.
const FOLLOW_HEIGHT = 4.54;
let swift = 0, camAlt = 0, reach = 7.3, rise = FOLLOW_HEIGHT;

let camFloor = 0, camHold = 0, squeeze = 0;
const dragged = new THREE.Vector3(); let drag = 0;
// The title uses a separate coordinate frame, never a teleport of the player.
const runFrame = { up, heading, view, moonDir };
const backdrop = (() => {
  const key = 'dead-chain:title-place';
  let last;
  try { last = localStorage.getItem(key); } catch { /* storage unavailable */ }
  const spot = menuBackdrop(world.sites.sites, last);
  if (!filmOnly) try { localStorage.setItem(key, spot.id); } catch { /* optional history */ }
  spot.view = spot.heading.clone();
  spot.moonDir = spot.heading.clone().applyAxisAngle(spot.up, .55);
  return spot;
})();

// Measure only when the menu layout changes. A saved record, text wrap
// or display cutout can all move the edges of the space available to Pip.
const identity = $('title').querySelector('.identity');
const options = $('title').querySelector('.play-options');
let portrait = stackedPortrait(1, .3, .7);
function fitTitle() {
  if (camera.aspect > 1.3) return;
  const top = identity.getBoundingClientRect().bottom;
  const bottom = options.getBoundingClientRect().top;
  if (bottom > top) portrait = stackedPortrait(innerHeight, top, bottom);
}
const titleLayout = typeof ResizeObserver === 'function' ? new ResizeObserver(fitTitle) : null;
for (const panel of [$('title'), identity, options]) titleLayout?.observe(panel);
fitTitle();

function place(dt, opening = false) {
  const onTitle = !opening && state.mode === 'title';
  const { up, heading, view, moonDir } = onTitle ? backdrop : runFrame;
  // Caught: he is pulled down until only his eyes and his own headstone show.
  const buried = fates.on || fallen?.expired ? 0 : smoothstep(state.dead, 0.1, 0.9) * 0.93 * PIP;
  if (state.dead) state.alt = damp(state.alt, state.floor, 14, dt);
  surfacePoint(up, state.alt - buried, pos);
  if (drag > 0) { drag = Math.max(0, drag - dt / 0.28); pos.addScaledVector(dragged, drag * drag * (3 - 2 * drag)); } // on his way down to where he will be buried
  right.crossVectors(up, heading);
  pip.root.position.copy(pos);
  pip.root.quaternion.setFromRotationMatrix(basis.makeBasis(right, up, heading));
  if (state.mode === 'finale' && finale.pip.pitch) pip.root.quaternion.multiply(tipQ.setFromAxisAngle(tipX, finale.pip.pitch)); // thrown forward on to his face

  snow.follow(dt, up, heading, state, pip);
  state.blend = damp(state.blend, state.mode === 'title' ? 0 : 1, 3.4, dt);
  const k = opening ? 1 : smoothstep(state.blend, 0, 1);
  const wide = camera.aspect > 1.3;

  // Title: in front of Pip, drifting gently, with room for the title on the left.
  const a = Math.sin(uniforms.uTime.value * 0.16) * 0.13 * calm - 0.35;
  const t = titleT.copy(heading).applyAxisAngle(up, a), tr = titleR.crossVectors(t, up);
  camA.copy(pos).addScaledVector(t, (wide ? 4.3 : portrait.distance) * PIP).addScaledVector(up, 1.45 * PIP);
  lookA.copy(pos).addScaledVector(up, (wide ? 1.35 : portrait.aim) * PIP).addScaledVector(tr, wide ? 1.35 * PIP : 0);

  // Run: behind and above. The camera only half-follows jumps.
  // Jumps count for half, floors in full. Indoors and against walls it comes closer.
  // Along the tops of a row of gates the floor under him is a beam, then nothing, then a beam, five times a second. The camera keeps the height
  // of the last thing he stood on until he is really down from it, and comes up to a new one at once
  if (state.floor >= camFloor - 0.05) { camFloor = damp(camFloor, state.floor, 12, dt); camHold = 0; }
  else if (state.alt > state.floor + 0.5 && state.alt > camFloor - 1.2 && (camHold += dt) < 1.2) { /* over a gap, still up there */ }
  else camFloor = damp(camFloor, state.floor, 7, dt);
  camAlt = damp(camAlt, camFloor > state.alt - 2.3 ? camFloor + Math.max(0, state.alt - camFloor) * 0.45 : state.alt - 1.2, 8, dt);
  // A beam low enough to duck under is not a room: the camera stays outside and above it
  const over = world.places.ceiling(up, state.alt), roof = (over - state.alt < 1.7 ? 99 : over) - camAlt, room = Math.min(doings.busy ? 3.9 : 9, world.places.room(up, view, camAlt, 7.3, Math.min(FOLLOW_HEIGHT, roof - 0.95)));
  // Up on something narrow, a beam passing behind him is not a wall: the camera waits a moment before it comes in for it
  squeeze = room < reach - 0.4 ? squeeze + dt : 0;
  const aloft = camFloor > 1.5 || !state.grounded;
  if (!(aloft && room < reach && squeeze < 0.3)) reach = damp(reach, room, room < reach ? 14 : 3, dt); rise = damp(rise, Math.min(lerp(2.6, FOLLOW_HEIGHT, smoothstep(reach, 3, 7.3)), roof - 0.9), 7, dt);
  surfacePoint(up, camAlt, camB);
  lookB.copy(camB).addScaledVector(view, 5.5).addScaledVector(up, 1.25);
  // His own camera also tips: up over his head to look down, or low behind him to look up
  tilt = freeCam ? clamp(tilt + input.takeTilt(), -0.4, 0.8) : damp(tilt + 0 * input.takeTilt(), 0, 6, dt);
  lookB.addScaledVector(up, -tilt * 2.4);
  camB.addScaledVector(view, -reach * Math.cos(tilt)).addScaledVector(up, Math.max(0.7, Math.min(rise + reach * Math.sin(tilt), roof - 0.9)));
  if (burial.focus > 0.001) {
    // Swings round in front of him while he works: his face, the stone, and
    // whoever is coming up behind his back
    const d = smoothstep(burial.focus, 0, 1), round = side.copy(view).applyAxisAngle(up, -lerp(Math.PI, 0.78, d));
    surfacePoint(up, camAlt, camB).addScaledVector(round, lerp(7.3, wide ? 4.9 : 6.6, d)).addScaledVector(up, lerp(FOLLOW_HEIGHT, 1.75, d));
    surfacePoint(up, camAlt, lookB).addScaledVector(view, lerp(5.5, 0.25, smoothstep(burial.focus, 0, 0.22))).addScaledVector(up, lerp(1.25, 0.5, d)); // on him from the first moment, so he never slides to the edge of the picture
  }
  if (state.dead) { // drift round the grave, close and low
    const d = smoothstep(state.dead, 0, 1.6); orbit.copy(view).applyAxisAngle(up, state.orbit - state.dead * 0.05);
    const near = world.places.room(up, back.copy(orbit).negate(), state.floor, 5.6, 2.1);
    surfacePoint(up, state.floor, camA).addScaledVector(orbit, near).addScaledVector(up, 2.1);
    surfacePoint(up, state.floor, lookA).addScaledVector(up, wide ? 0.95 : 0.1).addScaledVector(side.crossVectors(orbit, up), wide ? 1.7 : 0);
    camB.lerp(camA, d); lookB.lerp(lookA, d);
  }

  // Everything rushes past a little wider while a gate's wind is behind him
  // Follow Pip down the covered arcade. Keep both the player and the ground
  // in view. A deliberate turn of the camera blends back to the usual orbit.
  const tunnel = state.mode === 'run' && !finale.after && calm === 1
    ? activities.tunnel * smoothstep(view.dot(heading), .48, .95) * (1 - smoothstep(Math.abs(tilt), .12, .35)) : 0;
  if (tunnel > .001) {
    const stride = Math.sin(uniforms.uTime.value * 13) * .022;
    camB.lerp(probe.copy(pos).addScaledVector(view, -Math.min(2.9, reach))
      .addScaledVector(up, 1.66 + stride).addScaledVector(right, .30), tunnel);
    lookB.lerp(probe.copy(pos).addScaledVector(view, 8.2).addScaledVector(up, 1.26), tunnel);
  }
  const open = onTitle && !wide ? portrait.fov : (camera.aspect < 1 ? 72 : 58) + k * 1.5 * (1 - tunnel) + 9 * swift + 6 * tunnel;
  swift = damp(swift, state.boost > 0 && state.mode === 'run' ? clamp(state.boost, 0, 1) * clamp(state.speed / RUN_SPEED, 0, 1) : 0, 3, dt);
  if (state.mode !== 'finale' && !finale.holdShot && !flowers.open && Math.abs(camera.fov - open) > 0.02) { camera.fov = open; camera.updateProjectionMatrix(); }
  water.draw(up);

  camera.position.lerpVectors(camA, camB, k);
  camUp.copy(up);
  camera.up.copy(camUp);
  camera.lookAt(lookA.lerp(lookB, k));
  if (tremor > 0.002) {
    const t = uniforms.uTime.value, q = tremor * calm;
    camera.position.addScaledVector(up, q * Math.sin(t * 47) * (0.7 + 0.3 * Math.sin(t * 13))).addScaledVector(right, q * 0.7 * Math.sin(t * 39 + 1));
    camera.rotateZ(q * 0.1 * Math.sin(t * 31 + 2));
  }

  const filming = state.mode === 'finale' || finale.holdShot;
  if (filming) { finale.shoot(camUp); uniforms.uCut.value = -1; } else if (uniforms.uCut.value < 0) uniforms.uCut.value = 1;
  if (flowers.open) { flowers.shoot(); uniforms.uCut.value = -1; }
  sound.listen(camera.position, earSide.setFromMatrixColumn(camera.matrix, 0));
  uniforms.uUp.value.copy(filming ? camUp : up);
  uniforms.uPip.value.copy(pos);
  uniforms.uBeat.value = onTitle ? 0 : heart.level;
  // At 46 m the wave has cleared both the soil and the blades of grass.
  uniforms.uWaveR.value = onTitle ? 46 : heart.since * 72;
  skyMoon.value.copy(moonDir).addScaledVector(up, 0.16).normalize();

  moonLight.target.position.copy(pos).addScaledVector(view, (crowded ? 5 : 10) * k);
  moonLight.position.copy(moonLight.target.position).addScaledVector(up, 40).addScaledVector(moonDir, 42);
  hemi.position.copy(up);
  if (filming) { // the light is wherever the camera is, even on the far side of the planet
    moonLight.target.position.copy(finale.target); flatten(sunAt.copy(moonDir), camUp).normalize();
    moonLight.position.copy(finale.target).addScaledVector(camUp, 40).addScaledVector(sunAt, 42); hemi.position.copy(camUp);
    skyMoon.value.copy(sunAt).addScaledVector(camUp, 0.16).normalize();
  }
  rim.target.position.copy(pos);
  rim.position.copy(pos).addScaledVector(up, 4).addScaledVector(side.crossVectors(view, up), 9).addScaledVector(view, 4);
}

// --- Loop -------------------------------------------------------------------
const ahead = new THREE.Vector3(), broke = new Set();
const shadowEye = new THREE.Vector3();
let lastShadow = 0;
let last = performance.now(), shown = -1, redraw = true; // redraw: a paused picture is drawn once, not sixty times a second
function prepareView(occlude) {
  // Update both camera matrices before culling, also during load.
  enemies.prepareView();
  world.sites.occlusion.update(camera, occlude);
  world.prepareProps(camera, occlude && !shadowless ? moonLight : null);
  updatePitBounds();
  world.prepareGround();
}
function frame(now) {
  if (frameSize.prepare(quality, under)) redraw = true;
  const began = horde ? performance.now() : 0;
  let updateMs = 0;
  const raw = (now - last) / 1000;
  last = now;
  let dt = clamp(raw, 0, 0.1); // the first frame can be older than `last`
  if (state.mode === 'arena') { // down in the playroom the planet waits as it was
    if (state.paused && !redraw) return;
    if (!state.paused) { uniforms.uTime.value += dt; try { room().update(dt); } catch (err) { if (!broke.has(err.message)) { broke.add(err.message); console.error(err); } } }
    frameSize.draw();
    room().render(); redraw = false;
    tune(raw, !state.paused, state.paused);
    return;
  }
  if ((state.paused || finale.holdShot) && !redraw) return;
  if (!state.paused && !finale.holdShot) {
    if (state.mode === 'run' && !flowers.open && !finale.after) dt = escapeCue.advance(dt);
    uniforms.uTime.value += dt;
    // However slow the picture comes, the world moves in small steps: nobody goes through a wall, or stands on air, because a frame was late
    const n = Math.max(1, Math.ceil(dt / 0.0175));
    try { for (let i = 0; i < n; i++) {
      step(dt / n, i + 1 < n);
      if (state.mode === 'arena') return; // No more surface input once the doors open.
    } } catch (err) { if (!broke.has(err.message)) { broke.add(err.message); console.error(err); } }
    if (finale.holdShot) redraw = true;
    place(dt);
    if (state.mode !== 'title') { fates.update(dt, pip.root.position); doings.late(up); }
    if (finale.armed && state.mode === 'run' && !state.paused && !flowers.open && !garden.open && !document.hidden) {
      if (!delivery.active) delivery.start(up.angleTo(finale.heart) * R, RUN_SPEED);
      const busy = doings.busy || burial.busy || water.busy || moves.busy;
      // Crossing the finish line on the final frame beats the buzzer.
      if (finale.carry(dt, up, busy, uniforms.uTime.value)) {
        delivery.stop();
        if (!tour && !horde) garden.settle();
        rankings.finish(true, state.distance);
        if (!tour && !horde) { planted = true; try { localStorage.setItem('dead-chain:finished', '1'); } catch { /* private mode */ } }
        survival.finish(true);
        state.mode = 'finale'; moves.reset(); input.unlock(); say(null);
        document.body.classList.add('finale');
        finale.begin(up, state.alt);
      } else if (delivery.advance(dt)) die(null);
    }
    if (finale.armed && state.mode === 'run' && (seedTick = (seedTick + 1) % 12) === 0) { const s = $('deeds').lastElementChild, m = Math.round(up.angleTo(finale.heart) * R); if (s) s.textContent = m > 8 ? `The seed · ${m} m to the heart of the grove` : 'The seed · plant it!'; }
    const filming = state.mode === 'finale' || finale.holdShot;
    world.sites.filming = filming;
    world.update(uniforms.uTime.value, filming ? finale.target : pos, camera.position);
    if (!filming && finale.after) finale.breeze(dt);
    if (state.mode === 'title') world.meadow.update(backdrop.up, ahead.copy(backdrop.view).negate());
    else world.meadow.update(filming ? finale.focus : up, filming ? ahead.copy(finale.target).sub(camera.position).normalize() : view, false, filming && camera.position.length() > R + 52);
  }
  // Under sustained pressure, reuse the previous shadow map for one frame.
  // A cut, resume or jump in camera position always refreshes it immediately.
  if ((!state.paused && !finale.holdShot) || redraw) {
    const orbital = state.mode === 'finale' && camera.position.length() > R + 80;
    const reuse = crowded && state.mode === 'run' && !redraw && !moonLight.shadow.needsUpdate &&
      lastShadow > 0 && now - lastShadow < 25 && camera.position.distanceToSquared(shadowEye) < 1;
    moonLight.shadow.needsUpdate = !orbital && !reuse && !shadowless;
    if (moonLight.shadow.needsUpdate) { lastShadow = now; shadowEye.copy(camera.position); }
    prepareView(state.mode === 'run' && !flowers.open && !finale.after && !finale.holdShot);
    if (horde) updateMs = performance.now() - began;
    const sample = renderProbe && state.mode === 'run' && !state.paused &&
      (!horde || enemies.pool.every(e => e.mode !== 'off' && e.away <= 6));
    frameSize.draw();
    pipeline.render(scene, camera, sample);
    if (openingProfile && state.mode === 'run' && !state.paused) openingProfile.frame(performance.now(), renderer.domElement);
    redraw = false;
  }
  const d = Math.floor(state.distance);
  if (state.mode === 'title') { tune(raw, false, false, true); return; }
  const free = !horde && !flowers.open && !doings.busy && !burial.busy && !water.busy && !moves.busy && !finale.holdShot;
  garden.update(up, free);
  readBoard(up, free && !finale.after, view);
  hud(state.paused ? 0 : dt); sound.score(state.mode === 'run' && !state.paused);
  guide(dt);
  if (state.mode === 'run') survival.draw();
  if (d !== shown) $('distance').textContent = shown = d;

  if (horde && !state.paused) practiceStats.frame(raw, enemies.pool, renderer.domElement.width, renderer.domElement.height, updateMs);
  tune(raw, state.mode === 'run', state.paused || finale.holdShot);
}

// The button: whatever can be done right here
function act() {
  if (state.mode !== 'run' || moves.busy || state.paused) return;
  if (burial.busy) burial.grab();
  else if (doings.offer(up, state)) doings.act(up, state);
  else if (water.offer(up, state)) water.act(up, state);
  else if (!water.busy && !doings.birdQuest && hut?.near(up) && roomOpen() && !finale.holdShot) enterRoom();
  else if (!water.busy && (!burial.near || doings.birdQuest) && doings.shoots(up)) doings.fire(up);
  else if (!water.busy && !finale.after && !doings.birdQuest) burial.begin(state);
}
let prompt = '', winged = '', filled = -1, blessed = 0, bathing = 0, bathed = false, told = false, rushing = false, lesson = null, taught = 0;
// Said once each, when they are first of use
function teach(bit, ...words) { if (!(taught & bit)) { taught |= bit; lesson = { t: 4.5, words }; hint = 0; } }
function hud(dt) {
  const running = state.mode === 'run';
  if (hint > 0 && running && !state.paused) {
    hint -= dt;
    if (burial.phase) hint = 0;
    else say(hint > 0 ? 'Bury Injective' : null, 'Plant the INJ headstone beside a blue-violet grave to win.', 'low');
  }
  // A word about gates and about the pool
  const swims = running && water.busy;
  if (swims && !bathed) { bathing = 5; hint = blessed = 0; } bathed = swims; if (!swims) bathing = 0;
  if (blessed > 0) { blessed -= dt; hint = 0; }
  bathing -= dt;
  if (running && !burial.phase && !water.busy) {
    if (moves.gliding) teach(2, 'Hanging by the leaves', TOUCH ? 'Steer as you like. The button folds them again' : 'Steer as you like. Q folds them again');
    else if (!blessed && visited && hint <= 0 && moves.near(up, heading, state)) teach(1, 'Too high to jump?', TOUCH ? 'Press Jump twice to grab the edge and climb up' : 'Press Space twice to grab the edge and climb up');
    if (lesson && (lesson.t -= dt) <= 0) lesson = null;
  }
  const word = !running || burial.phase ? null : bathing > 0 ? ['Nobody can follow you in here', TOUCH ? 'Jump to get out. Tap a ring to climb in and float' : 'Space to jump out. Click a ring to climb in and float'] : blessed > 0 ? ['Wind at your back', '30% faster'] : lesson ? lesson.words : hut?.near(up) && !roomOpen() ? ['The door is shut', 'It opens once the seed is planted in the heart of the grove'] : null;
  if (word) say(...word, 'low'); else if (told && !burial.phase) say(null); // the burial has words of its own
  told = !!word;
  const rush = running && state.boost > 0; if (rush !== rushing) document.body.classList.toggle('swift', rushing = rush);
  hut?.setOpen(roomOpen());
  const offer = running && !burial.busy ? doings.offer(up, state) || water.offer(up, state) || (!doings.birdQuest && hut?.near(up) && roomOpen() && !water.busy ? 'Take the lift down' : '') : '';
  const now = !running ? '' : offer ? offer : burial.phase === 'work' || burial.phase === 'heave' ? 'Grab it and run' : !doings.birdQuest && burial.near && !burial.phase ? 'Plant the INJ headstone' : !burial.phase && !water.busy ? doings.shoots(up) : '';
  if (now !== prompt) { prompt = now; $('act').hidden = !now; if (now) $('what').textContent = now; }
  const wing = !running || water.busy || burial.busy ? '' : moves.spread ? 'Fold the leaves' : moves.roomy(up, state) ? 'Open the leaves' : '';
  if (wing !== winged) { winged = wing; $('leaf').hidden = !wing; if (wing) $('leaves').textContent = wing; }
  const f = burial.phase === 'work' ? Math.round(burial.depth * 200) / 2 : -1;
  if (f !== filled) { filled = f; $('depth').hidden = f < 0; $('fill').style.transform = `scaleX(${Math.max(0, f) / 100})`; $('percent').textContent = `${Math.max(0, Math.floor(f))}%`; }
}
$('act').addEventListener('pointerdown', (e) => { e.preventDefault(); act(); });
$('arm').addEventListener('pointerdown', (e) => { e.preventDefault(); if (state.mode === 'run' && !state.paused && !burial.busy && !water.busy) doings.fire(up); });
$('act').addEventListener('click', (e) => { if (e.detail === 0) act(); }); // from the keyboard
// The three under the right thumb on a phone
const press = (id, fn) => $(id).addEventListener('pointerdown', (e) => { e.preventDefault(); if ((state.mode !== 'run' && state.mode !== 'arena') || state.paused) return; fn(); try { navigator.vibrate?.(8); } catch { /* no buzz on this one */ } });
press('pad-jump', () => input.jumpNow());
press('pad-slide', () => input.slideNow());
press('pad-fire', () => { if (!burial.busy && !water.busy) doings.fire(up); });
for (const b of document.querySelectorAll('#pad button')) b.addEventListener('contextmenu', (e) => e.preventDefault());
// In a browser a phone gives a third of its height to the browser's own bars. Android will go full screen when asked;
// an iPhone will not, but from the home screen it opens with nothing round it, so it is told how
{
  const alone = matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches || navigator.standalone === true;
  if (TOUCH && !alone) {
    const apple = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    if (apple) { $('home-hint').textContent = 'Full screen: open in Safari, then Share → Add to Home Screen'; $('home-hint').hidden = false; }
    else $('start').addEventListener('click', () => { try { document.documentElement.requestFullscreen?.({ navigationUI: 'hide' })?.then(() => screen.orientation?.lock?.('landscape'))?.catch(() => {}); } catch { /* it stays in its window */ } });
  }
}
// Upright on a phone he is asked to turn it; if he would rather not, he is not asked again
{
  const upright = matchMedia('(pointer: coarse) and (orientation: portrait)');
  try { if (sessionStorage.getItem('dead-chain:upright')) document.body.classList.add('upright'); } catch { /* private mode */ }
  $('rotate-skip').addEventListener('click', () => { document.body.classList.add('upright'); try { sessionStorage.setItem('dead-chain:upright', '1'); } catch { /* private mode */ } });
  upright.addEventListener('change', () => { if (upright.matches && !document.body.classList.contains('upright') && state.mode === 'run' && !state.paused) setPaused(true); });
}
$('leaf').addEventListener('pointerdown', (e) => { e.preventDefault(); if (state.mode === 'run' && !state.paused && !burial.busy && !doings.busy && !water.busy) moves.leaf(up, state); });

// Keep antialiasing, near textures and moving shadows on every profile.
// Reduce distant geometry before spending less than one pixel per CSS pixel.
moonLight.shadow.autoUpdate = false; moonLight.shadow.needsUpdate = true;
let crowded = false;
let shadowless = false; // the fastest profile draws no shadows: the pass is left out, and what is on the map is not shown
const tune = createPacer((level, coarse) => {
  const lean = level >= 2;
  crowded = level >= 4;
  const lite = level === LITE;
  shadowless = lite; moonLight.shadow.intensity = lite ? 0 : crowded ? .8 : 1;
  world.meadow.setBudget(lite ? (TOUCH ? 0.38 : 0.55) : 1); enemies.most = lite ? (TOUCH ? 10 : 12) : MAX_ACTIVE; enemies.sparse = lite;
  enemies.emergency = crowded;
  world.lean = Number(lean); enemies.lean = lean;
  pipeline.setBudget(level);
  snow.setBudget(lean);
  // Reduce the area covered by the shadow camera with the resolution.
  // This retains dense, moving shadows on Pip and the closest pursuers.
  const size = level === 5 ? 512 : crowded ? 768 : level >= 3 ? 1024 : lean ? 1536 : 2048;
  const extent = level === 5 ? 12 : crowded ? 16 : lean ? 23 : 30;
  if (size !== moonLight.shadow.mapSize.x) {
    moonLight.shadow.mapSize.set(size, size);
    Object.assign(moonLight.shadow.camera, { left: -extent, right: extent, top: extent, bottom: -extent });
    moonLight.shadow.camera.updateProjectionMatrix();
    moonLight.shadow.intensity = lite ? 0 : crowded ? .8 : 1;
    moonLight.shadow.needsUpdate = true;
  }
  const [least, scale] = budgets[level], q = lite && TOUCH && !coarse ? .5 : least; // a phone's screen is so fine that one pixel to nine of its own is a blur
  quality = q; under = scale;
  frameSize.request();
  redraw = true;
}, () => {
  let n = 0;
  for (const e of enemies.pool) if (e.mode !== 'off') n++;
  return n;
});
// Make repeatable full-resolution runs available without a mid-run resize.
{ // the profile chosen last time, unless the address asks for full resolution
  let saved = null; try { saved = localStorage.getItem('dead-chain-quality'); } catch {}
  // A phone that has never chosen begins on the lightest picture: a steady frame matters more in the hand than shadows do
  // A choice made on a phone before it had its own lightest picture is not held against it: it begins again on Fastest, once
  if (TOUCH) { let known = null; try { known = localStorage.getItem('dead-chain:phone'); localStorage.setItem('dead-chain:phone', '2'); } catch {} if (known !== '2') saved = null; }
  const want = new URLSearchParams(location.search).get('quality') === 'ultra' ? 'max' : saved || (TOUCH ? 'lite' : null);
  if (want && want !== 'auto') document.querySelector(`[data-quality="${CSS.escape(want)}"]`)?.onclick();
}
await boot('Lighting the lamps', 0.84);
// Warm the actual starting route, even when the title visits a distant
// landmark. Never run a simulation tick, move Pip's spawn or start a score.
const warmStart = !filmOnly && !tour;
place(0, warmStart);
// Shadows are part of every one of these pictures: what throws one has a second shader for it, and that has to be met here too, not in the middle of a run
const preview = () => { moonLight.shadow.needsUpdate = true; pipeline.warm(scene, camera); };
const shadowSize = moonLight.shadow.mapSize.clone();
moonLight.shadow.mapSize.set(16, 16);
const rehearse = (draw) => {
  world.warm(draw, draw === gather);
  world.update(uniforms.uTime.value, pos, camera.position);
  world.meadow.warm(draw, up, view);
  if (warmStart) world.meadow.update(up, view, true);
  else world.meadow.update(backdrop.up, ahead.copy(backdrop.view).negate(), true);
  enemies.warm(draw);
  finale.warm(draw);
};
{ // once through without drawing, so that all the shaders are being built at the same time; then for real
  rehearse(gather);
  for (let k = order.ready(), since = performance.now(); k < 1 && performance.now() - since < 90000; k = order.ready()) await boot('Lighting the lamps', 0.84 + 0.11 * k);
}
rehearse(preview);
moonLight.shadow.mapSize.copy(shadowSize);
moonLight.shadow.needsUpdate = true;
pipeline.finishWarm();
pipeline.compile(scene, camera);
const moonCache = installMoonCache(renderer, moonLight, () =>
  uniforms.uLifeR.value === 0 && state.mode !== 'finale' && !finale.holdShot);
if (warmStart) {
  // An 8×8 shader rehearsal cannot allocate the real MSAA, shadow and
  // bloom targets or exercise the driver's first full-resolution resolve.
  frameSize.prepare(quality, under);
  place(0, true);
  world.update(uniforms.uTime.value, pos, camera.position);
  prepareView(true);
  moonLight.shadow.needsUpdate = !shadowless;
  frameSize.draw();
  pipeline.render(scene, camera);
  await boot('Lighting the lamps', .95);
  await settleUploads(renderer.getContext(), loaderFrame);
  place(0);
  world.meadow.update(backdrop.up, ahead.copy(backdrop.view).negate(), true);
  moonLight.shadow.needsUpdate = !shadowless;
}
if (profiling) renderProbe = pipeline.profile();
await boot(filmOnly ? 'Scoring the final scene' : 'Listening for the chain', 0.96);
last = performance.now();
renderer.setAnimationLoop(frame);
// Two frames drawn, and the curtain goes up
{
  // The slow-start fallback and the second frame can arrive in either order.
  let done = false;
  const ready = () => {
    if (done) return;
    done = true;
    const cover = $('boot');
    boot('Ready', 1);
    cover.classList.add('done');
    setTimeout(() => cover.remove(), 900);
    rankings.prepareProfile?.();
    if (!filmOnly && new URLSearchParams(location.search).get('ranks') === '1') rankings.show();
  };
  requestAnimationFrame(() => requestAnimationFrame(ready));
  setTimeout(ready, 2500);
}

if (import.meta.env.DEV) window.__dead = { arena, get party() { return party; }, enterParty, hut, toHut, enterRoom, flowers, garden, activities, survival, bloom, spring, finale, ready: performance.now(), moves, input, burial, water, uniforms, pip, enemies, sound, chain, arrive, die, again, state, up, heading, view, world, pipeline, renderer, scene, camera, step, place, frame, moonCache, stats: () => ({ quality, ratio: renderer.getPixelRatio() }) };
