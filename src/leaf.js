// Leaf shape and artwork, shared by Pip and the sprouts growing on the planet.
import * as THREE from 'three';
import { rng } from './sphere.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Leaf artwork: u runs stem to tip, v runs edge to edge. Returns the colour map
// and a matching height map so the veins catch the light.
const HEALTHY = {
  halves: [['#0f9a48', '#1fc857', '#4be56a'], ['#17b24f', '#35e062', '#8bf77f']],
  shade: 'rgba(6,110,52,.46)', side: '#b6ffa0', mid: '#cbffb0', rim: ['205,255,170', '190,255,160'],
};
const WITHERED = {
  halves: [['#5a3f33', '#8a6040', '#b07c48'], ['#6b4c3a', '#a3744a', '#cf9a5a']],
  shade: 'rgba(38,20,18,.6)', side: '#3a2320', mid: '#2c1a1a', rim: ['44,26,24', '70,42,32'],
};
const cache = new Map();
export function leafMaps(withered = false) {
  if (cache.has(withered)) return cache.get(withered);
  const look = withered ? WITHERED : HEALTHY;
  const W = 1024, H = 512;
  const make = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; return [c, c.getContext('2d')]; };
  const [colour, x] = make(), [relief, r] = make();
  const mid = H / 2;
  // Two-tone halves either side of the midrib, deepening towards the stem.
  for (const [k, [a, b, c]] of look.halves.entries()) {
    const top = k === 0;
    const g = x.createLinearGradient(0, 0, W, 0);
    g.addColorStop(0, a); g.addColorStop(0.45, b); g.addColorStop(1, c);
    x.fillStyle = g; x.fillRect(0, top ? 0 : mid, W, mid);
  }
  r.fillStyle = '#808080'; r.fillRect(0, 0, W, H);
  // A vein is a tapering curve from the midrib out to the edge.
  const vein = (ctx, x0, y0, cx, cy, x1, y1, w0, w1, style) => {
    ctx.fillStyle = style;
    const L = [], R = [];
    for (let i = 0; i <= 28; i++) {
      const t = i / 28, k = 1 - t;
      const px = k * k * x0 + 2 * k * t * cx + t * t * x1, py = k * k * y0 + 2 * k * t * cy + t * t * y1;
      const dx = 2 * k * (cx - x0) + 2 * t * (x1 - cx), dy = 2 * k * (cy - y0) + 2 * t * (y1 - cy);
      const l = Math.hypot(dx, dy) || 1, w = w0 * k + w1 * t;
      L.push([px - (dy / l) * w, py + (dx / l) * w]); R.unshift([px + (dy / l) * w, py - (dx / l) * w]);
    }
    ctx.beginPath(); [...L, ...R].forEach(([a, b], i) => (i ? ctx.lineTo(a, b) : ctx.moveTo(a, b))); ctx.fill();
  };
  for (let i = 0; i < 6; i++) {
    const at = 130 + i * 128, reach = 150 - i * 6;
    for (const s of [-1, 1]) {
      const o = s > 0 ? 34 : 0, x1 = at + reach + o, y1 = mid + s * (206 - i * 4);
      // Soft shade behind each vein makes the panels between them look puffy.
      x.filter = r.filter = 'blur(13px)';
      vein(x, at + o, mid, at + 55 + o, mid + s * 118, x1, y1, 24, 9, look.shade);
      vein(r, at + o, mid, at + 55 + o, mid + s * 118, x1, y1, 26, 12, '#3c3c3c');
      x.filter = r.filter = 'blur(1px)';
      vein(x, at + o, mid, at + 55 + o, mid + s * 118, x1, y1, 7, 1.5, look.side);
      vein(r, at + o, mid, at + 55 + o, mid + s * 118, x1, y1, 8, 3, '#a8a8a8');
    }
  }
  x.filter = r.filter = 'blur(12px)';
  vein(x, -20, mid, W / 2, mid, W - 30, mid, 34, 10, look.shade);
  vein(r, -20, mid, W / 2, mid, W - 30, mid, 38, 14, '#303030');
  x.filter = r.filter = 'blur(1px)';
  vein(x, -20, mid, W / 2, mid, W - 24, mid, 17, 3, look.mid);
  vein(r, -20, mid, W / 2, mid, W - 24, mid, 18, 5, '#d0d0d0');
  // Pale rim along both edges.
  x.filter = 'none';
  for (const [y0, y1] of [[0, 46], [H, H - 46]]) {
    const g = x.createLinearGradient(0, y0, 0, y1);
    g.addColorStop(0, `rgba(${look.rim[0]},.95)`); g.addColorStop(0.4, `rgba(${look.rim[1]},.6)`); g.addColorStop(1, `rgba(${look.rim[1]},0)`);
    x.fillStyle = g; x.fillRect(0, Math.min(y0, y1), W, 46);
  }
  if (withered) decay(x, W, H);
  const tex = (c) => { const t = new THREE.CanvasTexture(c); t.anisotropy = 16; return t; };
  const map = tex(colour);
  map.colorSpace = THREE.SRGBColorSpace;
  cache.set(withered, { map, bumpMap: tex(relief) });
  return cache.get(withered);
}

