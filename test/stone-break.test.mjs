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

test('prone gaze lifts the face without tipping the feet into the ground or sticking in a subsequent pose', t => {
  const p = prone(t), box = new Box3();
  for (let i = 0; i <= 12; i++) {
    p.gear.gazePitch = -.1 * i;
    p.update(1 / 60, idle);
    p.root.updateMatrixWorld(true);
    const gaze = p.body.getWorldDirection(new Vector3());
    assert.ok(Math.abs(gaze.y + Math.sin(1.26 - .1 * i)) < .001);
    assert.ok(box.setFromObject(p.body, true).min.y >= R - .01);
  }
  p.update(1 / 60, idle);
  assert.ok(Math.abs(p.body.rotation.x) < .001);
});

test('the pack splits along its glowing cracks, releases the rope and stays gone on the walk home', t => {
  const p = prone(t);
  const debris = () => p.root.getObjectByName('Shattered headstone');
  const ropes = p.body.children.filter(o => o.children.length === 1 && o.children[0].material?.color.getHex() === 0xd3a464);
  assert.equal(ropes.length, 2);
  let warmed;
  p.warmFracture(() => { warmed = debris(); });
  assert.ok(warmed && !debris());
  p.fracture(-.2);
  assert.ok(!debris() && p.tomb.visible);
  p.gear.gazePitch = -.6;
  p.update(1 / 60, idle);
  p.fracture(.14);
  assert.equal(debris(), warmed);
  const [cracks, granite, ink] = warmed.children;
  const short = cracks.geometry.drawRange.count;
  p.fracture(.51);
  assert.ok(short > 0 && cracks.geometry.drawRange.count > short && p.tomb.visible && !granite.visible);
  p.fracture(.54);
  assert.ok(!p.tomb.visible && granite.visible && ink.visible && !ropes[0].visible && ropes[1].visible);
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
  assert.ok(!p.tomb.visible && !debris() && !ropes[0].visible && ropes[1].visible);
});
