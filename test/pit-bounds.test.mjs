import test from 'node:test';
import assert from 'node:assert/strict';
import { ShaderLib } from 'three';
import { HOLES, uniforms, updatePitBounds, weathered, groundMaterial, grassMaterial } from '../src/materials.js';
import { rng } from '../src/sphere.js';

test('each uploaded box encloses every full grass cut, even after regrouping', () => {
  const pits = uniforms.uPits.value, boxes = uniforms.uPitBounds.value;
  const rand = rng(41), f = Math.fround;
  for (const n of [0, 1, 5, 6, 12, 13, 24, 7, 20, 0]) {
    uniforms.uPitN.value = n;
    // Inactive slots can contain arbitrary data from past camera positions.
    for (let i = 0; i < HOLES; i++) {
      if (i >= n) pits[i].setScalar(NaN);
      else pits[i].set(rand() * 380 - 190, rand() * 380 - 190, rand() * 380 - 190, (rand() * 4) ** 2);
    }
    const previous = pits.map(p => p.toArray());
    updatePitBounds();
    assert.deepEqual(pits.map(p => p.toArray()), previous);
    if (n < 6) continue;
    for (let i = 0; i < n; i++) {
      const p = pits[i], box = i < HOLES / 2 ? 0 : 2;
      for (const axis of ['x', 'y', 'z']) {
        const offset = Math.abs(f(p[axis]) - f(boxes[box][axis]));
        assert.ok(f(offset + Math.sqrt(f(p.w))) < f(boxes[box + 1][axis]));
      }
    }
  }
});

test('terrain, floors and blades share the camera bounds and retain their own cut radii', () => {
  for (const [mat, grass] of [[groundMaterial({}), false], [weathered({ floor: true }), false], [grassMaterial(), true]]) {
    const shader = { ...(grass ? ShaderLib.lambert : ShaderLib.standard), uniforms: {} };
    mat.onBeforeCompile(shader);
    for (const key of ['uPits', 'uPitN', 'uPitBounds']) assert.equal(shader.uniforms[key], uniforms[key]);
    const code = grass ? shader.vertexShader : shader.fragmentShader;
    assert.equal(code.match(/bool inPit\(/g)?.length, 1);
    assert.match(code, grass ? /inPit\(root, 1\.\)/ : /inPit\(vWP, \.6\)/);
    mat.dispose();
  }
});
