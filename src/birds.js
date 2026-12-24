// Canaries: how they look, where they sit, and how they fly off when Pip runs by.
import * as THREE from 'three';
import { coarsen } from './shapes.js';
import { indexScenery } from './index-scenery.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// --- Model ------------------------------------------------------------------
// Feet grip the origin, the bird faces +Z and is about 1 unit tall. aPart says
// what the shader may move: 0 body, 1 head, 2/3 folded wings, 4/5 open wings,
// 6 tail, 7 legs (even = left, odd = right for wings).
const LIVELY = {
  crown: '#ffd93a', nape: '#c47a3c', back: '#f6ad0e', chest: '#ffc61f', belly: '#ffd14a', bare: '#f7b21a',
  quill: '#a9612f', cover: '#ffbe1a', beak: '#ff8a1c', mouth: '#c75a14', leg: '#9a5c35', claw: '#3a241a',
};
const FADED = {
  crown: '#a3945a', nape: '#4f3a33', back: '#6f6540', chest: '#8d8150', belly: '#9a9170', bare: '#5c4a48',
  quill: '#3d302c', cover: '#7d7146', beak: '#7d5f42', mouth: '#4c2e26', leg: '#453733', claw: '#191311',
};

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const X = V(1, 0, 0), Y = V(0, 1, 0), Z = V(0, 0, 1);

