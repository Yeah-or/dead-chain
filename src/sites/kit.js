// The builder's toolbox for themed places. Everything is put down on a flat
// map (x right, y up, z ahead, metres) and bent on to the planet at the end,
// one mesh per material, so a whole place costs a handful of draw calls.
import * as THREE from 'three';
import { indexScenery } from '../index-scenery.js';
import { collectWalls, wallSpans } from '../occlusion.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { R, rng } from '../sphere.js';
import { uniforms, weathered, water, CUTOUT, VERT_HEAD, VERT_WP } from '../materials.js';
import { finishFor, mapSurface, slabAt, surfaceMap } from './finishes.js';
import { Site, area } from '../places.js';

export const V = (x, y, z = 0) => new THREE.Vector3(x, y, z);
export const SANS = '"Helvetica Neue", Helvetica, Arial, sans-serif', SERIF = 'Georgia, "Times New Roman", serif', SLIM = '"Barlow Condensed", "Arial Narrow", sans-serif', GOTHIC = '"Grenze Gotisch", serif';

// --- Materials shared by every place ----------------------------------------
const floorOf = (o) => weathered({ floor: true, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2, ...o });
const MATERIALS = {
  stone: (detailMap) => weathered({ detailMap, bump: 0.06, scale: 2.4, moss: 0.62, decay: 1 }),
  plaster: (detailMap) => weathered({ detailMap, bump: 0.03, scale: 1.1, moss: 0.4, roughness: 0.95, decay: 1 }),
  wood: (detailMap) => weathered({ detailMap, bump: 0.06, scale: 4.5, moss: 0.26, roughness: 0.86, decay: 0.9 }),
  iron: (detailMap) => weathered({ detailMap, bump: 0.015, scale: 5, moss: 0, roughness: 0.56, metalness: 0.5, decay: 0.5, rust: 0.7 }),
  railPink: () => weathered({ bump: 0.015, scale: 5, moss: 0, roughness: 0.48, metalness: 0.55, paint: '#ff8fc4' }), // graveyard railing: black iron until the planet is alive, then pink
  railBlue: () => weathered({ bump: 0.015, scale: 5, moss: 0, roughness: 0.48, metalness: 0.55, paint: '#63b4ff' }), // or blue
  plain: () => weathered({ bump: 0.008, scale: 1.3, moss: 0.12, roughness: 0.58, decay: 0.8 }),
  lume: () => weathered({ bump: 0.008, scale: 1.3, moss: 0, roughness: 0.46, glow: 0.16, decay: 0.45 }), // frosted glass with a light inside
  paint: () => weathered({ bump: 0.02, scale: 1.8, moss: 0.16, roughness: 0.6, worn: 0.85, decay: 0.8, rust: 0.45 }), // old paint, coming off, and what was under it rusting
  logo: () => weathered({ bump: 0.012, scale: 0.9, moss: 0, roughness: 0.42, worn: 1, glow: 0.42 }),
  leaf: () => weathered({ bump: 0, scale: 3, moss: 0, roughness: 0.8, glow: 0.1, side: THREE.DoubleSide }),
  floor: (detailMap) => floorOf({ detailMap, bump: 0.03, scale: 1.6, moss: 0.42, decay: 1 }),
  indoor: (detailMap) => weathered({ detailMap, bump: 0.008, scale: 1.3, moss: 0.08, roughness: 0.68, snow: -2, decay: 0.8 }), // under a roof: no snow settles on it
  cloth: (detailMap) => weathered({ detailMap, bump: 0.012, scale: 7, moss: 0, roughness: 0.96, snow: -2, decay: 0.7 }), // woven, and indoors
  skin: () => weathered({ bump: 0.006, scale: 6, moss: 0, roughness: 0.72, snow: -2 }),
  mats: (detailMap) => floorOf({ detailMap, bump: 0.02, scale: 1.6, moss: 0.06, snow: -2, decay: 0.8 }),
  sand: () => floorOf({ bump: 0.01, scale: 0.8, moss: 0.04, roughness: 1 }),
  glow: () => signal(null),
  water,
};
// Things that shine by themselves: lamps, and the pictures on screens
export function signal(map, { scroll = 0 } = {}) {
  const mat = new THREE.MeshBasicMaterial({ map, vertexColors: true, alphaToCoverage: true, side: map ? THREE.FrontSide : THREE.DoubleSide });
  mat.onBeforeCompile = (s) => {
    s.uniforms.uCut = uniforms.uCut; s.uniforms.uTime = uniforms.uTime;
    s.vertexShader = VERT_HEAD + s.vertexShader.replace('#include <begin_vertex>', VERT_WP);
    if (scroll) s.vertexShader = 'uniform float uTime;\n' + s.vertexShader.replace('#include <uv_vertex>', `#include <uv_vertex>\n vMapUv.x += fract(uTime * ${scroll.toFixed(4)});`);
    s.fragmentShader = 'uniform float uCut;\n' + VERT_HEAD + 'vec3 vViewPosition;\n' + s.fragmentShader
      .replace('void main() {', 'varying vec3 vVP;\nvoid main() { vViewPosition = vVP;')
      .replace('#include <color_fragment>', `#include <color_fragment>\n${CUTOUT}`);
    s.vertexShader = 'varying vec3 vVP;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n vVP = -mvPosition.xyz;');
  };
  mat.customProgramCacheKey = () => `signal-${!!map}-${scroll}`;
  return mat;
}
// Printed or painted pictures: they need light to be seen
const printed = (map) => {
  const mat = new THREE.MeshStandardMaterial({ map, vertexColors: true, roughness: 0.8, alphaToCoverage: true, alphaTest: 0.4, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: 0.16 });
  mat.onBeforeCompile = (s) => { s.uniforms.uCut = uniforms.uCut; s.fragmentShader = 'uniform float uCut;\n' + s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n' + CUTOUT); };
  mat.customProgramCacheKey = () => 'printed';
  return mat;
};
const made = {};
export function material(name, finish) {
  return made[name + (finish || '')] ||= MATERIALS[name](surfaceMap(finish));
}

// --- Pictures: one sheet per place ------------------------------------------
// A phone has a small screen and little memory, and the sheets are most of what the world weighs: there they are drawn at half
// the size each way, a quarter of the bytes. Nobody who draws on one knows; they draw in the measure they asked for
const SMALL = typeof matchMedia === 'function' && (matchMedia('(pointer: coarse)').matches || navigator.deviceMemory <= 4) ? 0.5 : 1;
class Sheet {
  constructor(w, h) { w = Math.round(w * SMALL); h = Math.round(h * SMALL); this.c = document.createElement('canvas'); this.c.width = w; this.c.height = h; this.x = this.c.getContext('2d'); this.px = this.py = this.row = 0; this.names = {}; }
  // A small notice is drawn at twice its asked size and a middling one at one and a half, so that its lettering is sharp from close up;
  // the great hoardings are big enough as they are. Whoever draws it never knows: it draws in the measure it asked for
  draw(name, w0, h0, fn) {
    const k = Math.min((w0 * h0 <= 1.1e5 ? 2 : w0 * h0 <= 2e5 ? 1.5 : 1) * SMALL, this.c.width / w0), w = Math.floor(w0 * k), h = Math.floor(h0 * k);
    if (this.px + w > this.c.width) { this.px = 0; this.py += this.row + 4; this.row = 0; }
    if (this.py + h > this.c.height) { // a longer sheet, with what is on it already
      const old = this.c; this.c = document.createElement('canvas'); this.c.width = old.width; this.c.height = Math.max(this.py + h, old.height + 256); this.x = this.c.getContext('2d'); this.x.drawImage(old, 0, 0); old.width = old.height = 0; // give the old one back at once: a phone counts every canvas alive against a small allowance
    }
    const x = this.x, X = this.px, Y = this.py;
    x.save(); x.beginPath(); x.rect(X, Y, w, h); x.clip(); x.translate(X, Y);
    x.scale(w / w0, h / h0); x.textBaseline = 'alphabetic'; x.textAlign = 'left'; fn(x, w0, h0); x.restore();
    this.px += w + 4; this.row = Math.max(this.row, h);
    const W = this.c.width; // up and down in pixels until the sheet is done
    return (this.names[name] = { u0: (X + 1) / W, u1: (X + w - 1) / W, v0: -(Y + h - 1), v1: -(Y + 1) });
  }
  texture() { const t = new THREE.CanvasTexture(this.c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = SMALL < 1 ? 4 : 16; return t; }
}

// --- Geometry helpers ------------------------------------------------------
const M = new THREE.Matrix4(), E = new THREE.Euler(), Qt = new THREE.Quaternion(), C = new THREE.Color();
export const turned = (g, { x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1 } = {}) =>
  g.applyMatrix4(M.compose(V(x, y, z), Qt.setFromEuler(E.set(rx, ry, rz, 'YXZ')), Array.isArray(s) ? V(...s) : V(s, s, s)));
// color: css colour, or (x, y, z, Color) => void. bright: for things that shine
export function dye(g, color, bright = 1) {
  if (g.index) g = g.toNonIndexed();
  const p = g.attributes.position, a = new Float32Array(p.count * 3);
  C.set(typeof color === 'function' ? '#fff' : color).multiplyScalar(bright);
  for (let i = 0; i < p.count; i++) { if (typeof color === 'function') { color(p.getX(i), p.getY(i), p.getZ(i), C); if (bright !== 1) C.multiplyScalar(bright); } C.toArray(a, i * 3); }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return g;
}
export const slabOf = (shape, depth, { bevel = 0.06, curve = 12 } = {}) => new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: curve }).translate(0, 0, -depth / 2);
export const pipe = (pts, r, seg = 24, sides = 8, smooth = true) => {
  const v = pts.map((p) => (p.isVector3 ? p : V(...p)));
  if (smooth) return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(v), seg, r, sides);
  const path = new THREE.CurvePath(); for (let i = 1; i < v.length; i++) path.add(new THREE.LineCurve3(v[i - 1], v[i]));
  return new THREE.TubeGeometry(path, seg, r, sides);
};

