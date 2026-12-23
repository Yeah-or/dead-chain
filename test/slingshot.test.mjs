import test from 'node:test';
import assert from 'node:assert/strict';
import { Group, Scene, Vector3 } from 'three';
import { createDoings } from '../src/doings.js';
import { Site, createPlaces } from '../src/places.js';
import { LOCATIONS } from '../src/locations.js';
import { R } from '../src/sphere.js';

function rescue() {
  const site = new Site(LOCATIONS.find(s => s.id === 'canary'));
  site.spots = {
    cage: { x: 0, z: 0, y: 1, r: 2.5, home: [0, 1, 0] },
    perches: [[0, 2, 6], [2, 3, 8]],
  };
  const venue = (id, spots) => Object.assign(new Site(LOCATIONS.find(s => s.id === id)), { spots });
  const room = venue('room', { cans: [], buy: { x: 0, z: 0, near: 2 } });
  const tower = venue('times-square', { top: { x: 0, z: 0, y: 0, r: 2 } });
  const lounge = venue('lounge', { deck: { x: 0, z: 8, y: 1, near: 2 }, ball: { x: 0, z: 0, y: 3 } });
  const scene = new Scene(), sites = [site, room, tower, lounge], up = site.at(0, 0);
  const feet = up.clone().multiplyScalar(R), heading = site.forward.clone(), view = heading.clone();
  const hits = [], labels = [], sounds = [], zombie = {};
  let target = zombie;
  const game = createDoings(scene, { sites: { sites }, places: createPlaces(sites) }, {
    state: { grounded: true, alt: 0, stuck: 0 },
    heading, view, feet, dust() {}, announce() {}, peace: true,
    sound: { play(sound) { sounds.push(sound); }, music() {} },
    pip: {
      root: new Group(), gear: { lock: 0, step: 0, stride: 0, dance: 0, to: new Vector3() },
      palm: (i, out) => out.copy(feet).addScaledVector(up, .7).addScaledVector(site.right, i ? .3 : -.3),
    },
    enemies: {
      drop() { return 0; }, dance() {}, tire() {},
      aim: () => target,
      chest: (_, out) => out.copy(feet).addScaledVector(heading, 6).addScaledVector(up, 1),
      strike: (enemy, how) => { assert.equal(enemy, zombie); hits.push(how); return 'down'; },
    },
    onArm: label => labels.push(label),
  });
  const tick = seconds => {
    for (let i = 0; i < 60 * seconds; i++) { game.update(1 / 60, true, up); game.late(up); }
  };
  const action = expected => { assert.equal(game.offer(up), expected); game.act(up); };
  const move = (x, z, at = site) => {
    at.at(x, z, up); feet.copy(up).multiplyScalar(R);
    view.copy(at.forward); heading.copy(view); tick(.05);
  };
  move(0, 0);
  return {
    tick, hits, sounds, up, game, fire: () => game.fire(up), label: () => labels.at(-1),
    aim: on => { target = on ? zombie : null; },
    sling: scene.getObjectByName('Bentwood slingshot'), bird: scene.getObjectByName('Canary'),
    scene, room, tower, lounge, action, move, view, feet,
  };
}

function canaryRun(useFire = false) {
  const run = rescue();
  const { action, tick, game, hits, up, move } = run;
  action('Take the slingshot'); tick(.05);
  if (useFire) game.fire(up); else action('Shoot');
  tick(1.6);
  assert.deepEqual(hits, []);
  move(.6, 4.4); action('Pick it up'); tick(1);
  move(0, 0); action('Put it back');
  assert.equal(game.did('canary'), true);
  return run;
}

