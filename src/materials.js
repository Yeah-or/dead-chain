// Shared uniforms and the procedural material patches used across the world.
import * as THREE from 'three';
import { MAX_ACTIVE } from './pacing.js';
import { R, rng } from './sphere.js';

// Use the same distance in the centre and corners of the frame as the
// scenery culler. Interpolating the position keeps large triangles accurate.
const chunks = THREE.ShaderChunk;
// No energy reaches an unlit or back-facing fragment. Skip the expensive
// specular lobe there. Clearcoat has a separate normal and must still run.
chunks.lights_physical_pars_fragment = chunks.lights_physical_pars_fragment.replace(
  'vec3 irradiance = dotNL * directLight.color;',
  `#ifndef USE_CLEARCOAT
    if (dotNL <= 0.0 || !directLight.visible) return;
  #endif
    // A fully shadowed light also has no specular contribution.
    if (directLight.color == vec3(0.)) return;
  $&`
);
// The attenuation window is exactly zero at and beyond the light's
// cutoff. Skip the power and normalization there for the three lanterns.
chunks.lights_pars_begin = chunks.lights_pars_begin.replace(
  'vec3 lVector = pointLight.position - geometryPosition;',
  `$&
    if (pointLight.distance > 0.0 && dot(lVector, lVector) >= pointLight.distance * pointLight.distance) {
      light.direction = vec3(0.0, 0.0, 1.0);
      light.color = vec3(0.0);
      light.visible = false;
      return;
    }`
);
// Each point light is evaluated by the same fragment, with the same normal.
// If it lies behind the surface, skip even the distance and falloff. Match
// Lambert grass and standard materials without a separate clearcoat normal.
chunks.lights_fragment_begin = chunks.lights_fragment_begin.replace(
  'getPointLightInfo( pointLight, geometryPosition, directLight );',
  `#if (defined( STANDARD ) && !defined( USE_CLEARCOAT )) || defined( LAMBERT )
    if (pointLight.color == vec3(0.) || dot(geometryNormal, pointLight.position - geometryPosition) <= 0.0) {
      directLight.direction = vec3(0.0, 0.0, 1.0);
      directLight.color = vec3(0.0);
      directLight.visible = false;
    } else
  #endif
    { $& }`
);
// These surfaces have no direct diffuse or specular contribution on the back.
// Test before the directional shadow lookup. Clearcoat has its own normal.
chunks.lights_fragment_begin = chunks.lights_fragment_begin.replace(
  'getDirectionalLightInfo( directionalLight, directLight );',
  `$&
  #if (defined( STANDARD ) && !defined( USE_CLEARCOAT )) || defined( LAMBERT )
    directLight.visible = directLight.visible && dot(geometryNormal, directLight.direction) > 0.0;
  #endif`
);
// Rotate the same five PCF taps as a unit. Only the per-pixel angle
// varies. The golden-angle disk itself is constant for every fragment.
const phase = 'float phi = interleavedGradientNoise( gl_FragCoord.xy ) * PI2;';
if (chunks.shadowmap_pars_fragment.includes(phase)) {
  let pcf = chunks.shadowmap_pars_fragment.replace(phase,
    '$&\n mat2 tapRotation = mat2(cos(phi), sin(phi), -sin(phi), cos(phi));');
  for (let i = 0; i < 5; i++) {
    const angle = 2.399963229728653 * i, radius = Math.sqrt((i + .5) / 5);
    const x = (radius * Math.cos(angle)).toFixed(10), y = (radius * Math.sin(angle)).toFixed(10);
    pcf = pcf.replace(`vogelDiskSample( ${i}, 5, phi )`, `(tapRotation * vec2(${x}, ${y}))`);
  }
  chunks.shadowmap_pars_fragment = pcf;
}

// The main lit programs already interpolate exactly -mvPosition.xyz.
// Reuse those three components. Custom fog shaders (water, pits) and
// unlit materials still need their own view-space varying.
for (const name of ['fog_pars_vertex', 'fog_pars_fragment']) {
  chunks[name] = chunks[name].replace('varying float vFogDepth;', `
    #if defined( STANDARD ) || defined( LAMBERT )
      #define vFogView (-vViewPosition)
    #else
      varying vec3 vFogView;
    #endif`);
}
chunks.fog_vertex = `
  #if defined( USE_FOG ) && !defined( STANDARD ) && !defined( LAMBERT )
    vFogView = mvPosition.xyz;
  #endif
`;
// Keep the original close-range haze. The extra layer closes before props
// can be removed (51 m under load) and lifts for the orbital shot.
chunks.fog_fragment = `
  #ifdef USE_FOG
    #ifdef FOG_EXP2
      float fogDistance = length(vFogView);
      float haze = fogDistance * fogDensity;
      float mistStart = mix(34., 20., smoothstep(.006, .021, fogDensity));
      float mistEnd = mix(60., 50., smoothstep(.021, .027, fogDensity));
      float altitude = length(cameraPosition) - ${R.toFixed(1)};
      float veil = smoothstep(mistStart, mistEnd, fogDistance) * (1. - smoothstep(40., 90., altitude));
      float fogFactor = 1. - exp(-haze * haze) * (1. - veil);
    #else
      float fogFactor = smoothstep(fogNear, fogFar, -vFogView.z);
    #endif
    gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, fogFactor);
  #endif
`;

// Smooth value noise baked into a tiling 3D texture: one lookup per octave is
// far cheaper than computing it for every pixel.
const CELLS = 24, TEXELS = 4;
const lattice = Float32Array.from({ length: CELLS ** 3 }, rng(99));
const at = (x, y, z) => lattice[((z % CELLS) * CELLS + (y % CELLS)) * CELLS + (x % CELLS)];
// The very same noise, for code that has to agree with the shaders
export function noiseAt(x, y, z) {
  const wrap = (v) => ((v % CELLS) + CELLS) % CELLS;
  x = wrap(x); y = wrap(y); z = wrap(z);
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), e = (t) => t * t * (3 - 2 * t);
  const a = e(x - i), b = e(y - j), c = e(z - k);
  const row = (J, K) => at(i, J, K) * (1 - a) + at(i + 1, J, K) * a;
  return (row(j, k) * (1 - b) + row(j + 1, k) * b) * (1 - c) + (row(j, k + 1) * (1 - b) + row(j + 1, k + 1) * b) * c;
}
function noiseTexture() {
  const n = CELLS * TEXELS;
  const data = new Uint16Array(n ** 3);
  const ease = Array.from({ length: TEXELS }, (_, i) => { const t = i / TEXELS; return t * t * (3 - 2 * t); });
  let o = 0;
  for (let z = 0; z < n; z++) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const i = Math.floor(x / TEXELS), j = Math.floor(y / TEXELS), k = Math.floor(z / TEXELS);
    const a = ease[x % TEXELS], b = ease[y % TEXELS], c = ease[z % TEXELS];
    const row = (J, K) => at(i, J, K) * (1 - a) + at(i + 1, J, K) * a;
    const val = (row(j, k) * (1 - b) + row(j + 1, k) * b) * (1 - c) + (row(j, k + 1) * (1 - b) + row(j + 1, k + 1) * b) * c;
    data[o++] = THREE.DataUtils.toHalfFloat(val);
  }
  const t = new THREE.Data3DTexture(data, n, n, n);
  t.format = THREE.RedFormat; t.type = THREE.HalfFloatType;
  t.minFilter = t.magFilter = THREE.LinearFilter;
  t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping;
  t.needsUpdate = true;
  return t;
}

