// Frame pipeline: scene (4x MSAA, HDR) → bloom → tone mapping → edge clean-up → screen.
// The stock composer runs every full-screen pass through multisampled buffers;
// here only the scene itself is multisampled, for the same picture in far less time.
import * as THREE from 'three';
import { createRenderProbe } from './gpu-profile.js';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

const VERT = 'in vec3 position; in vec2 uv; out vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';
const HEAD = 'precision highp float; precision highp int; in vec2 vUv; out vec4 color; uniform sampler2D tex; uniform vec2 texel;\n';
const pass = (fragmentShader, uniforms = {}, extra = {}) => new FullScreenQuad(new THREE.RawShaderMaterial({
  glslVersion: THREE.GLSL3, vertexShader: VERT, fragmentShader, depthTest: false, depthWrite: false, toneMapped: false,
  uniforms: { tex: { value: null }, texel: { value: new THREE.Vector2() }, ...uniforms }, ...extra,
}));

// Only the first pass reads unbounded HDR. Its per-tap cap is preserved
// by the normalized positive weights, the [0,1] threshold and bilinear
// filtering. Additive blending starts after the last downsample.
const tap = 'textureOffset(tex, vUv, ivec2(x,y)).rgb';
const downKernel = first => `
  #define tap(x,y) ${first ? `min(${tap}, vec3(24.))` : tap}
  vec3 shrink(){
    vec3 c = tap(0,0) * .125 + (tap(-1,-1) + tap(1,-1) + tap(-1,1) + tap(1,1)) * .125;
    c += (tap(-2,0) + tap(2,0) + tap(0,-2) + tap(0,2)) * .0625;
    return c + (tap(-2,-2) + tap(2,-2) + tap(-2,2) + tap(2,2)) * .03125;
  }
  #undef tap
`;

const LEVELS = 6;

// WebGL2 can expose different sample counts for depth, RGBA8 and HDR.
// Use a compatible pair rather than allocating an incomplete framebuffer.
export function sceneFormat(gl) {
  const float = !!gl.getExtension('EXT_color_buffer_float'), hdr = float || !!gl.getExtension('EXT_color_buffer_half_float');
  const counts = format => Array.from(gl.getInternalformatParameter(gl.RENDERBUFFER, format, gl.SAMPLES) || []);
  const depth = counts(gl.DEPTH_COMPONENT24);
  const supported = counts(hdr ? gl.RGBA16F : gl.RGBA8).filter(n => n <= 4 && depth.includes(n));
  const samples = Math.max(0, ...supported);
  // Nothing reads the scene's alpha. Three floats packed in 32 bits carry the
  // same picture as four in 64, and every sample of every pixel is written,
  // blended and resolved at half the price: a third off the whole frame.
  const packed = float && counts(gl.R11F_G11F_B10F), compact = !!packed && (!samples || packed.includes(samples)) && (!supported.includes(2) || packed.includes(2));
  return { type: hdr ? THREE.HalfFloatType : THREE.UnsignedByteType, compact, samples, reduced: supported.includes(2) ? 2 : samples };
}

// Default sorting groups all of one material first. In a dense pack,
// finish nearer opaque bodies before the farther ones, even across skins.
// Keep authored group/render order, decals and all transparent order intact.
export function opaqueOrder(a, b) {
  return a.groupOrder - b.groupOrder || a.renderOrder - b.renderOrder ||
    (a.renderOrder === -1 && a.z - b.z) ||
    a.material.id - b.material.id || a.materialVariant - b.materialVariant || a.z - b.z || a.id - b.id;
}

// The warm-up submits real GPU work. Let the loader yield until those
// commands finish instead of starting a chase behind a queue of uploads.
// A lost context, incomplete WebGL implementation or a tab in the
// background must never leave the Play button inaccessible.
export async function settleUploads(gl, nextFrame) {
  if (!gl.fenceSync || !gl.clientWaitSync || !gl.deleteSync || !gl.flush) return;
  const fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
  if (!fence) return;
  try {
    gl.flush();
    const limit = performance.now() + 1500;
    for (let n = 0; n < 90 && performance.now() < limit; n++) {
      if (gl.isContextLost?.() || gl.clientWaitSync(fence, 0, 0) !== gl.TIMEOUT_EXPIRED) break;
      await nextFrame();
    }
  } finally {
    gl.deleteSync(fence);
  }
}

