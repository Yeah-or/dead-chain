import test from 'node:test';
import assert from 'node:assert/strict';
import { ShaderLib } from 'three';
import { cutsGround, groundMaterial, uniforms, updateImpacts } from '../src/materials.js';

test('terrain compacts live orders in slot order and preserves both moving radii', () => {
  uniforms.uTime.value = 20;
  const hits = uniforms.uHits.value;
  const ages = [1.5, 10, 0, 2.41, 2.39, .6, 6, 5];
  ages.forEach((age, i) => hits[i].set(i, i + 1, -i, 20 - age));
  updateImpacts();
  assert.equal(uniforms.uImpactN.value, 4);
  for (const [i, slot] of [0, 2, 4, 5].entries()) {
    const age = 20 - Math.fround(hits[slot].w);
    const [x, y, z, fade] = uniforms.uImpact.value[i].toArray();
    assert.deepEqual([x, y, z], [slot, slot + 1, -slot]);
    assert.ok(Math.abs(fade - (1 - age / 2.4) ** 2) < 1e-7);
    const [r, s] = uniforms.uRadii.value[i].toArray();
    assert.ok(Math.abs(r - 6.5 * (1 - Math.exp(-age * 2.6))) < 1e-7);
    assert.ok(Math.abs(s - 3.6 * (1 - Math.exp(-age * 2))) < 1e-7);
  }
  uniforms.uTime.value += 3;
  updateImpacts();
  assert.equal(uniforms.uImpactN.value, 0);
  const shader = { ...ShaderLib.standard, uniforms: {} };
  const mat = groundMaterial({});
  mat.onBeforeCompile(shader);
  for (const name of ['uOpenings','uImpactN','uImpact','uRadii']) assert.equal(shader.uniforms[name], uniforms[name]);
  assert.match(shader.fragmentShader, /i < uImpactN/);
  assert.doesNotMatch(shader.fragmentShader, /uHits/);
  mat.dispose();
});

test('terrain fast paths retain branches that contribute outside the main cracks', () => {
  const smooth = (a, b, x) => {
    const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };
  // The side-crack term is independent of zone around a recent landing.
  function effects(zone, ridge, twig, fine, scorch, fast) {
    if (fast && zone === 0) ridge = 1;
    const halo = smooth(.1, 0, ridge) * zone;
    if (fast && !(ridge < .2 || scorch > 0)) twig = 1;
    const twigs = smooth(.02, .004, twig) * smooth(.2, .03, ridge) * zone;
    const packet = fast && !(halo > 0 || twigs > 0) ? 0 : .67;
    return [
      smooth(.03, .09, ridge + (fine - .5) * .03 + (1 - zone)),
      smooth(.04, .01, ridge) * zone,
      smooth(.07, .012, twig) * scorch,
      (smooth(.013, .003, ridge) * zone + twigs + halo + smooth(.0055, .001, ridge) * zone) * packet,
    ];
  }
  for (const zone of [0, .001, .5, 1]) for (const ridge of [-.011, .005, .013, .07, .1, .19, .2, .511])
    for (const twig of [0, .005, .02, .07, .5]) for (const fine of [0, .5, 1])
      for (const scorch of [0, .3]) {
        const args = [zone, ridge, twig, fine, scorch];
        assert.deepEqual(effects(...args, false), effects(...args, true));
      }
});


test('solid terrain skips discard only outside all active pit volumes', () => {
  const a = groundMaterial({}), b = groundMaterial({}, true);
  const normal = { ...ShaderLib.standard, uniforms: {} }, solid = { ...ShaderLib.standard, uniforms: {} };
  a.onBeforeCompile(normal); b.onBeforeCompile(solid);
  assert.notEqual(a.customProgramCacheKey(), b.customProgramCacheKey());
  assert.match(normal.fragmentShader, /inPit\(vWP, .6\)\) discard/);
  assert.doesNotMatch(solid.fragmentShader, /discard;/);
  const box = { min: {x:0, y:0, z:0}, max: {x:1, y:1, z:1} };
  const pits = [{x:3,y:0,z:0,w:1}, {x:1.4,y:-.4,z:1.4,w:1}];
  assert.equal(cutsGround(box, pits, 0), false);
  assert.equal(cutsGround(box, pits, 1), false);
  assert.equal(cutsGround(box, pits, 2), true);
  for (const axis of ['x','y','z']) for (const d of [-.77, 1.77]) {
    assert.equal(cutsGround(box, [{x:0,y:0,z:0,w:1,[axis]:d}], 1), true);
  }
  a.dispose(); b.dispose();
});
