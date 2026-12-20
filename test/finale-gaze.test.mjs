import test from 'node:test';
import assert from 'node:assert/strict';
import { BufferGeometry, Group, Vector3 } from 'three';
import { createZombie } from '../src/zombie.js';
import { createBeast } from '../src/beast.js';

// Real rigs, no renderer needed. Both the globe's local vertical and camera
// heading can change while approaching the grove from different directions.
function setup(names, create) {
  const frame = new Group();
  frame.position.set(-122, 97, 67);
  frame.rotation.set(-1.31, .42, .8);
  const actor = create(Object.fromEntries(names.map(who => [who, Array(3).fill(new BufferGeometry())])));
  frame.add(actor.root);
  return { actor, frame };
}
function checkGaze(actor, seed) {
  const head = actor.bones.skull;
  const toward = seed.clone().sub(head.getWorldPosition(new Vector3()));
  assert.ok(head.getWorldDirection(new Vector3()).angleTo(toward) < .005);
}

test('humanoids and animals keep their faces on the moving seed as it rolls', () => {
  for (const [create, names] of [[createZombie, ['benny', 'nonja', 'santa', 'ninjacat', 'xiii', 'blockPale']], [createBeast, ['kira', 'ninja']]]) {
    const { actor, frame } = setup(names, create);
    for (const who of names) {
      actor.wear(who); actor.reset();
      actor.rig.scale.setScalar(create === createZombie ? 1.22 : .8);
      for (let i = 0; i <= 60; i++) {
        const t = i / 60;
        actor.update(1/60, create === createZombie ? 'shock' : 'greet', 1, 0, t);
        actor.root.rotation.y = -.12 + t * .32;
        const seed = frame.localToWorld(new Vector3(t - .5, .2 + 1.2 * (1-t)**2, 2.1 + t * 1.3));
        const start = actor.bones.skull.quaternion.clone();
        actor.watch(seed, 0);
        assert.ok(actor.bones.skull.quaternion.equals(start));
        actor.watch(seed);
        checkGaze(actor, seed);
      }
    }
  }
});

test('both hands stay around Pip’s heels during the dive as the head follows the seed', () => {
  const { actor, frame } = setup(['nonja'], createZombie);
  const size = 1.09;
  actor.rig.scale.setScalar(size);
  for (let i = 0; i <= 90; i++) {
    const t = Math.min(1, i / 60), landed = Math.max(0, i / 30 - 2);
    actor.update(1/60, 'grab', landed, 0, i / 60);
    actor.root.position.set(.12 * t, .31 + .5 * (1 - t*t), .4 * t);
    actor.root.rotation.x = 1.16 + .13 * t;
    const feet = frame.localToWorld(new Vector3(0, .18 * size * (1-t) + .06*t, 1.63 * size).add(actor.root.position));
    const seed = frame.localToWorld(new Vector3(.18 * t, 1 - .8 * t, 3.7 + t));
    actor.watch(seed); actor.catchFeet(feet);
    checkGaze(actor, seed);
    for (const [side, sign] of [['L', -1], ['R', 1]]) {
      const palm = actor.bones['hand' + side].localToWorld(new Vector3(0, -.083, 0));
      const target = new Vector3(sign * .23, 0, 0).applyQuaternion(frame.quaternion).add(feet);
      assert.ok(palm.distanceTo(target) < .01, 'unbroken grip on ' + side);
    }
    assert.ok(!actor.sword.visible && !actor.pistol.visible);
  }
});

test('the diver releases both feet, braces on the ground and stays focused', () => {
  const { actor, frame } = setup(['benny'], createZombie);
  actor.rig.scale.setScalar(1.09);
  actor.root.position.y = .31;
  actor.root.rotation.x = 1.29;
  const feet = frame.localToWorld(new Vector3(0, .37, 1.63 * 1.09));
  const seed = frame.localToWorld(new Vector3(-.2, .2, 5.3));
  const height = node => frame.worldToLocal(node.getWorldPosition(new Vector3())).y;
  for (let i = 0; i <= 30; i++) {
    actor.update(1/60, 'grab', 1, 0, i/60);
    actor.watch(seed);
    actor.catchFeet(feet, 1 - i/30);
    checkGaze(actor, seed);
    for (const side of ['L','R']) assert.ok(height(actor.bones['hand' + side]) > .03);
  }
  for (const side of ['L','R']) {
    assert.ok(height(actor.bones['hand' + side]) < .08);
    assert.ok(height(actor.bones['shin' + side]) < .16);
  }
});
