// Four-legged zombies: the skeleton Ninja and Kira share, the pieces both are
// made of, and everything they can do. Looks are in ninja.js and kira.js.
import * as THREE from 'three';
import {
  q, V, soleHeight, PLAIN, SKIN, FUR, bell, at, loft, tint, sweep, curve, place, ball, rip, skeleton, keys, cloak, OUT, NEAR, watch,
} from './zombie.js';

const { lerp, clamp, smoothstep, damp } = THREE.MathUtils;
export const BEAST_HEIGHT = 1.3;
export const LEAP = 2.7; // how far from the trunk he lands
const UP = 0.27, DOWN = 0.25;
export const BONES = [
  ['hips', null, [0, 0.62, -0.32]], ['chest', 'hips', [0, 0.03, 0.55]], ['neck', 'chest', [0, 0.14, 0.14]], ['skull', 'neck', [0, 0.2, 0.08]],
  ['pout', 'skull', [0, -0.09, 0.1]], ['scream', 'skull', [0, -0.09, 0.1]], ['knot', 'skull', [0.2, 0.12, -0.12]], ['tail', 'hips', [0, 0.1, -0.14]],
  ...[['L', -1], ['R', 1]].flatMap(([n, s]) => [
    ['ear' + n, 'skull', [s * 0.15, 0.15, -0.02]],
    ['arm' + n, 'chest', [s * 0.13, -0.05, 0.02]], ['fore' + n, 'arm' + n, [0, -UP, 0]], ['hand' + n, 'fore' + n, [0, -DOWN, 0]],
    ['thigh' + n, 'hips', [s * 0.13, -0.02, -0.02]], ['shin' + n, 'thigh' + n, [0, -UP, 0]], ['foot' + n, 'shin' + n, [0, -DOWN, 0]],
  ]),
];

