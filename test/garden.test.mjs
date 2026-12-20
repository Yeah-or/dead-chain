import test from 'node:test';
import assert from 'node:assert/strict';
import { Scene } from 'three';
import { clues } from '../src/route.js';
import { R, height } from '../src/sphere.js';
import { location, PARKS, LOCATIONS } from '../src/locations.js';
import { GREENHOUSE, PLANTS, createCollection } from '../src/garden.js';
import { greenhouse } from '../src/sites/greenhouse.js';

function memory(value) {
  return { getItem: () => value, setItem: (_, data) => { value = data; } };
}

test('SEED pays each proof once across retries, resets courses and persists purchases', () => {
  const storage = memory();
  const book = createCollection(storage), id = PLANTS[0].id;
  assert.equal(book.plant(id), false);
  assert.equal(book.reward('unknown'), false);
  assert.equal(book.reward('zen'), true);
  assert.equal(book.reward('zen'), false);
  assert.equal(book.rewardActivity('zen'), true);
  assert.equal(book.rewardActivity('zen'), false);
  book.retry();
  assert.equal(book.reward('zen'), false);
  assert.equal(book.rewardActivity('zen'), true);
  assert.equal(book.balance, 5);
  assert.equal(book.plant('unknown'), false);
  assert.equal(book.plant(id), true);
  assert.equal(book.plant(id), false);
  assert.equal(book.balance, 2);
  const next = createCollection(storage);
  assert.equal(next.count, 1);
  assert.ok(next.has(id));
  assert.equal(next.balance, 2);
  assert.equal(next.reward('zen'), true);
});

test('Damaged or unavailable storage cannot create invalid balances or lose a live purchase', () => {
  for (const bad of ['{', 'null', '{"balance": -3, "plants": ["unknown"]}', '{"balance":"20","plants":2}']) {
    const book = createCollection(memory(bad));
    assert.equal(book.count, 0); assert.equal(book.balance, 0);
  }
  const blocked = () => { throw new Error('Storage blocked'); };
  for (const storage of [null, { getItem: blocked }, { getItem: () => null, setItem: blocked }]) {
    const book = createCollection(storage);
    book.reward('lounge');
    assert.ok(book.plant(PLANTS[0].id));
    book.retry(); book.refresh();
    assert.ok(book.has(PLANTS[0].id));
    assert.equal(book.persistent, false);
    assert.equal(book.balance, 0);
  }
});

test('The greenhouse leaves the finale clear, shelters a passable route and batches all visible plants', t => {
  const { dir, radius } = GREENHOUSE;
  const grove = location('sprout');
  const distance = dir.angleTo(grove.dir) * R;
  assert.ok(distance < grove.radius && distance - radius >= 13);
  for (const other of [...PARKS, ...LOCATIONS]) {
    if (other !== grove) assert.ok(dir.angleTo(other.dir) * R - radius - other.radius > 12);
  }
  const original = globalThis.document;
  t.after(() => {
    if (original) globalThis.document = original; else delete globalThis.document;
  });
  const ctx = new Proxy({
    getImageData: (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }),
  }, { get: (target, key) => target[key] ?? (() => {}) });
  globalThis.document = { createElement: () => ({ getContext: () => ctx }) };
  const book = createCollection(null);
  const { site, group } = greenhouse(new Scene(), {}, { lanterns: [] }, book);
  for (let z = -7; z <= 7; z += .25) {
    assert.equal(height(site.at(0, z)), 0);
    assert.equal(site.clear({ x: 0, z }, 0, .47, .45, 1.4, true), null);
    assert.ok(site.ceiling(0, z, 0) > 3);
  }
  assert.ok(site.clear({ x: 0, z: -3.95 }, 0, .47, .45, 1.4, false));
  assert.ok(group.children.length <= 7);
  // Static meshes also use indices. Only the canopy changes its draw range.
  const canopies = group.children.filter(m => m.geometry.index && Number.isFinite(m.geometry.drawRange.count));
  assert.equal(canopies.length, 1);
  const [canopy] = canopies;
  const vertices = canopy.geometry.attributes.position.count;
  assert.ok(vertices < 65536);
  const index = canopy.geometry.index;
  let count = canopy.geometry.drawRange.count;
  const flex = canopy.geometry.attributes.aFlex;
  assert.equal(flex.count, vertices);
  assert.ok(flex.array.slice(0, count).every(v => v === 0));
  assert.ok(flex.array.some(v => v > 0));
  site.previewPlants(true);
  assert.equal(canopy.geometry.drawRange.count, vertices);
  assert.equal(book.count, 0);
  assert.equal(book.balance, 0);
  site.previewPlants(false);
  assert.equal(canopy.geometry.drawRange.count, count);
  for (const id of Object.keys(clues)) book.reward(id);
  for (const p of PLANTS) {
    assert.ok(book.plant(p.id));
    assert.equal(canopy.geometry.index, index);
    assert.ok(canopy.geometry.drawRange.count > count);
    count = canopy.geometry.drawRange.count;
    const balance = book.balance, plants = book.count;
    site.previewPlants(true);
    assert.equal(canopy.geometry.drawRange.count, vertices);
    site.previewPlants(false);
    assert.equal(canopy.geometry.drawRange.count, count);
    assert.equal(book.balance, balance);
    assert.equal(book.count, plants);
  }
  assert.equal(count, vertices);
  assert.ok(index.array.every((value, i) => value === i));
  for (const m of group.children) {
    assert.ok(m.geometry.attributes.position.array.every(Number.isFinite));
    assert.ok(m.geometry.attributes.normal.array.every(Number.isFinite));
  }
});