export const HOLES = MAX_ACTIVE; // as many as there can be zombies
const PIT_HALF = HOLES / 2, PIT_THRESHOLD = 6;
const pitUniforms = {
  uPitN: { value: 0 },
  uPits: { value: Array.from({ length: HOLES }, () => new THREE.Vector4()) }, // centre and squared radius
  uPitBounds: { value: Array.from({ length: 4 }, () => new THREE.Vector3()) }, // two centre/half-size pairs
};

// After camera culling, enclose the front and back halves of the pit list
// separately. Slots are already contiguous, so each shader needs just one
// loop, even where both boxes overlap. No changes to the order or radii.
export function updatePitBounds() {
  const n = pitUniforms.uPitN.value;
  if (n < PIT_THRESHOLD) return;
  const pits = pitUniforms.uPits.value, boxes = pitUniforms.uPitBounds.value;
  for (let first = 0, box = 0; first < n; first += PIT_HALF, box += 2) {
    const end = Math.min(first + PIT_HALF, n);
    let x0 = Infinity, y0 = Infinity, z0 = Infinity;
    let x1 = -Infinity, y1 = -Infinity, z1 = -Infinity;
    for (let i = first; i < end; i++) {
      const p = pits[i];
      // Grass uses the full radius. Allow for float32 rounding on upload.
      const r = Math.sqrt(p.w) + 0.01;
      x0 = Math.min(x0, p.x - r); x1 = Math.max(x1, p.x + r);
      y0 = Math.min(y0, p.y - r); y1 = Math.max(y1, p.y + r);
      z0 = Math.min(z0, p.z - r); z1 = Math.max(z1, p.z + r);
    }
    boxes[box].set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    boxes[box + 1].set((x1 - x0) / 2, (y1 - y0) / 2, (z1 - z0) / 2);
  }
}

const PIT_TEST = /* glsl */ `
uniform int uPitN;
uniform vec4 uPits[${HOLES}];
uniform vec3 uPitBounds[4];
bool inPit(vec3 p, float scale) {
  int first = 0, end = uPitN;
  if (uPitN >= ${PIT_THRESHOLD}) {
    if (any(greaterThan(abs(p - uPitBounds[0]), uPitBounds[1]))) first = ${PIT_HALF};
    if (uPitN > ${PIT_HALF} && any(greaterThan(abs(p - uPitBounds[2]), uPitBounds[3]))) end = ${PIT_HALF};
  }
  for (int i = first; i < end; ++i) {
    vec3 d = p - uPits[i].xyz;
    if (dot(d, d) < uPits[i].w * scale) return true;
  }
  return false;
}
`;

export const uniforms = {
  uNoise: { value: noiseTexture() },
  uTime: { value: 0 },
  uBeat: { value: 0 }, // 1 on the beat, decays to 0
  uWaveR: { value: 0 }, // radius of the pulse wave, metres
  uWaveOrigin: { value: new THREE.Vector3(0, 1, 0) },
  uHits: { value: Array.from({ length: 8 }, () => new THREE.Vector4(0, 1, 0, -99)) }, // where orders landed, and when
  ...pitUniforms,
  uOpenings: { value: true }, // any visible patch over the stairs or the pool
  uImpactN: { value: 0 },
  uImpact: { value: Array.from({ length: 8 }, () => new THREE.Vector4()) },
  uRadii: { value: Array.from({ length: 8 }, () => new THREE.Vector2()) },
  uWells: { value: [0, 1].map(() => new THREE.Matrix4().makeTranslation(9, 9, 9)) }, // where stairs go down: world → a box from -1 to 1
  uPool: { value: new THREE.Matrix4().makeTranslation(9, 9, 9) }, // the same for a round hole with water in it
  uDread: { value: 0 }, // 1 while something very expensive is on its way up
  uWet: { value: 0 }, // how much Pip stirs the water
  uCut: { value: 1 }, // 1 while the camera is behind Pip, 0 when it comes close to watch him work
  uPip: { value: new THREE.Vector3() },
  uUp: { value: new THREE.Vector3(0, 1, 0) },
  uLifeR: { value: 0 }, // how far the green has spread from where the seed went in, metres over the ground; 0 before it has
  uLifeO: { value: new THREE.Vector3(0, 1, 0) }, // and where that was
  uHeal: { value: 0 }, // 0 while they are dead, 1 once they are themselves again
  uDay: { value: 0 }, // 0 the long night, 1 the morning after
};
// A landing's two radii and strength are constant over the entire screen.
// Pack only the active ones, preserving the order of addition on the GPU.
export function updateImpacts() {
  const now = Math.fround(uniforms.uTime.value);
  let n = 0;
  for (const hit of uniforms.uHits.value) {
    const age = Math.fround(now - Math.fround(hit.w));
    if (age >= Math.fround(2.4)) continue;
    const fade = 1 - age / 2.4;
    uniforms.uImpact.value[n].set(hit.x, hit.y, hit.z, fade * fade);
    uniforms.uRadii.value[n++].set(6.5 * (1 - Math.exp(-age * 2.6)), 3.6 * (1 - Math.exp(-age * 2)));
  }
  uniforms.uImpactN.value = n;
}

const alive = (s) => { s.uniforms.uLifeR = uniforms.uLifeR; s.uniforms.uLifeO = uniforms.uLifeO; };
// What belongs to the night goes when the green reaches it (turn -1), and what belongs to the morning comes up in its place (turn 1).
// Each thing as a whole, by where it stands
const TURN_HEAD = 'uniform float uLifeR; uniform vec3 uLifeO;\n';
const turning = (turn) => (!turn ? '' : /* glsl */ `
#ifdef USE_INSTANCING
{ vec3 lr = instanceMatrix[3].xyz;
  float l = uLifeR <= 0. ? 0. : smoothstep(uLifeR, uLifeR - 10., acos(clamp(dot(normalize(lr), uLifeO), -1., 1.)) * ${R.toFixed(1)});
  ${turn < 0 ? 'transformed *= 1. - l * l; transformed.y -= l * 1.2;' : 'transformed *= l * (1. + .3 * sin(l * 3.1416));'}
}
#endif`);
export function turns(mat, turn) {
  const before = mat.onBeforeCompile, key = mat.customProgramCacheKey?.() || mat.type;
  mat.onBeforeCompile = (s, r) => { before?.(s, r); alive(s); s.vertexShader = TURN_HEAD + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>' + turning(turn)); };
  mat.customProgramCacheKey = () => key + '-turn' + turn;
  return mat;
}
// Their shadows must come and go with them
export const turnShadow = (turn) => turns(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), turn);

