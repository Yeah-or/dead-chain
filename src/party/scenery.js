// What the party looks like: flat colours, no lamps, no shadows and nothing
// to look up in a texture. The light is mixed into the colours beforehand, so
// a picture with ten thousand dead men in it costs little more than one without.
import * as THREE from 'three';
import { R, SIGNS, random } from './course.js';
import { glyph } from '../sites/emblems.js';
import { injective } from '../sites/logos.js';
import { dress } from './cast.js';

const TINTS = ['#ffffff', '#8f7bff', '#ffb547', '#ff7d96', '#eef0ff', '#5b4bff', '#8a6242'], tintOf = (t) => TINTS[t] ?? t;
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
      slab(q, x0, x1, z0, z1, q.under || -0.3, q.top - 0.12, tintOf(q.tint), 0.86);
      slab(q, x0 - 0.06, x1 + 0.06, z0 - 0.06, z1 + 0.06, q.top - 0.12, q.top, q.pad ? '#38ffb0' : typeof q.tint === 'string' ? d.set(q.tint).lerp(c.set('#ffffff'), 0.45) : '#ffffff', q.pad ? 1 : 0.97); // a pale edge, to be seen from a long way off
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

// --- What is written on things ------------------------------------------------
// One picture with every sign in it, four by five. The logos are drawn a little by hand, as on the walls of a school
const WORDS = { 'times-square': ['Times Square', '#1a1f4d'], choice: ['Choice', '#241a52'], helix: ['Helix', '#0d1b3d'], hydro: ['Hydro', '#0f3a66'], talis: ['Talis', '#2a1450'], shrine: ['Old Shrine', '#8f2418'], zen: ['Dry Garden', '#4d5a4a'], canary: ['Canary', '#1d3a7a'],
  'wall-street': ['Trading Floor', '#123b2a'], room: ["Trader's Room", '#3a2b8f'], hackers: ['Hacker House', '#4a22b8'], metro: ['42 St', '#1d3fbf'], sprout: ['Sprout Grove', '#14502c'], lounge: ['Inj Lounge', '#8a2257'],
  injective: ['Injective', '#3a2bff'], party: ['Block Party', '#e8408f'], nft: ['NFTs', '#5b2bff'], pip: ['Run, Pip!', '#1f7a45'] };
function signs(course) {
  const W = 512, H = 256, c = document.createElement('canvas'); c.width = W * 4; c.height = H * 5;
  const x = c.getContext('2d'), rnd = random(8); x.textBaseline = 'middle';
  SIGNS.forEach((id, i) => {
    const [text, back] = WORDS[id]; x.save(); x.translate((i % 4) * W, (i >> 2) * H); x.beginPath(); x.rect(0, 0, W, H); x.clip();
    x.fillStyle = back; x.fillRect(0, 0, W, H);
    x.fillStyle = '#ffffff14'; for (let k = 0; k < 7; k++) x.fillRect(rnd() * W, rnd() * H, 60 + rnd() * 160, 12 + rnd() * 30); // the roller missed a bit
    x.strokeStyle = '#fff'; x.lineWidth = 12; x.lineJoin = 'round'; x.beginPath(); [[14, 18], [W - 20, 12], [W - 13, H - 19], [19, H - 13]].forEach(([a, b], k) => x[k ? 'lineTo' : 'moveTo'](a, b)); x.closePath(); x.stroke();
    x.save(); x.translate(128, H / 2); x.rotate((rnd() - 0.5) * 0.14);
    if (id === 'injective' || id === 'nft' || id === 'party') injective(x, 0, 0, 160, '#fff'); else glyph(x, id === 'pip' ? 'sprout' : id, 0, 0, 170);
    x.restore();
    x.fillStyle = '#fff'; x.textAlign = 'center'; const words = text.split(' '); let size = words.length > 1 ? 88 : 104;
    x.font = `700 ${size}px "Barlow Condensed", sans-serif`; const wide = Math.max(...words.map((w) => x.measureText(w).width)); size *= Math.min(1, 246 / wide); x.font = `700 ${size}px "Barlow Condensed", sans-serif`;
    words.forEach((w, k) => x.fillText(w, 358 + (rnd() - 0.5) * 8, H / 2 + (k - (words.length - 1) / 2) * size * 0.95)); x.restore();
  });
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
  const pos = [], uv = [];
  for (const s of course.sites) for (const q of s.boxes) for (const side of q.signs || []) {
    const i = SIGNS.indexOf(q.sign), across = side[1] === 'z', way = side[0] === '+' ? 1 : -1, room = (across ? q.w : q.d) * 2 - 0.5, lo = Math.max(q.under, 0) + 0.2, hi = q.top - 0.2;
    const w = Math.min(room, (hi - lo) * 2, 7), h = w / 2, mid = q.under ? (lo + hi) / 2 : hi - h / 2, out = (across ? q.d : q.w) + 0.1, turn = across ? way : -way;
    const at = (t, y) => { const a = t * w / 2 * turn, X = q.x + (across ? a : out * way), Z = q.z + (across ? out * way : a), v = [0, 1, 2].map((k) => s.up[k] * R + s.right[k] * X + s.fwd[k] * Z), l = Math.hypot(...v); return v.map((e) => e / l * (R + y)); };
    const u0 = (i % 4) / 4, v1 = 1 - (i >> 2) / 5, U = (t) => u0 + (0.5 + t / 2) / 4;
    for (let k = 0; k < 3; k++) { const a = -1 + k * 2 / 3, b = a + 2 / 3; for (const [t, y] of [[a, 0], [b, 1], [b, 0], [a, 0], [a, 1], [b, 1]]) { pos.push(...at(t, mid + (y - 0.5) * h)); uv.push(U(t), v1 - (1 - y) / 5); } }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { map: { value: map } },
    vertexShader: 'varying vec2 vUv; varying float vD; void main() { vUv = uv; vec4 p = modelViewMatrix * vec4(position, 1.0); vD = -p.z; gl_Position = projectionMatrix * p; }',
    fragmentShader: `uniform sampler2D map; varying vec2 vUv; varying float vD; ${FOG} void main() { gl_FragColor = vec4(haze(texture2D(map, vUv).rgb, vD), 1.0); }` }));
  mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; return mesh;
}
export const createSigns = signs;

