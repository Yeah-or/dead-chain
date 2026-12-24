// Builds the graveyard planet: ground, graves, trees, lanterns, sky and mist.
import * as THREE from 'three';
import { indexScenery } from './index-scenery.js';
import { createPropBatches } from './prop-batches.js';
import { R, AREA, SPAWN, rng, surfacePoint, anyTangent, walk, standMatrix, flatten } from './sphere.js';
import { uniforms, PULSE, FOG, NOISE, updateImpacts, weathered, cutsGround, groundMaterial, grassMaterial, leafy, enamel, lettering, turns, turnShadow } from './materials.js';
import * as S from './shapes.js';
import { leafMaps, sproutGeometry, witheredGeometry } from './leaf.js';
import { makePerch, isFree, createBirds } from './birds.js';
import { location, LOCATIONS, PARKS, TRAILS } from './locations.js';
import { Hash, createPlaces } from './places.js';
import { GREENHOUSE } from './garden.js';
import { createSites } from './sites/index.js';
import { fir, lightsMaterial, FIR } from './firs.js';
import { orbitalView, farFir, farTree, approachLimit } from './skyline.js';
import { createPlantCuller, GRASS_END } from './plant-culling.js';
import { bakeGround, createMeadow, tuft, growth } from './turf.js';

const EPITAPHS = [
  ['HERE LIES', 'FUD', '2021 - 2026'],
  ['DEAD CHAIN', '???', 'STILL TYPING'],
  ['SOLD THE', 'BOTTOM', 'REST IN PAIN'],
  ['PAPER', 'HANDS', 'GONE TOO SOON'],
  ['R.I.P.', 'MY SHORTS', 'LIQUIDATED'],
  ['LAST WORDS', "IT'S OVER", 'IT WAS NOT'],
  ['NO ONE', 'USES IT', 'EXCEPT YOU'],
  ['BRB', 'TOUCHING', 'GRASS'],
];

// Include room for the nearest corner of a chunk beyond the 60 m fog line.
const SIGHT = [Math.cos(92 / R), Math.cos(86 / R)];
// Hold detail for two extra metres on the way out so a small camera
// movement cannot repeatedly swap a whole batch of models.
const DETAIL = [44, 28, 22].map(m => ({ enter: Math.cos(m / R), leave: Math.cos((m + 2) / R) }));
const COLS = Math.round(R / 20); // chunks per cube-face side
function chunkOf(d) {
  const ax = Math.abs(d.x), ay = Math.abs(d.y), az = Math.abs(d.z);
  let f, u, v;
  if (ax >= ay && ax >= az) { f = d.x > 0 ? 0 : 1; u = d.y / ax; v = d.z / ax; }
  else if (ay >= az) { f = d.y > 0 ? 2 : 3; u = d.x / ay; v = d.z / ay; }
  else { f = d.z > 0 ? 4 : 5; u = d.x / az; v = d.y / az; }
  const q = (t) => Math.min(COLS - 1, Math.floor(((Math.atan(t) / (Math.PI / 4)) * 0.5 + 0.5) * COLS));
  return f * COLS * COLS + q(u) * COLS + q(v);
}

// The ground, cut into the same chunks as everything else so the far side of
// the planet costs nothing.
function groundPatches() {
  const Q = Math.round((R * 1.2) / COLS); // a quad is a little over a metre
  const axes = [
    [[1, 0, 0], [0, 1, 0], [0, 0, 1]], [[-1, 0, 0], [0, 0, 1], [0, 1, 0]],
    [[0, 1, 0], [0, 0, 1], [1, 0, 0]], [[0, -1, 0], [1, 0, 0], [0, 0, 1]],
    [[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 0, -1], [0, 1, 0], [1, 0, 0]],
  ].map((a) => a.map((v) => new THREE.Vector3(...v)));
  const idx = [];
  for (let j = 0; j < Q; j++) for (let i = 0; i < Q; i++) {
    const k = j * (Q + 1) + i;
    idx.push(k, k + 1, k + Q + 2, k, k + Q + 2, k + Q + 1);
  }
  const p = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), s = new THREE.Vector3();
  const on = (n, u, v, x, y, out) => out.copy(n)
    .addScaledVector(u, Math.tan((x * 2 - 1) * (Math.PI / 4)))
    .addScaledVector(v, Math.tan((y * 2 - 1) * (Math.PI / 4))).normalize();
  const patches = [], d = new THREE.Vector3(), t = new THREE.Vector3(), X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0);
  for (const [n, u, v] of axes) for (let cy = 0; cy < COLS; cy++) for (let cx = 0; cx < COLS; cx++) {
    const pos = new Float32Array((Q + 1) ** 2 * 3), nor = new Float32Array(pos.length);
    let o = 0;
    for (let j = 0; j <= Q; j++) for (let i = 0; i <= Q; i++, o += 3) {
      on(n, u, v, (cx + i / Q) / COLS, (cy + j / Q) / COLS, d);
      surfacePoint(d, 0, p).toArray(pos, o);
      // Normal from the height field, so seams between patches are invisible.
      flatten(t.copy(Math.abs(d.y) < 0.9 ? Y : X), d);
      s.crossVectors(d, t);
      surfacePoint(walk(d, t, 0.3, a), 0, a).sub(p);
      surfacePoint(walk(d, s, 0.3, b), 0, b).sub(p);
      a.cross(b); if (a.dot(d) < 0) a.negate();
      a.normalize().toArray(nor, o);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    g.setIndex(idx);
    patches.push({ geometry: g, center: on(n, u, v, (cx + 0.5) / COLS, (cy + 0.5) / COLS, new THREE.Vector3()) });
  }
  return patches;
}

// Inscriptions: white capitals cut straight into the stone, nothing behind them.
function epitaphTexture() {
  const c = document.createElement('canvas'), T = 512;
  c.width = T * 4; c.height = T * 2;
  const x = c.getContext('2d');
  x.textAlign = 'center'; x.textBaseline = 'alphabetic';
  EPITAPHS.forEach((lines, i) => {
    const ox = (i % 4) * T, oy = Math.floor(i / 4) * T;
    const sizes = [100, 168, 78], font = (k, size) => `700 ${size}px "Barlow Condensed", "Arial Narrow", sans-serif`;
    // Fit the width first, then stack the lines
    const fit = lines.map((t, k) => { x.font = font(k, 100); return Math.min(sizes[k], (T - 112) / x.measureText(t).width * 100); });
    const cap = 0.7, gap = (T - 130 - fit.reduce((a, b) => a + b * cap, 0)) / 2, space = Math.min(gap, 62);
    let y = oy + T / 2 - (fit.reduce((a, b) => a + b * cap, 0) + space * 2) / 2;
    lines.forEach((t, k) => {
      y += fit[k] * cap;
      x.font = font(k, fit[k]);
      // The shaded side of the cut, then the paint left in it
      x.strokeStyle = 'rgba(12,17,25,.85)'; x.lineWidth = 7; x.lineJoin = 'round'; x.strokeText(t, ox + T / 2, y - 2);
      x.fillStyle = '#f4f6f8'; x.fillText(t, ox + T / 2, y);
      y += space;
    });
  });
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16;
  return t;
}