// Rot spots, then holes and ragged bites torn out of the edges.
function decay(x, W, H) {
  const rand = rng(31);
  const blob = (cx, cy, r) => {
    x.beginPath();
    for (let i = 0; i <= 14; i++) {
      const a = (i / 14) * 6.2832, k = i === 14 ? 0 : rand() * 0.5;
      x.lineTo(cx + Math.cos(a) * r * (0.75 + k), cy + Math.sin(a) * r * (0.6 + k));
    }
    x.fill();
  };
  x.filter = 'blur(6px)';
  for (let i = 0; i < 46; i++) {
    x.fillStyle = rand() < 0.65 ? 'rgba(40,22,20,.55)' : 'rgba(214,168,100,.4)';
    blob(rand() * W, rand() * H, 8 + rand() * 30);
  }
  x.filter = 'none';
  for (let i = 0; i < 9; i++) {
    const cx = 270 + rand() * 640, cy = H / 2 + (rand() < 0.5 ? -1 : 1) * (70 + rand() * 120), r = 12 + rand() * 24;
    x.fillStyle = '#0d0708'; blob(cx, cy, r * 1.5);
    x.globalCompositeOperation = 'destination-out'; x.fillStyle = '#000'; blob(cx, cy, r);
    x.globalCompositeOperation = 'source-over';
  }
  x.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 15; i++) {
    const at = 150 + rand() * 830, w = 14 + rand() * 34, deep = 36 + rand() * 80, top = rand() < 0.5;
    x.beginPath(); x.moveTo(at - w, top ? -2 : H + 2); x.lineTo(at + w, top ? -2 : H + 2);
    x.lineTo(at + (rand() - 0.5) * w, top ? deep : H - deep); x.fill();
  }
  x.globalCompositeOperation = 'source-over';
}

// A leaf growing along +X: full in the middle, crisp at the tip, folded along
// the midrib, with the tip curling up and back.
export function leafGeometry(len, width, U = 64, V = 48) {
  const pos = [], uv = [], idx = [];
  for (let i = 0; i <= U; i++) {
    const u = i / U;
    const w = width * Math.sin(Math.PI * u ** 0.86) ** 0.86 + 0.03 * (1 - u) ** 3;
    const y0 = Math.sin(u * Math.PI) * 0.06 * len + 0.13 * len * u ** 3;
    const z0 = 0.05 * len * Math.sin(u * Math.PI) - 0.16 * len * u ** 3;
    for (let j = 0; j <= V; j++) {
      const a = (j / V) * 6.28319, across = Math.cos(a);
      const thick = 0.026 * Math.min(1, w / 0.05) * Math.sin(a);
      pos.push(u * len, y0 + across * w, z0 + thick + Math.sqrt(across * across + 0.02) * w * 0.3);
      uv.push(u, (across + 1) / 2);
    }
  }
  for (let i = 0; i < U; i++) for (let j = 0; j < V; j++) {
    const a = i * (V + 1) + j, b = a + 1, c = a + V + 1;
    idx.push(a, b, c, b, c + 1, c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// Topmost point of a shape and the level direction it runs in there.
function highest(g) {
  const p = g.attributes.position, at = new THREE.Vector3(0, -Infinity, 0), v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) if (p.getY(i) > at.y) at.fromBufferAttribute(p, i);
  let along = new THREE.Vector3(1, 0, 0), best = 0;
  for (let i = 0; i < p.count; i++) { // neighbours that are nearly as high point along the ridge
    v.fromBufferAttribute(p, i).sub(at);
    const d = Math.hypot(v.x, v.z);
    if (d > 0.015 && d < 0.1 && -v.y < d * 0.35 && d > best) { best = d; along = new THREE.Vector3(v.x, 0, v.z).normalize(); }
  }
  return { at, along };
}

// A whole sprout: curved stem and a pair of leaves, about 1 unit tall.
export function sproutGeometry(rand, detail = 1) {
  const bend = () => (rand() - 0.5) * 0.16;
  const top = new THREE.Vector3(bend(), 0.56, bend());
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -0.08, 0), new THREE.Vector3(bend() * 0.6, 0.2, bend() * 0.6), top]);
  const rings = detail < 0 ? 3 : Math.round(6 + detail * 12), around = detail < 0 ? 5 : Math.round(6 + detail * 8);
  const stem = new THREE.TubeGeometry(curve, rings, 0.042, around);
  const p = stem.attributes.position, c = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { // flare at the root, slim towards the top
    const t = Math.floor(i / (around + 1)) / rings;
    curve.getPointAt(t, c);
    const k = 0.75 + 1.5 * (1 - t) ** 4 + 0.25 * t ** 6;
    p.setXYZ(i, c.x + (p.getX(i) - c.x) * k, p.getY(i), c.z + (p.getZ(i) - c.z) * k);
  }
  stem.computeVertexNormals();
  const uv = stem.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.3 + uv.getY(i) * 0.002, 0.3); // plain green patch of the artwork
  const parts = [stem];
  const U = detail < 0 ? 6 : Math.round(10 + detail * 26), V = detail < 0 ? 4 : Math.round(8 + detail * 16);
  for (const [len, width, lift, yaw] of [[0.62, 0.17, 0.52, 0], [0.5, 0.145, 0.34, Math.PI]]) {
    const g = leafGeometry(len, width, U, V);
    g.rotateX(-0.55); // tip the faces up a little so they catch the moon
    g.rotateZ(lift); g.rotateY(yaw + (rand() - 0.5) * 0.5);
    g.translate(top.x, top.y - 0.012, top.z);
    parts.push(g);
  }
  const sprout = mergeGeometries(parts);
  sprout.userData.perches = parts.slice(1).map(highest); // the top rim of each leaf
  return sprout;
}

