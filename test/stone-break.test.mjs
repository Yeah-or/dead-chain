import test from 'node:test';
import assert from 'node:assert/strict';
import { Box3, Vector3 } from 'three';
import { R } from '../src/sphere.js';
import { createPip } from '../src/pip.js';

function prone(t) {
  const old = globalThis.document;
  t.after(() => { globalThis.document = old; });
  const gradient = { addColorStop() {} };
  const ctx = new Proxy({
    measureText: () => ({ actualBoundingBoxLeft: 0, actualBoundingBoxRight: 0 }),
    createLinearGradient: () => gradient, createRadialGradient: () => gradient,
  }, { get: (o,k) => o[k] ?? (() => {}) });
  globalThis.document = { createElement: () => ({ getContext: () => ctx }) };
  const p = createPip();
  p.root.position.set(0, R + .33, 0);
  p.root.rotation.x = 1.26;
  p.root.scale.setScalar(.74);
  return p;
}
const idle = { speed: 0, turn: 0, airborne: false, time: 0, beat: 0 };

test('Pip rolls onto one palm and watches the seed and sprout without moving his hip joints', t => {
  const p = prone(t), box = new Box3();
  const feet = p.body.children.filter(o => o.position.y === -.56);
  const arm = p.body.children.find(o => o.position.x === -.58);
  assert.equal(feet.length, 2);
  const joints = feet.map(f => f.position.clone());
  for (let i = 0; i <= 24; i++) {
    // Root stays tipped forward, the seed bounces and then sprouts high.
    const tilt = .75 - .05 * i;
    Object.assign(p.gear, { landing: 1, pitch: 1.26, alt: .33, gazePitch: tilt - 1.26 });
    p.update(1 / 60, idle);
    p.root.updateMatrixWorld(true);
    const gaze = p.body.getWorldDirection(new Vector3());
    assert.ok(Math.abs(Math.atan2(-gaze.y, gaze.z) - tilt) < .001 && gaze.x < -.1);
    assert.ok(p.body.rotation.z > .68 && p.body.rotation.z < .89);
    assert.deepEqual(p.body.scale.toArray(), [1, 1, 1]);
    box.makeEmpty();
    feet.forEach((foot, k) => {
      assert.ok(foot.position.equals(joints[k]));
      assert.ok(Math.abs(foot.rotation.x) + Math.abs(foot.rotation.z) < .001);
      box.expandByObject(foot, true);
    });
    assert.ok(Math.abs(box.min.y - R) < .004, 'the lower foot stays on the snow');
    assert.ok(Math.abs(box.setFromObject(arm, true).min.y - R) < .01, 'lower arm takes his weight');
    if (tilt >= 0) assert.ok(box.setFromObject(p.body, true).min.y >= R - .01);
  }
  p.update(1 / 60, idle);
  assert.ok(Math.abs(p.body.rotation.x) < .001 && Math.abs(p.body.rotation.z) < .001);
});

test('one paw lifts the victory flag without moving the other or keeping the pose on the next frame', t => {
  const p = prone(t), target = new Vector3(), grip = new Vector3();
  p.root.rotation.set(-.66, .42, -.37);
  for (let i = 0; i <= 30; i++) {
    const k = i / 30;
    p.gear.flag = 1;
    p.gear.flagTo.set(.81 + .08 * Math.sin(Math.PI * k), .745 + .51 * k, .244 - .055 * k);
    p.update(1 / 60, { ...idle, time: k });
    p.root.localToWorld(target.copy(p.gear.flagTo));
    assert.ok(p.palm(0, grip).distanceTo(target) < .001);
    assert.ok(p.root.worldToLocal(p.palm(1, grip)).y < .75);
  }
  p.update(1 / 60, idle);
  assert.ok(p.root.worldToLocal(p.palm(0, grip)).y < .75);
});

test('the pack splits along its cracks and both braids vanish with it, even on the walk home', t => {
  const p = prone(t);
  const debris = () => p.root.getObjectByName('Shattered headstone');
  const ropes = p.body.children.filter(o => o.children.length === 1 && o.children[0].material?.color.getHex() === 0xd3a464);
  assert.equal(ropes.length, 2);
  let warmed;
  p.warmFracture(() => { warmed = debris(); });
  assert.ok(warmed && !debris());
  p.fracture(-.2);
  assert.ok(!debris() && p.tomb.visible);
  Object.assign(p.gear, { landing: 1, pitch: 1.26, alt: .33, gazePitch: -1.16 });
  p.update(1 / 60, idle);
  p.fracture(.14);
  assert.equal(debris(), warmed);
  const [cracks, granite, ink] = warmed.children;
  const short = cracks.geometry.drawRange.count;
  p.fracture(.51);
  assert.ok(short > 0 && cracks.geometry.drawRange.count > short && p.tomb.visible && !granite.visible);
  assert.ok(ropes[0].visible && !ropes[1].visible);
  p.fracture(.54);
  assert.ok(!p.tomb.visible && granite.visible && ink.visible && ropes.every(r => !r.visible));
  const launch = granite.geometry.attributes.position.array.slice();
  const world = () => { p.root.updateMatrixWorld(true); return warmed.matrixWorld.clone(); };
  const start = world();
  p.root.position.x += .4;
  p.fracture(.9);
  assert.ok(start.elements.every((v, i) => Math.abs(v - world().elements[i]) < 1e-6));
  assert.notDeepEqual(launch, granite.geometry.attributes.position.array);
  const box = new Box3();
  for (let i = 0; i < 50; i++) {
    p.fracture(.9 + i / 60);
    assert.ok(box.setFromObject(granite, true).min.y >= R - .01);
    for (const m of [granite, ink]) assert.ok(m.geometry.attributes.position.array.every(Number.isFinite));
  }
  p.fracture(1.75);
  p.carry();
  p.update(1 / 60, { ...idle, speed: 8, slide: 1 });
  assert.ok(!p.tomb.visible && !debris() && ropes.every(r => !r.visible));
});
