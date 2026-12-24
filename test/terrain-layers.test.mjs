import assert from 'node:assert/strict';
import test from 'node:test';
import { ShaderLib } from 'three';
import { groundMaterial } from '../src/materials.js';

function smooth(lo, hi, value) {
  const t = Math.max(0, Math.min(1, (value - lo) / (hi - lo)));
  return t*t*(3 - 2*t);
}

test('terrain skips only zero-weight layers and keeps original mip gradients', () => {
  for (const solid of [true, false]) {
    const mat = groundMaterial({}, solid);
    assert.equal(mat.metalness, 0);
    assert.equal(mat.metalnessMap, null);
    const s = { ...ShaderLib.standard, uniforms: {} };
    mat.onBeforeCompile(s);
    mat.dispose();
    const f = s.fragmentShader;
    assert.match(f, /float metalnessFactor = 0\.;/);
    assert.match(f, /dFdx\(gp\), gy = dFdy\(gp\)[\s\S]*if \(life > 0\. \|\| base < \.251\)/);
    assert.match(f, /if \(life > 0\. \|\| base \+ \(1\. - soilT.z\) \* \.16 > -\.091\)/);
    for (const [map, planes] of [['uSoil', ['yz','zx','xy']], ['uTurf', ['zy','xz','yx']]]) {
      for (const p of planes) assert.ok(f.includes(`textureGrad(${map}, gp.${p}, gx.${p}, gy.${p})`));
    }
    assert.match(f, /if \(mask > \.119 && mask < \.601\) mask \+= vnoise/);
  }
  for (const soil of [0, .001, .25, .9, 1]) for (const turf of [0, .01, .5, .999, 1]) {
    for (let i = -531; i <= 591; i++) {
      const base = i / 1000;
      const moss = smooth(-.09, .09, base + (turf - soil) * .16);
      const keptSoil = base < .251 ? soil : 0;
      const keptTurf = base + (1 - keptSoil) * .16 > -.091 ? turf : 0;
      assert.equal(smooth(-.09, .09, base + (keptTurf - keptSoil) * .16), moss);
      if (keptSoil !== soil) assert.equal(moss, 1);
      if (keptTurf !== turf) assert.equal(moss, 0);
    }
  }
  for (let i = 0; i <= 660; i++) for (const b of [0, .1, .17, .34]) {
    const a = i / 1000;
    const mask = a > .119 && a < .601 ? a+b : a;
    assert.equal(smooth(.46, .6, mask), smooth(.46, .6, a+b));
  }
});
