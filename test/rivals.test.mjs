import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { createWeapons } from '../src/weapons.js';
import { createEnemies } from '../src/enemies.js';
import { SPAWN, anyTangent, surfacePoint, walk, rng } from '../src/sphere.js';

test('rivals commit, recover, collide, and reward a clean escape', t => {
  const noop = () => {}, doc = globalThis.document, random = Math.random;
  t.after(() => { Math.random = random; globalThis.document = doc; });
  Math.random = rng(41);
  globalThis.document = { createElement: () => ({ getContext: () => new Proxy({}, { get: () => noop }) }) };
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(58, 16/9, .1, 150);
  const up = SPAWN.clone(), heading = anyTangent(up);
  camera.up.copy(up);
  surfacePoint(up, 3.85, camera.position).addScaledVector(heading, -7.3);
  camera.lookAt(surfacePoint(up, 1.25).addScaledVector(heading, 5.5));
  const prey = { up, at: up, heading, view: heading, speed: 0, alt: 0, floor: 0, grounded: true };
  const obstacles = [], sounds = [], dodges = [], perfect = [];
  const world = { places: { find: () => null, floor: () => 0, open: () => true },
    solids: { near: () => obstacles }, trees: [], tombs: [], sprouts: [] };
  let now = 0, catches = 0, save = false;
  const enemies = createEnemies(scene, world, { camera, shadowLayer: 1,
    sound: { play: name => sounds.push(name) }, onCatch: () => { catches++; return save; },
    onDodge: kind => { dodges.push(kind); return true; },
    onPerfect: kind => perfect.push(kind),
    onFoot: noop, onPaid: noop, onSlip: noop, onStomp: noop, onDread: noop });
  function frames(n) {
    for (let i = 0; i < n; ++i) {
      enemies.update(1/60, now += 1/60, prey, { playing: true, alt: prey.alt, distance: 100 });
    }
  }
  function enter(who, gap, size = 1) {
    const e = enemies.cast(who, walk(up, heading, gap), heading.clone().negate(), size);
    return Object.assign(e, { mode: 'run', t: 2, speed: 8, act2: 0, think: 2, rest: 0 });
  }

  const nonja = enter('nonja', 9), cat = enter('kira', 5);
  frames(18);
  assert.ok(nonja.zombie.windup > .5 && !nonja.rush);
  assert.ok(sounds.includes('draw'));
  assert.equal(cat.brace, 0, 'only one rival can wind up');
  enemies.dismiss(cat);
  frames(17);
  assert.ok(nonja.rush > 0);
  const dir = nonja.heading.clone();
  const moved = walk(up, new T.Vector3().crossVectors(up, heading), 3);
  up.copy(moved);
  frames(8);
  assert.ok(dir.dot(nonja.heading) > .999, 'dash does not home in');
  frames(20);
  assert.ok(!nonja.rush && nonja.rest > .5);
  enemies.reset();
  up.copy(SPAWN);
  const kira = enter('kira', 5);
  frames(15);
  assert.ok(kira.zombie.windup > .5 && !kira.fly);
  frames(11);
  assert.ok(kira.fly > 0 && !kira.ground);
  enemies.reset();
  const stopped = enter('nonja', 8);
  frames(12);
  stopped.daze = .7;
  frames(30);
  assert.ok(!stopped.brace && !stopped.rush);
  enemies.reset();
  const king = enter('king', 8, 1.8), small = enter('anonRed', 6.9);
  frames(3);
  assert.ok(king.shove > 0 && small.shoved > 0 && small.slow > 0);
  enemies.reset();
  obstacles.push({ dir: walk(up, heading, 7), h: 2, r: .6 });
  const benny = enter('benny', 8);
  benny.act2 = 3;
  frames(3);
  assert.ok(benny.trip > 0 && benny.tripWait > 4 && benny.rest > 0);
  obstacles.length = 0;
  enemies.reset();

  prey.speed = 8; prey.slide = true;
  enter('king', .64, 2.2);
  frames(6);
  assert.deepEqual(dodges, ['slide']);
  enemies.reset();
  const head = enter('anonRed', .4);
  Object.assign(prey, { slide: false, vy: -2, grounded: false, alt: head.zombie.height * .91 });
  frames(1);
  assert.deepEqual(dodges, ['slide', 'rebound']);
  assert.ok(head.daze > 1);
  assert.equal(catches, 0);
  assert.deepEqual(perfect, ['slide', 'rebound']);

  // A narrow head-on pass, on the same floor, is a real miss. Safe runs,
  // generous clearances and a second attacker during cooldown don't count.
  enemies.reset();
  Object.assign(prey, { grounded: true, alt: 0, vy: 0 });
  const right = new T.Vector3().crossVectors(up, heading);
  function pass(lateral) {
    const enemy = enter('anonRed', .51);
    enemy.up.copy(walk(enemy.up, right, lateral));
    frames(9);
    enemies.dismiss(enemy);
  }
  prey.safe = true;
  pass(.74);
  prey.safe = false;
  pass(1.2);
  assert.equal(perfect.length, 2);
  pass(.74);
  pass(.74);
  assert.deepEqual(perfect, ['slide', 'rebound', 'sidestep']);
  frames(211);
  pass(.74);
  assert.equal(perfect.length, 4);
  enemies.reset();
  enter('anonRed', .45);
  frames(1);
  assert.equal(catches, 1);
  assert.equal(perfect.length, 4, 'an automatic leaf save is not a dodge');
  enemies.reset();
  Object.assign(prey, { grounded: false, alt: .12, vy: 9 });
  save = 'evade';
  const escaped = enter('anonRed', .45);
  frames(1);
  assert.equal(escaped.mode, 'run');
  assert.ok(escaped.daze > 3);
  assert.deepEqual(perfect, ['slide', 'rebound', 'sidestep', 'sidestep', 'jump']);
});

test('katana trails survive first sample and settled notes skip matrix uploads', t => {
  const doc = globalThis.document;
  t.after(() => { globalThis.document = doc; });
  globalThis.document = { createElement: () => ({ getContext: () => new Proxy({}, { get: () => () => {} }) }) };
  const scene = new T.Scene(), weapons = createWeapons(scene);
  const blade = new T.Object3D(), notes = scene.children.find(c => c.isInstancedMesh);
  for (const fps of [30, 60, 90]) {
    weapons.reset();
    for (let i = 0; i < 20; ++i) {
      blade.position.x = i;
      weapons.streak(blade, blade);
      weapons.update(1/fps, i/fps);
    }
    const ribbon = scene.children.find(c => c.visible);
    assert.ok(ribbon);
    const p = ribbon.geometry.attributes.position;
    assert.equal(p.getX(0), 19);
    assert.equal(p.getX(p.count - 1), 8);
    for (let i = 0; i < 17; ++i) weapons.update(1/fps, (20+i)/fps);
    assert.ok(!ribbon.visible);
  }
  const at = surfacePoint(SPAWN);
  weapons.shoot(at, new T.Vector3(), 0);
  for (let i = 0; i < 4; ++i) weapons.update(1/60, i/60);
  assert.ok(weapons.littered);
  const version = notes.instanceMatrix.version;
  weapons.update(1/60, 5/60);
  assert.equal(notes.instanceMatrix.version, version);
  assert.ok(weapons.under(at, .3));
  assert.ok(!weapons.under(at, .3));
  weapons.reset();
  assert.ok(!weapons.littered && !notes.visible);
});
