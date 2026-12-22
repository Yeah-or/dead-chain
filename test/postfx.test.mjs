import test from 'node:test';
import assert from 'node:assert/strict';
import { AdditiveBlending, HalfFloatType, UnsignedInt101111Type } from 'three';
import { createPipeline } from '../src/render.js';

test('Ultra keeps full HDR, MSAA, six glow levels and every intermediate needed for blending', () => {
  const passes = [];
  const gl = {
    DRAW_FRAMEBUFFER: 1, COLOR_ATTACHMENT0: 2, DEPTH_ATTACHMENT: 3,
    getExtension: () => true, getInternalformatParameter: () => [4, 2],
    invalidateFramebuffer(target, attachments) {
      assert.equal(target, this.DRAW_FRAMEBUFFER);
      passes.at(-1).invalidate.push(...attachments);
    },
  };
  const renderer = {
    getContext: () => gl, autoClear: true, toneMappingExposure: 1.25,
    setRenderTarget: target => passes.push({ target, invalidate: [] }),
    render: mesh => { passes.at(-1).mat = mesh.material; },
  };
  const pipe = createPipeline(renderer);
  pipe.setSize(2560, 1440); pipe.setBudget(0); pipe.render({});
  assert.equal(renderer.autoClear, true);
  const [scene, ...post] = passes;
  assert.equal(scene.target.samples, 4);
  assert.equal(scene.target.texture.type, UnsignedInt101111Type);
  assert.deepEqual(scene.invalidate, [gl.DEPTH_ATTACHMENT]);
  assert.deepEqual(post.slice(0, 6).map(({ target: t }) => [t.width, t.height]),
    [[640,360], [320,180], [160,90], [80,45], [40,22], [20,11]]);
  for (const p of post.slice(0, 6)) {
    assert.deepEqual(p.invalidate, [gl.COLOR_ATTACHMENT0]);
    assert.equal(p.target.texture.type, HalfFloatType);
    assert.equal(p.mat.fragmentShader.match(/tap\(-?\d,-?\d\)/g).length, 13);
    assert.match(p.mat.fragmentShader, /#undef tap\s*\n\s*void main/);
  }
  const up = post.slice(6, -2);
  assert.equal(up.length, 5);
  for (const [i, p] of up.entries()) {
    assert.equal(p.target, post[4-i].target);
    assert.equal(p.mat.blending, AdditiveBlending);
    assert.deepEqual(p.invalidate, []);
    assert.equal(p.mat.fragmentShader.match(/texture\(tex,/g).length, 4);
  }
  assert.deepEqual(post.at(-2).invalidate, [gl.COLOR_ATTACHMENT0]);
  assert.equal(post.at(-1).target, null);
  assert.deepEqual(post.at(-1).invalidate, []);
  assert.equal(post.at(-2).target.width, scene.target.width);
  assert.equal(post.at(-2).target.height, scene.target.height);
  for (const p of post.slice(-2)) assert.match(p.mat.fragmentShader, /texelFetch\(tex, ivec2\(gl_FragCoord.xy\), 0\)/);
});

// The two-dimensional shader is a product of two one-dimensional filters.
// Check every column in representative pyramid levels, including edges.
test('paired linear taps reproduce the full tent on even, odd and clamped levels', () => {
  for (const [size, width] of [[320,640], [22,45], [11,22], [13,27], [2,2]]) {
    const data = Array.from({ length: size }, (_, i) => Math.sin(i * 37) ** 2 * 24);
    const read = i => data[Math.max(0, Math.min(size - 1, i))];
    const linear = p => {
      const i = Math.floor(p), t = p - i;
      return read(i) * (1-t) + read(i+1) * t;
    };
    for (let i = 0; i < width; i++) {
      const p = (i + .5) * size / width - .5, base = Math.floor(p), f = p - base;
      const original = (linear(p - 1) + 2 * linear(p) + linear(p + 1)) / 4;
      const left = 3 - 2 * f, right = 1 + 2 * f;
      const a = base - 1 + (2 - f) / left, b = base + 1 + f / right;
      const paired = (left * linear(a) + right * linear(b)) / 4;
      assert.ok(Math.abs(paired - original) < 1e-10, size + ' at ' + i);
    }
  }
});

test('opaque crowd draws near-first across materials without reordering decals or groups', async () => {
  const { opaqueOrder } = await import('../src/render.js');
  const item = (id, z, order = -1, groupOrder = 0) => ({ id, z, groupOrder, renderOrder: order, materialVariant: 0, material: { id } });
  const draws = [item(1, 20), item(2, 5), item(3, 10), item(4, 1, 1), item(5, 30, -2), item(6, 1, -1, 1)];
  assert.deepEqual(draws.sort(opaqueOrder).map(d => d.id), [5,2,3,1,4,6]);
  assert.ok(opaqueOrder(item(7, 8, 0), item(9, 1, 0)) < 0);
});
