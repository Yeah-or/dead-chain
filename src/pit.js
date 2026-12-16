// The holes zombies climb out of: a real shaft below the ground, with layers
// of soil, roots and stones in its walls, a ring of heaped earth, and pieces
// of turf that burst outwards when something comes up. One unit is about the
// size of the one who dug it; +Z is the side he climbs out over.
import * as THREE from 'three';
import { NOISE, PULSE, BUMP, uniforms } from './materials.js';
import { rng } from './sphere.js';

const DEPTH = 2.1, SLABS = 9, HINGE = 0.63;
const { lerp, smoothstep } = THREE.MathUtils;

// Pieces of geometry with a colour per vertex. slab: which piece of turf it
// belongs to (0 = none), turned around the hinge of that piece in the shader.
function builder() {
  const pos = [], col = [], hinge = [], idx = [], c = new THREE.Color();
  return {
    pos,
    vertex(x, y, z, color, k = 1, h = null) {
      pos.push(x, y, z); c.set(color); col.push(c.r * k, c.g * k, c.b * k); hinge.push(...(h || [0, 0, 0]));
      return pos.length / 3 - 1;
    },
    face(...i) { idx.push(...i); },
    solid(g, color, k = 1, h = null) {
      const p = g.attributes.position, base = pos.length / 3;
      for (let i = 0; i < p.count; i++) this.vertex(p.getX(i), p.getY(i), p.getZ(i), color, typeof k === 'function' ? k(p.getX(i), p.getY(i), p.getZ(i)) : k, h);
      if (g.index) for (const i of g.index.array) idx.push(base + i); else for (let i = 0; i < p.count; i++) idx.push(base + i);
    },
    build() {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      g.setAttribute('aHinge', new THREE.Float32BufferAttribute(hinge, 3)); // angle, how far it opens, when it goes
      g.setIndex(idx);
      g.computeVertexNormals();
      return g;
    },
  };
}

