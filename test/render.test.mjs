import test from 'node:test';
import assert from 'node:assert/strict';
import { HalfFloatType, RGBFormat, UnsignedByteType, UnsignedInt101111Type, ShaderChunk, ShaderLib } from 'three';
import { createPipeline, sceneFormat } from '../src/render.js';
import { water } from '../src/materials.js';

test('MSAA samples must be supported by colour and depth buffers', () => {
  const gl = {
    RGBA16F: [4,2], R11F_G11F_B10F: [4,2], RGBA8: [4], DEPTH_COMPONENT24: [4,2],
    getExtension: () => true, getInternalformatParameter: (_, f) => f,
  };
  assert.deepEqual(sceneFormat(gl), { type: HalfFloatType, compact: true, samples: 4, reduced: 2 });
  // Never trade smoothing for the smaller format, and never use it where it cannot be drawn to
  gl.R11F_G11F_B10F = [2];
  assert.equal(sceneFormat(gl).compact, false);
  gl.R11F_G11F_B10F = [4,2]; gl.getExtension = (name) => name !== 'EXT_color_buffer_float';
  assert.deepEqual(sceneFormat(gl), { type: HalfFloatType, compact: false, samples: 4, reduced: 2 });
  gl.getExtension = () => true;
  gl.DEPTH_COMPONENT24 = [2];
  assert.equal(sceneFormat(gl).samples, 2);
  gl.getExtension = () => false;
  assert.deepEqual(sceneFormat(gl), { type: UnsignedByteType, compact: false, samples: 0, reduced: 0 });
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

test('HDR and MSAA are preserved while only colour is resolved for postprocessing', () => {
  const targets = [];
  const pipe = createPipeline({
    getContext: () => ({ getExtension: () => true, getInternalformatParameter: () => [4, 2] }),
    setRenderTarget: t => { if (t?.depthBuffer) targets.push(t); },
    render() {},
  });
  pipe.warm(); pipe.setSize(1280, 720); pipe.render();
  assert.equal(targets.length, 2);
  for (const t of targets) {
    assert.equal(t.texture.type, UnsignedInt101111Type);
    assert.equal(t.texture.format, RGBFormat);
    assert.equal(t.samples, 4);
    assert.equal(t.resolveDepthBuffer, false);
    assert.equal(t.storeMultisampledDepthBuffer, false);
  }
  assert.match(ShaderChunk.lights_physical_pars_fragment, /#ifndef USE_CLEARCOAT\s+if \(dotNL <= 0.0 \|\| !directLight.visible\) return;/);
});

test('all five PCF samples retain their radial and angular offsets', () => {
  const shader = ShaderChunk.shadowmap_pars_fragment;
  const taps = [...shader.matchAll(/tapRotation \* vec2\(([-.\d]+), ([-.\d]+)\)/g)];
  assert.equal(taps.length, 5);
  assert.match(shader, /mat2\(cos\(phi\), sin\(phi\), -sin\(phi\), cos\(phi\)\)/);
  for (let i = 0; i < taps.length; i++) {
    const [, x, y] = taps[i], r = Math.sqrt((i + .5) / 5);
    for (let phi = 0; phi < 6.29; phi += .13) {
      const a = i * 2.399963229728653 + phi;
      assert.ok(Math.abs(x * Math.cos(phi) - y * Math.sin(phi) - r * Math.cos(a)) < 1e-9);
      assert.ok(Math.abs(y * Math.cos(phi) + x * Math.sin(phi) - r * Math.sin(a)) < 1e-9);
    }
  }
  assert.match(ShaderChunk.lights_fragment_begin, /directLight.visible && dot\(geometryNormal/);
  assert.match(ShaderChunk.lights_pars_begin, /pointLight.distance > 0.0 && dot\(lVector/);
});
