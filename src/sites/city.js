// New York, after hours: the subway you can run through, Times Square, the
// trading floor and the studio with the blue wall.
import * as THREE from 'three';
import { nft } from './nft.js';
import { paintCampaigns, prepareMarquee } from './marquee.js';
import { benny, quntCoin } from './benny-art.js';
import { Build, V, SANS, SERIF, SLIM, GOTHIC, fit, chart, pipe, turned, middle, tower } from './kit.js';
import { area } from '../places.js';
import * as L from './logos.js';
import { wallOf } from './prices.js';

const GREEN = '#1e5a3e';

// --- Street furniture -------------------------------------------------------
export function cab(b, x, z, ry = 0, color = '#e8a90c', taxi = true) {
  const s = Math.sin(ry), c = Math.cos(ry), put = (mat, g, col, lx, ly, lz, bright) => { turned(g, { x: lx, y: ly, z: lz }); b.at(mat, g, col, { x, z, ry }, bright); };
  const side = new THREE.Shape();
  side.moveTo(-2.25, 0.32); side.lineTo(-2.3, 0.8); side.quadraticCurveTo(-2.2, 0.98, -1.75, 1.0); side.lineTo(-1.35, 1.03); side.quadraticCurveTo(-0.95, 1.5, -0.6, 1.53); side.lineTo(0.5, 1.53); side.quadraticCurveTo(0.95, 1.45, 1.2, 1.0); side.lineTo(2.05, 0.88); side.quadraticCurveTo(2.3, 0.8, 2.3, 0.5); side.lineTo(2.22, 0.32);
  const body = new THREE.ExtrudeGeometry(side, { depth: 1.56, bevelEnabled: true, bevelSize: 0.08, bevelThickness: 0.1, bevelSegments: 2 }).translate(0, 0, -0.78).rotateY(-Math.PI / 2);
  put('paint', body, color, 0, 0, 0);
  for (const k of [-1, 1]) {
    const w = new THREE.Shape(); w.moveTo(-1.12, 1.05); w.quadraticCurveTo(-0.85, 1.42, -0.55, 1.44); w.lineTo(0.42, 1.44); w.quadraticCurveTo(0.72, 1.38, 0.95, 1.05);
    put('plain', new THREE.ShapeGeometry(w).rotateY(-Math.PI / 2 * k).scale(1, 1, k === 1 ? 1 : 1), '#0c1118', k * -0.895, 0, 0);
    for (const a of [-1.4, 1.45]) { put('plain', new THREE.CylinderGeometry(0.36, 0.36, 0.24, 18).rotateZ(Math.PI / 2), '#0d0d10', k * 0.82, 0.34, a); put('iron', new THREE.CylinderGeometry(0.2, 0.2, 0.26, 12).rotateZ(Math.PI / 2), '#8b9098', k * 0.83, 0.34, a); }
    put('glow', new THREE.BoxGeometry(0.34, 0.14, 0.05), '#fff2cf', k * 0.62, 0.68, 2.36, k > 0 ? 2.4 : 0.25); put('glow', new THREE.BoxGeometry(0.3, 0.14, 0.05), '#ff2a1c', k * 0.64, 0.74, -2.38, 1.5);
  }
  put('plain', new THREE.BoxGeometry(1.3, 0.42, 0.04).rotateX(-0.72), '#0c1118', 0, 1.27, 1.07); put('plain', new THREE.BoxGeometry(1.3, 0.42, 0.04).rotateX(0.75), '#0c1118', 0, 1.29, -1.18);
  if (taxi) { put('plain', new THREE.BoxGeometry(0.75, 0.2, 0.24), '#2a2a2a', 0, 1.68, 0); put('glow', new THREE.BoxGeometry(0.66, 0.13, 0.26), '#ffd98a', 0, 1.69, 0, 1.6); }
  b.site.solid(x, z, 1.8, 4.6, 1.02, { ry }); b.site.solid(x, z, 1.7, 1.9, 1.6, { ry });
}
export function barricade(b, x, z, ry = 0, w = 2.4) { // police sawhorse
  b.box(x, z, w, 0.12, 0.26, { y: 0.78, ry, mat: 'paint', color: '#2b5fc4', solid: false });
  for (const k of [-1, 1]) for (const a of [-1, 1]) b.at('wood', new THREE.BoxGeometry(0.08, 1.12, 0.08).rotateX(a * 0.3).translate(k * (w / 2 - 0.25), 0.5, a * 0.16), '#8a8f98', { x, z, ry });
  b.site.solid(x, z, w, 0.4, 1.06, { ry });
}
const jersey = (b, x, z, ry = 0, w = 3) => { const s = new THREE.Shape(); s.moveTo(-0.32, -0.1); s.lineTo(-0.3, 0.12); s.lineTo(-0.14, 0.42); s.lineTo(-0.1, 1.05); s.lineTo(0.1, 1.05); s.lineTo(0.14, 0.42); s.lineTo(0.3, 0.12); s.lineTo(0.32, -0.1); b.at('plaster', new THREE.ExtrudeGeometry(s, { depth: w, bevelEnabled: false }).translate(0, 0, -w / 2).rotateY(Math.PI / 2), '#a3a19b', { x, z, ry }); b.site.solid(x, z, w, 0.4, 1.05, { ry }); };
const hydrant = (b, x, z) => { b.drum(x, z, 0.17, 0.6, { top: 0.15, mat: 'paint', color: '#b7301f', solid: false }); b.at('paint', new THREE.SphereGeometry(0.17, 12, 8), '#b7301f', { x, y: 0.62, z }); b.at('paint', new THREE.CylinderGeometry(0.07, 0.07, 0.5, 8).rotateZ(Math.PI / 2), '#9a2717', { x, y: 0.42, z }); b.site.drum(x, z, 0.24, 0.75); };
const lampPost = (b, x, z, h = 5.5, ry = 0) => { b.drum(x, z, 0.12, h, { top: 0.07, mat: 'iron', color: '#2a2f36', solid: false, sides: 10 }); b.at('iron', new THREE.BoxGeometry(0.12, 0.1, 1.7).translate(0, h, 0.8), '#2a2f36', { x, z, ry }); b.at('glow', new THREE.BoxGeometry(0.24, 0.06, 0.6).translate(0, h - 0.08, 1.4), '#ffe3b0', { x, z, ry }, 2.6); b.site.drum(x, z, 0.16, h); b.lamp(x + Math.sin(ry) * 1.4, h - 0.5, z + Math.cos(ry) * 1.4, '#ffd9a0', 50); };
const bags = (b, x, z, n = 4) => { for (let i = 0; i < n; i++) { const s = b.r(0.42, 0.26); b.at('plain', new THREE.IcosahedronGeometry(s, 2), '#101114', { x: x + b.r(0.6, -0.6), y: s * 0.6, z: z + b.r(0.6, -0.6), s: [1, 0.85, 1] }); } b.site.drum(x, z, 0.75, 0.55); };
const papers = (b, x, z, r, n) => { for (let i = 0; i < n; i++) { const a = b.r(6.28), d = Math.sqrt(b.r()) * r; b.at('floor', new THREE.PlaneGeometry(0.2, 0.28).rotateX(-Math.PI / 2 + b.r(0.15, -0.15)), b.pick(['#e8e6df', '#d8dde6', '#f1d9a6']), { x: x + Math.cos(a) * d, y: 0.075 + b.r(0.02), z: z + Math.sin(a) * d, ry: b.r(6.28) }); } };
// Office block: lit and dark windows
const windows = (x, w, h, rand) => { x.fillStyle = '#151a22'; x.fillRect(0, 0, w, h); const nx = 8, ny = 14, a = w / nx, c = h / ny; for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const on = rand(); x.fillStyle = on < 0.16 ? '#f7cf86' : on < 0.24 ? '#a9c6ff' : on < 0.5 ? '#28323f' : '#1d2530'; x.fillRect(i * a + a * 0.16, j * c + c * 0.2, a * 0.68, c * 0.6); x.fillStyle = 'rgba(0,0,0,.25)'; x.fillRect(i * a + a * 0.16, j * c + c * 0.2, a * 0.68, c * 0.12 + c * 0.4 * rand() * (on < 0.24)); } };

// Canary Capital: the mark and both words, set as one
const lockup = (x, size, ink) => { L.canary(x, size * 0.8, size * 1.2, size * 1.02, ink); fit(x, 'canary', size * 1.58, size * 1.12, size * 6, size * 0.86, `700 %px ${SANS}`, ink); fit(x, 'capital', size * 1.58, size * 1.9, size * 6, size * 0.86, `300 %px ${SANS}`, ink); };
const bullet = (x, cx, cy, r, color, t, ink = '#fff') => { x.fillStyle = color; x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fill(); fit(x, t, cx, cy + r * 0.52, r * 1.6, r * 1.45, `700 %px ${SANS}`, ink, 'center'); };
// The billboard and the station sign, word for word
function cityNeverSleeps(x, w, h) {
  x.fillStyle = '#080512'; x.fillRect(0, 0, w, h);
  const top = h * 0.8, l = w * 0.085, r = w * 0.9, g = x.createLinearGradient(l, 0, r, top);
  g.addColorStop(0, '#6b3fe0'); g.addColorStop(0.35, '#3426e8'); g.addColorStop(1, '#1d2be0'); x.fillStyle = g; x.fillRect(l, h * 0.05, r - l, top - h * 0.05);
  x.save(); x.beginPath(); x.rect(l, h * 0.05, r - l, top - h * 0.05); x.clip();
  for (const [cx, cy, rr] of [[w * 0.98, h * 0.02, w * 0.46], [w * 0.62, h * 0.52, w * 0.2]]) { const q = x.createRadialGradient(cx, cy, rr * 0.5, cx, cy, rr); q.addColorStop(0, '#0a0718'); q.addColorStop(0.86, '#140c34'); q.addColorStop(0.95, '#5a52c8'); q.addColorStop(1, '#0a0718'); x.fillStyle = q; x.beginPath(); x.arc(cx, cy, rr, 0, 7); x.fill(); }
  x.strokeStyle = 'rgba(190,170,255,.65)'; x.lineWidth = 2; for (const [cx, cy, s] of [[w * 0.6, h * 0.34, 40], [w * 0.71, h * 0.32, 34], [w * 0.86, h * 0.4, 22]]) for (let i = 0; i < 6; i++) { const a = i * 1.047, e = [cx + Math.cos(a) * s, cy + Math.sin(a) * s]; x.beginPath(); x.moveTo(cx, cy); x.lineTo(...e); for (const k of [-0.6, 0.6]) { const m = [cx + Math.cos(a) * s * 0.6, cy + Math.sin(a) * s * 0.6]; x.moveTo(...m); x.lineTo(m[0] + Math.cos(a + k) * s * 0.3, m[1] + Math.sin(a + k) * s * 0.3); } x.stroke(); }
  x.restore();
  L.injective(x, w * 0.155, h * 0.19, h * 0.135); fit(x, 'Injective', w * 0.215, h * 0.225, w * 0.3, h * 0.1, `400 %px ${SERIF}`, '#fff');
  fit(x, 'The City Never Sleeps.', w * 0.125, h * 0.56, w * 0.64, h * 0.115, `400 %px ${SERIF}`, '#fff'); fit(x, 'Neither Do We.', w * 0.125, h * 0.69, w * 0.5, h * 0.115, `400 %px ${SERIF}`, '#fff');
  const y = h * 0.905, due = (X, t, n) => { x.fillStyle = '#2b2a33'; x.fillRect(X, h * 0.825, w * 0.115, h * 0.15); bullet(x, X + w * 0.032, y, h * 0.052, '#fccc0a', t, '#111'); fit(x, n, X + w * 0.085, y + h * 0.012, 40, h * 0.085, `700 %px ${SANS}`, '#fff', 'center'); fit(x, 'MIN', X + w * 0.085, y + h * 0.055, 40, h * 0.032, `700 %px ${SANS}`, '#fff', 'center'); };
  fit(x, 'Uptown', w * 0.13, h * 0.875, 200, h * 0.05, `700 %px ${SANS}`, '#fff'); due(w * 0.235, 'N', '2'); due(w * 0.36, 'W', '3');
  fit(x, 'Downtown', w * 0.505, h * 0.875, 200, h * 0.05, `700 %px ${SANS}`, '#fff'); due(w * 0.655, 'R', '2'); due(w * 0.78, 'N', '3');
}
function stationSign(x, w, h) {
  x.fillStyle = '#191a1c'; x.fillRect(0, 0, w, h); x.fillStyle = '#e9e7df'; x.fillRect(0, h * 0.045, w, h * 0.014);
  fit(x, 'Times Square', w * 0.025, h * 0.33, w * 0.56, h * 0.25, `700 %px ${SANS}`, '#f1efe8'); fit(x, '42 St Station', w * 0.025, h * 0.6, w * 0.56, h * 0.25, `700 %px ${SANS}`, '#f1efe8');
  ['A', 'C', 'E'].forEach((t, i) => bullet(x, w * (0.645 + i * 0.062), h * 0.23, h * 0.095, '#1f4fa8', t)); fit(x, 'at 8 Av', w * 0.815, h * 0.275, w * 0.17, h * 0.13, `700 %px ${SANS}`, '#f1efe8');
  x.fillStyle = '#2a6ac0'; x.fillRect(w * 0.615, h * 0.4, w * 0.055, h * 0.2); x.strokeStyle = '#fff'; x.lineWidth = h * 0.017; x.beginPath(); x.arc(w * 0.642, h * 0.52, h * 0.05, 0.2, 4.2); x.moveTo(w * 0.64, h * 0.45); x.lineTo(w * 0.641, h * 0.515); x.lineTo(w * 0.655, h * 0.52); x.lineTo(w * 0.66, h * 0.565); x.stroke(); x.fillStyle = '#fff'; x.beginPath(); x.arc(w * 0.64, h * 0.43, h * 0.018, 0, 7); x.fill();
  fit(x, 'Elevator', w * 0.685, h * 0.48, w * 0.3, h * 0.115, `700 %px ${SANS}`, '#f1efe8'); fit(x, 'across Broadway', w * 0.685, h * 0.6, w * 0.3, h * 0.115, `700 %px ${SANS}`, '#f1efe8');
  [['N', '#fccc0a', '#111'], ['Q', '#fccc0a', '#111'], ['R', '#fccc0a', '#111'], ['W', '#fccc0a', '#111'], ['S', '#8b8e90'], ['1', '#e0302c'], ['2', '#e0302c'], ['3', '#e0302c'], ['7', '#a3379b']].forEach(([t, c, ink], i) => bullet(x, w * (0.06 + i * 0.1), h * 0.815, h * 0.125, c, t, ink));
}

