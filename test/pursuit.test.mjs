import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { createEnemies } from '../src/enemies.js';
import { NEAR } from '../src/zombie.js';
import { uniforms } from '../src/materials.js';
import { R, SPAWN, anyTangent, surfacePoint, walk, rng } from '../src/sphere.js';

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
  let blocked = false;
  const world = { places: { find: () => null, floor: () => 0, open: () => { tests++; return !blocked; } },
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

  // Even a simultaneous location wave must leave the opening corridor
  // clear and respect the same hard proof cap as live orders.
  enemies.reset();
  prey.speed = 10.5;
  blocked = true;
  for (let i = 0; i < 12; i++) enemies.offer({ usd: 21, who: 'anonRed', note: 'test', tight: true });
  frames(1);
  assert.equal(active().length, 0, 'no fallback into a closed wall');
  blocked = false;
  frames(20);
  assert.equal(active().length, 3);
  const right = new T.Vector3().crossVectors(up, heading);
  for (const e of active()) assert.ok(Math.abs(e.exit.dot(right)) * R > 9);
  const runner = active()[0];
  const collide = () => {
    runner.mode = 'run';
    runner.speed = 7; runner.t = 1; runner.think = 2; runner.alt = 0;
    runner.heading.copy(heading).negate();
    walk(up, heading, .31, runner.up);
    frames(1);
  };
  collide();
  assert.equal(catches, 0, 'contact inside the opening grace is harmless');
  for (const e of active()) if (e !== runner) enemies.dismiss(e);
  prey.safe = true;
  frames(280);
  prey.safe = false;
  collide();
  assert.equal(catches, 1, 'the first ten seconds have elapsed');
  prey.speed = 0;
  enemies.reset();
  enemies.offer({ usd: 10, who: 'benny', note: 'test' });
  frames(1);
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
  enemies.lean = true;
  frames(1);
  function geometryCounts() {
    let triangles = 0, actors = 0, vertices = 0;
    scene.traverseVisible(o => {
      if (!o.isMesh || !o.layers.test(camera.layers)) return;
      if (o.isSkinnedMesh) { actors++; vertices += o.geometry.attributes.position.count; }
      triangles += (o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3 * (o.isInstancedMesh ? o.count : 1);
    });
    return { triangles, actors, vertices, pits: uniforms.uPitN.value };
  }
  const lean = geometryCounts();
  enemies.emergency = true; enemies.prepareView();
  const reduced = geometryCounts();
  assert.equal(lean.actors, 20);
  assert.equal(reduced.actors, 20);
  assert.equal(reduced.pits, 0);
  assert.ok(reduced.triangles < lean.triangles * .75);
  assert.ok(reduced.vertices < lean.vertices * .8);
  // Lightweight distant meshes retain their normalized bone weights.
  for (const e of active()) {
    const weight = e.zombie.mesh.geometry.attributes.skinWeight;
    const sum = weight.getX(0) + weight.getY(0) + weight.getZ(0) + weight.getW(0);
    assert.ok(Math.abs(sum - 1) < .0001);
  }
  enemies.emergency = false; enemies.prepareView();
  assert.deepEqual(geometryCounts(), lean);
  enemies.emergency = true;
  enemies.update(1/60, now += 1/60, prey, { playing: true, alt: 0, distance: 100, intermediate: true });
  const deferred = active().filter(e => e.animDebt > 0);
  assert.ok(deferred.length);
  enemies.update(1/60, now += 1/60, prey, { playing: true, alt: 0, distance: 100 });
  assert.ok(deferred.some(e => e.animDebt === 0));
  frames(118);
  assert.equal(active().length, 20);
  assert.equal(new Set(active().map(e => e.who)).size, 15);

  // A crowd closer to the lens must not force Benny's face to the coarsest
  // mesh in the recovery shot. Lean mode still has only one close-up slot.
  enemies.reset();
  const benny = enemies.cast('benny', up, heading, 1);
  benny.cast.featured = true;
  for (let i = 0; i < 12; i++) enemies.cast('nonja', walk(up, heading, -3), heading, 1);
  frames(1, false);
  assert.notEqual(benny.level, NEAR);
  benny.zombie.mend(true);
  enemies.prepareView();
  assert.equal(benny.level, NEAR);
  assert.equal(active().filter(e => e.level === NEAR).length, 1);
});
