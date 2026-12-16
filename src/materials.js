// Shared uniforms and the procedural material patches used across the world.
import * as THREE from 'three';
import { R, rng } from './sphere.js';

// Smooth value noise baked into a tiling 3D texture: one lookup per octave is
// far cheaper than computing it for every pixel.
const CELLS = 24, TEXELS = 4;
function noiseTexture() {
  const rand = rng(99), n = CELLS * TEXELS;
  const v = Float32Array.from({ length: CELLS ** 3 }, rand);
  const at = (x, y, z) => v[((z % CELLS) * CELLS + (y % CELLS)) * CELLS + (x % CELLS)];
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

export const uniforms = {
  uNoise: { value: noiseTexture() },
  uTime: { value: 0 },
  uBeat: { value: 0 }, // 1 on the beat, decays to 0
  uWaveR: { value: 0 }, // radius of the pulse wave, metres
  uWaveOrigin: { value: new THREE.Vector3(0, 1, 0) },
  uPip: { value: new THREE.Vector3() },
  uUp: { value: new THREE.Vector3(0, 1, 0) },
};

export const PULSE = new THREE.Color('#25c8ff');
export const FOG = new THREE.Color('#16304a');

export const NOISE = /* glsl */ `
uniform highp sampler3D uNoise;
float vnoise(vec3 p){ return texture(uNoise, p / ${CELLS.toFixed(1)}).r; }
float fbm2(vec3 p){ return vnoise(p)*.66 + vnoise(p*2.03+7.1)*.34; }
float fbm(vec3 p){ return vnoise(p)*.53 + vnoise(p*2.03+7.1)*.27 + vnoise(p*4.1+3.7)*.13 + vnoise(p*8.3+1.3)*.07; }
`;

const VERT_HEAD = 'varying vec3 vWP;\n';
const VERT_WP = /* glsl */ `
#include <begin_vertex>
{
  vec4 q = vec4(transformed, 1.);
  #ifdef USE_INSTANCING
    q = instanceMatrix * q;
  #endif
  vWP = (modelMatrix * q).xyz;
}`;

const BUMP = /* glsl */ `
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

// Fades anything that comes between the camera and Pip.
const CUTOUT = /* glsl */ `
          if (vViewPosition.z < 8.) {
            float open = smoothstep(.9, 2.5, length(vViewPosition.xy));
            open = max(open, smoothstep(6.5, 8., vViewPosition.z));
            if (open < .02) discard;
            diffuseColor.a *= open; // resolved by MSAA coverage, so it fades without speckle
          }`;

// Stone, wood, iron: grime, moss near the ground, bumps, and a soft cut-out
// so nothing ever blocks the view between the camera and Pip.
export function weathered({ bump = 0.05, scale = 2.4, moss = 0.5, ...opts } = {}) {
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, alphaToCoverage: true, ...opts });
  mat.onBeforeCompile = (s) => {
    s.uniforms.uNoise = uniforms.uNoise;
    s.vertexShader = VERT_HEAD + s.vertexShader.replace('#include <begin_vertex>', VERT_WP);
    s.fragmentShader =
      VERT_HEAD + NOISE +
      s.fragmentShader
        .replace('void main() {', BUMP + '\nvoid main() {')
        .replace('#include <color_fragment>', /* glsl */ `
          #include <color_fragment>
          ${CUTOUT}
          float grime = fbm(vWP * ${scale.toFixed(2)});
          diffuseColor.rgb *= .5 + grime;
          float mossy = smoothstep(.5, .72, fbm2(vWP * 1.3 + 20.)) * ${moss.toFixed(2)};
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.06,.13,.07), mossy);`)
        .replace('#include <normal_fragment_maps>', /* glsl */ `
          #include <normal_fragment_maps>
          normal = bumpNormal(normal, fbm(vWP * ${(scale * 2.2).toFixed(2)}) * ${bump.toFixed(3)});`);
  };
  mat.customProgramCacheKey = () => `weathered-${bump}-${scale}-${moss}`;
  return mat;
}

// The ground: soil, dead grass, and glowing cracks that light up with the pulse.
export function groundMaterial() {
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.96 });
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms, { uPulse: { value: PULSE } });
    s.vertexShader = VERT_HEAD + s.vertexShader.replace('#include <begin_vertex>', VERT_WP);
    s.fragmentShader =
      'uniform float uBeat, uWaveR; uniform vec3 uWaveOrigin, uPulse;\n' + VERT_HEAD + NOISE +
      s.fragmentShader
        .replace('void main() {', BUMP + '\nvoid main() {')
        .replace('#include <color_fragment>', /* glsl */ `
          #include <color_fragment>
          float big = fbm2(vWP * .13);
          float fine = fbm(vWP * 1.7);
          vec3 soil = mix(vec3(.045,.036,.042), vec3(.115,.085,.075), fine);
          vec3 turf = mix(vec3(.028,.06,.05), vec3(.075,.14,.085), fine);
          diffuseColor.rgb = mix(soil, turf, smoothstep(.4, .56, big + (fine - .5) * .25));
          vec3 cp = vWP * .17 + (fbm2(vWP * .5) - .5) * 1.3;
          float ridge = abs(vnoise(cp) - .5) + (fbm2(vWP * 3.) - .5) * .022;
          float zone = smoothstep(.46, .6, fbm2(vWP * .075 + 40.));
          float crack = smoothstep(.013, .003, ridge) * zone;
          float halo = smoothstep(.09, .0, ridge) * zone;
          diffuseColor.rgb *= 1. - .7 * smoothstep(.04, .01, ridge) * zone;`)
        .replace('#include <normal_fragment_maps>', /* glsl */ `
          #include <normal_fragment_maps>
          normal = bumpNormal(normal, fine * .16 + fbm2(vWP * 6.) * .03);`)
        .replace('#include <emissivemap_fragment>', /* glsl */ `
          #include <emissivemap_fragment>
          float wd = acos(clamp(dot(normalize(vWP), uWaveOrigin), -1., 1.)) * ${R.toFixed(1)};
          float wq = (wd - uWaveR) / 2.6;
          float wave = exp(-wq * wq) * smoothstep(48., 8., uWaveR);
          totalEmissiveRadiance += uPulse * (crack * (1.1 + uBeat * .9 + wave * 5.) + halo * (.05 + uBeat * .04 + wave * .35) + wave * .022);`);
  };
  return mat;
}

// Grass sways in the wind and bends away from Pip.
export function grassMaterial() {
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: THREE.DoubleSide });
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms);
    s.vertexShader =
      'uniform float uTime; uniform vec3 uPip;\n' +
      s.vertexShader.replace('#include <begin_vertex>', /* glsl */ `
        #include <begin_vertex>
        {
          vec3 root = instanceMatrix[3].xyz;
          float bend = position.y * position.y;
          float ph = dot(root, vec3(.31, .27, .35));
          transformed.x += sin(uTime * 1.7 + ph) * .22 * bend;
          transformed.z += cos(uTime * 1.3 + ph * 1.4) * .16 * bend;
          vec3 away = root - uPip;
          float near = smoothstep(1.7, .2, length(away));
          vec3 localAway = normalize(away + 1e-4) * mat3(instanceMatrix);
          transformed.xz += localAway.xz * near * bend * 1.1;
          transformed.y *= 1. - near * .45;
        }`);
    // Light blades as if they were ground, whichever way they face.
    s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>',
      THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0'));
  };
  return mat;
}

// Sprouts: painted leaves that sway, with a faint glow so they read at night.
export function leafy(maps, { sway = 0.05, shy = 0, glow = 0.13, ...opts } = {}) {
  const mat = new THREE.MeshStandardMaterial({
    ...maps, bumpScale: 2, roughness: 0.55, emissive: '#ffffff', emissiveMap: maps.map, emissiveIntensity: glow, alphaToCoverage: true, ...opts });
  mat.onBeforeCompile = (s) => {
    s.uniforms.uTime = uniforms.uTime; s.uniforms.uPip = uniforms.uPip;
    s.vertexShader = 'uniform float uTime; uniform vec3 uPip;\n' + s.vertexShader.replace('#include <begin_vertex>', /* glsl */ `
      #include <begin_vertex>
      {
        vec3 root = instanceMatrix[3].xyz;
        float ph = dot(root, vec3(.23, .31, .19));
        float k = max(0., position.y); k *= k * ${sway.toFixed(3)};
        transformed.x += sin(uTime * 1.1 + ph) * k;
        transformed.z += cos(uTime * .9 + ph * 1.7) * k;
        transformed.y += sin(uTime * 1.6 + ph + position.x * 3.) * abs(position.x) * ${(sway * 0.9).toFixed(3)};
        float near = smoothstep(1.5, .3, length(root - uPip)) * ${shy.toFixed(2)};
        transformed.y *= 1. - near * .5;
      }`);
    s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n' + CUTOUT);
  };
  mat.customProgramCacheKey = () => `leafy-${sway}-${shy}`;
  return mat;
}

// Smooth painted props whose own colours glow a little.
export function enamel({ glow = 0.2, ...opts } = {}) {
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.34, emissive: '#ffffff', emissiveIntensity: glow, alphaToCoverage: true, ...opts });
  mat.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader
      .replace('#include <color_fragment>', '#include <color_fragment>\n' + CUTOUT)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance *= vColor.rgb;');
  };
  mat.customProgramCacheKey = () => 'enamel';
  return mat;
}

// Canaries. Living ones look about, hop, and flutter up when Pip runs by.
// Half-dead ones sway, twitch, and slowly turn their heads to follow him.
export function feathers(halfDead) {
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, emissive: '#ffffff', emissiveIntensity: halfDead ? 0.08 : 0.2 });
  mat.onBeforeCompile = (s) => {
    s.uniforms.uTime = uniforms.uTime; s.uniforms.uPip = uniforms.uPip;
    s.vertexShader = /* glsl */ `
      uniform float uTime; uniform vec3 uPip; attribute float aPart;
      mat2 rot(float a){ float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
      float seedOf(vec3 r){ return fract(sin(dot(r, vec3(12.98, 78.23, 37.71))) * 4375.5) * 60.; }
      float flying(vec3 r){ return ${halfDead ? '0.' : 'smoothstep(8.5, 5., length(r - uPip))'}; }
      float headYaw(vec3 r, float t){
        ${halfDead
          ? `vec3 to = (uPip - r) * mat3(instanceMatrix);
             float stare = smoothstep(26., 16., length(uPip - r));
             return clamp(atan(to.x, to.z), -2.4, 2.4) * stare + step(.93, sin(t * .9)) * sin(t * 47.) * .12;`
          : `float k = t * .55; return (floor(fract(sin(floor(k) * 91.7) * 43.5) * 5.) - 2.) * .42 * smoothstep(0., .12, fract(k)) * smoothstep(1., .88, fract(k));`}
      }
      vec3 posed(vec3 p, vec3 r, float origin){
        float t = uTime + seedOf(r), up = flying(r);
        if (aPart > .5 && aPart < 1.5) {
          vec3 neck = vec3(0., .72, .12) * origin;
          p -= neck;
          p.xz = rot(headYaw(r, t)) * p.xz;
          p.xy = rot(${halfDead ? '.38 + sin(t * .7) * .08' : 'sin(t * .8) * .14'}) * p.xy;
          p += neck;
        } else if (aPart > 1.5) {
          float side = aPart < 2.5 ? -1. : 1.;
          vec3 joint = vec3(side * .2, .6, .05) * origin;
          p -= joint;
          p.xy = rot(-side * up * (1.25 + sin(uTime * 34. + t) * .85)) * p.xy;
          p += joint;
        }
        return p;
      }
      ` + s.vertexShader
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n objectNormal = posed(objectNormal, instanceMatrix[3].xyz, 0.);')
      .replace('#include <begin_vertex>', /* glsl */ `
        #include <begin_vertex>
        {
          vec3 r = instanceMatrix[3].xyz;
          float t = uTime + seedOf(r), up = flying(r);
          transformed = posed(transformed, r, 1.);
          ${halfDead
            ? 'transformed.xy = rot(.1 + sin(t * .8) * .07) * transformed.xy;'
            : 'transformed.y += pow(max(0., sin(t * 1.1)), 24.) * abs(sin(t * 9.)) * .16 * (1. - up);'}
          transformed.y += up * (5. + sin(t * 5.) * .35);
          transformed.xz += up * vec2(sin(t * 1.7), cos(t * 1.4)) * 1.6;
        }`);
    s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance *= vColor.rgb;');
  };
  mat.customProgramCacheKey = () => `feathers-${halfDead}`;
  return mat;
}