function canaryGeometry(halfDead, rand, distant = false) {
  const C = halfDead ? FADED : LIVELY;
  const parts = [];
  const finish = (part, g, colorAt) => {
    g = g.index ? g.toNonIndexed() : g;
    g.deleteAttribute('uv');
    const p = g.attributes.position, n = p.count, col = new Float32Array(n * 3), c = new THREE.Color();
    for (let i = 0; i < n; i++) { colorAt(c, i); c.toArray(col, i * 3); }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setAttribute('aPart', new THREE.BufferAttribute(new Float32Array(n).fill(part), 1));
    parts.push(g);
  };
  const solid = (part, g, color, m) => {
    if (m) g.applyMatrix4(m);
    finish(part, g, (c) => c.set(color));
  };
  const at = (x, y, z, sx = 1, sy = sx, sz = sx, rx = 0, ry = 0, rz = 0) =>
    new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), V(sx, sy, sz));
  const ball = (w = 14, h = 10) => new THREE.SphereGeometry(1, w, h);

  // At twenty metres a bird is a few pixels wide. Keep the silhouette and
  // moving wing, neck and tail pivots instead of drawing individual feathers.
  if (distant) {
    const oval = () => new THREE.IcosahedronGeometry(1);
    solid(0, ball(7, 5), C.chest, at(0, .47, 0, .26, .28, .39, -.62));
    solid(1, ball(6, 4), C.crown, at(0, .79, .20, .22, .21, .22));
    solid(1, oval(), C.beak, at(0, .78, .43, .073, .054, .11));
    solid(6, oval(), C.quill, at(0, .27, -.41, .12, .04, .35, -.35));
    for (const side of [-1, 1]) {
      solid(side < 0 ? 2 : 3, oval(), C.cover, at(.23 * side, .5, -.08, .08, .15, .31, -.42));
      solid(side < 0 ? 4 : 5, oval(), C.cover, at(.54 * side, .58, -.08, .45, .065, .25));
      solid(7, oval(), C.leg, at(.09 * side, .13, .03, .02, .135, .02));
    }
    return mergeGeometries(parts);
  }

  // One feather: rooted at `pos`, pointing along `dir`, outer face towards `out`.
  const feather = (part, pos, dir, out, len, width, from, to, { bend = 0.12, thick = 0.16, fine = false } = {}) => {
    if (halfDead && rand() < (part > 1 ? 0.12 : 0.24)) return; // moulting
    if (halfDead) { dir = dir.clone().add(V(rand() - 0.5, rand() - 0.5, rand() - 0.5).multiplyScalar(0.5)); len *= 0.75 + rand() * 0.4; }
    const z = dir.clone().normalize(), x = new THREE.Vector3().crossVectors(out, z).normalize(), y = new THREE.Vector3().crossVectors(z, x);
    const g = new THREE.SphereGeometry(1, fine ? 10 : 7, fine ? 8 : 5), p = g.attributes.position;
    g.rotateX(Math.PI / 2); // poles at root and tip
    const t = new Float32Array(p.count);
    for (let i = 0; i < p.count; i++) {
      const k = (p.getZ(i) + 1) / 2;
      t[i] = k;
      p.setXYZ(i, p.getX(i) * width * (1.15 - 0.45 * k), p.getY(i) * width * thick * 2 - bend * len * k * k, k * len);
    }
    g.applyMatrix4(new THREE.Matrix4().makeBasis(x, y, z).setPosition(pos));
    g.computeVertexNormals();
    const a = new THREE.Color(from), b = new THREE.Color(to), shade = 0.92 + rand() * 0.16;
    const flat = g.toNonIndexed(), idx = g.index.array, tt = Float32Array.from(idx, (i) => t[i]);
    finish(part, flat, (c, i) => c.lerpColors(a, b, THREE.MathUtils.smoothstep(tt[i], 0.35, 0.95)).multiplyScalar(shade));
  };

  // Body: an egg tipped back, covered in overlapping feathers.
  const mid = V(0, 0.47, 0), F = V(0, 0.581, 0.814), U = V(0, 0.814, -0.581), ax = 0.245, ay = 0.262, az = 0.37;
  solid(0, ball(22, 16), C.bare, at(mid.x, mid.y, mid.z, ax, ay, az, -0.62));
  for (let row = 0; row < 12; row++) {
    const f = 0.88 - row * 0.146, ring = Math.sqrt(1 - f * f), n = Math.max(5, Math.round(ring * 18));
    for (let i = 0; i < n; i++) {
      const a = ((i + (row % 2) / 2) / n) * 6.2832, ca = Math.cos(a), sa = Math.sin(a);
      const pos = mid.clone().addScaledVector(F, f * az).addScaledVector(U, ca * ring * ay).addScaledVector(X, sa * ring * ax);
      const out = F.clone().multiplyScalar(f / az).addScaledVector(U, (ca * ring) / ay).addScaledVector(X, (sa * ring) / ax).normalize();
      const dir = F.clone().negate(); dir.addScaledVector(out, -dir.dot(out));
      if (dir.lengthSq() < 0.02) continue;
      dir.normalize().addScaledVector(out, 0.1);
      const color = ca > 0.25 ? C.back : ca > -0.45 ? C.chest : C.belly;
      feather(0, pos, dir, out, 0.14, 0.05, color, ca > 0.25 ? C.nape : color, { thick: 0.09 });
    }
  }
  for (const s of [-1, 1]) solid(0, ball(10, 8), C.belly, at(s * 0.095, 0.225, 0.02, 0.07, 0.1, 0.075)); // fluffy thighs

  // Tail: five long feathers with dark tips
  for (let i = -2; i <= 2; i++) {
    const dir = V(i * 0.085, -0.62, -0.79).normalize();
    feather(6, V(i * 0.022, 0.31 - Math.abs(i) * 0.006, -0.24), dir, V(i * 0.2, 0.79, -0.62).normalize(), 0.54 - Math.abs(i) * 0.05, 0.05, C.back, C.quill, { bend: 0.03, thick: 0.1, fine: true });
  }

  // Legs with toes curled round the perch
  for (const s of [-1, 1]) {
    const x = s * 0.092;
    solid(7, new THREE.CylinderGeometry(0.02, 0.017, 0.2, 7), C.leg, at(x, 0.11, 0.004));
    for (const [side, sweep] of [[-0.045, 1.75], [0, 1.95], [0.045, 1.75], [0, -1.8]]) {
      const pts = [];
      for (let k = 0; k <= 5; k++) { const a = (k / 5) * sweep; pts.push(V(x + side * Math.min(1, k / 2), -0.052 + Math.cos(a) * 0.068, Math.sin(a) * 0.075)); }
      solid(7, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 7, 0.0155, 5), C.leg);
      solid(7, ball(6, 5), C.claw, at(pts[5].x, pts[5].y, pts[5].z, 0.018, 0.026, 0.018));
    }
  }

  // Head
  const h = V(0, 0.83, 0.16), hr = 0.2;
  solid(1, ball(22, 18), C.crown, at(h.x, h.y, h.z, hr * 1.02, hr * 0.97, hr));
  for (let row = 0; row < 5; row++) {
    const tilt = -0.35 + row * 0.42, n = 5 + Math.min(row, 2) * 2; // from the brow, over the top, down the nape
    for (let i = 0; i < n; i++) {
      const a = ((i / (n - 1)) * 2 - 1) * (0.65 + row * 0.12);
      const out = V(Math.sin(a), Math.cos(a) * Math.cos(tilt), -Math.cos(a) * Math.sin(tilt)).normalize();
      const dir = V(0, -Math.sin(tilt), -Math.cos(tilt)).addScaledVector(out, 0.14);
      feather(1, h.clone().addScaledVector(out, hr * 0.95), dir, out, 0.125, 0.05, row < 2 ? C.crown : C.nape, row < 1 ? C.crown : C.nape, { thick: 0.13 });
    }
  }
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { // cheeks
    const out = V(s, -0.25 - i * 0.14, 0.25 - i * 0.18).normalize();
    feather(1, h.clone().addScaledVector(out, hr * 0.94), V(s * 0.1, -0.55, -0.8), out, 0.11, 0.048, C.crown, C.chest, { thick: 0.13 });
  }
  for (const i of [-1, 0, 1]) feather(1, h.clone().add(V(i * 0.022, hr * 0.9, 0.02)), V(i * 0.35, 0.75, -0.62), V(0, 0.6, 0.75), halfDead ? 0.19 : 0.13, 0.024, C.crown, C.nape, { bend: -0.15 }); // crest
  const beak = (open, len, w, color) => {
    const g = new THREE.ConeGeometry(1, 1, 12, 4), p = g.attributes.position;
    g.rotateX(Math.PI / 2); g.translate(0, 0, 0.5);
    for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) - p.getZ(i) ** 2 * 0.35); // hooked tip
    g.computeVertexNormals();
    solid(1, g, color, at(0, h.y - 0.02 - open * 0.02, h.z + hr * 0.88, w, w * 0.75, len, open));
  };
  beak(0, 0.135, 0.055, C.beak); beak(halfDead ? 0.5 : 0.22, 0.1, 0.044, C.mouth);
  for (const s of [-1, 1]) {
    solid(1, ball(5, 4), C.mouth, at(s * 0.022, h.y + 0.013, h.z + hr * 0.88 + 0.045, 0.007));
    const e = V(s * 0.118, h.y + 0.035, h.z + 0.142), look = V(s * 0.62, 0.12, 0.78).normalize();
    const turn = new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), look);
    const eye = (r, depth, lift, color, dx = 0, dy = 0) => solid(1, ball(14, 10), color,
      new THREE.Matrix4().compose(e.clone().addScaledVector(look, lift).add(V(dx, dy, 0)), turn, V(r, r * 1.08, depth)));
    if (halfDead) {
      eye(0.07, 0.022, 0.004, '#17100f');
      eye(0.036, 0.022, 0.016, s > 0 ? '#e9e2c4' : '#b5372b');
      if (s < 0) eye(0.012, 0.01, 0.036, '#160a0a');
    } else {
      eye(0.061, 0.018, 0.002, C.nape); eye(0.05, 0.034, 0.008, '#0b090b');
      eye(0.016, 0.01, 0.04, '#ffffff', -0.008, 0.019); eye(0.007, 0.006, 0.041, '#ffffff', 0.012, -0.016);
    }
  }

  for (const s of [-1, 1]) {
    // Folded wing: flight feathers below, two rows of coverts above
    const part = s < 0 ? 2 : 3, hang = halfDead && s > 0 ? 0.55 : 0;
    const back = V(s * 0.06, -0.5 - hang, -0.86).normalize(), across = V(0, 0.86, -0.5), out = V(s, 0.18, 0.05).normalize();
    const root = V(s * 0.232, 0.585, 0.1);
    for (let i = 0; i < 5; i++) feather(part, root.clone().addScaledVector(across, -0.1 + i * 0.036).addScaledVector(out, 0.006 + i * 0.004), back, out, 0.5 - i * 0.035, 0.042, C.back, C.quill, { bend: 0.05, thick: 0.12, fine: true });
    for (let i = 0; i < 5; i++) feather(part, root.clone().addScaledVector(across, -0.1 + i * 0.042).addScaledVector(out, 0.026), back, out, 0.27, 0.046, C.cover, C.quill, { thick: 0.13 });
    for (let i = 0; i < 5; i++) feather(part, root.clone().addScaledVector(across, -0.09 + i * 0.044).addScaledVector(back, -0.05).addScaledVector(out, 0.034), back, out, 0.16, 0.046, C.crown, C.cover, { thick: 0.14 });

    // Open wing: a fan from the body to the wingtip
    const open = s < 0 ? 4 : 5, up = V(0, 1, 0.08).normalize();
    for (let i = 0; i < 10; i++) {
      const k = i / 9, a = 0.1 + k ** 1.4 * 1.2;
      feather(open, V(s * (0.17 + k * 0.4), 0.6, 0.04 + Math.sin(k * 2.6) * 0.05), V(s * Math.sin(a), 0, -Math.cos(a)), up, 0.33 + k * 0.16, 0.052, C.back, C.quill, { bend: 0.07, thick: 0.08, fine: true });
    }
    for (let i = 0; i < 8; i++) {
      const k = i / 7, a = 0.1 + k * 0.95;
      feather(open, V(s * (0.17 + k * 0.38), 0.618, 0.07 + Math.sin(k * 2.6) * 0.05), V(s * Math.sin(a), 0, -Math.cos(a)), up, 0.2, 0.05, C.crown, C.cover, { thick: 0.12 });
    }
    solid(open, new THREE.CapsuleGeometry(0.03, 0.36, 4, 8), C.cover, at(s * 0.36, 0.605, 0.11, 1, 1, 1, 0, 0, Math.PI / 2));
  }
  return mergeGeometries(parts);
}

