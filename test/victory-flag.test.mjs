import test from 'node:test';
import assert from 'node:assert/strict';
import { Box3, Group, Matrix4, Vector3 } from 'three';
import { createPip } from '../src/pip.js';
import { createVictoryFlag, hoist, pull, TOP, WIDTH } from '../src/victory-flag.js';

test('Pip pulls with both paws, the sleeve clears the soil and the flag stays above the crown', t => {
  const before = { document: globalThis.document, Path2D: globalThis.Path2D };
  t.after(() => Object.assign(globalThis, before));
  const noop = () => {}, gradient = { addColorStop: noop };
  const ctx = new Proxy({
    measureText: () => ({ actualBoundingBoxLeft: 0, actualBoundingBoxRight: 0 }),
    createLinearGradient: () => gradient, createRadialGradient: () => gradient,
  }, { get: (o, key) => o[key] ?? noop });
  globalThis.document = { createElement: () => ({ getContext: () => ctx }) };
  globalThis.Path2D = class {};

  const pip = createPip(), plant = new Group(), flag = createVictoryFlag(pip, plant);
  const cloth = flag.root.getObjectByName('Injective silk');
  const cable = flag.root.children.find(o => o.isInstancedMesh);
  const { position, normal, uv } = cloth.geometry.attributes;
  const bounds = new Box3(), hand = new Vector3(), handle = new Matrix4(), centre = new Vector3();
  pip.root.scale.setScalar(.74);
  pip.root.position.set(0, 0, 1.6);
  pip.root.rotation.y = Math.PI;
  let motion = 0, last, strokes = 0;
  for (let frame = -5; frame <= 405; frame++) {
    const time = frame / 30;
    const effort = pull(time);
    assert.ok(Math.abs(effort - pull(time - 1/30)) < .12);
    if (effort >= .95 && pull(time - 1/30) < .95) strokes++;
    flag.pose(time);
    pip.update(1 / 30, { time, speed: 0, turn: 0, airborne: false, beat: .5 });
    flag.place();
    flag.root.updateMatrixWorld(true);
    bounds.setFromObject(cloth, true);
    assert.ok(bounds.min.y > .24, 'the hem stays off the soil');
    assert.ok(hoist(time) >= hoist(time - 1/30));
    assert.equal(cloth.position.y, hoist(time));
    if (time < 7) assert.ok(bounds.max.x - bounds.min.x < .7);
    if (time > .34 && time < 4.05) {
      for (let i = 0; i < 2; i++) {
        // A grip is the middle of the blue cylinder between two cuffs.
        cable.getMatrixAt(9 + 4 * i, handle);
        centre.setFromMatrixPosition(handle);
        assert.ok(pip.palm(i, hand).distanceTo(centre) < .002);
      }
    }
    if (time < 9.24) continue;
    assert.equal(hoist(time), TOP);
    assert.ok(bounds.min.y > 42 && bounds.max.x - bounds.min.x > WIDTH * .96);
    for (let i = 0; i < position.count; i++) {
      if (uv.getX(i) === 0) assert.ok(Math.abs(position.getZ(i)) < 1e-6);
      assert.ok(normal.getZ(i) > .4);
    }
    const fly = position.getZ(position.count - 1);
    if (last !== undefined) motion += Math.abs(fly - last);
    last = fly;
  }
  assert.equal(strokes, 4);
  assert.ok(motion > .4);
  plant.position.set(-18, 36, 177);
  plant.rotation.set(.9, 1.3, 2.1);
  flag.place();
  assert.ok(plant.position.equals(flag.root.position));
  assert.ok(plant.quaternion.angleTo(flag.root.quaternion) < 1e-6);
  flag.release();
  assert.equal(pip.gear.flag, 0);
  assert.ok(flag.root.visible);
  flag.breeze(.1, pip.root.position);
  assert.equal(position.getZ(position.count - 1), last);
  flag.breeze(.1, plant.position);
  assert.notEqual(position.getZ(position.count - 1), last);
});
