import { InstancedMesh, DynamicDrawUsage } from "three";
// Standard Three skinning fetches and applies four matrices for every vertex.
// Most of this game's vertices are rigid. Blend the nonzero influences once
// and reuse the very same transform for both the normal and the position.
// This is local to the shared character material, including its custom shading.
const patched = new WeakSet();
export function streamlineSkin(material) {
  if (patched.has(material)) return;
  patched.add(material);
  const decorate = material.onBeforeCompile, key = material.customProgramCacheKey();
  material.customProgramCacheKey = () => key + ':pursuit-skin';
  material.onBeforeCompile = function (shader, renderer) {
    decorate.call(this, shader, renderer);
    if (!['skinbase_vertex', 'skinnormal_vertex', 'skinning_vertex'].every(chunk =>
      shader.vertexShader.includes('#include <' + chunk + '>'))) return;
    shader.vertexShader = shader.vertexShader
      .replace('#include <skinbase_vertex>', /* glsl */ `
        #ifdef USE_SKINNING
          mat4 blended = getBoneMatrix(skinIndex.x) * skinWeight.x;
          if (skinWeight.y != 0.) blended += getBoneMatrix(skinIndex.y) * skinWeight.y;
          if (skinWeight.z != 0.) blended += getBoneMatrix(skinIndex.z) * skinWeight.z;
          if (skinWeight.w != 0.) blended += getBoneMatrix(skinIndex.w) * skinWeight.w;
          mat4 bodySkin = bindMatrixInverse * blended * bindMatrix;
        #endif`)
      .replace('#include <skinnormal_vertex>', /* glsl */ `
        #ifdef USE_SKINNING
          objectNormal = (bodySkin * vec4(objectNormal, 0.)).xyz;
          #ifdef USE_TANGENT
            objectTangent = (bodySkin * vec4(objectTangent, 0.)).xyz;
          #endif
        #endif`)
      .replace('#include <skinning_vertex>', /* glsl */ `
        #ifdef USE_SKINNING
          transformed = (bodySkin * vec4(transformed, 1.)).xyz;
        #endif`);
  };
}

// The renderer resolves the hands' world matrices just before onBeforeRender.
// Share a draw for each weapon type and each spent pit shape. During a dig the
// varying opening and glow stay on their individual materials. The originals
// remain in the rig, so attacks and followers see precise hand coordinates.
export function batchCrowd(scene, camera, frustum, pool, shadowLayer) {
  const byShape = new Map(), batches = [], hidden = [];
  let warming = false;
  function collect(mesh) {
    let group = byShape.get(mesh.geometry);
    if (!group) {
      const batch = new InstancedMesh(mesh.geometry, mesh.material, pool.length);
      batch.instanceMatrix.setUsage(DynamicDrawUsage);
      batch.frustumCulled = false;
      batch.visible = false;
      batch.receiveShadow = mesh.receiveShadow;
      batch.customDepthMaterial = mesh.customDepthMaterial;
      scene.add(batch);
      group = { batch, members: [] };
      byShape.set(mesh.geometry, group);
      batches.push(group);
    }
    group.members.push(mesh);
  }
  const before = scene.onBeforeRender, after = scene.onAfterRender;
  scene.onBeforeRender = function (renderer, subject, eye, target) {
    before.call(this, renderer, subject, eye, target);
    if (!warming && eye !== camera) return;
    for (const e of pool) {
      if (!warming && (e.mode === 'off' || e.mode === 'stage')) continue;
      const pit = e.pit;
      if (pit.visible && (warming || e.pitReady && !pit.castShadow && frustum.intersectsObject(pit))) collect(pit);
      if (warming || e.zombie === e.man && e.man.root.visible) {
        const { sword, pistol } = e.man;
        if (sword.visible && (warming || frustum.intersectsObject(sword))) collect(sword);
        if (pistol.visible && (warming || frustum.intersectsObject(pistol))) collect(pistol);
      }
    }
    for (const { batch, members } of batches) {
      if (members.length >= 2 || warming && members.length) {
        batch.visible = true;
        batch.count = members.length;
        // Every spent pit has the same final uniforms. Always take them from
        // the current group, never a slot that might since have been reused.
        batch.material = members[0].material;
        batch.customDepthMaterial = members[0].customDepthMaterial;
        batch.castShadow = false;
        for (let i = 0; i < members.length; i++) {
          const mesh = members[i];
          batch.setMatrixAt(i, mesh.matrixWorld);
          if (!warming) {
            mesh.layers.mask = mesh.castShadow && shadowLayer !== null ? 1 << shadowLayer : 0;
            if (mesh.castShadow && shadowLayer === null) batch.castShadow = true;
            hidden.push(mesh);
          }
        }
        batch.instanceMatrix.needsUpdate = true;
      }
      members.length = 0;
    }
  };
  scene.onAfterRender = function (renderer, subject, eye) {
    for (const mesh of hidden) mesh.layers.set(0);
    hidden.length = 0;
    for (const group of batches) group.batch.visible = false;
    after.call(this, renderer, subject, eye);
  };
  return (on) => { warming = on; };
}
