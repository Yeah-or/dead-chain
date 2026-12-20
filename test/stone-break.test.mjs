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

test('Pip lands on both paws and follows the seed without rolling or moving the hip sockets', t => {
  const p = prone(t), box = new Box3(), centre = new Vector3(), gaze = new Vector3();
  const feet = p.body.children.filter(o => o.position.y === -.56);
  const arms = p.body.children.filter(o => Math.abs(o.position.x) === .58);
  assert.equal(feet.length, 2);
  assert.equal(arms.length, 2);
  const joints = feet.map(f => f.position.clone()), sockets = arms.map(a => a.position.clone());
  const low = limb => box.setFromObject(limb, true).min.y - R;
  function sample(impactTime, tilt) {
    Object.assign(p.gear, { landing: 1, pitch: 1.26, alt: .23, impactTime, gazePitch: tilt - 1.26 });
    p.update(1 / 60, idle);
    p.root.updateMatrixWorld(true);
    assert.ok(Math.abs(p.body.rotation.z) + Math.abs(p.body.rotation.y) < .001);
    for (const [k, foot] of feet.entries()) {
      assert.ok(foot.position.equals(joints[k]));
      assert.ok(Math.abs(foot.rotation.x) <= .84 && Math.abs(foot.rotation.z) < .001);
    }
    assert.ok(Math.abs(low(feet[0]) - low(feet[1])) < .001);
    assert.ok(Math.abs(low(arms[0]) - low(arms[1])) < .001);
    assert.ok(low(arms[0]) >= .095 && low(arms[0]) < .136, 'palms bear weight on the soil or its lip');
    return p.body.getWorldPosition(centre).y - R;
  }

  const contact = sample(0, .4);
  const squash = sample(.09, .4);
  assert.ok(squash < contact - .015 && p.body.scale.z < .96);
  assert.ok(p.body.getWorldDirection(gaze).y < -.88, 'belly down on impact');
  assert.ok(sample(.45, .4) > contact + .04, 'press up to see the seed');
  for (let i = 0; i <= 16; i++) {
    const tilt = .45 - .05 * i;
    sample(1, tilt);
    p.body.getWorldDirection(gaze);
    assert.ok(Math.abs(Math.atan2(-gaze.y, gaze.z) - .26 - tilt) < .001);
    assert.deepEqual(p.body.scale.toArray(), [1, 1, 1]);
    assert.ok(Math.abs(low(feet[0])) < .013, 'feet settle on the snow');
    if (tilt >= .2) assert.ok(Math.abs(low(arms[0]) - .13) < .005);
  }
  p.update(1 / 60, idle);
  assert.ok(Math.abs(p.body.rotation.x) < .001 && Math.abs(p.body.rotation.z) < .001);
  arms.forEach((a,k) => assert.ok(a.position.equals(sockets[k])));
});

test('both paws reach the grips on a tilted surface and relax when Pip lets go', t => {
  const p = prone(t), target = new Vector3(), grip = new Vector3();
  p.root.rotation.set(-.66, .42, -.37);
  for (let i = 0; i <= 30; i++) {
    const k = i / 30;
    p.gear.flag = 1;
    p.gear.flagLoad = k;
    p.gear.flagTo.set(.55, 1.31 - .61 * k, .43 - .095 * k);
    p.update(1 / 60, { ...idle, time: k });
    for (let arm = 0; arm < 2; arm++) {
      target.copy(p.gear.flagTo);
      if (arm) target.x *= -1;
      p.root.localToWorld(target);
      assert.ok(p.palm(arm, grip).distanceTo(target) < .001);
    }
  }
  p.update(1 / 60, idle);
  assert.equal(p.gear.flagLoad, 0);
  for (let i = 0; i < 2; i++) assert.ok(p.root.worldToLocal(p.palm(i, grip)).y < .75);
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