// --- Shared pieces ----------------------------------------------------------
// A body lying along z: [z, halfWidth, halfHeight, y]. Coloured where it ends up.
export function barrel(secs, color, kind, { n = 2.3, ...opts } = {}) {
  const g = loft(secs.map(([z, w, h, y]) => [z, w, h, -y]), '#fff', kind, { n, ...opts }).rotateX(Math.PI / 2);
  return tint(g, color, kind);
}
export const along = (x, y, z) => { const a = smoothstep(z, -0.22, 0.14); return [['hips', 1 - a], ['chest', a]]; };
// Lets things made for the front of a body (rips, stitches) lie on its side.
// s: which side. u runs along the body, backwards on the +X side.
export function flank(add, secs, s) {
  const z = (u, y) => { const [w, h, cy] = at(secs, -s * u); return w * (1 - Math.min(0.999, Math.abs((y - cy) / h)) ** 2.3) ** (1 / 2.3); };
  return { z, put: (g) => add(g.rotateY((s * Math.PI) / 2), null, along) };
}
export function ribs(add, secs, s, u, y, a, b, look, edge) {
  const { z, put } = flank(add, secs, s), n = 4;
  rip(put, null, null, z, u, y, a, b, look.wound, edge);
  for (let i = 0; i < n; i++) {
    const x = u - a * 0.72 + (i / (n - 1)) * a * 1.44, h = b * 0.86 * Math.sqrt(1 - ((x - u) / a) ** 2);
    put(sweep(curve([-1, 0, 1].map((k) => V(x + k * 0.01, y + k * h, z(x, y + k * h) + 0.006 + 0.008 * (1 - k * k))), 7), () => 0.0085, { sides: 6, color: (t, j, c) => c.copy(look.bone).multiplyScalar(j < 3 ? 1 : 0.72) }));
  }
}
// Below the elbow or knee: fur, a paw with toes and claws. bony: worn through.
export function paw(add, n, hind, look, { bony = false, foot = look.light, fat = 1 } = {}) {
  const s = n === 'L' ? -1 : 1, up = (hind ? 'thigh' : 'arm') + n, low = (hind ? 'shin' : 'fore') + n, end = (hind ? 'foot' : 'hand') + n;
  const back = hind ? -0.03 : 0, w = 0.058 * fat, gone = (y) => (bony ? bell(0, y, 0, -0.13, 1, 0.05) : 0);
  add(loft([[-0.27, w * 0.9, w, 0.008], [-0.2, w * 0.84, w * 0.94, back * 0.7], [-0.11, w * 0.9, w * 1.02, back], [0, w * 1.05, w * 1.2, 0], [0.1, w * 1.1, w * 1.35, 0.002]], (x, y, z, c) => {
    c.copy(look.fur).lerp(foot, smoothstep(-y, 0.1, 0.2)).lerp(look.shade, 0.35 * smoothstep(-z, 0, 0.06)).lerp(look.wound, smoothstep(s * x, 0.012, 0.035) * gone(y));
  }, FUR, { seg: 24, rows: 22, n: 2.1, shape: (v) => { v.x -= s * 0.028 * smoothstep(s * v.x, 0, 0.035) * gone(v.y); } }), low,
  (x, y) => (y > -0.12 ? (([a, b]) => [[up, a], [low, b]])([smoothstep(y, -0.06, 0.07), 1 - smoothstep(y, -0.06, 0.07)]) : (([a, b]) => [[low, a], [end, b]])([smoothstep(y, -0.28, -0.2), 1 - smoothstep(y, -0.28, -0.2)])));
  if (bony) for (const z of [-0.014, 0.014]) add(sweep(curve([V(s * 0.026, -0.06, z + back), V(s * 0.036, -0.13, z + back), V(s * 0.026, -0.2, z * 0.8 + back)], 8), (t) => 0.0105 + 0.005 * (2 * t - 1) ** 4, { sides: 7, color: look.bone }), low);
  const p = 0.085 * fat;
  add(loft([[-0.082, p * 0.86, p * 1.1, 0.03], [-0.066, p, p * 1.3, 0.033], [-0.035, p * 0.97, p * 1.22, 0.026], [0.0, p * 0.76, p * 0.86, 0.008], [0.04, p * 0.6, p * 0.66, 0]], (x, y, z, c) => {
    c.copy(foot).lerp(look.soil, 0.5 * smoothstep(-y, 0.045, 0.082));
  }, FUR, { seg: 28, rows: 14, n: 2.25, shape: (v) => { if (v.z > 0.07) v.z += 0.012 * Math.cos((v.x / p) * 7.5) * smoothstep(v.z, 0.07, 0.12); } }), end);
  for (const k of [-1, 1]) add(sweep(curve([V(k * p * 0.36, -0.022, 0.1 * fat + 0.018), V(k * p * 0.38, -0.05, 0.118 * fat + 0.022), V(k * p * 0.4, -0.076, 0.108 * fat + 0.02)], 6), (t) => 0.0052 * Math.sin(Math.PI * clamp(t, 0.1, 0.9)), { sides: 4, color: look.ink }), end);
  for (const k of [-1, 0, 1]) add(sweep([V(k * p * 0.68, -0.058, 0.115 * fat - Math.abs(k) * 0.012), V(k * p * 0.7, -0.07, 0.15 * fat - Math.abs(k) * 0.012), V(k * p * 0.72, -0.08, 0.172 * fat - Math.abs(k) * 0.012)], (t) => 0.0095 * (1 - t * 0.85), { sides: 5, color: look.claw }), end);
}
// Bare rotten skin where the fur fell out
export function mange(add, z, frame, cx, cy, a, b, look, follow) {
  const w = (y) => a * Math.sqrt(Math.max(0, 1 - ((y - cy) / b) ** 2)), n = q(18, 8), pts = [];
  for (let i = 0; i < n; i++) { const t = (i / n) * Math.PI * 2, r = 0.85 + 0.25 * Math.sin(i * 2.7); pts.push([cx + Math.cos(t) * a * r, cy + Math.sin(t) * b * r]); }
  const pos = [cx, cy, z(cx, cy) + 0.005], idx = [];
  for (const [x, y] of pts) pos.push(x, y, z(x, y) + 0.002);
  for (let i = 0; i < n; i++) idx.push(0, 1 + i, 1 + ((i + 1) % n));
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  add(tint(g, look.rot, SKIN), frame, follow);
}
export const teeth = (add, bone, z, list, color) => { for (const [x, y, w, h, tilt = 0] of list) add(place(ball(7, 6), color, PLAIN, x, y, z(x, y) + 0.01, w, h, 0.0075, 0, 0, tilt), 'skull', bone); };

