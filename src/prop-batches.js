import { DynamicDrawUsage, Frustum, InstancedMesh, Matrix4, Sphere } from 'three';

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

// Cells still decide visibility, season, LOD and shadow casting. For the
// colour pass, gather their visible instances into one draw per mesh variant.
// Each family has exactly one material and set of flags. Never combine
// transparent materials, whose cell centres determine their blending order.
export function createPropBatches(land, visibleGround, occlusion) {
  const frustum = new Frustum(), matrix = new Matrix4();
  const draws = [];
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
      const mesh = new InstancedMesh(g, batch.material, size);
      mesh.receiveShadow = batch.receive;
      mesh.matrixAutoUpdate = mesh.matrixWorldAutoUpdate = false;
      mesh.frustumCulled = false; // already tested per cell or per instance
      mesh.boundingSphere = new Sphere();
      mesh.instanceMatrix.setUsage(DynamicDrawUsage);
      mesh.count = 0; // upload the buffers with zero instances during warmup
      land.add(mesh);
      const local = rigid ? g.boundingSphere : canopyBounds(g, batch.material.userData.leafMotion);
      const draw = { mesh, local, rigid, first: Infinity, end: 0,
        owner: new Uint32Array(size), slot: new Uint32Array(size), version: new Uint32Array(size) };
      tiers.set(g, draw);
      draws.push(draw);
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

  function prepare(camera, life) {
    frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    for (const draw of draws) draw.mesh.count = 0;
    for (const cell of visibleGround) {
      if (!cell.group.visible) continue;
      for (const prop of cell.props) {
        const source = prop.mesh;
        if (!prop.draws || !source.visible) continue;
        const draw = prop.draws.get(source.geometry);
        // The original casters stay on the moon's shadow layer. A tree
        // behind the eye can still throw a shadow across Pip's path.
        source.layers.set(1);
        // A swaying tip can cross the edge before its cell's rest bounds.
        const canopy = draw?.local && !draw.rigid && life <= 0;
        if (!canopy && !source.intersectsFrustum(frustum)) continue;
        if (!draw || draw.mesh.count + source.count > draw.owner.length) {
          source.layers.set(0);
          continue;
        }
        const out = draw.mesh, input = source.instanceMatrix, target = out.instanceMatrix.array;
        if (out.count === 0) out.boundingSphere.copy(source.boundingSphere);
        else out.boundingSphere.union(source.boundingSphere);
        // Spring growth can move vertices outside their winter bounds.
        const bounds = draw.local && life <= 0 ? instanceBounds(prop, source, input, draw.local) : null;
        for (let i = 0; i < source.count; i++) {
          if (bounds) {
            const sphere = bounds[i];
            if (!frustum.intersectsSphere(sphere) || (occlusion?.active && occlusion.hidden(sphere))) continue;
          }
          const j = out.count++;
          // A plant culler may compact a source in place even if its
          // count stays unchanged. Re-upload only changed draw buffers.
          if (draw.owner[j] === source.id && draw.slot[j] === i && draw.version[j] === input.version) continue;
          draw.owner[j] = source.id;
          draw.slot[j] = i;
          draw.version[j] = input.version;
          for (let k = 0; k < 16; k++) target[j*16+k] = input.array[i*16+k];
          draw.first = Math.min(draw.first, j);
          draw.end = j + 1;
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
