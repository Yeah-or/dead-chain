import test from 'node:test';
import assert from 'node:assert/strict';
import { ShaderChunk, ShaderLib, Texture } from 'three';
import { cutsGround, groundMaterial, grassMaterial, weathered, leafy, lettering, uniforms } from '../src/materials.js';
import { R } from '../src/sphere.js';
import { cloak, wardrobe } from '../src/zombie.js';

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

test('Grass-only pit fringes keep solid terrain while ground cuts remain conservative', () => {
  const patch = { min: {x:0, y:0, z:0}, max: {x:1, y:1, z:1} };
  for (const w of [.01, .2, 1, 9, 36]) {
    const cut = x => cutsGround(patch, [{ x, y:.5, z:.5, w }], 1);
    assert.equal(cut(-Math.sqrt(.6 * w)), true);
    assert.equal(cut(-Math.sqrt(.9 * w)), false);
  }
});

test('Snow saturation preserves the original two-octave coverage including warm veins', () => {
  const { fragmentShader: f } = compile(groundMaterial({}, true));
  assert.match(f, /if \(snow < 1\.\) \{\s+vec3 soil/);
  assert.ok(f.indexOf('lean = mix(leanS') < f.indexOf('if (snow < 1.)'));
  for (let i = 0; i <= 100; i++) for (const mid of [0, .5, 1]) for (const fine of [0, .5, 1]) {
    const a = i / 100 * .66, lift = (mid - .5) * .16, erosion = (fine - .5) * .22;
    for (const b of [0, .001, .17, .34]) for (const melt of [0, .5, 1]) {
      const base = smooth(.24, .4, a + b + lift - erosion) * melt;
      const drift = a + (a + lift - erosion < .401 ? b : 0);
      const fast = melt > 0 ? smooth(.24, .4, drift + lift - erosion) * melt : 0;
      assert.equal(fast, base);
    }
  }
});

test('wave, wake and scratch skips leave no visible terms outside their masks', () => {
  const { fragmentShader: ground } = compile(groundMaterial({}));
  assert.match(ground, /waveLimit = \(uWaveR \+ 5\.3\)/);
  assert.match(ground, /if \(gap < 4\.7\) front/);
  for (const gap of [-5.3 + .55, 4.7]) assert.equal(Math.fround(Math.exp(-5 * gap * gap)), 0);
  assert.ok(-5.3 + .55 < 0); // no wake in front of the displaced wave
  const { fragmentShader: paint } = compile(weathered({ worn: .7 }));
  assert.match(paint, /if \(nick < \.016\) scratches/);
  assert.match(paint, /if \(nick2 < \.013\) scratches/);
  for (const [edge,inner] of [[.016,.004],[.013,.003]]) {
    for (const nick of [0, inner, edge - .0001, edge, edge + .0001, .5]) {
      const mask = smooth(edge, inner, nick);
      assert.equal(nick < edge ? mask : 0, mask);
    }
  }
});

test('only zero-weight skin and clothing samples can be skipped in a close pack', () => {
  wardrobe({});
  const { fragmentShader: f } = compile(cloak);
  assert.match(f, /if \(micro > 0\.\) grain = vnoise/);
  assert.match(f, /if \(vessel < \.047\) \{\s+vein =/);
  assert.match(f, /if \(sick > 0\.\) \{\s+float dirt/);
  for (const vessel of [0, .014, .03, .046999, .047, .047001, .5]) {
    for (const sick of [0, .1, .5, 1]) {
      const mask = (1 - smooth(.014, .047, vessel)) * sick;
      assert.equal(sick > 0 && vessel < .047 ? mask : 0, mask);
    }
  }
});

test('stones that differ only in their numbers share one shader, so far fewer have to be built on a first visit', () => {
  const one = weathered({ bump: .02, scale: 5, moss: .3, worn: .4, glow: .1, snow: -.2 }), other = weathered({ bump: .06, scale: 1.3, moss: .6, worn: 1, glow: .42, snow: .18 });
  assert.equal(one.customProgramCacheKey(), other.customProgramCacheKey());
  const a = compile(one), b = compile(other);
  assert.equal(a.fragmentShader, b.fragmentShader); assert.equal(a.vertexShader, b.vertexShader);
  assert.deepEqual(b.uniforms.uGrain.value.toArray(), [1.3, 2.86, .06, .18]);
  // What changes the text has to change the key
  for (const odd of [{ worn: 0 }, { glow: 0 }, { moss: 0 }, { floor: true }, { paint: '#fff' }, { decay: 1 }, { decay: 1, rust: 1 }, { turn: 1 }, { turn: -1 }]) {
    assert.notEqual(weathered({ moss: .3, worn: .4, glow: .1, ...odd }).customProgramCacheKey(), one.customProgramCacheKey());
  }
});