export function createWorld(scene, sound, renderer, buildHut = null) {
  const rand = rng(2024);
  const solids = new Hash(4, 1.3); // { dir, r, h }
  const taken = [], crowd = new Hash(5, 1.7); // { dir, r } keeps props apart
  const lanterns = [];
  const graves = [];
  const tombs = []; // the soil in front of each headstone, where things climb out
  const chunks = new Map(), seen = new THREE.Vector3();
  // All the ground and what stands on it never moves: three need not work out ten thousand matrices a frame
  const land = new THREE.Group(); land.updateMatrixWorld = () => {}; scene.add(land);

  const terrainMaps = bakeGround(renderer);
  const soil = groundMaterial(terrainMaps), solid = groundMaterial(terrainMaps, true);
  const visibleGround = [];
  const patches = groundPatches();
  for (const { geometry, center } of patches) {
    const group = new THREE.Group(), ground = new THREE.Mesh(geometry, soil);
    ground.receiveShadow = true;
    ground.renderOrder = 1; // last, so its costly shader only runs where ground shows
    group.add(ground); land.add(group);
    chunks.set(chunkOf(center), { group, center, ground, fixedOpening: false });
  }

  const randomDir = () => {
    const z = rand() * 2 - 1, a = rand() * Math.PI * 2, s = Math.sqrt(1 - z * z);
    return new THREE.Vector3(s * Math.cos(a), z, s * Math.sin(a));
  };
  const free = (dir, r) => {
    if (dir.angleTo(SPAWN) * R < r + 5) return false;
    for (const t of r <= 1.7 ? crowd.near(dir) : taken) {
      const d = t.r + r;
      if (2 - 2 * t.dir.dot(dir) < (d * d) / (R * R)) return false;
    }
    return true;
  };
  const claim = (dir, r) => { const t = { dir, r }; taken.push(t); crowd.add(t); };
  const block = (dir, r, h) => { solids.add({ dir, r, h }); };
  const turn = (dir, a) => anyTangent(dir).applyAxisAngle(dir, a);

  // Collect placements, then emit one instanced mesh per chunk so everything
  // beyond the horizon can be skipped.
  const batches = [];
  const batch = (geometry, material, { cast = true, receive = true, distant = null, medium = null, skyline = null, depth = null } = {}) => {
    const b = { geometry, material, cast, receive, distant, medium, skyline, depth, cells: new Map() };
    batches.push(b);
    return (dir, m) => {
      const k = chunkOf(dir);
      if (!b.cells.has(k)) b.cells.set(k, []);
      b.cells.get(k).push(m);
    };
  };

  const stone = weathered({ bump: 0.06, scale: 2.4, moss: 0.55 });
  const wood = weathered({ bump: 0.1, scale: 3.5, moss: 0.25, snow: 0.18 });
  const iron = weathered({ bump: 0.02, scale: 5, moss: 0, roughness: 0.5, metalness: 0.6 });
  const railing = ['#ff8fc4', '#63b4ff'].map((paint) => weathered({ bump: 0.02, scale: 5, moss: 0, roughness: 0.5, metalness: 0.6, paint })); // black while the planet is dead; once it is alive, one churchyard's is pink and the next one's blue
  const glow = new THREE.MeshBasicMaterial({ color: PULSE.clone().multiplyScalar(2.2), side: THREE.DoubleSide });
  const warm = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffb35c').multiplyScalar(3.2) });
  // What goes when the planet comes alive, and what comes up where it stood
  const fresh = rng(4242); // its own dice, so that nothing that was already there moves
  const going = { depth: turnShadow(-1) }, coming = { depth: turnShadow(1) };
  const grim = weathered({ bump: 0.06, scale: 2.4, moss: 0.55, turn: -1 }), homely = weathered({ bump: 0.03, scale: 3, moss: 0.1, turn: 1 }), bright = weathered({ bump: 0.02, scale: 3, moss: 0, roughness: 0.8, turn: 1 });
  const panes = turns(new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffd58a').multiplyScalar(1.5) }), 1);

  const grove = location('sprout');
  // The themed places keep the graveyard out
  for (const l of LOCATIONS) if (l.built && l !== grove) claim(l.dir, l.radius + 1);
  for (const p of PARKS) claim(p.dir, p.radius + 1);
  for (const p of TRAILS) claim(p.dir, p.radius + 1);
  claim(GREENHOUSE.dir, GREENHOUSE.radius + 1);

  // Open graves: the places Pip wants to reach. Spread evenly over the planet.
  const addGrave = batch(S.openGrave(rand), stone);
  const pits = Math.round(14 * AREA);
  for (let i = 0; i < pits; i++) {
    const y = 1 - ((i + 0.5) / pits) * 2, a = i * 2.39996 + 0.6, s = Math.sqrt(1 - y * y);
    const dir = new THREE.Vector3(s * Math.cos(a), y, s * Math.sin(a));
    if (!free(dir, 3) || dir.angleTo(grove.dir) * R < grove.radius) continue;
    const f = turn(dir, rand() * 6.28);
    addGrave(dir, standMatrix(dir, f));
    const right = new THREE.Vector3().crossVectors(dir, f);
    block(walk(dir, right, 2.5), 1.05, 0.9);
    claim(dir, 5);
    graves.push({ dir, forward: f });
  }

  const crypts = [];
  const addCrypt = batch(S.crypt(), grim, going), addDoor = batch(S.cryptDoor(), turns(glow.clone(), -1), { cast: false, receive: false });
  const homes = [['#c8553a', '#f4e7cf'], ['#3f7fb8', '#f6efe2'], ['#d9a13a', '#efe3d0'], ['#5b9a5a', '#f7ead6']].map(([roof, wall]) => batch(S.cottage(roof, wall), homely, coming)), addPanes = batch(S.cottagePanes(), panes, { cast: false, receive: false });
  for (let i = 0, tries = 0; i < 16 * AREA && tries < 900 * AREA; tries++) {
    const dir = randomDir();
    if (!free(dir, 9)) continue;
    const facing = turn(dir, rand() * 6.28), m = standMatrix(dir, facing);
    addCrypt(dir, m); addDoor(dir, m); homes[i % homes.length](dir, m); addPanes(dir, m);
    crypts.push({ dir, forward: flatten(facing.clone(), dir).normalize() }); claim(dir, 4.6); i++; // its walls, roof and the tomb beside it are laid out with the places, so it can be climbed
  }

  const addLantern = batch(S.lanternPost(), iron), addGlass = batch(S.lanternGlass(), warm, { cast: false, receive: false });
  const placeLantern = (dir, f) => {
    if (!free(dir, 0.7)) return;
    const m = standMatrix(dir, f);
    addLantern(dir, m); addGlass(dir, m);
    block(dir, 0.22, 4); claim(dir, 0.7);
    lanterns.push({ p: new THREE.Vector3(0.68, 2.7, 0).applyMatrix4(m) });
  };

  // Burial plots: rows of stones facing the same way, partly fenced.
  const stones = [
    [S.roundStone(), 1.55, 0.14], [S.gothicStone(), 1.95, 0.14], [S.brokenStone(), 0.95, 0], [S.crossStone(), 2.05, 0], [S.obelisk(), 3.6, 0],
  ].map(([g, h, text]) => ({ add: batch(g, grim, going), h, text }));
  const beds = [0, 1, 2, 3, 4].map((i) => batch(S.flowerBed(fresh, i === 4), bright, { ...coming, cast: i === 4 }));
  const epiMat = turns(lettering(epitaphTexture()), -1);
  const addText = EPITAPHS.map((_, i) => {
    const g = new THREE.PlaneGeometry(0.88, 0.88).translate(0, 0.83, 0.158);
    const uv = g.attributes.uv;
    for (let k = 0; k < uv.count; k++) uv.setXY(k, (uv.getX(k) + (i % 4)) / 4, (uv.getY(k) + 1 - Math.floor(i / 4)) / 2);
    return batch(g, epiMat, { cast: false });
  });
  const fence = S.fence(), addFences = railing.map((m) => batch(fence, m));
  const plots = [];
  for (let tries = 0; plots.length < 62 * AREA && tries < 3600 * AREA; tries++) {
    const c = randomDir();
    if (c.angleTo(grove.dir) * R < grove.radius + 8 || plots.some((p) => p.angleTo(c) * R < 23)) continue;
    if (LOCATIONS.some((l) => l.built && l !== grove && c.angleTo(l.dir) * R < l.radius + 7)) continue;
    if (PARKS.some((p) => c.angleTo(p.dir) * R < p.radius + 12)) continue;
    plots.push(c);
    const f = turn(c, rand() * 6.28), right = new THREE.Vector3().crossVectors(c, f);
    const at = (x, z) => {
      const t = right.clone().multiplyScalar(x).addScaledVector(f, z);
      const l = t.length();
      return l < 1e-4 ? c.clone() : walk(c, t.divideScalar(l), l);
    };
    const nx = 2 + Math.floor(rand() * 3), nz = 2 + Math.floor(rand() * 2);
    const gx = 3.3, gz = 4.6;
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
      if (rand() < 0.14) continue;
      const dir = at((i - (nx - 1) / 2) * gx + (rand() - 0.5) * 0.5, (j - (nz - 1) / 2) * gz + (rand() - 0.5) * 0.5);
      if (!free(dir, 0.9)) continue;
      const r = rand();
      const type = stones[r < 0.34 ? 0 : r < 0.62 ? 1 : r < 0.74 ? 2 : r < 0.94 ? 3 : 4];
      const face = f.clone().applyAxisAngle(dir, (rand() - 0.5) * 0.28);
      const size = 0.95 + rand() * 0.3;
      const m = standMatrix(dir, face, size, -0.03);
      m.multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler((rand() - 0.5) * 0.16, 0, (rand() - 0.5) * 0.18)));
      type.add(dir, m); beds[Math.floor(fresh() * beds.length)](dir, standMatrix(dir, face, size));
      if (type.text) addText[Math.floor(rand() * EPITAPHS.length)](dir, m);
      block(dir, 0.62 * size, type.h * size); claim(dir, 1.3);
      tombs.push({ dir: walk(dir, face, 1.7) });
    }
    const hx = (nx * gx) / 2 + 0.9, hz = (nz * gz) / 2 + 0.9;
    const side = (len, put) => {
      const n = Math.floor(len / 3);
      for (let k = 0; k < n; k++) if (rand() < 0.5) put((k - (n - 1) / 2) * 3);
    };
    const putFence = (x, z, along) => {
      const dir = at(x, z);
      if (!free(dir, 0.8)) return;
      const face = flatten(along === 'x' ? f.clone() : right.clone(), dir);
      addFences[plots.length % 2](dir, standMatrix(dir, face, 1, -0.05));
      const axis = new THREE.Vector3().crossVectors(dir, face);
      for (const o of [-1.2, -0.6, 0, 0.6, 1.2]) block(walk(dir, axis, o), 0.3, 1.35);
      claim(dir, 0.8);
    };
    side(hx * 2, (x) => putFence(x, -hz, 'x')); side(hx * 2, (x) => putFence(x, hz, 'x'));
    side(hz * 2, (z) => putFence(-hx, z, 'z')); side(hz * 2, (z) => putFence(hx, z, 'z'));
    placeLantern(at(hx + 0.9, hz + 0.9), f);
    if (rand() < 0.5) placeLantern(at(-hx - 0.9, -hz - 0.9), f.clone().negate());
  }

  // Every tree and giant sprout offers perches; only some start with a bird.
  const perches = [], seats = [];
  const roost = (geometry, matrix, birds, chance, sway = 0) => {
    const spots = geometry.userData.perches.map((p) => makePerch(matrix, p, sway));
    for (const p of spots) p.near = spots.filter((o) => o !== p && o.pos.distanceTo(p.pos) < 1.25);
    perches.push(...spots);
    const order = spots.map((perch) => ({ perch, k: rand() })).sort((a, b) => a.k - b.k);
    for (const { perch } of order) {
      if (birds <= 0) break;
      if (!isFree(perch)) continue;
      perch.taken = true; birds--;
      seats.push({ perch, halfDead: rand() < chance });
    }
  };
  // New Year trees, the lovely and the dreadful. One of each close to the start, and more on the way to every place
  const bulbs = lightsMaterial(uniforms), boughs = weathered({ bump: 0.02, scale: 7, moss: 0, snow: -0.06 }), toys = enamel({ glow: 0.12 });
  // Reuse the same random decisions at each level of detail, so switching
  // meshes preserves the branch tips, lamp colour and bird positions.
  function variants(build) {
    const choices = [];
    const near = build(() => { const t = rand(); choices.push(t); return t; });
    return { near, replay(level) { let i = 0; return build(() => choices[i++], level); } };
  }
  const firs = [false, false, true, true].map(scary => {
    const f = variants((roll, far) => fir(roll, scary, far)), g = f.near, far = f.replay(true);
    return { scary, parts: [
      batch(g.tree, boughs, { distant: far.tree, skyline: farFir(scary) }),
      batch(g.hung, toys, { distant: far.hung }),
      batch(g.lit, bulbs, { cast: false, receive: false, distant: far.lit }),
    ] };
  });
  let dressed = 0;
  const growFir = (dir, s, scary, forward = turn(dir, rand() * 6.28)) => {
    if (!free(dir, 1.9 * s)) return false;
    const m = standMatrix(dir, forward, s, -0.04);
    for (const add of firs[(scary ? 2 : 0) + (dressed++ % 2)].parts) add(dir, m);
    block(dir, 1.05 * s, FIR * s); claim(dir, 1.9 * s);
    lanterns.push({ p: new THREE.Vector3(0, 1.5, 2.5).applyMatrix4(m), color: new THREE.Color(scary ? '#ff3a1c' : '#ffb866'), power: scary ? 13 : 15 });
    return true;
  };
  const ahead = anyTangent(SPAWN), beside = (a, d) => walk(SPAWN, ahead.clone().applyAxisAngle(SPAWN, a), d);
  const facing = (dir) => flatten(SPAWN.clone().sub(dir), dir);
  for (const [a, d, s, scary] of [[0.42, 22, 1.5, false], [-0.75, 20, 1.25, true]]) for (let k = 0; k < 14; k++) { const dir = beside(a + k * 0.05 * Math.sign(a), d + k); if (growFir(dir, s, scary, facing(dir))) break; }
  for (const l of LOCATIONS) if (l.built) for (const scary of [false, true]) for (let k = 0; k < 20; k++) if (growFir(walk(l.dir, turn(l.dir, rand() * 6.28), l.radius + 4 + rand() * 9), 1 + rand() * 0.5, scary)) break;
  for (let i = 0, t = 0; i < 34 * AREA && t < 900 * AREA; t++) if (growFir(randomDir(), 0.8 + rand() * 0.65, rand() < 0.5)) i++;

  const treeDirs = [], treeSpots = [], sproutSpots = []; // Ninja takes an interest in these
  const treeShapes = [0, 1, 2, 3].map(() => S.deadTree(rand));
  const trees = treeShapes.map((g) => batch(g, wood, { skyline: farTree(g, false) })), flowering = treeShapes.map((g, i) => { const b = S.blossom(g, fresh, rng(7700 + i)); return batch(b.near, bright, { ...coming, distant: b.far, skyline: farTree(g, true) }); }); // close to, a crown of blossom with leaves and single flowers in it; from far off, the plain shape
  const growTree = (dir, s = 1, i = treeSpots.length) => {
    const m = standMatrix(dir, turn(dir, rand() * 6.28), s);
    trees[i % 4](dir, m); flowering[i % 4](dir, m); roost(treeShapes[i % 4], m, 0, 0.4);
    block(dir, 0.42 * s, 7); treeSpots.push({ dir, r: 0.4 * s, m, trunk: treeShapes[i % 4].userData.trunk });
  };
  for (let i = 0, t = 0; i < 190 * AREA && t < 3000 * AREA; t++) {
    const dir = randomDir();
    if (!free(dir, 1.6)) continue;
    if (dir.angleTo(grove.dir) * R < grove.radius) continue;
    const s = 0.8 + rand() * 0.75;
    const m = standMatrix(dir, turn(dir, rand() * 6.28), s);
    trees[i % 4](dir, m); flowering[i % 4](dir, m);
    const lively = dir.angleTo(SPAWN) * R < 45 ? 0.55 : 0.16;
    roost(treeShapes[i % 4], m, rand() < lively ? 1 + Math.floor(rand() * 2.4) : 0, 0.4);
    block(dir, 0.42 * s, 7); claim(dir, 1.6); treeDirs.push(dir);
    treeSpots.push({ dir, r: 0.4 * s, m, trunk: treeShapes[i % 4].userData.trunk }); i++;
  }

  // Sprouts. Giants grow beside some of the trees, little ones gather around
  // them, and the grove near the start is nothing but sprouts.
  const maps = leafMaps();
  const bigMat = leafy(maps, { sway: 0.045 }), smallMat = leafy(maps, { sway: 0.09, shy: 1 });
  const foliage = (build, material) => [0, 1, 2].map(() => {
    const plant = variants(build), shape = plant.near;
    return { shape, add: batch(shape, material, { medium: plant.replay(.43), distant: plant.replay(.07), skyline: plant.replay(-1) }) };
  });
  const saplings = (build, material, count) => Array.from({ length: count }, () => {
    const plant = variants((roll, detail = 0) => build(roll, detail));
    return batch(plant.near, material, { cast: false, distant: plant.replay(-1) });
  });
  const big = foliage(sproutGeometry, bigMat);
  const small = saplings(sproutGeometry, smallMat, 4);
  const dead = leafMaps(true), dry = { glow: 0.11, roughness: 0.95, alphaTest: 0.3, revive: 1 };
  const bigDryMat = leafy(dead, { sway: 0.02, ...dry });
  const bigDead = foliage(witheredGeometry, bigDryMat);
  const smallDryMat = leafy(dead, { sway: 0.04, shy: 1, ...dry });
  const smallDead = saplings(witheredGeometry, smallDryMat, 3);
  const addMound = batch(S.sproutMound(), stone);
  const near = (dir, min, max) => walk(dir, turn(dir, rand() * 6.28), min + rand() * (max - min));
  let bigs = 0, smalls = 0;
  const plantBig = (dir, s, withered = false) => {
    if (!free(dir, 0.22 * s)) return false;
    const f = turn(dir, rand() * 6.28);
    const kind = bigs++ % 3, m = standMatrix(dir, f, s);
    const plant = (withered ? bigDead : big)[kind];
    plant.add(dir, m);
    roost(plant.shape, m, rand() < 0.25 ? 1 : 0, withered ? 0.85 : 0.2, withered ? 0.02 : 0.045);
    addMound(dir, standMatrix(dir, f, s * 0.2));
    block(dir, 0.085 * s, s * 0.5); claim(dir, 0.22 * s); sproutSpots.push({ dir, r: 0.085 * s });
    return true;
  };
  const plantSmall = (dir, withered = false) => {
    const set = withered ? smallDead : small;
    if (!free(dir, 0.15)) return;
    set[smalls++ % set.length](dir, standMatrix(dir, turn(dir, rand() * 6.28), 0.55 + rand() ** 2 * 1.1)); sproutSpots.push({ dir, r: 0.04 });
  };
  for (let i = 0; i < treeDirs.length; i += 3) {
    const dir = near(treeDirs[i], 2.6, 4.2);
    const withered = rand() < 0.38; // the whole family lives or dies together
    if (!plantBig(dir, 4.5 + rand() * 4, withered)) continue;
    for (let k = 3 + rand() * 6; k > 0; k--) plantSmall(near(dir, 1.2, 4.5), withered);
  }
  for (let i = 0; i < 70 * AREA; i++) {
    const dir = randomDir(), withered = rand() < 0.3;
    for (let k = 2 + rand() * 5; k > 0; k--) plantSmall(near(dir, 0.2, 2.6), withered);
  }
  // The grove: a wood you can lose sight of the sky in, taller towards the middle, and in the very middle a clearing with nothing growing in it yet
  const WOOD = 44, GLADE = 6.5;
  for (let i = 0; i < 9; i++) plantBig(walk(grove.dir, turn(grove.dir, (i / 9) * 6.283 + 0.3), GLADE + 2.6 + (i % 2) * 1.4), 11 + (i % 3) * 1.6); // the oldest of them stand round it
  for (let i = 0; i < 230; i++) { const d = GLADE + 4 + rand() ** 0.75 * (WOOD - GLADE - 4); plantBig(walk(grove.dir, turn(grove.dir, rand() * 6.283), d), (3.5 + rand() ** 1.5 * 6.5) * (1.25 - 0.45 * d / WOOD)); }
  for (let i = 0; i < 900; i++) plantSmall(walk(grove.dir, turn(grove.dir, rand() * 6.283), GLADE - 1 + Math.sqrt(rand()) * (WOOD + 5 - GLADE)), rand() < 0.04);

  // Golden mushrooms: a few dozen rings, some around one nearly Pip's size.
  const gold = enamel({ glow: 0.2 });
  const addBigShroom = batch(S.goldenMushroom(0.45), gold), addSmallShroom = batch(S.goldenMushroom(0.15), gold);
  const sparkles = [];
  const ring = (c, withBig) => {
    if (withBig && free(c, 1)) {
      const s = 1.5 + rand() * 0.35;
      addBigShroom(c, standMatrix(c, turn(c, rand() * 6.28), s));
      block(c, 0.4 * s, s); claim(c, 0.6 * s);
      for (let k = 0; k < 6; k++) sparkles.push(surfacePoint(near(c, 0.8, 1.5), 0.4 + rand() * 1.5));
    }
    for (let k = 5 + rand() * 6; k > 0; k--) {
      const dir = near(c, withBig ? 1.2 : 0.2, 3.2);
      if (!free(dir, 0.15)) continue;
      const s = 0.28 + rand() ** 2 * 0.5;
      addSmallShroom(dir, standMatrix(dir, turn(dir, rand() * 6.28), s));
      if (rand() < 0.5) sparkles.push(surfacePoint(near(dir, 0.1, 0.4), s + 0.1 + rand() * 0.3));
    }
  };
  const start = anyTangent(SPAWN);
  ring(walk(SPAWN, start.clone().applyAxisAngle(SPAWN, -0.36), 17), true);
  for (let i = 0; i < 36; i++) ring(randomDir(), i % 3 === 0);

  const rocks = [0, 1, 2].map(() => batch(S.rock(rand), stone));
  for (let i = 0; i < 420 * AREA; i++) {
    const dir = randomDir();
    if (!free(dir, 0.7)) continue;
    const s = 0.3 + rand() ** 2 * 1.3;
    rocks[i % 3](dir, standMatrix(dir, turn(dir, rand() * 6.28), s));
    if (s > 0.55) { block(dir, 0.62 * s, 0.55 * s); claim(dir, 0.7 * s); }
  }
  const shroomMat = new THREE.MeshStandardMaterial({ vertexColors: true, emissive: PULSE, emissiveIntensity: 0.55, roughness: 0.6 });
  const addShroom = batch(S.mushroom(), shroomMat, { cast: false });
  for (let i = 0; i < 520 * AREA; i++) {
    const dir = randomDir();
    if (free(dir, 0.2)) addShroom(dir, standMatrix(dir, turn(dir, rand() * 6.28), 0.8 + rand() * 1.1));
  }
  const sites = LOCATIONS.filter((l) => l.built && l !== grove);
  const built = createSites(scene, sites, { rand, free, claim, block, crypts, lanterns, sparkles, growTree, lantern: (dir, f) => { const m = standMatrix(dir, f); addLantern(dir, m); addGlass(dir, m); block(dir, 0.22, 4); lanterns.push({ p: new THREE.Vector3(0.68, 2.7, 0).applyMatrix4(m) }); }, rock: (dir, s) => { rocks[Math.floor(rand() * 3)](dir, standMatrix(dir, turn(dir, rand() * 6.28), s)); } });
  // Staircases and the pool are stationary. Only the few ground patches
  // overlapping these boxes ever need the three world-to-local transforms.
  const openings = [...uniforms.uWells.value, uniforms.uPool.value].map(m =>
    new THREE.Box3(new THREE.Vector3(-1,-1,-1), new THREE.Vector3(1,1,1))
      .applyMatrix4(m.clone().invert()).expandByScalar(.01));
  const apertureGroups = [];
  for (const { geometry, center } of patches) {
    geometry.computeBoundingBox();
    const chunk = chunks.get(chunkOf(center));
    chunk.fixedOpening = openings.some(box => box.intersectsBox(geometry.boundingBox));
    if (chunk.fixedOpening) apertureGroups.push(chunk.group);
  }
  const places = createPlaces(built.sites);
  // Reserve the porch before either grass layer is planted. Use the same
  // footprint for the fixed tufts and the meadow regenerated while walking.
  const hut = buildHut?.(scene, { solids, trees: treeSpots, sprouts: sproutSpots, graves }) ?? null;
  const paved = (d) => hut && (d.dot(hut.dir) > 1 - 2.35 ** 2 / (2 * R * R) ||
    d.dot(hut.threshold) > 1 - 1.73 ** 2 / (2 * R * R));
  const pitfalls = new Hash(6, 3);
  for (const g of graves) pitfalls.add({ dir: g.dir, r: 0.3 });

  // Taller tussocks all the way to the horizon; the meadow fills in around Pip
  const blades = grassMaterial({ tall: 1.5, fade: [34, GRASS_END] });
  const eye = new THREE.Vector3(), cullPlants = createPlantCuller(eye);
  const grass = [0, 1, 2].map(() => batch(tuft(rand, { blades: 15, segments: 3, spread: 0.24, height: 0.62, width: 0.017, arch: 0.7 }), blades, {
    cast: false, distant: tuft(rand, { blades: 9, segments: 1, spread: 0.3, height: 0.6, width: 0.036, arch: 0.5 }),
  }));
  const tip = new THREE.Vector3();
  for (let i = 0; i < 52000 * AREA; i++) {
    const dir = randomDir();
    if (pitfalls.near(dir).some((g) => g.dir.dot(dir) > 1 - (3 * 3) / (2 * R * R)) || places.bare(dir, 0.35)) continue;
    if (growth(surfacePoint(dir, 0, tip)) * 0.5 + 0.08 < rand()) continue;
    const m = standMatrix(dir, turn(dir, rand() * 6.28), 0.6 + rand() * 0.75);
    if (!paved(dir)) grass[i % 3](dir, m);
  }

  const skyline = orbitalView(patches, soil, batches, chunks);
  land.add(skyline);
  const models = []; // { mesh, near, far, center }: swapped by distance
  const shady = [], SHADE = Math.cos(36 / R), here = new THREE.Vector3(); // the heavy ones throw a shadow only where the moon's shadow is drawn at all
  const colorBatches = createPropBatches(land, visibleGround, built.occlusion);
  const bending = new Set([blades, bigMat, smallMat, bigDryMat, smallDryMat]);
  for (const chunk of chunks.values()) chunk.props = [];
  for (const b of batches) {
    if (!b.geometry.boundingSphere) b.geometry.computeBoundingSphere();
    let span = 0; for (const list of b.cells.values()) for (const m of list) span = Math.max(span, m.getMaxScaleOnAxis()); span *= b.geometry.boundingSphere.radius;
    const triangles = (g) => (g.index ? g.index.count : g.attributes.position.count) / 3;
    let far = b.distant;
    if (!far && triangles(b.geometry) > 250) {
      let size = 0;
      for (const list of b.cells.values()) for (const m of list) size = Math.max(size, m.getMaxScaleOnAxis());
      far = S.coarsen(b.geometry, 0.035 / size); // about a pixel where it takes over
      if (triangles(far) > triangles(b.geometry) * 0.8) far = null;
    }
    indexScenery(b.geometry);
    indexScenery(b.medium);
    indexScenery(far);
    const draws = colorBatches.register(b, far, !bending.has(b.material));
    for (const [k, list] of b.cells) {
      const mesh = new THREE.InstancedMesh(b.geometry, b.material, list.length);
      list.forEach((m, i) => mesh.setMatrixAt(i, m));
      // These immutable placements only change their depth silhouettes
      // during the finale, when the static moon cache is bypassed.
      if (b.cast) mesh.userData.staticMoon = true;
      mesh.castShadow = b.cast; mesh.receiveShadow = b.receive; if (b.depth) mesh.customDepthMaterial = b.depth;
      mesh.matrixAutoUpdate = false;
      mesh.computeBoundingSphere();
      chunks.get(k).group.add(mesh);
      if (far) models.push({ mesh, near: b.geometry, medium: b.medium, far, center: chunks.get(k).center });
      // Use the actual world-space batch bounds, never just the chunk
      // centre. A tree at the front of a chunk stays until it too is in fog.
      const small = span < 1.9, radius = mesh.boundingSphere.radius;
      const grass = b.material === blades;
      if (grass || b.material === smallMat || b.material === smallDryMat) cullPlants(mesh, list, grass, far);
      const cutoff = (grass ? 51 : small ? 54 : 60) + radius;
      const normal = (grass ? 51 : small ? 64 : 71) + radius;
      chunks.get(k).props.push({ mesh, draws, small, winter: b.depth === going.depth, spring: b.depth === coming.depth || b.material === panes,
        show: (cutoff - 3) ** 2, hide: cutoff ** 2, showNormal: (normal - 3) ** 2, hideNormal: normal ** 2 });
      if (b.cast && triangles(b.geometry) > 1200) shady.push({ mesh, center: chunks.get(k).center });
    }
  }

  const meadow = createMeadow(scene, grassMaterial({ fade: [17, 24] }), { solids, pits: pitfalls, bare: (dir) => paved(dir) || places.bare(dir, 0.1) });
  const flock = createBirds(scene, perches, seats, rand, sound);
  const beams = addBeams(scene, graves);
  addSparkles(scene, sparkles, rand);
  addMist(scene, rand, randomDir);
  addFireflies(scene, rand, randomDir);
  const sky = addSky(scene, rand, randomDir);

  // A few real lights, handed to whichever lanterns are closest.
  const lights = [0, 1, 2].map(() => {
    const l = new THREE.PointLight('#ff9a45', 0, 16, 1.6);
    scene.add(l);
    return l;
  });
  // { p, color, power }: where they hang, see sites/kit.js for the coloured ones
  // Batch LOD and shadow switches by their shared chunk centre.
  for (const c of chunks.values()) { c.models = []; c.shady = []; }
  for (const m of models) chunks.get(chunkOf(m.center)).models.push(m);
  for (const m of shady) chunks.get(chunkOf(m.center)).shady.push(m);
  const closest = [null, null, null];
  const lamps = lanterns.map((l) => ({ color: new THREE.Color('#ff9a45'), power: 46, still: false, ...l, d: 0 }));

  return {
    trees: treeSpots, sprouts: sproutSpots,
    solids, places, sites: built, graves, tombs, flock, meadow, sky, hut,
    models,
    prepareProps(camera, moon) { colorBatches.prepare(camera, uniforms.uLifeR.value, moon); flock.prepare(camera); },
    // Show the graphics card every part of the planet once while loading, a few
    // at a time, so nothing is met for the first time in the middle of a run
    warm(draw, gathering = false) {
      // Shader discovery traverses invisible meshes as well. Only the real
      // upload draws need six slices. Still discover every geometry tier.
      const list = [...chunks.values()], slices = gathering ? 1 : 6;
      const culling = enabled => {
        for (const c of list) c.group.traverse(o => { if (o.isMesh) o.frustumCulled = enabled; });
      };
      // Compile spring materials too, even if the first update hid them.
      for (const c of list) {
        for (const p of c.props) p.mesh.visible = true;
        c.visibility = undefined;
      }
      list[0].ground.material = solid;
      if (!gathering) culling(false);
      for (const near of [true, false]) {
        for (const m of models) m.mesh.geometry = near ? m.near : m.far;
        for (let s = 0; s < slices; s++) {
          if (!gathering) list.forEach((c, i) => { c.group.visible = i % slices === s; });
          draw();
        }
      }
      list[0].ground.material = soil;
      if (!gathering) culling(true);
      // Only the giant leaves have a third mesh. Upload it in a single pass.
      for (const m of models) if (m.medium) {
        m.mesh.geometry = m.medium;
        m.mesh.frustumCulled = false;
        m.mesh.parent.visible = true;
      }
      draw();
      for (const m of models) if (m.medium) m.mesh.frustumCulled = true;
      skyline.visible = true;
      built.warm(draw);
      skyline.visible = false;
      for (const c of list) c.near = c.tier = undefined;
    },
    // No discard instruction on unbroken ground. Let the GPU reject
    // fragments hidden by the crowd before running the terrain shader.
    prepareGround() {
      const count = uniforms.uPitN.value, pits = uniforms.uPits.value;
      for (const c of visibleGround) {
        const ground = c.ground;
        ground.material = c.fixedOpening || cutsGround(ground.geometry.boundingBox, pits, count) ? soil : solid;
      }
    },
    lean: 0, emergency: false, thin: false,
    flare: null, // { p, color, power }: one great light that is not a lantern. It takes the place of the third lamp, so the count of lights never changes and nothing has to be compiled again
    update(time, pipPos, camPos) {
      // Above the fog, landmarks and the ground use separate horizons.
      const high = camPos.length() - R, whole = high > 40 ? Math.cos(Math.min(Math.PI, Math.acos(R / (R + high)) + 0.2)) : null;
      const night = uniforms.uLifeR.value <= 0;
      const emergency = this.emergency && whole === null && night;
      const HORIZON = whole === null ? SIGHT[this.lean] : approachLimit(high), detail = DETAIL[emergency ? 2 : this.lean];
      this.thin = high > 72;
      skyline.visible = whole !== null;
      const low = whole === null;
      // Chunks entirely behind or ahead of the spring front need only one
      // season. Leave a full chunk diagonal and the 10 m growing band.
      const life = uniforms.uLifeR.value;
      const edge = Math.cos(Math.min(Math.PI, (life + 27) / R));
      const grown = Math.cos(Math.max(0, (life - 37) / R));
      // Spread the detail hand-off over the ascent. A fast orbital pullback
      // used to switch every nearby tree to its far mesh on the same frame.
      const vertical = Math.max(0, high - 20) ** 2 / (2 * R * R);
      // Only three point lights exist. Select them without sorting the planet.
      let a = Infinity, b = Infinity, c3 = Infinity;
      for (const n of lamps) {
        const d = n.p.distanceToSquared(pipPos);
        if (d >= c3) continue;
        n.d = d;
        if (d < a) {
          closest[2] = closest[1]; closest[1] = closest[0]; closest[0] = n;
          c3 = b; b = a; a = d;
        } else if (d < b) {
          closest[2] = closest[1]; closest[1] = n; c3 = b; b = d;
        } else { closest[2] = n; c3 = d; }
      }
      lights.forEach((l, i) => {
        const d = Math.sqrt(closest[i].d);
        l.position.copy(closest[i].p);
        l.color.copy(closest[i].color);
        l.intensity = (this.dim ?? 1) * closest[i].power * THREE.MathUtils.smoothstep(32 - d, 0, 14) * (closest[i].still ? 1 : 0.9 + 0.1 * Math.sin(time * 9 + closest[i].p.x) * Math.sin(time * 5.3));
      });
      eye.copy(camPos);
      const cd = seen.copy(camPos).normalize();
      here.copy(pipPos).normalize();
      visibleGround.length = 0;
      for (const c of chunks.values()) {
        const d = c.center.dot(cd);
        c.group.visible = d > HORIZON;
        if (!c.group.visible) continue;
        visibleGround.push(c);
        const hereLife = night ? -1 : c.center.dot(uniforms.uLifeO.value);
        const season = night || hereLife < edge ? -1 : hereLife > grown || life > Math.PI * R + 37 ? 1 : 0;
        for (const p of c.props) {
          const mesh = p.mesh;
          const range = emergency ? (mesh.visible ? p.hide : p.show) : (mesh.visible ? p.hideNormal : p.showNormal);
          // Sprouts and stones slip behind the mist by individual bounds.
          // Large trees hand off to matching, pre-uploaded silhouettes.
          mesh.visible = !(season < 0 && p.spring) && !(season > 0 && p.winter) &&
            ((!low && !p.small) || mesh.boundingSphere.center.distanceToSquared(camPos) < range);
        }
        const near = d > (c.near ? detail.leave : detail.enter) + vertical, shadow = c.center.dot(here) > SHADE;
        const tier = near ? (this.lean ? 1 : 2) : 0;
        if (tier !== c.tier) {
          for (const m of c.models) m.mesh.geometry = !tier ? m.far : tier === 1 && m.medium ? m.medium : m.near;
          c.near = near;
          c.tier = tier;
        }
        if (shadow !== c.shadow) {
          for (const m of c.shady) m.mesh.castShadow = shadow;
          c.shadow = shadow;
        }
      }
      if (skyline.visible) skyline.sync(cd, high);
      uniforms.uOpenings.value = skyline.visible || apertureGroups.some(group => group.visible);
      updateImpacts();
      for (const b of beams) b.mesh.visible = !this.thin && b.dir.dot(cd) > b.reach;
      built.update(time, cd, whole, emergency, high);
      { const l = lights[2], f = this.flare; if (f) { l.position.copy(f.p); l.color.set(f.color); l.intensity = f.power; l.distance = 60; l.decay = 1.4; } else { l.distance = 16; l.decay = 1.6; } }
      flock.update(time, pipPos, this.lean, this.thin);
      sky.position.copy(camPos); sky.scale.setScalar(whole === null ? 1 : Math.min(2.2, Math.max(1, (camPos.length() + 250) / 400))); // the sky is a dome 400 m off: from high up it has to stand behind the far edge of the planet, not in front of it
    },
  };
}

