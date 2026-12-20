// Three r187 uses a native depth texture for a directional PCF map. Keep an
// exact copy of the static casters' depths, then start each live shadow pass
// from that texture. This performs one depth test per moving fragment and
// the original PCF comparison on the combined result, including overlaps.
import { Group, Matrix4, PCFShadowMap } from 'three';

// Only explicitly fixed leaf meshes qualify. World props may swap geometry
// at a detail boundary or receive new instances. Buildings can change their
// draw range. Do not rely on a hash or an unchanged object count.
function changed(state, mesh) {
  const g = mesh.geometry, instances = mesh.instanceMatrix;
  const pos = g.attributes.position, depth = mesh.customDepthMaterial;
  const m = mesh.material;
  if (state.mesh === mesh && state.geometry === g && state.instances === instances &&
      state.count === mesh.count && state.upload === instances?.version &&
      state.position === pos && state.vertices === pos.version &&
      state.index === g.index && state.indices === g.index?.version &&
      state.start === g.drawRange.start && state.end === g.drawRange.count &&
      state.material === m && state.version === m.version &&
      state.side === (m.shadowSide ?? m.side) &&
      state.depth === depth && state.shader === depth?.version &&
      state.world.equals(mesh.matrixWorld)) return false;
  state.mesh = mesh;
  state.geometry = g;
  state.instances = instances;
  state.count = mesh.count;
  state.upload = instances?.version;
  state.position = pos;
  state.vertices = pos.version;
  state.index = g.index;
  state.indices = g.index?.version;
  state.start = g.drawRange.start;
  state.end = g.drawRange.count;
  state.material = m;
  state.version = m.version;
  state.side = m.shadowSide ?? m.side;
  state.depth = depth;
  state.shader = depth?.version;
  state.world.copy(mesh.matrixWorld);
  return true;
}

