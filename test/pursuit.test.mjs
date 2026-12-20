import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { createEnemies } from '../src/enemies.js';
import { SPAWN, anyTangent, surfacePoint, walk, rng } from '../src/sphere.js';

test('ordinary wave, silent gallery, double hit, retry, staged ending and full horde', t => {
  const noop = () => {};
  const random = Math.random;
  const doc = globalThis.document;
  t.after(() => { Math.random = random; globalThis.document = doc; });
  Math.random = rng(77);
  globalThis.document = { createElement: () => ({ getContext: () => new Proxy({}, { get: () => noop }) }) };
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(58, 16/9, 0.1, 150);
  const up = SPAWN.clone(), heading = anyTangent(up);
  const prey = { up, at: up, heading, view: heading, speed: 0, alt: 0, floor: 0, grounded: true };
  camera.up.copy(up);
  surfacePoint(up, 3.85, camera.position).addScaledVector(heading, -7.3);
  camera.lookAt(surfacePoint(up, 1.25).addScaledVector(heading, 5.5));
  let catches = 0, sounds = 0, tests = 0;
  const world = { places: { find: () => null, floor: () => 0, open: () => { tests++; return true; } },
    solids: { near: () => [] }, trees: [], tombs: [], sprouts: [] };
  const enemies = createEnemies(scene, world, { camera, shadowLayer: 1,
    sound: { play: () => sounds++ }, onCatch: () => { catches++; return false; },
    onFoot: noop, onPaid: noop, onSlip: noop, onStomp: noop, onDread: noop });
  let now = 0;
  const active = () => enemies.pool.filter(e => e.mode !== 'off');
  function frames(count, playing = true) {
    for (let i = 0; i < count; i++) {
      enemies.update(1/30, now += 1/30, prey, { playing, alt: 0, distance: 100 });
      enemies.prepareView();
      scene.updateMatrixWorld();
    }
  }
  const cast = enemies.cast('ninja', up, heading, 1);
  frames(2, false);
  assert.equal(cast.mode, 'stage');
  assert.ok(cast.zombie.root.position.distanceTo(surfacePoint(up)) < 0.001);
  assert.equal(sounds, 0);
  assert.equal(tests, 0);
  enemies.reset({ retry: true });
  frames(1);
  for (let i = 0; i < 50; i++) enemies.offer({ usd: 10, who: 'benny', i });
  frames(147);
  assert.equal(active().length, 0);
  frames(5);
  assert.equal(active().length, 1);
  assert.equal(active()[0].order.i, 40);
  enemies.level = 4;
  enemies.offer({ usd: 11, who: 'xiii' });
  frames(144);
  assert.equal(active().length, 1);
  frames(10);
  assert.equal(active().length, 2);
  // Two arms coming out of the ground in the same frame cannot spend two
  // rescue charges. We deliberately do not stun neighbours in the test hook.
  enemies.reset();
  for (let i = 0; i < 2; i++) enemies.offer({ usd: 25, who: 'benny', note: 'test' });
  frames(1);
  assert.equal(active().length, 2);
  for (const e of active()) {
    e.t = 0.67;
    walk(up, heading, -0.75 * e.size, e.up);
    e.heading.copy(heading);
  }
  const before = catches;
  frames(1);
  assert.equal(catches - before, 1);
  enemies.reset();
  enemies.level = 12;
  enemies.offer({ usd: 45, seed: true, note: 'seed' });
  frames(1);
  assert.equal(active().length, 1);
  enemies.stage();
  frames(3, false);
  assert.equal(active().length, 0);
  enemies.previewHorde(up, heading);
  frames(120);
  assert.equal(active().length, 24);
  assert.equal(new Set(active().map(e => e.who)).size, 15);
});
