import test from 'node:test';
import assert from 'node:assert/strict';
import { Group, Scene, Vector3 } from 'three';
import { createDoings } from '../src/doings.js';
import { Site, createPlaces } from '../src/places.js';
import { LOCATIONS } from '../src/locations.js';
import { R } from '../src/sphere.js';

function canaryRun(useFire = false) {
  const site = new Site(LOCATIONS.find(s => s.id === 'canary'));
  site.spots = {
    cage: { x: 0, z: 0, y: 1, r: 2.5, home: [0, 1, 0] },
    perches: [[0, 2, 6], [2, 3, 8]],
  };
  const scene = new Scene(), sites = [site], up = site.at(0, 0);
  const feet = up.clone().multiplyScalar(R), heading = site.forward.clone();
  const hits = [], labels = [], zombie = {};
  let target = zombie;
  const game = createDoings(scene, { sites: { sites }, places: createPlaces(sites) }, {
    state: { grounded: true, alt: 0, stuck: 0 },
    heading, view: heading.clone(), feet, dust() {}, announce() {}, sound: { play() {} },
    pip: {
      root: new Group(), gear: { lock: 0, step: 0, stride: 0, to: new Vector3() },
      palm: (i, out) => out.copy(feet).addScaledVector(up, .7).addScaledVector(site.right, i ? .3 : -.3),
    },
    enemies: {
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
  const move = (x, z) => { site.at(x, z, up); feet.copy(up).multiplyScalar(R); tick(.05); };
  move(0, 0);
  action('Take the slingshot'); tick(.05);
  if (useFire) game.fire(up); else action('Shoot');
  tick(1.6);
  assert.deepEqual(hits, []);
  move(.6, 4.4); action('Pick it up'); tick(1);
  move(0, 0); action('Put it back');
  assert.equal(game.did('canary'), true);
  return {
    tick, hits, up, game, fire: () => game.fire(up), label: () => labels.at(-1),
    aim: on => { target = on ? zombie : null; },
    sling: scene.getObjectByName('Bentwood slingshot'),
  };
}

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