export function installMoonCache(renderer, moon, eligible) {
  const system = renderer.shadowMap, shadow = moon.shadow;
  if (!renderer.isWebGLRenderer || typeof system?.render !== 'function' ||
      typeof renderer.copyTextureToTexture !== 'function' || !moon.isDirectionalLight) return null;
  const native = system.render, color = renderer.state?.buffers.color;
  const gl = renderer.getContext?.();
  const direct = gl?.blitFramebuffer && renderer.properties?.get && renderer.state?.bindFramebuffer;
  const discard = direct && [gl.COLOR_ATTACHMENT0];
  const camera = shadow.camera, view = new Matrix4(), projection = new Matrix4();
  // Lightweight shadow traversal roots. These arrays borrow references,
  // never reparent the meshes or touch their visibility in the colour pass.
  const fixed = new Group(), live = new Group(), snapshots = [];
  const stats = { captures: 0, hits: 0, casters: 0, disabled: false };
  let stored = null, target = null, fresh = false, dirty = false;
  let nFixed = 0, nLive = 0;
  function visit(o) {
    if (!o.visible) return;
    if (o.castShadow && (o.isMesh || o.isLine || o.isPoints) && o.layers.test(camera.layers)) {
      // Keep whole rigs and articulated subtrees together. Three still
      // runs the native per-object depth hooks and skinning for these.
      if (!o.userData.staticMoon || o.children.length || !o.isMesh || o.isSkinnedMesh ||
          o.isBatchedMesh || Array.isArray(o.material)) {
        live.children[nLive++] = o;
        return;
      }
      if (!o.material.visible || (o.frustumCulled && !o.intersectsFrustum(shadow.getFrustum()))) return;
      const record = snapshots[nFixed] ??= { world: new Matrix4() };
      if (changed(record, o)) dirty = true;
      fixed.children[nFixed++] = o;
      return;
    }
    const children = o.children;
    for (let i = 0; i < children.length; i++) visit(children[i]);
  }

  let clear, copied;
  function restoreDepth(...args) {
    if (renderer.getRenderTarget() !== target || copied) return clear.apply(renderer, args);
    // Three r187 has just bound the single-sample directional target to
    // FRAMEBUFFER. Leave DRAW in place. No synchronous GPU state queries,
    // sampler changes or pixel unpack changes are needed on this path.
    const from = direct && renderer.properties.get(stored).__webglFramebuffer;
    const to = direct && renderer.properties.get(target).__webglFramebuffer;
    const { width, height } = target;
    try {
      if (from && to && !Array.isArray(from) && !Array.isArray(to) &&
          !stored.samples && !target.samples) {
        gl.invalidateFramebuffer?.(gl.DRAW_FRAMEBUFFER, discard);
        renderer.state.bindFramebuffer(gl.READ_FRAMEBUFFER, from);
        try {
          gl.blitFramebuffer(0, 0, width, height, 0, 0, width, height, gl.DEPTH_BUFFER_BIT, gl.NEAREST);
        } finally {
          // FRAMEBUFFER bound both READ and DRAW to the destination before
          // this clear. Put READ back with Three's framebuffer state cache.
          renderer.state.bindFramebuffer(gl.READ_FRAMEBUFFER, to);
        }
      } else {
        // Portable fallback for renderers without r187 framebuffer handles.
        // Three's public depth copy leaves the draw framebuffer unbound.
        try {
          renderer.copyTextureToTexture(stored.depthTexture, target.depthTexture);
        } finally {
          renderer.setRenderTarget(target);
        }
      }
      copied = true;
    } catch {
      stats.disabled = true;
      clear.call(renderer, false, true, false);
    }
  }

  system.render = function (lights, scene, eye) {
    if (system.type !== PCFShadowMap || lights.length !== 1 || lights[0] !== moon) {
      if (lights.length) fresh = false;
      return native.call(system, lights, scene, eye);
    }
    // PCF samples only the native depth attachment. Prevent every depth
    // material from writing the unused RGBA plane, including on the move.
    // The game enters this pass with the standard renderer colour mask.
    if (!color?.setLocked) return draw(lights, scene, eye);
    color.setMask(false);
    color.setLocked(true);
    try {
      return draw(lights, scene, eye);
    } finally {
      color.setLocked(false);
      color.setMask(true);
    }
  };

  function draw(lights, scene, eye) {
    if (!system.enabled || (!system.autoUpdate && !system.needsUpdate) ||
        (!shadow.autoUpdate && !shadow.needsUpdate)) return native.call(system, lights, scene, eye);
    const map = shadow.map;
    if (stats.disabled || !map?.depthTexture || !eligible() ||
        map.width !== shadow.mapSize.x || map.height !== shadow.mapSize.y ||
        (camera.layers.mask & ~1) === 0) {
      fresh = false;
      target = null;
      return native.call(system, lights, scene, eye);
    }
    // Never round the light, freeze a moving shadow or interpolate a depth
    // discontinuity. While running, use the ordinary single pass directly.
    shadow.updateMatrices(moon);
    if (map !== target || !view.equals(camera.matrixWorldInverse) || !projection.equals(camera.projectionMatrix)) {
      view.copy(camera.matrixWorldInverse);
      projection.copy(camera.projectionMatrix);
      target = map;
      fresh = false;
      return native.call(system, lights, scene, eye);
    }

    dirty = !fresh;
    nFixed = nLive = 0;
    visit(scene);
    if (nFixed !== fixed.children.length) dirty = true;
    fixed.children.length = nFixed;
    live.children.length = nLive;
    stats.casters = nFixed;
    if (!nFixed) {
      fresh = false;
      return native.call(system, lights, scene, eye);
    }
    if (dirty) {
      // Render to a second matching native target. Three handles custom
      // depth shaders (including winter props), winding, FBO sizing and PCF.
      shadow.map = stored;
      try {
        native.call(system, lights, fixed, eye);
        stored = shadow.map;
      } finally {
        shadow.map = map;
        shadow.needsUpdate = true;
        system.needsUpdate = true;
      }
      fresh = true;
      stats.captures++;
    }
    // r187 clears its target unconditionally. Replace that one clear only
    // within this synchronous call. All other passes keep their own clears.
    copied = false;
    clear = renderer.clear;
    renderer.clear = restoreDepth;
    try {
      native.call(system, lights, live, eye);
    } finally {
      renderer.clear = clear;
    }
    if (!copied) {
      // Unsupported copy path or a renderer with a different clear contract.
      // Redraw the complete map in this same frame and use native thereafter.
      stats.disabled = true;
      shadow.needsUpdate = system.needsUpdate = true;
      return native.call(system, lights, scene, eye);
    }
    if (!dirty) stats.hits++;
  }
  return stats;
}