// aState: x = how airborne (0..1), y = wingbeat phase, z = head turn, w = head tilt
const POSE = /* glsl */ `
attribute float aPart; attribute vec4 aState;
mat2 rot(float a){ float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
vec3 posed(vec3 p, float o){
  float fly = aState.x;
  if (aPart > .5 && aPart < 1.5) {
    vec3 neck = vec3(0., .7, .1) * o;
    p -= neck; p.xy = rot(aState.w) * p.xy; p.xz = rot(aState.z) * p.xz; p += neck;
  } else if (aPart > 1.5 && aPart < 3.5) {
    vec3 j = vec3(aPart < 2.5 ? -.2 : .2, .58, .06) * o;
    p = mix(p, j, smoothstep(.15, .5, fly) * o);
  } else if (aPart > 3.5 && aPart < 5.5) {
    float side = aPart < 4.5 ? -1. : 1.;
    vec3 j = vec3(side * .15, .6, .05) * o;
    float reach = clamp(abs(position.x) / .9, 0., 1.);
    float a = sin(aState.y) * .75 + .22 - reach * cos(aState.y) * .55; // tips trail the stroke
    p -= j; p.xy = rot(-side * a * (.55 + reach * .6)) * p.xy; p += j;
    p = mix(j, p, mix(1., smoothstep(.1, .55, fly), o));
  } else if (aPart > 5.5 && aPart < 6.5) {
    p.x *= 1. + fly * 2.2 * o;
  } else if (aPart > 6.5) {
    p = mix(p, vec3(p.x, .2 + p.y * .3, -.1 + p.z * .5), fly * o);
  }
  return p;
}
`;
const poseInto = (s) => {
  s.vertexShader = POSE + s.vertexShader
    .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n objectNormal = posed(objectNormal, 0.);')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\n transformed = posed(transformed, 1.);');
};

