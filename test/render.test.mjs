import test from 'node:test';
import assert from 'node:assert/strict';
import { HalfFloatType, UnsignedByteType, ShaderChunk, ShaderLib } from 'three';
import { sceneFormat } from '../src/render.js';
import { water } from '../src/materials.js';

test('MSAA samples must be supported by colour and depth buffers', () => {
  const gl = {
    RGBA16F: [4,2], RGBA8: [4], DEPTH_COMPONENT24: [4,2],
    getExtension: () => true, getInternalformatParameter: (_, f) => f,
  };
  assert.deepEqual(sceneFormat(gl), { type: HalfFloatType, samples: 4, reduced: 2 });
  gl.DEPTH_COMPONENT24 = [2];
  assert.equal(sceneFormat(gl).samples, 2);
  gl.getExtension = () => false;
  assert.deepEqual(sceneFormat(gl), { type: UnsignedByteType, samples: 0, reduced: 0 });
});

test('Three and the pool share radial fog in view space', () => {
  // Guard against a Three update leaving one side of the varying unpatched.
  for (const stage of ['vertex', 'fragment']) {
    const declarations = ShaderChunk['fog_pars_' + stage];
    assert.match(declarations, /varying vec3 vFogView;/);
    assert.doesNotMatch(declarations, /vFogDepth/);
  }
  assert.match(ShaderChunk.fog_vertex, /vFogView = mvPosition.xyz/);
  assert.match(ShaderChunk.fog_fragment, /length\(vFogView\)/);
  const pool = water();
  assert.ok(pool.fog && pool.uniforms.fogColor && pool.uniforms.fogDensity);
  for (const shader of [ShaderLib.standard, pool]) {
    assert.match(shader.vertexShader, /#include <fog_vertex>/);
    assert.match(shader.fragmentShader, /#include <fog_fragment>/);
  }
  pool.dispose();
});
