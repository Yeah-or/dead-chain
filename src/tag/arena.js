// The playroom under the hut, as it is seen and played: the hall and its
// lights, the lift that brings Pip down, his eyes (it is all seen through
// them), Benny in his mended suit, and the game of tag between the two.
// Where things are and how bodies move is in level.js and body.js; who is
// winning is in rules.js; what Benny thinks is in brain.js.
import * as THREE from 'three';
import { NEAR } from '../zombie.js';
import { injective } from '../sites/logos.js';
import { HALL, START, buildLevel } from './level.js';
import { PIP, BENNY, blocked, createBody, stepBody, touching } from './body.js';
import { buildNav } from './nav.js';
import { createBrain } from './brain.js';
import { createTag, paceAt, TOP_LEVEL, SPARKS, FELL, DOWN } from './rules.js';

const EYE = 0.8, EYE_LOW = 0.42;
// The lift comes down behind the west wall and opens on to where Pip starts
const LIFT = { x0: HALL.x0 - 3.2, x1: HALL.x0, z0: START.pip.z - 1.5, z1: START.pip.z + 1.5, top: 2.7, ride: 2.6, open: 0.7, out: 0.9 };
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const damp = (a, b, rate, dt) => a + (b - a) * (1 - Math.exp(-rate * dt));
const ease = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const turnTo = (a, b, k) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return a + d * k; };

// --- Paint -------------------------------------------------------------------
function texture(w, h, draw, tile = 1) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.repeat.set(1 / tile, 1 / tile);
  return t;
}
// A little grain, so nothing is one flat colour
function grain(x, w, h, n, a) { for (let i = 0; i < n; i++) { x.fillStyle = `rgba(${Math.random() < 0.5 ? '0,0,0' : '255,255,255'},${Math.random() * a})`; x.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 3, 1 + Math.random() * 3); } }

const paint = {
  // A metre of block: a plate with a seam round it, the colour comes from the block
  panel: () => texture(256, 256, (x, w, h) => {
    x.fillStyle = '#c9cde4'; x.fillRect(0, 0, w, h);
    const g = x.createLinearGradient(0, 0, w, h); g.addColorStop(0, 'rgba(255,255,255,.28)'); g.addColorStop(1, 'rgba(0,0,10,.28)'); x.fillStyle = g; x.fillRect(0, 0, w, h);
    grain(x, w, h, 900, 0.07);
    x.strokeStyle = 'rgba(8,10,40,.7)'; x.lineWidth = 10; x.strokeRect(0, 0, w, h);
    x.strokeStyle = 'rgba(255,255,255,.35)'; x.lineWidth = 2; x.strokeRect(9, 9, w - 18, h - 18);
    x.strokeStyle = 'rgba(8,10,40,.3)'; x.strokeRect(22, 22, w - 44, h - 44);
    x.fillStyle = 'rgba(8,10,40,.55)'; for (const [cx, cy] of [[34, 34], [w - 34, 34], [34, h - 34], [w - 34, h - 34]]) { x.beginPath(); x.arc(cx, cy, 5, 0, 7); x.fill(); }
  }),
  // The floor: a dark deck ruled in metres, every fourth line bright
  floor: (lines) => texture(512, 512, (x, w, h) => {
    x.fillStyle = lines ? '#000' : '#1b2350'; x.fillRect(0, 0, w, h);
    if (!lines) { grain(x, w, h, 2600, 0.05); x.strokeStyle = '#35428a'; x.lineWidth = 2; for (let i = 0; i <= 4; i++) { x.beginPath(); x.moveTo(i * 128, 0); x.lineTo(i * 128, h); x.moveTo(0, i * 128); x.lineTo(w, i * 128); x.stroke(); } }
    x.strokeStyle = lines ? '#fff' : '#4d5dff'; x.lineWidth = lines ? 5 : 6; x.strokeRect(0, 0, w, h);
    x.fillStyle = lines ? '#fff' : '#7f8cff'; for (const [cx, cy] of [[0, 0], [w, 0], [0, h], [w, h]]) { x.beginPath(); x.arc(cx, cy, 11, 0, 7); x.fill(); }
  }, 4),
  wall: () => texture(512, 512, (x, w, h) => {
    x.fillStyle = '#1c2352'; x.fillRect(0, 0, w, h);
    const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(120,140,255,.2)'); g.addColorStop(1, 'rgba(0,0,0,.25)'); x.fillStyle = g; x.fillRect(0, 0, w, h);
    grain(x, w, h, 2400, 0.05);
    x.strokeStyle = '#0a0d22'; x.lineWidth = 8; x.strokeRect(0, 0, w, h); x.beginPath(); x.moveTo(w / 2, 0); x.lineTo(w / 2, h); x.stroke();
    x.strokeStyle = 'rgba(120,140,255,.3)'; x.lineWidth = 2; x.strokeRect(8, 8, w / 2 - 14, h - 16); x.strokeRect(w / 2 + 6, 8, w / 2 - 14, h - 16);
    x.fillStyle = '#5d6cff'; for (let i = 0; i < 4; i++) x.fillRect(26 + i * 18, h - 40, 10, 10);
    x.fillStyle = '#25e08a'; x.fillRect(w - 50, 30, 22, 6);
  }, 4),
  // Walkways: tread plate
  plate: () => texture(128, 128, (x, w, h) => {
    x.fillStyle = '#c4cbe2'; x.fillRect(0, 0, w, h); grain(x, w, h, 300, 0.08);
    x.strokeStyle = 'rgba(10,14,50,.5)'; x.lineWidth = 5; x.lineCap = 'round';
    for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { const cx = i * 32 + 16, cy = j * 32 + 16, d = (i + j) % 2 ? 9 : -9; x.beginPath(); x.moveTo(cx - 9, cy - d); x.lineTo(cx + 9, cy + d); x.stroke(); }
    x.strokeStyle = 'rgba(10,14,50,.6)'; x.lineWidth = 4; x.strokeRect(0, 0, w, h);
  }, 0.5),
  // The order book: rows of orders, each a bar of its own length
  book: () => texture(256, 256, (x, w, h) => {
    x.fillStyle = '#b9c2cc'; x.fillRect(0, 0, w, h);
    for (let r = 0; r < 8; r++) { const y = r * 32, l = 40 + Math.random() * 190; x.fillStyle = 'rgba(255,255,255,.5)'; x.fillRect(8, y + 7, l, 18); x.fillStyle = 'rgba(0,10,20,.55)'; x.fillRect(0, y, w, 3); x.fillStyle = 'rgba(0,10,20,.4)'; for (let i = 0; i < 5; i++) x.fillRect(w - 20 - i * 16, y + 12, 10, 8); }
    grain(x, w, h, 500, 0.06);
  }, 2),
  candle: () => texture(64, 256, (x, w, h) => {
    const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#fff'); g.addColorStop(1, '#9aa0a8'); x.fillStyle = g; x.fillRect(0, 0, w, h);
    x.fillStyle = 'rgba(0,0,0,.16)'; for (let y = 0; y < h; y += 8) x.fillRect(0, y, w, 3);
    x.strokeStyle = 'rgba(255,255,255,.9)'; x.lineWidth = 6; x.strokeRect(0, 0, w, h);
  }, 1),
  wood: () => texture(256, 256, (x, w, h) => {
    x.fillStyle = '#7a5433'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 4; i++) { x.fillStyle = `rgba(${40 + Math.random() * 40},${20 + Math.random() * 20},0,.25)`; x.fillRect(i * 64, 0, 64, h); x.fillStyle = 'rgba(20,10,0,.6)'; x.fillRect(i * 64, 0, 3, h); }
    x.strokeStyle = 'rgba(30,15,0,.25)'; for (let i = 0; i < 70; i++) { const px = Math.random() * w, py = Math.random() * h; x.beginPath(); x.moveTo(px, py); x.lineTo(px + (Math.random() - 0.5) * 6, py + 30 + Math.random() * 60); x.stroke(); }
  }, 1.4),
};