const FLAT = ['floor', 'sand', 'rug'];
const base = (y) => (y > 0.6 ? y : y < 0 ? y - 0.5 : -0.5); // how far down a solid reaches

// --- The builder ------------------------------------------------------------
export class Build {
  constructor(location, api, { turn = 0, sheet = [1024, 1024] } = {}) {
    this.site = new Site(location, turn); this.api = api; this.parts = {}; this.sheet = new Sheet(sheet[0] * (location.id === 'times-square' ? 2 : 1), sheet[1]); // the square has the most to show: a wider sheet, so that it does not grow taller than a graphics card will take
    this.rand = rng([...location.id].reduce((a, c) => a * 31 + c.charCodeAt(0), 7));
  }
  r(a = 1, b = 0) { return b + (a - b) * this.rand(); }
  pick(list) { return list[Math.floor(this.rand() * list.length)]; }
  // Any geometry, already where it belongs
  put(mat, g, color = '#fff', bright = 1) {
    const spans = wallSpans(g);
    g = dye(g, color, bright);
    if (spans?.length) g.userData.wallSpans = spans;
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'color', ...(mat === 'lit' || mat === 'print' || mat === 'tape' || mat === 'board' || mat === 'rug' ? ['uv'] : [])].includes(k)) g.deleteAttribute(k);
    (this.parts[mat] ||= []).push(g);
    return this;
  }
  at(mat, g, color, t, bright) { return this.put(mat, turned(g, t), color, bright); }
  // A box standing on y. Solid ones stop everybody, and can be stood on.
  box(x, z, w, d, h, { y = 0, mat = 'stone', color = '#8a919c', ry = 0, rx = 0, rz = 0, soft = 0.05, solid = true, bright = 1 } = {}) {
    const big = Math.max(w, d) > 6, n = (v) => Math.max(1, Math.ceil(v / 4));
    const g = soft && !big && Math.min(w, d, h) > soft * 2.2 ? new RoundedBoxGeometry(w, h, d, 1, soft) : new THREE.BoxGeometry(w, h, d, n(w), 1, n(d));
    const sunk = y === 0 ? 0.12 : 0; // rooted in the ground
    if (sunk) { g.scale(1, (h + sunk) / h, 1); }
    this.at(mat, g, color, { x, y: y + h / 2 - sunk / 2, z, ry, rx, rz }, bright);
    if (solid) this.site.solid(x, z, w, d, y + h, { ry, y0: base(y) });
    return this;
  }
  drum(x, z, r, h, { y = 0, top = r, mat = 'stone', color = '#8a919c', sides = 20, solid = true, bright = 1 } = {}) {
    this.at(mat, new THREE.CylinderGeometry(top, r, h + (y ? 0 : 0.12), sides), color, { x, y: y + h / 2 - (y ? 0 : 0.06), z }, bright);
    if (solid) this.site.drum(x, z, Math.max(r, top), y + h, base(y));
    return this;
  }
  // Steps along z (turned by ry), climbing away from x, z. Walked as a slope
  // when low enough to walk, so nobody stumbles.
  stairs(x, z, w, n, rise, run, { y = 0, ry = 0, color = '#8a919c', mat = 'stone', full = true } = {}) {
    const s = Math.sin(ry), c = Math.cos(ry), len = n * run;
    for (let i = 0; i < n; i++) {
      const k = (i + 0.5) * run, h = full ? y + (i + 1) * rise : rise;
      this.box(x + s * k, z + c * k, w, run + 0.02, h, { y: full ? 0 : y + i * rise, ry, color, mat, solid: false, soft: 0.03 });
    }
    this.site.solid(x + s * len / 2, z + c * len / 2, w, len, y + n * rise / 2 + rise * 0.4, { ry, slope: rise / run, y0: -0.5 });
    return this;
  }
  // Paving: loose slabs, a few of them gone
  pave(x, z, w, d, { tile = 1.4, color = ['#5c6068', '#666b74', '#555960'], miss = 0.05, gap = 0.03, ry = 0, round = false, mat = 'floor', lift = 0.035, ragged = 0.35 } = {}) {
    const nx = Math.max(1, Math.round(w / tile)), nz = Math.max(1, Math.round(d / tile)), tx = w / nx, tz = d / nz, pos = [], col = [], slabs = [], c = Math.cos(ry), s = Math.sin(ry), k = new THREE.Color();
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const cx = (i + 0.5 - nx / 2) * tx, cz = (j + 0.5 - nz / 2) * tz, edge = i === 0 || j === 0 || i === nx - 1 || j === nz - 1;
      const roll = this.rand(), roll2 = this.rand(), tint = this.rand();
      if (round && Math.hypot(cx / (w / 2), cz / (d / 2)) > 1 - 0.1 * roll) continue;
      if (roll < miss || (edge && roll2 < ragged) || (lift > 0 && (this.site.wells.some((o) => Math.abs(x + cx - o.x) < o.hw + tx / 2 - 0.05 && Math.abs(z + cz - o.z) < o.hd + tz / 2 - 0.05) || this.site.pools.some((o) => Math.hypot(x + cx - o.x, z + cz - o.z) < o.r + 0.5 + tx / 2)))) continue;
      slabs.push(slabAt(this.site.id, roll2, gap));
      k.set(this.pick(color)).multiplyScalar(0.86 + 0.28 * tint);
      const a = tx / 2 - gap, b = tz / 2 - gap, lean = gap ? (this.rand() - 0.5) * 0.02 : 0, up = lift + (gap ? this.rand() * 0.015 : 0);
      const p = [[-a, -b], [-a, b], [a, b], [a, -b]].map(([px, pz]) => { const X = cx + px, Z = cz + pz; return [x + X * c + Z * s, up + lean * Math.sign(px), z - X * s + Z * c]; });
      for (const q of [0, 1, 2, 0, 2, 3]) { pos.push(...p[q]); col.push(k.r, k.g, k.b); }
    }
    const g = new THREE.BufferGeometry();
    g.userData.slabs = slabs;
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals();
    (this.parts[mat] ||= []).push(g);
    if (lift > 0) this.site.paves.push(area(x, z, w - tile * 0.5, d - tile * 0.5, ry, round ? Math.min(w, d) / 2 - tile * 0.4 : 0));
    return this;
  }
  // Flat paint on the ground
  mark(x, z, w, d, color, { ry = 0, lift = 0.055, mat = 'floor' } = {}) { return this.at(mat, new THREE.PlaneGeometry(w, d, Math.ceil(w / 4), Math.ceil(d / 4)).rotateX(-Math.PI / 2), color, { x, y: lift, z, ry }); }

  art(name, w, h, fn) { this.sheet.draw(name, w, h, fn); return this; }
  // Hang a picture. It faces +z before it is turned. lit: 0 for print, otherwise how bright
  hang(name, x, y, z, w, h, { ry = 0, rx = 0, rz = 0, lit = 1.1, curve = 0, back = null, depth = 0.12, tint = '#fff' } = {}) {
    const u = this.sheet.names[name];
    const g = new THREE.PlaneGeometry(w, h, curve ? 24 : Math.ceil(w / 4), 1), uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, u.u0 + (u.u1 - u.u0) * uv.getX(i), u.v0 + (u.v1 - u.v0) * uv.getY(i));
    if (curve) { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = p.getX(i) / curve; p.setXYZ(i, Math.sin(a) * curve, p.getY(i), (Math.cos(a) - 1) * curve); } g.computeVertexNormals(); }
    if (back) this.at(back.mat || 'iron', new THREE.BoxGeometry(w + 0.16, h + 0.16, depth).translate(0, 0, -depth / 2 - 0.012), back.color || '#15171c', { x, y, z, ry, rx, rz });
    return this.at(lit ? 'lit' : 'print', g, tint, { x, y, z, ry, rx, rz }, lit || 1);
  }
  // A picture on the ground
  ground(name, x, z, w, d, { ry = 0, lift = 0.05 } = {}) {
    const u = this.sheet.names[name], g = new THREE.PlaneGeometry(w, d, Math.ceil(w / 3), Math.ceil(d / 3)), uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, u.u0 + (u.u1 - u.u0) * uv.getX(i), u.v0 + (u.v1 - u.v0) * uv.getY(i));
    this.site.paves.push(area(x, z, w, d, ry));
    return this.at('rug', g.rotateX(-Math.PI / 2).rotateY(Math.PI), '#fff', { x, y: lift, z, ry });
  }
  // Live strips and boards, see live.js. The tape is 64 times as long as it is high
  tape(x, y, z, w, h, { ry = 0, rx = 0, curve = 0, bright = 1.5 } = {}) {
    const g = new THREE.PlaneGeometry(w, h, Math.max(1, Math.ceil(w / (curve ? 0.6 : 4))), 1), uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setX(i, (uv.getX(i) * w) / (h * 64));
    if (curve) { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = p.getX(i) / curve; p.setXYZ(i, Math.sin(a) * curve, p.getY(i), Math.cos(a) * curve); } g.computeVertexNormals(); }
    return this.at('tape', g, '#fff', { x, y, z, ry, rx }, bright);
  }
  board(x, y, z, w, h, { ry = 0, rx = 0, bright = 1.1 } = {}) {
    this.at('iron', new THREE.BoxGeometry(w + 0.2, h + 0.2, 0.14).translate(0, 0, -0.09), '#14161b', { x, y, z, ry, rx });
    return this.at('board', new THREE.PlaneGeometry(w, h), '#fff', { x, y, z, ry, rx }, bright);
  }
  lamp(x, y, z, color = '#ffb35c', power = 40) { this.site.lamps.push({ x, y, z, color: new THREE.Color(color), power }); return this; }
  // Real trees, lanterns and rocks from the graveyard
  tree(x, z, s = 1) { this.api.growTree(this.site.at(x, z), s); this.site.paves.push(area(x, z, 0.5, 0.5)); return this; }
  lantern(x, z, a = 0) { this.api.lantern(this.site.at(x, z), this.site.facing(x, z, a)); return this; }
  rock(x, z, s = 1) { this.api.rock(this.site.at(x, z), s); if (s > 0.8) this.site.drum(x, z, 0.5 * s, 0.5 * s); return this; }

  // Bend everything on to the planet
  finish(scene, live) {
    const { site } = this, walls = [], group = new THREE.Group(), q = new THREE.Quaternion(), p = V(0, 0, 0), n = V(0, 0, 0), d = V(0, 0, 0), w = V(0, 0, 0);
    if (Object.keys(this.sheet.names).length) { const t = this.sheet.texture(), H = this.sheet.c.height; for (const n of ['lit', 'print', 'rug']) for (const g of this.parts[n] || []) { const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, 1 + uv.getY(i) / H); } this.mats = { lit: signal(t), print: printed(t), rug: floorOf({ map: t, bump: 0.01, scale: 0.8, moss: 0.04, roughness: 1 }) }; }
    // What can be seen from above can be stood on: every level face of the place goes into a map of heights, two storeys of it,
    // so that nothing he lands on lets him through just because nobody remembered to make it solid
    const CELL = 0.4, half = Math.ceil(((site.halfSide ?? site.radius) + 3) / CELL) * CELL, M = Math.round((half * 2) / CELL), lo = new Float32Array(M * M), hi = new Float32Array(M * M);
    const level = (g) => {
      const P = g.attributes.position, ix = g.index, count = ix ? ix.count : P.count;
      for (let i = 0; i < count; i += 3) {
        const a = ix ? ix.getX(i) : i, b = ix ? ix.getX(i + 1) : i + 1, c = ix ? ix.getX(i + 2) : i + 2;
        const ax = P.getX(a), ay = P.getY(a), az = P.getZ(a), bx = P.getX(b), by = P.getY(b), bz = P.getZ(b), cx = P.getX(c), cy = P.getY(c), cz = P.getZ(c);
        if (Math.max(ay, by, cy) < 0.3) continue;
        const ux = bx - ax, uy = by - ay, uz = bz - az, vx = cx - ax, vy = cy - ay, vz = cz - az, nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, len = Math.hypot(nx, ny, nz);
        if (len < 1e-7 || ny / len < 0.78) continue;
        const den = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz); if (Math.abs(den) < 1e-9) continue;
        const x0 = Math.max(0, Math.floor((Math.min(ax, bx, cx) + half) / CELL)), x1 = Math.min(M - 1, Math.floor((Math.max(ax, bx, cx) + half) / CELL)), z0 = Math.max(0, Math.floor((Math.min(az, bz, cz) + half) / CELL)), z1 = Math.min(M - 1, Math.floor((Math.max(az, bz, cz) + half) / CELL));
        for (let zi = z0; zi <= z1; zi++) for (let xi = x0; xi <= x1; xi++) {
          const X = (xi + 0.5) * CELL - half, Z = (zi + 0.5) * CELL - half, w0 = ((bz - cz) * (X - cx) + (cx - bx) * (Z - cz)) / den, w1 = ((cz - az) * (X - cx) + (ax - cx) * (Z - cz)) / den, w2 = 1 - w0 - w1;
          if (w0 < 0 || w1 < 0 || w2 < 0) continue;
          const y = w0 * ay + w1 * by + w2 * cy, k = zi * M + xi; if (y > hi[k]) hi[k] = y; if (y <= 2.6 && y > lo[k]) lo[k] = y;
        }
      }
    };
    for (const [name, list] of Object.entries(this.parts)) if (!['glow', 'water', 'floor', 'tape', 'rug', 'leaf', 'cloth', 'sand'].includes(name)) for (const g of list) level(g);
    site.field = { cell: CELL, half, n: M, lo, hi };
    for (const [name, list] of Object.entries(this.parts)) {
      const g = mergeGeometries(list, false), P = g.attributes.position, N = g.attributes.normal;
      // The finished normals are unit vectors. Normalised 16-bit values keep
      // their direction to 0.002 degrees and pay for the packed surface UVs.
      const normals = new THREE.BufferAttribute(new Int16Array(P.count * 3), 3, true);
      const finish = finishFor(name, site.id);
      if (finish) mapSurface(g, list, finish, site);
      for (let i = 0; i < P.count; i++) {
        p.fromBufferAttribute(P, i); n.fromBufferAttribute(N, i);
        site.at(p.x, p.z, d); q.setFromUnitVectors(site.dir, d);
        w.copy(d).multiplyScalar(R + p.y + (this.base || 0)); P.setXYZ(i, w.x, w.y, w.z);
        w.copy(site.right).multiplyScalar(n.x).addScaledVector(site.dir, n.y).addScaledVector(site.forward, n.z).applyQuaternion(q);
        normals.setXYZ(i, w.x, w.y, w.z);
      }
      g.setAttribute('normal', normals);
      const shines = ['lit', 'glow', 'tape', 'board', 'water'].includes(name);
      const mesh = new THREE.Mesh(g, this.mats?.[name] || live[name] || material(name, finish));
      mesh.castShadow = !shines && !FLAT.includes(name); mesh.receiveShadow = !shines;
      // Only immutable, opaque builder materials. In particular exclude live
      // screens, the greenhouse canopy, punched paving and anything with alpha.
      if (mesh.castShadow && name !== 'leaf' && name !== 'mats' && !this.mats?.[name] &&
          !live[name] && !mesh.material.transparent && !mesh.material.alphaTest && !mesh.material.map) {
        mesh.userData.staticMoon = true;
        collectWalls(walls, mesh, list);
      }
      // The greenhouse, marquee and activity lights still attach per-corner
      // indices or attributes after finish(). Keep their source order intact.
      if (name !== 'leaf' && name !== 'lit' && name !== 'glow') indexScenery(g);
      if (FLAT.includes(name)) mesh.renderOrder = 0.5;
      mesh.matrixAutoUpdate = false; g.computeBoundingSphere();
      group.add(mesh);
    }
    for (const l of site.lamps) this.api.lanterns.push({ p: site.at(l.x, l.z).multiplyScalar(R + l.y + (this.base || 0)), color: l.color, power: l.power, still: true });
    this.parts = null; this.sheet = null;
    scene.add(group);
    const gates = site.gates.map((g) => { const n = site.facing(g.x, g.z, g.ry), p = site.at(g.x, g.z); return { p, n, side: new THREE.Vector3().crossVectors(p, n), w: g.w, h: g.h }; });
    return { site, gates, group, walls, center: site.dir, reach: Math.cos((92 + site.radius) / R), near: Math.cos((78 + site.radius) / R) };
  }
}

