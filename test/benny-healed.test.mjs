import test from 'node:test';
import assert from 'node:assert/strict';
import { benny } from '../src/benny.js';
import { GLOW, PLAIN, skeleton, wardrobe } from '../src/zombie.js';

test('Benny keeps both eyes and a calm smile at every healed detail level', () => {
  const bones = skeleton();
  const living = wardrobe({ benny }, undefined, true).benny;
  // Building the healed outfit must not change ordinary pursuers.
  const undead = wardrobe({ benny }).benny;
  for (const [level, mesh] of living.entries()) {
    const { kind, skinIndex, color, position } = mesh.attributes;
    const original = undead[level].attributes;
    assert.ok(original.kind.array.includes(GLOW));
    assert.ok(!kind.array.includes(GLOW));
    assert.ok(position.count <= original.position.count);
    assert.ok(position.array.every(Number.isFinite));
    const eyes = new Set();
    for (let i = 0; i < kind.count; i++) {
      const joint = bones[skinIndex.getX(i)].name;
      assert.ok(joint !== 'scream' && joint !== 'pout');
      if (joint !== 'skull' || kind.getX(i) !== PLAIN) continue;
      const green = color.getY(i);
      if (green > .2 && green > 3 * color.getX(i) && green > 1.8 * color.getZ(i)) {
        eyes.add(Math.sign(position.getX(i)));
      }
    }
    assert.deepEqual(eyes, new Set([-1, 1]));
  }
});
