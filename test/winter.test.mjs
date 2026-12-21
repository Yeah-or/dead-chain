import test from 'node:test';
import assert from 'node:assert/strict';
import { Group, Matrix4, Scene, ShaderLib, Vector3 } from 'three';
import { createSnow } from '../src/snow.js';
import { grassMaterial, grassWake, uniforms } from '../src/materials.js';
import { R, SPAWN, anyTangent, surfacePoint, standMatrix, walk } from '../src/sphere.js';

function winter(t) {
  const scene = new Scene(), root = new Group(), body = new Group();
  const pip = { root, body };
  root.add(body);
  root.scale.setScalar(.74);
  body.position.y = 1;
  const up = SPAWN.clone(), heading = anyTangent(up);
  const ground = { bare: () => false };
  const snow = createSnow(scene, { places: ground });
  const points = scene.getObjectByName('Powder and breath');
  const life = points.geometry.attributes.life;
  const state = { mode: 'run', speed: 8, turn: 0, slide: 0, duck: 0, grounded: true, alt: 0 };
  const advance = dt => {
    uniforms.uTime.value += dt;
    surfacePoint(up, state.alt, root.position);
    snow.follow(dt, up, heading, state, pip);
  };
  t.after(() => {
    uniforms.uTime.value = uniforms.uLifeR.value = 0;
    grassWake.value.set(0, 0, 0, 0);
  });
  return { scene, points, state, advance, up, heading, snow, life, ground };
}

test('Cold breath follows the mouth and shares one fixed pool with powder from turning and landing', t => {
  const { points, state, advance, life, ground } = winter(t);
  advance(.02);
  assert.equal(life.data.version, 0);
  state.turn = 3;
  advance(.02);
  assert.ok(points.visible && life.getZ(0) > 0);
  const stamp = life.data.version;
  advance(.02);
  assert.equal(life.data.version, stamp, 'particles move on the GPU between emissions');
  ground.bare = () => true;
  advance(.25);
  assert.equal(life.data.version, stamp, 'no powder on pavement');
  state.turn = 0;
  state.grounded = false;
  state.alt = 1;
  advance(.27);
  ground.bare = () => false;
  state.grounded = true;
  state.alt = 0;
  advance(.01);
  assert.equal(life.data.version, stamp + 1);
  advance(.5);
  assert.ok(Array.from({length: life.count}, (_,i) => life.getZ(i)).some(d => d < 0));
  state.slide = .5;
  for (let i = 0; i < 200; i++) advance(.1);
  assert.equal(life.count, 48);
  assert.ok(life.data.array.every(Number.isFinite));
  const before = life.data.version;
  uniforms.uLifeR.value = 100;
  advance(1);
  assert.equal(life.data.version, before);
  assert.ok(!points.visible);
});

test('Footprint transforms stay tangent to the planet, avoid pavement, and freeze after the thaw', t => {
  const { scene, snow, up, heading, ground } = winter(t);
  const marks = scene.children.find(o => o.isInstancedMesh);
  const centre = up.clone().addScaledVector(new Vector3().crossVectors(up,heading), .15/R).normalize();
  snow.track(up, heading, 1, .4, .15);
  const actual = new Matrix4();
  marks.getMatrixAt(0, actual);
  const expected = standMatrix(centre, heading, new Vector3(.4 * .62, 1, .4), .03);
  assert.ok(actual.elements.every((v,i) => Math.abs(v - expected.elements[i]) < 1e-5));
  ground.bare = () => true;
  snow.track(up, heading, 1, .4, .15);
  uniforms.uLifeR.value = 1;
  ground.bare = () => false;
  snow.track(up, heading, 1, .4, .15);
  assert.equal(marks.count, 1);
});

test('Grass springs back when Pip stops and only clears a ground-level cinematic lens', t => {
  const { advance, up, heading } = winter(t);
  advance(.01);
  walk(up, heading, .6, up);
  advance(.05);
  assert.ok(grassWake.value.dot({x: heading.x, y: heading.y, z: heading.z, w: 0}) < -.32);
  const wake = () => Math.hypot(grassWake.value.x, grassWake.value.y, grassWake.value.z);
  for (let i=0; i<30; i++) advance(.025);
  assert.ok(wake() < .002);
  walk(up, heading, 8, up);
  advance(.016);
  assert.equal(wake(), 0);
  const shader = { ...ShaderLib.lambert, uniforms: {} };
  grassMaterial().onBeforeCompile(shader);
  assert.equal(shader.uniforms.uGrassWake, grassWake);
  assert.equal(shader.uniforms.uCut, uniforms.uCut);
  assert.match(shader.vertexShader, /if \(uCut < 0\.\) transformed \*= smoothstep/);
});
