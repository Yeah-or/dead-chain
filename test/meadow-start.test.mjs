import test from 'node:test';
import assert from 'node:assert/strict';
import { MeshBasicMaterial, Scene } from 'three';
import { createMeadow } from '../src/turf.js';
import { SPAWN, anyTangent, walk } from '../src/sphere.js';

function fixture() {
  const scene = new Scene();
  let checks = 0;
  const clear = { near: () => [] };
  const meadow = createMeadow(scene, new MeshBasicMaterial(), {
    solids: clear, pits: clear, bare: dir => { checks++; return dir.x < .09; },
  });
  const shot = () => scene.children.filter(m => m.visible).map(m => ({
    center: m.boundingSphere.center.toArray(), vertices: m.geometry.attributes.position.count,
    matrices: m.instanceMatrix.array.slice(0, m.count * 16),
  }));
  return { scene, meadow, checks: () => checks, shot };
}

test('opening meadow survives distant menus and retries with identical grass and no replanting', () => {
  const warmed = fixture(), cold = fixture();
  const view = anyTangent(SPAWN), away = walk(SPAWN, view, 145);
  const rehearse = () => warmed.meadow.warm(() => {
    assert.ok(warmed.scene.children.every(mesh => mesh.visible && mesh.count && !mesh.frustumCulled));
  }, SPAWN, view);
  rehearse();
  const planted = warmed.checks();
  assert.ok(planted > 0);
  rehearse();
  assert.equal(warmed.checks(), planted);
  assert.ok(warmed.scene.children.every(mesh => !mesh.visible && mesh.frustumCulled));
  for (const share of [1, .38, 1]) {
    for (const { meadow } of [warmed, cold]) {
      meadow.setBudget(share);
      meadow.update(away, anyTangent(away), true);
    }
    assert.deepEqual(warmed.shot(), cold.shot(), 'title location');
    const before = warmed.checks();
    for (const { meadow } of [warmed, cold]) meadow.update(SPAWN, view, true);
    assert.equal(warmed.checks(), before, 'Play and Run again load the stored prefixes');
    assert.ok(cold.shot().length > 0);
    assert.deepEqual(warmed.shot(), cold.shot(), 'same near and distant geometry and matrices at spawn');
    for (const { meadow } of [warmed, cold]) {
      for (let i = 1; i <= 80; i++) {
        const pos = walk(SPAWN, view, i * .2);
        meadow.update(pos, anyTangent(pos));
      }
    }
    assert.deepEqual(warmed.shot(), cold.shot(), 'crossing the cache boundary');
  }
});
