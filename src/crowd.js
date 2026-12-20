import { DataTexture, DynamicDrawUsage, FloatType, InstancedMesh, Matrix4, MeshDepthMaterial, RGBAFormat } from 'three';

// A point beyond the elbow blend, for example, can have weights (0,1,0,0).
// Pack the nonzero influences first so a rigid point needs only one read.
// Work on the raw integers, retaining the order and every bit of each weight.
export function packInfluences(geometry) {
  const indices = geometry.attributes.skinIndex.array;
  const weights = geometry.attributes.skinWeight.array;
  for (let i = 0; i < weights.length; i += 4) {
    let at = i;
    for (let j = i; j < i + 4; j++) {
      if (!weights[j]) continue;
      if (at !== j) {
        indices[at] = indices[j]; weights[at] = weights[j];
        indices[j] = 0; weights[j] = 0;
      }
      at++;
    }
  }
}

// The colour and moon passes use the same pose. Three updates the skeleton
// once before either draw. Incorporate both bind transforms there, rather
// than multiplying two 4×4 matrices for every vertex in the crowd.
// All transforms here are affine, so three full-precision RGBA texels store
// one joint's three rows. The omitted row is always (0, 0, 0, 1).
const world = new Matrix4();
function updateSkin() {
  const { bones, boneInverses, boneMatrices, boneTexture } = this;
  const rows = boneTexture.image.data, b = this.toLocal.elements;
  for (let i = 0, at = 0; i < bones.length; i++, at += 12) {
    world.multiplyMatrices(bones[i].matrixWorld, boneInverses[i]);
    world.toArray(boneMatrices, i * 16);
    // Write the three rows of bindMatrixInverse × world directly into
    // texture memory. Keep the ordinary world palette for CPU consumers.
    const a = world.elements;
    for (let j = 0; j < 3; j++) {
      const k = at + j * 4, x = b[j], y = b[j + 4], z = b[j + 8];
      rows[k]     = x * a[0] + y * a[1] + z * a[2];
      rows[k + 1] = x * a[4] + y * a[5] + z * a[6];
      rows[k + 2] = x * a[8] + y * a[9] + z * a[10];
      rows[k + 3] = x * a[12] + y * a[13] + z * a[14] + b[j + 12];
    }
  }
  boneTexture.needsUpdate = true;
}

export function crowdDepth() {
  // PCF samples the native depth attachment only.
  const depth = new MeshDepthMaterial({ colorWrite: false });
  streamlineSkin(depth);
  return depth;
}

// Three refreshes custom uniforms on a material change. Give each rig
// its own bindings but share the compiled programs across all actors.
// One contiguous uniform upload replaces a texture write during drawing
// and three floating-point texture reads for every influence of a vertex.
function poseMaterial(source, rows) {
  const copy = source.clone();
  copy.onBeforeCompile = source.onBeforeCompile;
  if (source.defines) copy.defines = { ...source.defines };
  // The depth template already has a skin patch, use the original hook.
  if (original.has(source)) copy.onBeforeCompile = original.get(source);
  streamlineSkin(copy, rows);
  return copy;
}

export function prepareSkin(body, depth, enamel = null) {
  // All of the game's rigs bind at the identity, including the beasts.
  // Multiplying the rest inverse by it would have no effect.
  const s = body.skeleton, count = s.bones.length;
  s.boneTexture = new DataTexture(new Float32Array(count * 12), 3, count, RGBAFormat, FloatType);
  s.toLocal = body.bindMatrixInverse;
  s.update = updateSkin;
  const rows = s.boneTexture.image.data;
  body.customDepthMaterial = poseMaterial(depth, rows);
  body.material = poseMaterial(body.material, rows);
  if (enamel) body.outfit = { cloak: body.material, enamel: poseMaterial(enamel, rows) };
  body.matrixAutoUpdate = false; // only the enclosing root and the rig move
  // Let the nearest opaque bodies reject hidden ground, foliage and scenery.
  body.renderOrder = -1;
}

// Use the same three signed dot products for position, normal and shadow,
// including every non-zero weight. Three supplies the model normal matrix.
const original = new WeakMap();
export function streamlineSkin(material, rows = null) {
  if (original.has(material)) return;
  original.set(material, material.onBeforeCompile);
  const decorate = material.onBeforeCompile, key = material.customProgramCacheKey();
  const size = rows ? rows.length / 4 : 0;
  material.customProgramCacheKey = () => key + ':pursuit-skin-local:' + size;
  material.onBeforeCompile = function (shader, renderer) {
    decorate.call(this, shader, renderer);
    if (!['skinning_pars_vertex', 'skinbase_vertex', 'skinnormal_vertex', 'skinning_vertex'].every(chunk =>
      shader.vertexShader.includes('#include <' + chunk + '>'))) return;
    if (rows) shader.uniforms.poseRows = { value: rows };
    shader.vertexShader = shader.vertexShader
      .replace('#include <skinning_pars_vertex>', rows ? /* glsl */ `
        #ifdef USE_SKINNING
          uniform highp vec4 poseRows[${size}];
          mat3x4 jointRows(float joint) {
            int i = int(joint) * 3;
            return mat3x4(poseRows[i], poseRows[i+1], poseRows[i+2]);
          }
        #endif` : /* glsl */ `
        #ifdef USE_SKINNING
          uniform highp sampler2D boneTexture;
          mat3x4 jointRows(float joint) {
            int row = int(joint);
            return mat3x4(texelFetch(boneTexture, ivec2(0, row), 0),
                          texelFetch(boneTexture, ivec2(1, row), 0),
                          texelFetch(boneTexture, ivec2(2, row), 0));
          }
        #endif`)
      .replace('#include <skinbase_vertex>', /* glsl */ `
        #ifdef USE_SKINNING
          mat3x4 bodySkin = jointRows(skinIndex.x);
          if (skinWeight.y != 0.) {
            bodySkin = bodySkin * skinWeight.x + jointRows(skinIndex.y) * skinWeight.y;
            if (skinWeight.z != 0.) {
              bodySkin += jointRows(skinIndex.z) * skinWeight.z;
              if (skinWeight.w != 0.) bodySkin += jointRows(skinIndex.w) * skinWeight.w;
            }
          }
        #endif`)
      .replace('#include <skinnormal_vertex>', /* glsl */ `
        #ifdef USE_SKINNING
          objectNormal = vec4(objectNormal, 0.) * bodySkin;
          #ifdef USE_TANGENT
            objectTangent = vec4(objectTangent, 0.) * bodySkin;
          #endif
        #endif`)
      .replace('#include <skinning_vertex>', /* glsl */ `
        #ifdef USE_SKINNING
          transformed = vec4(transformed, 1.) * bodySkin;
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
        batch.instanceMatrix.clearUpdateRanges();
        batch.instanceMatrix.addUpdateRange(0, members.length * 16);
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
