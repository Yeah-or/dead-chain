import test from 'node:test';
import assert from 'node:assert/strict';
import { PerspectiveCamera, Vector3 } from 'three';
import { createBloomTour } from '../src/bloom-tour.js';
import { PLANTS } from '../src/garden.js';
import { R } from '../src/sphere.js';

test('greenhouse tour frames the collection and restores the player and purchased pots', t => {
  const nodes = new Map(), toggles = [];
  const node = id => {
    if (!nodes.has(id)) nodes.set(id, { focus() {} });
    return nodes.get(id);
  };
  const old = [globalThis.document, globalThis.addEventListener];
  t.after(() => {
    [globalThis.document, globalThis.addEventListener] = old;
  });
  let handle;
  const styles = new Set();
  globalThis.document = { getElementById: node, body: {classList: {
    add: name => styles.add(name), remove: name => styles.delete(name),
  }}};
  globalThis.addEventListener = (name, fn) => { if (name === 'keydown') handle = fn; };
  const site = {
    dir: new Vector3(0,1,0),
    at: (x,z) => new Vector3(x,R,z).normalize(),
    previewPlants: active => toggles.push(active),
  };
  const camera = new PerspectiveCamera(), pip = { root: { visible: true } };
  const input = new Proxy({}, {get: () => () => {}});
  const tour = createBloomTour(site, camera, pip, input, {paused:false});
  for (const aspect of [16/9, 9/16]) {
    camera.aspect = aspect;
    tour.show();
    assert.ok(tour.open && !pip.root.visible && styles.has('blooming'));
    const views = new Set();
    for (const name of ['Pip’s Greenhouse', ...PLANTS.map(p => p.name)]) {
      assert.equal(node('bloom-title').textContent, name);
      tour.shoot();
      assert.ok(camera.position.length() > R);
      assert.ok(camera.projectionMatrix.elements.every(Number.isFinite));
      views.add(camera.quaternion.toArray().join(','));
      node('bloom-next').onclick();
    }
    assert.equal(views.size, 7);
    assert.equal(node('bloom-title').textContent, 'Pip’s Greenhouse');
    node('bloom-prev').onclick();
    assert.equal(node('bloom-title').textContent, PLANTS.at(-1).name);
    if (aspect < 1) handle({code:'Escape', stopImmediatePropagation(){}, preventDefault(){}});
    else node('bloom-close').onclick();
    tour.close();
    assert.ok(!tour.open && pip.root.visible && node('bloom-view').hidden && !styles.size);
  }
  assert.deepEqual(toggles, [true, false, true, false]);
});
