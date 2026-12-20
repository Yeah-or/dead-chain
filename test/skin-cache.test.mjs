import test from 'node:test';
import assert from 'node:assert/strict';
import { BufferAttribute, BufferGeometry } from 'three';
import { blockDepth } from '../src/skin-cache.js';
import { blockSkull } from '../src/blocks.js';
import { wardrobe } from '../src/zombie.js';
import { packInfluences } from '../src/crowd.js';

test('depth corners retain even one-bit differences in position, joints or weights', () => {
  const g = new BufferGeometry();
  const p = new Float32Array(18), joints = new Uint8Array(24), weights = new Uint16Array(24);
  p[3] = -0;
  joints[11] = 1;
  for (let i = 0; i < 6; i++) weights.set([16384,16384,16384,16383], 4*i);
  weights.set([16385,16383], 12);
  weights.set([16383,16384], 18);
  g.setAttribute('position', new BufferAttribute(p, 3));
  g.setAttribute('skinIndex', new BufferAttribute(joints, 4));
  g.setAttribute('skinWeight', new BufferAttribute(weights, 4, true));
  g.setIndex([0, 1, 2, 3, 4, 5]);
  const proxy = blockDepth(g);
  assert.deepEqual([...proxy.index.array], [0, 1, 2, 3, 4, 0]);
  assert.ok(Object.is(proxy.attributes.position.getX(1), -0));
});

test('block shadows preserve every triangle and skin sample at all three detail levels', () => {
  for (const g of wardrobe({ blockSkull }).blockSkull) {
    packInfluences(g);
    const start = g.toNonIndexed();
    const proxy = blockDepth(g);
    assert.ok(proxy.attributes.position.count < .26 * g.attributes.position.count);
    assert.ok(proxy.index.array instanceof Uint16Array);
    assert.equal(proxy.index.count, g.index.count);
    assert.ok(g.attributes.color && g.attributes.normal);
    assert.ok(!proxy.attributes.color && !proxy.attributes.normal);
    const expanded = proxy.toNonIndexed();
    for (const name of ['position', 'skinIndex', 'skinWeight']) {
      const before = start.attributes[name], after = expanded.attributes[name];
      assert.equal(before.itemSize, after.itemSize);
      assert.equal(before.normalized, after.normalized);
      assert.equal(before.array.constructor, after.array.constructor);
      assert.deepEqual(after.array, before.array);
    }
  }
});