export function metro(loc, api) {
  const b = new Build(loc, api, { sheet: [2048, 2048] }), { site } = b, W = 3.4, D = 9, DEEP = -4.2;
  for (const k of [-1, 1]) site.wells.push(area(0, k * 16, W, D));
  site.halls.push({ ...area(1, 0, 14, 23.2), roof: -0.62 });
  b.art('city', 1400, 766, cityNeverSleeps).art('station', 1000, 340, stationSign);
  b.art('weekend', 900, 400, (x, w, h) => { x.fillStyle = '#0b0f2c'; x.fillRect(0, 0, w, h); L.injective(x, w * 0.5, h * 0.22, h * 0.26, '#8f84ff'); fit(x, 'Wall Street still takes', w / 2, h * 0.54, w * 0.86, 66, `400 %px ${SERIF}`, '#fff', 'center'); fit(x, 'weekends off.', w / 2, h * 0.7, w * 0.86, 66, `400 %px ${SERIF}`, '#fff', 'center'); fit(x, "Injective doesn't.", w / 2, h * 0.89, w * 0.86, 66, `400 %px ${SERIF}`, '#a79fff', 'center'); });
  b.art('tiles', 1024, 800, (x, w, h) => {
    x.scale(2, 2); w /= 2; h /= 2;
    x.fillStyle = '#8f938f'; x.fillRect(0, 0, w, h); const tw = 32, th = 16;
    for (let j = 0; j * th < h; j++) for (let i = -1; i * tw < w; i++) { const t = 205 + b.rand() * 34 - (b.rand() < 0.05 ? 90 : 0), band = j > 3 && j < 12; x.fillStyle = band ? (j === 4 || j === 11 ? '#e8b83a' : `rgb(${60 + b.rand() * 22},${46 + b.rand() * 18},${200 + b.rand() * 40})`) : `rgb(${t},${t},${t - 8})`; x.fillRect(i * tw + (j % 2) * 16 + 1, j * th + 1, tw - 2, th - 2); }
    L.injective(x, w * 0.5, 128, 94, '#f6f7ff'); const g = x.createLinearGradient(0, h * 0.6, 0, h); g.addColorStop(0, 'rgba(20,20,14,0)'); g.addColorStop(1, 'rgba(26,24,16,.7)'); x.fillStyle = g; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 6; i++) { const X = b.rand() * w; const d = x.createLinearGradient(0, 0, 0, h); d.addColorStop(0, 'rgba(60,44,24,.0)'); d.addColorStop(0.4, 'rgba(60,44,24,.4)'); d.addColorStop(1, 'rgba(60,44,24,0)'); x.fillStyle = d; x.fillRect(X, 0, 4 + b.rand() * 12, h); }
  });
  b.art('tunnel', 256, 160, (x, w, h) => { x.fillStyle = '#07080b'; x.fillRect(0, 0, w, h); x.strokeStyle = 'rgba(120,130,150,.16)'; for (let y = 20; y < h; y += 22) { x.beginPath(); x.moveTo(0, y); x.lineTo(w, y); x.stroke(); } x.strokeStyle = '#2b3140'; x.lineWidth = 5; x.beginPath(); x.moveTo(0, h * 0.72); x.lineTo(w, h * 0.7); x.stroke(); const g = x.createRadialGradient(w * 0.7, h * 0.3, 0, w * 0.7, h * 0.3, 70); g.addColorStop(0, 'rgba(120,104,255,.75)'); g.addColorStop(1, 'rgba(106,88,255,0)'); x.fillStyle = g; x.fillRect(0, 0, w, h); });
  b.art('dest', 560, 90, (x, w, h) => { x.fillStyle = '#08090c'; x.fillRect(0, 0, w, h); x.fillStyle = '#4d3dff'; x.beginPath(); x.arc(46, h / 2, 31, 0, 7); x.fill(); fit(x, 'I', 46, h / 2 + 17, 40, 48, `700 %px ${SANS}`, '#fff', 'center'); fit(x, 'INJ EXPRESS  ·  TO THE MOON', w / 2 + 40, 62, w - 120, 46, `700 %px ${SLIM}`, '#ffab2e', 'center'); });
  b.art('route', 1000, 120, (x, w, h) => { x.fillStyle = '#efe9d8'; x.fillRect(0, 0, w, h); x.fillStyle = '#4d3dff'; x.fillRect(40, 38, w - 80, 8); const stops = ['Genesis', 'Helix', 'Hydro', 'Talis', 'Choice', 'Wall St', '42 St', 'The Moon']; stops.forEach((t, i) => { const X = 40 + i * (w - 80) / (stops.length - 1), here = t === '42 St', late = i === stops.length - 1; x.fillStyle = here ? '#ffab2e' : late ? '#efe9d8' : '#fff'; x.strokeStyle = '#4d3dff'; x.lineWidth = 5; x.beginPath(); x.arc(X, 42, here ? 15 : 11, 0, 7); x.fill(); x.stroke(); fit(x, t, X, 92, 118, 26, `700 %px ${SLIM}`, '#1b1b1d', 'center'); if (late) fit(x, 'delayed', X, 114, 100, 17, `500 %px ${SLIM}`, '#a1221b', 'center'); }); });
  const poster = (name, lines, back, ink, mark) => b.art(name, 300, 420, (x, w, h) => { x.fillStyle = back; x.fillRect(0, 0, w, h); mark(x, w / 2, h * 0.28, w * 0.5); lines.forEach((t, i) => fit(x, t, w / 2, h * (0.62 + i * 0.13), w * 0.84, 50, `700 %px ${SLIM}`, ink, 'center')); x.fillStyle = 'rgba(0,0,0,.14)'; for (let i = 0; i < 5; i++) x.fillRect(b.rand() * w, 0, 2, h); });
  poster('p1', ['MIND THE GAP', 'BETWEEN BID', 'AND ASK'], '#f0e9d8', '#1b1b1d', L.helix); poster('p2', ['IF YOU SEE', 'SOMETHING,', 'RUN'], '#fccc0a', '#1a1a1a', (x, cx, cy, s) => { x.fillStyle = '#1a1a1a'; x.beginPath(); x.ellipse(cx, cy, s / 2, s / 3.4, 0, 0, 7); x.fill(); x.fillStyle = '#fccc0a'; x.beginPath(); x.arc(cx, cy, s / 7, 0, 7); x.fill(); }); poster('p3', ['LAST TRAIN', 'TO THE MOON', 'DELAYED'], '#141a3c', '#cfd2ff', (x, cx, cy, s) => { x.fillStyle = '#e8ecff'; x.beginPath(); x.arc(cx, cy, s / 2.2, 0, 7); x.fill(); x.fillStyle = '#b9c0de'; for (const [a, c, r] of [[-20, -12, 14], [22, 18, 10], [8, -30, 8]]) { x.beginPath(); x.arc(cx + a, cy + c, r, 0, 7); x.fill(); } });
  b.art('exit', 420, 90, (x, w, h) => { x.fillStyle = '#16171a'; x.fillRect(0, 0, w, h); fit(x, 'Exit to the graveyard', w / 2, 60, w * 0.9, 44, `700 %px ${SANS}`, '#fff', 'center'); });
  b.art('news', 500, 120, (x, w, h) => { x.fillStyle = '#233a7a'; x.fillRect(0, 0, w, h); fit(x, 'NEWS  SNACKS  SEED PHRASES', w / 2, 78, w * 0.92, 60, `700 %px ${SLIM}`, '#fff', 'center'); });

  // Underground
  b.pave(1, 0, 14, 23.2, { tile: 0.9, lift: DEEP + 0.01, ragged: 0, miss: 0, gap: 0.012, color: ['#7c7a74', '#8a877f', '#716f6a'] });
  const wall = (x, z, w, d, y0 = DEEP, y1 = -0.45, o = {}) => b.box(x, z, w, d, y1 - y0, { y: y0, mat: 'plaster', color: '#b9b6ab', soft: 0, ...o });
  wall(-6.2, 0, 0.4, 24); wall(8.2, 0, 0.4, 24);
  for (const k of [-1, 1]) {
    wall(-3.95, k * 11.8, 4.5, 0.4); wall(4.95, k * 11.8, 6.5, 0.4);
    // Stairs, their sides, and the green railing above
    const slope = (-DEEP / D) * k; site.solid(0, k * 16, W, D, DEEP / 2, { y0: -5, slope });
    for (let i = 0; i < 18; i++) { const z = k * (20.5 - (i + 0.5) * 0.5), top = -(i + 0.5) * 0.2333; b.box(0, z, W, 0.52, 0.5, { y: top - 0.5, mat: 'plaster', color: '#77756f', solid: false, soft: 0 }); b.at('paint', new THREE.BoxGeometry(W, 0.035, 0.07), '#d9a818', { y: top + 0.005, z: z + k * 0.23 }); }
    for (const s of [-1, 1]) {
      b.at('plaster', new THREE.BoxGeometry(0.3, 4.6, D, 1, 1, 3), '#c9c6ba', { x: s * 1.86, y: -2.16, z: k * 16 }); site.solid(s * 1.86, k * 16, 0.32, D, 1.08, { y0: -5 });
      b.at('iron', new THREE.BoxGeometry(0.4, 0.16, D + 0.3), GREEN, { x: s * 1.86, y: 0.18, z: k * 16 });
      for (const y of [0.45, 1.05]) b.at('iron', new THREE.BoxGeometry(0.08, 0.07, D), GREEN, { x: s * 1.86, y, z: k * 16 });
      for (let i = 0; i <= 36; i++) b.at('iron', new THREE.BoxGeometry(0.035, 0.62, 0.035), GREEN, { x: s * 1.86, y: 0.74, z: k * (11.5 + i * 0.25) });
      b.at('iron', pipe([[s * 1.6, 0.95, k * 20.6], [s * 1.6, -3.2, k * 11.6]], 0.035, 4, 8, false), '#aab0b8');
      // Globes: green means open all night
      b.drum(s * 1.86, k * 20.75, 0.14, 2.6, { top: 0.08, mat: 'iron', color: GREEN, sides: 10 }); b.at('iron', new THREE.CylinderGeometry(0.2, 0.1, 0.16, 12), GREEN, { x: s * 1.86, y: 2.66, z: k * 20.75 });
      b.at('glow', new THREE.SphereGeometry(0.3, 20, 14), (x, y, z, c) => c.set(y > 2.97 ? '#37e08a' : '#fff6df'), { x: s * 1.86, y: 2.97, z: k * 20.75 }, 1.6); b.lamp(s * 1.86, 3, k * 20.75, '#8affc0', 26);
      b.drum(s * 1.95, k * 11.3, 0.1, 5.1, { mat: 'iron', color: GREEN, sides: 8, solid: false });
    }
    site.solid(0, k * 11.35, 4.2, 0.35, 1.2, { y0: -1.1 }); b.at('plaster', new THREE.BoxGeometry(W + 0.6, 1.3, 0.35), '#c9c6ba', { y: -0.5, z: k * 11.35 });
    for (let i = 0; i <= 14; i++) b.at('iron', new THREE.BoxGeometry(0.035, 0.9, 0.035), GREEN, { x: -1.8 + i * 0.257, y: 0.6, z: k * 11.35 });
    const out = k < 0 ? Math.PI : 0;
    for (const [side, art] of [[out, 'city'], [out + Math.PI, 'weekend']]) { const o = side === out ? k * 0.1 : -k * 0.1; b.hang(art, 0, 3.98, k * 11.35 + o * 2.2, 4.5, 2.42, { ry: side, lit: 1.35, back: { color: '#101014' }, depth: 0.2 }); b.hang('station', 0, 1.95, k * 11.35 + o, 4.1, 1.4, { ry: side, lit: 0.75, back: { color: '#101014' }, depth: 0.1 }); }
    b.lamp(0, 3.4, k * 13, '#6a58ff', 60);
    b.hang('exit', 0, -1.35, k * 11.5, 2.6, 0.5, { ry: out + Math.PI, lit: 0.9, back: {} });
    b.hang('tiles', 1.7 * -1 - 2.25, -2.35, k * 11.58, 4.5, 3.6, { ry: out + Math.PI + 0, lit: 0 }); b.hang('tiles', 3.95, -2.35, k * 11.58, 4.5, 3.6, { ry: out + Math.PI, lit: 0 });
  }
  b.at('plaster', new THREE.BoxGeometry(14.6, 0.25, 24, 3, 1, 5), '#8e8c86', { x: 1, y: -0.5 });
  for (let i = 0; i < 5; i++) { const z = -9.2 + i * 4.6; b.hang('tiles', -5.98, -2.35, z, 4.6, 3.6, { ry: Math.PI / 2, lit: 0 }); if (i % 2 === 0) b.hang(['p1', 'p2', 'p3'][i / 2], -5.93, -2.5, z + 1.7, 1.1, 1.55, { ry: Math.PI / 2, lit: 0.55, back: { color: '#2c2f35' } }); }
  // The train: two cars standing with their doors open, and a way through them round the turnstiles
  {
    const X0 = 4.3, TW = 3.3, X1 = X0 + TW, XC = X0 + TW / 2, L = 11, H = 2.45, steel = '#a3abb6', ink = '#0c1118', OUT = -Math.PI / 2;
    const slab = (x, y, z, w, h, d, color = steel, mat = 'paint') => b.at(mat, new THREE.BoxGeometry(w, h, d), color, { x, y: DEEP + y, z });
    const block = (x, z, w, d) => site.solid(x, z, w, d, -0.9, { y0: -5 });
    const leaf = (x, z, edge) => { slab(x, 1.025, z, 0.05, 2.05, 0.74, '#7c848f'); slab(x, 1.45, z, 0.062, 0.8, 0.46, ink, 'plain'); slab(x, 1.025, z + edge * 0.37, 0.066, 2.05, 0.03, '#15171b', 'plain'); };
    const car = (zc, g, shut) => { // g: which way the next car is
      const DOORS = [-2.9, 2.9], DW = 1.5;
      // The side to the platform: three lengths of wall, with windows cut in them
      [[-L / 2, DOORS[0] - DW / 2, [[-4.95, 0.8]]], [DOORS[0] + DW / 2, DOORS[1] - DW / 2, [[-0.65, 1.1], [0.65, 1.1]]], [DOORS[1] + DW / 2, L / 2, [[4.95, 0.8]]]].forEach(([a, c, wins]) => {
        const len = c - a, mid = zc + (a + c) / 2; block(X0 + 0.1, mid, 0.3, len);
        slab(X0 + 0.07, 0.5, mid, 0.14, 1, len); slab(X0 + 0.07, 2.2, mid, 0.14, 0.5, len);
        let from = a; for (const [w, ww] of [...wins, [c, 0]]) { const to = w - ww / 2; if (to - from > 0.01) slab(X0 + 0.07, 1.475, zc + (from + to) / 2, 0.14, 0.95, to - from); from = w + ww / 2; }
        for (const [w, ww] of wins) for (const y of [1.0, 1.95]) slab(X0 + 0.07, y, zc + w, 0.17, 0.045, ww + 0.06, '#15171b', 'plain');
        for (let i = 0; i < 5; i++) slab(X0 - 0.012, 0.16 + i * 0.15, mid, 0.03, 0.05, len - 0.04, '#c3c9d1');
        slab(X0 - 0.006, 0.93, mid, 0.02, 0.09, len, '#4d3dff', 'paint');
      });
      DOORS.forEach((dz, i) => {
        const z = zc + dz, open = !shut.includes(i);
        slab(X0 + 0.07, 2.25, z, 0.16, 0.4, DW);
        b.at('glow', new THREE.BoxGeometry(0.03, 0.07, 0.5), open ? '#39ff8f' : '#ff3b3b', { x: X0 - 0.012, y: DEEP + 2.2, z }, 1.8);
        for (const k of [-1, 1]) leaf(open ? X0 - 0.03 : X0 + 0.07, z + k * (open ? 1.1 : 0.375), -k);
        if (!open) block(X0 + 0.1, z, 0.3, DW);
        b.at('paint', new THREE.BoxGeometry(0.32, 0.012, DW), '#e0b21e', { x: X0 + 0.17, y: DEEP + 0.034, z });
        leaf(X1 - 0.16, z - 0.375, 1); leaf(X1 - 0.16, z + 0.375, -1); // the doors on the far side stay shut
      });
      b.hang('dest', X0 - 0.012, DEEP + 2.2, zc, 2, 0.32, { ry: OUT, lit: 1.4 });
      // The far side, where the windows give on the tunnel
      slab(X1 - 0.07, H / 2, zc, 0.14, H, L, '#b9b4a4'); block(X1 - 0.1, zc, 0.3, L);
      for (const [w, ww] of [[-4.95, 0.8], [-0.65, 1.1], [0.65, 1.1], [4.95, 0.8]]) b.hang('tunnel', X1 - 0.145, DEEP + 1.475, zc + w, ww, 0.95, { ry: OUT, lit: 0.7 });
      b.hang('route', X1 - 0.145, DEEP + 2.2, zc, 3.4, 0.4, { ry: OUT, lit: 0.8 });
      // The ends: a way through to the next car, and a shut door on the tunnel
      const near = zc + g * (L / 2 - 0.07), far = zc - g * (L / 2 - 0.07);
      for (const k of [-1, 1]) slab(XC + k * (TW / 2 - 0.5), H / 2, near, 1, H, 0.14); slab(XC, 2.25, near, 1.3, 0.4, 0.14);
      slab(XC, H / 2, far, TW, H, 0.14); block(XC, far, TW, 0.3); slab(XC, 1.05, far + g * 0.08, 0.9, 2.1, 0.03, '#7c848f'); slab(XC, 1.45, far + g * 0.1, 0.5, 0.7, 0.03, ink, 'plain');
      // Roof, floor, light
      b.at('paint', new THREE.CylinderGeometry(TW / 2, TW / 2, L, 14, 1, false, Math.PI / 2, Math.PI).rotateX(Math.PI / 2).scale(1, 0.33, 1), '#7f8792', { x: XC, y: DEEP + H, z: zc });
      slab(XC, H - 0.02, zc, TW - 0.2, 0.04, L - 0.2, '#d2cdbd'); slab(XC, 0.012, zc, TW - 0.26, 0.02, L - 0.26, '#3a3d44', 'plaster');
      for (const k of [-1, 1]) { b.at('glow', new THREE.BoxGeometry(0.14, 0.03, L - 1.2), '#fff3d6', { x: XC + k * 0.7, y: DEEP + H - 0.05, z: zc }, 1.5); b.at('iron', new THREE.CylinderGeometry(0.02, 0.02, L - 1, 6).rotateX(Math.PI / 2), '#c9ced6', { x: XC + k * 0.78, y: DEEP + 1.98, z: zc }); }
      b.lamp(XC, DEEP + 1.9, zc, '#ffe9c0', 15);
      // Seats the colour they always were, and poles to hold
      for (const k of [-1, 1]) { b.box(X1 - 0.43, zc + k * 2.75, 0.56, 4.4, 0.44, { y: DEEP, mat: 'paint', color: k * g > 0 ? '#d9791c' : '#e0a52a', soft: 0.04 }); slab(X1 - 0.17, 0.74, zc + k * 2.75, 0.06, 0.52, 4.4, k * g > 0 ? '#d9791c' : '#e0a52a', 'paint'); }
      b.box(X0 + 0.43, zc, 0.56, 3.5, 0.44, { y: DEEP, mat: 'paint', color: '#d9791c', soft: 0.04 }); slab(X0 + 0.17, 0.72, zc, 0.06, 0.5, 3.5, '#d9791c', 'paint');
      for (const dz of [-2.9, 0, 2.9]) b.at('iron', new THREE.CylinderGeometry(0.025, 0.025, H, 8), '#c9ced6', { x: XC + (dz ? 0 : 0.25), y: DEEP + H / 2, z: zc + dz });
    };
    car(-5.85, 1, []); car(5.85, -1, [0]);
    // Between the cars
    for (const k of [-1, 1]) { block(XC + k * (TW / 2 - 0.5), 0, 1, 1); slab(XC + k * 0.69, 1.05, 0, 0.08, 2.1, 0.72, '#1c1f24', 'plain'); } slab(XC, 2.13, 0, 1.46, 0.06, 0.72, '#1c1f24', 'plain'); slab(XC, 0.02, 0, 1.3, 0.03, 0.8, '#5a606a');
  }
  b.mark(3.6, 0, 0.55, 23, '#e0b21e', { lift: DEEP + 0.03 });
  for (const x of [-2.6, 2.4]) for (const z of [-8.6, 0.6, 5.2, 9.6]) { b.box(x, z, 0.34, 0.34, 3.6, { y: DEEP, mat: 'paint', color: '#4436c9' }); b.box(x, z, 0.5, 0.5, 0.25, { y: DEEP, mat: 'paint', color: '#2e2596', solid: false }); }
  for (const x of [-3.9, 3]) { b.at('glow', new THREE.BoxGeometry(0.16, 0.05, 21, 1, 1, 5), '#dfe6ff', { x, y: -0.66 }, 1.5); }
  for (const [x, z, c] of [[-2, -7, '#c9d4ff'], [1, 0, '#8a7cff'], [-2, 7.5, '#c9d4ff']]) b.lamp(x, -2.1, z, c, 17);
  // Turnstiles right across: Pip hops over, most of the others turn back
  site.solid(-1, -4, 10.2, 0.55, DEEP + 1.05, { y0: -5 });
  for (let i = 0; i < 9; i++) { const x = -5.6 + i * 1.18; b.box(x, -4, 0.3, 1.1, 1.02, { y: DEEP, mat: 'iron', color: '#99a1ab', solid: false }); b.at('glow', new THREE.BoxGeometry(0.12, 0.03, 0.2), i % 3 ? '#39ff8f' : '#ff3b3b', { x, y: DEEP + 1.04, z: -4.35 }, 1.6); for (const a of [0.2, 2.3, 4.4]) b.at('iron', new THREE.CylinderGeometry(0.022, 0.022, 0.8, 6).translate(0, 0.4, 0).rotateZ(-Math.PI / 2 + Math.sin(a) * 0.35).rotateX(a), '#c9d0d8', { x: x + 0.15, y: DEEP + 0.82, z: -4 }); }
  // Benches and a cart left in the way on the far side
  for (const [x, z, w] of [[-4.6, 2.8, 2.6], [1.2, 2.8, 3], [-1.6, 7.4, 2.8]]) { b.box(x, z, w, 0.6, 0.1, { y: DEEP + 0.45, mat: 'wood', color: '#7a5233', solid: false }); b.box(x, z + 0.28, w, 0.08, 0.5, { y: DEEP + 0.55, mat: 'wood', color: '#7a5233', solid: false }); for (const k of [-1, 1]) b.box(x + k * w * 0.4, z, 0.1, 0.55, 0.45, { y: DEEP, mat: 'iron', color: '#333', solid: false }); site.solid(x, z, w, 0.7, DEEP + 1, { y0: -5 }); }

  // The street above
  b.pave(0, 0, 26, 50, { tile: 1.5, color: ['#6a6c70', '#74767a', '#5e6065'] });
  for (const k of [-1, 1]) { b.pave(k * 19.5, 0, 11, 44, { tile: 2, gap: 0, miss: 0, color: ['#2b2d33', '#2f3137'], ragged: 0.5 }); for (let i = -5; i <= 5; i++) b.mark(k * 19.5, i * 4, 0.16, 2, '#d9d4c2'); b.box(k * 13.4, 0, 0.35, 48, 0.17, { mat: 'plaster', color: '#8f8f8c', solid: false, soft: 0 }); }
  cab(b, 18, -9, 0.08); cab(b, -21, 6, Math.PI - 0.1); cab(b, 21.5, 11, 0.5); cab(b, -17.6, -13, Math.PI + 0.25, '#2c3038', false);
  // A small maze of barriers, with a way over the top of the newsstand
  for (const [x, z, r] of [[-5.4, -6, 0], [-8.1, -6, 0], [-4.1, -2.2, Math.PI / 2], [-9.2, 0.6, 0.06], [-6.6, 0.8, 0], [-11, -3, Math.PI / 2], [5.4, 5, 0], [8, 5.1, 0.08], [10.2, 2.4, Math.PI / 2], [5, 0.4, 0], [7.6, 0.4, 0]]) barricade(b, x, z, r);
  jersey(b, 9.5, -6, 0.1, 4); jersey(b, 5.6, -8.6, -0.2, 3.4); jersey(b, -8, 6.4, 0.15, 4); jersey(b, 11, 12.5, 1.5, 3);
  b.box(8.6, -13.5, 4.4, 2.4, 2.5, { mat: 'paint', color: '#2f6b4c' }); b.box(8.6, -13.5, 5.2, 3.2, 0.16, { y: 2.5, mat: 'iron', color: '#23282e' }); b.hang('news', 8.6, 2.1, -14.75, 4.2, 0.9, { ry: Math.PI, lit: 0.9 }); b.hang('news', 8.6, 2.1, -12.25, 4.2, 0.9, { lit: 0.9 });
  for (let i = 0; i < 12; i++) b.hang(['p1', 'p2', 'p3'][i % 3], 6.9 + (i % 6) * 0.68, i < 6 ? 1.15 : 0.55, -14.74, 0.5, 0.56, { ry: Math.PI, lit: 0 });
  b.box(5.3, -13.2, 1.5, 1.5, 1.3, { mat: 'wood', color: '#7b5a38' }); b.lamp(8.6, 1.8, -15.6, '#ffd08a', 30);
  hydrant(b, -11.8, 12); hydrant(b, 12, -20); bags(b, -11.4, -11.5, 6); bags(b, 11.6, 7.6, 5);
  lampPost(b, -12.4, -18, 5.6, -Math.PI / 2); lampPost(b, 12.4, 18, 5.6, Math.PI / 2); papers(b, 0, 0, 12, 60);
  // Up and over: a crate to a parked truck, scaffolding on from its roof to a hoarding, and off the top on his leaves
  {
    const tx = -19.2, tz = -4, deck = (x, z, w, d, h) => { b.box(x, z, w, d, 0.14, { y: h - 0.14, mat: 'wood', color: '#8a6a44' }); for (const [a, c] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { b.at('iron', new THREE.CylinderGeometry(0.05, 0.05, h + 1, 6), '#8e959e', { x: x + a * w / 2, y: (h + 1) / 2, z: z + c * d / 2 }); site.drum(x + a * w / 2, z + c * d / 2, 0.08, h - 0.2); } for (const a of [-1, 1]) b.at('iron', new THREE.BoxGeometry(0.05, 0.05, d), '#8e959e', { x: x + a * w / 2, y: h + 0.95, z }); b.at('glow', new THREE.BoxGeometry(w, 0.05, 0.05), '#37e08a', { x, y: h + 0.02, z: z - d / 2 }, 1.2); };
    b.box(tx, tz + 1, 2.5, 5.4, 2.5, { y: 0.8, mat: 'paint', color: '#e4e0d4', soft: 0.03, solid: false }); site.solid(tx, tz + 1, 2.5, 5.4, 3.3);
    b.box(tx, tz - 2.9, 2.3, 1.9, 1.7, { y: 0.5, mat: 'paint', color: '#3b4fd6', soft: 0.08, solid: false }); site.solid(tx, tz - 2.9, 2.3, 1.9, 2.2);
    b.at('iron', new THREE.BoxGeometry(2, 0.3, 7.4), '#1c1f24', { x: tx, y: 0.62, z: tz }); b.at('plain', new THREE.BoxGeometry(2.1, 0.7, 0.06), '#0c1118', { x: tx, y: 1.7, z: tz - 3.86 });
    for (const k of [-1, 1]) { for (const z of [-2.9, 2.6]) { b.at('plain', new THREE.CylinderGeometry(0.46, 0.46, 0.3, 18).rotateZ(Math.PI / 2), '#0d0d10', { x: tx + k * 1.05, y: 0.46, z: tz + z }); b.at('iron', new THREE.CylinderGeometry(0.24, 0.24, 0.32, 12).rotateZ(Math.PI / 2), '#8b9098', { x: tx + k * 1.06, y: 0.46, z: tz + z }); } b.at('glow', new THREE.BoxGeometry(0.4, 0.16, 0.05), '#fff2cf', { x: tx + k * 0.8, y: 0.85, z: tz - 3.87 }, 1.6); b.at('glow', new THREE.BoxGeometry(0.3, 0.2, 0.05), '#ff2a1c', { x: tx + k * 1, y: 1.1, z: tz + 3.72 }, 1.4); }
    b.hang('weekend', tx + 1.27, 2.05, tz + 1, 4.9, 2.18, { ry: Math.PI / 2, lit: 0.75 }); b.hang('weekend', tx - 1.27, 2.05, tz + 1, 4.9, 2.18, { ry: -Math.PI / 2, lit: 0.5 });
    b.box(tx + 2, tz - 2.9, 1.2, 1.2, 1.1, { mat: 'wood', color: '#7b5a38' }); b.box(tx + 2.1, tz - 4.3, 1, 1, 0.6, { mat: 'wood', color: '#6d4c30', ry: 0.3 });
    deck(-15.2, 1.2, 2.6, 3, 4.8); deck(-15.2, 5.8, 2.6, 3, 6.3); deck(-15.2, 10.4, 2.6, 3, 7.8); deck(-15.2, 15.2, 3, 3.4, 9.3);
    for (const k of [-1, 1]) b.at('iron', new THREE.BoxGeometry(0.16, 13.4, 0.16), '#3a4048', { x: -16.95, y: 6.7, z: 15.2 + k * 2.9 }); b.hang('city', -16.8, 11.5, 15.2, 6.6, 3.6, { ry: Math.PI / 2, lit: 1.3, back: { color: '#101014' }, depth: 0.2 }); b.lamp(-14, 11, 15.2, '#6a58ff', 46);
  }
  tower(b, 15.6, -22.6, { h: 9.6, w: 2, color: '#23272e', trim: '#37e08a' });
  b.wells = [-1, 1].map((k) => ({ x: 0, z: k * 16, hw: W / 2, hd: D / 2 }));
  site.spots = { train: { x0: 4.45, x1: 7.45, far: 6, top: DEEP + 2 } };
  return b;
}

