import assert from 'node:assert/strict';
import test from 'node:test';
import { ShaderLib } from 'three';
import { grassMaterial } from '../src/materials.js';
import { createPipeline } from '../src/render.js';
import { rng } from '../src/sphere.js';
import { tuft } from '../src/turf.js';

test('grass clipping rejects complete, already collapsed triangles in all meadow meshes', () => {
  // Both meadow LODs and both horizon LODs. An early vertex return would
  // stretch a triangle if the fade seed could vary within that triangle.
  const rand = rng(41);
  for (const [blades, segments] of [[13, 2], [8, 1], [15, 3], [9, 1]]) {
    const g = tuft(rand, { blades, segments, spread: .4, height: .6, width: .03 });
    const seed = i => g.attributes.color.getY(g.index.getX(i));
    for (let i = 0; i < g.index.count; i += 3) {
      assert.equal(seed(i), seed(i + 1));
      assert.equal(seed(i), seed(i + 2));
    }
    g.dispose();
  }

  for (const fade of [null, [17, 24], [34, 48]]) {
    const m = grassMaterial({ fade });
    const shader = { ...ShaderLib.lambert, uniforms: {} };
    m.onBeforeCompile(shader);
    m.dispose();
    const v = shader.vertexShader;
    assert.match(v, /uCut < 0\. && eye <= 1\.85\) \|\| inPit\(root, 1\.\)/);
    assert.match(v, /gl_Position = vec4\(2\., 2\., 2\., 1\.\);\s+return;[\s\S]*float gust/);
    assert.match(v, /if \(uCut < 0\.\) transformed \*= smoothstep\(1\.85, 2\.85, eye\)/);
    if (fade) {
      assert.ok(v.includes(`1. - smoothstep(${fade[0]}.0, ${fade[1]}.0, eye + color.y * 2.5)`));
      assert.match(v, /if \(seen <= 0\. \|\|/);
      assert.match(v, /transformed \*= seen;/);
    } else assert.doesNotMatch(v, /\bseen\b/);
    const cutoff = Number(v.match(/abs\(gap\) < ([\d.]+)\) front = exp\(-gap \* gap \* \.9\)/)[1]);
    assert.equal(Math.fround(Math.exp(-cutoff * cutoff * .9)), 0);
  }
});

test('only the first bloom pass can receive values above the HDR cap', () => {
  const passes = [];
  const gl = { getExtension: () => true, getInternalformatParameter: () => [4, 2] };
  const pipe = createPipeline({
    getContext: () => gl, setRenderTarget: target => passes.push({ target }),
    render: mesh => {
      if (mesh.material) Object.assign(passes.at(-1), {
        shader: mesh.material.fragmentShader, input: mesh.material.uniforms.tex.value,
      });
    },
  });
  pipe.setSize(2560, 1440);
  pipe.render({});
  const first = passes[1].shader;
  assert.match(first, /#define tap\(x,y\) min\(textureOffset\(tex, vUv, ivec2\(x,y\)\).rgb, vec3\(24\.\)\)/);
  assert.match(first, /c \* smoothstep\(threshold,/);
  const kernel = s => s.slice(s.indexOf('vec3 shrink()'), s.indexOf('#undef tap'));
  // The same positive kernel is a convex combination at every resolution.
  const weights = [...kernel(first).matchAll(/\* (\.\d+)/g)].map(m => Number(m[1]));
  assert.deepEqual(weights, [.125, .125, .0625, .03125]);
  assert.equal(weights[0] + 4 * (weights[1] + weights[2] + weights[3]), 1);
  for (let i = 1; i <= 6; i++) {
    const { shader, input } = passes[i];
    assert.equal(input, passes[i - 1].target.texture);
    assert.equal(kernel(shader), kernel(first));
    if (i > 1) assert.match(shader, /#define tap\(x,y\) textureOffset\(tex, vUv, ivec2\(x,y\)\).rgb\s/);
  }
});
