import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { R, anyTangent, walk, surfacePoint } from '../src/sphere.js';
import { createFinale } from '../src/finale.js';
import { impacts, pulseRing, seedFlight, setWave } from '../src/finale-effects.js';

test('The seed lands without tunnelling and rolls to the same rim from every trigger distance', () => {
  for (const from of [1.59, 1.8, 2.12]) {
    const state = {};
    let x = from;
    for (let i = 0; i <= 1200; i++) {
      seedFlight(from, i / 1200, state);
      assert.ok(state.x <= x + 1e-10 && state.y >= .203);
      x = state.x;
    }
    assert.ok(Math.abs(x - .655) < 1e-6);
    assert.ok(impacts.length === 3 && impacts.every(p => Math.abs(seedFlight(from, p, state).y - seedFlight(from, p + 1e-6, {}).y) < .0001));
  }
});

test('The spring front hugs the globe and disappears at the antipode', () => {
  const wave = pulseRing();
  for (let i = 1; i < 60; i++) {
    setWave(wave, R * Math.PI * i / 60, .8);
    const height = Math.hypot(wave.position.y + R, wave.scale.x) - R;
    assert.ok(wave.visible && height > 0 && height < 2);
  }
  setWave(wave, Math.PI * R, 1);
  assert.equal(wave.visible, false);
});

test('Ending holds the portrait, restores controls and reloads on a fresh run', t => {
  const before = { document: globalThis.document, Path2D: globalThis.Path2D, location: globalThis.location };
  t.after(() => Object.assign(globalThis, before));
  const noop = () => {}, ctx = new Proxy({}, { get: () => () => ({ addColorStop: noop }) });
  const buttons = {}, panel = { hidden: true };
  let end = 0, spring = 0, reloads = 0;
  globalThis.location = { reload() { reloads++; } };
  globalThis.Path2D = class {};
  globalThis.document = {
    createElement: () => ({ getContext: () => ctx }),
    getElementById: id => id === 'alive' ? panel : { addEventListener: (_, fn) => buttons[id] = fn, focus: noop, blur: noop },
  };
  for (const aspect of [9 / 16, 16 / 9]) {
    const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(58, aspect, .1, 900);
    const pip = { root: new THREE.Group(), gear: { to: new THREE.Vector3() } };
    pip.root.scale.setScalar(.74);
    let n = 0;
    const enemies = {
      stage: () => [],
      cast(who, up) {
        const man = { rig: new THREE.Group(), bones: { handL: new THREE.Group(), handR: new THREE.Group() } };
        return { who, n: n++, zombie: man, man, cast: {}, size: 1, up: up.clone(), exit: up.clone(), heading: up.clone() };
      },
    };
    const film = createFinale(scene, { pip, enemies, camera, sound: { play: noop }, world: {}, dust: noop, shake: noop, announce: noop, bloom: () => spring++, onEnd: () => end++ });
    const up = walk(film.heart, anyTangent(film.heart), 4.55), heading = new THREE.Vector3();
    film.warm(noop);
    film.arm();
    assert.ok(film.carry(.01, up, false, 0));
    film.begin(up);
    let high = 0;
    for (let i = 0; i < 995 && film.on; i++) {
      film.update(.05, i * .05);
      const at = film.where(up, heading);
      surfacePoint(up, at.alt, pip.root.position);
      film.shoot(camera.up);
      high = Math.max(high, camera.position.length() - R);
      assert.ok(camera.position.distanceTo(film.target) > .5);
      assert.ok(camera.fov > 20 && camera.fov < 85);
      assert.ok(Number.isFinite(camera.quaternion.w));
    }
    assert.ok(film.after && film.holdShot && high > 455 && !panel.hidden);
    assert.equal(film.cast.length, 8);
    const last = camera.fov;
    film.shoot(camera.up);
    assert.equal(last, camera.fov);
    assert.ok(scene.getObjectByName('First sprout').visible);
    assert.ok(!scene.getObjectByName('Last seed').visible);
    buttons.walk();
    assert.ok(!film.holdShot);
    buttons.anew();
  }
  assert.deepEqual([end, spring, reloads], [2, 2, 2]);
});