export function createPipeline(renderer, { strength = 0.2, threshold = 0.85 } = {}) {
  renderer.setOpaqueSort?.(opaqueOrder);
  const gl = renderer.getContext();
  const { type, compact, samples, reduced } = sceneFormat(gl);
  if (type === THREE.UnsignedByteType) threshold *= .8;
  const half = { type, depthBuffer: false };
  // Depth is needed while drawing the scene, but no subsequent pass reads
  // it. Resolve every colour sample and discard only the spent MSAA depth.
  const buffers = { ...(compact ? { type: THREE.UnsignedInt101111Type, format: THREE.RGBFormat } : { type }), samples, resolveDepthBuffer: false, storeMultisampledDepthBuffer: false };
  const scene = new THREE.WebGLRenderTarget(1, 1, buffers);
  const display = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false });
  const mips = Array.from({ length: LEVELS }, () => new THREE.WebGLRenderTarget(1, 1, half));

  const bright = pass(`${HEAD}uniform float threshold; ${downKernel(true)}
    void main(){ vec3 c = shrink(); float l = dot(c, vec3(.2126, .7152, .0722));
      color = vec4(c * smoothstep(threshold, threshold + .12, l), 1.); }`, { threshold: { value: threshold } });
  const down = pass(`${HEAD}${downKernel(false)} void main(){ color = vec4(shrink(), 1.); }`);
  // The separable [1 2 1]/4 tent samples bilinearly at -1, 0 and 1.
  // At fractional coordinate f its four source weights are exactly
  // [1-f, 2-f, 1+f, f]/4. Combine each pair with hardware interpolation,
  // including odd dimensions and the clamped perimeter. Four reads, not nine.
  const up = pass(`${HEAD}
    void main(){
      vec2 p = vUv * vec2(textureSize(tex, 0)) - .5;
      vec2 f = fract(p);
      vec2 wl = 3. - 2. * f, wr = 1. + 2. * f;
      vec2 a = (floor(p) - .5 + (2. - f) / wl) * texel;
      vec2 b = (floor(p) + 1.5 + f / wr) * texel;
      vec2 w = wr * .25;
      vec3 low = mix(texture(tex, a).rgb, texture(tex, vec2(b.x, a.y)).rgb, w.x);
      vec3 high = mix(texture(tex, vec2(a.x, b.y)).rgb, texture(tex, b).rgb, w.x);
      color = vec4(mix(low, high, w.y), 1.);
    }`,
  {}, { blending: THREE.AdditiveBlending, transparent: true });
  const grade = pass(`#define saturate(a) clamp(a, 0., 1.)
    ${HEAD}uniform sampler2D glow; uniform float strength; uniform vec3 regain;
    #include <tonemapping_pars_fragment>
    #include <colorspace_pars_fragment>
    void main(){
      // Resolved scene and display are the same size. Only glow is scaled.
      vec3 c = texelFetch(tex, ivec2(gl_FragCoord.xy), 0).rgb * regain + texture(glow, vUv).rgb * strength;
      color = sRGBTransferOETF(vec4(ACESFilmicToneMapping(c), 1.));
      // Half a step of noise hides banding in the night sky
      color.rgb += (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) - .5) / 255.;
    }`, { glow: { value: null }, strength: { value: strength },
    // Packing drops what is past the sixth bit, the fifth in blue: on average half of the last one, which is given back here
    regain: { value: compact ? new THREE.Vector3(1.0056, 1.0056, 1.0113) : new THREE.Vector3(1, 1, 1) }, toneMappingExposure: { value: 1 } });

  // MSAA smooths geometry but not very bright edges. This finds what is left by
  // contrast and blends along the edge; everything else passes through untouched.
  const clean = pass(`${HEAD}
    vec3 s(vec2 p){ return textureLod(tex, p, 0.).rgb; }
    float luma(vec3 c){ return dot(c, vec3(.299, .587, .114)); }
    void main(){
      vec3 m = texelFetch(tex, ivec2(gl_FragCoord.xy), 0).rgb;
      vec2 corner = vUv - .5 * texel;
      float nw = luma(textureLodOffset(tex, corner, 0., ivec2(0,1)).rgb);
      float ne = luma(textureLodOffset(tex, corner, 0., ivec2(1,1)).rgb);
      float sw = luma(s(corner));
      float se = luma(textureLodOffset(tex, corner, 0., ivec2(1,0)).rgb), c = luma(m);
      float lo = min(c, min(min(nw, ne), min(sw, se))), hi = max(c, max(max(nw, ne), max(sw, se)));
      color = vec4(m, 1.);
      if (hi - lo < max(.06, hi * .16)) {
        // Recover soft textile, leaf and stone detail from the existing samples.
        // Bound the correction so silhouettes and light sources never halo.
        float delta = c - (nw + ne + sw + se) * .25;
        color.rgb = clamp(m + clamp(.38 * delta, -.018, .018), 0., 1.);
        return;
      }
      vec2 d = vec2((sw + se) - (nw + ne), (nw + sw) - (ne + se));
      d = clamp(d / (min(abs(d.x), abs(d.y)) + max((nw + ne + sw + se) * .03, .008)), -6., 6.) * texel;
      vec3 a = .5 * (s(vUv - d / 6.) + s(vUv + d / 6.));
      vec3 b = a * .5 + .25 * (s(vUv - d * .5) + s(vUv + d * .5));
      float l = luma(b);
      color.rgb = l < lo || l > hi ? a : b;
    }`);

  // The loader needs shaders, texture uploads and geometry bindings only.
  // Keep the HDR format and sample count but skip the full-size bloom passes.
  const warmTarget = new THREE.WebGLRenderTarget(8, 8, buffers);
  let levels = LEVELS, probe, shift = 2, width = 2, height = 2;
  const sizeGlow = () => mips.forEach((m, i) => m.setSize(Math.max(2, width >> (i + shift)), Math.max(2, height >> (i + shift))));
  // A full overwrite needs no load from the previous frame. The additive
  // up-passes are the exception: they accumulate on the down-pyramid.
  const colour = [gl.COLOR_ATTACHMENT0], depth = [gl.DEPTH_ATTACHMENT];
  const run = (quad, from, to) => {
    const u = quad.material.uniforms;
    u.tex.value = from.texture; u.texel.value.set(1 / from.width, 1 / from.height);
    renderer.setRenderTarget(to);
    if (to && quad !== up) gl.invalidateFramebuffer?.(gl.DRAW_FRAMEBUFFER, colour);
    quad.render(renderer);
  };

  return {
    warm(world, camera) {
      renderer.setRenderTarget(warmTarget);
      renderer.render(world, camera);
      renderer.setRenderTarget(null);
    },
    finishWarm() { warmTarget.dispose(); },
    // Safari and phones build a shader only when somebody asks how it went, and
    // then everything stands still for it: over a hundred, one after another, is
    // a minute on a first visit. So hand over every one there will ever be
    // before asking about any, and they are built side by side on all the cores.
    // `gather` is told of each picture of the warm-up instead of drawing it.
    // What throws a shadow has a second shader, for the shadow map.
    order() {
      const met = new Set(), done = new Set(), fresh = [], dark = [];
      const plain = new THREE.MeshDepthMaterial(), SIDE = [THREE.BackSide, THREE.FrontSide, THREE.DoubleSide];
      const lit = { traverse(fn) { fresh.forEach(fn); }, traverseVisible() {} };
      const shade = { traverse(fn) { for (const o of dark) { Object.assign(o.material, o.as); fn(o); } }, traverseVisible() {} };
      // Build the depth proxy only for a new program. Using each of the
      // thousands of live meshes as a prototype is particularly costly in V8.
      function gatherDepth(o, m, features) {
        const material = o.customDepthMaterial || plain;
        const side = m.shadowSide ?? SIDE[m.side], alphaTest = m.alphaToCoverage ? .5 : m.alphaTest;
        const key = `${material.id}|${features}|${side}|${m.map?.channel}|${!!m.alphaMap}|${alphaTest > 0}`;
        if (met.has(key)) return;
        met.add(key);
        const as = { side, map: m.map, alphaMap: m.alphaMap || null, alphaTest };
        dark.push(Object.create(o, { material: { value: material }, as: { value: as } }));
      }
      return {
        gather(world, camera) {
          fresh.length = dark.length = 0;
          world.traverse((o) => {
            if (!o.geometry || !o.material) return;
            const features = `${o.isInstancedMesh ? (o.instanceColor ? 2 : 1) : 0}|${o.isSkinnedMesh ? 1 : 0}|${o.receiveShadow ? 1 : 0}|${Object.keys(o.geometry.attributes)}`;
            const multi = Array.isArray(o.material);
            const k = `${multi ? o.material.map(m => m.id) : o.material.id}|${features}`;
            if (!met.has(k)) { met.add(k); fresh.push(o); }
            if (!o.castShadow) return;
            if (multi) for (const m of o.material) gatherDepth(o, m, features);
            else gatherDepth(o, o.material, features);
          });
          if (!fresh.length && !dark.length) return;
          renderer.setRenderTarget(warmTarget);
          renderer.compile(lit, camera, world);
          const fog = world.fog; world.fog = null; // there is none on the shadow map
          renderer.compile(shade, camera, world);
          world.fog = fog;
          renderer.setRenderTarget(null);
        },
        passes(camera) {
          for (const quad of [bright, down, up, grade, clean]) if (quad._mesh) {
            renderer.setRenderTarget(quad === clean ? null : display);
            renderer.compile(quad._mesh, camera);
          }
          renderer.setRenderTarget(null);
        },
        // The share of them that is built. The last touch to each is on this
        // thread, so it is given while the others are still being made.
        ready() {
          const all = renderer.info.programs, since = performance.now();
          for (const p of all) if (!done.has(p) && performance.now() - since < 40 && p.isReady()) { p.getUniforms(); p.getAttributes(); done.add(p); }
          return done.size / Math.max(1, all.length);
        },
      };
    },
    setBudget(level) {
      // Some drivers offer 4x but no 2x. Keep the final edge filter in
      // every mode, even when dropping the multisampled HDR attachment.
      levels = level >= 4 ? 3 : level >= 2 ? 4 : LEVELS;
      // Fastest keeps 2x smoothing, and makes its glow at half the usual size.
      const next = level === 6 || level === 2 ? reduced : level >= 3 ? 0 : samples;
      const half = level === 6 ? 3 : 2; if (half !== shift) { shift = half; sizeGlow(); }
      if (scene.samples !== next) { scene.dispose(); scene.samples = next; }
    },
    setSize(w, h) {
      scene.setSize(w, h); display.setSize(w, h);
      width = w; height = h; sizeGlow();
    },
    // Every shader the world will ever ask for, built now rather than the first time something comes into view
    compile(world, camera) { renderer.setRenderTarget(scene); try { renderer.compile(world, camera); } catch { /* it will build them as it meets them */ } renderer.setRenderTarget(null); },
    profile() { return probe ||= createRenderProbe(renderer); },
    render(world, camera, sample = false) {
      const measuring = sample && probe?.begin();
      renderer.setRenderTarget(scene);
      renderer.render(world, camera);
      // The post passes read only scene colour. Never discard that texture:
      // WEBGL_multisampled_render_to_texture can resolve it on target switch.
      gl.invalidateFramebuffer?.(gl.DRAW_FRAMEBUFFER, depth);
      const auto = renderer.autoClear;
      renderer.autoClear = false;
      if (measuring) probe.bloom();
      run(bright, scene, mips[0]);
      for (let i = 1; i < levels; i++) run(down, mips[i - 1], mips[i]);
      for (let i = levels - 1; i > 0; i--) run(up, mips[i], mips[i - 1]);
      const u = grade.material.uniforms;
      u.glow.value = mips[0].texture; u.toneMappingExposure.value = renderer.toneMappingExposure;
      if (measuring) probe.grade();
      run(grade, scene, display);
      if (measuring) probe.edges();
      run(clean, display, null);
      if (measuring) probe.end();
      renderer.autoClear = auto;
    },
  };
}
