import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PerspectiveCamera, Scene, Vector3 } from 'three';
import { createEnemies } from '../src/enemies.js';
import { createSeedRun } from '../src/seed-run.js';
import { R, SPAWN, anyTangent, flatten, walk, rng, surfacePoint } from '../src/sphere.js';

function setup(t) {
  const random = Math.random;
  Math.random = rng(27);
  t.after(() => { Math.random = random; });
  const world = { places: { open: () => true }, solids: { near: () => [] } };
  const pool = Array.from({length: 20}, () => ({mode:'off'}));
  const heart = SPAWN.clone(), path = anyTangent(heart);
  const up = walk(heart, path, 130), heading = flatten(heart.clone(), up);
  return { run: createSeedRun(world, pool), world, pool, heart, path, pip: { up, heading } };
}

test('last approach grows on alternate flanks and preserves the straight escape lane', t => {
  const { run, pool, heart, path, pip } = setup(t);
  const across = new Vector3().crossVectors(heart, path);
  const last = Object.freeze([Object.freeze({ usd: 7400, ticker: 'INJ', side:'buy', hash:'abc' })]);
  let count = 0, hand = 0;
  const beyond = new Set();
  function spawn(order, rotate, entry, limitGiant) {
    assert.equal(order.hash, 'abc');
    assert.equal(order.again, true);
    assert.equal(order.seed, true);
    assert.equal(limitGiant, count >= 2);
    assert.equal(rotate, false);
    assert.ok(entry.angleTo(pip.up) * R > 12);
    assert.ok(entry.angleTo(heart) * R > 11);
    assert.ok(Math.abs(entry.dot(across)) * R > 8);
    assert.ok(Math.abs(entry.length() - 1) < 1e-8);
    const side = Math.sign(entry.dot(across));
    if (entry.dot(path) < 0) beyond.add(side);
    assert.notEqual(side, hand);
    hand = side;
    Object.assign(pool[count++], {mode:'climb', exit:entry.clone(), up:entry.clone(), size:limitGiant ? 2.45 : 4});
    return true;
  }
  const counts = [];
  for (let i = 0; i <= 360; i++) {
    const distance = 130 - 10.5 * i / 30;
    walk(heart, path, distance, pip.up);
    flatten(pip.heading.copy(heart), pip.up);
    const was = count;
    assert.equal(run.step(1/30, pip, heart, last, false, spawn), true);
    if (distance <= 10) assert.equal(count, was);
    if (i % 120 === 0) counts.push(count);
  }
  assert.ok(counts[1] <= 5 && counts[2] >= 10 && counts[3] >= 20);
  assert.ok(count <= pool.length);
  assert.deepEqual(beyond, new Set([-1, 1]));
});

test('blocked terrain, rescue, retry and safe states never build a spawn backlog', t => {
  const { run, world, heart, pip, path } = setup(t);
  const orders = [];
  function step(dt = 1, protectedNow = false) {
    return run.step(dt, pip, heart, [], protectedNow, (order) => { orders.push(order); return true; });
  }
  walk(heart, path, 140, pip.up);
  assert.equal(step(), false);
  walk(heart, path, 52, pip.up);
  world.places.open = () => false;
  assert.equal(step(30), true);
  world.places.open = () => true;
  world.solids.near = (dir) => [{ dir, r: 2 }];
  step(60);
  world.solids.near = () => [];
  step(60, true);
  pip.safe = true; step(60);
  pip.safe = false;
  run.reset(true);
  step(1);
  assert.equal(orders.length, 0);
  step(1);
  assert.equal(orders.length, 1);
  assert.equal(orders[0].sample, true);
  step(1/60);
  assert.equal(orders.length, 1);
  step(60);
  assert.equal(orders.length, 2);
  assert.equal(run.step(1, pip, null), false);
  assert.equal(run.active, false);
});


test('a full pool can send distant runners to the flanks without removing anyone on camera', t => {
  const { heart, path, pip, world } = setup(t);
  const doc = globalThis.document, noop = () => {};
  t.after(() => { globalThis.document = doc; });
  globalThis.document = { createElement: () => ({ getContext: () => new Proxy({}, { get: () => noop }) }) };
  const camera = new PerspectiveCamera(58, 16 / 9, .1, 150);
  Object.assign(world.places, { find: () => null, floor: () => 0 });
  const enemies = createEnemies(new Scene(), { ...world, trees: [], tombs: [], sprouts: [] }, {
    camera, sound: { play: noop }, onCatch: () => false, onDread: noop, onStomp: noop,
    onFoot: noop, onPaid: noop, onSlip: noop,
  });
  walk(heart, path, 46, pip.up);
  const { up, heading } = pip;
  flatten(heading.copy(heart), up);
  Object.assign(pip, { at: up, view: heading, speed: 10.5, alt: 0, floor: 0, grounded: true });
  camera.up.copy(up);
  surfacePoint(up, 3.85, camera.position).addScaledVector(heading, -7.3);
  camera.lookAt(surfacePoint(up, 1.25).addScaledVector(heading, 5.5));
  for (const cap of [20, 12]) {
    enemies.reset();
    enemies.most = cap;
    for (let i = 0; i < cap; i++) {
      // Only the last zombie is off screen. A visible runner at the
      // same distance would have the same priority otherwise.
      const pos = walk(up, heading, i === cap - 1 ? -39 : 39);
      const e = enemies.cast('benny', pos, heading, 1);
      e.mode = 'run';
    }
    enemies.update(1/60, 0, pip, { playing: true, alt: 0, distance: 1600, heart });
    assert.equal(enemies.pool.filter(e => e.mode !== 'off').length, cap);
    assert.equal(enemies.pool.filter(e => e.mode === 'climb').length, 1);
    const slot = enemies.pool[cap - 1];
    assert.equal(slot.mode, 'climb');
    assert.ok(slot.order.seed);
    assert.ok(slot.away > 12 && slot.away < 26);
  }
});
