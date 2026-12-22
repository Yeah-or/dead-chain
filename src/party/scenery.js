// What the party looks like: flat colours, no lamps, no shadows and nothing
// to look up in a texture. The light is mixed into the colours beforehand, so
// a picture with ten thousand dead men in it costs little more than one without.
import * as THREE from 'three';
import { R, random } from './course.js';

const TINTS = ['#ffffff', '#8f7bff', '#ffb547', '#ff7d96', '#eef0ff', '#5b4bff', '#8a6242'];
export const SKY = new THREE.Color('#a9e0f5');
const FOG = /* glsl */ `vec3 haze(vec3 c, float d) { return mix(c, vec3(${SKY.toArray().map((v) => v.toFixed(4)).join(',')}), 0.75 * smoothstep(26.0, 105.0, d)); }`;

export function painted() {
  return new THREE.ShaderMaterial({
    vertexShader: `attribute vec3 color; varying vec3 vC; ${FOG} void main() { vec4 p = modelViewMatrix * vec4(position, 1.0); vC = haze(color, -p.z); gl_Position = projectionMatrix * p; }`,
    fragmentShader: 'varying vec3 vC; void main() { gl_FragColor = vec4(vC, 1.0); }',
  });
}

export function createGround(course, seed = 3) {
  const rnd = random(seed), pos = [], col = [], c = new THREE.Color(), d = new THREE.Color();
  const tri = (a, b, e, k) => { pos.push(...a, ...b, ...e); for (let i = 0; i < 3; i++) col.push(k.r, k.g, k.b); };
  const ball = new THREE.IcosahedronGeometry(R, 26), p = ball.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i += 3) {
    v.fromBufferAttribute(p, i).divideScalar(R);
    const broad = Math.sin(v.x * 9 + 1) * Math.sin(v.y * 8 + 2) * Math.sin(v.z * 9);
    c.set('#6fc65a').lerp(d.set('#9adf63'), 0.5 + broad * 1.3).multiplyScalar(0.93 + rnd() * 0.1);
    tri(p.array.slice(i * 3, i * 3 + 3), p.array.slice(i * 3 + 3, i * 3 + 6), p.array.slice(i * 3 + 6, i * 3 + 9), c);
  }
  ball.dispose();
  // Blocks bend with the ground, so what he sees under his feet is what he stands on
  for (const s of course.sites) {
    const at = (x, z, h) => { const q = [0, 1, 2].map((i) => s.up[i] * R + s.right[i] * x + s.fwd[i] * z), l = Math.hypot(...q); return q.map((w) => w / l * (R + h)); };
    const quad = (a, b, e, f, k) => { tri(a, b, e, k); tri(a, e, f, k); };
    const slab = (q, x0, x1, z0, z1, lo, hi, tint, k = 1) => {
      const nx = Math.max(1, Math.ceil((x1 - x0) / 2)), nz = Math.max(1, Math.ceil((z1 - z0) / 2)), shade = (m) => c.set(tint).multiplyScalar(m * k);
      for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
        const a = x0 + (x1 - x0) * i / nx, b = x0 + (x1 - x0) * (i + 1) / nx, e = z0 + (z1 - z0) * j / nz, f = z0 + (z1 - z0) * (j + 1) / nz;
        quad(at(a, e, hi), at(a, f, hi), at(b, f, hi), at(b, e, hi), shade(1));
        if (lo > 0) quad(at(a, e, lo), at(b, e, lo), at(b, f, lo), at(a, f, lo), shade(0.45));
        if (!i) quad(at(x0, e, lo), at(x0, f, lo), at(x0, f, hi), at(x0, e, hi), shade(0.72));
        if (i === nx - 1) quad(at(x1, e, lo), at(x1, e, hi), at(x1, f, hi), at(x1, f, lo), shade(0.6));
        if (!j) quad(at(a, z0, lo), at(a, z0, hi), at(b, z0, hi), at(b, z0, lo), shade(0.52));
        if (j === nz - 1) quad(at(a, z1, lo), at(b, z1, lo), at(b, z1, hi), at(a, z1, hi), shade(0.82));
      }
    };
    if (s.kind === 'tree') {
      const top = s.boxes[0].top; slab(null, -0.22, 0.22, -0.22, 0.22, -0.2, top * 0.45, TINTS[6]);
      for (const [w, a, b, t] of [[1.5, 0.36, 0.62, '#2f9e5b'], [1.15, 0.62, 0.84, '#3ab567'], [0.7, 0.84, 1.05, '#4ccb76']]) slab(null, -w, w, -w, w, top * a, top * b, t);
      continue;
    }
    for (const q of s.boxes) {
      const [x0, x1, z0, z1] = [q.x - q.w, q.x + q.w, q.z - q.d, q.z + q.d];
      slab(q, x0, x1, z0, z1, q.under || -0.3, q.top - 0.12, TINTS[q.tint], 0.86);
      slab(q, x0 - 0.06, x1 + 0.06, z0 - 0.06, z1 + 0.06, q.top - 0.12, q.top, q.pad ? '#38ffb0' : '#ffffff', q.pad ? 1 : 0.97); // a pale edge, to be seen from a long way off
    }
  }
  // Flowers
  for (let i = 0; i < 900; i++) {
    v.set(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).normalize(); if (course.probe(v.x, v.y, v.z, 0, 0, 2, 0.5).wall) continue;
    const a = new THREE.Vector3(v.y, v.z, -v.x).cross(v).normalize(), b = a.clone().cross(v), h = 0.22 + rnd() * 0.2, k = d.set(['#ffffff', '#ffe36b', '#ff9ec4', '#a58bff'][i & 3]);
    const g = (x, z, y) => v.clone().multiplyScalar(R + y).addScaledVector(a, x).addScaledVector(b, z).toArray();
    tri(g(-0.14, 0, h), g(0.14, 0, h), g(0, 0.14, h + 0.12), k); tri(g(0.14, 0, h), g(-0.14, 0, h), g(0, -0.14, h + 0.12), k); tri(g(-0.03, 0, 0), g(0.03, 0, 0), g(0, 0, h + 0.05), c.set('#3f9a48')); tri(g(0.03, 0, 0), g(-0.03, 0, 0), g(0, 0, h + 0.05), c);
  }
  // Clouds, a long way up
  for (let i = 0; i < 26; i++) {
    v.set(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).normalize(); const o = v.clone().multiplyScalar(R + 34 + rnd() * 22);
    for (let j = 0; j < 3; j++) { const g = new THREE.IcosahedronGeometry(3 + rnd() * 3, 0), m = new THREE.Vector3((rnd() - 0.5) * 9, (rnd() - 0.5) * 3, (rnd() - 0.5) * 9).add(o); const q = g.attributes.position; for (let t = 0; t < q.count; t += 3) { const w = [0, 1, 2].map((n) => new THREE.Vector3().fromBufferAttribute(q, t + n)); const lit = w[0].clone().add(w[1]).add(w[2]).normalize().dot(v); tri(...w.map((e) => e.add(m).toArray()), c.set('#ffffff').multiplyScalar(0.9 + 0.1 * lit)); } g.dispose(); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const mesh = new THREE.Mesh(g, painted()); mesh.matrixAutoUpdate = false; mesh.frustumCulled = false; return mesh;
}

// --- The dead ------------------------------------------------------------------
// One man of boxes, two metres high. part: which limb, and with it how it swings
function man(near) {
  const pos = [], nor = [], look = [], idx = [];
  const box = (x0, x1, y0, y1, z0, z1, part, tint, skip = '') => {
    const f = [['r', [1, 0, 0], [x1, y0, z0, x1, y1, z0, x1, y1, z1, x1, y0, z1]], ['l', [-1, 0, 0], [x0, y0, z1, x0, y1, z1, x0, y1, z0, x0, y0, z0]], ['t', [0, 1, 0], [x0, y1, z0, x0, y1, z1, x1, y1, z1, x1, y1, z0]],
      ['u', [0, -1, 0], [x0, y0, z1, x0, y0, z0, x1, y0, z0, x1, y0, z1]], ['f', [0, 0, 1], [x0, y0, z1, x1, y0, z1, x1, y1, z1, x0, y1, z1]], ['b', [0, 0, -1], [x1, y0, z0, x0, y0, z0, x0, y1, z0, x1, y1, z0]]];
    for (const [k, n, c] of f) { if (skip.includes(k)) continue; const o = pos.length / 3; pos.push(...c); for (let i = 0; i < 4; i++) { nor.push(...n); look.push(part, tint); } idx.push(o, o + 1, o + 2, o, o + 2, o + 3); }
  };
  const s = near ? 'u' : 'ut';
  box(-0.27, -0.03, 0, 0.82, -0.12, 0.12, 1, 2, s); box(0.03, 0.27, 0, 0.82, -0.12, 0.12, 2, 2, s);
  box(-0.34, 0.34, 0.78, 1.42, -0.17, 0.17, 0, 1, s);
  box(-0.24, 0.24, 1.44, 1.94, -0.22, 0.24, 3, 0, 'u');
  box(-0.47, -0.31, 1.2, 1.36, -0.05, 0.72, 4, near ? 1 : 0, near ? 'b' : 'bu'); box(0.31, 0.47, 1.2, 1.36, -0.05, 0.72, 5, near ? 1 : 0, near ? 'b' : 'bu');
  if (near) {
    box(-0.48, -0.3, 1.19, 1.37, 0.66, 0.86, 4, 0, 'b'); box(0.3, 0.48, 1.19, 1.37, 0.66, 0.86, 5, 0, 'b');
    box(-0.17, -0.05, 1.68, 1.8, 0.24, 0.27, 3, 3, 'b'); box(0.05, 0.17, 1.68, 1.8, 0.24, 0.27, 3, 3, 'b'); box(-0.13, 0.13, 1.52, 1.58, 0.24, 0.26, 3, 4, 'b');
    box(-0.26, 0.26, 1.86, 2.0, -0.25, 0.2, 3, 4, 'u');
  }
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('look', new THREE.Float32BufferAttribute(look, 2)); g.setIndex(idx);
  return g;
}
const VERTEX = /* glsl */ `
attribute vec2 look; attribute vec4 from, to; uniform float k, time, stride; uniform vec3 pip, shirts[5]; varying vec3 vC; ${FOG}
void turn(inout vec3 p, float y, float a) { float c = cos(a), s = sin(a); p.y -= y; p.yz = vec2(p.y * c - p.z * s, p.y * s + p.z * c); p.y += y; }
void main() {
  vec3 at = mix(from.xyz, to.xyz, k), up = normalize(at), move = (to.xyz - from.xyz) / stride, aim = pip - at;
  float tier = floor(to.w), own = fract(to.w), size = from.w, going = clamp(length(move) / 3.0, 0.0, 1.0), beat = time * (7.0 + own * 4.0) + own * 80.0, swing = sin(beat) * going;
  aim -= up * dot(aim, up); vec3 f = normalize(aim * (2.5 / max(length(aim), 0.01)) + move - up * dot(move, up) + 1e-4), r = cross(up, f);
  vec3 p = position; float part = look.x;
  if (part == 1.0) turn(p, 0.82, swing * 0.75); else if (part == 2.0) turn(p, 0.82, -swing * 0.75);
  else if (part == 3.0) p.x += (p.y - 1.4) * 0.3 * sin(beat * 0.5);
  else if (part == 4.0) turn(p, 1.28, -0.12 + 0.22 * sin(beat * 0.5)); else if (part == 5.0) turn(p, 1.28, -0.12 - 0.22 * sin(beat * 0.5));
  p.z += p.y * p.y * 0.07 * (0.4 + going); p.y += abs(cos(beat)) * 0.07 * going;
  vec4 v = viewMatrix * vec4(at + (r * p.x + up * p.y + f * p.z) * size, 1.0);
  int t = int(tier); vec3 skin = mix(vec3(0.36, 0.62, 0.62), vec3(0.52, 0.66, 0.42), own);
  vec3 c = look.y == 0.0 ? skin : look.y == 1.0 ? shirts[t] : look.y == 2.0 ? vec3(0.05, 0.055, 0.12) : look.y == 3.0 ? vec3(1.0, 0.95, 0.5) : vec3(0.03, 0.03, 0.06);
  if (look.y < 3.0) c *= 0.78 + 0.26 * normal.y + 0.1 * normal.z - 0.14 * normal.x;
  vC = haze(c, -v.z); gl_Position = projectionMatrix * v;
}`;

// near and far: the same men, one of them with a face. Three of each take turns, so the card is never asked for the one it is still drawing
export function createCrowd() {
  const uniforms = { k: { value: 0 }, time: { value: 0 }, stride: { value: 1 / 30 }, pip: { value: new THREE.Vector3() }, shirts: { value: ['#7f86a8', '#4b7dff', '#ff9436', '#e8408f', '#ffd21f'].map((c) => new THREE.Color(c)) } };
  const material = new THREE.ShaderMaterial({ uniforms, vertexShader: VERTEX, fragmentShader: 'varying vec3 vC; void main() { gl_FragColor = vec4(vC, 1.0); }' });
  const side = (near) => {
    const turns = [0, 1, 2].map(() => ({ g: man(near), buffer: null })), mesh = new THREE.Mesh(turns[0].g, material); let turn = 0;
    mesh.frustumCulled = false; mesh.visible = false; mesh.matrixAutoUpdate = false;
    return { mesh, take(data, n) {
      mesh.visible = n > 0; if (!n) return;
      const t = turns[turn = (turn + 1) % 3];
      if (!t.buffer || t.buffer.count < n) {
        let room = 512; while (room < n) room *= 2;
        const from = t.g; if (t.buffer) { t.g = man(near); from.dispose(); }
        t.buffer = new THREE.InstancedInterleavedBuffer(new Float32Array(room * 8), 8).setUsage(THREE.DynamicDrawUsage);
        t.g.setAttribute('from', new THREE.InterleavedBufferAttribute(t.buffer, 4, 0)); t.g.setAttribute('to', new THREE.InterleavedBufferAttribute(t.buffer, 4, 4));
      }
      t.buffer.array.set(n * 8 === data.length ? data : data.subarray(0, n * 8)); t.buffer.clearUpdateRanges(); t.buffer.addUpdateRange(0, n * 8); t.buffer.needsUpdate = true;
      t.g.instanceCount = n; mesh.geometry = t.g;
    } };
  };
  const close = side(true), away = side(false);
  return { meshes: [close.mesh, away.mesh], uniforms, take(s) { close.take(s.near, s.nearCount); away.take(s.far, s.farCount); } };
}
