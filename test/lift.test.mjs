import test from 'node:test';
import assert from 'node:assert/strict';
import { Group, Scene, PerspectiveCamera, Vector3, Raycaster } from 'three';
import { createHut } from '../src/tag/hut.js';
import { createArena } from '../src/tag/arena.js';
import { createBoarding, rideAt, EYE, LIFT } from '../src/tag/lift.js';
import { START, HALL } from '../src/tag/level.js';
import { liftMotor } from '../src/synth.js';

test('the door opens only once the cab stops and the walk ends exactly at the first-person spawn', () => {
  for (const motion of [0, 1]) {
    let from = rideAt(0, motion);
    for (let t = 0; t <= LIFT.end; t += .005) {
      const p = rideAt(t, motion);
      assert.ok(p.depth >= from.depth - 1e-8 && p.depth <= LIFT.depth);
      assert.ok(Math.abs(p.y - from.y) < .08 && Math.abs(p.x - from.x) < .028, 'no camera jumps');
      if (p.depth < LIFT.depth) assert.equal(p.doors, 0);
      if (p.x >= HALL.x0 - .38) assert.equal(p.doors, 1);
      if (!motion) assert.ok(Math.abs(p.y - p.level - EYE) < 1e-8);
      from = p;
    }
    const end = rideAt(LIFT.end, motion);
    assert.ok(Math.abs(end.y - EYE) < 1e-7);
    assert.equal(end.x, START.pip.x); assert.equal(end.z, START.pip.z);
    assert.equal(end.fov, 0); assert.equal(end.pitch, 0);
  }
  const motor = liftMotor();
  assert.equal(motor.length, (LIFT.dock - LIFT.start) * 32000);
  assert.ok(motor.every(x => Math.abs(x) <= .77) && motor.some(x => Math.abs(x) > .5));
});

function mockDisplay(t) {
  const node = () => ({
    style: { setProperty() {} }, firstElementChild: { style: {} }, dataset: {},
    classList: { toggle() {} }, addEventListener() {}, focus() {},
  });
  const elements = {};
  const context = new Proxy({ measureText: () => ({ width: 20 }) }, {
    get: (o,k) => o[k] ?? (() => ({ addColorStop() {} })),
  });
  const mock = {
    Path2D: class {}, document: { createElement: () => ({ getContext: () => context }) },
    innerWidth: 1280, innerHeight: 720, matchMedia: () => ({ matches: false }),
  };
  for (const [key,value] of Object.entries(mock)) {
    const old = globalThis[key];
    t.after(() => { if (old === undefined) delete globalThis[key]; else globalThis[key] = old; });
    globalThis[key] = value;
  }
  return id => elements[id] ||= node();
}

test('both doors and the entire sign face the approach, with a clear opening into the cab', t => {
  mockDisplay(t);
  const scene = new Scene();
  const hut = createHut(scene, { solids: { near: () => [], add() {} }, trees: [], sprouts: [], graves: [] });
  hut.setOpen(true);
  const front = (x, y) => {
    scene.updateMatrixWorld(true);
    const ray = new Raycaster(new Vector3(x, y, 6).applyMatrix4(hut.base), hut.forward.clone().negate());
    return ray.intersectObject(scene, true).find(hit => hit.object.visible);
  };
  for (const x of [-1.35, 0, 1.35]) {
    for (const y of [2.44, 2.74, 2.86, 3.02]) assert.equal(front(x, y).object.name, 'Playroom sign');
  }
  for (const x of [-.22, .22]) {
    for (const y of [.48, 1.45, 2.15]) assert.equal(front(x, y).object.name, x < 0 ? 'Lift left' : 'Lift right');
  }
  hut.slide(1);
  for (const x of [-.5, 0, .5]) assert.ok(front(x, 1.4).distance > 6);
});

test('walk into the hut, descend, clear the doors and count in, with clean leave and re-entry', t => {
  const $ = mockDisplay(t);
  const scene = new Scene(), camera = new PerspectiveCamera(), calls = [];
  const sound = { play: k => calls.push(k), listen() {} };
  const hut = createHut(scene, { solids: { near: () => [], add() {} }, trees: [], sprouts: [], graves: [] });
  hut.setOpen(false); assert.ok(!hut.open); hut.setOpen(true);
  assert.ok(hut.near(hut.threshold) && !hut.near(hut.dir));
  const pip = { root: new Group(), update() {} };
  pip.root.position.set(-1.33, 0, 3.7).applyMatrix4(hut.base);
  const start = pip.root.position.clone();
  camera.position.set(0, 2, 7).applyMatrix4(hut.base);
  const cuts = [];
  const boarding = createBoarding(hut, pip, camera, sound, cut => cuts.push(cut));
  const heal = { value: .2 };
  const arena = createArena({ $, sound, boarding, heal, pipeline: { render() {} },
    input: new Proxy({ steer: () => ({ x: 0, y: 0 }) }, { get: (o,k) => o[k] ?? (() => 0) }),
    actor: () => ({ root: new Group(), wear() {}, mend() {}, detail() {}, update() {} }),
  });
  const { debug } = arena;
  arena.resize(16 / 9);
  const run = n => { for (let i=0; i<n; i++) { arena.update(1/60); arena.render(); } };
  arena.enter(); run(60);
  assert.equal(debug.stage, 'board');
  assert.ok(cuts[0] > .99 && cuts.at(-1) === -1);
  assert.ok(cuts.every((c, i) => !i || c <= cuts[i-1]));
  assert.equal(scene.getObjectByName('Lift left').visible, false);
  assert.ok(pip.root.position.distanceTo(start) > 1);
  arena.leave();
  assert.ok(scene.getObjectByName('Lift left').visible && pip.root.position.distanceTo(start) < 1e-6);
  for (let n = 0; n < 2; n++) {
    arena.enter(); run(112);
    assert.equal(debug.stage, 'lift');
    const cab = debug.scene.getObjectByName('Grove lift cabin');
    assert.equal(cab.position.y, 24);
    run(98);
    assert.ok(cab.position.y > 7 && cab.position.y < 18);
    assert.ok(debug.scene.getObjectByName('Stationary lift rails').visible);
    run(170);
    assert.ok(!cab.getObjectByName('Lift right').visible);
    assert.ok(!debug.scene.getObjectByName('Stationary lift rails').visible);
    assert.equal(debug.tag.left, 60); assert.equal(debug.tag.phase, 'ready');
    run(68);
    assert.equal(debug.stage, 'game'); assert.ok(debug.tag.wait > 3);
    assert.ok(debug.camera.position.distanceTo(new Vector3(START.pip.x, EYE, START.pip.z)) < 1e-6);
    run(245);
    assert.equal(debug.tag.phase, 'play'); assert.equal(heal.value, 1);
    assert.ok(cab.getObjectByName('Lift right').visible);
    arena.leave();
    assert.equal(heal.value, .2); assert.ok(!arena.active);
  }
  assert.equal(calls.filter(k => k === 'lift').length, 2);
  assert.equal(calls.filter(k => k === 'bell').length, 2);
});
