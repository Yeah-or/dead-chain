// What the planet is covered with: baked soil and moss textures for the ground
// shader, and a meadow of real grass blades that follows Pip around.
import * as THREE from 'three';
import { R, rng, surfacePoint, flatten, walk } from './sphere.js';
import { noiseAt } from './materials.js';

// --- Ground textures --------------------------------------------------------
// Painted once on the graphics card at start-up, tiling, with mipmaps.
// RG: which way the surface leans, B: light and dark, A: pebbles or fallen leaves.
const BAKE = /* glsl */ `
precision highp float;
in vec2 vUv; out vec4 color; uniform float kind;
float tone, mask;
vec4 hash(vec2 p, float n, float s){ p = mod(p, n); vec4 q = fract(vec4(p.xyxy) * vec4(.1031, .1030, .0973, .1099) + s * .137); q += dot(q, q.wzxy + 33.33); return fract((q.xxyz + q.yzzw) * q.zywx); }
float noise(vec2 p, float n, float s){ vec2 i = floor(p), f = fract(p); f = f*f*f*(f*(f*6.-15.)+10.);
  return mix(mix(hash(i,n,s).x, hash(i+vec2(1,0),n,s).x, f.x), mix(hash(i+vec2(0,1),n,s).x, hash(i+vec2(1,1),n,s).x, f.x), f.y); }
float fbm(vec2 u, float n, float s){ float a = .5, v = 0.; for (int i = 0; i < 5; i++){ v += a * noise(u * n, n, s + float(i)); n *= 2.; a *= .5; } return v; }
// Rounded lumps: x height, y random per lump
vec2 lumps(vec2 u, float n, float s, float keep, float size){
  vec2 p = u * n, i = floor(p), f = fract(p), best = vec2(0.);
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++){
    vec2 c = vec2(x, y); vec4 h = hash(i + c, n, s);
    if (h.z > keep) continue;
    vec2 d = c + .15 + h.xy * .7 - f; float a = h.w * 6.28; d = mat2(cos(a), -sin(a), sin(a), cos(a)) * d; d.y *= 1.1 + h.x * .7;
    float r = size * (.45 + .55 * h.y), k = 1. - dot(d, d) / (r * r);
    if (k > 0.){ float v = sqrt(k) * r; if (v > best.x) best = vec2(v, h.w); }
  }
  return best;
}
// Short strands of moss and dead grass lying every way
vec2 strands(vec2 u, float n, float s){
  vec2 p = u * n, i = floor(p), f = fract(p), best = vec2(0.);
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++){
    vec2 c = vec2(x, y); vec4 h = hash(i + c, n, s);
    vec2 d = f - c - h.xy; float a = h.z * 6.28; d = mat2(cos(a), -sin(a), sin(a), cos(a)) * d;
    d.y += d.x * d.x * (h.w - .5) * 1.4;
    float t = clamp(1. - abs(d.x) / .85, 0., 1.), v = t * (1. - smoothstep(0., .115 * (.3 + t), abs(d.y))) * (.5 + .5 * h.w);
    if (v > best.x) best = vec2(v, h.w);
  }
  return best;
}
float relief(vec2 u){
  if (kind < .5) { // soil
    float base = fbm(u, 5., 1.), grit = fbm(u, 48., 9.);
    vec2 clod = lumps(u + (fbm(u, 12., 4.) - .5) * .03, 17., 2., .8, .62), crumb = lumps(u, 46., 5., .75, .6), stone = lumps(u, 13., 7., .12, .46), small = lumps(u, 31., 8., .15, .44);
    float pebble = max(smoothstep(0., .08, stone.x), smoothstep(0., .08, small.x));
    mask = pebble;
    float h = base * .5 + clod.x * .34 + crumb.x * .16 + grit * .1;
    tone = .18 + base * .38 + clod.x * .34 + crumb.x * .25 + (grit - .5) * .3;
    tone = mix(tone, .5 + .4 * (stone.x > small.x ? stone.y : small.y) + (grit - .5) * .25, pebble);
    return mix(h, h + .12 + stone.x * .55 + small.x * .4, pebble);
  }
  float base = fbm(u, 6., 21.);
  vec2 a = strands(u, 46., 22.), b = strands(u, 64., 23.), c = strands(u, 90., 24.), d = strands(u + .37, 54., 25.);
  float tufty = fbm(u, 26., 27.);
  float s = max(max(a.x, b.x * .86), max(c.x * .7, d.x * .93));
  float h = base * .4 + tufty * .16 + s * .05;
  tone = .02 + base * .4 + tufty * .4 + s * (.12 + .26 * (a.x > b.x ? a.y : b.y));
  // Fallen leaves: pointed ovals with a midrib
  vec2 p = u * 8., i = floor(p), f = fract(p); mask = 0.;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++){
    vec2 q = vec2(x, y); vec4 k = hash(i + q, 8., 31.);
    if (k.z > .26) continue;
    vec2 e = f - q - .2 - k.xy * .6; float g = k.w * 6.28; e = mat2(cos(g), -sin(g), sin(g), cos(g)) * e / (.22 + .1 * k.x);
    e.y += e.x * e.x * .16;
    float w = .42 * (1. - e.x * e.x) * (1. - .25 * e.x), in1 = smoothstep(0., .05, w - abs(e.y)) * step(abs(e.x), 1.);
    if (in1 > 0.) {
      float rib = smoothstep(.05, .0, abs(e.y)) + .4 * smoothstep(.06, 0., abs(fract((e.x + abs(e.y) * 1.2) * 3.2) - .5));
      h = mix(h, h + .12 + .1 * abs(e.y) / .42 - rib * .02, in1); mask = max(mask, in1);
      tone = mix(tone, .35 + .4 * k.y - rib * .16 + (noise(u * 96., 96., 3.) - .5) * .2, in1);
    }
  }
  return h;
}
void main(){
  float e = 1. / 1024., x = relief(vUv + vec2(e, 0.)), y = relief(vUv + vec2(0., e)), h = relief(vUv);
  vec2 n = -vec2(x - h, y - h) / e * .035;
  color = vec4(clamp(n * .5 + .5, 0., 1.), clamp(tone, 0., 1.), mask);
}`;

