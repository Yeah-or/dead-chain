import test from 'node:test';
import assert from 'node:assert/strict';
import { BoxGeometry, Group, InstancedMesh, Matrix4, MeshBasicMaterial, PerspectiveCamera } from 'three';
import { createPropBatches } from '../src/prop-batches.js';

function setup(rows, options = {}) {
  const camera = new PerspectiveCamera(90, 1, .1, 150);
  const land = new Group(), geometry = new BoxGeometry(), far = new BoxGeometry(.9, .9, .9);
  const material = new MeshBasicMaterial({ transparent: !!options.transparent });
  material.userData.leafMotion = options.leafMotion;
  const cells = rows.map(() => ({ group: new Group(), props: [] }));
  const batches = createPropBatches(land, cells, options.occlusion);
  const batch = { geometry, material, receive: true, cells: new Map(rows.entries()) };
  const draws = batches.register(batch, far, !options.moving);
  const sources = rows.map((coords, index) => {
    const source = new InstancedMesh(geometry, material, coords.length);
    source.castShadow = true;
    coords.forEach(([x,z], i) => source.setMatrixAt(i, new Matrix4().makeTranslation(x, 0, z)));
    source.computeBoundingSphere();
    cells[index].props.push({ mesh: source, draws });
    return source;
  });
  function frame(life = 0) {
    camera.updateMatrixWorld();
    batches.prepare(camera, life);
    return [...land.children, ...sources].filter(m => m.visible && m.layers.test(camera.layers));
  }
  return { camera, cells, geometry, far, frame, sources };
}

function positions(object) {
  const matrix = new Matrix4();
  return Array.from({ length: object.count }, (_, i) => {
    object.getMatrixAt(i, matrix);
    return [matrix.elements[12],matrix.elements[14]];
  });
}

test('one visible draw per tier, with original casters on the shadow layer and stable buffers at rest', () => {
  const { camera, cells, frame, sources, far } = setup([[[0,-8],[40,-8]], [[1,-9]], [[0,8]]]);
  const [combined] = frame();
  assert.deepEqual(positions(combined), [[0,-8],[1,-9]]);
  assert.ok(!combined.castShadow && combined.receiveShadow);
  assert.ok(sources.every(m => m.castShadow && m.layers.mask === 2));
  assert.deepEqual(positions(sources[0]), [[0,-8],[40,-8]]);
  const version = combined.instanceMatrix.version;
  assert.equal(frame().length, 1);
  assert.equal(combined.instanceMatrix.version, version);
  sources[1].geometry = far;
  const split = frame();
  assert.equal(split.length, 2);
  assert.deepEqual(positions(split.find(m => m.geometry === far)), [[1,-9]]);
  camera.rotation.y = Math.PI;
  assert.deepEqual(positions(frame()[0]), [[0,8]]);
  cells[2].group.visible = false;
  assert.equal(frame().length, 0);
});

test('only fully hidden rigid props are skipped, and changes to compacted buffers propagate', () => {
  const occlusion = { active: true, hidden: sphere => sphere.center.x === 1 };
  const rows = [[[1,-2]], [[0,-3]]];
  const fixed = setup(rows, { occlusion });
  assert.deepEqual(positions(fixed.frame()[0]), [[0,-3]]);
  assert.deepEqual(positions(fixed.frame(1)[0]), [[1,-2],[0,-3]]);
  occlusion.active = false;
  assert.equal(fixed.frame()[0].count, 2);
  occlusion.active = true;
  const { frame, sources } = setup(rows, { moving:true, occlusion });
  const out = frame()[0], old = out.instanceMatrix.version;
  assert.deepEqual(positions(out), [[1,-2],[0,-3]]);
  sources[0].setMatrixAt(0, new Matrix4().makeTranslation(.5,0,-2));
  sources[0].instanceMatrix.needsUpdate = true;
  assert.deepEqual(positions(frame()[0]), [[.5,-2],[0,-3]]);
  assert.ok(out.instanceMatrix.version > old);
});

test('a large panorama falls back without dropping cells or combining transparent labels', () => {
  const cases = setup([Array(511).fill([0,-3]), [[1,-2],[0,-3]]]);
  const first = cases.frame();
  assert.equal(first.length, 2);
  assert.equal(first[0].count + first[1].count, 513);
  assert.equal(cases.sources[1].layers.mask, 1);
  cases.sources[0].visible = false;
  assert.deepEqual(positions(cases.frame()[0]), [[1,-2],[0,-3]]);
  const labels = setup([[[0,-1]], [[0,-2]]], { transparent: true });
  assert.deepEqual(labels.frame(), labels.sources);
});

test('a single prop change sends just its own matrix to the GPU', () => {
  const {frame, sources} = setup([[[0,-4]], [[1,-5]], [[2,-6]]]);
  const [out] = frame();
  out.instanceMatrix.clearUpdateRanges();
  sources[1].setMatrixAt(0, new Matrix4().makeTranslation(1.2, 0, -5));
  sources[1].instanceMatrix.needsUpdate = true;
  frame();
  assert.deepEqual(out.instanceMatrix.updateRanges, [{ start:16, count:16 }]);
});

test('canopy bounds include wind at the frustum edge and preserve the complete cast and spring passes', () => {
  // The first cell is entirely outside at rest, but the wind envelope
  // crosses the right-hand plane. The third plant cannot reach it.
  const rows = [[[6.25,-5]], [[0,-5],[15,-5]]];
  const leafMotion = { x:.045, y:.041, z:0 };
  const { frame, sources, camera } = setup(rows, { moving:true, leafMotion });
  assert.deepEqual(positions(frame()[0]), [[6.25,-5],[0,-5]]);
  assert.deepEqual(positions(sources[1]), rows[1]);
  assert.ok(sources.every(m => m.castShadow && m.layers.mask === 2));
  assert.deepEqual(positions(frame(2)[0]), rows[1]);
  camera.rotation.y = -Math.PI / 2;
  assert.deepEqual(positions(frame()[0]), [[6.25,-5],[15,-5]]);
  const shy = setup(rows, { moving:true, leafMotion:{ ...leafMotion, z:1 } });
  assert.deepEqual(positions(shy.frame()[0]), rows[1]);
});

test('rigid bounds are reused but follow new LOD geometry, counts and compacted transforms', () => {
  const seen = [], occlusion = { active: true, hidden(sphere) {
    seen.push([sphere.center.x, sphere.radius]);
    return sphere.center.x > 1;
  } };
  const { frame, sources, far } = setup([[[0,-4],[2,-4]], [[-1,-3]]], { occlusion });
  const source = sources[0];
  source.count = 1;
  const full = positions(frame()[0]);
  assert.deepEqual(full, [[0,-4],[-1,-3]]);
  const initialRadius = seen[0][1];
  source.count = 2;
  seen.length = 0;
  assert.deepEqual(positions(frame()[0]), full);
  assert.equal(seen[1][0], 2);
  source.geometry = far;
  seen.length = 0;
  frame();
  assert.ok(seen[0][1] < initialRadius);
  source.setMatrixAt(1, new Matrix4().makeTranslation(.5, 0, -4));
  source.instanceMatrix.needsUpdate = true;
  const active = frame().find(mesh => mesh.geometry === far);
  assert.deepEqual(positions(active), [[0,-4],[.5,-4]]);
  far.boundingSphere.center.x = 1;
  const changed = frame().find(mesh => mesh.geometry === far);
  assert.deepEqual(positions(changed), [[0,-4]]);
  assert.equal(frame(.1).find(mesh => mesh.geometry === far).count, 2);
});
