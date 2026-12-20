// One set of material maps for the whole planet. RGB holds the mineral or metal
// inlay, A is signed micro-relief around 128. They are sampled together once.
import * as THREE from 'three';
import { rng } from '../sphere.js';

const maps = new Map();
const N = 256, TAU = 2 * Math.PI;
const bytes = (v) => Math.max(0, Math.min(255, v));
const slabCorners = [4,4, 4,124, 124,124, 4,4, 124,124, 124,4];
const motifs = {
  metro: 4, 'times-square': 5, 'wall-street': 6, canary: 7,
  choice: 8, hydro: 9, helix: 10, talis: 11,
  shrine: 12, lounge: 13, hackers: 14,
};
const finishes = {
  wood: 'timber', iron: 'steel', stone: 'granite', plaster: 'stucco',
  indoor: 'satin', cloth: 'weave', mats: 'weave', floor: 'paving'
};
export function finishFor(name, siteId) {
  if (name === 'floor' && (siteId === 'room' || siteId === 'zen')) return 'timber';
  // Dark soil in the centre of the grove uses the wood material.
  if (name === 'wood' && siteId === 'heart') return 'granite';
  return finishes[name];
}

function grain(kind) {
  const pixels = new Uint8Array(N * N * 4), random = rng(1357);
  for (let y = 0; y < N; y++) {
    const brushed = (random() - .5) * 26;
    for (let x = 0; x < N; x++) {
      const u = TAU * x / N, v = TAU * y / N, grit = random() - .5;
      let h = 128;
      if (kind === 'timber') {
        // Growth rings bend round a pair of eyes in the grain.
        const eye = Math.sin(u * .5) ** 2 + 4 * Math.cos(v) ** 2;
        const band = 13 * v + 1.25 * Math.sin(u + 2 * v) + 3.4 / (.45 + eye);
        h += 19 * Math.sin(band) + 11 * Math.sin(3 * band + u) + grit * 25 - 42 * Math.exp(-9 * eye);
      } else if (kind === 'weave') {
        const a = Math.cos(32 * u), b = Math.cos(32 * v);
        h += 21 * (a + b) + 16 * Math.cos(16 * (u + v)) + grit * 20;
      } else if (kind === 'steel') {
        h += brushed + 9 * Math.cos(v * 66 + Math.sin(u)) + grit * 16;
        if (grit > .495) h -= 53;
      } else if (kind === 'granite') {
        const vein = Math.sin(3 * v + 2 * u + Math.sin(3 * u + v) + .4 * Math.sin(9 * v - 4 * u));
        h += grit * 42 - Math.max(0, 1 - Math.abs(vein) * 12) * 38 + (grit > .48 ? 50 : 0);
      } else h += kind === 'satin' ? grit * 17 + 8 * Math.sin(62 * v) : grit * 40 - (grit < -.45 ? 39 : 0);
      pixels[4 * (y * N + x) + 3] = bytes(h);
    }
  }
  return pixels;
}

// 4 by 4 atlas. Each design has enough room around it for mip filtering.
// The first four cells are asphalt, flagstones and a fractured flagstone.
function paving() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 512;
  const g = canvas.getContext('2d', { willReadFrequently: true }), random = rng(1426);
  g.fillStyle = '#000'; g.fillRect(0, 0, 512, 512);
  g.lineCap = 'round'; g.lineJoin = 'round';
  function tile(id, color, path) {
    g.save(); g.translate(64 + (id % 4) * 128, 64 + (id >> 2) * 128);
    g.strokeStyle = color; g.lineWidth = 2.8; g.beginPath(); path(); g.stroke(); g.restore();
  }
  function line(...p) { g.moveTo(p[0], p[1]); for (let j = 2; j < p.length; j += 2) g.lineTo(p[j], p[j + 1]); }
  function ring(x, y, r) { g.moveTo(x + r, y); g.arc(x, y, r, 0, TAU); }
  tile(4, '#6b9fee', () => { // interchange
    line(-40, 30, -12, 2, 24, 2, 41, -15); line(-30, -34, -12, -16, -12, 24);
    ring(-12, 2, 7); ring(24, 2, 5);
  });
  tile(5, '#8a91ba', () => { // manhole
    ring(0, 0, 42); ring(0, 0, 35);
    for (let j = -2; j <= 2; j++) { const w = 28 - 2 * j * j; line(-w, j * 9, w, j * 9); }
  });
  tile(6, '#c0985b', () => { // exchange
    g.rect(-43, -43, 86, 86); line(-28, -17, 0, -32, 28, -17, -28, -17); line(-28, 24, 28, 24);
    for (let j = -2; j <= 2; j++) line(j * 11, -11, j * 11, 18);
  });
  tile(7, '#f5c139', () => { // wings
    for (const k of [-1, 1]) { line(0, 24, 12 * k, -6, 42 * k, -24, 20 * k, 8, 0, 24); line(4 * k, 11, 25 * k, -6); }
  });
  tile(8, '#ecb746', () => { ring(0, 0, 39); ring(0, 0, 34); line(-23, 0, 0, -24, 23, 0, 0, 24, -23, 0); });
  tile(9, '#ec9046', () => {
    for (let j = -1; j <= 1; j++) { g.moveTo(-38, j * 15); g.bezierCurveTo(-11, j * 15 - 24, 11, j * 15 + 24, 38, j * 15); }
    for (const x of [-44, 44]) for (const y of [-44, 44]) ring(x,y,4);
  });
  tile(10, '#4bc3ec', () => {
    for (const k of [-1, 1]) { g.moveTo(-39, 25 * k); g.bezierCurveTo(12, 25 * k, -12, -25 * k, 39, -25 * k); }
    for (const i of [-3,-2,2,3]) line(10 * i, -6 * i, 10 * i, 6 * i);
  });
  tile(11, '#9f7549', () => { g.rect(-42,-42,84,84); g.rotate(Math.PI / 4); g.rect(-26,-26,52,52); ring(0,0,14); });
  tile(12, '#dba467', () => {
    for (let k = 0; k < 5; k++) { g.moveTo(0, 0); g.bezierCurveTo(-38, -46, 38, -46, 0, 0); g.rotate(TAU / 5); }
    ring(0, 0, 8);
  });
  tile(13, '#e46cbd', () => { // vinyl and stylus
    for (const r of [38, 29, 23, 9]) ring(0,0,r);
    line(39, -38, 39, 2, 19, 22);
  });
  tile(14, '#e8b748', () => { // traces
    for (let j = 0; j < 4; j++) { g.rotate(TAU / 4); line(-24, -41, -24, -29, -8, -13); ring(-8, -10, 4); }
    g.rect(-34,-34,68,68);
  });
  tile(15, '#a59473', () => { for (const y of [-12, 10]) line(-30, y + 13, 0, y - 6, 30, y + 13); });
  const data = g.getImageData(0, 0, 512, 512).data;
  for (let y = 0; y < 512; y++) for (let x = 0; x < 512; x++) {
    const i = (y * 512 + x) * 4, id = (x >> 7) + 4 * (y >> 7), u = x % 128, v = y % 128;
    const edge = Math.min(u, v, 127 - u, 127 - v);
    let h = 128 + (random() - .5) * (id ? 37 : 78);
    if (id) {
      if (edge <= 6) h -= 19 * (6 - edge);
      else if (edge <= 8) h += 22;
      if (id === 3 && Math.abs(u - 46 - v * .37 - 4 * Math.cos(v * .2) - 2 * Math.sin(v * .49)) < 1.5) h -= 73;
      h += Math.max(data[i], data[i+1], data[i+2]) * .18;
    }
    data[i + 3] = bytes(h);
  }
  return new Uint8Array(data.buffer);
}

