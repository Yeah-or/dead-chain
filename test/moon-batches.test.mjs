import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BoxGeometry, DirectionalLight, Frustum, Group, InstancedMesh, Matrix4, MeshBasicMaterial, MeshDepthMaterial,
  PerspectiveCamera, Sphere, Vector3,
} from 'three';
import { createPropBatches, reachesView } from '../src/prop-batches.js';
import { rng } from '../src/sphere.js';

test('swept bounds retain all casters that can reach a visible point, including PCF offsets', () => {
  const random = rng(471), camera = new PerspectiveCamera(59.5, 16 / 9, .1, 900);
  const planes = new Frustum().setFromProjectionMatrix(camera.projectionMatrix).planes;
  const ray = new Vector3(), sphere = new Sphere(), error = new Vector3();
  for (let i = 0; i < 20000; i++) {
    ray.set(random() - .5, random() - .5, random() - .5).normalize();
    sphere.radius = 4 * random();
    sphere.center.set(2 * random() - 1, 2 * random() - 1, 2 * random() - 1).unproject(camera);
    sphere.center.addScaledVector(ray, -120 * random());
    error.set(random() - .5, random() - .5, random() - .5).setLength(sphere.radius + .3);
    sphere.center.add(error);
    assert.ok(reachesView(planes, sphere, ray, .31));
  }
  sphere.set(new Vector3(0, 0, 3), 1);
  assert.ok(!reachesView(planes, sphere, ray.set(0, 0, 1), .5));
  assert.ok(reachesView(planes, sphere, ray.negate(), .5));
});

test('the shadow pass packs only eligible casters and restores native layers after a cut', () => {
  const camera = new PerspectiveCamera(60, 1, .1, 100);
  const moon = new DirectionalLight();
  moon.shadow.camera.layers.enable(1);
  Object.assign(moon.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30 });
  moon.shadow.camera.updateProjectionMatrix();
  moon.position.set(0, 0, -30);
  const geometry = new BoxGeometry(), material = new MeshBasicMaterial(), depth = new MeshDepthMaterial();
  const land = new Group(), cells = [], batches = createPropBatches(land, cells);
  const placements = new Map([[0, [-8, 6]], [1, [-9, 8]], [2, [-12]]]);
  const draws = batches.register({ geometry, material, cast: true, depth, cells: placements }, null, true);
  for (const [key, positions] of placements) {
    const mesh = new InstancedMesh(geometry, material, positions.length);
    mesh.castShadow = key < 2;
    mesh.userData.staticMoon = true;
    mesh.customDepthMaterial = depth;
    positions.forEach((z, i) => mesh.setMatrixAt(i, new Matrix4().makeTranslation(0, 0, z)));
    mesh.computeBoundingSphere();
    cells.push({ group: new Group(), props: [{ mesh, draws }] });
  }
  const shadow = land.children.find(mesh => mesh.castShadow);
  const colour = land.children.find(mesh => !mesh.castShadow);
  batches.prepare(camera, 0, moon);
  assert.equal(shadow.count, 2);
  assert.equal(shadow.customDepthMaterial, depth);
  assert.ok(!shadow.layers.test(camera.layers));
  assert.equal(colour.count, 3);
  assert.ok(cells.slice(0, 2).every(c => c.props[0].mesh.layers.mask === 0));
  const version = shadow.instanceMatrix.version;
  batches.prepare(camera, 0, moon);
  assert.equal(shadow.instanceMatrix.version, version);
  moon.position.set(0, 0, 30);
  batches.prepare(camera, 0, moon);
  assert.equal(shadow.count, 4); // rear objects now project into the picture
  assert.equal(colour.count, 3);
  batches.prepare(camera, 1, moon);
  assert.ok(!shadow.visible);
  assert.ok(cells.every(c => c.props[0].mesh.layers.mask === 2));
  batches.prepare(camera, 0, moon);
  batches.prepare(camera, 0);
  assert.ok(!shadow.visible);
  assert.ok(cells.every(c => c.props[0].mesh.layers.mask === 2));
});