function addBeams(scene, graves) {
  const H = 46;
  const beam = new THREE.CylinderGeometry(2.3, 0.95, H, 24, 1, true).translate(0, H / 2, 0);
  const mat = new THREE.ShaderMaterial({
    uniforms: { ...uniforms, uPulse: { value: PULSE } },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, forceSinglePass: true,
    vertexShader: `varying vec2 vUv; varying vec3 vN, vV; varying float vNear;
      void main(){ vUv=uv; vec4 p=modelViewMatrix*vec4(position,1.); vN=normalize(normalMatrix*normal); vV=normalize(-p.xyz); vNear=length(modelViewMatrix[3].xyz); gl_Position=projectionMatrix*p; }`,
    fragmentShader: `uniform float uTime,uBeat; uniform vec3 uPulse; varying vec2 vUv; varying vec3 vN,vV; varying float vNear;
      void main(){ float edge=pow(clamp(abs(dot(normalize(vN),normalize(vV))),0.,1.),1.6); float fall=pow(clamp(1.-vUv.y,0.,1.),1.7);
      float streak=.75+.25*sin(vUv.x*44.+uTime*.8)*sin(vUv.y*17.-uTime*2.2);
      float visible=smoothstep(2.,13.,vNear)*(1.-smoothstep(145.,184.,vNear));
      gl_FragColor=vec4(uPulse*edge*fall*streak*(.42+.16*uBeat)*visible,1.); }`,
  });
  // A flat sheet that looks like a deep grave: every pixel follows its line of
  // sight down to a wall or to the floor
  const pitMat = new THREE.ShaderMaterial({
    fog: true,
    uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), ...uniforms, uPulse: { value: PULSE } },
    vertexShader: `
      #include <fog_pars_vertex>
      varying vec3 vP, vEye;
      void main(){
        vP=position; vEye=transpose(mat3(modelMatrix))*(cameraPosition-modelMatrix[3].xyz);
        vec4 mvPosition=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `
      #include <fog_pars_fragment>
      uniform float uBeat,uTime; uniform vec3 uPulse; varying vec3 vP, vEye; ${NOISE}
      void main(){ vec3 d=normalize(vP-vEye); const vec3 box=vec3(1.05,1.9,1.75);
      float rough=(vnoise(vP*3.)-.5)*.12; vec3 away=abs(d)+1e-4;
      float tx=(box.x-sign(d.x)*vP.x+rough)/away.x, tz=(box.z-sign(d.z)*vP.z+rough)/away.z, ty=box.y/away.y, t=min(min(tx,tz),ty);
      vec3 q=vP+d*t; float deep=clamp(-q.y/box.y,0.,1.);
      float n=fbm(q*5.), strata=smoothstep(.35,.65,fract(q.y*2.3+n*.7));
      vec3 c=mix(vec3(.018,.012,.01),vec3(.04,.027,.021),strata)*(.3+n*1.4)*exp(-deep*1.5);
      c+=vec3(.03,.03,.034)*smoothstep(.8,.86,vnoise(q*7.))*exp(-deep*2.);
      float root=smoothstep(.035,.0,abs(vnoise(vec3(q.x*2.+q.z*2.,q.y*1.2,3.))-.5))*smoothstep(.5,.0,deep); c=mix(c,vec3(.06,.04,.026),root*.6);
      if(t==ty){ float l=length(q.xz/box.xz); float veins=smoothstep(.05,.0,abs(vnoise(q*2.6+vec3(0.,uTime*.12,0.))-.5)); c=uPulse*vec3(.55,1.15,1.)*(.22+.14*uBeat+veins*(.9+uBeat))*(1.15-.6*l); }
      else c+=uPulse*vec3(.55,1.15,1.)*smoothstep(.15,1.,deep)*(.28+.14*uBeat)*(.5+n);
      gl_FragColor=vec4(c,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      #include <fog_fragment>
      }`,
  });
  const pit = new THREE.PlaneGeometry(2.1, 3.5, 4, 6).rotateX(-Math.PI / 2), all = [], far = Math.cos(200 / R), close = Math.cos(80 / R);
  for (const g of graves) {
    const b = new THREE.Mesh(beam, mat), p = new THREE.Mesh(pit, pitMat);
    b.applyMatrix4(standMatrix(g.dir, g.forward));
    p.applyMatrix4(standMatrix(g.dir, g.forward, 1, 0.14));
    scene.add(b, p);
    all.push({ mesh: b, dir: g.dir, reach: far }, { mesh: p, dir: g.dir, reach: close });
  }
  return all;
}

// Four-pointed gold stars that twinkle around the mushrooms.
function addSparkles(scene, points, rand) {
  const g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1);
  g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('uv', q.attributes.uv);
  g.setAttribute('aCenter', new THREE.InstancedBufferAttribute(new Float32Array(points.flatMap((p) => p.toArray())), 3));
  g.setAttribute('aSeed', new THREE.InstancedBufferAttribute(Float32Array.from(points, () => rand() * 50), 1));
  g.instanceCount = points.length;
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute vec3 aCenter; attribute float aSeed; uniform float uTime; varying vec2 vUv; varying float vA;
      void main(){ vUv=uv*2.-1.; float tw=sin(uTime*1.9+aSeed)*.5+.5; vec3 up=normalize(aCenter);
      vec4 v=viewMatrix*vec4(aCenter+up*sin(uTime*.8+aSeed*3.)*.08,1.); vA=smoothstep(.05,.6,tw)*smoothstep(42.,26.,-v.z)*smoothstep(1.5,4.,-v.z);
      v.xy+=position.xy*(.2+.2*tw)*(.8+fract(aSeed)*.5); gl_Position=projectionMatrix*v; }`,
    fragmentShader: `varying vec2 vUv; varying float vA; void main(){ vec2 p=abs(vUv); float d=pow(p.x+1e-4,.52)+pow(p.y+1e-4,.52);
      float star=1.-smoothstep(.86,1.,d); gl_FragColor=vec4(mix(vec3(1.,.62,.08),vec3(1.,.93,.6),smoothstep(.8,.3,d))*star*vA*1.2,1.); }`,
  }));
  m.frustumCulled = false;
  scene.add(m);
}