// --- Coins ----------------------------------------------------------------------
export function createCoins(coins) {
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
  x.fillStyle = '#fff'; x.fillRect(0, 0, 128, 128); x.strokeStyle = '#ffe9a0'; x.lineWidth = 9; x.beginPath(); x.arc(64, 64, 55, 0, 7); x.stroke(); injective(x, 64, 64, 78, '#7a4a00');
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace;
  const base = new THREE.CylinderGeometry(0.42, 0.42, 0.1, 14, 1).rotateX(Math.PI / 2), g = new THREE.InstancedBufferGeometry(); g.index = base.index; for (const k of ['position', 'normal', 'uv']) g.setAttribute(k, base.attributes[k]);
  const at = new Float32Array(coins.length * 4), kind = new Float32Array(coins.length), here = new Float32Array(coins.length).fill(1);
  coins.forEach((q, i) => { at.set([q.x, q.y, q.z, q.h], i * 4); kind[i] = q.worth; });
  g.setAttribute('at', new THREE.InstancedBufferAttribute(at, 4)); g.setAttribute('worth', new THREE.InstancedBufferAttribute(kind, 1)); const live = new THREE.InstancedBufferAttribute(here, 1).setUsage(THREE.DynamicDrawUsage); g.setAttribute('here', live); g.instanceCount = coins.length;
  const uniforms = { map: { value: map }, time: { value: 0 } };
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms,
    vertexShader: `attribute vec4 at; attribute float worth, here; uniform float time; varying vec2 vUv; varying vec3 vC; varying float vD, vF; void main() {
      vec3 up = at.xyz, a = normalize(cross(abs(up.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0), up)), b = cross(up, a); float t = time * 2.6 + at.x * 40.0, c = cos(t), s = sin(t); vec3 r = a * c + b * s, f = cross(r, up);
      float k = here * (worth > 4.0 ? 1.7 : worth > 1.0 ? 1.3 : 1.0); vec3 p = up * (${R.toFixed(1)} + at.w + 0.12 * sin(time * 3.0 + at.z * 30.0)) + (r * position.x + up * position.y + f * position.z) * k;
      vUv = uv; vF = step(0.5, abs(normal.z)); vC = worth > 4.0 ? vec3(0.55, 0.42, 1.0) : worth > 1.0 ? vec3(1.0, 0.5, 0.72) : vec3(1.0, 0.76, 0.16); vec4 v = viewMatrix * vec4(p, 1.0); vD = -v.z; gl_Position = projectionMatrix * v; }`,
    fragmentShader: `uniform sampler2D map; varying vec2 vUv; varying vec3 vC; varying float vD, vF; ${FOG} void main() { gl_FragColor = vec4(haze(vC * mix(vec3(0.72), texture2D(map, vUv).rgb, vF), vD), 1.0); }` }));
  mesh.frustumCulled = false; mesh.matrixAutoUpdate = false;
  return { mesh, uniforms, set(i, on) { if (here[i] === +on) return; here[i] = +on; live.needsUpdate = true; } };
}
// The ring that goes out over the grass when he comes down hard
export function createRing() {
  const mesh = new THREE.Mesh(new THREE.RingGeometry(0.86, 1, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide, toneMapped: false }));
  mesh.visible = false; let t = 1, reach = 1;
  return { mesh, start(up, high, r, color) { t = 0; reach = r; mesh.visible = true; mesh.material.color.set(color); mesh.position.copy(up).multiplyScalar(R + high + 0.15); mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), up); },
    update(dt) { if (!mesh.visible) return; t += dt / 0.45; mesh.visible = t < 1; mesh.scale.setScalar(0.5 + reach * (1 - (1 - t) ** 2)); mesh.material.opacity = 0.85 * (1 - t); } };
}

