// Leaf shape and artwork, shared by Pip and the sprouts growing on the planet.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Leaf artwork: u runs stem to tip, v runs edge to edge. Returns the colour map
// and a matching height map so the veins catch the light.
let maps;
export function leafMaps() {
  if (maps) return maps;
  const W = 1024, H = 512;
  const make = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; return [c, c.getContext('2d')]; };
  const [colour, x] = make(), [relief, r] = make();
  const mid = H / 2;
  // Two-tone halves either side of the midrib, deepening towards the stem.
  for (const [top, a, b, c] of [[true, '#0f9a48', '#1fc857', '#4be56a'], [false, '#17b24f', '#35e062', '#8bf77f']]) {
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
      vein(x, at + o, mid, at + 55 + o, mid + s * 118, x1, y1, 24, 9, 'rgba(6,110,52,.42)');
      vein(r, at + o, mid, at + 55 + o, mid + s * 118, x1, y1, 26, 12, '#3c3c3c');
      x.filter = r.filter = 'blur(1px)';
      vein(x, at + o, mid, at + 55 + o, mid + s * 118, x1, y1, 7, 1.5, '#b6ffa0');
      vein(r, at + o, mid, at + 55 + o, mid + s * 118, x1, y1, 8, 3, '#a8a8a8');
    }
  }
  x.filter = r.filter = 'blur(12px)';
  vein(x, -20, mid, W / 2, mid, W - 30, mid, 34, 10, 'rgba(6,110,52,.5)');
  vein(r, -20, mid, W / 2, mid, W - 30, mid, 38, 14, '#303030');
  x.filter = r.filter = 'blur(1px)';
  vein(x, -20, mid, W / 2, mid, W - 24, mid, 17, 3, '#cbffb0');
  vein(r, -20, mid, W / 2, mid, W - 24, mid, 18, 5, '#d0d0d0');
  // Pale rim along both edges.
  x.filter = 'none';
  for (const [y0, y1] of [[0, 46], [H, H - 46]]) {
    const g = x.createLinearGradient(0, y0, 0, y1);
    g.addColorStop(0, 'rgba(205,255,170,.95)'); g.addColorStop(0.4, 'rgba(190,255,160,.6)'); g.addColorStop(1, 'rgba(190,255,160,0)');
    x.fillStyle = g; x.fillRect(0, Math.min(y0, y1), W, 46);
  }
  const tex = (c) => { const t = new THREE.CanvasTexture(c); t.anisotropy = 16; return t; };
  const map = tex(colour);
  map.colorSpace = THREE.SRGBColorSpace;
  return (maps = { map, bumpMap: tex(relief) });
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

// A whole sprout: curved stem and a pair of leaves, about 1 unit tall.
export function sproutGeometry(rand, detail = 1) {
  const bend = () => (rand() - 0.5) * 0.16;
  const top = new THREE.Vector3(bend(), 0.56, bend());
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -0.08, 0), new THREE.Vector3(bend() * 0.6, 0.2, bend() * 0.6), top]);
  const rings = Math.round(6 + detail * 12), around = Math.round(6 + detail * 8);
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
  const U = Math.round(10 + detail * 26), V = Math.round(8 + detail * 16);
  for (const [len, width, lift, yaw] of [[0.62, 0.17, 0.52, 0], [0.5, 0.145, 0.34, Math.PI]]) {
    const g = leafGeometry(len, width, U, V);
    g.rotateX(-0.55); // tip the faces up a little so they catch the moon
    g.rotateZ(lift); g.rotateY(yaw + (rand() - 0.5) * 0.5);
    g.translate(top.x, top.y - 0.012, top.z);
    parts.push(g);
  }
  return mergeGeometries(parts);
}