function addMist(scene, rand, randomDir) {
  const n = Math.round(620 * AREA);
  const g = new THREE.InstancedBufferGeometry();
  const q = new THREE.PlaneGeometry(1, 1);
  g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('uv', q.attributes.uv);
  const c = new Float32Array(n * 3), s = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) {
    surfacePoint(randomDir(), 0.9 + rand() * 0.8).toArray(c, i * 3);
    s[i * 2] = 11 + rand() * 12; s[i * 2 + 1] = rand() * 100;
  }
  g.setAttribute('aCenter', new THREE.InstancedBufferAttribute(c, 3));
  g.setAttribute('aSeed', new THREE.InstancedBufferAttribute(s, 2));
  g.instanceCount = n;
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false,
    vertexShader: `attribute vec3 aCenter; attribute vec2 aSeed; uniform float uTime; varying vec2 vUv; varying float vA, vS;
      void main(){ vUv=uv; vS=aSeed.y; vec3 up=normalize(aCenter); vec3 to=cameraPosition-aCenter; float d=length(to);
      vec3 right=normalize(cross(up,to)); vec3 w=aCenter+right*(position.x*aSeed.x+sin(uTime*.12+aSeed.y)*2.5)+up*position.y*aSeed.x*.3;
      vA=smoothstep(10.,21.,d)*(1.-smoothstep(40.,62.,d)); gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); if(vA<.002) gl_Position=vec4(2.,2.,2.,1.); }`,
    fragmentShader: `uniform float uTime; varying vec2 vUv; varying float vA,vS; ${NOISE}
      void main(){ vec2 p=vUv*2.-1.; float soft=1.-smoothstep(.1,1.,length(p)); vec3 q=vec3(vUv*vec2(4.,1.6)+vS,uTime*.07); float n=vnoise(q)*.65+vnoise(q*2.3)*.35;
      gl_FragColor=vec4(vec3(.20,.36,.50),soft*soft*smoothstep(.25,.75,n)*vA*.40);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }`,
  }));
  m.frustumCulled = false; m.renderOrder = 5;
  scene.add(m);
}