// --- Things that turn up in more than one place -----------------------------
const RED = '#c22a17', SOOT = '#1d1a1c';
// A red gate. w: between the posts
export function torii(b, x, z, { w = 4.4, h = 5, ry = 0, tilt = 0, broken = false, solid = true } = {}) {
  const s = Math.sin(ry), c = Math.cos(ry), k = h / 5, side = (a, y, g, color, mat = 'paint') => { turned(g, { x: a, y, rz: 0 }); turned(g, { x, z, ry, rz: tilt }); b.put(mat, g, color); };
  for (const a of [-1, 1]) {
    const px = a * w / 2;
    side(px, h * 0.46, new THREE.CylinderGeometry(0.22 * k, 0.28 * k, h * 0.96, 16).rotateZ(a * 0.03), RED);
    side(px, 0.24 * k, new THREE.CylinderGeometry(0.34 * k, 0.4 * k, 0.6 * k, 16), SOOT, 'stone');
    if (solid) b.site.drum(x + px * c, z - px * s, 0.34 * k, h);
  }
  const beam = (len, y, th, dp, lift, color) => { // curls up at the ends
    const n = 14, g = new THREE.BoxGeometry(len, th, dp, n, 1, 1), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const t = p.getX(i) / (len / 2); p.setY(i, p.getY(i) + lift * Math.abs(t) ** 2.6); p.setX(i, p.getX(i) + Math.sign(p.getX(i)) * Math.max(0, p.getY(i)) * 0.25 * (Math.abs(t) > 0.99 ? 1 : 0)); }
    g.computeVertexNormals(); if (broken && y > h * 0.9) { g.translate(len * 0.06, -0.12 * k, 0); g.rotateZ(-0.05); } side(0, y, g, color);
  };
  beam(w + 2.5 * k, h * 1.0, 0.3 * k, 0.44 * k, 0.42 * k, RED);
  beam(w + 3.1 * k, h * 1.0 + 0.27 * k, 0.26 * k, 0.6 * k, 0.5 * k, SOOT);
  beam(w + 1.5 * k, h * 0.76, 0.34 * k, 0.26 * k, 0, RED);
  b.site.gates.push({ x, z, ry, w, h });
  if (solid) b.site.solid(x, z, w + 2 * k, 0.75, h + 0.4 * k, { ry, y0: h * 0.9 }); // wide enough to run along
  side(0, h * 0.88, new THREE.BoxGeometry(0.46 * k, h * 0.2, 0.2 * k), RED);
  return b;
}
// A tower to climb and leap from: ledges wind round a pillar, each one a jump
// above the last, up to a deck. h: how high the deck is
export function tower(b, x, z, { h = 11, w = 2.2, mat = 'stone', color = '#565c68', trim = '#fbbf12', turn = 0, lamp = true } = {}) {
  b.box(x, z, w, w, h, { mat, color });
  const n = Math.ceil(h / 1.6), rise = h / n, out = w / 2 + 0.78;
  for (let i = 1; i < n; i++) {
    const a = turn + i * Math.PI / 2, lx = x + Math.sin(a) * out, lz = z + Math.cos(a) * out, y = i * rise;
    b.box(lx, lz, 1.75, 1.75, 0.3, { y: y - 0.3, mat: 'iron', color: '#23272f', ry: a, soft: 0 });
    b.at('glow', new THREE.BoxGeometry(1.79, 0.06, 1.79), trim, { x: lx, y: y - 0.03, z: lz, ry: a }, 0.9);
    b.at('iron', new THREE.BoxGeometry(0.12, 0.12, out), '#23272f', { x: x + Math.sin(a) * out / 2, y: y - 0.36, z: z + Math.cos(a) * out / 2, ry: a });
  }
  b.box(x, z, w + 0.9, w + 0.9, 0.34, { y: h, mat: 'iron', color: '#23272f', soft: 0 });
  b.at('glow', new THREE.BoxGeometry(w + 0.96, 0.07, w + 0.96), trim, { x, y: h + 0.3, z }, 1.1);
  for (let i = 0; i < Math.floor(h / 2.6); i++) b.at('glow', new THREE.BoxGeometry(w + 0.04, 0.05, w + 0.04), trim, { x, y: 1.3 + i * 2.6, z }, 0.5);
  if (lamp) b.lamp(x, h + 2.8, z, trim, 20);
  return b;
}
// Something low to go over without stopping
export function hurdle(b, x, z, { w = 2.6, h = 1, ry = 0, color = '#2a2e36', trim = '#fbbf12' } = {}) {
  b.box(x, z, w, 0.42, h, { ry, mat: 'iron', color, soft: 0.04 });
  b.at('glow', new THREE.BoxGeometry(w * 0.86, 0.07, 0.46), trim, { x, y: h * 0.72, z, ry }, 0.9);
  return b;
}
// One candle of a chart, big enough to stand on
export function candle(b, x, z, { h = 1, y = 0, w = 1.5, up = true, wick = 0.5, solid = true, ry = 0, glow = 0.9 } = {}) {
  const color = up ? '#1fd68a' : '#ff4a56';
  b.box(x, z, w, w, h, { y, ry, mat: 'lume', color: up ? '#128a5c' : '#a52834', solid });
  for (const e of [[y + 0.05, 0.05], [y + h - 0.05, 0.05]]) b.at('glow', new THREE.BoxGeometry(w + 0.03, e[1], w + 0.03), color, { x, y: e[0], z, ry }, glow * 1.5);
  for (const [a, c] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const ox = a * w / 2 * 0.985, oz = c * w / 2 * 0.985; b.at('glow', new THREE.BoxGeometry(0.06, h, 0.06), color, { x: x + ox * Math.cos(ry) + oz * Math.sin(ry), y: y + h / 2, z: z - ox * Math.sin(ry) + oz * Math.cos(ry) }, glow); }
  // The wicks stand exactly on its middle, above and below
  const line = (from, to) => b.at('glow', new THREE.CylinderGeometry(0.045, 0.045, to - from, 10), color, { x, y: (from + to) / 2, z }, glow);
  if (wick > 0) { line(y + h, y + h + wick); if (y > 0.3) line(y - Math.min(wick, y), y); }
  return b;
}
// A round paper lantern
export function paperLantern(b, x, y, z, s = 1, color = '#ff3b22') {
  b.at('glow', new THREE.SphereGeometry(0.28 * s, 14, 10).scale(1, 1.15, 1), (px, py, pz, c) => c.set(color).multiplyScalar(0.9 + 0.5 * Math.cos((py - y) * 3.4 / s)), { x, y, z }, 1.2);
  for (const k of [-1, 1]) b.at('wood', new THREE.CylinderGeometry(0.13 * s, 0.13 * s, 0.07 * s, 10), '#15100f', { x, y: y + k * 0.31 * s, z });
}
export function stoneLantern(b, x, z, s = 1) {
  const C = '#848a8c', n = (r0, r1, h, y, k = 6) => b.at('stone', new THREE.CylinderGeometry(r1 * s, r0 * s, h * s, k), C, { x, y: y * s, z });
  n(0.46, 0.4, 0.22, 0.1); n(0.15, 0.13, 0.95, 0.65, 10); n(0.2, 0.38, 0.18, 1.2); n(0.62, 0.12, 0.34, 1.86); n(0.1, 0.02, 0.26, 2.14, 8);
  for (let i = 0; i < 4; i++) b.at('stone', new THREE.BoxGeometry(0.1 * s, 0.42 * s, 0.1 * s), C, { x: x + Math.cos(i * 1.571 + 0.785) * 0.27 * s, y: 1.48 * s, z: z + Math.sin(i * 1.571 + 0.785) * 0.27 * s });
  b.at('glow', new THREE.BoxGeometry(0.26 * s, 0.34 * s, 0.26 * s), '#ffb35c', { x, y: 1.48 * s, z }, 2.2);
  b.lamp(x, 1.5 * s, z, '#ffb057', 22); b.site.drum(x, z, 0.42 * s, 2.1 * s);
}
// A signpost: [text, angle on the map] for every arm
export const label = (text, color = '#f2ead6', back = '#4a3122') => (x, w, h) => {
  x.fillStyle = back; x.fillRect(0, 0, w, h); x.strokeStyle = 'rgba(0,0,0,.25)'; for (let i = 0; i < 9; i++) { x.beginPath(); x.moveTo(0, h * (i / 9)); x.bezierCurveTo(w * 0.3, h * (i / 9) + 5, w * 0.6, h * (i / 9) - 5, w, h * (i / 9) + 2); x.stroke(); }
  fit(x, text, w / 2, h * 0.7, w * 0.88, h * 0.62, `700 %px ${SLIM}`, color, 'center');
};
// Text no wider than `max`
export function fit(x, text, px, py, max, size, font, color, align = 'left') {
  x.font = font.replace('%', size); const w = x.measureText(text).width; if (w > max) { size *= max / w; x.font = font.replace('%', size); }
  x.textAlign = align; if (color) x.fillStyle = color; x.fillText(text, px, py); return size;
}
// Draws something and puts the middle of what came out exactly at cx, cy, however
// the letters and marks in it are shaped. draw gets a canvas w by h to fill.
export function middle(x, cx, cy, w, h, draw) {
  const c = document.createElement('canvas'); c.width = Math.ceil(w); c.height = Math.ceil(h);
  const g = c.getContext('2d', { willReadFrequently: true }); g.textBaseline = 'alphabetic'; draw(g, c.width, c.height);
  const d = g.getImageData(0, 0, c.width, c.height).data; let l = c.width, r = 0, t = c.height, b = 0;
  for (let j = 0, i = 3; j < c.height; j++) for (let k = 0; k < c.width; k++, i += 4) if (d[i] > 40) { if (k < l) l = k; if (k > r) r = k; if (j < t) t = j; if (j > b) b = j; }
  if (r >= l) x.drawImage(c, Math.round(cx - (l + r + 1) / 2), Math.round(cy - (t + b + 1) / 2));
}
// A candle chart
export function chart(x, X, Y, W, H, rand, { n = 26, grid = true, back = '#0b0e14', start = 0.5 } = {}) {
  x.fillStyle = back; x.fillRect(X, Y, W, H);
  if (grid) { x.strokeStyle = 'rgba(140,160,200,.13)'; x.lineWidth = 1; for (let i = 1; i < 5; i++) { x.beginPath(); x.moveTo(X, Y + (H * i) / 5); x.lineTo(X + W, Y + (H * i) / 5); x.stroke(); } }
  // Up, with a breather now and then: nothing on this planet's screens goes down for long
  const from = Math.min(start, 0.3), path = (t) => from + (0.9 - from) * t ** 1.5; let v = from; const pts = [], s = W / n;
  for (let i = 0; i < n; i++) { const o = v; v = Math.min(0.95, Math.max(0.05, path((i + 1) / n) + (rand() - 0.5) * 0.09)); const hi = Math.min(1, Math.max(o, v) + rand() * 0.04), lo = Math.max(0, Math.min(o, v) - rand() * 0.04); pts.push(v); x.fillStyle = v >= o ? '#2fe596' : '#148a5c'; const y = (k) => Y + H * (1 - k); x.fillRect(X + (i + 0.45) * s, y(hi), Math.max(1, s * 0.1), y(lo) - y(hi)); x.fillRect(X + (i + 0.15) * s, y(Math.max(o, v)), s * 0.7, Math.max(2, Math.abs(y(o) - y(v)))); }
  return pts;
}
