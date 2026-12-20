import test from 'node:test';
import assert from 'node:assert/strict';
import { Scene, Sphere, PerspectiveCamera, Vector3, Layers, Raycaster } from 'three';
import { createOcclusion } from '../src/occlusion.js';
import { Build } from '../src/sites/kit.js';
import { R, rng } from '../src/sphere.js';

function fixture(t, gap = false) {
  const doc = globalThis.document;
  t.after(() => { globalThis.document = doc; });
  globalThis.document = { createElement: () => ({ getContext: () => ({}) }) };
  const builder = new Build({id: 'park-bar', dir: new Vector3(0, 1, 0), radius: 22}, {});
  builder.site.forward.set(0, 0, 1);
  builder.site.right.set(1, 0, 0);
  // Give the first material a nonzero offset before the large box is merged.
  builder.box(2, 0, .5, .5, .5, {mat:'plain'});
  for (const x of gap ? [-7, 7] : [0]) {
    builder.box(x, 0, gap ? 10 : 24, .3, 10, { mat:'plain' });
  }
  builder.box(0, -12, 1, 1, 1, { y:4, mat:'paint' });
  builder.box(0, -12, 19, 1, 14, { mat:'glow' });
  const site = builder.finish(new Scene(), {});
  const [wall, hidden, glow] = site.group.children;
  const camera = new PerspectiveCamera(68, 16/9, .1, 400);
  const view = createOcclusion([site]);
  function look(x = 0, z = 12, y = 5) {
    camera.position.set(x, R + y, z);
    camera.lookAt(0, R+5, 0);
    camera.updateMatrixWorld(true);
    view.update(camera, true);
  }
  look();
  return { wall, hidden, glow, site, camera, look, view };
}

test('actual curved walls remove only fully hidden draws, preserving shadow layers and gaps', t => {
  const { camera, site, wall, hidden, glow, view, look } = fixture(t);
  const moon = new Layers();
  moon.enable(1);
  assert.ok(wall.userData.staticMoon && hidden.userData.staticMoon && !glow.userData.staticMoon);
  assert.ok(view.active && wall.layers.test(camera.layers));
  assert.ok(!hidden.layers.test(camera.layers));
  assert.ok(hidden.layers.test(moon) && hidden.castShadow && hidden.visible);
  const point = (x, y, z, r) => new Sphere(new Vector3(x, R + y, z), r);
  assert.ok(view.hidden(point(0, 4, -10, 2)));
  assert.ok(!view.hidden(point(0, 4, 3, 1)));
  assert.ok(!view.hidden(point(0, 11, -1, 2)));
  assert.ok(!view.hidden(point(0, 4, -.5, 1)));
  // Teleports, close-up cutouts, invisible groups and orbital shots restore all draws.
  look(0, -18);
  assert.ok(hidden.layers.test(camera.layers));
  look(0, 5);
  assert.ok(!view.active && hidden.layers.test(camera.layers));
  look();
  site.group.visible = false;
  view.update(camera, true);
  assert.ok(!view.active && hidden.layers.test(camera.layers));
  site.group.visible = true;
  wall.geometry.setDrawRange(0, 0);
  look();
  assert.ok(!view.active && hidden.layers.test(camera.layers));
  wall.geometry.setDrawRange(0, Infinity);
  const original = wall.material;
  wall.material = original.clone();
  wall.material.transparent = true;
  look();
  assert.ok(!view.active && hidden.layers.test(camera.layers));
  wall.material = original;
  look();
  assert.ok(!hidden.layers.test(camera.layers));
  view.update(camera, false);
  assert.ok(hidden.layers.test(camera.layers));
  look(0, 12, 50);
  assert.ok(!view.active && hidden.layers.test(camera.layers));
});

test('a doorway, a perspective skim and a cut across a wall never hide open sky', t => {
  const { camera, hidden, wall, view, look } = fixture(t, true);
  assert.ok(view.active && hidden.layers.test(camera.layers));
  const rand = rng(176), cast = new Raycaster(), target = new Vector3(), ray = new Vector3();
  let checks = 0;
  const ball = new Sphere();
  for (const x of [-21, -9, 0, 5, 21]) {
    look(x);
    for (let i = 0; i < 180; i++) {
      ball.center.set(rand()*56 - 28, R+rand()*18-4, -rand()*35);
      ball.radius = .1 + rand()*2;
      if (!view.hidden(ball)) continue;
      // Rays from the actual eye to the sphere must hit an actual wall first.
      for (const axis of ['x', 'y', 'z']) for (const direction of [-1, 1]) {
        target.copy(ball.center);
        target[axis] += direction * ball.radius;
        ray.subVectors(target, camera.position);
        cast.far = ray.length();
        cast.set(camera.position, ray.normalize());
        assert.ok(cast.intersectObject(wall, false).length > 0);
        checks++;
      }
    }
  }
  assert.ok(checks > 300);
});