// --- The dead ------------------------------------------------------------------
// part: which limb, and with it how it swings. The eight of them move eight ways: see `kind` below
const VERTEX = /* glsl */ `
attribute vec2 look; attribute vec3 paint; attribute vec4 from, to; uniform float k, time, stride, dance; uniform vec3 pip, sashes[5]; varying vec3 vC; ${FOG}
void turn(inout vec3 p, float y, float a) { float c = cos(a), s = sin(a); p.y -= y; p.yz = vec2(p.y * c - p.z * s, p.y * s + p.z * c); p.y += y; }
void main() {
  vec3 at = mix(from.xyz, to.xyz, k), up = normalize(at), move = (to.xyz - from.xyz) / stride, aim = pip - at;
  float kind = floor(to.w / 8.0), rest = to.w - kind * 8.0, tier = floor(rest), own = fract(rest), size = abs(from.w), lift = dot(move, up), down = step(from.w, 0.0);
  float under = step(length(at), ${(R - 0.03).toFixed(2)}), thrown = (1.0 - under) * smoothstep(3.4, 5.0, abs(lift)), climbs = max(under, smoothstep(0.4, 1.2, lift) * (1.0 - thrown)), glad = dance * (1.0 - under);
  aim -= up * dot(aim, up); float away = length(aim), close = 1.0 - smoothstep(1.6, 4.2, away / max(size, 1.0));
  vec3 f = normalize(aim * (2.5 / max(away, 0.01)) + (move - up * lift) * (1.0 - thrown) + 1e-4), r = cross(up, f);
  float going = clamp(length(move - up * lift) / 3.0, 0.0, 1.0) * (1.0 - down) * (1.0 - glad), beat = time * (7.0 + own * 4.0) / sqrt(size) + own * 80.0;
  float runs = float(kind == 1.0 || kind == 5.0), hops = float(kind == 2.0), fours = float(kind == 3.0) * going * (1.0 - close) * (1.0 - climbs), waves = float(kind == 4.0), limps = float(kind == 6.0), stiff = float(kind == 7.0);
  beat *= 1.0 + 0.35 * runs + 0.5 * waves; float swing = sin(beat) * going; swing = mix(swing, sign(swing) * going * 0.7, stiff * 0.6);
  vec3 p = position; float part = look.x, side = part == 4.0 ? 1.0 : -1.0;
  if (part == 1.0 || part == 2.0) { float leg = part == 1.0 ? swing : -swing; leg = mix(leg * (0.75 + 0.35 * runs), sin(beat) * going * 0.9, hops); if (part == 2.0) leg *= 1.0 - 0.8 * limps; turn(p, 0.82, leg); }
  else if (part == 3.0) { turn(p, 1.42, -fours * 0.95 + 0.12 * sin(beat * 0.5) - climbs * 0.4); p.x += (p.y - 1.4) * (0.3 - 0.2 * runs) * sin(beat * 0.5) * (1.0 - stiff); }
  else if (part == 4.0 || part == 5.0) {
    float a = -0.12 + 0.22 * side * sin(beat * 0.5);              // out in front of him, as they do
    a = mix(a, 2.75 + 0.12 * side * sin(beat), runs * going);      // behind him, as ninjas do
    a = mix(a, -1.2 + 0.5 * side * sin(beat), waves);              // up in the air, for joy
    a = mix(a, 1.2 + side * swing, max(limps, stiff) * 0.85);      // by his sides
    a = mix(a, 0.35 + side * swing * 1.1, fours);                  // on the ground
    a = mix(a, part == 5.0 ? -0.9 + 0.95 * sin(time * 9.0 + own * 9.0) : -0.45 + 0.3 * sin(time * 11.0 + own * 9.0), close); // at Pip
    a = mix(a, -1.35 + 0.55 * side * sin(time * 9.0 + own * 60.0), max(climbs, glad)); a = mix(a, -1.5, thrown);
    turn(p, 1.28, a);
  } else if (part == 6.0) p.x += (0.2 - p.z) * 0.4 * sin(beat * 0.8);
  else if (part == 7.0) p.x += (p.y - 1.9) * 0.4 * sin(time * 12.0 + p.y * 9.0 + own * 40.0);
  if (part != 1.0 && part != 2.0) turn(p, 0.8, fours * 1.12 + 0.3 * runs * going + 0.16 * limps * sin(beat));
  p.z += p.y * p.y * 0.07 * (0.4 + going) * (1.0 - fours); p.y += abs(cos(beat)) * 0.07 * going + hops * going * 0.55 * max(0.0, sin(beat)) - fours * 0.1 + glad * abs(sin(time * 7.0 + own * 30.0)) * 0.6;
  p.y -= limps * going * 0.12 * max(0.0, sin(beat));
  if (glad > 0.0) { float q = sin(time * 3.5 + own * 20.0) * 1.4 * glad, cq = cos(q), sq = sin(q); p.xz = vec2(p.x * cq + p.z * sq, p.z * cq - p.x * sq); }
  turn(p, 0.95, -time * 10.0 * thrown * (0.6 + own)); if (down > 0.0) { turn(p, 0.12, -1.5); }
  vec4 v = viewMatrix * vec4(at + (r * p.x + up * p.y + f * p.z) * size, 1.0);
  vec3 c = look.y == 1.0 ? sashes[int(tier)] : paint;
  if (look.y < 2.0) c *= 0.8 + 0.24 * normal.y + 0.1 * normal.z - 0.14 * normal.x;
  vC = haze(c, -v.z); gl_Position = projectionMatrix * v;
}`;

