import test from 'node:test';
import assert from 'node:assert/strict';
import { BoxGeometry, Frustum, InstancedMesh, Matrix4, MeshBasicMaterial, PerspectiveCamera, Vector3 } from 'three';
import { createPlantCuller, GRASS_END } from '../src/plant-culling.js';

function patch(positions, attach, grass = false, shadow = false) {
  const geometry = new BoxGeometry(.1, .1, .1);
  const mesh = new InstancedMesh(geometry, new MeshBasicMaterial(), positions.length);
  const placements = positions.map(([x, z]) => new Matrix4().makeTranslation(x, 0, z));
  placements.forEach((m, i) => mesh.setMatrixAt(i, m));
  mesh.castShadow = shadow;
  mesh.computeBoundingSphere();
  attach(mesh, placements, grass, geometry);
  return mesh;
}

function visible(mesh, frustum) {
  if (!mesh.intersectsFrustum(frustum)) return [];
  return Array.from({ length: mesh.count }, (_, i) => {
    const m = new Matrix4();
    mesh.getMatrixAt(i, m);
    return [m.elements[12], m.elements[14]];
  });
}

test('Plant batches preserve original transforms through in-place camera changes and skip unchanged views', () => {
  const camera = new PerspectiveCamera(90, 1, .1, 150), frustum = new Frustum();
  const update = () => {
    camera.updateMatrixWorld();
    frustum.setFromProjectionMatrix(camera.projectionMatrix.clone().multiply(camera.matrixWorldInverse));
  };
  const attach = createPlantCuller(camera.position);
  const positions = [[0, 10], [0, -20], [30, -10], [0, -10]];
  const a = patch(positions, attach), b = patch(positions, attach);
  update();
  for (const mesh of [a, b]) assert.deepEqual(visible(mesh, frustum), [positions[1], positions[3]]);
  const version = a.instanceMatrix.version;
  const intersects = frustum.intersectsSphere.bind(frustum);
  let sphereTests = 0;
  frustum.intersectsSphere = s => { sphereTests++; return intersects(s); };
  assert.deepEqual(visible(a, frustum), [positions[1], positions[3]]);
  assert.equal(sphereTests, 1);
  assert.equal(a.instanceMatrix.version, version);
  camera.rotation.y = Math.PI;
  update();
  for (const mesh of [b, a]) assert.deepEqual(visible(mesh, frustum), [positions[0]]);
  camera.rotation.y = 0;
  camera.aspect = 4;
  camera.updateProjectionMatrix();
  update();
  assert.deepEqual(visible(a, frustum), positions.slice(1));
  camera.aspect = 1;
  camera.updateProjectionMatrix();
  update();
  assert.deepEqual(visible(a, frustum), [positions[1], positions[3]]);
});

test('Only fully faded grass is removed by distance, with no change to saplings or shadow casters', () => {
  const camera = new PerspectiveCamera(90, 1, .1, 150);
  const attach = createPlantCuller(camera.position), frustum = new Frustum().setFromProjectionMatrix(camera.projectionMatrix);
  const positions = [[0, -GRASS_END - 1], [0, -GRASS_END], [0, -GRASS_END + 1]];
  const grass = patch(positions, attach, true);
  assert.deepEqual(visible(grass, frustum), positions.slice(1));
  assert.deepEqual(visible(patch(positions, attach), frustum), positions);
  const tree = patch(positions, attach, true, true);
  assert.equal(tree.intersectsFrustum, InstancedMesh.prototype.intersectsFrustum);
  camera.position.z = 5;
  assert.deepEqual(visible(grass, frustum), []);
  camera.position.z = -5;
  assert.deepEqual(visible(grass, frustum), positions);
});