// INJ Pass: a white wedge with soft corners on a blue disc
function passMark(x, cx, cy, r) {
  x.fillStyle = '#4a3df0'; x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fill();
  const t = r * 0.5; x.save(); x.shadowColor = 'rgba(10,6,80,.55)'; x.shadowBlur = r * 0.12; x.shadowOffsetY = r * 0.1; x.fillStyle = '#fff'; x.strokeStyle = '#fff'; x.lineJoin = 'round'; x.lineWidth = r * 0.2;
  x.beginPath(); x.moveTo(cx, cy - t * 0.82); x.lineTo(cx + t * 0.9, cy + t * 0.6); x.lineTo(cx - t * 0.9, cy + t * 0.6); x.closePath(); x.fill(); x.stroke(); x.restore();
}
// A seedling as a mark: a stem and two leaves
function sproutMark(x, cx, cy, s, color = '#8df08a') {
  x.save(); x.translate(cx, cy); x.strokeStyle = color; x.fillStyle = color; x.lineWidth = s * 0.13; x.lineCap = 'round';
  x.beginPath(); x.moveTo(0, s * 0.62); x.quadraticCurveTo(-s * 0.06, s * 0.2, 0, -s * 0.1); x.stroke();
  for (const k of [-1, 1]) { x.save(); x.translate(0, -s * 0.08); x.rotate(k * 0.95); x.beginPath(); x.moveTo(0, 0); x.bezierCurveTo(s * 0.34 * k, -s * 0.14, s * 0.3 * k, -s * 0.66, 0, -s * (k < 0 ? 0.62 : 0.8)); x.bezierCurveTo(-s * 0.3 * k, -s * 0.5, -s * 0.24 * k, -s * 0.12, 0, 0); x.fill(); x.restore(); }
  x.restore();
}
// Pip as he really looks: pear of a body, two leaves, big wet eyes, cheeks, a rope round his middle
function pipFace(x, cx, cy, s) {
  x.save(); x.translate(cx, cy); x.lineJoin = x.lineCap = 'round';
  x.strokeStyle = '#2a9a55'; x.lineWidth = s * 0.09; x.beginPath(); x.moveTo(0, -s * 0.86); x.quadraticCurveTo(s * 0.04, -s * 1.06, 0, -s * 1.2); x.stroke();
  for (const k of [-1, 1]) { x.save(); x.translate(0, -s * 1.18); x.rotate(k * 1.05 - 0.08); const g = x.createLinearGradient(0, 0, 0, -s * 0.8); g.addColorStop(0, '#2f9a52'); g.addColorStop(1, '#7ddc82'); x.fillStyle = g; x.beginPath(); x.moveTo(0, 0); x.bezierCurveTo(s * 0.34, -s * 0.12, s * 0.32, -s * 0.62, 0, -s * (k < 0 ? 0.62 : 0.8)); x.bezierCurveTo(-s * 0.32, -s * 0.5, -s * 0.26, -s * 0.1, 0, 0); x.fill(); x.strokeStyle = '#1f7a40'; x.lineWidth = s * 0.022; x.beginPath(); x.moveTo(0, -s * 0.04); x.lineTo(0, -s * (k < 0 ? 0.52 : 0.68)); x.stroke(); x.restore(); }
  const body = x.createRadialGradient(-s * 0.25, -s * 0.35, s * 0.1, 0, 0, s * 1.2); body.addColorStop(0, '#8ff0b4'); body.addColorStop(0.55, '#49c987'); body.addColorStop(1, '#23905a');
  for (const k of [-1, 1]) { x.fillStyle = '#35ad72'; x.beginPath(); x.ellipse(k * s * 0.84, s * 0.2, s * 0.15, s * 0.27, k * -0.5, 0, 7); x.fill(); x.beginPath(); x.ellipse(k * s * 0.3, s * 0.98, s * 0.22, s * 0.14, 0, 0, 7); x.fill(); }
  x.fillStyle = body; x.beginPath(); x.moveTo(0, -s * 0.9); x.bezierCurveTo(s * 0.52, -s * 0.9, s * 0.86, -s * 0.1, s * 0.82, s * 0.36); x.bezierCurveTo(s * 0.78, s * 0.86, s * 0.4, s * 1, 0, s * 1); x.bezierCurveTo(-s * 0.4, s * 1, -s * 0.78, s * 0.86, -s * 0.82, s * 0.36); x.bezierCurveTo(-s * 0.86, -s * 0.1, -s * 0.52, -s * 0.9, 0, -s * 0.9); x.fill();
  x.strokeStyle = '#a8834c'; x.lineWidth = s * 0.07; x.beginPath(); x.moveTo(-s * 0.8, s * 0.48); x.quadraticCurveTo(0, s * 0.74, s * 0.8, s * 0.48); x.stroke(); x.strokeStyle = '#7a5c30'; x.lineWidth = s * 0.02; for (let i = -6; i <= 6; i++) { const px = i * s * 0.12, py = s * (0.61 - (i * i) / 36 * 0.13); x.beginPath(); x.moveTo(px - s * 0.02, py - s * 0.035); x.lineTo(px + s * 0.02, py + s * 0.035); x.stroke(); }
  for (const k of [-1, 1]) { x.fillStyle = '#0c1410'; x.beginPath(); x.ellipse(k * s * 0.3, -s * 0.04, s * 0.15, s * 0.19, 0, 0, 7); x.fill(); x.fillStyle = '#fff'; x.beginPath(); x.arc(k * s * 0.3 - s * 0.045, -s * 0.1, s * 0.06, 0, 7); x.fill(); x.beginPath(); x.arc(k * s * 0.3 + s * 0.05, s * 0.04, s * 0.028, 0, 7); x.fill(); x.fillStyle = 'rgba(255,120,150,.75)'; x.beginPath(); x.ellipse(k * s * 0.5, s * 0.2, s * 0.13, s * 0.08, 0, 0, 7); x.fill(); }
  x.strokeStyle = '#0c1410'; x.lineWidth = s * 0.04; x.beginPath(); x.arc(0, s * 0.14, s * 0.11, 0.25, Math.PI - 0.25); x.stroke();
  x.restore();
}

