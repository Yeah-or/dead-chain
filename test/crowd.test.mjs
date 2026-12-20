import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { batchCrowd, crowdDepth, packInfluences, prepareSkin, streamlineSkin } from '../src/crowd.js';

test('joint compaction only removes zeros and preserves exact 16-bit weights', () => {
  const g = new T.BufferGeometry();
  const i = new T.Uint8BufferAttribute([5,4,3,2, 8,7,6,5, 1,2,3,4], 4);
  const w = new T.Uint16BufferAttribute([0,0,0,65535, 0,32768,0,32767, 65532,1,1,1], 4, true);
  g.setAttribute('skinIndex', i); g.setAttribute('skinWeight', w);
  packInfluences(g);
  assert.deepEqual([...w.array], [65535,0,0,0, 32768,32767,0,0, 65532,1,1,1]);
  assert.equal(i.getX(0), 2);
  assert.deepEqual([...i.array.slice(4,6)], [7,5]);
  assert.deepEqual([...i.array.slice(8)], [1,2,3,4]);
});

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
  const depth = { vertexShader: T.ShaderLib.depth.vertexShader, uniforms: {} };
  crowdDepth().onBeforeCompile(depth);
  for (const s of [shader, depth]) {
    assert.equal(s.vertexShader.split('mat3x4 bodySkin').length, 2);
    assert.doesNotMatch(s.vertexShader, /#include <(skinbase|skinnormal|skinning|skinning_pars)_vertex>/);
    assert.match(s.vertexShader, /vec4\(transformed, 1\.\) \* bodySkin/);
  }
});

test('packed full-precision rows match Three skinning for points and normals', () => {
  const scene = new T.Scene(), root = new T.Group(), rig = new T.Group();
  const joints = Array.from({ length: 4 }, () => new T.Bone());
  joints.forEach((joint, i) => {
    if (i) joints[i - 1].add(joint);
    joint.position.set(.2 * i, .6, .15);
    joint.scale.setScalar(i === 1 ? 1.18 : 1);
  });
  joints[0].updateMatrixWorld();
  const body = new T.SkinnedMesh(new T.BoxGeometry(), new T.MeshStandardMaterial());
  body.bind(new T.Skeleton(joints), new T.Matrix4());
  const shadow = new T.SkinnedMesh(body.geometry, body.material);
  shadow.bind(body.skeleton, body.bindMatrix);
  body.add(shadow);
  rig.add(joints[0]); root.add(rig, body); scene.add(root);
  rig.visible = false; rig.scale.setScalar(3.8);
  root.position.set(50, 170, -43);
  prepareSkin(body, crowdDepth());
  const s = body.skeleton, weights = [.58, .2, .2, .02];
  assert.deepEqual([s.boneTexture.image.width, s.boneTexture.image.height], [3, joints.length]);
  for (let t = 0; t < 5; t++) {
    root.rotation.set(.4 * t, -.56 * t, .2 * t);
    joints.forEach((joint, i) => joint.rotation.set(.2 * t, .11 * i, -.3 * i));
    joints[3].scale.setScalar(t % 2 ? .0001 : 1);
    scene.updateMatrixWorld();
    s.update();
    const rows = s.boneTexture.image.data;
    for (const target of [body, shadow]) for (const w of [0, 1]) {
      const p = new T.Vector4(.42, .98, .37, w);
      const reference = new T.Vector4(0, 0, 0, 0), result = new T.Vector3();
      for (const [i, joint] of joints.entries()) {
        reference.addScaledVector(p.clone().applyMatrix4(target.bindMatrix)
          .applyMatrix4(s.boneInverses[i]).applyMatrix4(joint.matrixWorld), weights[i]);
        for (let j = 0; j < 3; j++) {
          const row = new T.Vector4().fromArray(rows, i * 12 + j * 4);
          result.setComponent(j, result.getComponent(j) + weights[i] * row.dot(p));
        }
      }
      reference.applyMatrix4(target.bindMatrixInverse);
      assert.ok(result.distanceTo(reference) < 1e-6);
    }
  }
});

test('uniform pose belongs to the rig across costume and shadow changes, programs stay shared', () => {
  const cloak = new T.MeshStandardMaterial(), enamel = new T.MeshStandardMaterial();
  cloak.onBeforeCompile = s => { s.uniforms.costume = { value: 1 }; };
  enamel.defines.VOXEL_ENAMEL = 1;
  const depth = crowdDepth();
  function rig(num) {
    const body = new T.SkinnedMesh(new T.BoxGeometry(), cloak);
    body.bind(new T.Skeleton(Array.from({ length: num }, () => new T.Bone())), new T.Matrix4());
    prepareSkin(body, depth, enamel);
    return body;
  }
  const a = rig(25), b = rig(25), beast = rig(22);
  assert.equal(a.material.customProgramCacheKey(), b.material.customProgramCacheKey());
  assert.notEqual(a.material.customProgramCacheKey(), beast.material.customProgramCacheKey());
  assert.notEqual(a.material, b.material);
  assert.notEqual(a.customDepthMaterial, b.customDepthMaterial);
  assert.notEqual(a.skeleton.boneTexture.image.data, b.skeleton.boneTexture.image.data);
  for (const body of [a, b, beast]) {
    const { skeleton, outfit, customDepthMaterial } = body;
    const rows = skeleton.boneTexture.image.data;
    assert.equal(outfit.enamel.defines.VOXEL_ENAMEL, 1);
    for (const mat of [outfit.cloak, outfit.enamel, customDepthMaterial]) {
      const shader = { uniforms: {}, vertexShader: (mat.isMeshDepthMaterial ? T.ShaderLib.depth : T.ShaderLib.standard).vertexShader };
      mat.onBeforeCompile(shader);
      assert.equal(shader.uniforms.poseRows.value, rows);
      if (mat === outfit.cloak) assert.equal(shader.uniforms.costume.value, 1);
      assert.ok(shader.vertexShader.includes('vec4 poseRows[' + (skeleton.bones.length * 3) + ']'));
      assert.doesNotMatch(shader.vertexShader, /texelFetch|boneTexture/);
    }
    skeleton.bones.at(-1).position.x = 3.75;
    skeleton.bones.at(-1).updateMatrixWorld();
    skeleton.update();
    assert.equal(rows.at(-9), 3.75);
  }
});