test('Unlimited combat before the catch, beside the fallen bird and on the return trip', () => {
  const { tick, hits, up, game, fire, label, move, action, aim, sling, bird, feet, scene, sounds, room, tower, view } = rescue();
  const count = scene.children.length;
  action('Take the slingshot'); tick(.05);
  const volley = () => {
    for (let i = 0; i < 6; i++) {
      const before = hits.length;
      assert.equal(game.shoots(up), 'Shoot');
      fire(); fire(); tick(1.1);
      assert.equal(hits.length, before + 1);
      assert.equal(hits.at(-1), 'stone');
      assert.equal(game.birdQuest, true);
      assert.match(label(), /∞/);
      assert.equal(sling.visible, true);
      assert.equal(scene.children.length, count);
    }
  };
  // Facing away from the perched bird still allows both a combat shot and a free shot.
  view.negate(); fire(); tick(1.1);
  assert.deepEqual(hits, ['stone']);
  aim(false); fire(); tick(1.1); aim(true);
  assert.equal(sounds.filter(s => s === 'slap').length, 2);
  assert.deepEqual(hits, ['stone']);
  move(0, 0, room); volley();
  assert.equal(game.offer(up), '');
  game.act(up);
  assert.equal(game.did('room'), false);
  // The bird takes priority over the same zombie only when squarely in view.
  move(0, 0); action('Shoot'); tick(1.6);
  assert.equal(hits.length, 7);
  assert.match(game.hint('canary'), /Pick up/);
  volley();
  move(.6, 4.4); action('Pick it up'); tick(1);
  move(0, 0, tower); volley();
  assert.equal(game.did('times-square'), false);
  assert.ok(bird.matrix.elements.every(Number.isFinite));
  const carried = new Vector3().setFromMatrixPosition(bird.matrix);
  assert.ok(carried.distanceTo(feet) < 2);
  game.reset(true); tick(.05); // a paid revive keeps both bird and task lock
  assert.equal(game.birdQuest, true);
  assert.match(label(), /∞/);
  assert.match(game.hint('canary'), /Return/);
  move(0, 0); action('Put it back'); tick(1.3);
  assert.equal(game.birdQuest, false);
  assert.match(label(), /Slingshot +3/);
  move(0, 0, room); action('Buy INJ');
  move(0, 0, tower);
  assert.equal(game.did('room'), true);
  assert.equal(game.did('times-square'), true);
  assert.match(label(), /Slingshot +3/);
});

test('Returning to a playing record cannot bypass the canary lock, and a fresh run releases it', () => {
  const { lounge, action, move, game, tick, label } = rescue();
  move(0, 8, lounge); action('Play the record');
  move(0, 0); action('Take the slingshot');
  move(0, -1, lounge); tick(11);
  assert.equal(game.did('lounge'), false);
  assert.equal(game.birdQuest, true);
  game.reset();
  assert.equal(label(), '');
  assert.equal(game.birdQuest, false);
  move(0, 8, lounge); action('Play the record');
  move(0, -1, lounge); tick(11);
  assert.equal(game.did('lounge'), true);
});

test('A miss during takeoff and a free shot during flight leave the next perch reachable', () => {
  const { action, game, tick, move, fire, aim, up, view, feet } = rescue();
  action('Take the slingshot'); aim(false);
  move(0, -12);
  assert.match(game.hint('canary'), /within 16 m/);
  move(0, 0); tick(2.45);
  action('Shoot'); tick(1.1);
  assert.match(game.hint('canary'), /land/);
  fire(); tick(1.1);
  const perch = game.waypoint('canary');
  assert.ok(perch.isVector3 && perch.length() > R);
  view.copy(perch).sub(feet);
  view.addScaledVector(up, -view.dot(up)).normalize();
  action('Shoot'); tick(1.6);
  move(2.6, 6.4);
  assert.equal(game.offer(up), 'Pick it up');
});

test('After the canary, three stones and one aimed throw exhaust the sling', () => {
  const { tick, hits, up, game, fire, label, aim, sling } = canaryRun();
  tick(1.3);
  assert.match(label(), /Slingshot +3/);
  for (let i = 0; i < 3; i++) {
    fire(); fire(); tick(1.1);
    assert.equal(game.offer(up), '');
    game.act(up);
    assert.equal(hits.length, i + 1);
    if (!i) { game.reset(true); tick(.05); assert.match(label(), /Slingshot +2/); }
  }
  aim(false); fire(); tick(.5);
  assert.equal(label(), 'Throw slingshot');
  assert.equal(sling.visible, true);
  const inHand = sling.matrix.clone();
  aim(true); fire(); tick(.2);
  assert.equal(sling.visible, true);
  assert.ok(sling.matrix.elements.every(Number.isFinite));
  assert.equal(sling.matrix.equals(inHand), false);
  tick(.5);
  assert.deepEqual(hits, ['stone', 'stone', 'stone', 'sling']);
  assert.equal(sling.visible, false);
  game.reset(true); tick(.05);
  assert.equal(sling.visible, false);
  assert.equal(game.offer(up), '');
  assert.equal(label(), ''); // his hands are empty now: nothing to pack, nothing to throw
  const before = hits.length; fire(); tick(1.1); fire(); tick(.5);
  assert.equal(label(), '');
  assert.equal(hits.length, before);
});

test('A revive during caging preserves the reward, a new run restores the quest', () => {
  const { tick, up, game, label, sling, fire } = canaryRun(true);
  game.reset(true); tick(.05);
  assert.match(label(), /Slingshot +3/);
  fire(); tick(.1); // interrupted before the stone leaves the pouch
  game.reset(true); tick(.05);
  assert.match(label(), /Slingshot +3/);
  assert.equal(game.offer(up), '');
  game.reset(); tick(.05);
  assert.equal(game.offer(up), 'Take the slingshot');
  assert.equal(sling.visible, true);
  assert.equal(label(), '');
});