function flockMesh(geometry, count, halfDead) {
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78, emissive: '#ffffff', emissiveIntensity: halfDead ? 0.1 : 0.2 });
  mat.onBeforeCompile = (s) => {
    poseInto(s);
    s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance *= vColor.rgb;');
  };
  mat.customProgramCacheKey = () => 'canary';
  // Weld only bit-identical vertices (including colour, normal and aPart).
  indexScenery(geometry);
  const state = new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4).setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('aState', state);
  const mesh = new THREE.InstancedMesh(geometry, mat, count);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  mesh.customDepthMaterial.onBeforeCompile = poseInto;
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.frustumCulled = false; mesh.count = 0;
  return { mesh, state, members: new Array(count) };
}

// --- Perches ----------------------------------------------------------------
// A perch remembers the plant it belongs to, so it sways exactly as the leaf
// under it does (same formula as the `leafy` material).
export function makePerch(matrix, spot, sway = 0) {
  const root = V(0, 0, 0).setFromMatrixPosition(matrix);
  const p = { matrix, local: spot.at, sway, ph: root.dot(V(0.23, 0.31, 0.19)), taken: false, near: [], pos: V(0, 0, 0), up: V(0, 0, 0), axis: V(0, 0, 0) };
  settle(p, 0);
  p.up.copy(p.pos).normalize();
  p.axis.copy(spot.along).transformDirection(matrix);
  p.axis.addScaledVector(p.up, -p.axis.dot(p.up)).normalize();
  return p;
}
// Free, and nobody is sitting right beside it.
export const isFree = (p) => !p.taken && !p.near.some((n) => n.taken);