// near and far: the same people, one lot of them with faces. Three of each take turns, so the card is never asked for the one it is still drawing.
// All eight kinds lie one after another in one buffer, and each is drawn from where its own begin
export function createCrowd() {
  const uniforms = { k: { value: 0 }, time: { value: 0 }, stride: { value: 1 / 30 }, dance: { value: 0 }, pip: { value: new THREE.Vector3() }, sashes: { value: ['#aab2cc', '#4b7dff', '#ff9436', '#e8408f', '#ffd21f'].map((c) => new THREE.Color(c)) } };
  const material = new THREE.ShaderMaterial({ uniforms, vertexShader: VERTEX, fragmentShader: 'varying vec3 vC; void main() { gl_FragColor = vec4(vC, 1.0); }' });
  const meshes = [];
  const side = (near) => {
    const bodies = Array.from({ length: 8 }, (_, k) => dress(k, near)), turns = [0, 1, 2].map(() => ({ g: null, buffer: null })), mine = bodies.map(() => { const m = new THREE.Mesh(new THREE.BufferGeometry(), material); m.frustumCulled = false; m.visible = false; m.matrixAutoUpdate = false; meshes.push(m); return m; });
    let turn = 0;
    return (data, n, kinds) => {
      if (!n) { for (const m of mine) m.visible = false; return; }
      const t = turns[turn = (turn + 1) % 3];
      if (!t.buffer || t.buffer.count < n) {
        let room = 512; while (room < n) room *= 2;
        t.g?.forEach((g) => g.dispose());
        t.buffer = new THREE.InstancedInterleavedBuffer(new Float32Array(room * 8), 8).setUsage(THREE.DynamicDrawUsage);
        t.g = bodies.map((b) => { const g = new THREE.InstancedBufferGeometry(); g.setIndex(b.index); for (const a in b.attributes) g.setAttribute(a, b.attributes[a]); return g; });
      }
      t.buffer.array.set(n * 8 === data.length ? data : data.subarray(0, n * 8)); t.buffer.clearUpdateRanges(); t.buffer.addUpdateRange(0, n * 8); t.buffer.needsUpdate = true;
      for (let k = 0, first = 0; k < 8; first += kinds[k++]) {
        const m = mine[k], g = t.g[k]; m.visible = kinds[k] > 0; if (!kinds[k]) continue;
        g.setAttribute('from', new THREE.InterleavedBufferAttribute(t.buffer, 4, first * 8)); g.setAttribute('to', new THREE.InterleavedBufferAttribute(t.buffer, 4, first * 8 + 4)); g.instanceCount = kinds[k]; m.geometry = g;
      }
    };
  };
  const close = side(true), away = side(false);
  return { meshes, uniforms, take(s) { close(s.near, s.nearCount, s.nearKinds); away(s.far, s.farCount, s.farKinds); } };
}