// fine: false for the light one seen from afar
export function pitGeometry(seed = 5, fine = true) {
  const b = builder(), rand = rng(seed), TAU = Math.PI * 2;
  const wob = (a, y) => 0.035 * Math.sin(a * 3 + 1 + y * 2) + 0.022 * Math.sin(a * 7 + y * 5) + 0.012 * Math.sin(a * 17 - y * 9);
  const front = (a) => smoothstep(Math.sin(a), 0.2, 0.9); // worn down where he hauls himself over

  // Walls: dark topsoil, clay, stony ground, then nothing
  const N = fine ? 56 : 24, rows = fine ? 20 : 7, wall = [];
  for (let j = 0; j <= rows; j++) {
    const t = j / rows, y = 0.07 - DEPTH * t ** 1.25, ledge = 0.028 * Math.sin(y * 21 + 1) + 0.02 * Math.sin(y * 47);
    for (let i = 0; i <= N; i++) {
      const a = (i / N) * TAU, r = (0.59 - 0.12 * t) + wob(a, y) + ledge * (0.6 + 0.4 * Math.sin(a * 4 + y * 8)) + (j > 1 && (i * 7 + j * 13) % 11 === 0 ? -0.018 : 0);
      const line = -0.26 + 0.05 * Math.sin(a * 2), low = -0.75 + 0.07 * Math.sin(a * 3 + 2);
      const color = y > line ? '#6e5446' : y > low ? '#b07b58' : '#8d7c75';
      const light = lerp(1, 0.02, smoothstep(-y, 0.0, 1.5)) * (0.85 + 0.15 * Math.sin(y * 38 + Math.sin(a * 5)));
      wall.push(b.vertex(Math.cos(a) * r, y, Math.sin(a) * r, color, light));
    }
  }
  const at = (list, w, i, j) => list[j * (w + 1) + i];
  for (let j = 0; j < rows; j++) for (let i = 0; i < N; i++) b.face(at(wall, N, i, j), at(wall, N, i, j + 1), at(wall, N, i + 1, j), at(wall, N, i + 1, j), at(wall, N, i, j + 1), at(wall, N, i + 1, j + 1));
  const deep = b.vertex(0, 0.02 - DEPTH, 0, '#000000');
  for (let i = 0; i < N; i++) b.face(at(wall, N, i, rows), deep, at(wall, N, i + 1, rows));

  // Stones set into the walls
  for (let i = 0; i < (fine ? 17 : 0); i++) {
    const a = rand() * TAU, y = -0.16 - rand() * 0.95, r = 0.57 - 0.12 * (-y / DEPTH), s = 0.035 + rand() * 0.055;
    b.solid(new THREE.IcosahedronGeometry(s, 1).scale(1.3, 0.8, 1).rotateY(a * 3).translate(Math.cos(a) * r, y, Math.sin(a) * r), rand() < 0.5 ? '#8c8a90' : '#6f6b70', lerp(1, 0.05, smoothstep(-y, 0.1, 1.4)));
  }
  // Torn roots hanging out of the topsoil
  for (let i = 0; i < (fine ? 15 : 0); i++) {
    const a = rand() * TAU, y = -0.05 - rand() * 0.32, l = 0.14 + rand() * 0.26, turn = (rand() - 0.5) * 0.9, r = 0.6;
    const p = [0, 0.35, 0.7, 1].map((t) => { const rr = r - l * 0.62 * Math.sin(t * 1.5), aa = a + turn * t * 0.5; return new THREE.Vector3(Math.cos(aa) * rr, y - l * t * t * 0.95 + 0.02 * Math.sin(t * 9 + i), Math.sin(aa) * rr); });
    b.solid(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p), 8, 0.0075 + rand() * 0.009, 5), '#a5805c', 0.85);
  }

  // Heaped earth round the mouth
  const M = fine ? 84 : 32, rings = fine ? 11 : 5, heap = [];
  for (let j = 0; j <= rings; j++) {
    const t = j / rings;
    for (let i = 0; i <= M; i++) {
      const a = (i / M) * TAU, f = front(a), spread = 1.12 + 0.1 * Math.sin(a * 3 + 2) + 0.05 * Math.sin(a * 8) + 0.22 * f;
      const r = lerp(0.585 + wob(a, 0.07), spread, t ** 0.9);
      const bank = Math.sin(Math.PI * Math.min(1, t * 1.02 + 0.13) ** 0.75), lumps = 0.5 + 0.5 * Math.sin(a * 9 + t * 7) * Math.sin(a * 5 - t * 11 + 1);
      let y = 0.07 * (1 - t) + bank * (0.12 + 0.075 * lumps + 0.03 * Math.sin(a * 21 + t * 17)) * (1 - 0.66 * f) - 0.07 * t ** 3;
      // Grooves his fingers leave on the way out
      const x = Math.cos(a) * r, z = Math.sin(a) * r, drag = f * smoothstep(0.24 - Math.abs(Math.abs(x) - 0.33), 0, 0.12);
      y -= drag * 0.022 * (0.5 + 0.5 * Math.sin(x * 95));
      heap.push(b.vertex(x, y, z, j > rings * 0.75 ? '#5f4a3d' : '#7a5f50', 0.72 + 0.35 * bank * lumps));
    }
  }
  for (let j = 0; j < rings; j++) for (let i = 0; i < M; i++) b.face(at(heap, M, i, j), at(heap, M, i + 1, j), at(heap, M, i, j + 1), at(heap, M, i + 1, j), at(heap, M, i + 1, j + 1), at(heap, M, i, j + 1));
  // Clods, pebbles, and what is left of a coffin lid
  for (let i = 0; i < (fine ? 46 : 12); i++) {
    const a = rand() * TAU, r = 0.7 + rand() ** 1.4 * 0.75, s = 0.02 + rand() ** 2 * 0.065, stone = rand() < 0.22, y = r < 1.05 ? 0.13 * (1 - 0.6 * front(a)) : 0.015;
    b.solid(new THREE.IcosahedronGeometry(s, 1).scale(1.2, 0.8, 1).rotateY(rand() * 6).rotateX(rand()).translate(Math.cos(a) * r, y, Math.sin(a) * r), stone ? '#93929a' : '#775c4d', 0.75 + rand() * 0.4);
  }
  for (const [a, lean, l, w] of [[3.5, -0.55, 0.5, 0.1], [4.3, -0.3, 0.36, 0.085], [5.55, -0.75, 0.44, 0.095]]) {
    const g = new THREE.BoxGeometry(w, l, 0.026, 3, 6, 1), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) if (p.getY(i) > l / 2 - 0.01) p.setY(i, p.getY(i) - 0.11 * Math.abs(Math.sin(p.getX(i) * 70 + a * 5))); // splintered end
    g.translate(0, l * 0.36, 0).rotateX(lean).rotateY(-a - Math.PI / 2).translate(Math.cos(a) * 0.7, 0.06, Math.sin(a) * 0.7);
    b.solid(g, '#a98060', (x, y) => 0.6 + 0.4 * Math.abs(Math.sin(y * 60 + x * 20)));
  }

  // Turf: wedges that cover the mouth, the outer ones hinged
  // at the edge. The middle is thrown up and falls back down the shaft.
  for (let s = 0; s < SLABS + 5; s++) {
    const inner = s >= SLABS, w = TAU / (inner ? 5 : SLABS), mid = (s + (inner ? 0.2 : 0.5)) * w, r0 = inner ? 0.02 : 0.3 + rand() * 0.05, r1 = inner ? 0.32 : HINGE, jag = () => (rand() - 0.5) * 0.05, f = front(mid);
    const h = [mid, inner ? -1 : lerp(2.15, 2.85, f) + rand() * 0.45 * (1 - f), rand()];
    const top = [], bottom = [], R = fine ? 5 : 2, A = fine ? 6 : 3, edge = Array.from({ length: R + 1 }, () => [jag(), jag()]);
    for (const [list, y, dark] of [[top, 0.055, 1], [bottom, -0.07, 0.8]]) for (let j = 0; j <= R; j++) for (let i = 0; i <= A; i++) {
      const r = lerp(r0, r1, j / R), u = i / A, a = mid + (u - 0.5) * w * 0.97 + (i === 0 ? edge[j][0] : i === A ? edge[j][1] : 0), dome = 0.05 * (1 - (r / HINGE) ** 2);
      const rough = y < 0 ? 0.03 * Math.sin(a * 31 + r * 40) : 0.01 * Math.sin(a * 23 + r * 31);
      list.push(b.vertex(Math.cos(a) * r, y + dome + rough, Math.sin(a) * r, y < 0 ? '#8b6c5a' : '#4c7a3c', dark * (0.8 + 0.3 * rand()), h));
    }
    const q = (l, i, j) => l[j * (A + 1) + i];
    for (let j = 0; j < R; j++) for (let i = 0; i < A; i++) {
      b.face(q(top, i, j), q(top, i + 1, j), q(top, i, j + 1), q(top, i + 1, j), q(top, i + 1, j + 1), q(top, i, j + 1));
      b.face(q(bottom, i, j), q(bottom, i, j + 1), q(bottom, i + 1, j), q(bottom, i + 1, j), q(bottom, i, j + 1), q(bottom, i + 1, j + 1));
    }
    const ring = []; // the cut edge, all the way round
    for (let i = 0; i < A; i++) ring.push([i, 0]); for (let j = 0; j < R; j++) ring.push([A, j]); for (let i = A; i > 0; i--) ring.push([i, R]); for (let j = R; j > 0; j--) ring.push([0, j]);
    const side = ring.map(([i, j]) => [top, bottom].map((l, n) => { const v = q(l, i, j) * 3; return b.vertex(b.pos[v], b.pos[v + 1], b.pos[v + 2], n ? '#7c604f' : '#5e483c', 1, h); }));
    side.forEach(([t, d], i) => { const [t2, d2] = side[(i + 1) % side.length]; b.face(t, d, t2, t2, d, d2); });
    for (let i = 0; i < (fine ? 16 : 4); i++) { // grass still on it
      const r = lerp(r0 + 0.04, r1 - 0.04, rand()), a = mid + (rand() - 0.5) * w * 0.8, l = 0.07 + rand() * 0.13;
      b.solid(new THREE.ConeGeometry(0.011, l, 3).translate(0, l / 2, 0).rotateX((rand() - 0.5) * 0.9).rotateZ((rand() - 0.5) * 0.9).translate(Math.cos(a) * r, 0.07, Math.sin(a) * r), rand() < 0.3 ? '#7d7a3c' : '#4f7a35', 0.8 + rand() * 0.5, h);
    }
    for (let i = 0; i < (fine ? 3 : 0); i++) { // and roots below
      const r = lerp(r0 + 0.04, r1 - 0.06, rand()), a = mid + (rand() - 0.5) * w * 0.6, l = 0.08 + rand() * 0.1;
      b.solid(new THREE.CylinderGeometry(0.006, 0.002, l, 4).translate(0, -l / 2, 0).rotateZ(rand() - 0.5).translate(Math.cos(a) * r, -0.06, Math.sin(a) * r), '#a5805c', 1, h);
    }
  }
  return b.build();
}

