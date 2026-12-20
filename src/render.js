// Frame pipeline: scene (4x MSAA, HDR) → bloom → tone mapping → edge clean-up → screen.
// The stock composer runs every full-screen pass through multisampled buffers;
// here only the scene itself is multisampled, for the same picture in far less time.
import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

const VERT = 'in vec3 position; in vec2 uv; out vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';
const HEAD = 'precision highp float; in vec2 vUv; out vec4 color; uniform sampler2D tex; uniform vec2 texel;\n';
const pass = (fragmentShader, uniforms = {}, extra = {}) => new FullScreenQuad(new THREE.RawShaderMaterial({
  glslVersion: THREE.GLSL3, vertexShader: VERT, fragmentShader, depthTest: false, depthWrite: false, toneMapped: false,
  uniforms: { tex: { value: null }, texel: { value: new THREE.Vector2() }, ...uniforms }, ...extra,
}));

// 13 overlapping taps: shrinks without shimmering when the camera moves
const DOWN = `vec3 s(float x, float y){ return min(texture(tex, vUv + vec2(x, y) * texel).rgb, vec3(24.)); }
  vec3 shrink(){
    vec3 c = s(0.,0.) * .125 + (s(-1.,-1.) + s(1.,-1.) + s(-1.,1.) + s(1.,1.)) * .125;
    c += (s(-2.,0.) + s(2.,0.) + s(0.,-2.) + s(0.,2.)) * .0625;
    return c + (s(-2.,-2.) + s(2.,-2.) + s(-2.,2.) + s(2.,2.)) * .03125;
  }`;

const LEVELS = 6;

// WebGL2 can expose different sample counts for depth, RGBA8 and HDR.
// Use a compatible pair rather than allocating an incomplete framebuffer.
export function sceneFormat(gl) {
  const hdr = !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'));
  const counts = format => Array.from(gl.getInternalformatParameter(gl.RENDERBUFFER, format, gl.SAMPLES) || []);
  const depth = counts(gl.DEPTH_COMPONENT24);
  const supported = counts(hdr ? gl.RGBA16F : gl.RGBA8).filter(n => n <= 4 && depth.includes(n));
  const samples = Math.max(0, ...supported);
  return { type: hdr ? THREE.HalfFloatType : THREE.UnsignedByteType, samples, reduced: supported.includes(2) ? 2 : samples };
}

export function createPipeline(renderer, { strength = 0.2, threshold = 0.85 } = {}) {
  const { type, samples, reduced } = sceneFormat(renderer.getContext());
  if (type === THREE.UnsignedByteType) threshold *= .8;
  const half = { type, depthBuffer: false };
  // Depth is needed while drawing the scene, but no subsequent pass reads
  // it. Resolve every colour sample and discard only the spent MSAA depth.
  const buffers = { type, samples, resolveDepthBuffer: false, storeMultisampledDepthBuffer: false };
  const scene = new THREE.WebGLRenderTarget(1, 1, buffers);
  const display = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false });
  const mips = Array.from({ length: LEVELS }, () => new THREE.WebGLRenderTarget(1, 1, half));

  const bright = pass(`${HEAD}uniform float threshold; ${DOWN}
    void main(){ vec3 c = shrink(); float l = dot(c, vec3(.2126, .7152, .0722));
      color = vec4(c * smoothstep(threshold, threshold + .12, l), 1.); }`, { threshold: { value: threshold } });
  const down = pass(`${HEAD}${DOWN} void main(){ color = vec4(shrink(), 1.); }`);
  const up = pass(`${HEAD}
    vec3 s(float x, float y){ return texture(tex, vUv + vec2(x, y) * texel).rgb; }
    void main(){ color = vec4((s(0.,0.) * 4. + (s(-1.,0.) + s(1.,0.) + s(0.,-1.) + s(0.,1.)) * 2. + s(-1.,-1.) + s(1.,-1.) + s(-1.,1.) + s(1.,1.)) / 16., 1.); }`,
  {}, { blending: THREE.AdditiveBlending, transparent: true });
  const grade = pass(`#define saturate(a) clamp(a, 0., 1.)
    ${HEAD}uniform sampler2D glow; uniform float strength;
    #include <tonemapping_pars_fragment>
    #include <colorspace_pars_fragment>
    void main(){
      vec3 c = texture(tex, vUv).rgb + texture(glow, vUv).rgb * strength;
      color = sRGBTransferOETF(vec4(ACESFilmicToneMapping(c), 1.));
      // Half a step of noise hides banding in the night sky
      color.rgb += (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) - .5) / 255.;
    }`, { glow: { value: null }, strength: { value: strength }, toneMappingExposure: { value: 1 } });

  // MSAA smooths geometry but not very bright edges. This finds what is left by
  // contrast and blends along the edge; everything else passes through untouched.
  const clean = pass(`${HEAD}
    vec3 s(vec2 p){ return textureLod(tex, p, 0.).rgb; }
    float luma(vec3 c){ return dot(c, vec3(.299, .587, .114)); }
    void main(){
      vec3 m = s(vUv);
      float nw = luma(s(vUv + vec2(-.5, .5) * texel)), ne = luma(s(vUv + vec2(.5) * texel));
      float sw = luma(s(vUv - vec2(.5) * texel)), se = luma(s(vUv + vec2(.5, -.5) * texel)), c = luma(m);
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
  let levels = LEVELS;
  const run = (quad, from, to) => {
    const u = quad.material.uniforms;
    u.tex.value = from.texture; u.texel.value.set(1 / from.width, 1 / from.height);
    renderer.setRenderTarget(to);
    quad.render(renderer);
  };

  return {
    warm(world, camera) {
      renderer.setRenderTarget(warmTarget);
      renderer.render(world, camera);
      renderer.setRenderTarget(null);
    },
    finishWarm() { warmTarget.dispose(); },
    setBudget(level) {
      // Some drivers offer 4x but no 2x. Keep the final edge filter in
      // every mode, even when dropping the multisampled HDR attachment.
      levels = level >= 4 ? 3 : level >= 2 ? 4 : LEVELS;
      const next = level >= 3 ? 0 : level === 2 ? reduced : samples;
      if (scene.samples !== next) { scene.dispose(); scene.samples = next; }
    },
    setSize(w, h) {
      scene.setSize(w, h); display.setSize(w, h);
      mips.forEach((m, i) => m.setSize(Math.max(2, w >> (i + 2)), Math.max(2, h >> (i + 2))));
    },
    // Every shader the world will ever ask for, built now rather than the first time something comes into view
    compile(world, camera) { renderer.setRenderTarget(scene); try { renderer.compile(world, camera); } catch { /* it will build them as it meets them */ } renderer.setRenderTarget(null); },
    render(world, camera) {
      renderer.setRenderTarget(scene);
      renderer.render(world, camera);
      const auto = renderer.autoClear;
      renderer.autoClear = false;
      run(bright, scene, mips[0]);
      for (let i = 1; i < levels; i++) run(down, mips[i - 1], mips[i]);
      for (let i = levels - 1; i > 0; i--) run(up, mips[i], mips[i - 1]);
      const u = grade.material.uniforms;
      u.glow.value = mips[0].texture; u.toneMappingExposure.value = renderer.toneMappingExposure;
      run(grade, scene, display);
      run(clean, display, null);
      renderer.autoClear = auto;
    },
  };
}
