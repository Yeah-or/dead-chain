import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { createPip } from '../src/pip.js';
import { anyTangent, walk } from '../src/sphere.js';

function rig(t) {
  const doc = globalThis.document;
  t.after(() => { globalThis.document = doc; });
  const gradient = { addColorStop() {} };
  const ctx = new Proxy({
    measureText: () => ({ actualBoundingBoxLeft: 0, actualBoundingBoxRight: 0 }),
    createLinearGradient: () => gradient, createRadialGradient: () => gradient,
  }, { get: (o,k) => o[k] ?? (() => {}) });
  globalThis.document = { createElement: () => ({ getContext: () => ctx }) };
  return createPip();
}

const up = new Vector3(-3, 2, 1).normalize(), heading = anyTangent(up);
const run = { up, heading, speed: 10.5, turn: 0, beat: 0, airborne: false, chase: [] };
const threat = yaw => ({ mode: 'run', away: 5, up: walk(up, heading.clone().applyAxisAngle(up, yaw), 5) });
const advance = (p, i, options) => p.update(1/60, { ...run, time: i/60, ...options });
const feet = p => p.body.children.filter(n => n.position.y === -.56);
const mouth = (p, y) => p.body.children.find(n => n.position.y === y && n.position.z > 0);
const eye = p => p.body.children.find(n => n.position.y === .13 && n.position.z > 0);
const forward = p => p.body.getWorldDirection(new Vector3());

test('each shoulder glance checks the rear threat without twisting the boots or changing footfalls', t => {
  const a = rig(t), b = createPip(), control = createPip();
  const rigs = [a, b, control], boots = rigs.map(feet);
  const sets = [[threat(2.7)], [threat(-2.7)], [threat(0), { ...threat(2.6), daze: 1 }]];
  for (let i = 0; i <= 100; i++) {
    const steps = rigs.map((p, k) => advance(p, i, { chase: sets[k] }));
    assert.equal(steps[0], steps[2]);
    assert.equal(steps[1], steps[2]);
    for (const p of rigs) p.root.updateMatrixWorld(true);
    if (i === 16) {
      assert.ok(forward(a).x > .74 && forward(a).z < -.08);
      assert.ok(forward(b).x < -.74 && forward(b).z < -.08);
      assert.ok(forward(control).z > .9);
    }
    if (i > 45) assert.ok(forward(a).distanceTo(forward(control)) < 1e-6);
    for (const pair of boots.slice(0, 2)) pair.forEach((boot, j) => {
      const reference = boots[2][j].matrixWorld.elements;
      assert.ok(boot.matrixWorld.elements.every((x, c) => Math.abs(x - reference[c]) < 1e-6));
    });
  }
});

test('the crowd elicits a wide-eyed reaction, then an escape leads to a sigh and a smile', t => {
  const p = rig(t), chase = [0, -.7, .7, -.8, .8].map(threat);
  const gape = mouth(p, -.118), grin = mouth(p, -.1);
  for (let i = 0; i < 48; i++) advance(p, i, { chase });
  assert.ok(gape.visible && !grin.visible && eye(p).scale.y > 1.15);
  p.escape();
  for (let i = 0; i < 91; i++) {
    advance(p, i + 48);
    assert.ok(!gape.visible || !grin.visible);
    if (i === 6) assert.ok(gape.visible && eye(p).scale.y > 1.15);
    if (i === 32) assert.ok(gape.visible && eye(p).scale.y < .23);
    if (i === 50) assert.ok(grin.visible && !gape.visible);
  }
  assert.ok(!gape.visible && !grin.visible);
});

test('impact follows descent speed, a corner leans inward and reduced motion limits banking', t => {
  const fast = rig(t), soft = createPip(), reduced = createPip();
  const blade = p => p.sprout.children.find(n => !n.isMesh);
  let compression = 0;
  for (let i = 0; i < 70; i++) {
    const airborne = i < 60;
    for (const p of [fast, soft, reduced]) {
      advance(p, i, { airborne, vy: !airborne ? 0 : p === soft ? -1.5 : -12, turn: 6, calm: p === reduced ? .15 : 1 });
    }
    if (i === 52) {
      assert.ok(fast.body.rotation.z < -.19);
      assert.ok(Math.abs(reduced.body.rotation.z) < .14);
      assert.ok(blade(fast).rotation.z > blade(soft).rotation.z + .1);
    }
    if (!airborne) compression = Math.max(compression, soft.body.scale.y - fast.body.scale.y);
  }
  assert.ok(compression > .04 && compression < .10);
});

test('a slingshot and a scripted scene take precedence over a glance or escape', t => {
  const p = rig(t);
  p.gear.sling = 1;
  const chase = [threat(2.6)];
  for (let i = 0; i < 24; i++) advance(p, i, { chase });
  assert.ok(forward(p).z > .9);
  p.gear.sling = 0;
  p.escape();
  for (let i = 24; i < 100; i++) {
    advance(p, i, { chase: null, mood: { watch: true } });
    assert.ok(!mouth(p, -.118).visible && !mouth(p, -.1).visible);
    assert.ok(forward(p).z > .9);
  }
});