export const PULSE = new THREE.Color('#4d3dff'); // Injective's own blue
export const FOG = new THREE.Color('#16304a');

export const NOISE = /* glsl */ `
uniform highp sampler3D uNoise;
// The volume has one linear-filtered level. Explicit LOD needs no
// implicit derivatives in conditional samples.
float vnoise(vec3 p){ return textureLod(uNoise, p / ${CELLS.toFixed(1)}, 0.).r; }
float fbm2(vec3 p){ return vnoise(p)*.66 + vnoise(p*2.03+7.1)*.34; }
float fbm(vec3 p){ return vnoise(p)*.53 + vnoise(p*2.03+7.1)*.27 + vnoise(p*4.1+3.7)*.13 + vnoise(p*8.3+1.3)*.07; }
// How alive this spot is: 0 until the green reaches it, 1 once it has gone past. Its edge is ragged
uniform float uLifeR; uniform vec3 uLifeO;
float lifeAt(vec3 p){ if (uLifeR <= 0.) return 0.; return smoothstep(uLifeR, uLifeR - 16., acos(clamp(dot(normalize(p), uLifeO), -1., 1.)) * ${R.toFixed(1)} + (vnoise(p * .31) - .5) * 12.); }
`;

export const VERT_HEAD = 'varying vec3 vWP;\n';
export const VERT_WP = /* glsl */ `
#include <begin_vertex>
{
  vec4 q = vec4(transformed, 1.);
  #ifdef USE_INSTANCING
    q = instanceMatrix * q;
  #endif
  vWP = (modelMatrix * q).xyz;
}`;

const GROUND = 'uniform sampler2D uSoil, uTurf;\n';
export const BUMP = /* glsl */ `
vec3 bumpNormal(vec3 n, float h){
  vec3 p = -vViewPosition;
  vec3 dx = dFdx(p), dy = dFdy(p);
  vec3 r1 = cross(dy, n), r2 = cross(n, dx);
  float det = dot(dx, r1);
  vec3 g = sign(det) * (dFdx(h) * r1 + dFdy(h) * r2);
  vec3 b = abs(det) * n - g;
  float l = dot(b, b);
  return l > 1e-20 ? b * inversesqrt(l) : n; // flat or edge-on pixels would give NaN
}`;

// Snow lies on whatever faces the sky, thicker where the noise has blown it.
// Needs NOISE. n: the way the surface faces, in the world.
export const SNOW = /* glsl */ `
float snowOn(vec3 p, vec3 n, float lots){
  if (dot(p, p) < ${((R - 0.9) ** 2).toFixed(1)}) return 0.; // none in the subway
  // The two octaves stay in [0,1], so wind can change exposure by at
  // most .4. No volume reads are needed on vertical walls or undersides.
  float slope = dot(n, normalize(p));
  if (slope + lots < .099) return 0.;
  if (slope + lots > 1.121) return 1. - lifeAt(p);
  return smoothstep(.5, .72, slope + (fbm2(p * 1.9) - .5) * .8 + lots) * (1. - lifeAt(p));
}
vec3 snowTint(vec3 p){ return mix(vec3(.33,.42,.58), vec3(.62,.69,.80), smoothstep(.25, .75, fbm2(p * .7 + 3.))); }
// Single crystals that catch the moon, only up close
float glint(vec3 p, vec3 v, float snow){
  if (v.z >= 14. || snow <= 0.) return 0.;
  float spark = smoothstep(.69, .8, vnoise(p * 31. + normalize(v) * 2.));
  if (spark <= 0.) return 0.;
  return spark * smoothstep(.6, .75, vnoise(p * 47.)) * smoothstep(14., 5., v.z);
}
`;
// Goes after the normal is known. lots: how easily it settles, from -1 to 1
export const snowed = (lots = 0, extra = '', exposed = '') => /* glsl */ `
          { vec3 wn = inverseTransformDirection(normal, viewMatrix);
          snow = snowOn(vWP, wn, ${typeof lots === 'string' ? lots : lots.toFixed(2)});
          ${extra ? `if (snow > 0.) snow = snow${extra};` : ''}
          ${exposed ? `if (snow < 1.) { ${exposed} }` : ''}
          if (snow > 0.) diffuseColor.rgb = mix(diffuseColor.rgb, snowTint(vWP), snow);
          roughnessFactor = mix(roughnessFactor, .88, snow); metalnessFactor *= 1. - snow; }`;

// Fades anything that comes between the camera and Pip.
export const CUTOUT = /* glsl */ `
          if (vViewPosition.z < mix(3.3, 6.9, uCut)) {
            float open = smoothstep(.5, 1.15, length(vViewPosition.xy - vec2(0., -.35))); // only what really stands between the camera and him
            open = max(open, smoothstep(mix(2.3, 5.5, uCut), mix(3.3, 6.9, uCut), vViewPosition.z));
            if (open < .02) discard;
            diffuseColor.a *= open; // resolved by MSAA coverage, so it fades without speckle
          }`;

