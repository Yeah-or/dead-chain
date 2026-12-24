import { DynamicDrawUsage, Frustum, InstancedMesh, Matrix4, Sphere, Vector3 } from 'three';

// In leafy(), both horizontal offsets scale with y² and lift scales with |x|.
// Bound every possible phase once per model. Small sprouts that bend away
// from Pip already have a separate, more generous plant culler.
function canopyBounds(g, motion) {
  if (!motion || motion.z) return null;
  const sphere = g.boundingSphere.clone(), c = sphere.center, p = g.attributes.position;
  let r2 = sphere.radius ** 2;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), sway = Math.max(0, y) ** 2 * Math.abs(motion.x);
    const dx = Math.abs(x - c.x) + sway, dz = Math.abs(p.getZ(i) - c.z) + sway;
    const dy = Math.abs(y - c.y) + Math.abs(x * motion.y);
    r2 = Math.max(r2, dx * dx + dy * dy + dz * dz);
  }
  sphere.radius = Math.sqrt(r2);
  return sphere;
}

// A caster behind the camera can project into view. Sweep its bounding
// sphere along the light ray, clipping the interval against all six planes.
// Reject only when no part could shade a visible receiver. Pad for filtered
// map samples, the normal offset and depth bias.
export function reachesView(planes, sphere, ray, pad) {
  let enter = 0, exit = Infinity;
  for (let i = 0; i < planes.length; i++) {
    const plane = planes[i], gap = plane.distanceToPoint(sphere.center) + sphere.radius + pad;
    const slope = plane.normal.dot(ray);
    if (slope > 0) enter = Math.max(enter, -gap / slope);
    else if (slope < 0) exit = Math.min(exit, -gap / slope);
    else if (gap < 0) return false;
    if (exit < enter) return false;
  }
  return true;
}