export function timesSquare(loc, api) {
  // Pack tall posters together, then five landscape slots per row. All
  // thirty designs fit one 4K sheet without repeated canvas resizing.
  const b = new Build(loc, api, { sheet: [2048, 4096] });
  b.art('injc', 1000, 1300, (x, w, h) => {
    x.fillStyle = '#4a2fc4'; x.fillRect(0, 0, w, h); x.strokeStyle = 'rgba(255,255,255,.05)'; x.lineWidth = 90; for (const r of [300, 520, 760]) { x.beginPath(); x.arc(w * 0.7, h * 0.45, r, 2, 4.6); x.stroke(); }
    for (let j = 0; j < 8; j++) for (let i = 0; i < 4; i++) { const X = 20 + i * 262 + (j % 2) * 120, Y = [20, 172, 345, 372, 540, 560, 715, 735][j]; if (j > 6 && i > 2) continue; x.fillStyle = '#1b1530'; x.fillRect(X, Y, 58, 84); x.fillStyle = b.rand() < 0.35 ? '#a08a60' : b.rand() < 0.5 ? '#20242e' : '#39405a'; x.fillRect(X + 6, Y + 6, 46, 72); }
    x.shadowColor = '#2a1a80'; x.shadowBlur = 18; x.translate(w / 2, 0); x.scale(0.74, 1); x.translate(-w / 2, 0);
    const line = (t, y, s, c, f = 700, X = w / 2) => fit(x, t, X, y, w * 0.9, s, `${f} %px ${SANS}`, c, 'center');
    line('Nasdaq Congratulates', 130, 84, '#fff'); middle(x, w / 2, 282, 1400, 260, (g) => { L.canary(g, 110, 140, 130, '#ffd21f'); fit(g, 'canary', 205, 172, 500, 112, `700 %px ${SANS}`, '#fff'); fit(g, 'capital', 205 + g.measureText('canary').width + 34, 172, 500, 112, `300 %px ${SANS}`, '#fff'); });
    line('on the launch of the', 480, 84, '#fff'); line('Canary Staked INJ ETF', 670, 84, '#ffb52b'); line('INJC', 1010, 350, '#ffd21f', 900);
    fit(x, 'INJC', 250, 1160, 200, 66, `700 %px ${SANS}`, '#fff'); fit(x, 'NasdaqListed', 440, 1160, 420, 66, `400 %px ${SANS}`, '#fff');
  });
  const bill = (name, bg, draw) => b.art(name, 600, 1056, (x) => { const w = 300, h = 528; x.scale(2, 2); x.fillStyle = bg; x.fillRect(0, 0, w, h); draw(x, w, h, (t, y, s, c, f = 700, font = SLIM) => fit(x, t, w / 2, y, w * 0.86, s, `${f} %px ${font}`, c, 'center')); });
  bill('p1', '#efe6cc', (x, w, h, line) => { line('MISSING', 70, 64, '#a1221b'); x.fillStyle = '#e2d6b4'; x.fillRect(42, 92, w - 84, 232); x.strokeStyle = '#28241c'; x.lineWidth = 3; x.strokeRect(42, 92, w - 84, 232); pipFace(x, w / 2, 222, 84); line('One seedling', 368, 36, '#28241c'); line('Last seen hauling a headstone', 408, 20, '#28241c', 500); line('Do not approach. He will not stop.', 438, 19, '#28241c', 500); line('Reward: 1 INJ', 494, 34, '#a1221b'); });
  bill('p2', '#0a0a0c', (x, w, h, line) => { line('24 / 7', 150, 120, '#ffcf1f'); line('Markets that', 260, 40, '#fff', 500); line('never close', 306, 40, '#fff', 500); line('Neither do their eyes', 380, 26, '#9aa0ae', 500); L.injective(x, w / 2, 462, 62, '#3b6bff'); });
  bill('p3', '#5a1ed6', (x, w, h, line) => { line('NINJA', 110, 84, '#fff'); line('PASS', 190, 84, '#ffd21f'); line('Holders go first', 290, 34, '#fff', 500); line('Everybody else', 360, 26, '#d9ccff', 500); line('goes eventually', 394, 26, '#d9ccff', 500); line('Admit one. Alive.', 480, 24, '#ffd21f', 500); });
  b.art('etf', 800, 992, (x, w, h) => { const g = x.createLinearGradient(0, 0, w, h); g.addColorStop(0, '#12105a'); g.addColorStop(1, '#5d41ff'); x.fillStyle = g; x.fillRect(0, 0, w, h); L.injective(x, w / 2, h * 0.34, w * 0.56); middle(x, w / 2, h * 0.715, w, h * 0.3, (g, W, H) => fit(g, 'Injective', W / 2, H * 0.7, w * 0.8, h * 0.19, `400 %px ${SERIF}`, '#fff', 'center')); middle(x, w / 2, h * 0.875, w, h * 0.2, (g, W, H) => fit(g, 'Still not dead', W / 2, H * 0.7, w * 0.8, h * 0.09, `500 %px ${SLIM}`, '#cfc8ff', 'center')); });
  b.art('city', 1400, 756, cityNeverSleeps); b.art('win', 512, 640, (x, w, h) => windows(x, w, h, b.rand));
  b.art('canary', 960, 600, (x, w, h) => { x.fillStyle = '#ffce1f'; x.fillRect(0, 0, w, h); middle(x, w / 2, h / 2, w * 1.2, h, (g) => lockup(g, 200, '#231b52')); });
  paintCampaigns(b, pipFace, 'tower', 600, 780);
  b.art('dead', 480, 300, (x, w, h) => { x.fillStyle = '#050810'; x.fillRect(0, 0, w, h); fit(x, 'Dead Chain', w / 2, h * 0.5, w * 0.86, 110, `700 %px ${GOTHIC}`, '#e6edf5', 'center'); x.strokeStyle = '#7a6dff'; x.lineWidth = 5; x.beginPath(); x.moveTo(30, 200); x.lineTo(200, 200); x.lineTo(215, 170); x.lineTo(235, 235); x.lineTo(255, 190); x.lineTo(270, 200); x.lineTo(450, 200); x.stroke(); fit(x, 'A musical', w / 2, h * 0.9, 200, 40, `500 %px ${SLIM}`, '#a79fff', 'center'); });
  // What the windows at street level show: the news, and a word from the neighbours
  const news = (name, bg, draw) => b.art(name, 480, 320, (x, w, h) => { if (Array.isArray(bg)) { const g = x.createLinearGradient(0, 0, w, h); g.addColorStop(0, bg[0]); g.addColorStop(1, bg[1]); x.fillStyle = g; } else x.fillStyle = bg; x.fillRect(0, 0, w, h); draw(x, w, h, (t, y, s, c, f = 700, font = SLIM) => fit(x, t, w / 2, y, w * 0.88, s, `${f} %px ${font}`, c, 'center')); });
  const mast = (x, w, t, c = '#c81f2b') => { x.fillStyle = c; x.fillRect(0, 0, w, 62); fit(x, t, w / 2, 46, w * 0.9, 40, `700 %px ${SLIM}`, '#fff', 'center'); };
  news('n1', '#f4efe2', (x, w, h, line) => { mast(x, w, 'THE INJECTIVE DAILY', '#16181d'); line('Chain pronounced dead', 136, 58, '#16181d', 700, SERIF); line('for the 14th time', 196, 58, '#16181d', 700, SERIF); line('Blocks keep arriving anyway, one every 0.64 s', 254, 26, '#5a5448', 500); line('Page 2: who keeps writing these obituaries', 292, 20, '#8a8272', 500); });
  news('n2', '#0c0d12', (x, w, h, line) => { mast(x, w, 'BREAKING'); line('Funeral postponed', 150, 68, '#fff'); line('again', 214, 68, '#ffcf1f'); line('Mourners are asked to keep their INJ', 270, 26, '#b9bdc8', 500); });
  news('n3', ['#2a0a05', '#c8411a'], (x, w, h, line) => { line('BURN AUCTION', 96, 70, '#ffe2a8'); line('Every week a little more INJ', 170, 34, '#fff', 500); line('is gone for good', 212, 34, '#fff', 500); line('Bring nothing. Leave with less.', 280, 24, '#ffc9a0', 500); });
  news('n4', ['#12105a', '#3b6bff'], (x, w, h, line) => { L.injective(x, w / 2, 86, 110); line('Native EVM is live', 196, 56, '#fff'); line('So is everybody on this street. More or less.', 252, 24, '#cfd8ff', 500); });
  news('n5', '#101820', (x, w, h, line) => { mast(x, w, 'TONIGHT ON THE PLANET', '#19b8cc'); line('Snow. Zombies by evening.', 140, 44, '#fff'); line('Gas: next to nothing', 196, 38, '#8ff0ff', 500); line('Finality: before you finish this sentence', 250, 24, '#9aa7b4', 500); line('Seedlings: one, and he will not stop', 286, 22, '#9aa7b4', 500); });
  news('n6', '#0b0d14', (x, w, h, line) => { L.helix(x, w / 2, 104, 150); line('Helix', 210, 60, '#fff', 700, SANS); line('Trade anything. Even this.', 262, 28, '#8fd0ff', 500); });
  // INJ Pass: their white wedge on its blue disc, and a beam of light through it
  news('n7', '#050507', (x, w, h, line) => {
    const g = x.createLinearGradient(0, 0, w, 0); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.3, '#fff'); g.addColorStop(0.36, 'rgba(255,255,255,0)'); g.addColorStop(0.64, 'rgba(255,90,90,0)'); g.addColorStop(0.7, '#ff5a5a'); g.addColorStop(0.8, '#ffe14a'); g.addColorStop(0.9, '#4ad0ff'); g.addColorStop(1, 'rgba(120,90,255,0)');
    x.fillStyle = g; x.fillRect(0, 96, w, 5); x.fillStyle = 'rgba(255,255,255,.05)'; x.beginPath(); x.moveTo(w / 2, 8); x.lineTo(w / 2 + 150, 190); x.lineTo(w / 2 - 150, 190); x.fill();
    passMark(x, w / 2, 100, 74);
    line('INJ Pass', 214, 62, '#fff', 700, SANS); line('Your primary agent wallet on Injective', 256, 25, '#b9b4ff', 500); line('One pass. Every ninja gets in.', 292, 22, '#7f7d92', 500); });
  news('n8', '#eef5e6', (x, w, h, line) => { L.talis(x, w / 2, 104, 150, '#1c2a16'); line('Talis', 210, 60, '#1c2a16', 700, SANS); line('Art for the afterlife', 262, 28, '#4a6a3a', 500); });
  news('n9', '#17130a', (x, w, h, line) => { L.choice(x, w / 2, 84, 96); line('Choice', 216, 62, '#fbbf12', 700, SANS); line('Every route. One swap. Mind the pool.', 266, 26, '#e8dcb8', 500); });
  // Renzu: every lens on Injective. A lens over a row of numbers, and one of them read out
  news('rz', ['#07090f', '#132a4a'], (x, w, h, line) => {
    x.font = `500 19px ${SANS}`; x.textAlign = 'left'; x.fillStyle = 'rgba(140,190,255,.28)';
    for (let r = 0; r < 5; r++) x.fillText('0x7a3f 12.4 INJ  +2.6k  1.2 BTC  10x  0x91c4 55.7k  PAXG  8x  0x3e0b', -30 - r * 46, 34 + r * 30);
    x.fillStyle = 'rgba(10,18,34,.9)'; x.beginPath(); x.arc(w / 2, 92, 62, 0, 7); x.fill();
    x.strokeStyle = '#6fd3ff'; x.lineWidth = 9; x.beginPath(); x.arc(w / 2, 92, 62, 0, 7); x.stroke();
    x.lineCap = 'round'; x.lineWidth = 13; x.beginPath(); x.moveTo(w / 2 + 46, 138); x.lineTo(w / 2 + 84, 176); x.stroke();
    fit(x, '+$2.6k', w / 2, 106, 104, 40, `700 %px ${SANS}`, '#8dffb4', 'center');
    line('Renzu', 232, 66, '#fff', 700, SANS); line('Every lens on Injective', 272, 27, '#9fd8ff', 500); line('renzu.xyz', 304, 22, '#6f89a8', 500); });
  // Sprout.Fun, twice and not the same twice
  news('s1', ['#0b2a17', '#1f7a3f'], (x, w, h, line) => { for (let i = 0; i < 26; i++) { x.fillStyle = `rgba(160,255,170,${0.05 + (i % 5) * 0.03})`; x.beginPath(); x.arc((i * 97) % w, (i * 61) % h, 3 + (i % 4) * 3, 0, 7); x.fill(); } sproutMark(x, w / 2, 112, 92); line('Sprout.Fun', 220, 70, '#eaffd8', 700, SANS); line('Plant a token. Watch it grow.', 266, 28, '#b6f5a8', 500); line('Launchpad on Injective', 298, 20, '#7fcf86', 500); });
  news('s2', '#f2ffd9', (x, w, h, line) => { x.fillStyle = '#1f7a3f'; x.fillRect(0, h - 74, w, 74); x.fillStyle = '#3d2a17'; x.fillRect(0, h - 84, w, 12); for (let i = 0; i < 5; i++) sproutMark(x, 60 + i * 90, h - 96 - i * 26, 22 + i * 11, i === 4 ? '#1f9a48' : '#6cc777'); x.textAlign = 'left'; fit(x, 'From seed', 26, 70, 250, 54, `700 %px ${SANS}`, '#143d22'); fit(x, 'to the moon', 26, 126, 260, 54, `700 %px ${SANS}`, '#1f9a48'); fit(x, 'in one block', 26, 160, 200, 24, `500 %px ${SLIM}`, '#3f6a47'); line('SPROUT.FUN', h - 22, 44, '#f2ffd9', 700, SANS); });
  // QUNT, the memecoin, and Benny, whose face is on it
  news('q1', ['#0a0f24', '#172a6a'], (x, w, h, line) => { x.strokeStyle = 'rgba(120,160,255,.16)'; x.lineWidth = 1; for (let i = 0; i < 12; i++) { x.beginPath(); x.moveTo(i * 44, 0); x.lineTo(i * 44, h); x.stroke(); } x.strokeStyle = '#3dfc9c'; x.lineWidth = 4; x.beginPath(); [[0, 150], [70, 128], [130, 140], [210, 92], [280, 104], [360, 54], [480, 20]].forEach(([px, py], i) => x[i ? 'lineTo' : 'moveTo'](px, py)); x.stroke();
    quntCoin(x, 70, 96, 34, -0.25); quntCoin(x, w - 76, 70, 28, 0.2); quntCoin(x, w - 120, 150, 20, -0.1); x.save(); x.beginPath(); x.rect(0, 0, w, 178); x.clip(); benny(x, w / 2, 84, 56, 'smirk'); x.restore();
    line('BENNY · $QUNT', 226, 56, '#ffd24a', 700, SANS); line('The memecoin that would not stay buried.', 266, 24, '#9ec2ff', 500); line('Dead. Still holding.', 298, 20, '#3dfc9c', 500); });
  // And the call for ambassadors, which never closes
  news('a1', ['#07123a', '#0a66e0'], (x, w, h, line) => { x.fillStyle = 'rgba(255,255,255,.07)'; for (let i = 0; i < 5; i++) { x.beginPath(); x.arc(w - 40, 40, 60 + i * 62, 0, 7); x.fill(); } L.injective(x, 78, 84, 96); x.fillStyle = '#19e6a0'; x.beginPath(); x.roundRect(150, 44, 200, 40, 20); x.fill(); fit(x, 'APPLICATIONS OPEN', 250, 72, 180, 24, `700 %px ${SLIM}`, '#062a1c', 'center'); fit(x, 'Now recruiting', 150, 128, 300, 34, `500 %px ${SLIM}`, '#cfe2ff'); line('INJECTIVE', 204, 62, '#fff', 700, SANS); line('AMBASSADORS', 258, 62, '#7fe9ff', 700, SANS); line('Spread the word. The living need to hear it.', 298, 21, '#cfe2ff', 500); });
  paintCampaigns(b, pipFace, 'street', 768, 448);
  b.art('nasdaq', 1000, 190, (x, w, h) => { x.fillStyle = '#0a0a0c'; x.fillRect(0, 0, w, h); L.exchange(x, w * 0.24, h / 2, 130); fit(x, 'Nasdaq', w * 0.34, h * 0.69, w * 0.5, 130, `400 %px ${SANS}`, '#fff'); });
  b.art('police', 256, 64, (x, w, h) => { x.fillStyle = '#e9edf2'; x.fillRect(0, 0, w, h); fit(x, 'NIGHT WATCH', w / 2, 46, w * 0.9, 42, `700 %px ${SLIM}`, '#1b3d8f', 'center'); });
  b.art('dogs', 256, 78, (x, w, h) => { x.fillStyle = '#c8281e'; x.fillRect(0, 0, w, h); fit(x, 'HOT WALLETS', w / 2, 54, w * 0.9, 51, `700 %px ${SLIM}`, '#ffe26a', 'center'); });
  b.site.broadcast = { value: -100 };
  b.prepareMarquee = prepareMarquee;
  // Streets
  b.pave(0, -2, 13, 58, { tile: 2, gap: 0, miss: 0, color: ['#25272d', '#292b31', '#222429'], ragged: 0.4 }); for (const k of [-1, 1]) b.pave(k * 11.5, 0, 10, 56, { tile: 1.5, color: ['#707277', '#7a7c81', '#63656a'] });
  for (let i = 0; i < 9; i++) b.mark(0, -29 + i * 3.6, 0.18, 1.9, '#e2ddca'); for (let i = 0; i < 9; i++) b.mark(-5.6 + i * 1.4, -17, 0.7, 3.2, '#d8d4c6');
  for (const k of [-1, 1]) b.box(k * 6.5, -3, 0.3, 50, 0.17, { mat: 'plaster', color: '#8f8f8c', solid: false, soft: 0 });
  // The tower
  const tz = 24; b.drum(0, tz, 5.6, 25, { mat: 'plain', color: '#2c2a3c', sides: 48 });
  b.hang('injc', 0, 14.9, tz - 5.75, 13.4, 17.4, { ry: Math.PI, curve: 5.75, lit: 1.15 });
  b.parts.lit.at(-1).userData = { channel: 1, poster: 'injc' };
  b.hang('nasdaq', 0, 4.7, tz - 5.85, 13.4, 2.55, { ry: Math.PI, curve: 5.85, lit: 1 });
  b.tape(0, 2.95, tz, 25, 0.62, { curve: 5.95, ry: Math.PI }); for (let i = -3; i <= 3; i++) { const a = i * 0.28; b.hang(['p1', 'p2', 'p3'][(i + 3) % 3], Math.sin(a) * 5.64, 1.3, tz - Math.cos(a) * 5.64, 1.25, 2.2, { ry: Math.PI - a, lit: 0.95, back: { color: '#101116' }, depth: 0.05 }); }
  b.lamp(0, 5, tz - 8, '#7a58ff', 130); b.lamp(0, 2.2, tz - 8.5, '#ffcf1f', 40);
  // Blocks on both sides, hung with screens, all one height. Up the back of each row there is a way to the roofs,
  // a step at a time: a skip, a container, then scaffolding all the way along
  for (const s of [-1, 1]) {
    const X = s * 26.7, STEPS = [[-25.5, 1.5], [-21.5, 3.1], [-17, 4.8], [-12.5, 6.5], [-8, 8.2], [-3.5, 9.9], [1, 11.6], [5.5, 13.3], [10, 14.8], [14.5, 16]];
    STEPS.forEach(([z, top], i) => {
      if (i === 0) { b.box(X, z, 2.6, 3.4, top, { mat: 'iron', color: '#2f5a3a', soft: 0.06 }); b.at('iron', new THREE.BoxGeometry(2.7, 0.08, 3.5), '#1f3d28', { x: X, y: top + 0.03, z }); }
      else if (i === 1) { b.box(X, z, 2.6, 4, top, { mat: 'paint', color: s > 0 ? '#a3341f' : '#1f4d8a', soft: 0.03 }); for (let k = -3; k <= 3; k++) b.at('paint', new THREE.BoxGeometry(0.05, top - 0.3, 0.08), '#141416', { x: X - s * 1.31, y: top / 2, z: z + k * 0.55 }); }
      else {
        b.box(X, z, 3.6, 4.3, 0.22, { y: top - 0.22, mat: 'wood', color: ['#6b4a2a', '#7a5632'][i % 2], soft: 0.02 });
        for (const kx of [-1, 1]) for (const kz of [-1, 1]) b.at('iron', new THREE.CylinderGeometry(0.05, 0.05, top, 6), '#8a8f99', { x: X + kx * 1.7, y: top / 2, z: z + kz * 2.05 });
        b.at('iron', new THREE.CylinderGeometry(0.035, 0.035, Math.hypot(4.1, top * 0.5), 5).rotateX(Math.atan2(4.1, top * 0.5)), '#6f747d', { x: X + s * 1.7, y: top * 0.62, z });
        b.at('glow', new THREE.BoxGeometry(2.6, 0.04, 0.06), i % 2 ? '#ffcf1f' : '#ff5a3a', { x: X, y: top + 0.01, z: z - 2.1 }, 0.9);
      }
    });
    b.lamp(X, 4, -20, '#ffcf1f', 30); b.lamp(X, 12, 3, '#ff8a3a', 30);
  }
  const ROOF = 16, SHOP = ['n1', 'n6', 's1', 'n2', 'n7', 'n3', 'q1', 'n4', 'n8', 'n9', 'a1', 'n5', 'rz', 's2', 'n1', 'n3', 'n7', 'n5'], BIG = [['city', 1.85], ['canary', 1.6], ['dead', 1.6], ['etf', 0.81]];
  [[-20.5, -17, 8, 15], [-21, 0, 8, 13], [-19.5, 15, 8, 12], [20.5, -18, 8, 13], [21, -2, 8, 14], [19.5, 14, 8, 13]].forEach(([x, z, w, d], i) => {
    const h = ROOF - 0.5, s = Math.sign(x), X = x - s * (w / 2 + 0.06), ry = -s * Math.PI / 2;
    b.box(x, z, w, d, h, { mat: 'plain', color: b.pick(['#2a2f38', '#33302f', '#262b36']), soft: 0 });
    for (let k = 0; k < 2; k++) b.hang('win', X, (k + 0.5) * h / 2, z, d * 0.96, h / 2, { ry, lit: 0.55 });
    b.box(x, z, w + 0.5, d + 0.3, 0.5, { y: h, mat: 'stone', color: '#3a3f48', soft: 0 });
    const ad = [['city', 10.5, 5.7, 8.6], ['etf', 6.4, 8, 9.4], ['dead', 8, 5, 8], ['canary', 8, 5, 10], ['city', 10, 5.4, 8.6], ['etf', 6.4, 8, 9.6]][i]; b.hang(ad[0], X - s * 0.5, ad[3], z, ad[1], ad[2], { ry, lit: 1.25, back: {}, depth: 0.4 });
    if (ad[1] > ad[2]) b.parts.lit.at(-1).userData = { channel: 2 + i, poster: ad[0] };
    b.tape(X - s * 0.3, 4, z, d, 0.7, { ry }); for (let k = -1; k <= 1; k++) b.hang(SHOP[i * 3 + k + 1], X - s * 0.02, 1.5, z + k * d * 0.31, d * 0.26, 2.3, { ry, lit: 0.95, back: { color: '#101116' }, depth: 0.05 });
    b.lamp(X - s * 3, 5, z, ['#6a58ff', '#8f7cff', '#9aa8ff', '#ffd45a', '#6a58ff', '#8f7cff'][i], 80);
    // Up top: a wall of lights along the street with one gap and a plank through it, and a hoarding across each end that has a neighbour
    const E = x - s * w / 2, len = (d - 2.4) / 2;
    for (const k of [-1, 1]) { const zc = z + k * (1.2 + len / 2); b.box(E + s * 0.3, zc, 0.5, len + 0.3, 3, { y: ROOF, mat: 'plain', color: '#14161b', soft: 0 }); for (const yy of [0.55, 1.5, 2.45]) b.tape(E + s * 0.03, ROOF + yy, zc, len, 0.7, { ry }); }
    b.box(E - s * 0.75, z, 2.7, 1.3, 0.14, { y: ROOF - 0.02, mat: 'wood', color: '#8a6a44' }); for (const k of [-1, 1]) b.at('glow', new THREE.BoxGeometry(2.7, 0.05, 0.05), '#ffcf1f', { x: E - s * 0.75, y: ROOF + 0.13, z: z + k * 0.62 }, 1.2);
    for (const k of [-1, 1]) { if ((k < 0 && i % 3 === 0) || (k > 0 && i % 3 === 2)) continue; const zc = z + k * (d / 2 - 0.25), [art, asp] = BIG[(i + (k > 0 ? 1 : 0)) % 4], W = w + 0.5, aw = Math.min(W - 0.4, 5.4 * asp);
      b.box(x, zc, W, 0.5, 6, { y: ROOF, mat: 'plain', color: '#14161b', soft: 0 }); for (const f of [-1, 1]) b.hang(art, x, ROOF + 3.05, zc + f * 0.27, aw, 5.4, { ry: f > 0 ? 0 : Math.PI, lit: 1.15 });
      for (const q of [-1, 1]) b.at('iron', new THREE.BoxGeometry(0.12, 2.4, 0.12), '#3a4048', { x: x + q * 2.6, y: ROOF + 1.1, z: zc - k * 0.9, rx: k * 0.75 }); }
    if (i % 2 === 0) { const tx = x + s * 1.7, t2 = z + (i % 3 === 2 ? 2.4 : -1.5); for (const [a, c] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) b.at('iron', new THREE.CylinderGeometry(0.07, 0.07, 1.6, 6), '#3a4048', { x: tx + a * 0.9, y: ROOF + 0.8, z: t2 + c * 0.9 }); b.drum(tx, t2, 1.4, 2.6, { y: ROOF + 1.6, mat: 'wood', color: '#6d4c30', sides: 20 }); b.at('iron', new THREE.ConeGeometry(1.55, 0.9, 20), '#2a2e35', { x: tx, y: ROOF + 4.65, z: t2 }); for (const yy of [0.5, 1.9]) b.at('iron', new THREE.TorusGeometry(1.42, 0.04, 6, 24).rotateX(Math.PI / 2), '#2a2e35', { x: tx, y: ROOF + 1.6 + yy, z: t2 }); b.site.drum(tx, t2, 1.2, ROOF + 1.6, ROOF - 0.2); }
    else { b.box(x + s * 1.6, z - 2, 2.2, 1.5, 1.1, { y: ROOF, mat: 'iron', color: '#59606a' }); b.box(x + s * 1.9, z + 1.6, 1.4, 1.4, 1.9, { y: ROOF, mat: 'iron', color: '#4a5059' }); b.at('iron', new THREE.CylinderGeometry(0.04, 0.06, 5, 6), '#8e959e', { x: x + s * 2.8, y: ROOF + 2.5, z: z + 3.2 }); b.at('glow', new THREE.SphereGeometry(0.1, 8, 6), '#ff4038', { x: x + s * 2.8, y: ROOF + 5.05, z: z + 3.2 }, 2); }
  });
  // Round the back of the tower, a walkway that joins the scaffolding on either side; and a mast on top
  { const at = (a, r) => [Math.sin(a) * r, tz + Math.cos(a) * r], LOW = 11, TOP = 25;
    for (let i = 0; i < 8; i++) { const a = (-105 + i * 30) * Math.PI / 180, [x, z] = at(a, 6.55); b.box(x, z, 4.05, 1.9, 0.3, { y: LOW - 0.3, ry: a, mat: 'iron', color: '#23272e', soft: 0 }); const [gx, gz] = at(a, 7.48); b.at('glow', new THREE.BoxGeometry(4.02, 0.07, 0.07), '#7a58ff', { x: gx, y: LOW - 0.04, z: gz, ry: a }, 1.3); const [kx, kz] = at(a, 6.3); b.at('iron', new THREE.BoxGeometry(0.14, 1.9, 0.14), '#3a4048', { x: kx, y: LOW - 1.1, z: kz, ry: a, rx: -0.75 }); }
    b.at('glow', new THREE.TorusGeometry(5.5, 0.07, 6, 64).rotateX(Math.PI / 2), '#ffcf1f', { x: 0, y: TOP + 0.06, z: tz }, 1.4); b.at('iron', new THREE.CylinderGeometry(0.1, 0.18, 6, 8), '#8e959e', { x: 0, y: TOP + 3, z: tz }); b.site.drum(0, tz, 0.3, TOP + 6, TOP); b.at('glow', new THREE.SphereGeometry(0.22, 10, 8), '#ff4038', { x: 0, y: TOP + 6.1, z: tz }, 2.4); b.lamp(0, TOP + 4.6, tz, '#ffcf1f', 24);
    for (const k of [-1, 1]) { const a = k * 1.25, [x, z] = at(a + Math.PI, 5.62); b.at('glow', new THREE.BoxGeometry(0.5, 0.06, 2.2), '#ffcf1f', { x: x * 0.82, y: TOP + 0.05, z: tz + (z - tz) * 0.82, ry: a + Math.PI }, 1.4); } } // two marks on the roof: run off here
  // The red steps, and the way on from the top of them
  b.box(0, 0, 8.6, 0.5, 1.2, { mat: 'plain', color: '#8f1b22' }); b.stairs(0, 0.2, 8.4, 9, 0.46, 0.85, { color: '#c81f2b', mat: 'plain', y: 0.75 }); b.site.solids.pop();
  for (let i = 0; i < 9; i++) { b.site.solid(0, 0.2 + (i + 0.5) * 0.85, 8.4, 0.87, 0.75 + (i + 1) * 0.46); b.at('glow', new THREE.BoxGeometry(8.4, 0.05, 0.04), '#ff4a52', { y: 0.72 + (i + 1) * 0.46, z: 0.18 + i * 0.85 }, 1.1); }
  b.box(0, 9.2, 8.4, 2.6, 4.9, { mat: 'plain', color: '#9d1a24' }); b.lamp(0, 3, -2, '#ff5a50', 40);
  for (const k of [-1, 1]) { // scaffolding
    const deck = (x, z, w, d, h) => { b.box(x, z, w, d, 0.14, { y: h - 0.14, mat: 'wood', color: '#8a6a44' }); for (const [a, c] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { b.at('iron', new THREE.CylinderGeometry(0.05, 0.05, h + 1, 6), '#8e959e', { x: x + a * w / 2, y: (h + 1) / 2, z: z + c * d / 2 }); b.site.drum(x + a * w / 2, z + c * d / 2, 0.08, h - 0.2); } for (const a of [-1, 1]) b.at('iron', new THREE.BoxGeometry(0.05, 0.05, d), '#8e959e', { x: x + a * w / 2, y: h + 0.95, z }); };
    deck(k * 9.5, 8.5, 2.6, 5, 4.6); deck(k * 12.4, 1.8, 2.8, 5.4, 3.6); deck(k * 10.6, -4.4, 2.6, 4, 2.6); deck(k * 9.2, 14, 2.6, 3.4, 6.2); deck(k * 8.9, 18.2, 2.6, 3.4, 7.8); deck(k * 8.5, 22.4, 2.6, 3.4, 9.4); for (let i = 0; i < 9; i++) deck(k * 8.5, i % 2 ? 22.4 : 26, 2.6, 3.4, 11 + i * 1.6); // and on up, to and fro, to the top of the tower b.box(k * 9.6, -8.4, 1.6, 1.6, 1.25, { mat: 'wood', color: '#84603c' });
  }
  cab(b, -3, -11, 0.05); cab(b, 3.1, -7, Math.PI); cab(b, 3.2, -23, Math.PI + 0.2); cab(b, -3.2, -25, -0.3, '#1c2028', false);
  b.box(-10.5, -15, 2.2, 2.2, 2.4, { mat: 'paint', color: '#d8dee6' }); b.box(-10.5, -15, 2.5, 2.5, 0.2, { y: 2.4, mat: 'paint', color: '#2b5fc4' }); b.hang('police', -9.38, 2.05, -15, 2, 0.5, { ry: Math.PI / 2, lit: 0.9 }); b.hang('police', -10.5, 2.05, -16.12, 2, 0.5, { ry: Math.PI, lit: 0.9 }); b.at('plain', new THREE.BoxGeometry(2.24, 0.8, 1.5), '#0e141c', { x: -10.5, y: 1.35, z: -15 });
  b.box(10.4, -14, 1.1, 2.4, 1.15, { mat: 'paint', color: '#b9bec6' }); b.hang('dogs', 9.83, 0.75, -14, 2.2, 0.7, { ry: -Math.PI / 2, lit: 0.8 }); b.drum(10.4, -14, 0.05, 1.6, { y: 1.1, mat: 'iron', color: '#888', solid: false, sides: 6 }); b.at('paint', new THREE.ConeGeometry(1.5, 0.6, 8), (x, y, z, c) => c.set(Math.floor(Math.atan2(z + 14, x - 10.4) / 0.785) % 2 ? '#e8c32a' : '#c8281e'), { x: 10.4, y: 2.9, z: -14 });
  for (const [x, z, r] of [[-1.2, -15, 0], [1.4, -15, 0], [-4, -19.5, 0.1], [4, -2, Math.PI / 2], [-4.6, -4, Math.PI / 2], [0, -19.6, 0]]) barricade(b, x, z, r);
  jersey(b, -8.6, -22, 1.3, 3.4); jersey(b, 8.4, -20, 1.8, 3.4); hydrant(b, 7.5, -10); hydrant(b, -7.4, 13); bags(b, -14.5, -9, 5); bags(b, 14.6, 6, 6);
  lampPost(b, -7.3, -19, 6, Math.PI / 2); lampPost(b, 7.3, -1, 6, -Math.PI / 2); papers(b, 0, -8, 16, 80);
  // Two news-stands to go over, with today's paper on the front
  for (const [x, z, k, n] of [[9.8, -27, -1, 'n1'], [-9.8, -29, 1, 'n2']]) { b.box(x, z, 1.7, 3, 2.3, { mat: 'paint', color: '#2c5a3a' }); b.box(x + k * 0.2, z, 2.5, 3.4, 0.14, { y: 2.3, mat: 'paint', color: '#1d3d28', rz: -k * 0.08 }); b.hang(n, x + k * 0.86, 1.35, z, 2.3, 1.5, { ry: k * Math.PI / 2, lit: 0.9 }); b.box(x + k * 1.3, z, 0.7, 2.6, 0.7, { mat: 'wood', color: '#6d4c30' }); }
  b.site.spots = { top: { x: 0, z: tz, r: 5.7, y: 25 } };
  return b;
}

