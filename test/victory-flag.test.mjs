import test from 'node:test';
import assert from 'node:assert/strict';
import { Box3, Vector3 } from 'three';
import { createPip } from '../src/pip.js';
import { createVictoryFlag } from '../src/victory-flag.js';

test('Pip keeps the staff in his palm as the banner lifts, unrolls and catches the wind', t => {
  const before = { document: globalThis.document, Path2D: globalThis.Path2D };
  t.after(() => Object.assign(globalThis, before));
  const noop = () => {}, gradient = { addColorStop: noop };
  const ctx = new Proxy({
    measureText: () => ({ actualBoundingBoxLeft: 0, actualBoundingBoxRight: 0 }),
    createLinearGradient: () => gradient, createRadialGradient: () => gradient,
  }, { get: (o, key) => o[key] ?? noop });
  globalThis.document = { createElement: () => ({ getContext: () => ctx }) };
  globalThis.Path2D = class {};

  const pip = createPip(), flag = createVictoryFlag(pip), hand = new Vector3();
  pip.root.scale.setScalar(.74);
  const cloth = flag.root.getObjectByName('Injective silk');
  const { position, normal, uv } = cloth.geometry.attributes;
  const bounds = new Box3();
  let rolled, raised, motion = 0, last;
  for (let frame = -5; frame <= 165; frame++) {
    const time = frame / 30;
    flag.pose(time);
    pip.update(1 / 30, { time, speed: 0, turn: 0, airborne: false, beat: .5 });
    flag.place();
    if (time <= 0) assert.equal(flag.root.visible, false);
    if (!flag.root.visible) continue;
    assert.ok(pip.palm(0, hand).distanceTo(flag.root.position) < 1e-6);
    flag.root.updateMatrixWorld(true);
    bounds.setFromObject(cloth, true);
    assert.ok(bounds.min.x > .46 && bounds.max.x < 2.48);
    assert.ok(bounds.min.y > .46 && bounds.max.y < 2.58);
    assert.ok(bounds.max.z < .55 && bounds.min.z > -.14);
    if (frame === 24) rolled = bounds.max.x;
    if (time < 2.3) continue;
    raised = bounds.max.x;
    // The sleeve remains pinned while the far hem continues to move.
    for (let i = 0; i < position.count; i++) {
      if (uv.getX(i) === 0) assert.ok(Math.abs(position.getZ(i)) < 1e-6);
      assert.ok(normal.getZ(i) > .4);
    }
    const fly = position.getZ(position.count - 1);
    if (last !== undefined) motion += Math.abs(fly - last);
    last = fly;
  }
  assert.ok(rolled < 1.5 && raised > 2 && motion > .4);
  // A different approach on the globe changes all three world axes.
  pip.root.position.set(-18, 36, 177);
  pip.root.rotation.set(.9, 1.3, 2.1);
  flag.place();
  assert.ok(pip.palm(0, hand).distanceTo(flag.root.position) < 1e-6);
  assert.ok(pip.root.quaternion.angleTo(flag.root.quaternion) < 1e-6);
  flag.hide();
  assert.equal(flag.root.visible, false);
  assert.equal(pip.gear.flag, 0);
});
