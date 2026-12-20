import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import '../src/materials.js';
import { createBloom, SPROUT_HEIGHT, SPROUT_RADIUS } from '../src/finale-effects.js';

test('The seed germinates before the beam, opens two leaves above the grove and stays rooted', t => {
  const previous = globalThis.document;
  t.after(() => { globalThis.document = previous; });
  const ctx = new Proxy({}, { get: () => () => ({ addColorStop() {} }) });
  globalThis.document = { createElement: () => ({ getContext: () => ctx }) };
  const { root, update } = createBloom(), [plant, sparks] = root.children;
  const [stem, left, right] = plant.children;
  const height = () => new THREE.Box3().setFromObject(plant, true).max.y;
  update(-.1, 0);
  assert.ok(!plant.visible);
  update(.65, 0);
  assert.ok(plant.visible && height() > .3 && height() < 1);
  update(2, 0);
  assert.ok(height() < 1.5);
  update(3.6, .5);
  assert.ok(height() > 14.2 && height() < 25 && sparks.visible);
  update(5.8, 1);
  assert.ok(height() >= SPROUT_HEIGHT - 1 && height() < SPROUT_HEIGHT + 1);
  assert.ok(left.geometry === right.geometry && left.material.map === left.material.emissiveMap);
  const tip = leaf => leaf.localToWorld(new THREE.Vector3(1, .13, -.16));
  assert.ok(tip(left).distanceTo(tip(right)) > 26);
  update(35, 1);
  assert.ok(root.visible && !sparks.visible && height() > 40);
  const v = new THREE.Vector3(), p = stem.geometry.attributes.position;
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).applyMatrix4(stem.matrixWorld);
    if (v.y < 1.4) assert.ok(Math.hypot(v.x, v.z) <= SPROUT_RADIUS);
  }
  // The local fog adjustment must keep the game's orbital fog curve.
  const original = THREE.ShaderChunk.fog_fragment;
  for (const mesh of [stem, left, right]) {
    const shader = { fragmentShader: THREE.ShaderLib.standard.fragmentShader };
    mesh.material.onBeforeCompile(shader);
    assert.match(shader.fragmentShader, /\.45 \* length\(vFogView\)/);
    assert.match(shader.fragmentShader, /float altitude/);
  }
  assert.equal(THREE.ShaderChunk.fog_fragment, original);
});