// uOpen: 0 the turf lies closed, 1 it has been thrown back. uTurf: 0 hides it.
// uGlow: light of the chain deep down in the shaft.
const OPENING = /* glsl */ `
  uniform float uOpen, uTurf; attribute vec3 aHinge; varying float vDeep;
  mat3 hingeTurn(){
    // Each piece goes a moment after the last, flies too far and drops back
    float t = clamp((uOpen - aHinge.z * .22) / .78, 0., 1.), fly = 1. - pow(1. - t, 3.);
    float a = aHinge.y * (fly + sin(t * 9.) * (1. - t) * t * .5);
    vec3 k = vec3(sin(aHinge.x), 0., -cos(aHinge.x));
    float c = cos(a), s = sin(a), o = 1. - c;
    return mat3(c+k.x*k.x*o, k.y*k.x*o+k.z*s, k.z*k.x*o-k.y*s, k.x*k.y*o-k.z*s, c+k.y*k.y*o, k.z*k.y*o+k.x*s, k.x*k.z*o+k.y*s, k.y*k.z*o-k.x*s, c+k.z*k.z*o);
  }
`;
const PLACE = /* glsl */ `
  vDeep = transformed.y;
  if (aHinge.y > 0.) {
    vec3 pin = vec3(cos(aHinge.x) * ${HINGE}, .03, sin(aHinge.x) * ${HINGE});
    transformed = pin + hingeTurn() * (transformed - pin) * max(uTurf, .001);
    transformed.y += uOpen * .05;
    vDeep = 1.;
  } else if (aHinge.y < 0.) {
    float t = uOpen * 1.5, spin = t * (4. + aHinge.z * 5.), c = cos(spin), s = sin(spin);
    vec3 mid = vec3(cos(aHinge.x) * .17, 0., sin(aHinge.x) * .17), q = (transformed - mid) * max(uTurf, .001) * (1. - smoothstep(.95, 1.35, t));
    q = vec3(q.x, c * q.y - s * q.z, s * q.y + c * q.z);
    transformed = mid * (1. + t * .7) + q + vec3(0., t * (2.3 + aHinge.z) - t * t * 3.4, 0.);
    vDeep = transformed.y;
  } else if (transformed.y > 0.) transformed.y *= mix(.22, 1., smoothstep(.0, .45, uOpen)); // heaped up as it bursts`;