// What is left of a sprout: crooked thorny stem, torn leaves hanging like claws.
export function witheredGeometry(rand, detail = 1) {
  const kink = (k) => (rand() - 0.5) * k;
  const lean = rand() * 6.28, lx = Math.cos(lean), lz = Math.sin(lean);
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -0.08, 0), new THREE.Vector3(lx * 0.07 + kink(0.06), 0.15, lz * 0.07 + kink(0.06)),
    new THREE.Vector3(-lx * 0.05, 0.34, -lz * 0.05), new THREE.Vector3(lx * 0.07, 0.52, lz * 0.07),
    new THREE.Vector3(lx * 0.2, 0.6, lz * 0.2), new THREE.Vector3(lx * 0.29, 0.54, lz * 0.29)]);
  const rings = detail < 0 ? 7 : Math.round(12 + detail * 20), around = detail < 0 ? 4 : Math.round(5 + detail * 4);
  const stem = new THREE.TubeGeometry(curve, rings, 0.03, around);
  const p = stem.attributes.position, c = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    const ring = Math.floor(i / (around + 1)), t = ring / rings;
    curve.getPointAt(t, c);
    const knot = 1 + 0.22 * Math.sin(ring * 1.9);
    const k = (0.65 + 2 * (1 - t) ** 4 + (1 - t) * 0.4) * knot;
    p.setXYZ(i, c.x + (p.getX(i) - c.x) * k, c.y + (p.getY(i) - c.y) * k, c.z + (p.getZ(i) - c.z) * k);
  }
  stem.computeVertexNormals();
  const parts = [stem];
  const up = new THREE.Vector3(0, 1, 0);
  for (let i = 0; detail >= 0 && i < 7; i++) { // thorns
    const t = 0.14 + i * 0.1, a = i * 2.4;
    const thorn = new THREE.ConeGeometry(0.013, 0.085, 5);
    const out = new THREE.Vector3(Math.cos(a), 0.45, Math.sin(a)).normalize();
    thorn.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, out));
    curve.getPointAt(t, c).addScaledVector(out, 0.05);
    thorn.translate(c.x, c.y, c.z);
    parts.push(thorn);
  }
  for (const g of parts) { const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.2, 0.36 + (uv.getY(i) % 1) * 0.01); }
  const U = detail < 0 ? 6 : Math.round(12 + detail * 22), V = detail < 0 ? 4 : Math.round(8 + detail * 12);
  const tip = curve.getPointAt(1);
  for (const [len, width, droop, yaw, at] of [[0.5, 0.13, -1.0, 0.35, tip], [0.42, 0.11, -0.75, 2.5, tip], [0.3, 0.085, -0.35, 4.3, curve.getPointAt(0.55)]]) {
    const g = leafGeometry(len, width, U, V);
    const q = g.attributes.position;
    for (let i = 0; i < q.count; i++) { // shrivel: curl the edges in and the tip under
      const u = q.getX(i) / len, v = q.getY(i);
      q.setXYZ(i, q.getX(i) * (1 - u * u * 0.18), v * (1 - 0.25 * u) - 0.13 * u ** 3 * len, q.getZ(i) + Math.sin(u * 13 + v * 22) * 0.014 + v * v * 2.2);
    }
    g.rotateX(-1.25 + kink(0.6)); g.rotateZ(droop + kink(0.25)); g.rotateY(yaw - lean + kink(0.5));
    g.translate(at.x, at.y, at.z);
    g.computeVertexNormals();
    parts.push(g);
  }
  const husk = mergeGeometries(parts);
  husk.userData.perches = [highest(stem)]; // where the stem arches over
  return husk;
}
