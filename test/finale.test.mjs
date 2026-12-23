import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { R, anyTangent, walk, surfacePoint } from '../src/sphere.js';
import { LEAP, GRAB, RELEASE, LAND, PLANT, BEAM, WIDE, AWAY, HOME, HEAL, HERO, REST, END } from '../src/last-chase.js';
import { uniforms } from '../src/materials.js';
import { createFinale } from '../src/finale.js';
import { impacts, pulseRing, seedFlight, setWave } from '../src/finale-effects.js';

test('The seed always advances, skips three times and only sinks into the lit soil', () => {
  for (const from of [1.59, 1.8, 2.12]) {
    const state = {};
    let x = from;
    for (let i = 0; i <= 1200; i++) {
      seedFlight(from, i / 1200, state);
      if (i) assert.ok(x - state.x > 1e-5, 'seed must never stall');
      if (state.x >= .125) assert.ok(state.y >= .203);
      else assert.ok(state.y >= .05);
      x = state.x;
    }
    assert.ok(Math.hypot(x, state.z) < 1e-6);
    assert.ok(state.y < .15);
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

test('Ending holds the flag above the sprout, restores controls and reloads on a fresh run', t => {
  const oldRadius = uniforms.uLifeR.value;
  t.after(() => { uniforms.uLifeR.value = oldRadius; });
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
  assert.equal(GRAB - LEAP, 3);
  assert.ok(GRAB < RELEASE && RELEASE < LAND && LAND < PLANT);
  for (const aspect of [390 / 844, 9 / 16, 16 / 9]) {
    const cues = [], score = [], breaks = [], trunks = [];
    const compact = aspect === 9 / 16;
    const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(58, aspect, .1, 900);
    const pip = { fracture: t => breaks.push(t), root: new THREE.Group(), gear: { to: new THREE.Vector3() } };
    pip.root.scale.setScalar(.74);
    let n = 0, healed = 0, dismissed = 0;
    const enemies = {
      sparse: compact,
      // Exercise a full chase without Benny, a pack that already has him,
      // and the empty preview where he can catch Pip himself.
      stage() {
        if (aspect > 1) return [];
        return Array.from({ length: compact ? 12 : 20 }, (_, i) =>
          this.cast(compact && i === 1 ? 'benny' : 'nonja', film.heart));
      },
      dismiss() { dismissed++; },
      cast(who, up) {
        const man = { rig: new THREE.Group(), bones: { handL: new THREE.Group(), handR: new THREE.Group() },
          mend(on) { if (who === 'benny' && on) healed++; } };
        return { who, n: n++, zombie: man, man, cast: {}, size: 1, up: up.clone(), exit: up.clone(), heading: up.clone() };
      },
    };
    const sky = new THREE.Group();
    const film = createFinale(scene, { pip, enemies, camera, sound: { play: name => cues.push(name), prepareAnthem: () => cues.push('prepare'), anthem: t => score.push(t) }, world: { sky, solids: { add: o => trunks.push(o) } }, dust: noop, shake: noop, announce: noop, bloom: () => spring++, onEnd: () => end++ });
    const up = walk(film.heart, anyTangent(film.heart).applyAxisAngle(film.heart, aspect * 4), 4.55), heading = new THREE.Vector3();
    const space = scene.getObjectByName('Orbital sky');
    film.warm(() => assert.ok(space.visible));
    assert.ok(!space.visible && sky.visible);
    const [galaxy, stars] = space.children;
    assert.equal(galaxy.material.uniforms.uFade, stars.material.uniforms.uFade);
    for (const mesh of [galaxy, stars]) assert.ok(mesh.material.depthTest && !mesh.material.depthWrite);
    const guide = scene.getObjectByName('Grove guide');
    const beam = scene.getObjectByName('Spring beam');
    const flag = scene.getObjectByName('Victory flag');
    const meadow = scene.getObjectByName('Rest in the grove');
    const butterfly = scene.getObjectByName('First butterfly');
    const plant = scene.getObjectByName('First sprout').children[0];
    film.arm();
    assert.ok(guide.visible && !beam.visible && !flag.visible);
    assert.ok(guide.material.uniforms.uSize.value.x <= 16);
    assert.ok(film.carry(.01, up, false, 0));
    assert.ok(guide.material.uniforms.uSize.value.x < 3);
    const seed = scene.getObjectByName('Last seed');
    film.suspend();
    assert.ok(film.armed && !seed.visible && !pip.gear.reach);
    film.reset();
    assert.ok(seed.visible);
    film.begin(up);
    assert.equal(film.cast.filter(e => e.who === 'benny').length, 1);
    assert.deepEqual(film.cast.filter(e => e.cast.featured).map(e => e.who), ['benny']);
    assert.equal(dismissed, aspect < 1 && !compact ? 1 : 0);
    const right = new THREE.Vector3(), basis = new THREE.Matrix4(), screen = new THREE.Vector3();
    const tilt = new THREE.Vector3(1,0,0), q = new THREE.Quaternion();
    let previousRadius = Infinity, contact = false, contactReleased = false, falling = false;
    const dt = compact ? 1/24 : aspect > 1 ? 1/60 : 1/30;
    const greenAt = compact ? HEAL + .35 : HEAL - .5;
    let high = 0, previousFade = 0, starsInView = 0;
    for (let i = 0; i < Math.ceil(END / dt) + 1 && film.on; i++) {
      uniforms.uLifeR.value = (film.time + dt < greenAt ? 21 : 23) + Math.PI * R;
      film.update(dt, i * dt);
      const time = film.time;
      assert.equal(healed, Number(time >= HEAL && time >= greenAt));
      const at = film.where(up, heading);
      surfacePoint(up, at.alt, pip.root.position);
      pip.root.quaternion.setFromRotationMatrix(basis.makeBasis(right.crossVectors(up, heading), up, heading));
      pip.root.quaternion.multiply(q.setFromAxisAngle(tilt, at.pitch));
      film.shoot(camera.up);
      camera.updateMatrixWorld();
      const fade = galaxy.material.uniforms.uFade.value;
      assert.equal(space.visible, fade > 0);
      assert.equal(sky.visible, fade < 1);
      if (time < WIDE || time >= HOME) assert.equal(fade, 0, 'daylight on the ground, including the flag shot');
      if (time < HOME) assert.ok(fade >= previousFade && fade - previousFade < .1, 'smooth ascent');
      if (time > AWAY + 3 && time < HOME) assert.equal(fade, 1, 'no daytime sky behind the globe');
      previousFade = fade;
      if (time >= HOME - .5 && time < HOME - .5 + dt) {
        // Count projected stars that clear even the tallest bits of skyline.
        const p = stars.geometry.attributes.position, cross = new THREE.Vector3();
        for (let i = 0; i < p.count; i++) {
          screen.fromBufferAttribute(p, i).applyQuaternion(space.quaternion);
          if (cross.crossVectors(screen, camera.position).length() < R + 27) continue;
          screen.add(camera.position).project(camera);
          if (Math.abs(screen.x) < 1 && Math.abs(screen.y) < 1 && Math.abs(screen.z) < 1) starsInView++;
        }
      }
      if (time >= 30.5 && time < 30.5 + dt) {
        const benny = film.cast.find(e => e.who === 'benny');
        surfacePoint(benny.up, benny.alt + 1.68 * benny.size, screen).project(camera);
        assert.ok(Math.abs(screen.x) < .94 && Math.abs(screen.y) < .94 && Math.abs(screen.z) < 1,
          'Benny framed at ' + aspect + ' ' + screen.toArray());
      }
      if (time > LEAP && time < LAND) assert.ok(at.air);
      if (time > GRAB && time < RELEASE) {
        const held = film.cast.filter(e => e.cast.grip);
        assert.equal(held.length, 1);
        assert.ok(held[0].at.x > at.x && held[0].cast.pitch > 1 && held[0].alt > .5);
        assert.ok(seed.position.distanceTo(pip.root.localToWorld(pip.gear.to.clone())) < .001);
        contact = true;
      }
      if (time > RELEASE && time < PLANT) {
        const radius = seed.position.angleTo(film.heart) * R;
        assert.ok(radius < previousRadius, 'unbroken motion while the camera cuts');
        previousRadius = radius;
        assert.ok(seed.visible);
        for (const e of film.cast) assert.ok(e.cast.watch.distanceTo(seed.position) < .001);
        if (time < LAND) falling = true;
        if (time > LAND + .8) {
          assert.ok(!at.air && at.pitch > 1 && at.mood.watch);
          assert.ok(film.cast.every(e => !e.cast.grip));
          contactReleased = true;
        }
      }
      if (time > LEAP && time < PLANT - .12) {
        screen.copy(seed.position).project(camera);
        assert.ok(Math.abs(screen.x) < .94 && Math.abs(screen.y) < .82,
          'seed in frame at ' + time.toFixed(2) + ' aspect ' + aspect + ' ' + screen.toArray());
      }
      if (time >= PLANT) assert.ok(!seed.visible);
      if (time < PLANT) assert.ok(!plant.visible);
      if (time < PLANT + 1) assert.ok(breaks.at(-1) < 0, 'no cracks until the leaves open');
      if (time > PLANT + 1 && time < BEAM) assert.ok(plant.visible && plant.children[0].scale.y > .6);
      if (time < BEAM) assert.ok(!beam.visible);
      if (time > BEAM + .3 && time < WIDE) assert.ok(beam.visible && beam.children[0].scale.y > .4);
      if (time < WIDE) assert.ok(!flag.visible && !score.length);
      if (time > HERO + 9.24 && time < REST) {
        assert.ok(flag.visible);
        const cloth = flag.getObjectByName('Injective silk');
        cloth.updateWorldMatrix(true, false);
        const p = cloth.geometry.attributes.position;
        const nx = cloth.geometry.parameters.widthSegments;
        for (const vertex of [0, nx, p.count - nx - 1, p.count - 1]) {
          screen.fromBufferAttribute(p, vertex).applyMatrix4(cloth.matrixWorld).project(camera);
          assert.ok(Math.abs(screen.x) < .98 && Math.abs(screen.y) < .82, `flag at ${time.toFixed(2)} aspect ${aspect} ${screen.toArray()}`);
        }
      }
      assert.equal(meadow.visible, time >= REST);
      if (time > REST + 2) {
        assert.equal(at.mood.rest, 1);
        butterfly.getWorldPosition(screen).project(camera);
        assert.ok(Math.abs(screen.x) < .96 && Math.abs(screen.y) < .82,
          'butterfly framed at ' + time.toFixed(2) + ' aspect ' + aspect + ' ' + screen.toArray());
        if (time >= REST + 6.6) assert.equal(at.mood.peace, 1);
      }
      if (time > BEAM + .4) assert.ok(film.cast.every(e => !e.cast.watch));
      high = Math.max(high, camera.position.length() - R);
      assert.ok(camera.position.distanceTo(film.target) > .5);
      assert.ok(camera.fov > 20 && camera.fov < (aspect > 1 ? 85 : 112));
      assert.ok(Number.isFinite(camera.quaternion.w));
    }
    assert.ok(film.after && film.holdShot && high > 455 && !panel.hidden);
    assert.ok(starsInView > 180, 'visible stars at aspect ' + aspect + ': ' + starsInView);
    assert.ok(contact && falling && contactReleased);
    assert.equal(film.cast.length, compact ? 12 : 20);
    const marks = film.cast.map(e => e.at);
    assert.ok(marks.filter(a => a.x > 4).length >= 4);
    assert.ok(marks.some(a => a.x < 0) && marks.some(a => a.z < -1) && marks.some(a => a.z > 1));
    for (const cue of ['leapScore', 'caught', 'seedScore', 'land', 'rootScore', 'fracture', 'prepare']) {
      assert.equal(cues.filter(s => s === cue).length, 1, cue);
    }
    assert.ok(score[0] >= 0 && score[0] <= dt);
    assert.equal(score.at(-1), END - WIDE);
    assert.ok(!cues.includes('dawnScore'));
    assert.ok(!cues.includes('rope') && film.cast.every(e => e.cast.pose !== 'hoist'));
    assert.ok(breaks.some(t => t > .54 && t < .6));
    const last = camera.fov;
    film.shoot(camera.up);
    assert.equal(last, camera.fov);
    assert.ok(scene.getObjectByName('First sprout').visible);
    assert.ok(!scene.getObjectByName('Last seed').visible);
    assert.equal(trunks.length, 1);
    assert.ok(trunks[0].dir.equals(film.heart) && trunks[0].h > 40);
    buttons.walk();
    assert.ok(flag.visible && plant.visible && !meadow.visible);
    assert.ok(!film.holdShot);
    buttons.anew();
  }
  assert.deepEqual([end, spring, reloads], [3, 3, 3]);
});