// --- Rig --------------------------------------------------------------------
export function createBeast(clothes, mended = null) {
  let who = Object.keys(clothes)[0], level = NEAR;
  const root = new THREE.Group(), rig = new THREE.Group(), bones = skeleton(BONES);
  const mesh = new THREE.SkinnedMesh(clothes[who][NEAR], cloak);
  mesh.bind(new THREE.Skeleton(bones), new THREE.Matrix4());
  mesh.boundingSphere = new THREE.Sphere(V(0, 0.7, 0), 3);
  mesh.castShadow = mesh.receiveShadow = true;
  rig.add(bones[0]); root.add(rig, mesh);
  const B = Object.fromEntries(bones.map((b) => [b.name, b]));
  const pair = (a, b, c) => [['L', -1], ['R', 1]].map(([n, s]) => ({ s, up: B[a + n], low: B[b + n], end: B[c + n] }));
  const front = pair('arm', 'fore', 'hand'), hind = pair('thigh', 'shin', 'foot'), all = [...front, ...hind];
  const gait = Math.random() * 6, joints = bones.filter((b) => b.name !== 'pout' && b.name !== 'scream');
  const from = { mode: 'off', t: 1, q: joints.map(() => new THREE.Quaternion()), p: V() }, qa = new THREE.Quaternion(), P = V();
  let phase = Math.random() * 6, run = 0, gallop = 0;
  const offset = [0, Math.PI, Math.PI, 0], bound = [0,.5,2.5,3.0];
  const tempo = 1 + .032*Math.cos(gait);

  return {
    root, rig, mesh, bones: B, watch, lunge: 0, close: 0, height: BEAST_HEIGHT,
    trunk: null, // the tree he is in: height above the ground → [x, z, radius]
    reset() { this.lunge = this.close = run = gallop = 0; from.mode = 'off'; from.t = 1; B.tail.scale.setScalar(1); },
    wear(name) { who = name; this.well = false; this.detail(level); },
    well: false, // as it was before the grave: see wardrobe()
    mend(on) { this.well = on; this.detail(level); },
    detail(l) { level = l; const g = ((this.well && mended?.[who]) || clothes[who])[l]; if (mesh.geometry !== g) mesh.geometry = g; },
    // mode: climb, tree, run, go, pee, sniff, greet, spat, brawl, gloat.
    // k: 0..1 for climb and tree, otherwise how long it has been going on
    update(dt, mode, k, speed, time) {
      const cat = who === 'kira';
      if (mode !== from.mode) {
        if (from.mode !== 'off') { joints.forEach((b, i) => from.q[i].copy(b.quaternion)); from.p.copy(B.hips.position); if (from.mode === 'climb') from.p.z -= OUT; from.t = 0; }
        from.mode = mode;
      }
      const moving = mode === 'run' || mode === 'go' || mode === 'tree', fast = gallop = damp(gallop,smoothstep(speed,3.6,6.5),16,dt);
      run = damp(run, moving ? smoothstep(speed,0,1.1) : 0, 10, dt);
      phase += dt * run * lerp(3.4 + speed*1.7,6 + speed*1.15,fast) * (cat ? 1.085 : .96) * tempo;
      const sw = Math.sin(phase), breathe = Math.sin(time * 2.1 + gait), wag = Math.sin(time * 13 + gait);

      rig.position.set(0, 0, 0); rig.rotation.set(0, 0, 0); B.hips.scale.setScalar(1);
      // Trot on diagonal pairs when slow, gallop front and back when fast
      B.hips.position.set(0, 0.62 + run * (lerp(Math.abs(Math.cos(phase)) * 0.035, 0.05 + 0.075 * Math.sin(phase + 0.6), fast) - 0.02) + breathe * 0.004, -0.32);
      B.hips.rotation.set(run * fast * 0.15 * Math.cos(phase + 0.5), 0, run * (1 - fast) * sw * 0.05);
      B.chest.rotation.set(-run * fast * 0.2 * Math.cos(phase + 0.2) - this.lunge * 0.2, 0, -run * (1 - fast) * sw * 0.06);
      B.neck.rotation.set(run * lerp(0.05, 0.3 - 0.1 * Math.cos(phase), fast) + breathe * 0.02, 0, 0);
      B.skull.rotation.set(-run * lerp(0.05, 0.26, fast), 0, 0.07 * Math.sin(time * 1.1 + gait) + (1 - fast) * run * sw * 0.05);
      // The head stays on what it is after while the body works under it, and the back end follows the front a moment late
      B.neck.rotation.x += run * Math.sin(phase * (fast > 0.5 ? 1 : 2) - 0.6) * lerp(0.04, 0.09, fast); B.skull.rotation.x -= run * Math.sin(phase * (fast > 0.5 ? 1 : 2) - 0.6) * lerp(0.03, 0.08, fast);
      B.hips.rotation.y = run * (1 - fast) * Math.sin(phase - 0.7) * 0.09; B.chest.rotation.y = -run * (1 - fast) * Math.sin(phase - 0.2) * 0.08;
      // Kira reaches and gathers with her spine. Ninja leads with his
      // heavier shoulders. Keep the eyes level over both patterns.
      const boundWave = Math.sin(phase-.45) * run*fast;
      const gather = boundWave*(cat ? .135 : .066);
      B.chest.rotation.x += gather - .022*breathe;
      B.skull.rotation.x -= gather*.57;
      B.skull.rotation.y += .105*breathe*(1-run);
      B.hips.position.x = sw * run * (cat ? .017 : .026)*(1-fast);
      B.neck.rotation.z -= sw * .07 * run * (1-fast);
      all.forEach((l, i) => {
        const p = phase + lerp(offset[i], bound[i], fast), f = Math.sin(p), limp = (i === 1 ? 0.35 : 0) * (1 - fast);
        l.up.rotation.set(-f * lerp(0.48, 0.95, fast) * run * (1 - limp), 0, l.s * 0.03);
        l.low.rotation.set(Math.max(0, Math.cos(p)) * lerp(0.75, 1.35, fast) * run * (1 - limp), 0, 0);
        const support = smoothstep(-Math.cos(p),-.25,.64);
        const ankle = run*(Math.max(0,Math.cos(p+.7))*.56-.09);
        const plane = -l.up.rotation.x - l.low.rotation.x - B.hips.rotation.x - (i<2 ? B.chest.rotation.x : 0);
        l.end.rotation.set(lerp(ankle,plane*.82,support),0,0);
      });
      const tail = (x, y = 0, z = 0) => B.tail.rotation.set(x, y, z);
      let puff = 1, ears = 0, loud = mode === 'run' && (fast > 0.5 || Math.sin(time * 2 + gait) > 0.2);
      if (cat) tail(0.25 * breathe - run * 0.5 * fast + run * Math.sin(phase - 1.4) * 0.14, Math.sin(time * 1.7 + gait) * 0.35 + run * Math.sin(phase - 1.1) * 0.22 * (1 - fast), Math.sin(time * 2.6) * 0.2); else tail(-0.12 * run + run * Math.sin(phase - 1.4) * 0.2, wag * 0.25 + run * Math.sin(phase - 1.1) * 0.18, 0); // the tail streams out behind and whips with every stride
      const sit = (w) => {
        B.hips.position.y -= 0.3 * w; B.hips.position.z += 0.06 * w; B.hips.rotation.x -= 0.62 * w; B.chest.rotation.x += 0.16 * w; B.neck.rotation.x += 0.3 * w; B.skull.rotation.x += 0.12 * w;
        front.forEach((l) => { l.up.rotation.x += 0.46 * w; });
        hind.forEach((l) => { l.up.rotation.x += lerp(0, -0.72, w); l.up.rotation.z += l.s * 0.22 * w; l.low.rotation.x += 1.72 * w; l.end.rotation.x -= 0.4 * w; });
      };

      if (mode === 'climb') {
        // Snout and paws first, a furious scrabble, then one leap clear of the hole
        const dy = keys(k, [[0, -1.75], [0.16, -1.02], [0.3, -0.86], [0.5, -0.78], [0.6, -0.98], [0.84, 0.3], [1, 0]]), pitch = keys(k, [[0, -1.35], [0.5, -1.2], [0.62, -1.25], [0.82, -0.5], [1, 0.08]]);
        const dig = smoothstep(k, 0.08, 0.2) * (1 - smoothstep(k, 0.55, 0.64)), air = smoothstep(k, 0.6, 0.78) * (1 - smoothstep(k, 0.9, 1));
        B.hips.position.set(Math.sin(time * 21) * 0.02 * dig, 0.62 + dy, keys(k, [[0, -0.1], [0.6, -0.12], [1, -0.32 + OUT]]));
        B.hips.rotation.set(pitch, Math.sin(time * 9 + gait) * 0.14 * dig, 0);
        B.chest.rotation.set(0.12, 0, Math.sin(time * 11) * 0.1 * dig);
        B.neck.rotation.set(0.4 * (1 - smoothstep(k, 0.6, 1)), 0, 0); B.skull.rotation.set(0.45 * (1 - smoothstep(k, 0.62, 0.95)), Math.sin(time * 6) * 0.2 * dig, Math.sin(time * 23) * 0.12 * dig);
        front.forEach((l, i) => { const p = Math.sin(time * 24 + i * Math.PI); l.up.rotation.set(-0.45 + p * 0.5 * dig - 0.75 * air, 0, l.s * 0.14); l.low.rotation.x = (0.5 + p * 0.5) * dig + 0.2 * air; l.end.rotation.x = 0.3 * dig; });
        hind.forEach((l) => { l.up.rotation.set(lerp(-0.6, 0.8, air), 0, l.s * 0.08); l.low.rotation.x = lerp(1.0, 0.35, air); });
        loud = k > 0.3;
      } else if (mode === 'tree') {
        // Scuttles down the trunk head first, then pushes off
        const off = smoothstep(k, 0.64, 0.74), land = smoothstep(k, 0.88, 1);
        all.forEach((l, i) => { const p = Math.sin(time * 26 + offset[i]), f = i < 2; l.up.rotation.set(lerp(p * 0.5, lerp(f ? -1.05 : 0.95, f ? -0.35 : -0.2, land), off), 0, l.s * lerp(0.5, 0.06, off)); l.low.rotation.x = lerp(0.45 + p * 0.35, lerp(0.1, 0.4, land), off); l.end.rotation.x = 0; });
        B.neck.rotation.x = -0.5 * (1 - off); B.skull.rotation.x = -0.35 * (1 - off);
        loud = k > 0.5; ears = off * 0.5;
        const top = this.trunk.top, out = smoothstep(k, 0, 0.2), y = lerp(top, 1.15, smoothstep(k, 0.16, 0.66)), [x, z, r] = this.trunk.on(y), fly = clamp((k - 0.66) / 0.34, 0, 1);
        B.hips.scale.setScalar(lerp(0.12, 1, out));
        rig.position.set(lerp(x, 0, fly), lerp(y, 0, fly * fly) + 0.9 * fly * (1 - fly), lerp(z + r * 0.9, LEAP, fly));
        rig.rotation.x = lerp(0.1, Math.PI / 2, out) * (1 - smoothstep(fly, 0, 0.6));
        if (off <= 0) B.hips.position.x += Math.sin(time * 13) * 0.03;
      } else if (mode === 'pee') {
        // Hind leg up, eyes to the horizon, a shake when he is done
        const t = smoothstep(k, 0.05, 0.35) * (1 - smoothstep(k, 2.0, 2.25)), shake = smoothstep(k, 1.65, 1.75) * (1 - smoothstep(k, 1.95, 2.05));
        hind[1].up.rotation.set(-0.3 * t, 0, (1.28 + Math.sin(time * 34) * 0.16 * shake) * t); hind[1].low.rotation.x = 1.05 * t;
        hind[0].up.rotation.z = 0.16 * t; B.hips.rotation.z = 0.14 * t; B.chest.rotation.z = -0.1 * t;
        B.neck.rotation.set(-0.12 * t, -0.35 * t, 0); B.skull.rotation.set(-0.1 * t, -0.3 * t, 0.1 * t);
        tail(0.5 * t, 0, 0);
      } else if (mode === 'sniff') {
        const t = smoothstep(k, 0, 0.3), nose = Math.sin(time * 17) * 0.05 + Math.sin(time * 5) * 0.08;
        B.chest.rotation.x = 0.1 * t; B.neck.rotation.set((0.62 + nose) * t, Math.sin(time * 3.1) * 0.12, 0); B.skull.rotation.set((-0.45 + nose) * t, 0, Math.sin(time * 4) * 0.12);
        front.forEach((l) => { l.up.rotation.x = -0.12 * t; l.low.rotation.x = 0.1 * t; });
        tail(0.1, wag * 0.55, 0);
      } else if (mode === 'greet') {
        // Holds still, looking back over a shoulder
        const t = smoothstep(k, 0, 0.35), peek = smoothstep(Math.sin(time * 1.9 + gait), -0.4, 0.3);
        B.neck.rotation.set(-0.05, 0.62 * t * peek, 0); B.skull.rotation.set(0.05, 0.75 * t * peek, 0.16 * t);
        tail(0.55 * t, wag * 0.35, 0);
      } else if (mode === 'spat') {
        const t = smoothstep(k, 0, 0.22);
        if (cat) { // back arched, on tiptoe, tail like a bottle brush
          const hop = Math.abs(Math.sin(time * 7));
          B.hips.position.y += (0.1 + hop * 0.03) * t; B.hips.rotation.set(-0.5 * t, 0, 0); B.chest.rotation.set(0.95 * t, 0, 0); B.neck.rotation.set(-0.3 * t, 0, 0); B.skull.rotation.set(-0.2 * t, 0, Math.sin(time * 30) * 0.03);
          front.forEach((l, i) => { const box = Math.sin(time * 15 + i * Math.PI); l.up.rotation.x = (-0.75 - 0.5 * box) * t; l.low.rotation.x = (0.35 - 0.35 * box) * t; }); hind.forEach((l) => { l.up.rotation.x = 0.36 * t; });
          tail(0.15 * t, 0, Math.sin(time * 22) * 0.08); puff = 1 + 0.75 * t; ears = t; loud = true;
        } else { // elbows down, barking
          const yap = Math.max(0, Math.sin(time * 12)) ** 2;
          B.hips.position.y += 0.02; B.hips.rotation.x = 0.26 * t; B.chest.rotation.x = -0.05 * t; B.neck.rotation.x = (-0.15 - yap * 0.22) * t; B.skull.rotation.x = -0.1 * t - yap * 0.15;
          front.forEach((l) => { l.up.rotation.x = -0.85 * t; l.low.rotation.x = 0.85 * t; }); hind.forEach((l) => { l.up.rotation.x = -0.26 * t; });
          tail(0.5 * t, wag * 0.6, 0); loud = yap > 0.25; ears = 0.4 * t;
        }
      } else if (mode === 'brawl') {
        all.forEach((l, i) => { l.up.rotation.set(Math.sin(time * 23 + i * 1.9) * 1.1, 0, l.s * 0.5); l.low.rotation.x = 0.7 + Math.sin(time * 29 + i) * 0.6; });
        B.chest.rotation.set(0.3 * Math.sin(time * 14), 0.4 * Math.sin(time * 17), 0); B.skull.rotation.z = Math.sin(time * 19) * 0.5;
        tail(0.4, wag, 0); puff = cat ? 1.75 : 1; loud = true; ears = 0.7;
      } else if (mode === 'gloat') {
        const act = this.act, doing = act && (act.kind === 'claw' || act.kind === 'bite') ? act.t : 9, t = smoothstep(k, cat ? 0.95 : 1.25, cat ? 1.4 : 1.7);
        if (cat && doing < 1.0) {
          // Up on her hind legs right against him, and one paw after the other across him: three times
          const on = smoothstep(doing, 0, 0.07) * (1 - smoothstep(doing, 0.66, 0.95)), at = [0.06, 0.26, 0.46], n = at.findLastIndex((a) => doing >= a - 0.07), u = n < 0 ? 0 : clamp((doing - at[n] + 0.07) / 0.2, 0, 1);
          rig.position.z = (act.far - 0.98 - 0.44 * act.off) * on;
          B.hips.position.y += 0.1 * on; B.hips.rotation.x -= 0.95 * on; B.chest.rotation.x += 0.2 * on; B.neck.rotation.x += 0.55 * on; B.skull.rotation.set(0.35 * on, 0, Math.sin(doing * 30) * 0.12 * on);
          hind.forEach((l) => { l.up.rotation.x += 0.95 * on; l.low.rotation.x += 0.25 * on; });
          front.forEach((l, i) => { const mine = n >= 0 && (n % 2 === i), sw = mine ? smoothstep(u, 0.25, 0.75) : 0, cock = mine ? smoothstep(u, 0, 0.25) * (1 - sw) : 0;
            l.up.rotation.set(lerp(l.up.rotation.x, lerp(-0.55, -1.75, sw) - 1.5 * cock, on), 0, l.s * (0.25 + 0.55 * cock - 0.75 * sw) * on); l.low.rotation.x = lerp(l.low.rotation.x, 0.5 * (1 - sw) + 0.7 * cock, on); l.end.rotation.x = -0.7 * sw * on; });
          tail(0.5 * on, Math.sin(time * 19) * 0.5, 0); puff = 1 + 0.6 * on; ears = on; loud = on > 0.5;
        } else if (!cat && doing < 1.3) {
          // His teeth in the leaves and all four feet dug in: worried from side to side, then one great heave
          const on = smoothstep(doing, 0, 0.12) * (1 - smoothstep(doing, 1.0, 1.3)), tug = doing < 0.8 ? smoothstep(doing, 0.1, 0.8) : 0, snap = doing >= 0.8 ? Math.exp(-(doing - 0.8) * 5) : 0, shake = Math.sin(doing * 17) * (doing < 0.8 ? 1 : 0);
          rig.position.z = (act.rz - 0.5 - 0.3 * act.off * tug - 0.55 * (doing >= 0.8 ? 1 - snap : 0)) * on; // as far back as the leaves will stretch, and further when they give
          B.hips.position.y -= 0.1 * tug * on; B.hips.rotation.x += (0.2 * tug - 0.35 * snap) * on; B.chest.rotation.set(-0.25 * on, shake * 0.2 * on, 0);
          B.neck.rotation.set((-0.75 + 0.3 * tug) * on, shake * 0.35 * on, 0); B.skull.rotation.set(-0.3 * on, shake * 0.3 * on, shake * 0.45 * on);
          all.forEach((l, i) => { l.up.rotation.x += (i < 2 ? -0.45 : 0.3) * tug * on; l.low.rotation.x += (i < 2 ? 0.1 : 0.45) * tug * on; });
          tail(0.3 * on, Math.sin(time * 24) * 0.6, 0); ears = 0.6 * on; loud = false;
        }
        sit(t);
        if (cat) { // washes a paw as if nothing had happened
          const lick = Math.sin(time * 6) * 0.14;
          front[1].up.rotation.set(lerp(0, -1.0, t), 0, -0.25 * t); front[1].low.rotation.x = -1.55 * t + lick; front[1].end.rotation.x = -0.5 * t;
          B.neck.rotation.x += 0.12 * t; B.skull.rotation.set(0.28 * t + lick * 0.5, 0.18 * t, 0.12 * t);
        } else { B.skull.rotation.z = 0.28 * Math.sign(Math.sin(time * 0.9)) * smoothstep(Math.abs(Math.sin(time * 0.9)), 0, 0.3) * t; tail(0.1, wag * 0.6, 0); }
      }
      if (mode === 'run' && this.windup > 0) {
        const w = smoothstep(this.windup, 0, .78);
        for (const l of all) {
          l.up.rotation.x -= .53*w; l.low.rotation.x += 1.06*w; l.end.rotation.x -= .53*w;
        }
        B.chest.rotation.x += .19*w; B.neck.rotation.x -= .16*w;
        tail(.34*w, Math.sin(time*22)*.24*w, 0);
        puff += .6*w; ears = w;
      }
      // Arms-length from Pip: claws out
      if (mode === 'run' && this.lunge > 0) front.forEach((l) => { l.up.rotation.x = lerp(l.up.rotation.x, -1.25, this.lunge); l.low.rotation.x *= 1 - this.lunge; });
      B.earL.rotation.set(.07*boundWave - 0.5 * ears - 0.15 * run * fast, 0, 0.45 * ears + Math.max(0, Math.sin(time * 1.7 + gait) - 0.93) * 4); B.earR.rotation.set(.048*boundWave - .5*ears - .15*run*fast, 0, -.45*ears - .10*Math.max(0,wag)*run);
      B.tail.scale.set(puff, 1, puff);
      const gust = Math.sin(time * 9 + gait) * 0.12 * (0.4 + run) + Math.sin(time * 2.3) * 0.08;
      B.knot.rotation.set(0.3 * fast * run - gust, gust * 1.5, gust);
      B.pout.scale.setScalar(loud ? 1e-4 : 1); B.scream.scale.setScalar(loud ? 1 : 1e-4);

      if (from.t < 1) {
        from.t = Math.min(1, from.t + dt / 0.18);
        const w = smoothstep(from.t, 0, 1);
        joints.forEach((b, i) => { qa.copy(b.quaternion); b.quaternion.copy(from.q[i]).slerp(qa, w); });
        P.copy(B.hips.position); B.hips.position.lerpVectors(from.p, P, w);
      }
      if (moving) {
        let low = Infinity;
        for (let i=0; i<all.length; i++) {
          const l = all[i];
          low = Math.min(low, soleHeight(B.hips,l.up,l.low,l.end,i<2 ? B.chest : null,.155));
        }
        const air = Math.max(0, boundWave)*.075;
        B.hips.position.y += Math.max(0,-low) - Math.min(.08,Math.max(0,low-air));
      }
    },
  };
}
