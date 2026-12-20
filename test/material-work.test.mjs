import test from 'node:test';
import assert from 'node:assert/strict';
import { ShaderChunk, ShaderLib, Texture } from 'three';
import { groundMaterial, grassMaterial, weathered, leafy, lettering, uniforms } from '../src/materials.js';
import { R } from '../src/sphere.js';

function compile(material) {
  const shader = { ...(material.isMeshLambertMaterial ? ShaderLib.lambert : ShaderLib.standard), uniforms: {} };
  material.onBeforeCompile(shader);
  material.dispose();
  return shader;
}

test('Lit programs reuse view coordinates and the exact diffuse texel for matching emissive maps', () => {
  const map = new Texture(), other = new Texture();
  for (const lib of [ShaderLib.standard, ShaderLib.lambert]) {
    assert.match(lib.vertexShader, /vViewPosition = - mvPosition.xyz/);
  }
  assert.match(ShaderChunk.fog_pars_fragment, /#define vFogView \(-vViewPosition\)/);
  assert.match(ShaderChunk.map_fragment, /vec4 sampledDiffuseColor = texture2D\( map, vMapUv \)/);
  for (const mat of [leafy({ map }), lettering(map)]) {
    const { fragmentShader } = compile(mat);
    assert.match(fragmentShader, /totalEmissiveRadiance \*= sampledDiffuseColor.rgb;/);
    assert.doesNotMatch(fragmentShader, /#include <emissivemap_fragment>/);
  }
  const separate = compile(leafy({ map }, { emissiveMap: other }));
  assert.match(separate.fragmentShader, /#include <emissivemap_fragment>/);
  map.dispose(); other.dispose();
});

function smooth(lo, hi, x) {
  const k = Math.max(0, Math.min(1, (x - lo) / (hi - lo)));
  return k * k * (3 - 2 * k);
}

test('Snow bounds hold at both noise extremes and bump derivatives precede the covered-surface shortcut', () => {
  // The texture is a convex interpolation of non-negative binary16 samples.
  assert.ok(uniforms.uNoise.value.image.data.every(v => v <= 0x3c00));
  for (const slope of [-1, .098, .099, .1, .7, 1.12, 1.121, 1.122, 1.5]) {
    for (const noise of [0, .001, .4, .8, .9999, 1]) {
      const snow = smooth(.5, .72, slope + (noise - .5) * .8);
      const bounded = slope < .099 ? 0 : slope > 1.121 ? 1 : snow;
      assert.equal(snow, bounded);
    }
  }
  const { fragmentShader: f } = compile(weathered({ worn: .8, floor: true }));
  const bump = f.indexOf('normal = bumpNormal('), guard = f.indexOf('if (snow < 1.)');
  assert.ok(bump >= 0 && guard > bump && f.indexOf('float grime') > guard);
  assert.match(f, /if \(snow > 0\.\) snow = snow \* smoothstep/);
});

test('Distant impact tails and inactive wave fronts are zero, while side cracks retain their full reach', () => {
  const { fragmentShader: f } = compile(groundMaterial({}));
  const cutoff = Number(f.match(/if \(dot\(delta, delta\) > ([.\d]+)\) continue;/)[1]);
  const nearest = Math.sqrt(cutoff) * R - .55 * .35;
  // The fastest outward ring has the broadest Gaussian.
  assert.equal(Math.fround(Math.exp(-34 * (nearest - 6.5) ** 2)), 0);
  assert.equal(smooth(5.5, .4, nearest), 0);
  assert.match(f, /if \(ridge < \.212\) ridge \+=/);
  const minRidge = .212 - .5 * .022;
  assert.equal(smooth(.2, .03, minRidge), 0);
  assert.equal(smooth(.03, .09, minRidge - .5 * .03), 1);
  const { vertexShader } = compile(grassMaterial());
  for (const shader of [vertexShader, f]) {
    assert.match(shader, /if \(uWaveR < 46\.\)/);
    assert.match(shader, /smoothstep\(46\., 6\., uWaveR\)/);
  }
});
