import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { Site } from '../src/places.js';
import { location } from '../src/locations.js';
import { R } from '../src/sphere.js';
import { createHelixRide, createHackerShow, HELIX_TOP } from '../src/sites/machinery.js';
import { hackers } from '../src/sites/hackers.js';

// No GPU needed. The game uses the real Three meshes, physics and scene graph.
const gradient = { addColorStop() {} };
const ctx = new Proxy({ measureText: s => ({ width: s.length * 12 }) }, { get: (o, k) => o[k] ?? (() => gradient) });
globalThis.document = { createElement: () => ({ getContext: () => ctx }) };

function fixture(id) {
  const scene = new THREE.Scene(), state = { alt: 0, floor: 0, grounded: true };
  const calls = { shock: [], audio: [], deed: [] };
  const site = id === 'hackers' ? hackers(location(id), {}).site : new Site(location(id));
  if (id === 'helix') {
    site.spots = { lever: { x: 15, y: 1.1, z: -12, near: 2.55 }, top: { x: 0, z: 0, r: 3.3, y: HELIX_TOP } };
    site.drum(0, 0, 3.35, HELIX_TOP, HELIX_TOP - 0.25);
  }
  const heading = site.forward.clone(), view = site.right.clone();
  const opts = {
    state, heading, view, world: { places: { find: () => site } },
    enemies: { shock: (...args) => calls.shock.push(args) },
    sound: { play: kind => calls.audio.push(kind) },
    deed: key => calls.deed.push(key), announce() {}, dust() {},
    frame(s, x, y, z) {
      return new THREE.Matrix4().makeBasis(s.facing(x, z, Math.PI / 2), s.at(x, z), s.facing(x, z, 0))
        .setPosition(s.at(x, z).multiplyScalar(R + y));
    },
  };
  const control = (id === 'helix' ? createHelixRide : createHackerShow)(scene, site, opts);
  const tick = (up, n = 1) => {
    for (let i = 0; i < n; i++) control.update(1 / 60, site.local(up), true, up);
  };
  const l = site.spots.lever;
  return { scene, state, calls, site, control, tick, heading, view, lever: site.at(l.x, l.z - 1.6) };
}

test('Both moving Helix flights can be walked to the fixed crown without jumping', () => {
  for (const side of [0, 1]) {
    const { state, site, calls, tick } = fixture('helix');
    const steps = site.solids.slice(1);
    const up = site.at(0, side ? -4.38 : 4.38);
    const advance = (x, z) => {
      const p = { x, z };
      site.clear(p, state.alt, 0.4, 0.5, 0.95, true);
      site.at(p.x, p.z, up);
      state.floor = site.floor(p.x, p.z, state.alt, 0.55, 0.3);
      assert.ok(state.floor >= state.alt - 0.5, 'no drop between neighbouring steps');
      state.alt = Math.min(state.alt + 7 / 60, state.floor);
      tick(up);
    };
    for (let i = 0; i < 18; i++) {
      const step = steps[i + side * 18];
      for (let f = 0; f < 16; f++) {
        const p = site.local(up);
        advance(p.x + (step.x - p.x) / (16 - f), p.z + (step.z - p.z) / (16 - f));
      }
      assert.ok(Math.abs(state.alt - step.y1) < 0.001);
    }
    for (let f = 0; f < 16; f++) {
      const p = site.local(up);
      advance(p.x * 0.96, p.z * 0.96);
    }
    assert.equal(state.alt, HELIX_TOP);
    assert.ok(calls.deed.includes('helix'));
  }
});

test('Helix carries grounded feet and view only, locks for 15s and resets to its rest pose', () => {
  const { site, state, tick, control, lever, heading, view, calls } = fixture('helix');
  const tread = site.solids[1], up = site.at(tread.x, tread.z);
  const start = up.clone(), forward = heading.clone(), right = view.clone();
  state.alt = state.floor = tread.y1;
  tick(up, 180);
  assert.ok(up.distanceTo(site.at(tread.x, tread.z)) < 1e-9);
  assert.ok(up.distanceTo(start) > 0.001 && heading.distanceTo(forward) > 0.4 && view.distanceTo(right) > 0.4);
  assert.equal(site.floor(0, 4.38, 0, 0.55, 0.3), 0);
  const stopped = tread.x;
  state.mode = 'dead';
  tick(up, 160);
  control.reset(true);
  assert.equal(tread.x, stopped);
  const foot = site.local(up);
  assert.equal(site.floor(foot.x, foot.z, state.alt, 0.25, 0.3), state.alt);
  state.mode = 'run';
  const air = up.clone();
  state.grounded = false;
  tick(up, 30);
  assert.deepEqual(up, air);
  assert.ok(control.offer(lever));
  assert.equal(control.offer(up), '');
  control.act();
  assert.deepEqual(calls.shock[0].slice(1), [34, 0, 7]);
  assert.equal(control.offer(lever), '');
  const x = tread.x;
  tick(lever, 899);
  assert.equal(tread.x, x);
  tick(lever, 65);
  assert.notEqual(tread.x, x);
  control.reset();
  assert.equal(tread.x, 0);
  assert.ok(control.offer(lever));
});

test('Hacker House combines an immediate stun, one aimed crane impact and five paired salvos', () => {
  const { scene, site, control, calls, tick, lever } = fixture('hackers');
  const sky = scene.children.find(n => n.isPoints);
  assert.ok(control.offer(lever));
  control.act();
  assert.equal(control.offer(lever), '');
  assert.deepEqual(calls.deed, ['hackers']);
  assert.deepEqual(calls.shock[0].slice(1), [75, 0, 4.2]);
  tick(lever, 2);
  assert.ok(sky.visible);
  const jets = new Set();
  const pos = sky.geometry.attributes.position, col = sky.geometry.attributes.color;
  for (let i = 0; i < pos.count; i++) if (col.getX(i) > 0) {
    const p = site.local(new THREE.Vector3().fromBufferAttribute(pos, i).normalize());
    jets.add(Math.sign(p.x));
  }
  assert.equal(jets.size, 2);
  tick(lever, 120);
  assert.equal(calls.shock.length, 1);
  tick(lever, 10);
  assert.deepEqual(calls.shock[1].slice(1), [14, 1, 5]);
  const target = site.local(calls.shock[1][0]);
  assert.ok(Math.hypot(target.x - 7.2, target.z - 5.5) < 0.25);
  tick(lever, 300);
  assert.equal(calls.shock.length, 2);
  assert.equal(calls.audio.filter(a => a === 'salute').length, 5);
  assert.equal(sky.visible, false);
  tick(lever, 900);
  assert.ok(control.offer(lever));
  control.act();
  tick(lever, 30);
  assert.ok(sky.visible);
  control.reset();
  tick(lever, 200);
  assert.equal(calls.shock.length, 3);
  assert.ok(control.offer(lever));
  assert.equal(sky.visible, false);
});
