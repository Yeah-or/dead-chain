import test from 'node:test';
import assert from 'node:assert/strict';
import { BoxGeometry, DirectionalLight, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial,
  MeshDepthMaterial, PerspectiveCamera, Scene } from 'three';
import { WebGLShadowMap } from 'three/src/renderers/webgl/WebGLShadowMap.js';
import { installMoonCache } from '../src/shadow-cache.js';

// Exercise Three's real directional traversal, layer selection, depth material
// selection and target lifetimes. Use two depth samples instead of a GL driver.
function stage(direct = false) {
  const scene = new Scene(), camera = new PerspectiveCamera();
  const sun = new DirectionalLight();
  sun.position.set(0, 0, 10);
  sun.shadow.camera.layers.enable(1);
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.autoUpdate = false;
  scene.add(sun, sun.target);
  const yard = new Group(), rig = new Group();
  const building = new InstancedMesh(new BoxGeometry(), new MeshBasicMaterial(), 2);
  const runner = new Mesh(new BoxGeometry(), new MeshBasicMaterial());
  building.userData.staticMoon = true;
  building.layers.set(1); // behind a building for the colour camera
  building.customDepthMaterial = new MeshDepthMaterial();
  building.castShadow = runner.castShadow = true;
  yard.add(building); rig.add(runner); scene.add(yard, rig);
  const noop = () => {}, main = {}, calls = [];
  let target = main, night = true;
  const renderer = {
    isWebGLRenderer: true,
    state: {
      setBlending: noop, setScissorTest: noop, viewport: noop,
      buffers: { depth: { getReversed: () => false, setTest: noop }, color: { setClear: noop } },
    },
    getRenderTarget: () => target, getActiveCubeFace: () => 0, getActiveMipmapLevel: () => 0,
    setRenderTarget(t) { target = t; },
    clear() { target.depthTexture.samples = [1, 1]; },
    copyTextureToTexture(src, dst) {
      assert.equal(src.image.width, dst.image.width);
      assert.equal(src.type, dst.type);
      assert.equal(src.compareFunction, dst.compareFunction);
      dst.samples = src.samples.slice();
      target = null;
    },
    renderBufferDirect(cam, env, g, m, o) {
      calls.push(o);
      const d = target.depthTexture.samples;
      if (o === building) {
        assert.equal(m, building.customDepthMaterial);
        d[0] = Math.min(.5, d[0]);
      } else {
        const at = o.position.x > 0 ? 1 : 0;
        d[at] = Math.min(d[at], .25);
      }
    },
  };
  renderer.shadowMap = new WebGLShadowMap(renderer, { update: o => o.geometry }, { maxTextureSize: 4096 });
  renderer.shadowMap.enabled = true;
  const blits = { copied: 0, discarded: 0, restored: 0, fail: false };
  const color = renderer.state.buffers.color;
  color.setMask = mask => { if (!color.locked) color.mask = mask; };
  color.setLocked = locked => { color.locked = locked; };
  if (direct) {
    let read;
    const gl = {
      READ_FRAMEBUFFER: 1, DRAW_FRAMEBUFFER: 2, DEPTH_BUFFER_BIT: 4, NEAREST: 5, COLOR_ATTACHMENT0: 6,
      invalidateFramebuffer(which, attachments) {
        assert.equal(which, gl.DRAW_FRAMEBUFFER);
        assert.deepEqual(attachments, [gl.COLOR_ATTACHMENT0]);
        blits.discarded++;
      },
      blitFramebuffer(...args) {
        assert.deepEqual(args, [0, 0, 2048, 2048, 0, 0, 2048, 2048, gl.DEPTH_BUFFER_BIT, gl.NEAREST]);
        assert.notEqual(read, target);
        assert.ok(color.locked && !color.mask);
        if (blits.fail) throw Error('injected failure');
        target.depthTexture.samples = read.depthTexture.samples.slice();
        blits.copied++;
      },
    };
    renderer.getContext = () => gl;
    renderer.properties = { get: t => ({ __webglFramebuffer: t }) };
    renderer.state.bindFramebuffer = (which, fb) => {
      assert.equal(which, gl.READ_FRAMEBUFFER);
      if (fb === target) blits.restored++;
      read = fb;
    };
    renderer.copyTextureToTexture = () => { throw Error('unexpected sampler path'); };
  }
  const original = renderer.clear;
  const stats = installMoonCache(renderer, sun, () => night);
  function draw() {
    calls.length = 0;
    scene.updateMatrixWorld();
    sun.shadow.needsUpdate = true;
    renderer.shadowMap.render([sun], scene, camera);
    assert.equal(renderer.clear, original);
    assert.ok(color.mask && !color.locked);
    assert.equal(target, main);
    assert.equal(building.parent, yard); assert.equal(runner.parent, rig);
    assert.ok(!sun.shadow.needsUpdate && !renderer.shadowMap.needsUpdate);
    return sun.shadow.map.depthTexture.samples;
  }
  return { draw, blits, renderer, sun, stats, calls, building, runner, yard, day() { night = false; } };
}

