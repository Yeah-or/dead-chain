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
  uHits: { value: Array.from({ length: 8 }, () => new THREE.Vector4(0, 1, 0, -99)) }, // where orders landed, and when
  uPip: { value: new THREE.Vector3() },
  uUp: { value: new THREE.Vector3(0, 1, 0) },
};

export const PULSE = new THREE.Color('#4d3dff'); // Injective's own blue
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

// Fades anything that comes between the camera and Pip.
const CUTOUT = /* glsl */ `
          if (vViewPosition.z < 6.9) {
            float open = smoothstep(.9, 2.5, length(vViewPosition.xy));
            open = max(open, smoothstep(5.5, 6.9, vViewPosition.z));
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
      'uniform float uBeat, uWaveR, uTime; uniform vec3 uWaveOrigin, uPulse; uniform vec4 uHits[8];\n' + VERT_HEAD + NOISE +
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
          float halo = smoothstep(.1, .0, ridge) * zone;
          // Hair-thin side cracks that branch off the main veins
          float twig = abs(vnoise(vWP * .62 + (fbm2(vWP * 1.7) - .5) * 1.1) - .5);
          float twigs = smoothstep(.02, .004, twig) * smoothstep(.2, .03, ridge) * zone;
          diffuseColor.rgb *= 1. - .7 * smoothstep(.04, .01, ridge) * zone;`)
        .replace('#include <normal_fragment_maps>', /* glsl */ `
          #include <normal_fragment_maps>
          normal = bumpNormal(normal, fine * .16 + fbm2(vWP * 6.) * .03);`)
        .replace('#include <emissivemap_fragment>', /* glsl */ `
          #include <emissivemap_fragment>
          vec3 gd = normalize(vWP);
          float wd = length(gd - uWaveOrigin) * ${R.toFixed(1)};
          // The beat: a thin bright front with a fading wake of finer ripples
          float ragged = (fine - .5) * 1.1;
          float gap = uWaveR - wd + ragged; // metres behind the front
          float reach = smoothstep(46., 6., uWaveR);
          float front = exp(-gap * gap * 5.) * reach;
          float wake = step(0., gap) * exp(-gap * .34) * reach;
          float ripples = wake * smoothstep(.55, 1., sin(gap * 4.2)) * .5;
          // Where an order landed: two quick rings and cracks racing outwards
          float ring = 0., scorch = 0.;
          for (int i = 0; i < 8; i++) {
            float age = uTime - uHits[i].w;
            if (age < 2.4) {
              float hd = length(gd - uHits[i].xyz) * ${R.toFixed(1)} + ragged * .35;
              float fade = 1. - age / 2.4; fade *= fade;
              float a = hd - 6.5 * (1. - exp(-age * 2.6)), b = hd - 3.6 * (1. - exp(-age * 2.));
              ring += (exp(-a * a * 34.) + .6 * exp(-b * b * 60.)) * fade;
              scorch += smoothstep(5.5, .4, hd) * fade * .6;
            }
          }
          // Sparks of light running along the veins, like blocks through a chain
          float run = vnoise(vWP * .42 + vec3(0., uTime * .9, uTime * .5));
          float packets = smoothstep(.6, .72, run);
          float lit = .45 + uBeat * .25 + packets * .7 + min(1.5, wake * 1.1 + front * 1.6 + scorch * 1.6);
          float core = smoothstep(.0055, .001, ridge) * zone;
          vec3 glow = uPulse * vec3(.55, 1.15, 1.); // tone mapping pushes bright blue towards pink
          vec3 hot = vec3(.2, .24, 1.);
          float anyCrack = smoothstep(.07, .012, twig); // ordinary cracks wake up near a landing
          totalEmissiveRadiance += glow * (crack * lit * 1.1 + twigs * lit * .75
            + halo * (.09 + uBeat * .05 + packets * .08 + wake * .22 + scorch * .12)
            + (front * .2 + ripples * .16) * (.45 + fine) + ring * 1.1 + scorch * (anyCrack * 1.4 + .07));
          totalEmissiveRadiance += hot * (core * (packets * .7 + min(1.2, front + wake * .4 + scorch)) + ring * ring * .3);`);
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