export function wallStreet(loc, api) {
  const b = new Build(loc, api, { sheet: [2048, 1024] });
  b.art('heat1', 640, 480, (x, w, h) => wallOf(x, w, h, 0)).art('heat2', 640, 480, (x, w, h) => wallOf(x, w, h, 11));
  for (const n of [1, 2, 3]) b.art(`chart${n}`, 600, 408, (x, w, h) => { chart(x, 0, 0, w, h, b.rand, { start: [0, 0.1, 0.2, 0.06][n], n: 30 }); fit(x, ['', 'INJ', 'NINJA', 'QUNT'][n], 20, 52, 260, 48, `700 %px ${SLIM}`, '#ffb938'); fit(x, ['', '$217.00', '$0.69', '$4.20'][n], 20, 96, 260, 40, `700 %px ${SLIM}`, '#fff'); fit(x, ['', '▲ 4,507%', '▲ 1,337%', '▲ 690%'][n], 20, 134, 260, 32, `700 %px ${SLIM}`, '#2fe596'); });
  b.art('nyse', 520, 230, (x, w, h) => { x.fillStyle = '#0c2a52'; x.fillRect(0, 0, w, h); fit(x, 'NYSE', w / 2, h * 0.78, w * 0.9, 190, `700 %px ${SERIF}`, '#fff', 'center'); });
  b.art('frieze', 900, 100, (x, w, h) => { x.fillStyle = '#a9a496'; x.fillRect(0, 0, w, h); fit(x, 'DEAD STOCK EXCHANGE', w / 2, 74, w * 0.94, 78, `700 %px ${SERIF}`, '#3a362e', 'center'); });
  b.art('clock', 300, 100, (x, w, h) => { x.fillStyle = '#060606'; x.fillRect(0, 0, w, h); fit(x, '9:52:38', w / 2, 78, w * 0.9, 86, `700 %px ${SLIM}`, '#ff3a2c', 'center'); });
  b.art('bell', 460, 220, (x, w, h) => { x.fillStyle = '#1a1408'; x.fillRect(0, 0, w, h); x.strokeStyle = '#d9a63a'; x.lineWidth = 6; x.strokeRect(10, 10, w - 20, h - 20); fit(x, 'THE OPENING BELL', w / 2, 84, w * 0.84, 62, `700 %px ${SERIF}`, '#f0cf7a', 'center'); fit(x, 'Ring it and see who is still standing', w / 2, 140, w * 0.82, 34, `500 %px ${SLIM}`, '#d8c9a0', 'center'); fit(x, 'Markets open at 9:30. They never closed.', w / 2, 182, w * 0.8, 26, `500 %px ${SLIM}`, '#8f8160', 'center'); });
  b.art('closed', 420, 160, (x, w, h) => { x.fillStyle = '#f2ead6'; x.fillRect(0, 0, w, h); fit(x, 'MARKET CLOSED', w / 2, 70, w * 0.9, 64, `700 %px ${SLIM}`, '#a1221b', 'center'); fit(x, 'Try a chain that is open', w / 2, 126, w * 0.9, 40, `500 %px ${SLIM}`, '#28241c', 'center'); });
  const screens = ['heat1', 'chart1', 'heat2', 'chart2', 'chart3'];
  b.pave(0, 0, 46, 46, { tile: 1.6, round: true, color: ['#4d4a48', '#5a5653', '#3f3d3e'], miss: 0.06 });
  b.mark(0, 0, 0.14, 40, '#b48a3a', { lift: 0.06 }); b.mark(0, 0, 40, 0.14, '#b48a3a', { lift: 0.06 });
  // Trading posts: round desks under a crown of screens. A desk, a post, the next desk
  const post = (x, z, r = 2.3) => {
    b.drum(x, z, r + 0.95, 1.1, { mat: 'wood', color: '#5a3a26', sides: 28 }); b.drum(x, z, r, 2.75, { mat: 'plain', color: '#2a2d34', sides: 28 }); b.drum(x, z, r + 1.0, 0.07, { y: 1.09, mat: 'plain', color: '#16181d', solid: false, sides: 28 });
    b.tape(x, 2.45, z, Math.PI * 2 * (r + 0.06), 0.45, { curve: r + 0.06 }); b.box(x, z - r - 0.1, 0.9, 0.16, 0.62, { y: 2.14, mat: 'plain', color: '#15171c', solid: false, soft: 0.04 }); const n = 10;
    for (let i = 0; i < n; i++) { const a = (i / n) * 6.283; if (b.r() < 0.1) continue; b.hang(b.pick(screens), x + Math.sin(a) * (r + 0.22), 1.75, z + Math.cos(a) * (r + 0.22), 1.25, 0.82, { ry: a, rx: -0.08 + b.r(0.1, -0.05), rz: b.r(0.1, -0.1), back: {}, lit: b.r() < 0.12 ? 0.1 : 1.15 }); if (i % 2) b.hang(b.pick(screens), x + Math.sin(a) * (r - 0.4), 4.1, z + Math.cos(a) * (r - 0.4), 1.9, 1.2, { ry: a, rx: 0.2, rz: b.r(0.12, -0.12), back: {}, lit: 1.2 }); }
    b.drum(x, z, 0.16, 5, { mat: 'iron', color: '#23272e', sides: 10, solid: false }); b.site.drum(x, z, 0.3, 6); b.lamp(x, 3.4, z + r + 1.6, '#9fc4ff', 46);
  };
  post(-9, -5); post(9, -6); post(0, 5, 2.6);
  // Rigging overhead, with screens hanging off it at every angle
  for (const [x, z] of [[-15, -14], [15, -14], [-15, 12], [15, 12]]) { b.box(x, z, 0.9, 0.9, 9, { mat: 'iron', color: '#23272e' }); b.box(x, z, 1.6, 1.6, 1.1, { mat: 'plaster', color: '#6c6a66' }); }
  const truss = (x0, z0, x1, z1, y) => { const n = 10, d = V(x1 - x0, 0, z1 - z0), l = d.length(); d.normalize(); for (const [o, h] of [[-0.25, 0], [0.25, 0], [0, 0.5]]) b.at('iron', pipe([0, 0.25, 0.5, 0.75, 1].map((t) => [x0 + d.x * l * t - d.z * o, y + h, z0 + d.z * l * t + d.x * o]), 0.05, 16, 6), '#3a4048'); for (let i = 0; i < n * 2; i++) { const a = (i / n / 2) * l, c = a + l / n / 2, o = i % 2 ? 0.25 : -0.25; b.at('iron', pipe([[x0 + d.x * a - d.z * o, y, z0 + d.z * a + d.x * o], [x0 + d.x * c, y + 0.5, z0 + d.z * c]], 0.025, 2, 5, false), '#3a4048'); } };
  truss(-15, -14, 15, -14, 8.6); truss(-15, 12, 15, 12, 8.6); truss(-15, -14, -15, 12, 8.8); truss(15, -14, 15, 12, 8.8); truss(-15, -2, 15, -2, 9);
  const hung = (x, z, y, w, ry, rx, rz = 0) => { const s = b.pick(screens); b.hang(s, x, y, z, w, w * 0.68, { ry, rx, rz, lit: 1.25, back: {}, depth: 0.25 }); for (const k of [-1, 1]) b.at('iron', pipe([[x + k * w * 0.3 * Math.cos(ry), y + w * 0.3, z - k * w * 0.3 * Math.sin(ry)], [x + k * w * 0.3 * Math.cos(ry), 8.8, z - k * w * 0.3 * Math.sin(ry)]], 0.025, 2, 5, false), '#2a2e35'); };
  for (const [x, z, y, w, ry] of [[-6, -13.6, 6, 4.4, Math.PI], [0, -13.8, 6.6, 5, Math.PI], [6.4, -13.6, 5.9, 4.4, Math.PI], [-10.5, -2, 6.8, 3.6, 2.6], [-3.5, -2, 6.2, 4, 3.4], [4, -2, 6.6, 4, 2.9], [10.5, -2, 6.1, 3.6, 3.7], [-8, 11.7, 6, 4.4, 0], [8, 11.7, 6.4, 4.4, 0], [-14.8, 4, 6, 4.4, Math.PI / 2], [14.8, 3, 6, 4.4, -Math.PI / 2]]) { hung(x, z, y, w, ry, 0.16, b.r(0.1, -0.1)); hung(x + 1.2 * Math.sin(ry + 3.14), z + 1.2 * Math.cos(ry + 3.14), y, w * 0.9, ry + Math.PI, 0.16, b.r(0.08, -0.08)); }
  hung(-12.5, -9, 4.3, 2.8, 2.2, 0.1, 0.45); // one has come half off
  b.board(0, 6.1, 11.7, 6.4, 4); b.board(0, 6.1, 11.2, 6.4, 4, { ry: Math.PI });
  for (const ry of [0, Math.PI]) { b.tape(0, 8.1, ry ? -14.35 : 12.35, 29, 0.75, { ry }); b.tape(0, 8.1, ry ? -13.6 : 11.6 + 0.02, 29, 0.75, { ry }); }
  // The old front of the building, bell balcony and all
  const z = 21.5; b.box(0, z + 2.6, 22, 3, 8.4, { mat: 'plaster', color: '#8f8b80', soft: 0 }); b.stairs(0, z - 3.4, 20, 4, 0.3, 0.6, { color: '#9b968a' }); b.box(0, z + 0.2, 21, 2.6, 1.2, { color: '#9b968a', soft: 0 });
  for (let i = 0; i < 6; i++) { const x = -8.6 + i * 3.44, h = i === 4 ? 3.1 : 6; b.at('plaster', new THREE.CylinderGeometry(0.42, 0.5, h, 20), (px, py, pz, c) => c.set('#b3ae9f').multiplyScalar(0.86 + 0.14 * Math.cos(Math.atan2(pz - z, px - x) * 20)), { x, y: 1.2 + h / 2, z: z }); b.site.drum(x, z, 0.5, 1.2 + h); if (h > 5) b.box(x, z, 1.2, 1.2, 0.35, { y: 7, mat: 'plaster', color: '#aaa596', solid: false }); else b.at('plaster', new THREE.CylinderGeometry(0.42, 0.46, 2.6, 20).rotateZ(1.45), '#b3ae9f', { x: x + 0.8, y: 1.62, z: z - 3.6, ry: 0.5 }); }
  b.box(0, z + 0.4, 21.6, 2.8, 1, { y: 7.35, mat: 'plaster', color: '#a9a496', solid: false, soft: 0 }); b.hang('frieze', 0, 7.85, z - 1.02, 15, 0.85, { ry: Math.PI, lit: 0 }); const ped = new THREE.Shape(); ped.moveTo(-11, 0); ped.lineTo(0, 2.9); ped.lineTo(11, 0); b.at('plaster', new THREE.ExtrudeGeometry(ped, { depth: 2.4, bevelEnabled: false }), '#a09b8d', { y: 8.35, z: z - 0.8 });
  b.hang('nyse', 0, 4.8, z + 1.06, 5.6, 2.5, { ry: Math.PI, lit: 0.9 }); b.hang('closed', 0, 2.7, z + 1.05, 2.6, 1, { ry: Math.PI, lit: 0.35, rz: 0.06 }); b.hang('clock', -5, 5.8, z + 1.05, 2.2, 0.75, { ry: Math.PI, lit: 1.5 }); b.lamp(0, 4.5, z - 3, '#ffd9a0', 70);
  // The bell, on its balcony: up by the desks at the side
  b.box(-17.5, -2, 3.6, 7, 2.4, { mat: 'wood', color: '#5c3c28' }); b.box(-14.9, -2, 1.6, 2.4, 1.2, { mat: 'wood', color: '#6a4830' }); for (const k of [-1, 1]) b.box(-17.5, -2 + k * 3.4, 3.6, 0.12, 0.9, { y: 2.4, mat: 'iron', color: '#b08a3a' });
  // It hangs in a frame of its own now, far too big for the balcony (the bell itself swings: see doings.js)
  { const X = -18.1, Z = -2, Y = 2.4, TOP = 6.9;
    b.box(-17.5, Z, 3.3, 6.6, 0.05, { y: Y, mat: 'paint', color: '#7a1620', solid: false, soft: 0 }); for (const k of [-1, 1]) b.at('iron', new THREE.BoxGeometry(3.3, 0.03, 0.12), '#d9a63a', { x: -17.5, y: Y + 0.06, z: Z + k * 3.1 });
    for (const k of [-1, 1]) { b.box(X, Z + k * 2.7, 0.5, 0.5, TOP - Y, { y: Y, mat: 'iron', color: '#2b2f36' }); b.box(X, Z + k * 2.7, 0.8, 0.8, 0.3, { y: Y, mat: 'iron', color: '#b08a3a', solid: false }); b.at('iron', new THREE.SphereGeometry(0.3, 14, 10), '#d9a63a', { x: X, y: TOP + 0.62, z: Z + k * 2.7 }); b.at('iron', new THREE.BoxGeometry(0.2, 1.9, 0.2), '#2b2f36', { x: X, y: TOP - 0.75, z: Z + k * 2.05, rx: k * 0.75 }); }
    b.at('iron', new THREE.BoxGeometry(0.55, 0.55, 6.4), '#2b2f36', { x: X, y: TOP + 0.1, z: Z }); for (const k of [-1, 0, 1]) b.at('iron', new THREE.BoxGeometry(0.62, 0.62, 0.16), '#b08a3a', { x: X, y: TOP + 0.1, z: Z + k * 1.1 });
    b.box(-19.25, Z, 0.12, 6.8, 0.9, { y: Y, mat: 'iron', color: '#b08a3a' }); for (const k of [-1, 1]) b.lamp(X + 1.6, 5.4, Z + k * 2.2, '#ffd27a', 30);
    b.hang('bell', -15.68, 1.45, Z + 2.2, 2.3, 1.1, { ry: Math.PI / 2, lit: 0.7, back: { mat: 'iron', color: '#b08a3a' } });
    b.box(-14.9, Z - 2.3, 1.4, 1.4, 0.9, { mat: 'wood', color: '#6a4830' }); // another step, for whoever comes from that end
    b.site.spots = { bell: { x: X, y: TOP - 0.2, z: Z, deck: Y, near: 3.6 } }; }
  // Rows of desks: hop over, they have to go round
  const desk = (x, z, w, ry = 0) => { b.box(x, z, w, 1.1, 1.0, { ry, mat: 'wood', color: '#4c3426' }); const n = Math.round(w / 1.1), c = Math.cos(ry), s = Math.sin(ry); for (let i = 0; i < n; i++) { const o = (i - (n - 1) / 2) * 1.1, X = x + o * c, Z = z - o * s; b.hang(b.pick(screens), X + 0.2 * s, 1.36, Z + 0.2 * c, 0.95, 0.6, { ry: ry + b.r(0.2, -0.2), rx: -0.08, back: {}, lit: b.r() < 0.2 ? 0.08 : 1.1, depth: 0.06 }); } };
  desk(-5, -11, 5.5); desk(4.8, -11.3, 5.5); desk(0, -18, 7); desk(-13, 9.5, 5.5, 0.5); desk(12.6, 8.6, 5.5, -0.6); desk(17.6, -1, 6.6, Math.PI / 2); desk(-9, 14.5, 4.4, 0.1); desk(8.8, 15, 4.4, -0.1); desk(-1, -6, 4.4, 1.45); desk(0, -22, 4, 0.1);
  for (const [x, z2] of [[-4, 9], [5.5, 0.5], [-12, -12], [12, -11], [3, -15]]) { b.box(x, z2, 0.6, 0.6, 0.12, { y: 0.45, mat: 'plain', color: '#1b1c20', ry: b.r(3), solid: false }); b.box(x, z2 + 0.3, 0.6, 0.1, 0.8, { y: 0.5, mat: 'plain', color: '#1b1c20', solid: false }); b.drum(x, z2, 0.3, 0.45, { top: 0.05, mat: 'iron', color: '#555', solid: false, sides: 5 }); }
  papers(b, 0, -2, 18, 260);
  return b;
}

