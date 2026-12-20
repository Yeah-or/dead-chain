import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Box3, Vector3 } from 'three';
import { createPip } from '../src/pip.js';

function setup(t) {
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

const idle = { speed: 0, turn: 0, airborne: false, beat: 1 };
const title = (p, t) => p.update(1/60, { ...idle, titleTime: t, time: t });
const eyes = p => p.body.children.filter(n => n.position.y === .13 && n.position.z > 0);
const mouth = (p, y) => p.body.children.find(n => n.position.y === y && n.position.z > 0);
const handHeight = (p,i) => p.palm(i, new Vector3()).y - p.shoulder(i, new Vector3()).y;

test('title gestures use the same rig, with planted feet and no scale pulse', t => {
  const p = setup(t), rig = [];
  p.root.traverse(n => rig.push(n));
  const [left, right] = eyes(p), gape = mouth(p, -.118), grin = mouth(p, -.1);
  title(p, .4);
  assert.ok(left.scale.y < .1 && right.scale.y < .1);
  title(p, 1.42);
  assert.ok(handHeight(p,0) > .23 && handHeight(p,1) < 0);
  assert.ok(!gape.visible && !grin.visible && left.scale.y === 1);
  const high = handHeight(p,0);
  title(p, 1.85);
  assert.ok(high - handHeight(p,0) > .1);
  title(p, 5.1);
  assert.ok(p.body.rotation.y > .5 && left.scale.y > 1.15 && gape.visible && !grin.visible);
  title(p, 7.6);
  assert.ok(grin.visible && !gape.visible && left.scale.y < .4);
  const leaf = p.sprout.children.find(n => !n.isMesh);
  const before = leaf.rotation.z;
  title(p, 7.89);
  assert.ok(Math.abs(leaf.rotation.z - before) > .12);
  title(p, 10);
  assert.ok(!gape.visible && !grin.visible && left.scale.y === 1 && handHeight(p,0) < 0);
  const next = [];
  p.root.traverse(n => next.push(n));
  assert.ok(rig.length === next.length && rig.every((n,i) => next[i] === n));
  const feet = p.body.children.filter(n => n.position.y === -.56);
  assert.equal(feet.length, 2);
  const bounds = new Box3();
  for (let i = 0; i <= 13 * 30; ++i) {
    title(p, i/30);
    p.root.updateMatrixWorld(true);
    bounds.makeEmpty();
    for (const foot of feet) bounds.expandByObject(foot, true);
    assert.ok(bounds.min.y >= -.001 && bounds.min.y < .019);
    assert.deepEqual(p.body.scale.toArray(), [1,1,1]);
    assert.deepEqual(p.root.position.toArray(), [0,0,0]);
    assert.ok(!gape.visible || !grin.visible);
  }
});

test('starting a run mid-laugh restores the normal pose and gameplay mood', t => {
  const p = setup(t), control = createPip();
  for (const q of [p, control]) {
    q.update(1/60, { ...idle, time: 7.6, titleTime: q === p ? 7.6 : undefined });
    q.update(1/60, { ...idle, time: 7.62, speed: 6, turn: 1, mood: { fear: 1 } });
  }
  const pose = q => {
    const result = [];
    q.root.updateMatrixWorld(true);
    q.root.traverseVisible(n => result.push(...n.matrixWorld.elements));
    return result;
  };
  assert.deepEqual(pose(p), pose(control));
});