function settle(p, t) {
  p.pos.copy(p.local);
  if (p.sway) {
    const k = Math.max(0, p.local.y) ** 2 * p.sway;
    p.pos.x += Math.sin(t * 1.1 + p.ph) * k;
    p.pos.z += Math.cos(t * 0.9 + p.ph * 1.7) * k;
    p.pos.y += Math.sin(t * 1.6 + p.ph + p.local.x * 3) * Math.abs(p.local.x) * p.sway * 0.9;
  }
  return p.pos.applyMatrix4(p.matrix);
}

// --- Behaviour --------------------------------------------------------------
const NEAR = 65; // birds further than this from Pip are over the horizon
export const CANARY_REACH = 2.5;

export function createBirds(scene, perches, seats, rand, sound) {
  // Every feather up close, lighter models further away
  const sets = [false, true].flatMap((halfDead) => {
    const full = canaryGeometry(halfDead, rand);
    return [full, coarsen(full, 0.13), canaryGeometry(halfDead, rand, true)].map((g, i) => { const f = flockMesh(g, 64, halfDead); f.mesh.castShadow = i === 0; return f; }); // a canary across the grove is a few dots on the screen: it was being drawn with eleven thousand triangles, twice
  });
  for (const s of sets) scene.add(s.mesh);

  const facing = V(0, 0, 0), right = V(0, 0, 0), basis = new THREE.Matrix4();
  const birds = seats.map(({ perch, halfDead }) => {
    const b = {
      halfDead, perch, size: 0.62 + rand() * 0.16, seed: rand() * 100,
      pos: perch.pos.clone(), quat: new THREE.Quaternion(), fly: 0, flap: 0, yaw: 0, tilt: 0, look: 0, lookAt: 0,
      mode: 'sit', timer: 0, t: 0, time: 1, from: V(0, 0, 0), bow: 0, arc: 0, hop: 0, face: rand() < 0.5 ? 1 : -1,
    };
    sitPose(b, b.quat);
    return b;
  });

  // Loose feathers that drift down after a hurried take-off
  const fg = new THREE.SphereGeometry(1, 8, 6);
  fg.scale(0.045, 0.008, 0.12);
  const fluff = new THREE.InstancedMesh(fg, new THREE.MeshStandardMaterial({ roughness: 0.9, side: THREE.DoubleSide }), 36);
  fluff.frustumCulled = false;
  const bits = Array.from({ length: 36 }, (_, i) => { fluff.setMatrixAt(i, new THREE.Matrix4().makeScale(0, 0, 0)); fluff.setColorAt(i, new THREE.Color()); return { life: 0, p: V(0, 0, 0), v: V(0, 0, 0), s: i }; });
  scene.add(fluff);
  let bitAt = 0;

  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), a = V(0, 0, 0), up = V(0, 0, 0), fwd = V(0, 0, 0), side = V(0, 0, 0), prev = V(0, 0, 0), scale = V(1, 1, 1);

  function sitPose(b, out) {
    const { up: u, axis } = b.perch;
    facing.crossVectors(axis, u).multiplyScalar(b.face);
    return out.setFromRotationMatrix(basis.makeBasis(right.crossVectors(u, facing), u, facing));
  }

  // Somewhere free, a fair hop away, and not towards Pip.
  function choosePerch(b, pip) {
    const [lo, hi] = b.halfDead ? [6, 22] : [14, 42];
    let best = null, score = -Infinity;
    for (const p of perches) {
      if (!isFree(p)) continue;
      const d = p.pos.distanceTo(b.pos);
      if (d < lo || d > hi * 2) continue;
      const s = Math.min(p.pos.distanceTo(pip), 30) - Math.max(0, d - hi) * 2 + Math.random() * 16;
      if (s > score) { score = s; best = p; }
    }
    return best;
  }

  function launch(b, pip) {
    const to = choosePerch(b, pip);
    if (!to) return;
    b.perch.taken = false; to.taken = true;
    sound.play('wings', { at: b.pos, rate: b.halfDead ? 0.75 : 1.1 });
    if (!b.halfDead) sound.play('chirp', { at: b.pos, rate: 1.1 });
    const d = to.pos.distanceTo(b.pos);
    b.from.copy(b.pos); b.perch = to; b.mode = 'fly'; b.t = 0;
    b.time = d / (b.halfDead ? 5.5 : 10) + 0.5;
    b.arc = (b.halfDead ? 0.8 : 2) + d * (b.halfDead ? 0.05 : 0.1);
    b.bow = (Math.random() - 0.5) * d * 0.45;
    b.face = Math.random() < 0.5 ? 1 : -1;
    for (let i = b.halfDead ? 4 : 2; i > 0; i--) {
      const f = bits[bitAt++ % bits.length];
      f.life = 3.2; f.p.copy(b.pos).addScaledVector(b.perch.up, 0.3);
      f.v.randomDirection().multiplyScalar(0.8).addScaledVector(b.perch.up, 0.7);
      fluff.setColorAt((bitAt - 1) % bits.length, new THREE.Color(b.halfDead ? '#8d8150' : '#ffc61f'));
      fluff.instanceColor.needsUpdate = true;
    }
  }

  const used = new Uint16Array(sets.length);
  // Measured from the feet, including fully extended wings and fanned tail.
  // The maximum scale is .78 * (1 + .012 + .14 * .4) < 1.
  const frustum = new THREE.Frustum(), bounds = new THREE.Sphere(new THREE.Vector3(), CANARY_REACH);
  let clock = 0;
  return {
    birds,
    update(time, pip, lean = false, orbit = false) {
      const dt = Math.min(0.05, Math.max(0, time - clock));
      clock = time;
      const { damp, clamp, smoothstep } = THREE.MathUtils;
      used.fill(0);
      for (const b of birds) {
        const far = b.pos.distanceToSquared(pip) > NEAR * NEAR;
        if (far && b.mode !== 'fly') continue;

        if (b.mode !== 'fly') {
          settle(b.perch, time);
          b.pos.copy(b.perch.pos);
          sitPose(b, q2);
          b.quat.slerp(q2, 1 - Math.exp(-10 * dt));
          b.fly = damp(b.fly, 0, 11, dt);
          b.flap += dt * 20 * b.fly;
          up.copy(b.perch.up);
          a.copy(pip).sub(b.pos); // distance along the ground, so height doesn't hide him
          const high = a.dot(up), dist = Math.sqrt(Math.max(0, a.lengthSq() - high * high));

          // Head: glance around, but keep an eye on Pip once he is close
          a.applyQuaternion(q.copy(b.quat).invert());
          const toPip = Math.atan2(a.x, a.z), watch = dist < (b.halfDead ? 26 : 17);
          if (time > b.lookAt) { b.lookAt = time + 0.5 + Math.random() * 1.8; b.look = (Math.random() - 0.5) * 2.2; if (!b.halfDead && Math.random() < 0.3) b.hop = 1; if (!b.halfDead && Math.random() < 0.04) sound.play('chirp', { at: b.pos }); }
          const limit = b.halfDead ? 2.5 : 1.5;
          b.yaw = damp(b.yaw, watch ? clamp(toPip, -limit, limit) : b.halfDead ? b.look * 0.3 : b.look, b.halfDead ? 2.5 : 16, dt);
          const twitch = b.halfDead && Math.sin(time * 0.9 + b.seed) > 0.93 ? Math.sin(time * 47) * 0.14 : 0;
          b.tilt = damp(b.tilt, b.halfDead ? 0.4 : Math.sin(time * 0.9 + b.seed) * 0.2, 6, dt) + twitch * 0.3;

          if (b.mode === 'sit' && dist < (b.halfDead ? 5.5 : 11)) { b.mode = 'startle'; b.timer = (b.halfDead ? 0.25 : 0.04) + Math.random() * 0.22; }
          else if (b.mode === 'startle' && (b.timer -= dt) <= 0) { b.mode = 'sit'; launch(b, pip); }
          else if (b.mode === 'rest' && (b.timer -= dt) <= 0) b.mode = 'sit';
        } else {
          b.t = Math.min(1, b.t + dt / b.time);
          const e = 1 - (1 - b.t) ** 1.7; // quick away, slowing to land
          settle(b.perch, time);
          prev.copy(b.pos);
          const h0 = b.from.length(), h1 = b.perch.pos.length();
          side.crossVectors(b.from, b.perch.pos).normalize();
          b.pos.copy(b.from).lerp(b.perch.pos, e).normalize().multiplyScalar(h0 + (h1 - h0) * e);
          up.copy(b.pos).normalize();
          const hump = Math.sin(Math.PI * Math.min(1, e));
          const bound = b.halfDead ? Math.sin(time * 7 + b.seed) * 0.3 + Math.sin(time * 2.3) * 0.35 : Math.sin(b.t * b.time * 5) * 0.3;
          b.pos.addScaledVector(up, hump * (b.arc + bound)).addScaledVector(side, hump * b.bow);

          // Face along the path, level out, then turn to the perch for landing
          fwd.copy(b.pos).sub(prev);
          if (fwd.lengthSq() > 1e-8) {
            fwd.normalize();
            const climb = clamp(fwd.dot(up), -0.45, 0.6);
            fwd.addScaledVector(up, -fwd.dot(up)).normalize().addScaledVector(up, climb * 0.7).normalize();
            side.crossVectors(up, fwd).normalize();
            q2.setFromRotationMatrix(m.makeBasis(side, a.crossVectors(fwd, side), fwd));
            const land = smoothstep(b.t, 0.8, 0.97);
            q2.multiply(q.setFromAxisAngle(X, 0.5 - land * 0.85)); // flat in flight, reared up to brake
            if (b.halfDead) q2.multiply(q.setFromAxisAngle(Z, Math.sin(time * 5 + b.seed) * 0.35));
            if (b.t > 0.9) q2.slerp(sitPose(b, q), smoothstep(b.t, 0.9, 1));
            b.quat.slerp(q2, 1 - Math.exp(-13 * dt));
          }
          b.fly = damp(b.fly, b.t > 0.965 ? 0.3 : 1, 16, dt);
          const glide = !b.halfDead && b.t > 0.25 && b.t < 0.75 && Math.sin(b.t * b.time * 5) < -0.35 ? 0.25 : 1;
          b.flap += dt * (b.halfDead ? 17 : 31) * glide;
          b.yaw = damp(b.yaw, 0, 10, dt); b.tilt = damp(b.tilt, 0, 10, dt);
          if (b.t >= 1) { b.mode = 'rest'; b.timer = 1.2; b.hop = 1; }
        }

        b.hop = Math.max(0, b.hop - dt * 4.5);
        const away = b.pos.distanceTo(pip);
        if (orbit || away > NEAR) continue;
        const kind = (b.halfDead ? 3 : 0) + (away < (lean ? 5 : 7) ? 0 : away < (lean ? 14 : 20) ? 1 : 2);
        const members = sets[kind].members;
        if (used[kind] < members.length) members[used[kind]++] = b;
      }

      let moving = false;
      bits.forEach((f, i) => {
        if (f.life <= 0) return;
        moving = true;
        f.life -= dt;
        up.copy(f.p).normalize();
        f.v.multiplyScalar(Math.exp(-dt * 1.8)).addScaledVector(up, -dt * 1.5);
        f.p.addScaledVector(f.v, dt).addScaledVector(side.crossVectors(up, Y).normalize(), Math.sin(time * 3 + f.s) * dt * 0.5);
        q.setFromAxisAngle(a.set(Math.sin(f.s), Math.cos(f.s), 0.4).normalize(), time * 2.2 + f.s);
        const k = clamp(f.life * 2, 0, 1);
        fluff.setMatrixAt(i, m.compose(f.p, q, scale.set(k, k, k)));
      });
      if (moving) fluff.instanceMatrix.needsUpdate = true;
    },
    // Rebuild from the simulated flock, even on a paused redraw or resize.
    // A nearby bird outside the camera can still cast a visible shadow.
    prepare(camera) {
      frustum.setFromProjectionMatrix(m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
      for (let k = 0; k < sets.length; k++) {
        const { mesh, state, members } = sets[k];
        let count = 0;
        for (let i = 0; i < used[k]; i++) {
          const b = members[i];
          bounds.center.copy(b.pos).addScaledVector(up.copy(b.pos).normalize(), Math.sin(b.hop * Math.PI) * 0.07);
          if (!mesh.castShadow && !frustum.intersectsSphere(bounds)) continue;
          const breath = Math.sin(clock * (b.halfDead ? 1.3 : 4) + b.seed) * 0.012, crouch = b.mode === 'startle' ? 0.14 : 0;
          scale.set(1 + breath + crouch * 0.4, 1 - breath - crouch, 1 + breath + crouch * 0.4).multiplyScalar(b.size);
          mesh.setMatrixAt(count, m.compose(bounds.center, b.quat, scale));
          state.setXYZW(count++, b.fly, b.flap, b.yaw, b.tilt);
        }
        mesh.count = count;
        mesh.visible = count > 0;
        if (count) mesh.instanceMatrix.needsUpdate = state.needsUpdate = true;
      }
    },
  };
}
