import test from 'node:test';
import assert from 'node:assert/strict';
import { Matrix4, PerspectiveCamera, Scene, Vector3 } from 'three';
import { CANARY_REACH, createBirds, makePerch } from '../src/birds.js';
import { rng } from '../src/sphere.js';

function setup() {
  const scene = new Scene(), camera = new PerspectiveCamera(90, 1, .1, 150);
  const pip = new Vector3(0, 140, 0);
  camera.position.copy(pip);
  const spot = { at: new Vector3(), along: new Vector3(1,0,0) };
  const perches = [3,-3,15,-15,30,-30].map(z =>
    makePerch(new Matrix4().makeTranslation(0, 140, z), spot));
  const seats = perches.map(perch => ({ perch, halfDead:false }));
  const flock = createBirds(scene, perches, seats, rng(34), { play() {} });
  const meshes = scene.children.filter(m => m.geometry.getAttribute('aState'));
  function frame(yaw) {
    camera.rotation.y = yaw;
    camera.updateMatrixWorld();
    flock.prepare(camera);
    return meshes.filter(m => m.visible).map(m => {
      const zs = Array.from({ length:m.count }, (_, i) => Math.round(m.instanceMatrix.array[16*i+14]));
      for (let i = 0; i < m.count; i++) {
        const b = flock.birds.find(bird => bird.pos.z === zs[i]);
        assert.equal(m.geometry.attributes.aState.getZ(i), Math.fround(b.yaw));
      }
      return zs;
    });
  }
  return { frame, meshes, flock, pip };
}

test('turning the camera restores off-screen birds and matching poses while retaining both near casters', () => {
  const { frame, meshes, flock, pip } = setup();
  flock.update(.01, pip);
  assert.deepEqual(frame(0), [[3,-3],[-15],[-30]]);
  assert.ok(meshes[0].castShadow);
  assert.deepEqual(frame(Math.PI), [[3,-3],[15],[30]]);
  assert.deepEqual(frame(0), [[3,-3],[-15],[-30]]);
  flock.update(.02, pip, false, true);
  assert.deepEqual(frame(0), []);
});

test('the camera bound covers every shader pose of both indexed canary models at every tier', () => {
  const { meshes } = setup();
  assert.equal(meshes.length, 6);
  const p = new Vector3(), joint = new Vector3();
  for (const { geometry } of meshes) {
    assert.ok(geometry.index);
    const { position, aPart } = geometry.attributes;
    for (let i = 0; i < position.count; i++) {
      p.fromBufferAttribute(position, i);
      const part = aPart.getX(i);
      // Rotation about a joint preserves distance to it. Folding a wing
      // toward the joint can only reduce that distance.
      if (part === 1) joint.set(0,.7,.1);
      else if (part === 2 || part === 3) joint.set(part === 2 ? -.2 : .2,.58,.06);
      else if (part === 4 || part === 5) joint.set(part === 4 ? -.15 : .15,.6,.05);
      else joint.set(0,0,0);
      if (part === 6) p.x *= 3.2;
      const r = joint.length() + p.distanceTo(joint) + (part === 7 ? .23 : 0);
      assert.ok(r < CANARY_REACH);
    }
  }
});