export function pitMaterials() {
  const own = { uOpen: { value: 0 }, uTurf: { value: 1 }, uGlow: { value: 0 } };
  const soil = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 });
  soil.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, own, { uNoise: uniforms.uNoise, uPulse: { value: PULSE } });
    s.vertexShader = OPENING + 'varying vec3 vAt;\n' + s.vertexShader
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nif (aHinge.y > 0.) objectNormal = hingeTurn() * objectNormal;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvAt = position;' + PLACE);
    s.fragmentShader = 'varying vec3 vAt; varying float vDeep; uniform float uGlow; uniform vec3 uPulse;\n' + NOISE + s.fragmentShader
      .replace('void main() {', BUMP + '\nvoid main() {')
      .replace('#include <color_fragment>', /* glsl */ `
        #include <color_fragment>
        float crumb = fbm(vAt * 9.), grit = vnoise(vAt * 43.);
        diffuseColor.rgb *= (.1 + crumb * 1.5 + (grit - .5) * .75) * (.8 + .4 * vnoise(vAt * 95.));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.30, .28, .28), smoothstep(.8, .9, vnoise(vAt * 27. + 9.)) * .5);`)
      .replace('#include <normal_fragment_maps>', /* glsl */ `
        #include <normal_fragment_maps>
        normal = bumpNormal(normal, crumb * .085 + grit * .02);`)
      .replace('#include <emissivemap_fragment>', /* glsl */ `
        #include <emissivemap_fragment>
        totalEmissiveRadiance += uPulse * vec3(.55, 1.15, 1.) * uGlow * smoothstep(-.05, -.9, vDeep) * (.35 + crumb);`);
  };
  soil.customProgramCacheKey = () => 'pit';
  const shadow = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  shadow.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, own);
    s.vertexShader = OPENING + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>' + PLACE);
  };
  shadow.customProgramCacheKey = () => 'pit-shadow';
  return { soil, shadow, own };
}