export function canary(loc, api) {
  const b = new Build(loc, api, { sheet: [2048, 1024] });
  b.art('wall', 1560, 640, (x, w, h) => {
    const g = x.createLinearGradient(0, 0, w, h); g.addColorStop(0, '#0b3ce0'); g.addColorStop(0.4, '#1247f2'); g.addColorStop(1, '#0a27a8'); x.fillStyle = g; x.fillRect(0, 0, w, h);
    const q = x.createRadialGradient(w * 0.3, h * 0.8, 0, w * 0.3, h * 0.8, w * 0.4); q.addColorStop(0, 'rgba(90,170,255,.5)'); q.addColorStop(1, 'rgba(90,170,255,0)'); x.fillStyle = q; x.fillRect(0, 0, w, h);
    middle(x, w / 2, h * 0.63, w, 300, (g) => { L.canary(g, 130, 150, 160, '#bfe6ff'); fit(g, 'canary', 245, 196, 700, 150, `700 %px ${SANS}`, '#bfe6ff'); fit(g, 'capital', 245 + g.measureText('canary').width + 40, 196, 700, 150, `300 %px ${SANS}`, '#bfe6ff'); });
    x.fillStyle = 'rgba(4,18,90,.45)'; x.fillRect(0, 0, w, h * 0.27);
    [['INJ', '4,507%', 'all time high   $217.00', 1], ['INJC', '61.0%', '+16.10   $42.50', 1], ['BTC', '212%', 'new high   $250,000', 1], ['Gold', '64%', 'shiny   $6,900', 1], ['PIP', '9,999%', 'still running   $1.00', 1]].forEach(([n, p, d, up], i) => { const X = w * (0.04 + i * 0.195); L.exchange(x, X + 14, h * 0.07, 34, '#fff'); fit(x, n, X + 40, h * 0.085, w * 0.13, 34, `700 %px ${SANS}`, '#fff'); fit(x, (up ? '▲ ' : '▼ ') + p, X, h * 0.175, w * 0.16, 54, `700 %px ${SANS}`, up ? '#38e07f' : '#ff4d55'); fit(x, d, X, h * 0.235, w * 0.16, 26, `400 %px ${SANS}`, '#dfeaff'); });
    for (let i = 0; i < 9; i++) { L.exchange(x, 30 + i * 176, h * 0.305, 22, '#9fc2ff'); fit(x, 'Nasdaq MarketSite', 48 + i * 176, h * 0.317, 130, 19, `700 %px ${SANS}`, '#9fc2ff'); }
  });
  b.art('logo', 400, 140, (x, w, h) => { x.fillStyle = '#e9edf2'; x.fillRect(0, 0, w, h); L.exchange(x, 58, 70, 90, '#17a9c4'); fit(x, 'Nasdaq', 112, 100, 270, 86, `700 %px ${SANS}`, '#1c1e2a'); });
  b.art('panel', 200, 260, (x, w, h) => { const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#1b7df2'); g.addColorStop(1, '#56c7ff'); x.fillStyle = g; x.fillRect(0, 0, w, h); middle(x, w / 2, h / 2, w * 1.5, 120, (g) => { L.canary(g, 40, 60, 46); fit(g, 'canary', 72, 74, 108, 42, `700 %px ${SANS}`, '#fff'); }); });
  b.art('mic', 420, 150, (x, w, h) => { x.fillStyle = '#12141c'; x.fillRect(0, 0, w, h); fit(x, 'ON AIR', w / 2, 112, w * 0.8, 110, `700 %px ${SLIM}`, '#ff3a34', 'center'); });
  b.art('reserved', 300, 160, (x, w, h) => { x.fillStyle = '#f5f2ea'; x.fillRect(0, 0, w, h); fit(x, 'RESERVED', w / 2, 70, w * 0.88, 64, `700 %px ${SLIM}`, '#1d2a6b', 'center'); fit(x, 'for the living', w / 2, 124, w * 0.8, 44, `500 %px ${SLIM}`, '#1d2a6b', 'center'); });
  b.pave(0, -4, 34, 32, { tile: 1.8, color: ['#24262c', '#2a2c33', '#1f2127'], gap: 0.015, miss: 0.03, round: true });
  // Stage of dark planks
  b.box(0, 7, 19, 10, 0.44, { mat: 'wood', color: '#1a1214', soft: 0 });
  for (let i = 0; i < 22; i++) for (let j = 0; j < 4; j++) { if (b.r() < 0.03) continue; const len = 4.7, off = (i % 2) * 2.3; const x0 = Math.max(-9.4, -9.4 + j * len - off), x1 = Math.min(9.4, -9.4 + (j + 1) * len - off); if (x1 - x0 < 0.3) continue; b.box((x0 + x1) / 2, 2.25 + i * 0.45, x1 - x0 - 0.02, 0.43, 0.05, { y: 0.43, mat: 'wood', color: b.pick(['#6b3f24', '#7c4a2b', '#5a331d', '#83522f']), solid: false, soft: 0 }); }
  // The blue wall
  const RAD = 17; b.hang('wall', 0, 5, 14.2, 22, 9, { ry: Math.PI, curve: -RAD, lit: 1.15 });
  for (let i = -5; i <= 5; i++) { const a = i * 0.118, x = Math.sin(a) * (RAD + 0.5), z = 14.2 - 0.0 - (Math.cos(a) - 1) * -(RAD + 0.5) + 0.45; b.box(x, z, 2.15, 0.45, 9.9, { ry: a, mat: 'plain', color: '#101218' }); }
  b.lamp(0, 4, 9.5, '#3d74ff', 130); b.lamp(-8, 4, 8, '#3d74ff', 70); b.lamp(8, 4, 8, '#3d74ff', 70);
  // The white lectern: wide at the top, waisted, wide at the foot
  const desk = new THREE.BoxGeometry(1, 1, 1, 14, 22, 8), P = desk.attributes.position;
  for (let i = 0; i < P.count; i++) { const y = P.getY(i) + 0.5, k = 4 * (y - 0.45) * (y - 0.45), w = 1.15 + 1.5 * k + (y > 0.5 ? 1.1 * Math.max(0, y - 0.72) : 0), d = 0.62 + 0.55 * k; let X = P.getX(i) * 2, Z = P.getZ(i) * 2; const e = 5, l = (Math.abs(X) ** e + Math.abs(Z) ** e) ** (1 / e) || 1, m = Math.max(Math.abs(X), Math.abs(Z)); X *= m / l; Z *= m / l; P.setXYZ(i, X * w, y * 1.28 + 0.1 * X * (y > 0.9), Z * d); }
  desk.computeVertexNormals(); b.at('plain', desk, '#f2f5f8', { x: -1.4, y: 0.47, z: 5.4, ry: 0.22 }); b.site.solid(-1.4, 5.4, 4.2, 1.5, 1.78, { ry: 0.22 });
  b.hang('logo', -2.05, 1.42, 4.02, 1.5, 0.44, { ry: Math.PI + 0.22, rx: -0.42, lit: 0.85 }); b.hang('panel', -1.55, 0.98, 4.68, 0.55, 0.62, { ry: Math.PI + 0.22, rx: 0.05, lit: 1.2 });
  b.at('iron', pipe([[-0.9, 1.75, 5.2], [-0.95, 2.05, 5.05], [-1.2, 2.25, 4.9]], 0.02, 8, 6), '#111');
  // Lights on a truss
  for (const k of [-1, 1]) { b.box(k * 11.4, 0.6, 0.5, 0.5, 8, { mat: 'iron', color: '#2a2e36' }); b.box(k * 11.4, 0.6, 1.5, 1.5, 0.3, { mat: 'iron', color: '#2a2e36', solid: false }); }
  for (const y of [7.6, 8.1]) b.at('iron', new THREE.BoxGeometry(23, 0.09, 0.09, 6, 1, 1), '#3a4048', { y, z: 0.6 }); for (let i = 0; i < 24; i++) b.at('iron', new THREE.BoxGeometry(0.05, 0.72, 0.05).rotateZ(i % 2 ? 0.78 : -0.78), '#3a4048', { x: -11 + i * 0.95, y: 7.85, z: 0.6 });
  for (let i = 0; i < 7; i++) { const x = -9 + i * 3, c = ['#fff3d6', '#ff3fa0', '#fff3d6', '#4e8bff'][i % 4]; b.at('iron', new THREE.CylinderGeometry(0.2, 0.28, 0.62, 12).rotateX(-0.75), '#14161a', { x, y: 7.25, z: 0.8 }); b.at('glow', new THREE.CircleGeometry(0.25, 16).rotateX(0.82), c, { x, y: 7.02, z: 1.04 }, 2.4); }
  b.hang('mic', 0, 7.0, 0.4, 2.4, 0.86, { ry: Math.PI, lit: 1.4, back: {} });
  // The audience, in rows with one aisle that keeps moving over
  [[-3.4, 0], [-6, 3.5], [-8.6, -3], [-11.2, 1.5]].forEach(([z, gap], r) => { let run = null; const flush = (x) => { if (run !== null && x - run > 0.5) b.site.solid((run + x) / 2, z, x - run, 0.6, 1.08); run = null; }; for (let i = 0; i < 18; i++) { const x = -8.1 + i * 0.95; if (Math.abs(x - gap) < 1.5) { flush(x - 0.45); continue; } run ??= x - 0.45; const t = b.r(0.06, -0.06), c = b.pick(['#23408f', '#1f3778', '#2b4ba3']); b.box(x, z, 0.75, 0.6, 0.12, { y: 0.46, ry: t, mat: 'plain', color: c, solid: false }); b.box(x, z - 0.3, 0.75, 0.1, 0.62, { y: 0.48, ry: t, rx: -0.12, mat: 'plain', color: c, solid: false }); for (const k of [-1, 1]) b.at('iron', new THREE.CylinderGeometry(0.025, 0.025, 0.5, 5), '#888', { x: x + k * 0.3, y: 0.22, z }); if (b.r() < 0.2) b.hang('reserved', x, 0.9, z - 0.38, 0.5, 0.28, { ry: Math.PI, rx: 0.12, lit: 0.3 }); } flush(8.1 + 0.9); });
  // Flight cases: the back way up to a catwalk over the wall
  const box = (x, z, w, d, h, y = 0) => { b.box(x, z, w, d, h, { y, mat: 'plain', color: '#1b1d23' }); for (const k of [-1, 1]) b.at('iron', new THREE.BoxGeometry(w + 0.04, 0.07, d + 0.04), '#9aa1ab', { x, y: y + h / 2 + k * (h / 2 - 0.05), z }); };
  box(-13.4, 8, 2, 2, 1.3); box(-13.6, 10.6, 2, 2, 2.7); box(-13, 13.4, 2, 2, 4.1); box(-11.4, 15.8, 2, 2, 5.6); box(13.2, 3, 2.2, 1.6, 1.2); box(13.2, 6, 2, 2, 2.5); box(12.6, 9, 1.8, 2, 1.1); box(-13, -2, 1.8, 2.4, 1.2); box(11.8, -9, 2.4, 1.4, 1.2);
  b.box(-4, 17.6, 13, 1.6, 0.2, { y: 6.9, mat: 'iron', color: '#4a515b', soft: 0 }); b.box(6.5, 18, 6, 1.6, 0.2, { y: 5.4, mat: 'iron', color: '#4a515b', soft: 0 }); for (const x of [-10, -4, 2, 5, 9]) { b.drum(x, 18, 0.12, x > 3 ? 5.4 : 6.9, { mat: 'iron', color: '#3a4048', sides: 8 }); } box(11, 17, 2, 2, 3.8); box(12.4, 14.4, 2, 2, 2.2);
  // A cage somebody got out of
  const cx = 14.5, cz = -3.4, ring = (r, y) => b.at('iron', new THREE.TorusGeometry(r, 0.06, 8, 40).rotateX(Math.PI / 2), '#d6a83c', { x: cx, y, z: cz }); ring(2.3, 0.12); ring(2.3, 3); for (let i = 0; i < 22; i++) { const a = (i / 22) * 6.283; if (a > 3.6 && a < 4.5) continue; const px = cx + Math.cos(a) * 2.3, pz = cz + Math.sin(a) * 2.3; b.at('iron', pipe([[px, 0, pz], [px, 3, pz], [cx + Math.cos(a) * 1.5, 4.4, cz + Math.sin(a) * 1.5], [cx, 5, cz]], 0.04, 14, 6), '#d6a83c'); if (i % 2 === 0) b.site.drum(px, pz, 0.35, 4); } b.at('iron', new THREE.TorusGeometry(0.3, 0.05, 8, 20), '#d6a83c', { x: cx, y: 5.3, z: cz }); b.drum(cx, cz, 1.2, 0.12, { mat: 'sand', color: '#b58d4a', solid: false }); b.lamp(cx, 2.4, cz, '#ffd44a', 26);
  for (let i = 0; i < 14; i++) b.at('leaf', new THREE.SphereGeometry(0.12, 8, 5).scale(0.5, 0.08, 1.4), '#ffcf2a', { x: cx + b.r(3, -5), y: 0.08, z: cz + b.r(3, -3), ry: b.r(6) });
  // What it takes to put one back: a stand in the cage for the slingshot, and places up high where a canary sits
  b.drum(cx, cz, 0.16, 1.05, { mat: 'iron', color: '#d6a83c', sides: 10, solid: false }); b.drum(cx, cz, 0.42, 0.08, { y: 1.05, mat: 'iron', color: '#d6a83c', sides: 16, solid: false });
  b.art('wanted', 1080, 600, (x, w, h) => { x.fillStyle = '#f5f2ea'; x.fillRect(0, 0, w, h); x.strokeStyle = '#a1221b'; x.lineWidth = 14; x.strokeRect(22, 22, w - 44, h - 44); fit(x, 'ESCAPED', w / 2, 238, w * 0.8, 220, `700 %px ${SLIM}`, '#a1221b', 'center'); fit(x, 'One canary. Answers to INJC.', w / 2, 376, w * 0.84, 92, `600 %px ${SLIM}`, '#1d2a6b', 'center'); fit(x, 'Slingshot inside. Bring it back alive-ish.', w / 2, 500, w * 0.86, 78, `600 %px ${SLIM}`, '#1d2a6b', 'center'); });
  // The notice stands square on two posts, facing whoever comes to the door of the cage
  { const sx = cx - 2.9, sz = cz - 2.2, ry = -2.2, ex = Math.cos(ry) * 0.84, ez = -Math.sin(ry) * 0.84;
    b.hang('wanted', sx, 1.45, sz, 1.8, 1, { ry, lit: 1, back: { color: '#101218' }, depth: 0.07 });
    for (const k of [-1, 1]) b.drum(sx + k * ex, sz + k * ez, 0.045, 2, { mat: 'iron', color: '#3a4048', sides: 8, solid: false }); }
  // And a perch of its own by the door, clear of the stand, for when it is back
  const hx = cx + 0.25, hz = cz - 1.1;
  b.drum(hx, hz, 0.04, 0.9, { mat: 'iron', color: '#d6a83c', sides: 8, solid: false }); b.drum(hx, hz, 0.3, 0.05, { y: 0.9, mat: 'iron', color: '#d6a83c', sides: 18, solid: false });
  b.site.spots = { cage: { x: cx, z: cz, r: 2.7, y: 1.16, home: [hx, 0.925, hz] }, perches: [[-6, 8.32, 0.6], [5, 8.32, 0.6], [-1.3, 2.36, 5.3], [0, 7.62, 0.4], [9.5, 8.32, 0.6]] };
  return b;
}
