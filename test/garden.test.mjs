import test from 'node:test';
import assert from 'node:assert/strict';
import { Scene } from 'three';
import { clues } from '../src/route.js';
import { R, height } from '../src/sphere.js';
import { location, PARKS, LOCATIONS } from '../src/locations.js';
import { GREENHOUSE, PLANTS, createCollection, RUN_SEED, revivePrice, silhouette } from '../src/garden.js';
import { greenhouse } from '../src/sites/greenhouse.js';

function memory(value) {
  return { getItem: () => value, setItem: (_, data) => { value = data; } };
}

test('The six secrets cost exactly eight full rewards, empty losses earn nothing', () => {
  assert.equal(PLANTS.reduce((total, p) => total + p.price, 0), 80);
  assert.equal(new Set(PLANTS.map(p => silhouette(p.id))).size, 6);
  for (const p of PLANTS) assert.doesNotMatch(silhouette(p.id), /undefined|Gradient|#[0-9a-f]/i);
  for (const skilled of [true, false]) {
    const storage = memory(), book = createCollection(storage);
    for (let i = 0; i < 8; i++) {
      assert.equal(book.settle(), 0);
      assert.equal(book.reward('zen'), 0);
      book.retry();
    }
    assert.equal(book.balance, 0);
    for (let n = 1; n <= 8; n++) {
      book.retry();
      if (skilled) {
        assert.equal(book.reward('unknown'), 0);
        assert.equal(book.reward('zen'), 2);
        assert.equal(book.reward('zen'), 0);
        assert.equal(book.rewardActivity('unknown'), false);
        assert.equal(book.rewardActivity('zen'), true);
        assert.equal(book.rewardActivity('zen'), false);
        assert.equal(book.rewardCombo(), true);
        assert.equal(book.rewardCombo(), false);
        for (const id of ['room', 'lounge', 'talis']) book.reward(id);
      } else {
        for (const id of Object.keys(clues).slice(0, 5)) book.reward(id);
      }
      assert.equal(book.earned, RUN_SEED);
      assert.equal(book.reward('canary'), 0);
      assert.equal(book.rewardActivity('room'), false);
      assert.equal(book.settle(), 0);
      assert.equal(book.settle(), 0);
      assert.equal(book.balance, n * 10);
    }
    assert.equal(book.plant('unknown'), false);
    for (const p of PLANTS) {
      assert.ok(book.plant(p.id));
      assert.equal(book.plant(p.id), false);
    }
    const next = createCollection(storage);
    assert.equal(next.count, 6);
    assert.equal(next.balance, 0);
    assert.ok(PLANTS.every(p => next.has(p.id)));
  }
});

test('An active minute and a clean pack escape pay only once per run', () => {
  const book = createCollection(memory());
  const pack = Array.from({ length: 6 }, () => ({ mode: 'run', away: 8 }));
  const advance = (seconds, speed, pool = [], safe = false) => {
    const messages = [];
    for (let i = 0; i < seconds * 10; i++) {
      const result = book.track(.1, safe, speed, pool);
      if (result) messages.push(result);
    }
    return messages;
  };
  advance(70, 0);
  advance(70, 10, pack, true);
  advance(45, 10);
  assert.equal(book.balance, 0);
  advance(1, 10, pack);
  advance(2, 10, [], true);
  advance(2, 10);
  assert.equal(book.balance, 0);
  advance(1, 10, pack);
  advance(2, 10, pack.slice(0, 1));
  advance(2, 0);
  assert.equal(book.balance, 0);
  assert.match(advance(2, 10)[0], /Escaped the pack/);
  advance(1, 10, pack);
  assert.deepEqual(advance(5, 10), []);
  assert.match(advance(1, 10)[0], /minute/);
  advance(65, 10);
  assert.equal(book.balance, 2);
  book.retry();
  advance(60, 10);
  assert.equal(book.balance, 3);
});

test('Paid revives keep both the cap and the list of already rewarded activities', () => {
  const book = createCollection(memory('{"balance":50}'));
  book.reward('zen');
  book.rewardActivity('room');
  book.rewardCombo();
  book.settle();
  assert.equal(book.earned, 4);
  assert.equal(book.payRevive(11), true);
  assert.equal(book.payRevive(0), false);
  assert.equal(book.reward('zen'), 0);
  assert.equal(book.rewardActivity('room'), false);
  assert.equal(book.rewardCombo(), false);
  assert.equal(book.reward('room'), 2);
  for (const id of Object.keys(clues)) book.reward(id);
  assert.equal(book.earned, 10);
  assert.equal(book.balance, 10);
});

test('Revives scale with progress and cannot pay out twice in the same run', () => {
  const storage = memory(), book = createCollection(storage);
  for (let i = 1; i <= 12; i++) assert.ok(revivePrice(i) > revivePrice(i - 1));
  assert.equal(revivePrice(11), 50);
  assert.equal(revivePrice(12), 60);
  for (let n = 0; n < 4; n++) {
    for (const id of Object.keys(clues)) book.reward(id);
    book.settle();
    assert.equal(book.payRevive(11), false);
    book.retry();
  }
  for (const id of Object.keys(clues)) book.reward(id);
  assert.equal(book.payRevive(11), false);
  book.settle();
  for (const bad of [-1, 11.1, 13, NaN]) assert.equal(book.payRevive(bad), false);
  assert.ok(book.payRevive(11));
  assert.equal(book.balance, 0);
  assert.equal(book.rewardActivity('again'), false);
  assert.equal(book.settle(), 0);
  assert.equal(createCollection(storage).balance, 0);
  const old = createCollection(memory(JSON.stringify({balance:15, plants:['lily','piplet']})));
  assert.ok(old.has('lily') && old.has('piplet'));
  assert.equal(old.balance, 15);
});

test('Damaged or unavailable storage cannot create invalid balances or lose a live purchase', () => {
  for (const bad of ['{', 'null', '{"balance": -3, "plants": ["unknown"]}', '{"balance":"20","plants":2}']) {
    const book = createCollection(memory(bad));
    assert.equal(book.count, 0); assert.equal(book.balance, 0);
  }
  const blocked = () => { throw new Error('Storage blocked'); };
  for (const storage of [null, { getItem: blocked }, { getItem: () => null, setItem: blocked }]) {
    const book = createCollection(storage);
    book.reward('lounge'); book.reward('zen'); book.reward('room');
    assert.ok(book.plant(PLANTS[0].id));
    book.retry(); book.refresh();
    assert.ok(book.has(PLANTS[0].id));
    assert.equal(book.persistent, false);
    assert.equal(book.balance, 1);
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
  const total = PLANTS.reduce((sum, p) => sum + p.price, 0);
  const storage = memory(JSON.stringify({ balance: total, plants: [] }));
  const book = createCollection(storage);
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
  assert.ok(index.array.slice(0, count).every(i => flex.array[i] === 0));
  assert.ok(flex.array.some(v => v > 0));
  site.previewPlants(true);
  assert.equal(canopy.geometry.drawRange.count, count);
  assert.equal(book.count, 0);
  assert.equal(book.balance, total);
  site.previewPlants(false);
  assert.equal(canopy.geometry.drawRange.count, count);
  let previous = 0;
  const staticCount = count, sizes = [];
  for (const p of PLANTS) {
    assert.ok(book.plant(p.id));
    assert.equal(canopy.geometry.index, index);
    const size = canopy.geometry.drawRange.count - count;
    assert.ok(size > previous, p.id + ' adds a more intricate bloom');
    assert.equal(size % 3, 0);
    previous = size;
    sizes.push(size);
    count = canopy.geometry.drawRange.count;
    const balance = book.balance, plants = book.count;
    site.previewPlants(true);
    assert.equal(canopy.geometry.drawRange.count, count);
    site.previewPlants(false);
    assert.equal(canopy.geometry.drawRange.count, count);
    assert.equal(book.balance, balance);
    assert.equal(book.count, plants);
  }
  assert.equal(count, index.count);
  assert.ok(index.array instanceof Uint16Array);
  assert.ok(index.array.every(i => i < vertices));
  assert.ok(vertices < index.count / 2);
  // An out-of-order purchase must not reveal any of the other blooms, even
  // from the close-up camera. Compare actual index values, not just counts.
  const lotus = index.array.slice(index.count - sizes.at(-1));
  storage.setItem('', JSON.stringify({ balance: 0, plants: [PLANTS.at(-1).id] }));
  book.refresh();
  site.previewPlants(true);
  assert.equal(canopy.geometry.drawRange.count, staticCount + lotus.length);
  assert.deepEqual(index.array.slice(staticCount, staticCount + lotus.length), lotus);
  site.previewPlants(false);
  for (const m of group.children) {
    assert.ok(m.geometry.attributes.position.array.every(Number.isFinite));
    assert.ok(m.geometry.attributes.normal.array.every(Number.isFinite));
  }
});