// Cells still decide visibility, season, LOD and shadow casting. For the
// colour pass, gather their visible instances into one draw per mesh variant.
// Each family has exactly one material and set of flags. Never combine
// transparent materials, whose cell centres determine their blending order.
export function createPropBatches(land, visibleGround, occlusion) {
  const frustum = new Frustum(), matrix = new Matrix4();
  const draws = [];
  const ray = new Vector3();
  function makeDraw(batch, g, size, local, rigid) {
    const mesh = new InstancedMesh(g, batch.material, size);
    mesh.receiveShadow = batch.receive;
    mesh.matrixAutoUpdate = mesh.matrixWorldAutoUpdate = false;
    mesh.frustumCulled = false; // already tested per cell or per instance
    mesh.boundingSphere = new Sphere();
    mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    mesh.count = 0; // upload the buffers with zero instances during warmup
    land.add(mesh);
    const draw = { mesh, local, rigid, first: Infinity, end: 0,
      owner: new Uint32Array(size), slot: new Uint32Array(size), version: new Uint32Array(size) };
    draws.push(draw);
    return draw;
  }
  function append(draw, source, input, i) {
    const out = draw.mesh, target = out.instanceMatrix.array;
    const j = out.count++;
    // A plant culler may compact a source in place even if its
    // count stays unchanged. Re-upload only changed draw buffers.
    if (draw.owner[j] === source.id && draw.slot[j] === i && draw.version[j] === input.version) return;
    draw.owner[j] = source.id;
    draw.slot[j] = i;
    draw.version[j] = input.version;
    for (let k = 0; k < 16; k++) target[j*16+k] = input.array[i*16+k];
    draw.first = Math.min(draw.first, j);
    draw.end = j + 1;
  }
  function register(batch, far, rigid) {
    if (batch.cells.size < 2 || batch.material.transparent) return null;
    let size = 0;
    for (const list of batch.cells.values()) size += list.length;
    // Reserve a local window rather than duplicating every transform on
    // the planet. An overflowing cell uses its own draw, even in orbit.
    size = Math.min(size, 512);
    const tiers = new Map();
    for (const g of [batch.geometry, batch.medium, far]) {
      if (!g || tiers.has(g)) continue;
      if (!g.boundingSphere) g.computeBoundingSphere();
      const local = rigid ? g.boundingSphere : canopyBounds(g, batch.material.userData.leafMotion);
      const draw = makeDraw(batch, g, size, local, rigid);
      if (batch.cast && local) {
        const shadow = draw.shadow = makeDraw(batch, g, size, local, rigid);
        shadow.mesh.layers.set(1);
        shadow.mesh.castShadow = shadow.mesh.userData.staticMoon = true;
        shadow.mesh.receiveShadow = false;
        if (batch.depth) shadow.mesh.customDepthMaterial = batch.depth;
        shadow.mesh.visible = false;
      }
      tiers.set(g, draw);
    }
    return tiers;
  }

  // The placements are stationary as the eye moves. Only transform bounds
  // again after a tier switch or instance compaction, not every camera tick.
  function instanceBounds(prop, source, input, local) {
    const cache = prop.instanceBounds ??= { local: new Sphere(), spheres: [], count: 0 };
    if (cache.input !== input || cache.version !== input.version || !cache.local.equals(local)) {
      cache.input = input;
      cache.version = input.version;
      cache.local.copy(local);
      cache.count = 0;
    }
    for (let i = cache.count; i < source.count; i++) {
      const sphere = cache.spheres[i] ??= new Sphere();
      sphere.copy(local).applyMatrix4(matrix.fromArray(input.array, 16 * i));
      sphere.radius += .01;
    }
    cache.count = source.count;
    return cache.spheres;
  }

  function prepare(camera, life, moon) {
    // Only the normal winter directional pass uses compact depth batches.
    // Film shots, spring transforms and other cameras retain native casters.
    let lightView, pad;
    if (life === 0 && moon?.isDirectionalLight && camera.layers.mask === 1 &&
        moon.shadow.camera.layers.mask === 3 && moon.shadow.camera.isOrthographicCamera) {
      const shadow = moon.shadow, eye = shadow.camera;
      moon.updateMatrixWorld();
      moon.target.updateMatrixWorld();
      shadow.updateMatrices(moon);
      lightView = shadow.getFrustum();
      ray.setFromMatrixColumn(eye.matrixWorld, 2).negate();
      const texel = Math.max((eye.right - eye.left) / shadow.mapSize.x, (eye.top - eye.bottom) / shadow.mapSize.y);
      pad = .25 + (shadow.radius + 2) * texel + Math.abs(shadow.normalBias) + Math.abs(shadow.bias) * (eye.far - eye.near);
    }
    frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    for (const draw of draws) draw.mesh.count = 0;
    for (const cell of visibleGround) {
      if (!cell.group.visible) continue;
      for (const prop of cell.props) {
        const source = prop.mesh;
        if (!prop.draws || !source.visible) continue;
        const draw = prop.draws.get(source.geometry);
        source.layers.set(1);
        const input = source.instanceMatrix, depth = draw?.shadow;
        if (lightView && depth && source.castShadow && source.userData.staticMoon &&
            depth.mesh.count + source.count <= depth.owner.length &&
            draw.mesh.count + source.count <= draw.owner.length) {
          // Only replace the source for this frame. Keep visibility intact
          // because distance hysteresis reads it on the next update.
          source.layers.disableAll();
          if (source.intersectsFrustum(lightView)) {
            const balls = instanceBounds(prop, source, input, draw.local);
            for (let i = 0; i < source.count; i++) {
              const ball = balls[i];
              if (lightView.intersectsSphere(ball) && reachesView(frustum.planes, ball, ray, pad))
                append(depth, source, input, i);
            }
          }
        }
        // A swaying tip can cross the edge before its cell's rest bounds.
        const canopy = draw?.local && !draw.rigid && life <= 0;
        if (!canopy && !source.intersectsFrustum(frustum)) continue;
        if (!draw || draw.mesh.count + source.count > draw.owner.length) {
          source.layers.set(0);
          continue;
        }
        const out = draw.mesh;
        if (out.count === 0) out.boundingSphere.copy(source.boundingSphere);
        else out.boundingSphere.union(source.boundingSphere);
        // Spring growth can move vertices outside their winter bounds.
        const bounds = draw.local && life <= 0 ? instanceBounds(prop, source, input, draw.local) : null;
        for (let i = 0; i < source.count; i++) {
          if (bounds) {
            const sphere = bounds[i];
            if (!frustum.intersectsSphere(sphere) || (occlusion?.active && occlusion.hidden(sphere))) continue;
          }
          append(draw, source, input, i);
        }
      }
    }
    for (const draw of draws) {
      draw.mesh.visible = draw.mesh.count > 0;
      if (draw.end > draw.first) {
        const target = draw.mesh.instanceMatrix;
        target.addUpdateRange(draw.first * 16, (draw.end - draw.first) * 16);
        target.needsUpdate = true;
        draw.first = Infinity;
        draw.end = 0;
      }
    }
  }
  return { register, prepare };
}