// Stone, wood, iron: grime, moss near the ground, bumps, and a soft cut-out
// so nothing ever blocks the view between the camera and Pip.
// floor: zombies can break through it. worn: paint scratched down to the
// primer. glow: how much of its own colour it gives off. snow: see snowed().
// paint: a colour it is given, new, when the green reaches it
// decay: how far a thing has been left to itself (stains that ran down it and dried, hairline cracks, the colour gone out of it);
// rust: brown coming through. Both are washed off again where the planet has come alive
export function weathered({ bump = 0.05, scale = 2.4, moss = 0.5, snow = 0, floor = false, worn = 0, glow = 0, turn = 0, paint = null, detailMap = null, decay = 0, rust = 0, ...opts } = {}) {
  const coat = paint ? new THREE.Color(paint) : null;
  // The numbers travel beside the shader and not inside it. Written into the
  // text, each stone, plank and rail had a shader of its own to be built.
  const fix = (v, n) => +v.toFixed(n);
  const wear = {
    uGrain: { value: new THREE.Vector4(fix(scale, 2), fix(scale * 2.2, 2), fix(bump, 3), fix(snow, 2)) },
    uMoss: { value: new THREE.Vector2(fix(moss, 2), fix(moss * 0.22, 3)) },
    uWorn: { value: new THREE.Vector2(fix(worn, 2), fix(glow, 3)) },
    uDecay: { value: new THREE.Vector4(fix(0.36 * decay, 3), fix(0.46 * decay, 3), fix(0.62 * decay, 3), fix(rust, 3)) },
    uCoat: { value: coat ? new THREE.Vector3(fix(coat.r, 3), fix(coat.g, 3), fix(coat.b, 3)) : new THREE.Vector3() },
  };
  const WEAR = 'uniform vec4 uGrain, uDecay; uniform vec2 uMoss, uWorn; uniform vec3 uCoat;\n';
  // All volume reads below use explicit LOD. Keep the bump derivatives
  // outside this branch so snow edges still receive the original relief.
  const exposed = /* glsl */ `
          vec3 clean = diffuseColor.rgb;
          float grime = fbm(vWP * uGrain.x);
          diffuseColor.rgb *= .5 + grime;
          ${moss || decay || rust ? 'float patches = fbm2(vWP * 1.3 + 20.);' : ''}
          ${moss ? `float mossy = smoothstep(.5, .72, patches) * uMoss.x;
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.06,.13,.07), mossy);` : ''}
          ${decay || rust ? /* glsl */ `{
            vec3 upD = normalize(vWP);
            float ran = vnoise((vWP - upD * dot(vWP, upD) * .9) * 3.6 + 5.); // the same all the way down a wall
            float grey = dot(diffuseColor.rgb, vec3(.3, .59, .11));
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(grey) * vec3(.9, .96, 1.04), uDecay.x);
            diffuseColor.rgb *= 1. - uDecay.y * smoothstep(.5, .82, ran);
            ${rust ? `diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.2, .095, .04) * (.6 + grime), uDecay.w * smoothstep(.46, .7, ran * .55 + grime * .5));` : ''}
            diffuseColor.rgb *= 1. - uDecay.z * (1. - smoothstep(0., .016, abs(patches - .41))) * (1. - smoothstep(12., 30., length(vViewPosition)));
          }` : ''}
          float life = lifeAt(vWP);
          if (life > 0.) { // washed clean, and then grown over: ivy from the ground up, and small flowers in the ivy
            vec3 up3 = normalize(vWP); float high = length(vWP) - ${R.toFixed(1)};
            diffuseColor.rgb = mix(diffuseColor.rgb, clean * 1.12 + .02, life);
            float ivy = smoothstep(.5, .66, fbm2(vWP * .9 + 20.) + uMoss.y - smoothstep(1., 9., high) * .2) * life * ${moss > 0.02 ? '1.' : '0.'};
            if (ivy > 0.) {
              vec3 leafC = mix(vec3(.07,.3,.08), vec3(.22,.55,.12), vnoise(vWP * 6.));
              float bloom = smoothstep(.8, .86, vnoise(vWP * 11.)) * ivy;
              if (bloom > 0.) leafC = mix(leafC, mix(vec3(1.,.5,.72), vec3(1.,.9,.35), step(.5, vnoise(vWP * 2.1 + 4.))), bloom);
              diffuseColor.rgb = mix(diffuseColor.rgb, leafC, ivy);
            }
            ${coat ? `diffuseColor.rgb = mix(diffuseColor.rgb, uCoat * (.82 + .3 * grime), life * .94);` : ''}
          }`;
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, alphaToCoverage: true, roughnessMap: detailMap, ...opts });
  mat.onBeforeCompile = (s) => {
    s.uniforms.uNoise = uniforms.uNoise; s.uniforms.uCut = uniforms.uCut; alive(s);
    if (floor) Object.assign(s.uniforms, pitUniforms);
    Object.assign(s.uniforms, wear);
    s.vertexShader = (turn ? TURN_HEAD : '') + VERT_HEAD + s.vertexShader.replace('#include <begin_vertex>', VERT_WP.replace('#include <begin_vertex>', '#include <begin_vertex>' + turning(turn)));
    s.fragmentShader =
      'uniform float uCut;\n' + WEAR + (floor ? PIT_TEST : '') + VERT_HEAD + NOISE +
      s.fragmentShader
        // Store relief in the roughness map, keeping alpha shadows intact. One mip-filtered read
        // instead of two of the high-frequency 3D noise samples.
        .replace('#include <map_fragment>', detailMap ? `
          vec4 finishSample = texture2D(roughnessMap, vRoughnessMapUv);
          float relief = 1. - smoothstep(18., 43., length(vViewPosition));
          float micro = (finishSample.a - .5) * relief;
          finishSample.rgb *= relief;
          diffuseColor.rgb *= 1. + micro * 1.45;` : '#include <map_fragment>')
        .replace('#include <roughnessmap_fragment>', detailMap ? `
          float roughnessFactor = clamp(roughness - .23 * micro - .22 * length(finishSample.rgb), .28, 1.);` : '#include <roughnessmap_fragment>')
        .replace('void main() {', BUMP + SNOW + '\nvoid main() { float snow = 0.;')
        .replace('#include <color_fragment>', /* glsl */ `
          #include <color_fragment>
          ${floor ? 'if (inPit(vWP, .6)) discard;' : CUTOUT}
          ${worn ? /* glsl */ `
          vec3 own = diffuseColor.rgb;
          float bare = smoothstep(.6, .66, fbm(vWP * 1.7 + 9.)) * uWorn.x;
          float nick = abs(vnoise(vec3(vWP.x * .8 + vWP.y * 5., vWP.y * 1.3 - vWP.z * 4., vWP.z * .7)) - .5), nick2 = abs(vnoise(vec3(vWP.z * 6. - vWP.y * 3., vWP.x * .6, vWP.y * .9) + 31.) - .5);
          // Each scratch has its own breakup mask, sampled only on the line.
          float scratches = 0.;
          if (nick < .016) scratches = smoothstep(.016, .004, nick) * smoothstep(.45, .6, vnoise(vWP * .9 + 3.));
          if (nick2 < .013) scratches += smoothstep(.013, .003, nick2) * smoothstep(.5, .62, vnoise(vWP * .7 + 50.));
          bare = max(bare, scratches * uWorn.x);
          bare = clamp(bare, 0., 1.);
          diffuseColor.rgb = mix(own, vec3(.055, .05, .052), bare);` : ''}
          ${detailMap ? 'diffuseColor.rgb += finishSample.rgb * .15;' : ''}`)
        .replace('#include <normal_fragment_maps>', /* glsl */ `
          #include <normal_fragment_maps>
          normal = bumpNormal(normal, ${detailMap ? 'micro * .008 + fbm2' : 'fbm'}(vWP * uGrain.y) * uGrain.z${worn ? ' - bare * .012' : ''});${snowed('uGrain.w', floor ? ' * smoothstep(.4, .56, fbm2(vWP * .45 + 60.))' : '', exposed)}`)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>${glow ? `\n totalEmissiveRadiance += ${worn ? 'own * (1. - bare * .93)' : 'vColor.rgb'} * uWorn.y * (1. - .75 * snow);` : ''}\n totalEmissiveRadiance += vec3(.5,.62,.9) * glint(vWP, vViewPosition, snow) * snow;`);
  };
  mat.customProgramCacheKey = () => `weathered-${[detailMap, moss > 0, moss > 0.02, floor, worn, glow, decay || rust, rust, coat].map((on) => (on ? 1 : 0)).join('')}${turn}`;
  return mat;
}

// The ground: soil with pebbles, moss with fallen leaves, and glowing cracks that
// light up with the pulse. textures: from bakeGround().
export function groundMaterial(textures, solid = false) {
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.96 });
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms, textures, { uPulse: { value: PULSE } });
    s.vertexShader = VERT_HEAD + s.vertexShader.replace('#include <begin_vertex>', VERT_WP);
    s.fragmentShader =
      GROUND + 'uniform float uBeat, uWaveR, uTime; uniform vec3 uWaveOrigin, uPulse; uniform bool uOpenings; uniform mat4 uWells[2], uPool; uniform int uImpactN; uniform vec4 uImpact[8]; uniform vec2 uRadii[8];\n' + PIT_TEST + VERT_HEAD + NOISE +
      s.fragmentShader
        .replace('void main() {', BUMP + SNOW + '\nvoid main() {')
        // Ground has neither metal nor a metal map. With this constant,
        // Three's specular and diffuse Fresnel terms share the same F0.
        .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = 0.;')
        .replace('#include <color_fragment>', /* glsl */ `
          #include <color_fragment>
          ${solid ? '' : `
          if (uOpenings) {
            for (int i = 0; i < 2; i++) { vec3 w = (uWells[i] * vec4(vWP, 1.)).xyz; if (max(abs(w.x), max(abs(w.z), abs(w.y))) < 1.) discard; }
            vec3 w = (uPool * vec4(vWP, 1.)).xyz;
            if (dot(w.xz, w.xz) < 1. && abs(w.y) < 1.) discard;
          }
          // Open where something has dug its way out; pit.js shows what is below
          if (inPit(vWP, .6)) discard;
          `}
          float big = fbm2(vWP * .13), mid = vnoise(vWP * .9);
          // The common scale cancels when the ninth powers are normalized.
          vec3 lean = vec3(0.), p1 = abs(vWP) / ${R.toFixed(1)}, p2 = p1 * p1;
          vec3 p4 = p2 * p2, pw = p4 * p4 * p1;
          pw /= pw.x + pw.y + pw.z;
          vec3 gp = vWP * .29; // one tile every 3.4 m
          vec4 soilT = vec4(0.), turfT = vec4(0.), a, b;
          vec3 leanS = vec3(0.), leanT = vec3(0.);
          // Capture the original mip gradients before diverging. The two
          // normalized texture heights are in [0,1]. Skip a layer only
          // when even its highest possible relief has zero blend weight.
          vec3 gx = dFdx(gp), gy = dFdy(gp);
          float life = lifeAt(vWP);
          float base = big - .47 + (mid - .5) * .12;
          if (life > 0. || base < .251) {
            if (pw.x > .02) { a = textureGrad(uSoil, gp.yz, gx.yz, gy.yz); soilT += a * pw.x; leanS.yz += (a.xy - .5) * pw.x; }
            if (pw.y > .02) { a = textureGrad(uSoil, gp.zx, gx.zx, gy.zx); soilT += a * pw.y; leanS.zx += (a.xy - .5) * pw.y; }
            if (pw.z > .02) { a = textureGrad(uSoil, gp.xy, gx.xy, gy.xy); soilT += a * pw.z; leanS.xy += (a.xy - .5) * pw.z; }
          }
          if (life > 0. || base + (1. - soilT.z) * .16 > -.091) {
            if (pw.x > .02) { b = textureGrad(uTurf, gp.zy, gx.zy, gy.zy); turfT += b * pw.x; leanT.zy += (b.xy - .5) * pw.x; }
            if (pw.y > .02) { b = textureGrad(uTurf, gp.xz, gx.xz, gy.xz); turfT += b * pw.y; leanT.xz += (b.xy - .5) * pw.y; }
            if (pw.z > .02) { b = textureGrad(uTurf, gp.yx, gx.yx, gy.yx); turfT += b * pw.z; leanT.yx += (b.xy - .5) * pw.z; }
          }
          // Moss creeps over the low parts of the soil first
          float mossy = smoothstep(-.09, .09, big - .47 + (turfT.z - soilT.z) * .16 + (mid - .5) * .12);
          lean = mix(leanS * 1.25, leanT, mossy);
          float fine = mix(soilT.z, turfT.z, mossy);
          // Away from the veins, zone is zero and melt is saturated. Even
          // at the lowest possible ridge (-.011), its input is above .09.
          vec3 vein = vWP * .075 + 40.;
          float mask = vnoise(vein) * .66;
          // The second octave can only add [0,.34].
          if (mask > .119 && mask < .601) mask += vnoise(vein * 2.03 + 7.1) * .34;
          float zone = smoothstep(.46, .6, mask);
          float ridge = 1.;
          if (zone > 0.) {
            vec3 cp = vWP * .17 + (fbm2(vWP * .5) - .5) * 1.3;
            ridge = abs(vnoise(cp) - .5);
            // Fine relief is bounded by ±.011. The widest crack ends at
            // .2, and the melt mask has already saturated even with fine=0.
            if (ridge < .212) ridge += (fbm2(vWP * 3.) - .5) * .022;
          }
          float crack = smoothstep(.013, .003, ridge) * zone;
          float halo = smoothstep(.1, .0, ridge) * zone;
          // No drift texture in a melted vein. The second octave can
          // only increase drift, so skip it at full coverage. Keep both
          // texture masks and the relief even under unbroken snow.
          float melt = smoothstep(.03, .09, ridge + (fine - .5) * .03 + (1. - zone));
          float snow = 0.;
          if (melt > 0.) {
            vec3 wind = vWP * .24 + 11.;
            float drift = vnoise(wind) * .66;
            float lift = (mid - .5) * .16, erosion = (fine - .5) * .22;
            if (drift + lift - erosion < .401) drift += vnoise(wind * 2.03 + 7.1) * .34;
            snow = smoothstep(.24, .4, drift + lift - erosion) * melt;
          }
          if (snow < 1.) {
            vec3 soil = mix(vec3(.026,.018,.02), vec3(.17,.118,.092), soilT.z) * (.8 + mid * .4);
            soil = mix(soil, mix(vec3(.06,.056,.066), vec3(.185,.17,.17), soilT.z), soilT.w * .85);
            vec3 turf = mix(vec3(.011,.026,.018), mix(vec3(.085,.17,.062), vec3(.15,.16,.06), smoothstep(.45, .75, mid)), turfT.z);
            turf = mix(turf, mix(vec3(.07,.035,.018), vec3(.3,.165,.06), turfT.z), turfT.w * .9);
            diffuseColor.rgb = mix(soil, turf, mossy);
            diffuseColor.rgb *= 1. - .7 * smoothstep(.04, .01, ridge) * zone;
            diffuseColor.rgb *= 1. - .35 * (1. - melt);
          }
          if (snow > 0.) diffuseColor.rgb = mix(diffuseColor.rgb, snowTint(vWP) * (.9 + .16 * fine), snow);
          lean = mix(lean, lean * .22, snow);
          if (life > 0.) { // a meadow: deep grass, bare earth only where it was trodden, and flowers in drifts
            vec3 meadow = mix(vec3(.035,.16,.035), mix(vec3(.11,.36,.07), vec3(.2,.42,.08), smoothstep(.4, .7, mid)), turfT.z) * (.8 + big * .5);
            meadow = mix(meadow, mix(vec3(.12,.085,.05), vec3(.3,.22,.13), soilT.z), (1. - mossy) * smoothstep(.55, .8, soilT.z) * .45);
            float drift2 = smoothstep(.46, .62, fbm2(vWP * .19 + 70.)), dot1 = smoothstep(.77, .83, vnoise(vWP * 6.1)), kind = vnoise(vWP * .8 + 9.);
            vec3 petal = kind > .66 ? vec3(1.,.86,.22) : kind > .4 ? vec3(1.,.42,.66) : kind > .25 ? vec3(.96,.96,1.) : vec3(.62,.5,1.);
            meadow = mix(meadow, petal, dot1 * drift2);
            diffuseColor.rgb = mix(diffuseColor.rgb, meadow, life); snow *= 1. - life; lean = mix(lean, leanT, life);
          }`)
        .replace('#include <normal_fragment_maps>', /* glsl */ `
          #include <normal_fragment_maps>
          normal = normalize(normal + (viewMatrix * vec4(lean, 0.)).xyz * 1.7);
          float relief = 0.;
          if (snow > 0.) relief = snow * .07 + snow * fbm2(vWP * 1.1) * .16;
          normal = bumpNormal(normal, relief);`)
        .replace('#include <emissivemap_fragment>', /* glsl */ `
          #include <emissivemap_fragment>
          totalEmissiveRadiance += vec3(.5,.62,.9) * glint(vWP, vViewPosition, snow) * snow;
          // Keep glints outside the pulse branch. Beyond the last twig
          // all remaining emission is zero between beats on a quiet night.
          if (uWaveR < 46. || uImpactN > 0 || ridge < .2 || life > 0.) {
            vec3 gd = normalize(vWP);
            // The beat: a thin bright front with a fading wake of finer ripples
            float ragged = (fine - .5) * 1.1;
            float front = 0., wake = 0., ripples = 0.;
            if (uWaveR < 46.) {
              // Texture displacement is at most .55 m. At 4.7 m from
              // the displaced crest the Gaussian rounds to zero in float32.
              vec3 waveDelta = gd - uWaveOrigin;
              float waveLimit = (uWaveR + 5.3) / ${R.toFixed(1)};
              if (dot(waveDelta, waveDelta) <= waveLimit * waveLimit) {
                float wd = length(waveDelta) * ${R.toFixed(1)};
                float gap = uWaveR - wd + ragged;
                float reach = smoothstep(46., 6., uWaveR);
                if (gap < 4.7) front = exp(-gap * gap * 5.) * reach;
                if (gap >= 0.) {
                  wake = exp(-gap * .34) * reach;
                  ripples = wake * smoothstep(.55, 1., sin(gap * 4.2)) * .5;
                }
              }
            }
            // Where an order landed: two quick rings and cracks racing outwards
            float ring = 0., scorch = 0.;
            for (int i = 0; i < uImpactN; i++) {
              vec3 delta = gd - uImpact[i].xyz;
              // At 9 m even the outer ring (radius <= 6.5 m) underflows
              // float32 after maximum displacement from the ground texture.
              if (dot(delta, delta) > ${((9 / R) ** 2).toFixed(10)}) continue;
              float hd = length(delta) * ${R.toFixed(1)} + ragged * .35;
              float fade = uImpact[i].w;
              vec2 offset = hd - uRadii[i];
              ring += (exp(-offset.x * offset.x * 34.) + .6 * exp(-offset.y * offset.y * 60.)) * fade;
              scorch += smoothstep(5.5, .4, hd) * fade * .6;
            }
            // Side cracks can still light up outside the vein zone at a landing.
            float twig = 1.;
            if (ridge < .2 || scorch > 0.) {
              twig = abs(vnoise(vWP * .62 + (fbm2(vWP * 1.7) - .5) * 1.1) - .5);
            }
            float twigs = smoothstep(.02, .004, twig) * smoothstep(.2, .03, ridge) * zone;
            float packets = 0.;
            if (halo > 0. || twigs > 0.) {
              packets = smoothstep(.6, .72, vnoise(vWP * .42 + vec3(0., uTime * .9, uTime * .5)));
            }
            float lit = .45 + uBeat * .25 + packets * .7 + min(1.5, wake * 1.1 + front * 1.6 + scorch * 1.6);
            float core = smoothstep(.0055, .001, ridge) * zone;
            vec3 glow = mix(uPulse * vec3(.55, 1.15, 1.), vec3(.3, 1., .42) * .35, life); // tone mapping pushes bright blue towards pink. Where the green has come, the veins carry sap
            vec3 hot = mix(vec3(.2, .24, 1.), vec3(.35, .9, .3) * .3, life);
            totalEmissiveRadiance += vec3(.45, 1., .5) * life * (1. - life) * 3.2; // the edge of it, coming
            float anyCrack = smoothstep(.07, .012, twig); // ordinary cracks wake up near a landing
            totalEmissiveRadiance += glow * (crack * lit * 1.1 + twigs * lit * .75
              + halo * (.09 + uBeat * .05 + packets * .08 + wake * .22 + scorch * .12)
              + (front * .2 + ripples * .16) * (.45 + fine) + ring * 1.1 + scorch * (anyCrack * 1.4 + .07));
            totalEmissiveRadiance += hot * (core * (packets * .7 + min(1.2, front + wake * .4 + scorch)) + ring * ring * .3);
          }`);
  };
  mat.customProgramCacheKey = () => solid ? 'soil-solid' : 'soil-cut';
  return mat;
}

// Coordinates are world space. An expanded box conservatively includes
// every point where the fragment test could cut through a patch, including
// pits crossing the cube seams and the edge of a moving camera frustum.
export function cutsGround(box, pits, count) {
  for (let i = 0; i < count; i++) {
    const p = pits[i];
    const dx = Math.max(box.min.x - p.x, p.x - box.max.x, 0);
    const dy = Math.max(box.min.y - p.y, p.y - box.max.y, 0);
    const dz = Math.max(box.min.z - p.z, p.z - box.max.z, 0);
    // inPit(vWP, .6) cuts a smaller disk in soil than through the grass.
    // A patch intersecting just the grass fringe is safe for early depth.
    if (dx*dx + dy*dy + dz*dz <= p.w * .6 + .001) return true;
  }
  return false;
}

// Grass sways in gusts, bends away from Pip, and lights up from below as the
// pulse runs through it. Works on the tufts made in turf.js. fade: distance
// from the camera over which it sinks into the ground.
export const grassWake = { value: new THREE.Vector4(0, 0, 0, 0) };
export function grassMaterial({ fade = null, tall = 1 } = {}) {
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }); // many thin blades: keep the light simple
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms, { uPulse: { value: PULSE }, uGrassWake: grassWake });
    s.vertexShader =
      'uniform float uTime, uWaveR, uCut; uniform vec3 uPip, uWaveOrigin; uniform vec4 uGrassWake; varying vec3 vBlade, vTip;\n' + PIT_TEST + NOISE +
      s.vertexShader.replace('#include <begin_vertex>', /* glsl */ `
        #include <begin_vertex>
        {
          vec3 root = instanceMatrix[3].xyz;
          // A blade shares its root and color.y across every vertex. Clip
          // the whole triangle only when it would already collapse to a
          // point, before sampling gusts, frost, pulse or flower colours.
          float eye = length(root - cameraPosition);
          ${fade ? `float seen = 1. - smoothstep(${fade[0].toFixed(1)}, ${fade[1].toFixed(1)}, eye + color.y * 2.5);` : ''}
          if (${fade ? 'seen <= 0. || ' : ''}(uCut < 0. && eye <= 1.85) || inPit(root, 1.)) {
            gl_Position = vec4(2., 2., 2., 1.);
            return;
          }
          float bend = color.x * color.x * ${(0.34 * tall).toFixed(3)};
          float front = 0.;
          if (uWaveR < 46.) {
            float gap = uWaveR - length(normalize(root) - uWaveOrigin) * ${R.toFixed(1)};
            if (abs(gap) < 11.) front = exp(-gap * gap * .9) * smoothstep(46., 6., uWaveR);
          }
          // Blade bases cannot bend. Skip their gust texture and both oscillators.
          if (bend > 0.) {
            float gust = vnoise(root * .16 + vec3(uTime * .42, uTime * .1, uTime * .3));
            float own = uTime * (1.6 + color.y) + color.y * 40. + dot(root, vec3(.9, .7, 1.1));
            vec3 wind = vec3(.8, .35, .5) * (gust * 1.25 - .3) + vec3(sin(own), 0., cos(own * .8)) * .12;
            if (front > 0.) wind += normalize(root - uWaveOrigin * ${R.toFixed(1)} + 1e-3) * front * .35;
            vec3 push = wind * mat3(instanceMatrix);
            transformed.xz += push.xz * bend;
          }
          vec3 away = root - uPip;
          // Bend a short path behind both feet and spring back gradually.
          // Distant grass needs none of the path projection or normalisation.
          if (dot(away, away) < 9.) {
            float trail = clamp(dot(away, uGrassWake.xyz) * uGrassWake.w, 0., 1.);
            vec3 side = away - trail * uGrassWake.xyz;
            float press = (1. - smoothstep(.25, 1.15, length(side))) * (1. - .55 * trail);
            vec3 localAway = normalize(side + 1e-4) * mat3(instanceMatrix);
            transformed.xz += localAway.xz * press * color.x * .3;
            transformed.y *= 1. - press * .6;
          }
          transformed.y *= .74; // up to its knees in snow
          // A ground-level lens must see Pip's face and the rolling seed.
          if (uCut < 0.) transformed *= smoothstep(1.85, 2.85, eye);
          ${fade ? 'transformed *= seen;' : ''}
          vBlade = vec3(color.x, color.z, front);
          float dry = smoothstep(.5, .85, vnoise(root * .23 + 5.) * .75 + color.y * .42);
          float tint = vnoise(root * .9);
          vTip = mix(mix(vec3(.07,.2,.07), vec3(.15,.265,.065), tint), vec3(.27,.225,.095), dry * .7) * (.7 + color.y * .55);
          vTip = mix(vTip, vec3(.46,.55,.68), .45 + .5 * vnoise(root * 1.7 + 2.)); // frost
          float life = lifeAt(root);
          if (life > 0.) { // thawed, stood up again, and some of it in flower
            transformed.y *= mix(1., 1.5, life);
            vec3 fresh = mix(vec3(.1,.42,.08), vec3(.3,.62,.12), tint) * (.75 + color.y * .5);
            float fl = step(.83, vnoise(root * 3.7 + 1.)) * step(.5, vnoise(root * .19 + 70.)), kind = vnoise(root * .8 + 9.);
            fresh = mix(fresh, kind > .66 ? vec3(1.,.86,.22) : kind > .4 ? vec3(1.,.42,.66) : kind > .25 ? vec3(.96,.96,1.) : vec3(.62,.5,1.), fl * smoothstep(.55, .95, color.x));
            vTip = mix(vTip, fresh, life); vBlade.z = max(vBlade.z, life * (1. - life) * 4.);
          }
        }`);
    s.fragmentShader = 'varying vec3 vBlade, vTip; uniform vec3 uPulse;\n' + s.fragmentShader
      .replace('#include <color_fragment>', /* glsl */ `
        float up = vBlade.x;
        diffuseColor.rgb = mix(mix(vec3(.16,.2,.27), vTip * .45, smoothstep(.2, .6, vTip.g - vTip.b)), vTip, smoothstep(-.05, .85, up));
        diffuseColor.rgb *= .8 + .35 * abs(vBlade.y * 2. - 1.);`) // folded along the middle
      // Light blades as if they were ground, whichever way they face.
      .replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0'))
      .replace('#include <emissivemap_fragment>', /* glsl */ `
        #include <emissivemap_fragment>
        totalEmissiveRadiance += diffuseColor.rgb * .22 * up; // moonlight through the blade
        totalEmissiveRadiance += uPulse * vec3(.55, 1.15, 1.) * vBlade.z * (.05 + .16 * (1. - up));`);
  };
  mat.customProgramCacheKey = () => `grass-${fade}-${tall}`;
  return mat;
}

// The leaf and epitaph maps are also their emissive maps. Reuse the
// original sampled texel, before vertex colour, snow, or other modulation.
function emissionMap(mat) {
  return mat.map && mat.map === mat.emissiveMap
    ? 'totalEmissiveRadiance *= sampledDiffuseColor.rgb;'
    : '#include <emissivemap_fragment>';
}

// Sprouts: painted leaves that sway, with a faint glow so they read at night.
export function leafy(maps, { sway = 0.05, shy = 0, glow = 0.13, revive = 0, ...opts } = {}) {
  const mat = new THREE.MeshStandardMaterial({
    ...maps, bumpScale: 2, roughness: 0.55, emissive: '#ffffff', emissiveMap: maps.map, emissiveIntensity: glow, alphaToCoverage: true, ...opts });
  const uSway = { value: new THREE.Vector3(+sway.toFixed(3), +(sway * 0.9).toFixed(3), +shy.toFixed(2)) };
  mat.userData.leafMotion = uSway.value;
  mat.onBeforeCompile = (s) => {
    s.uniforms.uTime = uniforms.uTime; s.uniforms.uPip = uniforms.uPip; s.uniforms.uNoise = uniforms.uNoise; s.uniforms.uSway = uSway; alive(s);
    s.vertexShader = VERT_HEAD + 'uniform float uTime; uniform vec3 uPip, uSway;\n' + s.vertexShader.replace('#include <begin_vertex>', /* glsl */ `
      #include <begin_vertex>
      {
        vec3 root = instanceMatrix[3].xyz;
        float ph = dot(root, vec3(.23, .31, .19));
        float k = max(0., position.y); k *= k * uSway.x;
        transformed.x += sin(uTime * 1.1 + ph) * k;
        transformed.z += cos(uTime * .9 + ph * 1.7) * k;
        transformed.y += sin(uTime * 1.6 + ph + position.x * 3.) * abs(position.x) * uSway.y;
        float near = smoothstep(1.5, .3, length(root - uPip)) * uSway.z;
        transformed.y *= 1. - near * .5;
        vWP = (modelMatrix * instanceMatrix * vec4(transformed, 1.)).xyz;
      }`);
    s.uniforms.uCut = uniforms.uCut;
    s.fragmentShader = 'uniform float uCut;\n' + VERT_HEAD + NOISE + SNOW + s.fragmentShader
      .replace('void main() {', 'void main() { float snow = 0.;')
      .replace('#include <color_fragment>', '#include <color_fragment>\n' + CUTOUT + (revive ? '\n { float life = lifeAt(vWP); float l = dot(diffuseColor.rgb, vec3(.35,.5,.15)); diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.03,.2,.06), vec3(.3,.8,.3), smoothstep(.02, .5, l * 1.6)), life); }' : ''))
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>' + snowed(0.14, ' * .92'))
      .replace('#include <emissivemap_fragment>', emissionMap(mat) + '\n totalEmissiveRadiance *= 1. - .6 * snow;');
  };
  mat.customProgramCacheKey = () => `leafy-${revive}-${mat.map === mat.emissiveMap}`;
  return mat;
}

// Smooth painted props whose own colours glow a little.
export function enamel({ glow = 0.2, ...opts } = {}) {
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.34, emissive: '#ffffff', emissiveIntensity: glow, alphaToCoverage: true, ...opts });
  mat.onBeforeCompile = (s) => {
    s.uniforms.uCut = uniforms.uCut; s.uniforms.uNoise = uniforms.uNoise; alive(s);
    s.vertexShader = VERT_HEAD + s.vertexShader.replace('#include <begin_vertex>', VERT_WP);
    s.fragmentShader = 'uniform float uCut;\n' + VERT_HEAD + NOISE + SNOW + s.fragmentShader
      .replace('void main() {', 'void main() { float snow = 0.;')
      .replace('#include <color_fragment>', '#include <color_fragment>\n' + CUTOUT)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>' + snowed(-0.3))
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance *= vColor.rgb * (1. - snow);');
  };
  mat.customProgramCacheKey = () => 'enamel';
  return mat;
}

// White letters on a stone: fade together with it, and stay readable at night.
export function lettering(map) {
  const mat = new THREE.MeshStandardMaterial({ map, transparent: true, depthWrite: false, roughness: 0.85, polygonOffset: true, polygonOffsetFactor: -2, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: 0.3 });
  mat.onBeforeCompile = (s) => {
    s.uniforms.uCut = uniforms.uCut;
    s.fragmentShader = 'uniform float uCut;\n' + s.fragmentShader
      .replace('#include <map_fragment>', '#include <map_fragment>\n' + CUTOUT)
      .replace('#include <emissivemap_fragment>', emissionMap(mat));
  };
  mat.customProgramCacheKey = () => 'lettering';
  return mat;
}

// Water to swim in, lit from below. Its colour attribute holds how far from
// the middle each point is.
export function water() {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    fog: true,
    uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uNoise: uniforms.uNoise, uTime: uniforms.uTime, uPip: uniforms.uPip, uWet: uniforms.uWet },
    vertexShader: `
      #include <fog_pars_vertex>
      attribute vec3 color; varying vec3 vWP; varying float vEdge;
      void main(){
        vWP = (modelMatrix * vec4(position, 1.)).xyz; vEdge = color.r;
        vec4 mvPosition = viewMatrix * vec4(vWP, 1.);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */ `
      #include <fog_pars_fragment>
      varying vec3 vWP; varying float vEdge; uniform float uTime, uWet; uniform vec3 uPip;
      ${NOISE}
      vec3 up;
      float swell(vec3 p){
        float d = length((p - uPip) - up * dot(p - uPip, up));
        return vnoise(p * 1.5 + vec3(uTime * .5, 0., uTime * .33)) * .1 + vnoise(p * 3.7 - vec3(uTime * .6, uTime * .2, 0.)) * .045
          + sin(d * 8.5 - uTime * 8.) * exp(-d * .95) * smoothstep(.1, .7, d) * .085 * uWet;
      }
      void main(){
        up = normalize(vWP);
        vec3 a = normalize(cross(up, vec3(.31, .87, .39))), b = cross(up, a), eye = normalize(cameraPosition - vWP);
        float h = swell(vWP), e = .06;
        vec3 n = normalize(up - a * (swell(vWP + a * e) - h) / e - b * (swell(vWP + b * e) - h) / e);
        float face = clamp(dot(n, eye), 0., 1.), fres = .03 + .97 * pow(1. - face, 5.);
        // Light gathered by the waves: a net of bright threads
        vec3 p = vWP * 1.15 + n * .35;
        float net = 1. - abs(vnoise(p + vec3(uTime * .22, 0., -uTime * .13)) - vnoise(p * 1.07 + vec3(7., uTime * .19, 3.)));
        net = smoothstep(.93, 1., net);
        vec3 c = mix(vec3(.004, .1, .16), vec3(.015, .25, .32), smoothstep(.2, 1., vEdge));
        c += vec3(.16, .62, .62) * net * .42;
        vec3 r = reflect(-eye, n); float sky = dot(r, up);
        c = mix(c, mix(vec3(.05, .12, .2), vec3(.16, .3, .48), smoothstep(0., .8, sky)), min(.8, fres * 1.4));
        c += vec3(1., .8, .36) * pow(max(0., dot(n, normalize(eye + a * .8 + up * .7))), 170.) * .9; // gold off the sign
        float foam = smoothstep(.955, .995, vEdge + (vnoise(vWP * 5. + uTime * .3) - .5) * .05);
        float d = length((vWP - uPip) - up * dot(vWP - uPip, up));
        float wake = smoothstep(.16, .03, abs(d - .5 - (vnoise(vWP * 4. + uTime) - .5) * .22)) * min(1., uWet * 1.6); // where he breaks the surface
        foam = max(foam, wake);
        c = mix(c, vec3(.5, .72, .74), foam * .55);
        float alpha = clamp(.63 + fres * .4 + net * .1 + foam * .3, 0., .95);
        gl_FragColor = vec4(c, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
}