export function bakeGround(renderer) {
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), scene = new THREE.Scene();
  const mat = new THREE.RawShaderMaterial({
    glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, uniforms: { kind: { value: 0 } },
    vertexShader: 'in vec3 position; in vec2 uv; out vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: BAKE,
  });
  scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat));
  const maps = [0, 1].map((kind) => {
    const t = new THREE.WebGLRenderTarget(1024, 1024, {
      depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter,
      wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, anisotropy: 8,
    });
    mat.uniforms.kind.value = kind;
    renderer.setRenderTarget(t); renderer.render(scene, camera);
    return t.texture;
  });
  renderer.setRenderTarget(null);
  mat.dispose();
  return { uSoil: { value: maps[0] }, uTurf: { value: maps[1] } };
}

// --- Grass ------------------------------------------------------------------
// A tuft of tapering blades that arch outwards. `color` carries what the shader
// needs: how far up the blade, a random number, which edge of the blade.
export function tuft(rand, { blades, segments, spread, height, width, arch = 0.5 }) {
  const pos = [], nor = [], info = [], idx = [];
  for (let b = 0; b < blades; b++) {
    const a = rand() * 6.283, r = Math.sqrt(rand()) * spread, x = Math.cos(a) * r, z = Math.sin(a) * r;
    const lean = a + (rand() - 0.5) * 2.4, lx = Math.cos(lean), lz = Math.sin(lean), id = rand();
    const h = height * (0.5 + rand() * 0.7), out = h * arch * (0.35 + rand()), w = width * (0.7 + rand() * 0.6);
    const sx = -lz, sz = lx, first = pos.length / 3;
    for (let s = 0; s <= segments; s++) {
      const t = s / segments, half = w * (1 - t ** 1.7), y = h * (t - 0.22 * arch * t * t) - 0.04, o = out * t * t;
      const ny = 0.55 + 0.45 * t, nx = -lx * (1 - t * 0.5), nz = -lz * (1 - t * 0.5);
      for (const k of s === segments ? [0] : [-1, 1]) {
        pos.push(x + lx * o + sx * half * k, y, z + lz * o + sz * half * k);
        // Rounded across its width, so each blade catches the light on one side
        nor.push(nx * 0.6 + sx * k * 0.5, ny, nz * 0.6 + sz * k * 0.5); info.push(t, id, k * 0.5 + 0.5);
      }
      if (s < segments) { const i = first + s * 2; if (s === segments - 1) idx.push(i, i + 1, i + 2); else idx.push(i, i + 1, i + 2, i + 1, i + 3, i + 2); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(info, 3));
  g.setIndex(idx);
  return g;
}

const smooth = (x, a, b) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const fbm2 = (x, y, z) => noiseAt(x, y, z) * 0.66 + noiseAt(x * 2.03 + 7.1, y * 2.03 + 7.1, z * 2.03 + 7.1) * 0.34;
// The same masks the ground shader paints with: 1 where moss grows, 0 on bare
// soil, and nothing on top of the glowing veins.
export function growth(p) {
  const turf = smooth(fbm2(p.x * 0.13, p.y * 0.13, p.z * 0.13), 0.38, 0.54);
  if (!turf) return 0;
  const zone = smooth(fbm2(p.x * 0.075 + 40, p.y * 0.075 + 40, p.z * 0.075 + 40), 0.46, 0.6);
  if (!zone) return turf;
  const w = (fbm2(p.x * 0.5, p.y * 0.5, p.z * 0.5) - 0.5) * 1.3;
  const ridge = Math.abs(noiseAt(p.x * 0.17 + w, p.y * 0.17 + w, p.z * 0.17 + w) - 0.5);
  return turf * (1 - zone * (1 - smooth(ridge, 0.018, 0.05)));
}

// Grass thick enough to run through, only where it can be seen: square patches
// are planted ahead of Pip as he moves and reused behind him.
const SIDE = Math.round(R / 4.7), PATCH = (R * Math.PI) / 2 / SIDE, REACH = 18.5, SHOWN = 42, POOL = SHOWN + 14, TUFTS = 250;
// solids, pits: see Hash in places.js. bare(dir): is this spot paved
export function createMeadow(scene, material, { solids, pits, bare }) {
  const rand = rng(41);
  const near = [0, 1].map(() => tuft(rand, { blades: 13, segments: 2, spread: 0.38, height: 0.31, width: 0.0165, arch: 0.75 }));
  const far = [0, 1].map(() => tuft(rand, { blades: 8, segments: 1, spread: 0.4, height: 0.29, width: 0.032, arch: 0.6 }));
  const axes = [[0, 1, 2, 1], [0, 1, 2, -1], [1, 2, 0, 1], [1, 2, 0, -1], [2, 0, 1, 1], [2, 0, 1, -1]];
  const spot = (f, u, v, out) => { const [n, a, b, s] = axes[f]; out.setComponent(n, s); out.setComponent(a, Math.tan((u * 2 - 1) * Math.PI / 4)); out.setComponent(b, Math.tan((v * 2 - 1) * Math.PI / 4)); return out.normalize(); };
  const centers = [];
  for (let f = 0; f < 6; f++) for (let j = 0; j < SIDE; j++) for (let i = 0; i < SIDE; i++) centers.push(spot(f, (i + 0.5) / SIDE, (j + 0.5) / SIDE, new THREE.Vector3()));

  const pool = Array.from({ length: POOL }, (_, i) => {
    const mesh = new THREE.InstancedMesh(near[i % 2], material, TUFTS);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.receiveShadow = true; mesh.matrixAutoUpdate = false; mesh.visible = false; mesh.count = 0;
    mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(), PATCH * 0.85);
    scene.add(mesh);
    return { mesh, at: -1, kind: i % 2, tufts: 0, seen: -1 };
  });
  let tick = 0, share = 1; // share: how much of every patch's grass is drawn
  const owner = new Map(); // patch → pool entry
  const dir = new THREE.Vector3(), p = new THREE.Vector3(), m = new THREE.Matrix4(), mid = new THREE.Vector3();

  // Cache a wider neighbourhood, using chord distances for the bound.
  // By the triangle inequality every visible centre is in this set until
  // the focus moves more than the guard distance, even over cube seams.
  const guard = 5 / R, limit = 2 - 2 * Math.cos((REACH + PATCH * .6) / R);
  const outer = (Math.sqrt(limit) + guard) ** 2;
  const anchor = new THREE.Vector3(), nearby = [], wanted = [], keep = new Set();
  const order = (a, b) => a.d - b.d || a.k - b.k;
  function collect(point, list) {
    for (let k = 0; k < centers.length; k++) {
      const d = centers[k].distanceToSquared(point);
      if (d <= outer) list.push({ k, d });
    }
  }

  // Only the spawn neighbourhood is pinned. The menu camera can be on the
  // opposite side of the planet and will reuse every live instance buffer.
  const opening = new Map(), startMid = new THREE.Vector3(), startCells = [];
  // Eight bounded CPU-side patches, independent of the live GPU slots.
  // Pre-sample only deterministic terrain. Collision and paving checks
  // stay at the point of use so a moving platform cannot leave stale grass.
  const reserve = () => ({ k: -1, data: new Float64Array(TUFTS * 8), done: 0, end: 0, random: null });
  const staged = Array.from({ length: 8 }, reserve), scratch = reserve();
  const prior = new THREE.Vector3(), predicted = new THREE.Vector3();
  const forward = new THREE.Vector3(), right = new THREE.Vector3(), scale = new THREE.Vector3();
  function sample(slot, k, count) {
    if (slot.k !== k) {
      slot.k = k; slot.done = slot.end = 0;
      slot.random = rng(k * 7919 + 13);
    }
    const f = Math.floor(k / SIDE / SIDE), j = Math.floor(k / SIDE) % SIDE, i = k % SIDE, r = slot.random;
    const stop = Math.min(TUFTS, slot.done + count);
    for (; slot.done < stop; slot.done++) {
      spot(f, (i + r()) / SIDE, (j + r()) / SIDE, dir);
      const luck = r(), turn = r() * 6.283, size = r();
      if (luck > .53) continue; // maximum density even in lush grass
      surfacePoint(dir, 0, p);
      const g = growth(p);
      if (luck > g * 0.5 + 0.03) continue; // the odd tuft even on bare soil
      dir.toArray(slot.data, slot.end); p.toArray(slot.data, slot.end + 3);
      slot.data[slot.end + 6] = turn;
      slot.data[slot.end + 7] = (0.62 + size * 0.6) * (0.6 + 0.5 * g);
      slot.end += 8;
    }
  }
  function anticipate() {
    predicted.subVectors(mid, prior);
    if (predicted.lengthSq() < 1e-12) return;
    predicted.setLength(4 / R).add(mid).normalize();
    let best = limit, k = -1, slot;
    for (const point of nearby) {
      const d = centers[point.k].distanceToSquared(predicted);
      if (d >= best || owner.has(point.k) || opening.has(point.k)) continue;
      const ready = staged.find(s => s.k === point.k);
      if (ready?.done === TUFTS) continue;
      best = d; k = point.k; slot = ready;
    }
    if (k < 0) return;
    if (!slot) {
      let far = limit;
      for (const s of staged) {
        if (s.k < 0) { slot = s; break; }
        const d = centers[s.k].distanceToSquared(predicted);
        if (d > far) { far = d; slot = s; }
      }
    }
    if (slot) sample(slot, k, 50);
  }
  function grow(e, k) {
    const slot = staged.find(s => s.k === k) || scratch;
    sample(slot, k, TUFTS); // a turn or teleport may need the rest right now
    slot.k = -1;
    let n = 0;
    for (let i = 0; i < slot.end; i += 8) {
      dir.fromArray(slot.data, i);
      if (solids.near(dir).some((o) => o.dir.distanceTo(dir) * R < o.r * 0.85) || pits.near(dir).some((o) => o.dir.distanceTo(dir) * R < 2.7) || bare(dir)) continue;
      // Same tangent frame as standMatrix, reusing the sampled position.
      if (Math.abs(dir.y) < .9) forward.set(0, 1, 0); else forward.set(1, 0, 0);
      flatten(forward, dir).applyAxisAngle(dir, slot.data[i + 6]);
      flatten(forward, dir);
      m.makeBasis(right.crossVectors(dir, forward), dir, forward)
        .scale(scale.setScalar(slot.data[i + 7])).setPosition(p.fromArray(slot.data, i + 3));
      e.mesh.setMatrixAt(n++, m);
    }
    return n;
  }
  function plant(e, k) {
    const saved = opening.get(k);
    if (saved) e.mesh.instanceMatrix.array.set(saved);
    const n = saved ? saved.length / 16 : grow(e, k);
    e.mesh.count = e.tufts = n;
    e.mesh.instanceMatrix.clearUpdateRanges(); e.mesh.instanceMatrix.addUpdateRange(0, n * 16);
    e.mesh.instanceMatrix.needsUpdate = true;
    surfacePoint(centers[k], 0, e.mesh.boundingSphere.center);
    e.at = k; owner.set(k, e);
  }

  return {
    // Use the real opening view for both LOD rehearsals. Save only the
    // populated matrix prefixes, before any distance or budget thinning.
    warm(draw, up, view) {
      if (!startCells.length) {
        walk(up, view, 7, startMid);
        collect(startMid, startCells);
        startCells.sort(order);
      }
      owner.clear();
      pool.forEach((e, i) => {
        // The opening can have fewer patches than there are GPU buffers.
        const k = startCells[i % startCells.length].k;
        plant(e, k);
        if (!opening.has(k)) opening.set(k, e.mesh.instanceMatrix.array.slice(0, e.tufts * 16));
        e.mesh.visible = true; e.mesh.frustumCulled = false;
      });
      for (const set of [near, far, near]) {
        for (const e of pool) { e.mesh.geometry = set[e.kind]; e.mesh.count = Math.max(1, e.tufts); e.mesh.instanceMatrix.needsUpdate = true; }
        draw();
      }
      // Keep the original placement order for the title, even if it looks
      // at some of the same patches. Nothing rehearsed owns a live slot.
      owner.clear();
      for (const e of pool) { e.at = -1; e.mesh.frustumCulled = true; e.mesh.visible = false; e.mesh.count = e.tufts; }
    },
    // Sparser grass for the fastest profile: the tufts of a patch are in no order, so any first part of them is spread evenly
    setBudget(k) { share = k; },
    // Keep grass under and ahead of someone at `up`, looking along `view`
    update(up, view, all = false, orbit = false) {
      if (orbit) {
        for (const e of pool) e.mesh.visible = false;
        return;
      }
      walk(up, view, 7, mid);
      if (anchor.distanceToSquared(mid) > guard * guard) {
        anchor.copy(mid);
        nearby.length = 0;
        if (mid.equals(startMid)) nearby.push(...startCells);
        else collect(mid, nearby);
      }
      wanted.length = 0;
      for (const point of nearby) {
        point.d = centers[point.k].distanceToSquared(mid);
        if (point.d < limit) wanted.push(point);
      }
      wanted.sort(order);
      wanted.length = Math.min(wanted.length, SHOWN);
      tick++;
      keep.clear();
      for (const item of wanted) keep.add(item.k);
      let budget = all ? 99 : 1; // patches planted per frame
      for (const { k } of wanted) {
        if (owner.has(k)) continue;
        if (!budget--) break;
        // The one unseen for longest: rewriting a patch the graphics card is
        // still drawing makes it wait, and the frame comes late
        let e = null;
        for (const x of pool) if (!keep.has(x.at) && (!e || x.seen < e.seen)) e = x;
        if (!e || (!all && e.seen > tick - 6)) break;
        owner.delete(e.at);
        plant(e, k);
      }
      if (!all && budget > 0) anticipate();
      prior.copy(mid);
      for (const e of pool) {
        e.mesh.visible = e.at >= 0 && keep.has(e.at) && e.tufts > 0;
        if (e.mesh.visible) e.seen = tick;
        if (e.at < 0) continue;
        const d = centers[e.at].distanceTo(up) * R;
        e.mesh.geometry = (d < 6 ? near : far)[e.kind];
        e.mesh.count = Math.ceil(e.tufts * share * (1 - 0.45 * smooth(d, 11, 18))); // thinner where the fog takes over
      }
    },
  };
}
