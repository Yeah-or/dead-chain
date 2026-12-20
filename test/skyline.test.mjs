import test from 'node:test';
import assert from 'node:assert/strict';
import { PlaneGeometry, Matrix4, MeshBasicMaterial, Vector3 } from 'three';
import { farTree, horizonGround, orbitalView, approachLimit, globeFov } from '../src/skyline.js';
import { deadTree } from '../src/shapes.js';
import { sproutGeometry, witheredGeometry } from '../src/leaf.js';
import { R, rng } from '../src/sphere.js';

test('Orbital ground keeps matching patch edges and shares a single index buffer', () => {
  const a = new PlaneGeometry(30, 30, 25, 25), b = a.clone().translate(30, 0, 0);
  const g = horizonGround([{ geometry: a }, { geometry: b }]);
  const p = g.attributes.position;
  assert.ok(p.count / 2 < 14 * 14);
  const seam = start => {
    const points = [];
    for (let i = start; i < start + p.count/2; i++) if (p.getX(i) === 15) points.push(p.getY(i));
    return points.sort((x,y) => x - y);
  };
  assert.deepEqual(seam(0), seam(p.count/2));
  assert.equal(seam(0).length, 26, 'every boundary vertex matches the full mesh');
  const indices = g.index.array;
  for (const i of indices) assert.ok(i < p.count);
  let area = 0;
  for (let i = 0; i < indices.length; i += 3) {
    const u = indices[i], v = indices[i+1], w = indices[i+2];
    const twice = (p.getX(v)-p.getX(u))*(p.getY(w)-p.getY(u)) - (p.getX(w)-p.getX(u))*(p.getY(v)-p.getY(u));
    assert.ok(twice < 0, 'no degenerate or reversed triangle');
    area -= .5 * twice;
  }
  assert.ok(Math.abs(area - 2 * 30 * 30) < 1e-5);
});

test('Terrain and foliage hand off together and restore without an empty frame', () => {
  const eye = new Vector3(0,0,1);
  const chunks = new Map([[7, { center: eye, group: { visible: true } }],
    [9, { center: eye, group: { visible: false } }]]);
  const geometry = new PlaneGeometry(30,30,25,25), material = new MeshBasicMaterial();
  const cells = new Map([[7, [new Matrix4().makeTranslation(5,0,0)]], [9, [new Matrix4().makeTranslation(9,0,0)]]]);
  const layer = orbitalView([{geometry},{geometry}], material, [{skyline: geometry, material, cells}], chunks);
  const [ground, trees] = layer.children, index = ground.geometry.index;
  const whole = index.array.slice();
  layer.sync(eye, 54);
  assert.equal(trees.count, 1);
  assert.equal(trees.instanceMatrix.array[12], 9);
  const visible = () => index.array.slice(0, ground.geometry.drawRange.count);
  assert.equal(ground.geometry.drawRange.start, 0);
  assert.deepEqual(visible(), whole.slice(index.count/2));
  const both = () => assert.deepEqual(visible().sort(), whole.slice().sort());
  const revision = index.version;
  layer.sync(eye,54);
  assert.equal(index.version, revision);
  chunks.get(7).group.visible = false;
  layer.sync(eye, 280);
  assert.equal(trees.count, 2); both();
  layer.sync(eye.clone().negate(), 280);
  assert.equal(trees.count, 0); assert.equal(visible().length, 0);
  layer.sync(eye, 400);
  assert.equal(trees.count, 2); both();
});

test('The orbital disc fits landscape and narrow phones while near coverage contracts smoothly', () => {
  for (const aspect of [16/9, 1, 9/16, 390/844, .32]) {
    const distance = R + 468;
    const fov = globeFov(distance, aspect);
    const half = Math.tan(Math.PI * fov / 360) * Math.min(1, aspect);
    assert.ok(Math.sin(Math.atan(half)) * distance > R + 27);
  }
  for (let h = 40; h < 105; h++) assert.ok(approachLimit(h + 1) > approachLimit(h));
  assert.equal(approachLimit(105), 1);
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

test('orbital camera changes keep every visible patch intact and upload only changed foliage', () => {
  const eye = new Vector3(0,0,1), geometry = new PlaneGeometry(30,30,25,25), material = new MeshBasicMaterial();
  const count = 96, rand = rng(731);
  const patches = Array.from({length: count}, () => ({ geometry }));
  const chunks = new Map(patches.map((_,i) => [i, { center:eye, group:{ visible:false } }]));
  const cells = new Map(patches.map((_,i) => [i, [new Matrix4().makeTranslation(i, 0, 0)]]));
  const layer = orbitalView(patches, material, [{skyline: geometry, material, cells}], chunks);
  const [ground, trees] = layer.children, index = ground.geometry.index;
  const full = index.array.slice(), stride = index.count / count, points = ground.geometry.attributes.position.count / count;
  chunks.get(count-1).group.visible = true;
  layer.sync(eye,54);
  assert.equal(trees.count, count-1);
  assert.equal(trees.instanceMatrix.version, 0, 'truncating only the tail should not write a matrix');
  assert.equal(index.version, 0);
  chunks.get(count-1).group.visible = false;
  layer.sync(eye,54);
  assert.deepEqual(trees.instanceMatrix.updateRanges, [{start:(count-1)*16, count:16}]);
  for (let frame = 0; frame < 65; frame++) {
    index.clearUpdateRanges(); trees.instanceMatrix.clearUpdateRanges();
    for (let n = 0; n < 12; n++) {
      const cell = chunks.get(Math.floor(rand()*count));
      cell.group.visible = !cell.group.visible;
    }
    layer.sync(eye, 54);
    const expected = [...chunks.keys()].filter(i => !chunks.get(i).group.visible);
    assert.equal(ground.geometry.drawRange.count, expected.length * stride);
    assert.equal(trees.count, expected.length);
    const found = new Set();
    for (let slot = 0; slot < expected.length; slot++) {
      assert.equal(trees.instanceMatrix.array[slot*16+12], expected[slot]);
      const start = slot * stride;
      const cell = Math.floor(index.array[start] / points);
      assert.deepEqual(index.array.subarray(start,start+stride), full.subarray(cell*stride,(cell+1)*stride));
      found.add(cell);
    }
    assert.deepEqual(found, new Set(expected));
  }
});