export function surfaceMap(kind) {
  if (!kind) return null;
  if (maps.has(kind)) return maps.get(kind);
  const slab = kind === 'paving', n = slab ? 512 : N;
  const map = new THREE.DataTexture(slab ? paving() : grain(kind), n, n);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.magFilter = THREE.LinearFilter; map.minFilter = THREE.LinearMipmapLinearFilter;
  map.generateMipmaps = true; map.anisotropy = 2;
  map.repeat.setScalar(1 / 512); // packed signed UVs below
  map.needsUpdate = true; maps.set(kind, map); return map;
}

// Work in site coordinates before bending the mesh. This keeps grain parallel
// to planks, and uses a single sample rather than three projections per pixel.
export function mapSurface(g, parts, kind, site) {
  const id = site.id;
  const { position: p, normal: n } = g.attributes;
  const uv = new Int16Array(p.count * 2);
  if (kind === 'paving') {
    let offset = 0;
    for (const part of parts) {
      const cells = part.userData.slabs;
      if (!cells) { // road paint or loose papers
        const end = offset + part.attributes.position.count * 2;
        uv.fill(64, offset, end); offset = end; continue;
      }
      for (const cell of cells) {
        const x = (cell % 4) * 128, y = (cell >> 2) * 128;
        for (let k = 0; k < 12; k += 2) {
          uv[offset++] = x + slabCorners[k]; uv[offset++] = y + slabCorners[k+1];
        }
      }
    }
  } else {
    const zoom = kind === 'weave' ? 840 : kind === 'steel' ? 460 : 288;
    for (let i = 0; i < p.count; i += 3) {
      const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
      const top = ay > ax && ay > az, side = !top && ax > az;
      for (let j = i; j < i + 3; j++) {
        const a = side ? p.getZ(j) : p.getX(j), b = top ? p.getZ(j) : p.getY(j);
        uv[j * 2] = Math.round(zoom * (id === 'room' && top ? b : a));
        uv[j * 2 + 1] = Math.round(zoom * (id === 'room' && top ? a : b));
      }
    }
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  if (kind === 'paving') bakeSpill(g, site);
}

export function slabAt(id, roll, gap) {
  if (!gap) return 0;
  if (roll < .10) return motifs[id] || 15;
  return roll < .25 ? 3 : 1;
}

// Pick up indirect colour from every nearby lantern, including the ones outside
// the live light budget. The height field already exists for climbing physics.
// Storing this pass in the corner colours is free at run time.
function bakeSpill(g, site) {
  const { lo, half, n, cell } = site.field;
  const { position: p, color: c } = g.attributes;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    let shade = 1;
    if (Math.abs(y) < .2 && Math.max(Math.abs(x), Math.abs(z)) < half - 1) {
      const k = Math.floor((z + half) / cell) * n + Math.floor((x + half) / cell);
      const h = y + .24;
      shade -= .09 * ((lo[k-1] > h) + (lo[k+1] > h) + (lo[k-n] > h) + (lo[k+n] > h));
    }
    let r = 0, green = 0, b = 0;
    for (const lamp of site.lamps) {
      const d2 = (lamp.x-x)**2 + (lamp.y-y)**2 + (lamp.z-z)**2;
      if (d2 > 100 || Math.abs(lamp.y - y) > 6) continue;
      const strength = .018 * lamp.power * (1 - d2 / 100) ** 2 / (5 + d2);
      r += lamp.color.r * strength; green += lamp.color.g * strength; b += lamp.color.b * strength;
    }
    c.setXYZ(i, c.getX(i) * shade + Math.min(.095, r), c.getY(i) * shade + Math.min(.095, green), c.getZ(i) * shade + Math.min(.095, b));
  }
}