test('native depth map retains static shadows under a moving rig with no ghosts', () => {
  const { draw, sun, stats, calls, runner, building } = stage();
  draw();
  const map = sun.shadow.map;
  draw();
  assert.deepEqual(draw(), [.25, 1]);
  assert.equal(sun.shadow.map, map);
  assert.equal(map.width, 2048);
  assert.equal(stats.captures, 1);
  runner.position.x = 1;
  assert.deepEqual(draw(), [.5, .25]);
  assert.deepEqual(calls, [runner]);
  assert.equal(stats.hits, 1);
  building.layers.set(0); // occluder gone, still in the light's layers
  runner.visible = false;
  assert.deepEqual(draw(), [.5, 1]);
  assert.equal(calls.length, 0);
  assert.equal(stats.captures, 1);
});

test('static cache follows material, transform, instance upload, LOD, visibility, projection and daylight', () => {
  const { draw, stats, sun, calls, building, yard, day } = stage();
  draw(); draw(); draw(); draw();
  for (const change of [
    () => { building.material.needsUpdate = true; },
    () => { building.customDepthMaterial.needsUpdate = true; },
    () => { yard.position.x = 1; },
    () => { building.setMatrixAt(0, new Matrix4().makeScale(2, 1, 1)); building.instanceMatrix.needsUpdate = true; },
    () => { building.count = 1; },
    () => { building.geometry = new BoxGeometry(.5, .5, .5); },
    () => { building.geometry.setDrawRange(0, 12); },
  ]) {
    const prior = stats.captures;
    change(); draw(); assert.ok(calls.includes(building));
    draw(); assert.ok(!calls.includes(building));
    assert.equal(stats.captures, prior + 1);
  }
  yard.visible = false; draw(); assert.ok(!calls.includes(building));
  yard.visible = true; draw(); assert.ok(calls.includes(building));
  sun.target.position.x = 1; draw(); assert.ok(calls.includes(building));
  sun.shadow.mapSize.set(1024, 1024); draw(); draw(); draw(); draw();
  assert.equal(sun.shadow.map.width, 1024);
  assert.ok(!calls.includes(building));
  day(); draw(); assert.ok(calls.includes(building));
});

test('unsupported depth copies fall back to all casters in the very same frame', () => {
  const { renderer, draw, stats, runner, calls, building } = stage();
  draw(); draw();
  renderer.copyTextureToTexture = () => { throw Error('copy unavailable'); };
  runner.position.x = 1;
  assert.deepEqual(draw(), [.5, .25]);
  assert.ok(stats.disabled);
  assert.deepEqual(draw(), [.5, .25]);
  assert.deepEqual(calls, [building, runner]);
});

test('direct blits restore the read framebuffer, colour mask and full draw even on failure', () => {
  const { draw, blits, stats, runner } = stage(true);
  draw(); draw(); draw();
  runner.position.x = 1;
  assert.deepEqual(draw(), [.5, .25]);
  assert.deepEqual(blits, { copied: 2, restored: 2, discarded: 2, fail: false });
  blits.fail = true;
  assert.deepEqual(draw(), [.5, .25]);
  assert.ok(stats.disabled);
  assert.equal(blits.restored, 3);
  assert.equal(blits.copied, 2);
});