// --- Building in boxes ----------------------------------------------------------
// A mesh builder: quads with their sizes in metres for texture coordinates
function builder() {
  const pos = [], nor = [], uv = [], col = [], idx = [];
  const c = new THREE.Color();
  // Corners anticlockwise as seen from outside, with the texture coordinates of each
  const quad = (p, n, t, color, shade = 1) => {
    const base = pos.length / 3; c.set(color).multiplyScalar(shade);
    for (let i = 0; i < 4; i++) { pos.push(p[i * 3], p[i * 3 + 1], p[i * 3 + 2]); nor.push(n[0], n[1], n[2]); uv.push(t[i * 2], t[i * 2 + 1]); col.push(c.r, c.g, c.b); }
    idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  };
  return {
    quad,
    box(s, color, { top = 1.18, under = true } = {}) {
      const { x0, x1, y0, y1, z0, z1 } = s;
      quad([x0, y1, z1, x1, y1, z1, x1, y1, z0, x0, y1, z0], [0, 1, 0], [x0, -z1, x1, -z1, x1, -z0, x0, -z0], color, top);
      if (under && y0 > 0.01) quad([x0, y0, z0, x1, y0, z0, x1, y0, z1, x0, y0, z1], [0, -1, 0], [x0, z0, x1, z0, x1, z1, x0, z1], color, 0.5);
      quad([x1, y0, z1, x1, y0, z0, x1, y1, z0, x1, y1, z1], [1, 0, 0], [-z1, y0, -z0, y0, -z0, y1, -z1, y1], color, 0.86);
      quad([x0, y0, z0, x0, y0, z1, x0, y1, z1, x0, y1, z0], [-1, 0, 0], [z0, y0, z1, y0, z1, y1, z0, y1], color, 0.74);
      quad([x0, y0, z1, x1, y0, z1, x1, y1, z1, x0, y1, z1], [0, 0, 1], [x0, y0, x1, y0, x1, y1, x0, y1], color, 0.94);
      quad([x1, y0, z0, x0, y0, z0, x0, y1, z0, x1, y1, z0], [0, 0, -1], [-x1, y0, -x0, y0, -x0, y1, -x1, y1], color, 0.8);
    },
    get empty() { return !idx.length; },
    geometry() {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      g.setIndex(idx);
      return g;
    },
  };
}
// The bright line along every edge somebody could stand on or run into
function edges(list) {
  const pos = [], col = [], c = new THREE.Color();
  for (const [s, color, k] of list) {
    c.set(color).multiplyScalar(k);
    const { x0, x1, y0, y1, z0, z1 } = s, e = 0.012, t = y1 + e;
    const seg = (a, b, d, f, g, h) => { pos.push(a, b, d, f, g, h); col.push(c.r, c.g, c.b, c.r, c.g, c.b); };
    seg(x0, t, z0, x1, t, z0); seg(x1, t, z0, x1, t, z1); seg(x1, t, z1, x0, t, z1); seg(x0, t, z1, x0, t, z0);
    if (y1 - y0 > 0.9) { seg(x0, y0, z0, x0, t, z0); seg(x1, y0, z0, x1, t, z0); seg(x1, y0, z1, x1, t, z1); seg(x0, y0, z1, x0, t, z1); }
    if (y0 > 0.01) { seg(x0, y0, z0, x1, y0, z0); seg(x1, y0, z0, x1, y0, z1); seg(x1, y0, z1, x0, y0, z1); seg(x0, y0, z1, x0, y0, z0); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return new THREE.LineSegments(g, new THREE.LineBasicMaterial({ vertexColors: true, fog: true }));
}

const TINT = { '-1': '#7471f5', 0: '#4d8dff', 1: '#a575ff' };
const GREEN = '#25e08a', RED = '#ff4d6d', BLUE = '#4d5dff', GOLD = '#ffd34d', CYAN = '#3ff0ff';

export function createArena({ pipeline, sound, input, actor, heal, shadowless = () => false, onLeave = () => {}, $ }) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#0b1030');
  scene.fog = new THREE.FogExp2('#0d1440', 0.007);
  const camera = new THREE.PerspectiveCamera(80, 1, 0.08, 160);
  camera.rotation.order = 'YXZ';
  const tag = createTag();
  let built = false, active = false, stage = 'off', clock = 0, time = 0, loading = 0;
  let solids, brain, pip, ben, benny, rig = null;
  let yaw = -Math.PI / 2, pitch = 0, eye = EYE, camY = EYE, bob = 0, kick = 0, dip = 0, roll = 0, shake = 0, strideAt = 0;
  let face = Math.PI / 2, crawl = 0, mood = 'run', moodAt = 0, tread = 0, pulse = 0, flash = 0, said = 0, healed = 0;
  let sparks = [], spots = [], charge = 0, down = 0, flips = 0;
  let sun, doors = [], lamp, pads, ticker = [], boardMap, boardDraw, sign, signDraw, shown = {}, lastStage = '';
  const pos = new THREE.Vector3(), right = new THREE.Vector3(), head = new THREE.Vector3();
  const zero = { x: 0, z: 0, jump: false, slide: false }, cmd = { x: 0, z: 0, jump: false, slide: false };
  let record = { won: 0, lost: 0, level: 1, streak: 0, best: 0 }; try { Object.assign(record, JSON.parse(localStorage.getItem('dead-chain:playroom') || '{}')); } catch { /* private mode */ }

  // --- The hall ----------------------------------------------------------------
  function build() {
    built = true;
    solids = buildLevel();
    const his = buildNav(solids, PIP); brain = createBrain(buildNav(solids, BENNY), his, solids);
    // Sparks go up high, in the low passages, and on the catwalks: anywhere that takes a jump or a slide to get to
    spots = his.nodes.filter((n) => (n.y >= 1.5 || blocked(solids, n.x, n.y, n.z, 0.3, 1.6)) && !blocked(solids, n.x, n.y, n.z, 0.6, 0.9));
    const gem = new THREE.OctahedronGeometry(0.3), beamG = new THREE.CylinderGeometry(0.07, 0.07, 9, 6, 1, true).translate(0, 4.5, 0);
    for (let i = 0; i < SPARKS; i++) {
      const g = new THREE.Group(), m = new THREE.Mesh(gem, new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffe05c').multiplyScalar(2.2) })), ray = new THREE.Mesh(beamG, new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffd34d').multiplyScalar(1.6), transparent: true, opacity: 0.28, depthWrite: false, blending: THREE.AdditiveBlending }));
      g.add(m, ray); scene.add(g); sparks.push({ g, m, at: null, wait: 0 });
    }

    scene.add(new THREE.HemisphereLight('#cdd6ff', '#3a3480', 2.2));
    sun = new THREE.DirectionalLight('#eef1ff', 3.1);
    sun.position.set(-16, 42, 14); sun.target.position.set(0, 0, 0);
    sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -38, right: 38, top: 30, bottom: -30, near: 4, far: 80 });
    sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.05;
    scene.add(sun, sun.target);

    // The room: floor, ceiling and walls, the west one with a doorway for the lift
    const shell = builder(), W = HALL.x1 - HALL.x0, D = HALL.z1 - HALL.z0, T = HALL.top;
    const floorMat = new THREE.MeshStandardMaterial({ map: paint.floor(false), emissiveMap: paint.floor(true), emissive: BLUE, emissiveIntensity: 0.9, roughness: 0.55, metalness: 0.25 });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(W, D).rotateX(-Math.PI / 2), floorMat);
    { const u = floor.geometry.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * W, u.getY(i) * D); }
    floor.receiveShadow = true; scene.add(floor);
    const wall = (p, n, w, h) => shell.quad(p, n, [0, 0, w, 0, w, h, 0, h], '#ffffff');
    wall([HALL.x1, 0, HALL.z1, HALL.x0, 0, HALL.z1, HALL.x0, T, HALL.z1, HALL.x1, T, HALL.z1], [0, 0, -1], W, T); // north
    wall([HALL.x0, 0, HALL.z0, HALL.x1, 0, HALL.z0, HALL.x1, T, HALL.z0, HALL.x0, T, HALL.z0], [0, 0, 1], W, T); // south
    wall([HALL.x1, 0, HALL.z0, HALL.x1, 0, HALL.z1, HALL.x1, T, HALL.z1, HALL.x1, T, HALL.z0], [-1, 0, 0], D, T); // east
    // West, in three pieces round the lift doors
    const wx = HALL.x0;
    wall([wx, 0, LIFT.z0, wx, 0, HALL.z0, wx, T, HALL.z0, wx, T, LIFT.z0], [1, 0, 0], LIFT.z0 - HALL.z0, T);
    wall([wx, 0, HALL.z1, wx, 0, LIFT.z1, wx, T, LIFT.z1, wx, T, HALL.z1], [1, 0, 0], HALL.z1 - LIFT.z1, T);
    wall([wx, LIFT.top, LIFT.z1, wx, LIFT.top, LIFT.z0, wx, T, LIFT.z0, wx, T, LIFT.z1], [1, 0, 0], LIFT.z1 - LIFT.z0, T - LIFT.top);
    shell.quad([HALL.x0, T, HALL.z0, HALL.x1, T, HALL.z0, HALL.x1, T, HALL.z1, HALL.x0, T, HALL.z1], [0, -1, 0], [0, 0, W, 0, W, D, 0, D], '#9aa2d8');
    const wallMap = paint.wall();
    const room = new THREE.Mesh(shell.geometry(), new THREE.MeshStandardMaterial({ map: wallMap, emissiveMap: wallMap, emissive: '#39407e', emissiveIntensity: 0.4, vertexColors: true, roughness: 0.8, metalness: 0.1, side: THREE.DoubleSide }));
    room.receiveShadow = true; scene.add(room);

    // Everything to run on, by what it is made of
    const made = { panel: builder(), plate: builder(), book: builder(), glow: builder(), rail: builder(), pad: builder() }, lines = [];
    for (const s of solids) {
      if (s.kind === 'block') { const c = s.rack ? '#55669e' : s.lid ? '#2fb8d6' : TINT[s.tint ?? 0]; made.panel.box(s, c); lines.push([s, s.lid ? CYAN : s.rack ? '#7f95d8' : '#8f9cff', s.lid ? 2.2 : 1.5]); }
      else if (s.kind === 'book') { made.book.box(s, s.side === 'bid' ? '#35c98a' : '#e05078'); lines.push([s, s.side === 'bid' ? GREEN : RED, 1.5]); }
      else if (s.kind === 'deck') { made.plate.box(s, s.step ? '#8490c4' : '#9aa6dc'); lines.push([s, '#9fb0ff', s.step ? 0.9 : 1.6]); }
      else if (s.kind === 'post') made.plate.box(s, '#5d679a');
      else if (s.kind === 'candle') made.glow.box(s, s.up ? GREEN : RED, { top: 1.5 });
      else if (s.kind === 'bar') made.rail.box(s, GOLD, { top: 1.3 });
      else if (s.kind === 'vent') { made.panel.box(s, '#ff9d5c'); lines.push([s, '#ffcf6b', 2.2]); made.rail.box({ ...s, y0: s.y0 - 0.02, y1: s.y0 + 0.06, x0: s.x0 - 0.02, x1: s.x1 + 0.02, z0: s.z0 - 0.02, z1: s.z1 + 0.02 }, GOLD, { top: 1.3 }); }
      else if (s.kind === 'pad') made.pad.box(s, CYAN, { top: 1.6 });
    }
    const solid = (b, map, extra) => { if (b.empty) return null; const m = new THREE.Mesh(b.geometry(), new THREE.MeshStandardMaterial({ map, vertexColors: true, roughness: 0.6, metalness: 0.2, ...extra })); m.castShadow = m.receiveShadow = true; scene.add(m); return m; };
    solid(made.panel, paint.panel()); solid(made.plate, paint.plate(), { metalness: 0.45, roughness: 0.5 }); solid(made.book, paint.book(), { roughness: 0.5 });
    const lit = (b, map, k) => { const m = new THREE.Mesh(b.geometry(), new THREE.MeshBasicMaterial({ map, vertexColors: true })); m.material.color.setScalar(k); m.castShadow = true; scene.add(m); return m; };
    lit(made.glow, paint.candle(), 1.05); lit(made.rail, null, 1.5);
    pads = lit(made.pad, null, 1.4); pads.castShadow = false;
    scene.add(edges(lines));
    // Wicks on the candles, as on a chart
    const wicks = builder();
    for (const s of solids) if (s.kind === 'candle') { const cx = (s.x0 + s.x1) / 2, cz = (s.z0 + s.z1) / 2; wicks.box({ x0: cx - 0.05, x1: cx + 0.05, z0: cz - 0.05, z1: cz + 0.05, y0: s.y1, y1: s.y1 + 0.9 + (s.y1 % 1) }, s.up ? GREEN : RED); }
    lit(wicks, null, 1.2).castShadow = false;

    // Strip lights in the roof, and a line of light round the walls
    const glow = builder();
    for (const z of [-16, -8, 0, 8, 16]) glow.box({ x0: -28, x1: 28, z0: z - 0.25, z1: z + 0.25, y0: T - 0.14, y1: T - 0.02 }, '#cfd8ff');
    for (const y of [3.4, 10.6]) {
      glow.box({ x0: HALL.x0, x1: HALL.x1, z0: HALL.z1 - 0.05, z1: HALL.z1, y0: y, y1: y + 0.07 }, BLUE); glow.box({ x0: HALL.x0, x1: HALL.x1, z0: HALL.z0, z1: HALL.z0 + 0.05, y0: y, y1: y + 0.07 }, BLUE);
      glow.box({ x0: HALL.x1 - 0.05, x1: HALL.x1, z0: HALL.z0, z1: HALL.z1, y0: y, y1: y + 0.07 }, BLUE);
      glow.box({ x0: HALL.x0, x1: HALL.x0 + 0.05, z0: HALL.z0, z1: LIFT.z0, y0: y, y1: y + 0.07 }, BLUE); glow.box({ x0: HALL.x0, x1: HALL.x0 + 0.05, z0: LIFT.z1, z1: HALL.z1, y0: y, y1: y + 0.07 }, BLUE);
    }
    // The frame of the lift doors
    glow.box({ x0: wx, x1: wx + 0.06, z0: LIFT.z0 - 0.12, z1: LIFT.z0, y0: 0, y1: LIFT.top + 0.12 }, GREEN); glow.box({ x0: wx, x1: wx + 0.06, z0: LIFT.z1, z1: LIFT.z1 + 0.12, y0: 0, y1: LIFT.top + 0.12 }, GREEN);
    glow.box({ x0: wx, x1: wx + 0.06, z0: LIFT.z0, z1: LIFT.z1, y0: LIFT.top, y1: LIFT.top + 0.12 }, GREEN);
    const lights = new THREE.Mesh(glow.geometry(), new THREE.MeshBasicMaterial({ vertexColors: true })); lights.material.color.setScalar(2.1); scene.add(lights);

    // What is written on the walls
    const decal = (w, h, cw, ch, draw, x, y, z, ry, k = 1.5) => {
      const t = texture(cw, ch, draw); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.repeat.set(1, 1);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false })); m.material.color.setScalar(k);
      m.position.set(x, y, z); m.rotation.y = ry; scene.add(m); return m;
    };
    decal(20, 10, 1024, 512, (x, w, h) => {
      injective(x, w / 2, 190, 300, '#7f8cff');
      x.fillStyle = '#e9ecff'; x.textAlign = 'center'; x.font = '700 104px "Barlow Condensed", sans-serif'; x.fillText('I N J E C T I V E', w / 2, 440);
    }, HALL.x1 - 0.06, 7, 0.5, -Math.PI / 2, 1.3);
    decal(16, 4, 1024, 256, (x, w) => {
      x.textAlign = 'center'; x.fillStyle = '#7dffa0'; x.font = '700 150px "Grenze Gotisch", serif'; x.fillText('The Playroom', w / 2, 140);
      x.fillStyle = '#cfd8ff'; x.font = '600 50px "Barlow Condensed", sans-serif'; x.fillText('TAG · ONE MINUTE A ROUND · FIRST TO LEAD BY TWO', w / 2, 220);
    }, HALL.x0 + 0.06, 6.4, START.pip.z, Math.PI / 2, 1.25);
    // The scoreboard, on both long walls
    const bc = document.createElement('canvas'); bc.width = 1024; bc.height = 384;
    boardMap = new THREE.CanvasTexture(bc); boardMap.colorSpace = THREE.SRGBColorSpace; boardMap.anisotropy = 8;
    boardDraw = () => {
      const x = bc.getContext('2d'), w = 1024, h = 384, m = Math.ceil(tag.left);
      x.fillStyle = '#060a1c'; x.fillRect(0, 0, w, h);
      x.strokeStyle = '#4d5dff'; x.lineWidth = 8; x.strokeRect(6, 6, w - 12, h - 12);
      injective(x, w / 2, 62, 70, '#7f8cff');
      x.textAlign = 'center'; x.font = '700 60px "Barlow Condensed", sans-serif';
      x.fillStyle = '#7dffa0'; x.fillText('PIP', 190, 90); x.fillStyle = '#ff7d96'; x.fillText('BENNY', w - 190, 90);
      x.font = '700 210px "Barlow Condensed", sans-serif';
      x.fillStyle = '#7dffa0'; x.fillText(String(tag.score.pip), 190, 290); x.fillStyle = '#ff7d96'; x.fillText(String(tag.score.benny), w - 190, 290);
      x.fillStyle = '#fff'; x.font = '700 150px "Barlow Condensed", sans-serif'; x.fillText(`${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`, w / 2, 250);
      x.font = '600 44px "Barlow Condensed", sans-serif'; x.fillStyle = '#cfd8ff';
      x.fillText(tag.phase === 'over' ? `${tag.winner === 'pip' ? 'PIP' : 'BENNY'} WINS` : `ROUND ${tag.round} · ${tag.hunter === 'benny' ? 'BENNY IS IT' : 'PIP IS IT'}`, w / 2, 340);
      boardMap.needsUpdate = true;
    };
    for (const s of [1, -1]) { const b = new THREE.Mesh(new THREE.PlaneGeometry(14, 5.25), new THREE.MeshBasicMaterial({ map: boardMap })); b.material.color.setScalar(1.25); b.position.set(0, 7.3, s > 0 ? HALL.z1 - 0.07 : HALL.z0 + 0.07); b.rotation.y = s > 0 ? Math.PI : 0; scene.add(b); }
    // The tape running round under the roof
    const tape = texture(2048, 64, (x, w) => {
      x.fillStyle = '#05081a'; x.fillRect(0, 0, w, 64); x.font = '700 44px "Barlow Condensed", sans-serif'; x.textBaseline = 'middle';
      const words = [['INJ', 1], ['PIP', 1], ['BENNY', -1], ['SPROUT', 1], ['DEAD CHAIN', 1], ['QUNT', -1], ['NONJA', 1], ['HELIX', 1], ['SEED', 1], ['GRAVE', -1]];
      let px = 20; for (const [n, up] of words) { x.fillStyle = '#e9ecff'; x.fillText(n, px, 34); px += x.measureText(n).width + 14; const t = `${up > 0 ? '▲' : '▼'} ${(1 + Math.random() * 8).toFixed(2)}%`; x.fillStyle = up > 0 ? GREEN : RED; x.fillText(t, px, 34); px += x.measureText(t).width + 46; }
    });
    tape.repeat.set(2, 1);
    for (const s of [1, -1]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(W, 0.9), new THREE.MeshBasicMaterial({ map: tape })); m.material.color.setScalar(1.3); m.position.set(0, 11.6, s > 0 ? HALL.z1 - 0.08 : HALL.z0 + 0.08); m.rotation.y = s > 0 ? Math.PI : 0; scene.add(m); ticker.push(m); }
    ticker.map = tape;
    // Arrows on the floor by the pump pads, and Injective's mark where each of them starts
    for (const s of solids) if (s.kind === 'pad') decal(1.6, 1.6, 128, 128, (x) => { x.strokeStyle = '#fff'; x.lineWidth = 14; x.lineCap = x.lineJoin = 'round'; for (const y of [84, 48]) { x.beginPath(); x.moveTo(30, y + 20); x.lineTo(64, y - 14); x.lineTo(98, y + 20); x.stroke(); } }, (s.x0 + s.x1) / 2, s.y1 + 0.02, (s.z0 + s.z1) / 2, 0, 2).rotation.set(-Math.PI / 2, 0, 0);
    for (const at of [START.pip, START.benny]) decal(5, 5, 256, 256, (x) => { x.strokeStyle = at === START.pip ? '#7dffa0' : '#ff7d96'; x.lineWidth = 6; x.beginPath(); x.arc(128, 128, 118, 0, 7); x.stroke(); injective(x, 128, 128, 150, at === START.pip ? '#7dffa0' : '#ff7d96'); }, at.x, 0.02, at.z, 0, 0.55).rotation.set(-Math.PI / 2, 0, 0);

    // The lift: a wooden cage from Pip's side of things, with a lamp
    const cage = builder(), L = LIFT;
    cage.quad([L.x0, 0, L.z1, L.x1, 0, L.z1, L.x1, 0, L.z0, L.x0, 0, L.z0], [0, 1, 0], [0, 0, 3.2, 0, 3.2, 3, 0, 3], '#b99a78');
    cage.quad([L.x0, L.top, L.z0, L.x1, L.top, L.z0, L.x1, L.top, L.z1, L.x0, L.top, L.z1], [0, -1, 0], [0, 0, 3.2, 0, 3.2, 3, 0, 3], '#8d7458');
    cage.quad([L.x0, 0, L.z0, L.x0, 0, L.z1, L.x0, L.top, L.z1, L.x0, L.top, L.z0], [1, 0, 0], [0, 0, 3, 0, 3, L.top, 0, L.top], '#ffffff');
    cage.quad([L.x0, 0, L.z1, L.x1, 0, L.z1, L.x1, L.top, L.z1, L.x0, L.top, L.z1], [0, 0, -1], [0, 0, 3.2, 0, 3.2, L.top, 0, L.top], '#e6d6c4');
    cage.quad([L.x1, 0, L.z0, L.x0, 0, L.z0, L.x0, L.top, L.z0, L.x1, L.top, L.z0], [0, 0, 1], [0, 0, 3.2, 0, 3.2, L.top, 0, L.top], '#e6d6c4');
    const cabin = new THREE.Mesh(cage.geometry(), new THREE.MeshStandardMaterial({ map: paint.wood(), vertexColors: true, roughness: 0.85, side: THREE.DoubleSide })); scene.add(cabin);
    lamp = new THREE.PointLight('#ffd9a0', 9, 9, 1.6); lamp.position.set((L.x0 + L.x1) / 2, L.top - 0.35, (L.z0 + L.z1) / 2); scene.add(lamp);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffe2b0').multiplyScalar(2.6) })); bulb.position.copy(lamp.position); scene.add(bulb);
    const doorMap = texture(256, 512, (x, w, h) => {
      x.fillStyle = '#8f98b8'; x.fillRect(0, 0, w, h); grain(x, w, h, 1200, 0.07);
      const g = x.createLinearGradient(0, 0, w, 0); g.addColorStop(0, 'rgba(255,255,255,.25)'); g.addColorStop(1, 'rgba(0,0,20,.3)'); x.fillStyle = g; x.fillRect(0, 0, w, h);
      x.strokeStyle = 'rgba(10,14,50,.7)'; x.lineWidth = 10; x.strokeRect(0, 0, w, h); x.strokeStyle = 'rgba(255,255,255,.3)'; x.lineWidth = 3; x.strokeRect(22, 22, w - 44, h - 44);
      injective(x, w / 2, 200, 120, '#2c3aa8');
    });
    doorMap.wrapS = doorMap.wrapT = THREE.ClampToEdgeWrapping; doorMap.repeat.set(1, 1);
    for (const s of [-1, 1]) { const d = new THREE.Mesh(new THREE.BoxGeometry(0.08, L.top, 1.5), new THREE.MeshStandardMaterial({ map: doorMap, roughness: 0.4, metalness: 0.6 })); d.userData.s = s; d.position.set(L.x1 - 0.06, L.top / 2, START.pip.z + s * 0.75); scene.add(d); doors.push(d); }
    // How far down: the little sign over the doors
    const sc = document.createElement('canvas'); sc.width = 256; sc.height = 64;
    const signMap = new THREE.CanvasTexture(sc); signMap.colorSpace = THREE.SRGBColorSpace;
    signDraw = (text) => { const x = sc.getContext('2d'); x.fillStyle = '#0a0d1e'; x.fillRect(0, 0, 256, 64); x.fillStyle = '#7dffa0'; x.font = '700 46px "Barlow Condensed", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, 128, 34); signMap.needsUpdate = true; };
    sign = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.375), new THREE.MeshBasicMaterial({ map: signMap })); sign.material.color.setScalar(1.6);
    sign.position.set(L.x1 - 0.12, L.top - 0.32, START.pip.z); sign.rotation.y = -Math.PI / 2; scene.add(sign);

    // Benny, himself again and in the suit he was buried in, without a tear in it
    benny = actor(); benny.wear('benny'); benny.mend(true); benny.detail(NEAR);
    rig = benny.root; rig.rotation.order = 'YXZ'; scene.add(rig);
  }

  // --- Words on the glass --------------------------------------------------------
  const set = (id, text) => { if (shown[id] !== text) { shown[id] = text; $(id).textContent = text; } };
  const show = (id, on) => { if (shown[id + '!'] !== on) { shown[id + '!'] = on; $(id).hidden = !on; } };
  function say(big, small = '', tone = '', secs = 0) { set('tag-big', big); set('tag-small', small); $('tag-say').dataset.tone = tone; show('tag-say', !!big); said = secs; }
  function veil(secs = 0.6) { const v = $('veil'); v.style.transition = 'none'; v.style.opacity = 1; void v.offsetWidth; v.style.transition = `opacity ${secs}s ease`; v.style.opacity = 0; }
  const black = () => { const v = $('veil'); v.style.transition = 'none'; v.style.opacity = 1; };

  // --- Sparks ----------------------------------------------------------------------
  function lay(s) {
    for (let i = 0; i < 40; i++) {
      const n = spots[Math.floor(Math.random() * spots.length)];
      if (Math.hypot(n.x - pip.x, n.z - pip.z) < 9 || sparks.some((o) => o !== s && o.at && Math.hypot(n.x - o.at.x, n.z - o.at.z) < 14)) continue;
      s.at = n; s.wait = 0; s.g.position.set(n.x, n.y, n.z); s.g.visible = true; return;
    }
    s.wait = 0.5; s.at = null; s.g.visible = false;
  }
  function sparkle(dt, playing) {
    for (const s of sparks) {
      if (!s.at) { if ((s.wait -= dt) <= 0) lay(s); continue; }
      s.m.position.y = 0.75 + Math.sin(time * 3 + s.at.x) * 0.08; s.m.rotation.y = time * 2.4;
      if (!playing || Math.hypot(pip.x - s.at.x, pip.z - s.at.z) > 1.2 || Math.abs(pip.y - s.at.y) > 1.6) continue;
      s.at = null; s.g.visible = false; s.wait = 2.5; pip.flow = 1; charge++;
      if (charge >= FELL) { charge = 0; down = DOWN; moodAt = time; ben.vx = ben.vz = 0; say('Benny is down!', '', 'good', 1.2); sound.play('burst', { gain: 0.8 }); sound.play('slap', { gain: 0.8 }); shake = 0.3; }
      else sound.play('notes', { gain: 0.6, rate: 1.1 + 0.2 * charge });
    }
  }

  // --- A round -------------------------------------------------------------------
  function place() {
    pip = createBody(PIP, START.pip); ben = createBody(BENNY, START.benny);
    // He gives a little when he is ahead and digs in when he is behind
    ben.pace = paceAt(record.level, tag.hunter === 'benny', tag.score.benny - tag.score.pip);
    charge = down = 0; for (const s of sparks) lay(s);
    brain.reset();
    yaw = -Math.PI / 2; pitch = 0; face = -Math.PI / 2; crawl = 0; camY = eye = EYE; bob = dip = roll = kick = 0;
    mood = 'run'; flash = 0;
    input.takeJump(); input.takeSlide(); input.takeLook(); input.takeTilt();
    boardDraw();
  }
  function enter() {
    active = true; stage = 'load'; loading = 0; clock = 0; shown = {}; lastStage = '';
    healed = heal.value; heal.value = 1;
    black(); $('tag').hidden = false; show('tag-over', false); show('tag-say', false); show('tag-hud', false); show('tag-mark', false);
    $('tag-danger').style.opacity = 0;
  }
  function begin() {
    if (!built) build();
    tag.reset(); place();
    stage = 'lift'; clock = 0;
    for (const d of doors) d.position.z = START.pip.z + d.userData.s * 0.75;
    pos.set(LIFT.x0 + 1.5, EYE, START.pip.z);
    signDraw('▼  0 m'); sound.play('scrape', { gain: 0.5, rate: 0.6 });
    say('Going down', 'Benny keeps a playroom under the grove', 'calm', 0);
    veil(0.9);
    input.lock();
  }
  function leave() {
    if (!active) return;
    active = false; stage = 'off'; heal.value = healed;
    $('tag').hidden = true; input.unlock();
    veil(0.8); onLeave();
  }
  function again() { tag.reset(); place(); stage = 'game'; show('tag-over', false); veil(0.5); input.lock(); }
  $('tag-again').addEventListener('click', again);
  $('tag-leave').addEventListener('click', leave);

  function happened(what) {
    if (what === 'go') { say(tag.hunter === 'benny' ? 'Run!' : 'Catch him!', '', tag.hunter === 'benny' ? 'bad' : 'good', 0.9); sound.play('gate', { gain: 0.8 }); }
    else if (what === 'catch' || what === 'escape') {
      const mine = tag.last.by === 'pip';
      if (what === 'catch') say(mine ? 'Got him!' : 'Tagged!', mine ? 'A point to Pip' : 'Benny has you. A point to Benny', mine ? 'good' : 'bad');
      else say(mine ? 'You got away!' : 'Time!', mine ? 'A whole minute out of his hands. A point to Pip' : 'Benny got away. A point to Benny', mine ? 'good' : 'bad');
      mood = what === 'catch' ? (mine ? 'shock' : 'laugh') : mine ? 'wonder' : 'dance'; moodAt = time;
      sound.play(mine ? 'bell' : 'caught', { gain: 0.9 }); if (what === 'catch') { sound.play('slap', { gain: 0.9 }); shake = 0.5; flash = mine ? 0 : 1; }
      pip.vx = pip.vz = ben.vx = ben.vz = 0;
      boardDraw();
    } else if (what === 'next') { place(); veil(0.45); }
    else if (what === 'over') {
      const won = tag.winner === 'pip';
      const met = record.level; if (won) { record.won++; record.streak++; record.best = Math.max(record.best, record.streak); record.level = Math.min(TOP_LEVEL, record.level + 1); } else { record.lost++; record.streak = 0; }
      try { localStorage.setItem('dead-chain:playroom', JSON.stringify(record)); } catch { /* private mode */ }
      mood = won ? 'shock' : 'dance'; moodAt = time;
      set('tag-result', won ? 'Pip wins' : 'Benny wins');
      set('tag-final', `${tag.score.pip} : ${tag.score.benny}`);
      set('tag-record', `${won ? (record.level > met ? `Benny is quicker now: level ${record.level}` : 'You have beaten Benny at his best') : `Benny at level ${met}. Keep jumping and sliding to stay ahead of him`} · won ${record.won}, lost ${record.lost} · best streak ${record.best}`);
      show('tag-say', false); show('tag-over', true); boardDraw();
      sound.play(won ? 'notes' : 'caught', { gain: 0.9 });
      input.unlock(); $('tag-again').focus();
    }
  }

  // --- Every frame -----------------------------------------------------------------
  function update(dt) {
    if (stage === 'load') { if (++loading > 2) begin(); return; }
    time += dt; clock += dt;
    yaw -= input.takeLook(); pitch = clamp(pitch - input.takeTilt(), -1.35, 1.35);
    const fx = -Math.sin(yaw), fz = -Math.cos(yaw); right.set(Math.cos(yaw), 0, -Math.sin(yaw));
    const jump = input.takeJump(), slide = input.takeSlide(), go = input.steer();
    if (said > 0 && (said -= dt) <= 0) show('tag-say', false);

    if (stage === 'lift') {
      const t = clock, L = LIFT;
      if (t < L.ride) { // on the way down: the cage shudders and the sign counts the metres
        const depth = Math.round(ease(t / L.ride) * 24);
        if (shown.depth !== depth) { shown.depth = depth; signDraw(`▼  ${depth} m`); }
        pos.set(L.x0 + 1.5 + Math.sin(time * 31) * 0.006, EYE + Math.sin(time * 47) * 0.007 * (1 - ease((t - L.ride + 0.5) / 0.5)), START.pip.z);
        lamp.intensity = 9 + Math.sin(time * 23) * 0.8;
      } else {
        if (lastStage !== 'doors') { lastStage = 'doors'; signDraw('PLAYROOM'); sound.play('slab', { gain: 0.6 }); sound.play('bell', { gain: 0.5, rate: 1.5 }); sound.play('gate', { gain: 0.7 }); say('The Playroom', 'Jump, climb and slide without stopping: that is what makes Pip quicker than Benny', 'calm', 3.4); }
        const k = ease((t - L.ride) / L.open);
        for (const d of doors) d.position.z = START.pip.z + d.userData.s * (0.75 + 1.46 * k);
        const out = ease((t - L.ride - L.open * 0.6) / L.out);
        pos.set(L.x0 + 1.5 + (START.pip.x - L.x0 - 1.5) * out, EYE + Math.sin(out * Math.PI * 3) * 0.03, START.pip.z);
        if (out >= 1) { stage = 'game'; clock = 0; }
      }
      camY = pos.y;
      poseBenny(dt, false, false);
    } else if (stage === 'game') {
      const playing = tag.phase === 'play', hunting = tag.hunter === 'pip';
      // Doors close behind him once the game is on
      for (const d of doors) d.position.z = damp(d.position.z, START.pip.z + d.userData.s * 0.75, 3, dt);
      let caught = false;
      const n = Math.max(1, Math.ceil(dt / 0.0175)), h = dt / n;
      for (let i = 0; i < n; i++) {
        if (playing) {
          cmd.x = fx * go.y + right.x * go.x; cmd.z = fz * go.y + right.z * go.x; cmd.jump = jump && i === 0; cmd.slide = slide && i === 0;
          for (const e of stepBody(pip, cmd, solids, h)) heard(e, true);
          if (down > 0) { down -= h; stepBody(ben, zero, solids, h); } else for (const e of stepBody(ben, brain.think(ben, pip, hunting ? 'flee' : 'hunt', h), solids, h)) heard(e, false);
          caught ||= (hunting || down <= 0) && touching(hunting ? pip : ben, hunting ? ben : pip);
        } else { stepBody(pip, zero, solids, h); stepBody(ben, zero, solids, h); }
      }
      sparkle(dt, playing);
      const what = tag.update(dt, caught);
      if (what) happened(what);

      // His eyes: where his body is, a little bounce in the stride, lower in a slide
      const speed = Math.hypot(pip.vx, pip.vz), moving = pip.grounded && speed > 1.5 && playing;
      eye = damp(eye, pip.low ? EYE_LOW : EYE, 14, dt);
      if (moving) { bob += speed * dt * 1.15; if (Math.floor(bob / Math.PI) !== strideAt) { strideAt = Math.floor(bob / Math.PI); if (pip.slide <= 0) sound.play('step', { gain: 0.5 }); } }
      dip = damp(dip, 0, 9, dt); kick = damp(kick, (pip.slide > 0 ? 7 : 0) + (playing ? pip.flow * 9 : 0), 6, dt); flips = Math.max(0, flips - dt / 0.5);
      roll = damp(roll, playing ? -go.x * 0.018 * Math.min(1, speed / 6) : 0, 8, dt);
      camY = pip.climb || !pip.grounded ? pip.y + eye : damp(camY, pip.y + eye, 26, dt);
      pos.set(pip.x, camY + (moving ? Math.sin(bob * 2) * 0.03 : 0) - dip, pip.z);
      // Caught: he is turned to look at who did it
      if (tag.phase === 'point' && tag.last?.how === 'catch') { yaw = turnTo(yaw, Math.atan2(-(ben.x - pip.x), -(ben.z - pip.z)), 1 - Math.exp(-5 * dt)); pitch = damp(pitch, clamp(Math.atan2(ben.y + 1.5 - pos.y, Math.hypot(ben.x - pip.x, ben.z - pip.z)), -0.6, 0.9), 5, dt); }

      poseBenny(dt, playing, hunting);
      glass(dt, playing, hunting);
    }

    shake = damp(shake, 0, 6, dt);
    camera.position.copy(pos); if (shake > 0.01) { camera.position.x += Math.sin(time * 61) * shake * 0.05; camera.position.y += Math.sin(time * 53) * shake * 0.05; }
    // A somersault from the inside: the room tips and comes back. All the way round would make anybody ill
    camera.rotation.set(pitch - Math.sin(flips * Math.PI) * 0.3, yaw, roll);
    const fov = (camera.aspect < 1 ? 92 : 80) + kick;
    if (Math.abs(fov - camera.fov) > 0.05) { camera.fov = fov; camera.updateProjectionMatrix(); }
    sound.listen(camera.position, right);
    if (ticker.map) ticker.map.offset.x = (time * 0.012) % 1;
    pulse = 0.5 + 0.5 * Math.sin(time * 5); pads.material.color.setScalar(1.1 + pulse * 0.9);
  }
  function heard(e, mine) {
    const at = mine ? null : head.set(ben.x, ben.y + 1, ben.z), opt = mine ? { gain: 0.7 } : { gain: 0.9, at, reach: 14, rate: 0.8 };
    if (e === 'jump') sound.play('jump', opt);
    else if (e === 'land') { const b = mine ? pip : ben; if (b.fell > 5) { sound.play('land', opt); if (mine) dip = Math.min(0.22, b.fell * 0.012); } }
    else if (e === 'pad') { sound.play('burst', opt); if (mine) kick = 12; }
    else if (e === 'flip') { sound.play('unfurl', { ...opt, gain: 0.5, rate: 1.6 }); flips = 1; }
    else if (e === 'under') sound.play('notes', { gain: 0.35, rate: 1.5 });
    else if (e === 'slide') sound.play('scrape', { ...opt, rate: 1.5 });
    else if (e === 'climb') sound.play('heave', { ...opt, gain: opt.gain * 0.6 });
  }
  function poseBenny(dt, playing, hunting) {
    const speed = Math.hypot(ben.vx, ben.vz);
    if (playing && speed > 0.6) face = turnTo(face, Math.atan2(ben.vx, ben.vz), 1 - Math.exp(-12 * dt));
    else if (!playing || brain.idle) face = turnTo(face, Math.atan2(pip.x - ben.x, pip.z - ben.z), 1 - Math.exp(-6 * dt));
    crawl = damp(crawl, ben.low ? 1 : 0, 9, dt);
    // On hands and knees in the low places: laid forward from where he kneels
    rig.position.set(ben.x - Math.sin(face) * crawl * 0.8, ben.y + crawl * 0.1, ben.z - Math.cos(face) * crawl * 0.8);
    rig.rotation.set(crawl * 1.22, face, 0);
    let mode = 'run', k = 0;
    if (tag.phase === 'point' || tag.phase === 'over') { mode = mood; k = time - moodAt; }
    else if (down > 0) { mode = 'shock'; k = time - moodAt; }
    else if (hunting && brain.idle && speed < 0.5) mode = 'cheer'; // nobody near: he lets Pip know about it
    benny.lunge = playing && !hunting && down <= 0 && Math.hypot(pip.x - ben.x, pip.z - ben.z) < 3.2 ? 1 : 0;
    benny.update(dt, mode, mode === 'wonder' ? clamp(k / 2.4, 0, 1) : mode === 'dance' ? 0 : k, mode === 'run' ? speed * (ben.low ? 2 : 1) : 0, time);
    if (mode === 'run' && speed > 2 && ben.grounded && benny.tread !== tread) { tread = benny.tread; sound.play('step', { gain: 1.2, rate: 0.72, at: head.set(ben.x, ben.y, ben.z), reach: 13 }); }
  }
  // What is on the glass: the clock and the score, the words, where Benny is, and how close
  function glass(dt, playing, hunting) {
    const m = Math.ceil(tag.left), d = Math.hypot(ben.x - pip.x, ben.z - pip.z, ben.y - pip.y);
    show('tag-hud', tag.phase !== 'over');
    set('tag-clock', `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`);
    if (shown.sec !== m) { shown.sec = m; boardDraw(); if (playing && m <= 5 && m > 0) sound.play('heart', { gain: 0.9, rate: 1.4 }); }
    $('tag-clock').classList.toggle('late', playing && m <= 10);
    set('tag-pip', String(tag.score.pip)); set('tag-benny', String(tag.score.benny));
    set('tag-role', `${tag.hunter === 'benny' ? 'Benny is it · keep away' : 'You are it · tag Benny'} · level ${record.level}`);
    const flow = pip.flow.toFixed(2); if (shown.flow !== flow) { shown.flow = flow; $('tag-flow').style.setProperty('--full', flow); $('tag-flow').classList.toggle('fast', pip.flow > 0.6); }
    set('tag-sparks', '◆'.repeat(charge) + '◇'.repeat(FELL - charge));
    if ($('tag-role').dataset.it !== tag.hunter) $('tag-role').dataset.it = tag.hunter;
    if (tag.phase === 'ready') {
      const c = Math.ceil(tag.wait);
      say(c <= 3 ? String(c) : tag.hunter === 'benny' ? 'Benny is it' : 'You are it', tag.hunter === 'benny' ? `Round ${tag.round} · keep out of his hands for one minute` : `Round ${tag.round} · tag him before the minute is up`, c <= 3 ? 'count' : tag.hunter === 'benny' ? 'bad' : 'good');
      if (c <= 3 && shown.count !== c) { shown.count = c; sound.play('step', { gain: 1, rate: 1.6 }); }
    } else shown.count = 0;
    // The mark over Benny: over his head when he is in sight, at the edge of the glass, pointing, when he is not
    const mark = $('tag-mark'), w = innerWidth, h = innerHeight;
    head.set(ben.x, ben.y + (ben.low ? 1.3 : 2.75), ben.z).applyMatrix4(camera.matrixWorldInverse);
    const ahead = head.z < -0.3; let sx, sy, edge = true, ang = 0;
    if (ahead) { const f = 1 / Math.tan(camera.fov * Math.PI / 360), nx = head.x * f / camera.aspect / -head.z, ny = head.y * f / -head.z; if (Math.abs(nx) < 0.94 && Math.abs(ny) < 0.9) { edge = false; sx = (nx + 1) / 2 * w; sy = (1 - ny) / 2 * h; } }
    if (edge) { let ex = head.x, ey = ahead ? head.y : 0; const l = Math.hypot(ex, ey) || 1; ex /= l; ey /= l; if (!ahead && Math.abs(ex) < 0.2) ex = ex < 0 ? -1 : 1; const r = Math.min(w, h) * 0.38; sx = w / 2 + ex * r * (w > h ? 1.5 : 1); sy = h / 2 - ey * r; ang = Math.atan2(ex, ey); }
    show('tag-mark', tag.phase !== 'over');
    mark.style.transform = `translate(${sx.toFixed(1)}px, ${sy.toFixed(1)}px)`;
    mark.firstElementChild.style.transform = edge ? `rotate(${ang.toFixed(2)}rad)` : 'rotate(3.1416rad)';
    if (mark.dataset.it !== tag.hunter) mark.dataset.it = tag.hunter;
    set('tag-far', `${Math.round(d)} m`);
    // His breath on Pip's neck
    const near = playing && !hunting ? clamp(1 - (d - 2) / 7, 0, 1) : 0;
    flash = damp(flash, 0, 2.2, dt);
    $('tag-danger').style.opacity = Math.max(near * 0.85, flash).toFixed(2);
    if (near > 0.15 && time - (shown.beat || 0) > 0.95 - near * 0.55) { shown.beat = time; sound.play('heart', { gain: 0.5 + near * 0.5 }); }
  }

  return {
    get active() { return active; },
    // Whether the mouse should be his eyes right now
    get looking() { return active && stage !== 'load' && tag.phase !== 'over'; },
    enter, leave,
    update,
    render() {
      if (stage === 'load' || !built) return;
      const lite = shadowless();
      sun.castShadow = !lite; sun.shadow.needsUpdate = !lite;
      pipeline.render(scene, camera);
    },
    resize(aspect) { camera.aspect = aspect; camera.fov = aspect < 1 ? 92 : 80; camera.updateProjectionMatrix(); },
    // For the checks in the browser
    debug: { get sparks() { return sparks; }, get record() { return record; }, get charge() { return charge; }, get down() { return down; }, get tag() { return tag; }, get pip() { return pip; }, get ben() { return ben; }, get brain() { return brain; }, get stage() { return stage; }, scene, camera, look(y, p) { yaw = y; pitch = p; } },
  };
}
