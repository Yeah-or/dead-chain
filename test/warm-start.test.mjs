import assert from 'node:assert/strict';
import test from 'node:test';
import { BoxGeometry, Group, Mesh, MeshDepthMaterial, MeshStandardMaterial, Scene, DoubleSide } from 'three';
import { createPipeline, settleUploads } from '../src/render.js';

test('shader gathering includes hidden, multi-material and custom shadow variants only once', () => {
  const lit = [], depth = [];
  const pipeline = createPipeline({
    getContext: () => ({ getExtension: () => true, getInternalformatParameter: () => [4] }),
    setRenderTarget() {},
    compile(queue) {
      queue.traverse(o => {
        if (o.material.isMeshDepthMaterial) depth.push([o.material.side, o.material.alphaTest]);
        else lit.push(o);
      });
    },
  });
  const scene = new Scene(), hidden = new Group();
  scene.add(hidden);
  hidden.visible = false;
  const mesh = new BoxGeometry(), a = new MeshStandardMaterial();
  const b = new MeshStandardMaterial({ side: DoubleSide, alphaToCoverage: true });
  const custom = new MeshDepthMaterial();
  for (let i = 0; i < 20; i++) {
    const o = new Mesh(mesh, i % 2 ? [a, b] : a);
    o.castShadow = true;
    if (i === 0) o.customDepthMaterial = custom;
    hidden.add(o);
  }
  const order = pipeline.order();
  order.gather(scene, {});
  order.gather(scene, {});
  assert.equal(lit.length, 2);
  assert.equal(depth.length, 3);
  assert.deepEqual(depth[2], [DoubleSide, .5]);
  assert.equal(hidden.visible, false);
  assert.equal(hidden.children[0].material, a);
  assert.equal(hidden.children[0].customDepthMaterial, custom);
});

test('GPU upload fence yields without blocking and always releases the sync object', async () => {
  const fence = {};
  let frames = 0, deletes = 0, flushes = 0;
  const gl = {
    TIMEOUT_EXPIRED: 1, CONDITION_SATISFIED: 2, SYNC_GPU_COMMANDS_COMPLETE: 3,
    fenceSync(condition, flags) { assert.equal(condition, 3); assert.equal(flags, 0); return fence; },
    flush() { flushes++; },
    clientWaitSync(handle, flags, timeout) {
      assert.equal(handle, fence); assert.equal(flags, 0); assert.equal(timeout, 0);
      return frames < 2 ? this.TIMEOUT_EXPIRED : this.CONDITION_SATISFIED;
    },
    deleteSync(handle) { assert.equal(handle, fence); deletes++; },
  };
  await settleUploads(gl, () => { frames++; });
  assert.deepEqual([frames, deletes, flushes], [2, 1, 1]);
  await settleUploads(gl, () => assert.fail('ready immediately'));
  await settleUploads({ ...gl, isContextLost: () => true }, () => assert.fail('context lost'));
  await settleUploads({}, () => assert.fail('no fences'));
  await settleUploads({ ...gl, fenceSync: () => null }, () => assert.fail('no handle'));
  assert.equal(deletes, 3);
  let polls = 0;
  await settleUploads({ ...gl, clientWaitSync: () => gl.TIMEOUT_EXPIRED }, () => { polls++; });
  assert.ok(polls > 0 && polls <= 90);
  assert.equal(deletes, 4);
});