function addFireflies(scene, rand, randomDir) {
  const n = Math.round(1500 * AREA), pos = new Float32Array(n * 3), seed = new Float32Array(n);
  for (let i = 0; i < n; i++) { surfacePoint(randomDir(), 0.4 + rand() * 4.5).toArray(pos, i * 3); seed[i] = rand() * 100; }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
  const m = new THREE.Points(g, new THREE.ShaderMaterial({
    uniforms: { ...uniforms, uPulse: { value: PULSE } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute float aSeed; uniform float uTime; varying float vA;
      void main(){ vec3 p=position+vec3(sin(uTime*.5+aSeed),sin(uTime*.7+aSeed*2.),cos(uTime*.6+aSeed*3.))*.7;
      vec4 v=modelViewMatrix*vec4(p,1.); vA=(.35+.65*sin(uTime*2.+aSeed*7.)*.5+.5)*smoothstep(45.,20.,-v.z)*smoothstep(5.,11.,-v.z); gl_PointSize=min(90./-v.z,14.); gl_Position=projectionMatrix*v; }`,
    fragmentShader: `uniform vec3 uPulse; varying float vA; void main(){ float d=length(gl_PointCoord-.5)*2.; gl_FragColor=vec4(uPulse*pow(max(0.,1.-d),2.5)*vA*1.3,1.); }`,
  }));
  m.frustumCulled = false;
  scene.add(m);
}

function addSky(scene, rand, randomDir) {
  const group = new THREE.Group();
  const dome = new THREE.Mesh(new THREE.SphereGeometry(400, 48, 32), new THREE.ShaderMaterial({
    uniforms: { ...uniforms, uFog: { value: FOG }, uMoon: skyMoon }, side: THREE.BackSide, depthWrite: false,
    vertexShader: `varying vec3 vD; void main(){ vD=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `uniform vec3 uUp,uFog,uMoon; uniform float uTime,uDread,uDay; varying vec3 vD; ${NOISE}
      void main(){ vec3 d=normalize(vD); float h=dot(d,uUp);
      vec3 c=mix(uFog,vec3(.022,.04,.10),smoothstep(.02,.34,h)); c=mix(c,vec3(.008,.011,.035),smoothstep(.15,.8,h));
      if(h>.1){ float neb=fbm2(d*3.2+5.); c+=vec3(.05,.035,.12)*smoothstep(.45,.8,neb)*smoothstep(.1,.45,h); }
      float m=dot(d,uMoon); float ang=acos(clamp(m,-1.,1.));
      float disc=smoothstep(.064,.062,ang); float crater=disc>0.?fbm(d*46.):0.;
      c*=1.-.72*uDread;
      c+=mix(vec3(.35,.55,.85),vec3(.75,.1,.05),uDread)*(.4*exp(-ang*11.)+.08*exp(-ang*2.4));
      c=mix(c,mix(vec3(1.25,1.4,1.6),vec3(1.15,.2,.1),uDread)*(.45+1.*crater),disc);
      float cl=0.;
      if (h>-.35 && (h<.55 || (uDay>0. && h<.75))) cl=fbm(d*5.+vec3(uTime*.008,0.,0.));
      float band=smoothstep(.5,.72,cl)*smoothstep(-.35,-.02,h)*smoothstep(.55,.1,h);
      c=mix(c,mix(mix(vec3(.04,.075,.12),vec3(.32,.45,.62),exp(-ang*4.)),mix(vec3(.008,.008,.014),vec3(.3,.05,.03),exp(-ang*4.)),uDread),band*.75);
      if (uDay > 0.) { // morning: the moon turns out to have been the sun all along
        vec3 day=mix(vec3(.3,.56,.9),vec3(.035,.16,.62),smoothstep(-.1,.7,h)); day=mix(vec3(.42,.64,.86),day,smoothstep(-.3,.04,h));
        day+=vec3(1.,.8,.45)*(.4*exp(-ang*8.)+.07*exp(-ang*2.)); day=mix(day,vec3(2.2,2.,1.5),smoothstep(.075,.06,ang));
        float puff=smoothstep(.5,.7,cl)*smoothstep(-.2,.05,h)*smoothstep(.75,.2,h); day=mix(day,mix(vec3(.6,.7,.84),vec3(.9,.9,.88),smoothstep(.55,.85,cl)),puff*.85);
        c=mix(c,day,uDay);
      }
      // Grain of one step of the packed scene buffer, so the long slow gradients of the night never show as bands
      c*=1.+(fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5)*vec3(.0113,.0113,.0225);
      gl_FragColor=vec4(c,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }`,
  }));
  dome.renderOrder = 10; // after solid things, so hidden sky costs nothing
  const n = 1800, pos = new Float32Array(n * 3), size = new Float32Array(n);
  for (let i = 0; i < n; i++) { randomDir().multiplyScalar(390).toArray(pos, i * 3); size[i] = 1 + rand() ** 5 * 4; }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
  const stars = new THREE.Points(g, new THREE.ShaderMaterial({
    uniforms: { ...uniforms, uMoon: skyMoon }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute float aSize; uniform float uTime,uDread,uDay; uniform vec3 uUp,uMoon; varying float vA;
      void main(){ vec3 d=normalize(position); vA=(1.-uDay)*(1.-uDread)*smoothstep(-.1,.25,dot(d,uUp))*(.65+.35*sin(uTime*1.5+position.x))*smoothstep(.997,.99,dot(d,uMoon));
      gl_PointSize=aSize*1.7; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `varying float vA; void main(){ float d=length(gl_PointCoord-.5)*2.; gl_FragColor=vec4(vec3(.8,.9,1.)*smoothstep(1.,.1,d)*vA,1.); }`,
  }));
  stars.renderOrder = -9;
  group.add(dome, stars);
  group.traverse((o) => (o.frustumCulled = false));
  scene.add(group);
  return group;
}

export const skyMoon = { value: new THREE.Vector3(0, 0, 1) };
