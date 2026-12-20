import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { batchCrowd, streamlineSkin } from '../src/crowd.js';

test('instanced hands keep their world transforms, shadow layer and animated digs', () => {
  const scene = new T.Scene(), camera = new T.PerspectiveCamera();
  const shape = new T.BoxGeometry(), soil = new T.BoxGeometry(), mat = new T.MeshStandardMaterial();
  const pool = Array.from({length: 5}, (_, i) => {
    const root = new T.Group(), sword = new T.Mesh(shape, mat), pit = new T.Mesh(soil, mat);
    sword.castShadow = true;
    sword.position.x = i + 1;
    root.add(sword);
    root.position.z = -7;
    const man = {root, sword, pistol:{visible:false}};
    scene.add(root, pit);
    return {mode:'run', man, zombie:man, pit, pitReady:i !== 0};
  });
  batchCrowd(scene, camera, { intersectsObject: () => true }, pool, 1);
  for (let frame = 0; frame < 2; frame++) {
    for (const e of pool) e.man.root.position.y = frame;
    scene.updateMatrixWorld();
    scene.onBeforeRender(null, scene, camera, null);
    const batches = scene.children.filter(o => o.isInstancedMesh && o.visible);
    assert.equal(batches.length, 2);
    assert.equal(batches.find(o => o.geometry === soil).count, 4);
    assert.equal(pool[0].pit.layers.mask, 1);
    const weapons = batches.find(o => o.geometry === shape);
    assert.equal(weapons.count, 5);
    const m = new T.Matrix4();
    for (const [i,e] of pool.entries()) {
      weapons.getMatrixAt(i, m);
      assert.ok(m.equals(e.man.sword.matrixWorld));
      assert.equal(e.man.sword.layers.mask, 2);
    }
    scene.onAfterRender(null, scene, camera);
    assert.ok(pool.every(e => e.man.sword.layers.mask === 1 && e.pit.layers.mask === 1));
    assert.ok(batches.every(batch => !batch.visible));
  }
});

test('shared skin patch preserves character shader hooks and runs only once', () => {
  const mat = new T.MeshStandardMaterial();
  mat.onBeforeCompile = shader => { shader.uniforms.decorated = true; };
  streamlineSkin(mat); streamlineSkin(mat);
  const shader = { vertexShader: T.ShaderLib.standard.vertexShader, uniforms:{} };
  mat.onBeforeCompile(shader);
  assert.ok(shader.uniforms.decorated);
  assert.equal(shader.vertexShader.split('mat4 bodySkin').length, 2);
  assert.doesNotMatch(shader.vertexShader, /#include <(skinbase|skinnormal|skinning)_vertex>/);
});
