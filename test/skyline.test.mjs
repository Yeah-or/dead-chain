import test from 'node:test';
import assert from 'node:assert/strict';
import { PlaneGeometry } from 'three';
import { farTree, horizonGround } from '../src/skyline.js';
import { deadTree } from '../src/shapes.js';
import { sproutGeometry, witheredGeometry } from '../src/leaf.js';
import { rng } from '../src/sphere.js';

test('Orbital ground keeps matching patch edges and shares a single index buffer', () => {
  const a = new PlaneGeometry(30, 30, 25, 25), b = a.clone().translate(30, 0, 0);
  const g = horizonGround([{ geometry: a }, { geometry: b }]);
  const p = g.attributes.position;
  const n = Math.sqrt(p.count / 2);
  assert.ok(Number.isInteger(n) && n < 14);
  assert.equal(g.index.count, 12 * (n - 1) ** 2);
  for (let y = 0; y < n; y++) {
    const i = y * n + n - 1, j = n * n + y * n;
    assert.equal(p.getX(i), p.getX(j));
    assert.equal(p.getY(i), p.getY(j));
  }
  for (const i of g.index.array) assert.ok(i < p.count);
});

test('Distant foliage keeps seeded transforms, valid normals and fewer triangles', () => {
  for (const build of [sproutGeometry, witheredGeometry]) {
    const randomA = rng(382), randomB = rng(382);
    const full = build(randomA, 1), far = build(randomB, -1);
    assert.equal(randomA(), randomB());
    assert.ok(far.index.count < full.index.count / 8);
    for (const a of Object.values(far.attributes)) assert.ok(a.array.every(Number.isFinite));
  }
  const tree = deadTree(rng(8));
  for (const spring of [true, false]) {
    const model = farTree(tree, spring);
    assert.ok(model.attributes.position.count < tree.attributes.position.count / 5);
    assert.ok(model.attributes.normal.array.every(Number.isFinite));
  }
});
