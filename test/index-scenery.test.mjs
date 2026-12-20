import test from 'node:test';
import assert from 'node:assert/strict';
import { BoxGeometry, BufferAttribute, SphereGeometry } from 'three';
import { indexScenery } from '../src/index-scenery.js';

test('static prop vertices round-trip bit for bit across colour, normal and UV seams', () => {
  for (const shape of [new BoxGeometry(1, 1, 1, 3, 3, 3), new SphereGeometry(1, 25, 24)]) {
    const g = shape.toNonIndexed(), n = g.attributes.position.count;
    const color = new BufferAttribute(new Uint8Array(n * 3), 3, true);
    color.array[0] = 1;
    g.setAttribute('color', color);
    const start = g.clone();
    indexScenery(g);
    assert.equal(g.index.count, n);
    assert.ok(g.attributes.position.count < n * .65);
    for (const [name, a] of Object.entries(g.toNonIndexed().attributes)) {
      const before = start.attributes[name];
      assert.equal(a.normalized, before.normalized);
      assert.deepEqual(a.array, before.array);
    }
    const first = g.index;
    indexScenery(g);
    assert.equal(g.index, first);
  }
});

test('large batches do not wrap at the WebGL primitive restart index', () => {
  const g = new SphereGeometry(1, 268, 256).toNonIndexed();
  const n = g.attributes.position.count;
  indexScenery(g);
  assert.ok(g.attributes.position.count > 65535);
  assert.equal(g.index.count, n);
  assert.ok(g.index.array instanceof Uint32Array);
  assert.ok(g.index.array.some(x => x > 65535));
});
