// The exchanges and the gallery: Helix, Choice, Hydro, Talis, and the room of
// somebody who trades on all of them. Each mark stands there for real, scratched
// and leaning, where it fell.
import * as THREE from 'three';
import { Build, tower, hurdle, V, SANS, SLIM, GOTHIC, fit, chart, pipe, turned, slabOf, candle, middle } from './kit.js';
import { nft, nameOf } from './nft.js';
import { wallOf } from './prices.js';
import { CHOICE, HELIX, HYDRO, TALIS } from './logos.js';
import * as L from './logos.js';

// Stand a logo up. list: [geometry, colour]; t: where and how it leans
function raise(b, list, t, mat = 'logo') { for (const [g, color] of list) b.at(mat, g, color, t); }
const barrier = (b, x, z, w, h, o = {}) => b.box(x, z, w, 0.5, h, { mat: 'plain', color: '#20242e', ...o });
const sign = (b, name, w, h, lines, { back = '#10131c', ink = '#fff', accent = '#ffb52b', mark = null } = {}) => b.art(name, w, h, (x) => {
  x.fillStyle = back; x.fillRect(0, 0, w, h); const left = mark ? h * 0.95 : 0; if (mark) mark(x, h * 0.5, h * 0.5, h * 0.62);
  const s = h / (lines.length + 0.5); lines.forEach((t, i) => fit(x, t, left + (w - left) / 2, s * (i + 1.02), (w - left) * 0.9, s * 0.86, `700 %px ${SLIM}`, i ? ink : accent, 'center'));
});
const stand = (b, name, x, z, w, h, ry = 0, lift = 1.1, lit = 1.1) => { // a screen on two legs, the same on both sides
  for (const k of [0, Math.PI]) b.hang(name, x + Math.sin(ry + k) * 0.1, lift + h / 2, z + Math.cos(ry + k) * 0.1, w, h, { ry: ry + k, lit, back: {}, depth: 0.1 });
  for (const k of [-1, 1]) b.at('iron', new THREE.CylinderGeometry(0.06, 0.08, lift + 0.1, 8), '#2b3038', { x: x + Math.cos(ry) * k * w * 0.38, y: lift / 2, z: z - Math.sin(ry) * k * w * 0.38 });
  b.site.solid(x, z, w, 0.35, lift + h, { ry });
};
const grave = (b, x, z, name, ry = 0) => { const s = new THREE.Shape(); s.moveTo(-0.55, -0.1); s.lineTo(-0.55, 0.95); s.quadraticCurveTo(-0.5, 1.5, 0, 1.5); s.quadraticCurveTo(0.5, 1.5, 0.55, 0.95); s.lineTo(0.55, -0.1); b.at('stone', slabOf(s, 0.24, { bevel: 0.04 }), '#7c838e', { x, z, ry, rz: 0.06, rx: -0.05 }); b.hang(name, x + Math.sin(ry) * 0.2, 0.88, z + Math.cos(ry) * 0.2, 0.86, 0.8, { ry, rz: 0.06, rx: -0.05, lit: 0 }); b.site.solid(x, z, 1.1, 0.4, 1.4, { ry }); };
const epitaph = (b, name, lines) => b.art(name, 240, 220, (x, w, h) => { x.fillStyle = '#777e89'; x.fillRect(0, 0, w, h); lines.forEach((t, i) => fit(x, t, w / 2, 58 + i * 62, w * 0.9, 56, `700 %px ${GOTHIC}`, '#24272e', 'center')); });

export function helix(loc, api) {
  const b = new Build(loc, api, { sheet: [2048, 1024] }), BLUE = '#4f93f3', TEAL = '#62d9d4';
  for (const [n, t, d] of [['c1', 'INJ / USDT PERP', 0.12], ['c2', 'MY PORTFOLIO', 0.16], ['c3', 'TRUMP / SLEEP', 0.0]].map((a, i) => (i === 2 ? ['c3', 'COFFEE / SLEEP', 0.02] : a))) b.art(n, 560, 340, (x, w, h) => { x.fillStyle = '#0a1120'; x.fillRect(0, 0, w, h); L.helix(x, 36, 34, 50); fit(x, 'Helix', 70, 47, 120, 40, `700 %px ${SANS}`, '#fff'); fit(x, t, w - 18, 45, 260, 32, `700 %px ${SLIM}`, '#9fd6ff', 'right'); chart(x, 0, 70, w, h - 70, b.rand, { n: 34, start: 0.1 + d, back: '#0a1120' }); });
  b.art('book', 360, 480, (x, w, h) => { x.fillStyle = '#0a1120'; x.fillRect(0, 0, w, h); fit(x, 'Order book', 16, 38, 200, 34, `700 %px ${SANS}`, '#fff'); for (let i = 0; i < 14; i++) { const ask = i < 7, y = 58 + i * 28 + (ask ? 0 : 30), k = ask ? (7 - i) / 7 : (i - 6) / 7, W = w * (0.2 + 0.7 * k * (0.6 + b.rand() * 0.4)); x.fillStyle = ask ? 'rgba(255,71,87,.28)' : 'rgba(25,214,139,.28)'; x.fillRect(w - W, y, W, 25); fit(x, (4.2 + (7 - i) * 0.01 + (ask ? 0.01 : 0)).toFixed(2), 14, y + 21, 90, 24, `700 %px ${SLIM}`, ask ? '#ff5a68' : '#2ee08f'); fit(x, Math.round(40 + b.rand() * 900) + '', w - 12, y + 21, 90, 24, `500 %px ${SLIM}`, '#dfe8f5', 'right'); } fit(x, 'spread 0.01', w / 2, 279, 200, 24, `700 %px ${SLIM}`, '#fff', 'center'); });
  sign(b, 'spread', 640, 150, ['MIND THE SPREAD', 'bids this way, asks that way'], { accent: '#9fd6ff' });
  sign(b, 'lev', 400, 300, ['LEVERAGE', '100x', 'do not touch'], { back: '#c8281e', accent: '#fff', ink: '#ffe26a' });
  epitaph(b, 'e1', ['LONGED', 'THE TOP', '100x']); epitaph(b, 'e2', ['SHORTED', 'THE BOTTOM', 'TWICE']);
  b.pave(0, 0, 50, 50, { tile: 1.7, round: true, color: ['#27303f', '#2c3647', '#222a37'], miss: 0.07 });
  // The mark
  const t = { x: 0, y: 4.3, z: 20, ry: Math.PI, rz: 0.13, rx: 0.1, s: 1.75 }, wave = HELIX.wave();
  raise(b, [[new THREE.TubeGeometry(wave, 70, 0.43, 18), BLUE], ...[0, 1].map((k) => { const p = wave.getPoint(k); return [new THREE.SphereGeometry(0.43, 18, 12).translate(p.x, p.y, 0), BLUE]; }), ...HELIX.bars.map(([x, y, h], i) => [new THREE.CapsuleGeometry(0.21, h * 2, 6, 14).translate(x, y, 0), HELIX.colors[i]])], t);
  b.site.solid(-4.4, 20, 7, 1.4, 3); b.site.solid(4.4, 20, 7, 1.2, 9, { y0: 4 }); for (const x of [-2.4, 2.6]) b.box(x, 20.1, 2.4, 1.6, 0.7, { color: '#49505c', ry: 0.1 * x }); b.lamp(0, 4.5, 15.5, '#5aa8ff', 150);
  // Two strands going up round each other. Up by one, down by the other
  const N = 15, RAD = 4.2, cz = -1, spin = (i, k) => i * 0.46 + k * Math.PI, rise = 0.56;
  for (const k of [0, 1]) {
    const pts = []; for (let i = -1; i <= N + 4; i += 0.5) pts.push([Math.sin(spin(i, k)) * (RAD + 0.95), Math.max(-0.3, (i + 1) * rise + 0.5), cz + Math.cos(spin(i, k)) * (RAD + 0.95)]);
    b.put('logo', pipe(pts, 0.17, 110, 10), (x, y, z, c) => c.set(k ? TEAL : '#4670fb').lerp(new THREE.Color(k ? '#4f93f3' : '#62d9d4'), Math.min(1, y / 11)));
    for (let i = 0; i < N; i++) { const a = spin(i, k), x = Math.sin(a) * RAD, z = cz + Math.cos(a) * RAD, y = (i + 1) * rise; b.box(x, z, 1.5, 1.9, 0.2, { y: y - 0.2, ry: a, mat: 'plain', color: '#2a3850' }); b.at('glow', new THREE.BoxGeometry(1.4, 0.04, 0.06).translate(0, y - 0.02, 0.96), k ? TEAL : BLUE, { x, z, ry: a }, 1.5); if (i % 2) b.put('plain', pipe([[x * 0.9, y - 0.1, cz + (z - cz) * 0.9], [x * 0.1, y - 0.1, cz + (z - cz) * 0.1]], 0.06, 2, 6, false), '#6f8fc0'); }
  }
  const top = N * rise + 0.4; b.drum(0, cz, 0.45, top, { mat: 'iron', color: '#39465c' }); b.drum(0, cz, 3.2, 0.25, { y: top - 0.25, mat: 'plain', color: '#2a3850', sides: 32 }); b.at('glow', new THREE.TorusGeometry(3.2, 0.05, 6, 48).rotateX(Math.PI / 2), TEAL, { x: 0, y: top, z: cz }, 1.5); b.lamp(0, 4, cz, '#58c8ff', 60); b.lamp(0, top + 1, cz, '#62d9d4', 50);
  b.hang('lev', 0, top + 1.2, cz, 1.4, 1.05, { lit: 1.1, back: {} }); b.hang('lev', 0, top + 1.2, cz - 0.15, 1.4, 1.05, { ry: Math.PI, lit: 1.1, back: {} }); b.drum(0, cz, 0.08, 1, { y: top, mat: 'iron', color: '#888', solid: false }); b.site.drum(0, cz, 0.35, top + 1.7);
  // The order book, laid out on the ground: hop the rows, or run all the way round
  for (let r = 0; r < 5; r++) for (const k of [-1, 1]) {
    const w = 3 + r * 1.35 + b.r(1), z = -8.2 - r * 2.9, x = k * (1.5 + w / 2), c = k < 0 ? '#19d68b' : '#ff4757', h = 1.15 + (r % 3) * 0.18;
    b.box(x, z, w, 0.6, h, { mat: 'lume', color: k < 0 ? '#16694f' : '#7a2638' }); for (const y of [h - 0.04, 0.12]) b.at('glow', new THREE.BoxGeometry(w + 0.03, 0.05, 0.63), c, { x, y, z }, 1.1);
  }
  for (const z of [-9.7, -15.5]) b.box(0, z, 2.6, 0.5, 1.25, { mat: 'plain', color: '#2a3850' });
  // The spread: two high walls, and nothing between them but a leap
  for (const k of [-1, 1]) {
    const c = k < 0, col = c ? '#16694f' : '#7a2638', lit = c ? '#19d68b' : '#ff4757';
    [[17.6, 1.3], [15.4, 2.6], [12.6, 3.8], [9.4, 3.8], [6.2, 3.8], [3.9, 3.8]].forEach(([x, h], i) => { const w = i < 2 ? 2.2 : i === 5 ? 1.6 : 3.1; b.box(k * x, 10, w, 1.6, h, { mat: 'lume', color: col }); b.at('glow', new THREE.BoxGeometry(w, 0.06, 1.64), lit, { x: k * x, y: h - 0.03, z: 10 }, 1.2); });
    b.hang('book', k * 8, 2, 9.14, 1.7, 2.3, { ry: Math.PI, back: {}, lit: 1.05 }); b.hang('book', k * 11.6, 2, 10.86, 1.7, 2.3, { back: {}, lit: 1.05 });
  }
  b.box(0, 10, 6, 0.7, 1.35, { mat: 'plain', color: '#2a3850' }); b.hang('spread', 0, 0.75, 9.62, 4, 0.94, { ry: Math.PI, lit: 1 }); b.hang('spread', 0, 0.75, 10.38, 4, 0.94, { lit: 1 });
  stand(b, 'c1', -16, 2, 4.6, 2.8, 1.2); stand(b, 'c2', 16, 1, 4.6, 2.8, -1.2); stand(b, 'c3', -14.5, -12, 4, 2.4, 0.7); b.tape(0, 5.6, 10.1, 12, 0.6); b.tape(0, 5.6, 9.9, 12, 0.6, { ry: Math.PI }); for (const x of [-6, 6]) b.at('iron', new THREE.CylinderGeometry(0.06, 0.06, 2.4, 8), '#3a4454', { x, y: 4.8, z: 10 });
  // The lever nobody should have pulled
  const s = V(15, 0, -12); b.box(s.x, s.z, 2.2, 1.6, 1.1, { mat: 'paint', color: '#d8a51c' }); b.hang('lev', s.x, 0.6, s.z - 0.83, 1.1, 0.82, { ry: Math.PI, lit: 0.7 }); b.put('iron', pipe([[s.x, 1, s.z], [s.x + 1.1, 3.1, s.z]], 0.09, 2, 10, false), '#a5adb8'); b.at('paint', new THREE.SphereGeometry(0.34, 18, 12), '#d32a20', { x: s.x + 1.16, y: 3.2, z: s.z });
  grave(b, 11, -19, 'e1', 2.8); grave(b, -9.5, -21, 'e2', 3.4); candle(b, -20, -4, { h: 1.3, up: true }); candle(b, -19.2, -7, { h: 2.6, up: true }); candle(b, 20, -4.5, { h: 1.4, up: false }); candle(b, 20.5, 7, { h: 2.1, up: false });
  b.site.spots = { top: { x: 0, z: cz, r: 3.3, y: top } };
  return b;
}

const POOL = { x: -18, z: 8.5, r: 5.4, rim: 0.3, water: 0.08, deep: -1.95 };
// Bevelled edge stones, small tiles down the walls and over the bottom, and
// the water on top
function basin(b, { x, z, r, rim, water, deep }) {
  const N = 40, TAU = Math.PI * 2, quads = (mat, list) => { // [four corners, colour]
    const pos = [], col = [], c = new THREE.Color();
    for (const [q, color] of list) { c.set(color).multiplyScalar(0.88 + 0.24 * b.rand()); for (const i of [0, 1, 2, 0, 2, 3]) { pos.push(...q[i]); col.push(c.r, c.g, c.b); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); (b.parts[mat] ||= []).push(g);
  };
  for (let i = 0; i < N; i++) {
    const a = (i / N) * TAU, e = TAU / N - 0.006, s = new THREE.Shape(), o = r + 0.91, n = r + 0.04;
    s.absarc(0, 0, o, a, a + e, false); s.absarc(0, 0, n, a + e, a, true); s.closePath();
    b.at('plaster', slabOf(s, 0.3, { bevel: 0.035, curve: 4 }).rotateX(-Math.PI / 2), i % 5 === 0 ? '#e9b52c' : ['#d9d2c2', '#cfc7b5', '#e2dccd'][i % 3], { x, y: rim - 0.185, z });
  }
  const side = [], floor = [], U = 112, rows = 9, H = rim - 0.06 - deep, at = (a, y, k = r) => [x + Math.sin(a) * k, y, z + Math.cos(a) * k];
  for (let j = 0; j < rows; j++) for (let i = 0; i < U; i++) {
    const g = 0.0016, a = (i / U) * TAU + g, c = ((i + 1) / U) * TAU - g, y = deep + (j / rows) * H + 0.012, t = deep + ((j + 1) / rows) * H - 0.012;
    const color = j === rows - 2 ? (i % 4 < 2 ? '#e9b52c' : '#0d4f78') : j === rows - 1 ? '#0d4f78' : ['#2b9fb4', '#34adbf', '#2493ac', '#49bccb'][Math.floor(b.rand() * 4)];
    side.push([[at(c, y), at(a, y), at(a, t), at(c, t)], color]);
  }
  // The mark of the chain laid in gold on the bottom
  const S = 0.24, n = Math.ceil(r / S), px = document.createElement('canvas'); px.width = px.height = n * 2; const g = px.getContext('2d', { willReadFrequently: true });
  L.injective(g, n, n, n * 1.36, '#fff'); const ink = g.getImageData(0, 0, n * 2, n * 2).data;
  for (let j = -n; j < n; j++) for (let i = -n; i < n; i++) {
    const cx = (i + 0.5) * S, cz = (j + 0.5) * S; if (Math.hypot(cx, cz) > r + 0.1) continue;
    const k = S / 2 - 0.012, gold = ink[((n - 1 - j) * n * 2 + (n - 1 - i)) * 4 + 3] / 255, q = [[-k, k], [k, k], [k, -k], [-k, -k]].map(([u, v]) => [x + cx + u, deep + 0.02, z + cz + v]);
    floor.push([q, gold > 0.5 ? '#ffc93a' : ['#1c7f9c', '#2189a5', '#17738f', '#2a94ad'][Math.floor(b.rand() * 4)]]);
  }
  quads('lume', side); quads('lume', floor);
  b.at('plain', new THREE.CylinderGeometry(r + 0.03, r + 0.03, H + 0.1, 64, 4, true).scale(-1, 1, 1), '#0a3346', { x, y: deep + H / 2, z }); b.at('plain', new THREE.CircleGeometry(r + 0.05, 64).rotateX(-Math.PI / 2), '#0a3346', { x, y: deep, z });
  for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + 0.2; b.at('glow', new THREE.CircleGeometry(0.17, 20), '#bff4ff', { x: x + Math.sin(a) * (r - 0.03), y: -0.75, z: z + Math.cos(a) * (r - 0.03), ry: a + Math.PI }, 1.6); b.at('iron', new THREE.TorusGeometry(0.19, 0.03, 8, 24), '#dfe6ec', { x: x + Math.sin(a) * (r - 0.03), y: -0.75, z: z + Math.cos(a) * (r - 0.03), ry: a + Math.PI }); }
  b.put('water', new THREE.RingGeometry(0.001, r + 0.06, 64, 10).rotateX(-Math.PI / 2).translate(x, water, z), (X, Y, Z, c) => c.setRGB(Math.hypot(X - x, Z - z) / r, 0, 0));
  b.lamp(x, -0.5, z, '#62dcff', 46); b.lamp(x + 2, 2.2, z - 3, '#ffd27a', 16);
}
export function choice(loc, api) {
  const b = new Build(loc, api, { sheet: [2048, 1024] }), GOLD = '#fbbf12'; b.site.pools.push(POOL);
  sign(b, 'pool', 620, 170, ['LIQUIDITY POOL', 'no lifeguard on duty'], { back: '#103a5c', accent: '#ffe26a' });
  sign(b, 'slip', 520, 120, ['SLIPPAGE 99%'], { back: '#e8b21a', accent: '#1c1608' });
  sign(b, 'long', 340, 130, ['LONG'], { back: '#0f5a3e', accent: '#fff' }); sign(b, 'short', 340, 130, ['SHORT'], { back: '#7a1d28', accent: '#fff' });
  sign(b, 'ath', 220, 130, ['ATH'], { back: '#fbbf12', accent: '#1c1608' }); sign(b, 'dip', 300, 130, ['BUY THE DIP'], { back: '#7a1d28', accent: '#ffe26a' });
  b.art('swap', 480, 560, (x, w, h) => {
    x.fillStyle = '#16130d'; x.fillRect(0, 0, w, h); L.choice(x, 58, 56, 68); fit(x, 'Choice', 108, 78, 220, 60, `700 %px ${SANS}`, '#fff');
    [['You pay', '8 hours of sleep'], ['You receive', '1 green candle']].forEach(([a, c], i) => { const y = 120 + i * 150; x.fillStyle = '#2a2417'; x.beginPath(); x.roundRect(24, y, w - 48, 132, 20); x.fill(); fit(x, a, 46, y + 42, 200, 30, `500 %px ${SANS}`, '#b9a877'); fit(x, c, 46, y + 100, w - 92, 46, `700 %px ${SANS}`, '#fff'); });
    const g = x.createLinearGradient(24, 0, w - 24, 0); g.addColorStop(0, '#ffe92e'); g.addColorStop(0.5, '#fbbf12'); g.addColorStop(1, '#ee7038'); x.fillStyle = g; x.beginPath(); x.roundRect(24, 440, w - 48, 92, 24); x.fill(); fit(x, 'Swap', w / 2, 504, 200, 54, `700 %px ${SANS}`, '#1c1608', 'center');
  });
  b.art('route', 480, 330, (x, w, h) => { x.fillStyle = '#16130d'; x.fillRect(0, 0, w, h); fit(x, 'Best route found', 22, 52, 300, 42, `700 %px ${SANS}`, GOLD); ['1. Run', '2. Run faster', '3. Do not look back'].forEach((t, i) => fit(x, t, 22, 122 + i * 72, w - 44, 48, `500 %px ${SANS}`, '#fff')); });
  b.art('ch', 560, 330, (x, w, h) => { chart(x, 0, 0, w, h, b.rand, { n: 32, start: 0.12, back: '#14110a' }); L.choice(x, 40, 40, 46); });
  b.pave(0, 0, 54, 54, { tile: 1.8, round: true, color: ['#4a4234', '#544a38', '#40392e'], miss: 0.08 });
  // The mark: parts of one slab, a corner in the ground
  raise(b, CHOICE.shapes().map((s) => [slabOf(s, 1.5, { bevel: 0.12, curve: 18 }), (x, y, z, c) => CHOICE.ramp(-x / 1.12, c)]), { x: 0, y: 4.6, z: 20.5, ry: Math.PI, rz: -0.2, rx: 0.1, s: 1.12 });
  b.site.solid(0, 20.5, 11, 1.9, 10); b.lamp(0, 4.4, 15.6, '#ffc02e', 150); b.lamp(-6, 2, 18, '#ff7a3a', 40); for (const [x, z, s] of [[-4.6, 19.4, 0.9], [4.9, 19.2, 1.2], [1.6, 18.8, 0.6]]) b.rock(x, z, s);
  // The chart to climb. Tops no more than a jump apart, with a dip in it
  const up = [[-19, -9, 1.2, 0, 1], [-16.6, -9.4, 2.5, 0, 1], [-14, -8.4, 1.7, 2.2, 1], [-11.2, -7.6, 1.6, 3.7, 1], [-8.4, -8.2, 1.5, 2.9, 0], [-5.6, -8.9, 1.7, 4.2, 1], [-2.6, -8.6, 1.9, 5.5, 1], [0.6, -8.1, 1.4, 5.0, 0], [3.8, -8.6, 2.2, 5.8, 1], [7.0, -8.2, 2.3, 7.2, 1]];
  for (const [x, z, h, y, green] of up) { candle(b, x, z, { h, y, up: !!green, w: 1.9, wick: 0.8 }); if (y > 0) { b.drum(x, z, 0.1, y, { mat: 'iron', color: green ? '#146c4b' : '#7a2632', sides: 8 }); } }
  for (const k of [0, Math.PI]) { b.hang('ath', 7, 11, -8.2 + (k ? -0.03 : 0.03), 1.8, 1.05, { ry: k, lit: 1.3 }); b.hang('dip', 0.6, 4.6, -8.1 + (k ? -0.99 : 0.99), 1.7, 0.74, { ry: k, lit: 1.1 }); } b.drum(6.1, -8.2, 0.05, 2.2, { y: 9.5, mat: 'iron', color: '#999', solid: false, sides: 6 });
  for (let i = 0; i < 4; i++) { const p = [[10.2, -7.4, 7.6], [13, -6, 5.6], [15.4, -3.8, 3.6], [17, -1, 1.7]][i]; candle(b, p[0], p[1], { h: 1.8, y: Math.max(0, p[2] - 1.8), up: false, w: 1.9, wick: 0.5 }); if (p[2] > 1.9) b.drum(p[0], p[1], 0.1, p[2] - 1.8, { mat: 'iron', color: '#7a2632', sides: 8 }); }
  b.lamp(-12, 2, -5.5, '#2ee08f', 40); b.lamp(4, 4, -5.5, '#ffd24a', 50); b.lamp(14, 2, -2.5, '#ff5a50', 36);
  // The funnel out of the mark, for real: wide one way, and a step in its throat
  for (const k of [-1, 1]) { for (let i = 0; i < 6; i++) { const a = i / 5, x = k * (2 + 8.5 * a ** 2 * 0.95 + a * 0.6), z = 3.4 + a * 7.6, n = k * (0.25 + a * 0.85); b.box(x, z, 0.9, 2.1, 2.9 - a * 0.8, { ry: n, mat: 'paint', color: i % 2 ? '#e9a818' : '#f0bb24' }); } b.box(k * 2.1, 1.6, 0.9, 2.6, 2.9, { mat: 'paint', color: '#e98a2a' }); }
  b.box(0, 2, 3.3, 0.7, 1.4, { mat: 'paint', color: '#e8b21a' }); b.hang('slip', 0, 0.8, 2.37, 2.7, 0.62, { lit: 0.7 }); b.hang('slip', 0, 0.8, 1.63, 2.7, 0.62, { ry: Math.PI, lit: 0.7 });
  // The pool: two metres deep, and the only place nobody follows him into
  const { x: px, z: pz, r: pr } = POOL; basin(b, POOL);
  stand(b, 'pool', px + 0.4, pz + 8.2, 4.2, 1.15, 0.05, 1.2, 1);
  for (const k of [-1, 1]) b.put('iron', pipe([[px + pr + 0.75, 0.25, pz + k * 0.34], [px + pr + 0.7, 1.15, pz + k * 0.34], [px + pr + 0.1, 1.2, pz + k * 0.34], [px + pr - 0.14, 0.7, pz + k * 0.34], [px + pr - 0.16, -1.3, pz + k * 0.34]], 0.045, 34, 10), '#dfe6ec');
  for (let i = 0; i < 4; i++) b.at('iron', new THREE.BoxGeometry(0.14, 0.05, 0.68), '#dfe6ec', { x: px + pr - 0.16, y: -0.1 - i * 0.34, z: pz });
  // Pick one: a room with two ways in, and a screen that settles it
  const BX = 16.2, GZ = 10, BZ = 16.9, DARK = '#1b1710';
  for (const [k, n, c] of [[-1, 'long', '#19d68b'], [1, 'short', '#ff4757']]) {
    const x = BX + k * 1.9;
    b.box(x + k * 1.55, GZ, 0.45, 0.8, 3.6, { mat: 'iron', color: '#2a2418' }); // a post on the outside only: the middle is left open for the view
    b.box(x, GZ, 3.6, 0.9, 0.6, { y: 3.6, mat: 'iron', color: '#2a2418' });
    for (const q of [0, Math.PI]) b.hang(n, x, 3.9, GZ + (q ? -0.48 : 0.48), 1.6, 0.6, { ry: q, lit: 1.3 });
    b.at('glow', new THREE.BoxGeometry(2.66, 0.07, 0.5), c, { x, y: 3.56, z: GZ }, 1.5);
    b.at('glow', new THREE.BoxGeometry(0.07, 3.5, 0.5), c, { x: x + k * 1.3, y: 1.75, z: GZ }, 1.1);
    b.mark(x, GZ + 3, 2.4, 5.4, k < 0 ? '#0d3a2a' : '#3d1218', { lift: 0.07 });
    for (let i = 0; i < 4; i++) b.at('glow', new THREE.PlaneGeometry(1.1, 0.5).rotateX(-Math.PI / 2), c, { x, y: 0.09, z: GZ + 1 + i * 1.3 }, 0.55); // the way in, lit on the floor
    b.lamp(x, 3, GZ + 0.2, c, 26);
  }
  b.pave(BX, (GZ + BZ) / 2, 8, 7.4, { tile: 1.24, color: ['#1d1a14', '#221e16'], miss: 0, ragged: 0, gap: 0.02, lift: 0.05 });
  for (const k of [-1, 1]) { // side walls, a ticker along the top of each
    b.box(BX + k * 3.72, (GZ + BZ) / 2, 0.5, BZ - GZ + 0.8, 4.2, { mat: 'plain', color: DARK });
    b.tape(BX + k * 3.44, 3.75, (GZ + BZ) / 2, BZ - GZ - 0.4, 0.34, { ry: -k * Math.PI / 2 });
    b.at('glow', new THREE.BoxGeometry(0.56, 0.08, BZ - GZ + 0.86), GOLD, { x: BX + k * 3.72, y: 4.2, z: (GZ + BZ) / 2 }, 1);
  }
  b.box(BX, BZ + 0.25, 7.94, 0.5, 5.4, { mat: 'plain', color: DARK });
  b.at('iron', new THREE.BoxGeometry(6.9, 3.6, 0.16), '#0a0907', { x: BX, y: 2.75, z: BZ - 0.06 });
  b.at('glow', new THREE.BoxGeometry(7.02, 0.07, 0.2), GOLD, { x: BX, y: 4.6, z: BZ - 0.06 }, 1.4); b.at('glow', new THREE.BoxGeometry(7.02, 0.07, 0.2), GOLD, { x: BX, y: 0.9, z: BZ - 0.06 }, 1.4);
  b.hang('ch', BX, 2.9, BZ + 0.52, 5.4, 3.1, { ry: 0, lit: 0.9 }); // the back of it, for whoever comes the long way round
  b.lamp(BX, 3.4, BZ - 2.2, '#ffd27a', 60);
  b.site.spots = { booth: { x0: BX - 3.3, x1: BX + 3.3, z0: GZ + 0.75, z1: BZ - 0.3, mid: BX, screen: { x: BX, y: 2.75, z: BZ - 0.16, w: 6.6, h: 3.3, ry: Math.PI } } };
  b.box(7.6, 13.5, 4, 0.6, 1.3, { ry: 0.6, mat: 'plain', color: '#3a3324' });
  // Two more tops to leap from, and low things to go over on the way
  tower(b, -9.5, 18.5, { h: 12, color: '#4a4234', turn: 1 }); tower(b, 21, -10.5, { h: 14.5, color: '#4a4234' });
  for (const [x, z, ry, w] of [[-6, -2.5, 0.3, 2.8], [5.5, -3, -0.25, 2.6], [-12.5, 1.5, 1.2, 2.4], [-2, 8.5, 1.57, 2.2], [9, -1.5, 0.9, 2.4], [-15, -3.5, 0.5, 2.6], [1, -4.2, 0, 3]]) hurdle(b, x, z, { ry, w, h: 0.95 + b.r(0.25) });
  for (const [x, z, h] of [[-13.6, 15.6, 1.5], [-12.2, 17.3, 3], [16.6, -9.4, 1.6], [18.4, -8, 3.2]]) { b.drum(x, z, 0.9, h, { mat: 'iron', color: '#e0a628', sides: 28 }); b.at('iron', new THREE.TorusGeometry(0.72, 0.05, 6, 28).rotateX(Math.PI / 2), '#f4cf5e', { x, y: h + 0.02, z }); } // stacks of coins, a step up to each tower
  stand(b, 'swap', 11, 1.5, 2.6, 3.0, -0.6, 0.7); stand(b, 'route', -7, -15, 3.6, 2.5, 0.2); stand(b, 'ch', 6.5, -16.5, 4.6, 2.7, -0.25);
  // Coins that fell over, big as tables
  for (const [x, z, y, rx] of [[-3.4, -14.6, 0.2, 0.04], [-0.3, -13.2, 0.2, 0.03], [19.5, 4.4, 0.2, 0.03], [-21.5, -2, 0.2, -0.04]]) { b.at('iron', new THREE.CylinderGeometry(1.15, 1.15, 0.34, 36), '#e0a628', { x, y, z, rx }); b.at('iron', new THREE.TorusGeometry(0.95, 0.06, 6, 36).rotateX(Math.PI / 2), '#f4cf5e', { x, y: y + 0.18, z, rx }); b.site.drum(x, z, 1.1, y + 0.2); }
  barrier(b, -12, -18, 5, 1.3, { ry: 0.4, color: '#4b3d22' }); barrier(b, 12.5, -13, 5, 1.3, { ry: -0.5, color: '#4b3d22' }); barrier(b, -5.5, 14, 4.4, 1.3, { ry: -0.5, color: '#4b3d22' });
  return b;
}

const ORANGE = '#f07f2e';
export function hydro(loc, api) {
  const b = new Build(loc, api, { sheet: [1024, 1024] });
  sign(b, 'apy', 420, 150, ['YIELD', 'still flowing'], { back: '#151313', accent: ORANGE }); sign(b, 'health', 420, 150, ['HEALTH FACTOR', '1.02'], { back: '#151313', accent: '#fff', ink: '#ff5a3a' }); sign(b, 'leak', 420, 130, ['IF IT LEAKS, IT IS LIQUID'], { back: '#e8b21a', accent: '#191410' });
  b.art('hy', 620, 200, (x, w, h) => { x.fillStyle = '#131112'; x.fillRect(0, 0, w, h); L.hydro(x, 100, 100, 150); fit(x, 'Hydro', 200, 138, 380, 120, `700 %px ${SANS}`, '#fff'); });
  b.art('gauge', 300, 300, (x, w) => { const c = w / 2; x.fillStyle = '#efe8da'; x.beginPath(); x.arc(c, c, c - 2, 0, 7); x.fill(); x.lineWidth = 16; for (const [a, e, k] of [[2.4, 4.2, '#2aa568'], [4.2, 5.8, '#e8b21a'], [5.8, 7.0, '#d63a24']]) { x.strokeStyle = k; x.beginPath(); x.arc(c, c, c - 26, a, e); x.stroke(); } x.strokeStyle = '#222'; x.lineWidth = 3; for (let i = 0; i < 24; i++) { const a = 2.4 + i * 0.2; x.beginPath(); x.moveTo(c + Math.cos(a) * 96, c + Math.sin(a) * 96); x.lineTo(c + Math.cos(a) * 112, c + Math.sin(a) * 112); x.stroke(); } x.lineWidth = 8; x.beginPath(); x.moveTo(c, c); x.lineTo(c + Math.cos(6.6) * 92, c + Math.sin(6.6) * 92); x.stroke(); fit(x, 'PRESSURE', c, 222, 140, 30, `700 %px ${SLIM}`, '#222', 'center'); });
  epitaph(b, 'e1', ['BORROWED', 'AGAINST', 'HIS HOPES']);
  b.pave(0, 0, 50, 50, { tile: 2, round: true, color: ['#26262a', '#2d2c30', '#1f1f23'], miss: 0.07, gap: 0.05 });
  raise(b, HYDRO.ribbons().map(([s, c], i) => [slabOf(s, 1.3 - i * 0.12, { bevel: 0.16, curve: 20 }), c]), { x: 0, y: 5.2, z: 20, ry: Math.PI, rz: 0.17, rx: 0.1, s: 1.3 });
  b.site.solid(0, 20, 10, 1.9, 11); b.lamp(0, 4.5, 15, '#ff8a3a', 150); for (const [x, z, s] of [[-3.8, 17.8, 1.1], [4.2, 18, 0.9]]) b.rock(x, z, s);
  // Dark tiles like keys, rising in a spiral to the coin
  const tile = (x, z, h, edge = false) => { b.box(x, z, 2.1, 2.1, h, { mat: 'plain', color: edge ? '#3a2418' : '#232328', soft: 0.12 }); if (edge) b.at('glow', new THREE.BoxGeometry(1.7, 0.02, 1.7), ORANGE, { x, y: h + 0.005, z }, 0.5); };
  const path = [[-6.6, -4.4, 1.1], [-6.6, -2.2, 2.2], [-6.6, 0, 3.3], [-4.4, 2.2, 4.2], [-2.2, 2.2, 5.1], [0, 2.2, 6.0], [2.2, 0, 6.7], [2.2, -2.2, 7.2], [0, -2.2, 7.8]];
  for (const [x, z, h] of path) tile(x, z, h, true);
  for (const [x, z, h] of [[-4.4, 0, 2.6], [-2.2, 0, 3.6], [0, 0, 4.4], [4.4, 0, 5.4], [4.4, -2.2, 4.1], [4.4, 2.2, 3.4], [2.2, 2.2, 4.6], [-4.4, 4.4, 1.5], [-2.2, 4.4, 2.6], [0, 4.4, 1.2], [6.6, -2.2, 2.8], [6.6, -4.4, 1.4], [4.4, -4.4, 2.2], [2.2, -4.4, 3.4], [0, -4.4, 4.9], [-2.2, -2.2, 5.6], [-2.2, -4.4, 3.1], [-4.4, -2.2, 0.8], [6.6, 2.2, 1.3]]) tile(x, z, h);
  // At the top, a lectern for whoever climbs this far. What lies on it is put there in doings.js
  b.drum(0, -2.2, 0.12, 0.95, { y: 7.8, mat: 'iron', color: '#3b3e45', sides: 10, solid: false }); b.at('wood', new THREE.BoxGeometry(0.9, 0.06, 0.66), '#5d4029', { x: 0, y: 8.8, z: -2.2, rx: -0.35 }); b.lamp(0, 9.3, -3.6, '#ffa04a', 70); b.lamp(-5, 2.4, -5.8, '#ff8a3a', 40);
  // Tanks, with what is left in them
  const tank = (x, z, r, h, full) => { b.drum(x, z, r + 0.25, 0.7, { mat: 'iron', color: '#3b3e45', sides: 32 }); b.drum(x, z, r - 0.08, h * full, { y: 0.7, mat: 'glow', color: '#f5822f', sides: 32, solid: false, bright: 0.85 }); for (let i = 0; i < 10; i++) { const a = i * 0.628; b.at('iron', new THREE.CylinderGeometry(0.06, 0.06, h, 6), '#565b64', { x: x + Math.cos(a) * r, y: 0.7 + h / 2, z: z + Math.sin(a) * r }); } for (const y of [0.7 + h * 0.33, 0.7 + h * 0.66]) b.at('iron', new THREE.TorusGeometry(r, 0.07, 6, 36).rotateX(Math.PI / 2), '#565b64', { x, y, z }); b.drum(x, z, r + 0.2, 0.35, { y: 0.7 + h, mat: 'iron', color: '#3b3e45', sides: 32, solid: false }); b.site.drum(x, z, r + 0.2, 1.05 + h); b.lamp(x, 2.4, z - r - 1, '#ff8a3a', 44); };
  tank(-15, 8, 2.3, 4.2, 0.72); tank(15.5, 7, 2.6, 5, 0.4); tank(14.5, -10, 1.8, 3, 0.9);
  // Pipes at hurdle height, all through the place
  const run = (pts, r = 0.45) => { b.put('paint', pipe(pts, r, 1, 16, false), '#b3541e'); for (let i = 0; i < pts.length; i++) { const [x, y, z] = pts[i]; b.at('paint', new THREE.SphereGeometry(r * 1.02, 14, 10), '#b3541e', { x, y, z }); if (i) { const [a, , c] = pts[i - 1], l = Math.hypot(x - a, z - c); if (l < 0.5) continue; const ry = Math.atan2(x - a, z - c), n = Math.floor(l / 2.4); for (let k = 1; k <= n; k++) { const q = k / (n + 1), X = a + (x - a) * q, Z = c + (z - c) * q; b.at('iron', new THREE.CylinderGeometry(r * 1.28, r * 1.28, 0.16, 18).rotateX(Math.PI / 2), '#33363c', { x: X, y, z: Z, ry }); if (y < 1.2) b.box(X, Z, 0.5, 0.5, Math.max(0.2, y - r + 0.1), { mat: 'stone', color: '#4a4a4e', solid: false }); } if (y < 1.4) b.site.solid((x + a) / 2, (z + c) / 2, r * 2, l + r, y + r, { ry }); } } };
  run([[-15, 0.85, 5.6], [-15, 0.85, -9], [-6, 0.85, -13], [4, 0.85, -13]]); run([[8.5, 0.85, -14.5], [14.5, 0.85, -12]]); run([[15.5, 0.85, 4.2], [11, 0.85, 0.5], [11, 0.85, -6.5]]); run([[-12.5, 0.85, 9.5], [-5.5, 0.85, 12]]); run([[5.2, 0.85, 12], [12.6, 0.85, 8.5]]); run([[-19, 0.85, -2], [-19, 0.85, -12], [-12, 0.85, -18], [-3, 0.85, -19]]);
  run([[-15, 6.2, 8], [-15, 7.4, 8], [-9, 7.4, 8.6]], 0.34); b.at('glow', new THREE.CylinderGeometry(0.24, 0.42, 7, 12, 4, true), '#ff9a45', { x: -9, y: 3.7, z: 8.6 }, 0.9); b.at('glow', new THREE.CircleGeometry(1.9, 32).rotateX(-Math.PI / 2), ORANGE, { x: -9, y: 0.33, z: 8.6 }, 0.8); b.drum(-9, 8.6, 2.1, 0.3, { color: '#3a3a3f', sides: 30 });
  // The mouth of it: a cone of crusted stone, darker and wetter towards the hole
  b.at('stone', new THREE.CylinderGeometry(1.5, 2.6, 0.34, 26, 1, true), '#5a3a26', { x: -9, y: 0.36, z: 8.6 }); b.at('stone', new THREE.TorusGeometry(1.5, 0.13, 7, 26).rotateX(Math.PI / 2), '#7a4a2a', { x: -9, y: 0.52, z: 8.6 }); for (let i = 0; i < 9; i++) { const a = i * 0.7 + 0.3, r = 2.2 + (i % 3) * 0.22; b.at('stone', new THREE.DodecahedronGeometry(0.2 + (i % 4) * 0.07), i % 2 ? '#4a3226' : '#63432c', { x: -9 + Math.cos(a) * r, y: 0.36, z: 8.6 + Math.sin(a) * r, ry: i }); } b.lamp(-9, 1.2, 6.5, '#ff8a3a', 50);
  const wheel = (x, y, z, ry) => { b.at('paint', new THREE.TorusGeometry(0.5, 0.07, 8, 24), '#c22a17', { x, y, z, ry }); for (let i = 0; i < 3; i++) b.at('paint', new THREE.CylinderGeometry(0.04, 0.04, 1, 6).rotateZ(i * 1.047), '#c22a17', { x, y, z, ry }); }; // the wheels themselves turn: doings.js puts them on these spindles
  // Each wheel is on a stem that comes straight out of the side of its pipe, through a bolted bonnet: nothing floats, and nothing sticks out past the wheel
  for (const [x, z, dx, dz] of [[-15.6, -2, 1, 0], [11.6, -3, -1, 0], [0, -13.6, 0, 1]]) { const ry = Math.atan2(dx, dz), at = (k) => ({ x: x + dx * k, y: 0.9, z: z + dz * k, ry });
    b.at('iron', new THREE.CylinderGeometry(0.06, 0.06, 0.5, 12).rotateX(Math.PI / 2), '#8a9099', at(0.22)); b.at('iron', new THREE.CylinderGeometry(0.2, 0.26, 0.22, 16).rotateX(Math.PI / 2), '#3b3e45', at(0.3)); b.at('iron', new THREE.CylinderGeometry(0.3, 0.3, 0.06, 16).rotateX(Math.PI / 2), '#565b64', at(0.2));
    for (let i = 0; i < 6; i++) { const a = i * 1.047; b.at('iron', new THREE.CylinderGeometry(0.03, 0.03, 0.1, 6).rotateX(Math.PI / 2), '#22252a', { x: x + dx * 0.19 + dz * Math.cos(a) * 0.24, y: 0.9 + Math.sin(a) * 0.24, z: z + dz * 0.19 + dx * Math.cos(a) * 0.24, ry }); } }
  for (const [x, y, z, ry, s] of [[-15, 2.3, 5.6, Math.PI, 1.5], [15.5, 2.6, 4.2, Math.PI, 1.6], [14.5, 2.2, -12, Math.PI, 1.2]]) b.hang('gauge', x, y, z - 0.1, s, s, { ry, lit: 0.6 });
  stand(b, 'hy', 8.5, 14.5, 4.4, 1.4, 2.6, 1.3); stand(b, 'apy', -16.5, -15, 3.4, 1.2, 0.8, 1.2); stand(b, 'health', 18.5, -3, 3.4, 1.2, -1.4, 1.2); b.hang('leak', -15, 1.6, 5.35, 1.7, 0.52, { ry: Math.PI, lit: 0.5 }); grave(b, 6.2, -19, 'e1', 3);
  // Three valves somebody shut. Open them all and the yield comes up out of the ground
  for (const [x, z] of [[-15.6, -2], [11.6, -3], [0, -13.6]]) { b.at('glow', new THREE.RingGeometry(0.95, 1.05, 30).rotateX(-Math.PI / 2), ORANGE, { x, y: 0.06, z }, 0.9); }
  sign(b, 'valves', 460, 150, ['OPEN ALL THREE VALVES', 'then stand on the outlet'], { back: '#151313', accent: ORANGE }); stand(b, 'valves', -5.6, 10.6, 3, 1, 2.4, 1.1);
  b.site.spots = { valves: [[-15.6, -2], [11.6, -3], [0, -13.6]].map(([x, z]) => ({ x, z, near: 2.3 })), vent: { x: -9, z: 8.6, r: 1.9, y: 0.3 }, wheels: [[-15.6, 0.9, -2, -Math.PI / 2], [11.6, 0.9, -3, Math.PI / 2], [0, 0.9, -13.6, Math.PI]], gauges: [[-15, 2.3, 5.6, 1.5], [15.5, 2.6, 4.2, 1.6], [14.5, 2.2, -12, 1.2]], steam: [[-15, 1.35, -9], [11, 1.35, 0.5], [-19, 1.35, -12], [-6, 1.35, -13], [15.5, 5.9, 7]], map: { x: 0, y: 8.95, z: -2.2, floor: 7.8 } };
  return b;
}

// A picture of somebody, sixteen dots across
export function talis(loc, api) {
  const b = new Build(loc, api, { sheet: [2048, 1024] }), WHITE = '#e9e6de';
  // Four Anons, three Ninjas, six Quants. No two alike next to each other. The only Pip is the one on a wall of its own
  const SHOW = [0, 8, 4, 9, 1, 5, 10, 2, 11, 6, 12, 3, 13]; for (const i of SHOW) b.art('n' + i, 360, 360, (x, w) => nft(x, i, 0, 0, w));
  for (const i of [0, 4, 8]) b.art(nameOf(i), 400, 64, (x, w, h) => { x.fillStyle = '#f6f4ee'; x.fillRect(0, 0, w, h); middle(x, w / 2, h / 2, w, h, (g) => fit(g, nameOf(i), w / 2, 46, w * 0.9, 42, `700 %px ${SLIM}`, '#16161a', 'center')); });
  b.art('name', 900, 130, (x, w, h) => { x.fillStyle = '#0d0d10'; x.fillRect(0, 0, w, h); x.letterSpacing = '14px'; fit(x, 'TALIS PROTOCOL', w / 2 + 7, 92, w * 0.82, 76, `300 %px ${SANS}`, '#fff', 'center'); x.letterSpacing = '0px'; });
  b.art('floorp', 420, 120, (x, w, h) => { x.fillStyle = '#16161a'; x.fillRect(0, 0, w, h); fit(x, 'FLOOR PRICE: THIS FLOOR', w / 2, 80, w * 0.9, 60, `700 %px ${SLIM}`, '#fdf04a', 'center'); });
  b.pave(0, 0, 46, 46, { tile: 2.2, round: true, color: ['#8f8c86', '#9b9891', '#817e79'], miss: 0.06, gap: 0.02 });
  // The mark, out of tube
  const T = { x: 0, y: 4.5, z: 18.5, ry: Math.PI, rz: -0.12, rx: 0.08, s: 1.35 }, p3 = (l, z = 0) => l.map(([x, y]) => [x, y, z]);
  const w0 = TALIS.white[0]; raise(b, [[pipe(p3(w0.slice(2, 10)), 0.27, 60, 12), WHITE], [pipe(p3(w0.slice(0, 3)), 0.27, 8, 12, false), WHITE], [pipe(p3(w0.slice(9)), 0.27, 20, 12), WHITE]], T);
  const ruler = new THREE.Shape(); [[-1.15, 3.85], [0.35, 4.55], [3.75, -2.1], [2.05, -2.95]].forEach(([x, y], i) => ruler[i ? 'lineTo' : 'moveTo'](x, y)); raise(b, [[slabOf(ruler, 0.4, { bevel: 0.1 }), '#17171b'], ...[[-1.15, 3.85, 0.35, 4.55], [0.35, 4.55, 3.75, -2.1], [3.75, -2.1, 2.05, -2.95], [2.05, -2.95, -1.15, 3.85]].map(([a, c, d, e]) => [pipe([[a, c, 0], [d, e, 0]], 0.25, 2, 12, false), WHITE]), ...[[-1.15, 3.85], [0.35, 4.55], [3.75, -2.1], [2.05, -2.95], ...w0.slice(0, 3), w0[12]].map(([x, y]) => [new THREE.SphereGeometry(0.265, 12, 10).translate(x, y, 0), WHITE]), ...TALIS.dots.map(([x, y]) => [new THREE.SphereGeometry(0.26, 14, 10).scale(1, 1, 1.3).translate(x, y, 0), '#fff'])], T);
  raise(b, [[pipe(p3(TALIS.green, 0.1), 0.25, 60, 12), '#63e06d'], [new THREE.TorusGeometry(0.95, 0.25, 12, 36).translate(TALIS.ring[0], TALIS.ring[1], 0.42), '#fdf04a'], [new THREE.CylinderGeometry(0.8, 0.8, 0.3, 28).rotateX(Math.PI / 2).translate(TALIS.ring[0], TALIS.ring[1], 0.36), '#101013']], T);
  b.site.solid(0, 18.5, 11.5, 1.4, 10); b.lamp(0, 4.5, 14, '#f4f0ff', 110); b.lamp(-4, 1.6, 15, '#63e06d', 30); b.box(0, 18.7, 6, 1.8, 0.6, { color: '#8a867f', ry: 0.05 });
  b.hang('name', 0, 0.95, 14.5, 5.6, 0.8, { ry: Math.PI, rx: -0.2, lit: 1, back: {}, depth: 0.3 }); b.box(0, 14.8, 5.8, 0.5, 0.95, { mat: 'plain', color: '#131317' });
  // Gallery walls, some of them down to a height that can be jumped
  let n = 0; const art = (x, y, z, s, ry, rz = 0) => { const k = SHOW[n % SHOW.length]; n++; b.box(x - Math.sin(ry) * 0.05, z - Math.cos(ry) * 0.05, s + 0.3, 0.12, s + 0.3, { y: y - s / 2 - 0.15, ry, rz, mat: 'wood', color: b.pick(['#8a6a2e', '#1c1a1a', '#e8e4d8']), solid: false }); b.hang('n' + k, x + Math.sin(ry) * 0.04, y, z + Math.cos(ry) * 0.04, s, s, { ry, rz, lit: 0.82 }); b.hang(nameOf(k), x + Math.sin(ry) * 0.03, y - s / 2 - 0.36, z + Math.cos(ry) * 0.03, 1.12, 0.18, { ry, lit: 0.7 }); };
  const wall = (x, z, w, ry, h = 3.4, hung = true) => { b.box(x, z, w, 0.5, h, { ry, mat: 'plaster', color: '#d9d5cb' }); b.box(x, z, w + 0.06, 0.56, 0.22, { ry, mat: 'plaster', color: '#5d5a55', solid: false }); for (let i = 0; i < w; i += 1.1) if (b.r() < 0.5) b.box(x + Math.cos(ry) * (i - w / 2 + 0.5), z - Math.sin(ry) * (i - w / 2 + 0.5), 0.5 + b.r(0.5), 0.5, 0.2 + b.r(0.35), { y: h - 0.02, ry, mat: 'plaster', color: '#c9c5ba', solid: false, soft: 0.03 }); if (hung && h > 2.4) for (const k of [0, Math.PI]) { const m = Math.max(1, Math.floor(w / 2.7)); for (let i = 0; i < m; i++) { const o = (i - (m - 1) / 2) * 2.6; art(x + Math.cos(ry) * o + Math.sin(ry + k) * 0.31, 1.95 + b.r(0.15), z - Math.sin(ry) * o + Math.cos(ry + k) * 0.31, 1.5, ry + k, b.r() < 0.16 ? b.r(0.2, -0.2) : 0); } } };
  wall(-8, -6, 8, 0); wall(-12, -1.8, 8, Math.PI / 2); wall(-4, -2.2, 7, Math.PI / 2); wall(-8, 6, 5.4, 0); wall(7.5, -8, 8, 0); wall(11.6, -3, 9, Math.PI / 2); wall(5, 2, 8, 0); wall(1, -9, 6, Math.PI / 2); wall(11, 8.5, 6, 0.5);
  wall(-7.9, 2, 7.6, 0, 1.35, false); wall(7.5, -3, 7.2, 0, 1.3, false); wall(-2, -13.2, 6, 0, 1.35, false); wall(1.6, 7, 5.8, 0.1, 1.3, false); wall(-13.6, 8.5, 5, -0.7, 1.35, false); wall(14.5, -11, 5, 0.8, 1.35, false); wall(-11.5, -12.5, 6, 0.5, 1.4, false);
  // A pencil the size of a tree trunk, leaning on the wall: a way up
  const len = 10.4, h0 = 0.7, h1 = 3.5, a = Math.atan2(h1 - h0, len), px = 9.4, pz = 2, mid = (h0 + h1) / 2; const pen = (g, c, along) => { g.translate(0, along, 0); g.rotateX(Math.PI / 2 - a); turned(g, { x: px + len / 2, y: mid - 0.46, z: pz, ry: -Math.PI / 2 }); b.put('paint', g, c); };
  pen(new THREE.CylinderGeometry(0.72, 0.72, 8.6, 6), '#f0b91e', 0); pen(new THREE.CylinderGeometry(0.72, 0.72, 0.6, 18), '#b9bec6', 4.6); pen(new THREE.CylinderGeometry(0.7, 0.72, 0.7, 18), '#e58a94', 5.2); pen(new THREE.ConeGeometry(0.72, 1.5, 6).rotateX(Math.PI), '#dcb98a', -5.05); pen(new THREE.ConeGeometry(0.25, 0.52, 6).rotateX(Math.PI), '#222', -5.56);
  b.site.solid(px + len / 2, pz, 1.15, len, mid + 0.15, { ry: -Math.PI / 2, slope: (h1 - h0) / len, y0: -0.5 }); b.box(px + len + 0.9, pz, 1.1, 1.4, 0.9, { mat: 'wood', color: '#7b5a38' });
  // Busts on plinths, out of cubes
  const bust = (x, z, c, hat, ry) => { b.box(x, z, 1.3, 1.3, 1.5, { mat: 'plaster', color: '#efece4' }); const cube = (w, h, d, X, Y, Z, col) => b.at('plain', turned(new THREE.BoxGeometry(w, h, d), { x: X, y: Y, z: Z }), col, { x, y: 1.5, z, ry }); cube(0.9, 0.35, 0.5, 0, 0.18, 0, '#24262c'); cube(0.34, 0.2, 0.34, 0, 0.44, 0, c); cube(0.8, 0.8, 0.72, 0, 0.92, 0, c); for (const k of [-1, 1]) cube(0.16, 0.16, 0.05, k * 0.2, 0.98, 0.36, '#0c0c10'); cube(0.36, 0.08, 0.05, 0.03, 0.7, 0.36, '#0c0c10'); cube(0.9, 0.24, 0.82, 0, 1.4, 0, hat); cube(0.9, 0.08, 0.4, 0, 1.3, 0.5, hat); b.site.solid(x, z, 0.9, 0.8, 3, { ry }); b.lamp(x, 3.4, z - 1.2, '#fff0d8', 18); };
  bust(-8, -2.6, '#9be07a', '#c22a17', Math.PI); bust(7, -12.5, '#f4c9a0', '#8a5cf6', Math.PI); bust(-2, 10, '#c9d4e6', '#f0b91e', Math.PI); bust(15.5, 5, '#b9855a', '#1fa37a', -1.6);
  for (let i = 0; i < 22; i++) { const x = b.r(17, -17), z = b.r(12, -17), s = b.r(1.1, 0.3); b.at('floor', new THREE.CircleGeometry(s, 14).scale(1, b.r(1, 0.5), 1).rotateX(-Math.PI / 2), b.pick(['#63e06d', '#fdf04a', '#e0563a', '#2b6cc4', '#d94f8c']), { x, y: 0.07 + i * 0.0006, z, ry: b.r(6) }); }
  stand(b, 'floorp', -14, -6.6, 3.4, 1, 0.9, 1.1, 0.9); for (const [x, z, c] of [[-8, 0, '#fff0d8'], [7, -5.5, '#fff0d8'], [5, 4.5, '#ffe9c8'], [-8, -9, '#e9e4ff']]) b.lamp(x, 3.2, z, c, 24);
  // The one that is not for sale, on a wall of its own
  { const X = 6, Z = -18.5, S = 2.6, Y = 2.45; b.box(X, Z, 5, 0.5, 4.4, { mat: 'plaster', color: '#17171b' }); b.box(X, Z, 5.06, 0.56, 0.22, { mat: 'plaster', color: '#5d5a55', solid: false });
    for (const k of [-1, 1]) { b.at('iron', new THREE.BoxGeometry(S + 0.5, 0.2, 0.16), '#c9a23a', { x: X, y: Y + k * (S / 2 + 0.14), z: Z + 0.3 }); b.at('iron', new THREE.BoxGeometry(0.2, S + 0.5, 0.16), '#c9a23a', { x: X + k * (S / 2 + 0.14), y: Y, z: Z + 0.3 }); }
    b.at('plain', new THREE.BoxGeometry(S + 0.1, S + 0.1, 0.04), '#0b0b0d', { x: X, y: Y, z: Z + 0.26 });
    b.art('pip1', 420, 110, (x, w, h) => { x.fillStyle = '#f6f4ee'; x.fillRect(0, 0, w, h); fit(x, 'PIP  #1', w / 2, 52, w * 0.8, 50, `700 %px ${SLIM}`, '#16161a', 'center'); fit(x, 'Not for sale. Do not touch.', w / 2, 92, w * 0.86, 28, `500 %px ${SLIM}`, '#8a1d1d', 'center'); });
    b.hang('pip1', X, Y - S / 2 - 0.62, Z + 0.27, 1.7, 0.44, { lit: 0.8 });
    for (const k of [-1, 1]) { b.drum(X + k * 2.1, Z + 2, 0.07, 1, { mat: 'iron', color: '#c9a23a', sides: 8, solid: false }); b.at('iron', new THREE.SphereGeometry(0.11, 10, 8), '#c9a23a', { x: X + k * 2.1, y: 1.05, z: Z + 2 }); }
    b.put('paint', pipe([[X - 2.1, 0.95, Z + 2], [X - 1, 0.7, Z + 2], [X, 0.62, Z + 2], [X + 1, 0.7, Z + 2], [X + 2.1, 0.95, Z + 2]], 0.045, 20, 6, false), '#8a1d1d');
    b.lamp(X, 3.6, Z + 2.4, '#fff0d8', 30); b.at('glow', new THREE.SphereGeometry(0.09, 8, 6), '#ff2a1c', { x: X + 2.2, y: 4.1, z: Z + 0.3 }, 2);
    b.site.spots = { frame: { x: X, y: Y, z: Z + 0.285, ry: 0, s: S, near: 2.7 } }; }
  return b;
}

export function room(loc, api) {
  const b = new Build(loc, api, { sheet: [2048, 1024] }), K = 3.4; // everything this much too big
  // The screen in the middle: where this is going
  b.art('m1', 1000, 595, (x, w, h) => {
    x.fillStyle = '#080b1c'; x.fillRect(0, 0, w, h); const X = 34, Y = 196, W = w - 190, H = h - 236, f = (t) => 0.05 + 0.89 * (0.12 * t + 0.88 * t ** 3.1), at = (k) => Y + H * (1 - k);
    for (let i = 0; i <= 4; i++) { x.fillStyle = 'rgba(150,165,230,.14)'; x.fillRect(X, at(0.05 + i * 0.2225), W, 2); if (i < 4) fit(x, '$' + [4, 50, 100, 150][i], X + W + 16, at(0.05 + i * 0.2225) + 10, 120, 30, `500 %px ${SLIM}`, '#8f9ac8'); }
    const under = x.createLinearGradient(0, Y, 0, Y + H); under.addColorStop(0, 'rgba(47,229,150,.4)'); under.addColorStop(1, 'rgba(47,229,150,0)'); x.fillStyle = under; x.beginPath(); x.moveTo(X, Y + H); for (let i = 0; i <= 60; i++) x.lineTo(X + (W * i) / 60, at(f(i / 60))); x.lineTo(X + W, Y + H); x.fill();
    const n = 34, s = W / n; let o = f(0); for (let i = 0; i < n; i++) { const v = i === n - 1 ? f(1) : f((i + 1) / n) + (b.rand() - 0.62) * 0.035, hi = Math.min(0.99, Math.max(o, v) + b.rand() * 0.03), lo = Math.max(0, Math.min(o, v) - b.rand() * 0.03); x.fillStyle = v >= o ? '#2fe596' : '#12875a'; x.fillRect(X + (i + 0.44) * s, at(hi), s * 0.12, (hi - lo) * H); x.fillRect(X + (i + 0.16) * s, at(Math.max(o, v)), s * 0.68, Math.max(3, Math.abs(v - o) * H)); o = v; }
    x.strokeStyle = '#ffd24a'; x.lineWidth = 3; x.setLineDash([12, 9]); x.beginPath(); x.moveTo(X, at(f(1))); x.lineTo(X + W, at(f(1))); x.stroke(); x.setLineDash([]); x.fillStyle = '#ffd24a'; x.beginPath(); x.roundRect(X + W + 6, at(f(1)) - 25, 138, 50, 8); x.fill(); fit(x, '$217', X + W + 75, at(f(1)) + 15, 120, 44, `700 %px ${SLIM}`, '#15110a', 'center');
    x.fillStyle = '#111634'; x.fillRect(0, 0, w, 146); L.injective(x, 82, 73, 100); fit(x, '1 INJ = $217', 154, 106, 480, 112, `700 %px ${SLIM}`, '#fff'); fit(x, 'INJ / USDT', w - 34, 64, 260, 46, `500 %px ${SLIM}`, '#b9c2ee', 'right'); fit(x, '+4,507%', w - 34, 120, 260, 54, `700 %px ${SLIM}`, '#2fe596', 'right');
    x.fillStyle = '#4d3dff'; x.beginPath(); x.roundRect(X + 22, Y + 42, 330, 92, 12); x.fill(); middle(x, X + 187, Y + 88, 400, 120, (g) => fit(g, 'THE FUTURE', 200, 84, 290, 72, `700 %px ${SLIM}`, '#fff', 'center'));
  });
  b.art('m2', 780, 464, (x, w, h) => { x.fillStyle = '#080b14'; x.fillRect(0, 0, w, h); const f = (t) => 0.08 + 0.8 * t ** 2.2; const n = 44; x.fillStyle = 'rgba(47,229,150,.22)'; x.strokeStyle = '#2fe596'; x.lineWidth = 7; x.lineJoin = 'round'; const pt = []; for (let i = 0; i <= n; i++) pt.push([40 + ((w - 80) * i) / n, h - 24 - (h - 160) * (f(i / n) + (i && i < n ? (b.rand() - 0.5) * 0.05 : 0))]); x.beginPath(); pt.forEach((q, i) => x[i ? 'lineTo' : 'moveTo'](...q)); x.stroke(); x.lineTo(w - 40, h); x.lineTo(40, h); x.fill(); fit(x, 'MY BAGS', 32, 76, 330, 68, `700 %px ${SLIM}`, '#fff'); fit(x, '+9,999%', w - 32, 76, 330, 68, `700 %px ${SLIM}`, '#2fe596', 'right'); x.strokeStyle = '#ffe26a'; x.lineWidth = 6; x.beginPath(); x.arc(pt[3][0], pt[3][1], 26, 0, 7); x.stroke(); fit(x, 'bought here', pt[3][0] + 8, pt[3][1] - 48, 260, 46, `700 %px ${SLIM}`, '#ffe26a'); });
  b.art('m3', 780, 464, (x, w, h) => wallOf(x, w, h, 0, 7, 2));
  b.art('time', 300, 120, (x, w, h) => { x.fillStyle = '#0a0505'; x.fillRect(0, 0, w, h); fit(x, '3:23', w / 2, 100, w * 0.8, 110, `700 %px ${SLIM}`, '#ff3a2c', 'center'); });
  b.art('phone', 460, 920, (x, w, h) => { x.scale(2, 2); w /= 2; h /= 2; const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#191a4a'); g.addColorStop(1, '#5d2a8a'); x.fillStyle = g; x.fillRect(0, 0, w, h); fit(x, '3:23', w / 2, 92, 150, 70, `300 %px ${SANS}`, '#fff', 'center'); [['INJ', 'Up again'], ['INJ', 'Still up'], ['Mom', 'Are you eating?'], ['Injective', 'Block produced']].forEach(([a, c], i) => { const y = 130 + i * 78; x.fillStyle = 'rgba(255,255,255,.88)'; x.beginPath(); x.roundRect(12, y, w - 24, 68, 14); x.fill(); fit(x, a, 26, y + 26, 180, 20, `700 %px ${SANS}`, '#222'); fit(x, c, 26, y + 53, 180, 22, `400 %px ${SANS}`, '#222'); }); });
  b.art('neon', 460, 150, (x, w, h) => { x.fillStyle = '#0c0a14'; x.fillRect(0, 0, w, h); x.shadowColor = '#ff3fa0'; x.shadowBlur = 24; fit(x, 'one more trade', w / 2, 98, w * 0.88, 92, `700 %px ${GOTHIC}`, '#ff9fd2', 'center'); x.shadowBlur = 0; });
  const poster = (n, [top, low], ink, accent, mark, big, small) => b.art(n, 660, 910, (x, w, h) => {
    const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, top); g.addColorStop(1, low); x.fillStyle = g; x.fillRect(0, 0, w, h);
    const glow = x.createRadialGradient(w / 2, h * 0.36, 20, w / 2, h * 0.36, w * 0.62); glow.addColorStop(0, 'rgba(255,255,255,.17)'); glow.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = glow; x.fillRect(0, 0, w, h);
    x.strokeStyle = accent; x.lineWidth = 5; x.strokeRect(30, 30, w - 60, h - 60); x.save(); mark(x, w / 2, h * 0.36, w * 0.52); x.restore();
    big.forEach((t, i) => middle(x, w / 2, h * (big.length > 1 ? 0.69 + i * 0.115 : 0.74), w, 170, (c) => fit(c, t, w / 2, 130, w * 0.8, 112, `700 %px ${SLIM}`, ink, 'center')));
    middle(x, w / 2, h * 0.9, w, 90, (c) => fit(c, small, w / 2, 60, w * 0.74, 38, `500 %px ${SLIM}`, accent, 'center'));
  });
  poster('p1', ['#5a4bff', '#1b1280'], '#fff', '#cdc8ff', (x, cx, cy, s) => L.injective(x, cx, cy, s * 1.12, '#fff'), ['1 INJ = 1 INJ'], 'ALWAYS HAS BEEN');
  poster('p2', ['#f7f1e2', '#e2d7ba'], '#1b1b1d', '#148055', (x, cx, cy, s) => { x.strokeStyle = '#19a86b'; x.lineWidth = 26; x.lineCap = x.lineJoin = 'round'; x.beginPath(); for (const [i, [a, c]] of [[-0.5, 0.28], [-0.24, 0.02], [-0.06, 0.2], [0.5, -0.36]].entries()) x[i ? 'lineTo' : 'moveTo'](cx + a * s, cy + c * s); x.moveTo(cx + 0.2 * s, cy - 0.36 * s); x.lineTo(cx + 0.5 * s, cy - 0.36 * s); x.lineTo(cx + 0.5 * s, cy - 0.06 * s); x.stroke(); }, ['HANG IN', 'THERE'], 'IT ONLY GOES UP');
  poster('p3', ['#23233a', '#0d0d14'], '#fdf04a', '#a9a4d8', (x, cx, cy, s) => { middle(x, cx, cy, s * 2, s * 2, (c) => { c.fillStyle = '#fdf04a'; c.beginPath(); c.arc(s, s, s * 0.44, 0.45, 5.0); c.arc(s * 1.2, s * 0.86, s * 0.36, 4.62, 0.82, true); c.fill(); }); }, ['SLEEP IS', 'A SHORT POSITION'], 'CLOSE IT');
  b.art('note', 130, 130, (x, w, h) => { x.fillStyle = '#fbe66a'; x.fillRect(0, 0, w, h); ['DO NOT', 'PANIC', 'SELL'].forEach((t, i) => fit(x, t, w / 2, 42 + i * 36, w * 0.86, 36, `700 %px ${SLIM}`, '#3a3010', 'center')); });
  // NO SLEEP: an eye that will not shut, with the moon stuck in it. Goes right round the can
  b.art('can', 904, 520, (x, w, h) => {
    const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#ff8a3c'); g.addColorStop(0.5, '#ff5a52'); g.addColorStop(1, '#d92f7c'); x.fillStyle = g; x.fillRect(0, 0, w, h);
    for (const cx of [w / 4, (w * 3) / 4]) {
      x.strokeStyle = 'rgba(255,240,214,.3)'; x.lineWidth = 7; for (let i = 0; i < 20; i++) { const a = (i / 20) * Math.PI * 2; x.beginPath(); x.moveTo(cx + Math.cos(a) * 128, 168 + Math.sin(a) * 96); x.lineTo(cx + Math.cos(a) * 176, 168 + Math.sin(a) * 134); x.stroke(); }
      x.fillStyle = '#1d0f2b'; x.beginPath(); x.moveTo(cx - 132, 168); x.quadraticCurveTo(cx, 40, cx + 132, 168); x.quadraticCurveTo(cx, 296, cx - 132, 168); x.fill();
      x.fillStyle = '#fff3da'; x.beginPath(); x.moveTo(cx - 110, 168); x.quadraticCurveTo(cx, 62, cx + 110, 168); x.quadraticCurveTo(cx, 274, cx - 110, 168); x.fill();
      x.fillStyle = '#1d0f2b'; x.beginPath(); x.arc(cx, 168, 49, 0, 7); x.fill(); x.fillStyle = '#ffd24a'; x.beginPath(); x.arc(cx, 168, 31, 0.45, 5.0); x.arc(cx + 14, 158, 25, 4.62, 0.82, true); x.fill();
      x.fillStyle = '#1d0f2b'; x.beginPath(); x.roundRect(cx - 172, 296, 344, 116, 16); x.fill(); middle(x, cx, 354, 420, 160, (c) => fit(c, 'NO SLEEP', 210, 118, 308, 100, `700 %px ${SLIM}`, '#fff3da', 'center'));
      middle(x, cx, 452, 420, 80, (c) => fit(c, 'ENERGY DRINK', 210, 54, 300, 46, `700 %px ${SLIM}`, '#fff3da', 'center'));
    }
    x.fillStyle = '#ffd24a'; x.fillRect(0, h - 22, w, 8); x.fillRect(0, 14, w, 8);
  });
  // Toilet paper: quilted, with a dotted line to tear along at every sheet
  b.art('sheet', 512, 170, (x, w, h) => { x.fillStyle = '#fbf8f1'; x.fillRect(0, 0, w, h); for (let j = 0; j < 8; j++) for (let i = 0; i < 24; i++) { const X = (i + (j % 2) / 2 + 0.25) * (w / 24), Y = (j + 0.5) * (h / 8); x.fillStyle = '#ddd6c7'; x.beginPath(); x.arc(X, Y, 3.6, 0, 7); x.fill(); x.fillStyle = '#fff'; x.beginPath(); x.arc(X - 1.3, Y - 1.3, 2.4, 0, 7); x.fill(); } x.strokeStyle = '#b5ab97'; x.lineWidth = 3; x.setLineDash([8, 7]); for (let i = 0; i < 4; i++) { x.beginPath(); x.moveTo((i + 0.5) * (w / 4), 0); x.lineTo((i + 0.5) * (w / 4), h); x.stroke(); } x.setLineDash([]); });
  b.art('band', 420, 120, (x, w, h) => { x.fillStyle = '#4d3dff'; x.fillRect(0, 0, w, h); middle(x, w / 2, 42, w, 90, (c) => fit(c, 'SOFT LANDING', w / 2, 62, w * 0.86, 56, `700 %px ${SLIM}`, '#fff', 'center')); middle(x, w / 2, 92, w, 60, (c) => fit(c, 'TOILET PAPER, 3 PLY', w / 2, 42, w * 0.8, 32, `500 %px ${SLIM}`, '#dcd8ff', 'center')); });
  b.art('pizza', 300, 300, (x, w, h) => { x.fillStyle = '#d9c7a0'; x.fillRect(0, 0, w, h); x.strokeStyle = '#b3261c'; x.lineWidth = 10; x.strokeRect(14, 14, w - 28, h - 28); fit(x, 'PIZZA', w / 2, 150, 220, 96, `700 %px ${SLIM}`, '#b3261c', 'center'); fit(x, '10,000 BTC', w / 2, 212, 220, 48, `700 %px ${SLIM}`, '#3a2a18', 'center'); });
  b.art('spines', 260, 60, (x, w, h) => { x.fillStyle = '#1d3a6b'; x.fillRect(0, 0, w, h); fit(x, 'HOW TO TRADE, VOL 1 OF 1', w / 2, 43, w * 0.9, 40, `700 %px ${SLIM}`, '#f2ead6', 'center'); });
  b.art('trip', 420, 140, (x, w, h) => { x.fillStyle = '#e9e4d6'; x.fillRect(0, 0, w, h); fit(x, 'GET RICH SLOWLY', w / 2, 92, w * 0.9, 70, `700 %px ${SLIM}`, '#7a1d28', 'center'); });
  // Floorboards and a rug; what is left of two walls
  for (let i = 0; i < 24; i++) for (let j = 0; j < 4; j++) { const x = -17.3 + i * 1.5, off = (i % 3) * 2.6, z0 = Math.max(-16, -18 + j * 9 - off), z1 = Math.min(16, -9 + j * 9 - off); if (z1 - z0 < 0.4 || b.r() < 0.05 || (Math.hypot(x / 17.5, z0 / 16) > 1.22 && b.r() < 0.6)) continue; b.at('floor', new THREE.PlaneGeometry(1.46, z1 - z0 - 0.04, 1, 3).rotateX(-Math.PI / 2), b.pick(['#6b4a30', '#75522f', '#5e4029', '#7d5a39']), { x, y: 0.045 + b.r(0.012), z: (z0 + z1) / 2 }); } b.site.paves.push({ x: 0, z: 0, hw: 17.8, hd: 15.8, c: 1, s: 0, r: 0 });
  b.mark(-2, -3, 11, 8, '#4a2a6b', { lift: 0.066, ry: 0.08 }); b.mark(-2, -3, 10, 7, '#6a46a0', { lift: 0.071, ry: 0.08 });
  const wallBlock = (x, z, w, ry, h) => { b.box(x, z, w, 0.6, h, { ry, mat: 'plaster', color: '#47506b', soft: 0 }); b.box(x, z, w, 0.8, 0.5, { ry, mat: 'wood', color: '#d9d3c4', solid: false, soft: 0 }); };
  wallBlock(-13.5, 15.5, 8, 0, 9.2); wallBlock(-6, 15.5, 7, 0, 10); wallBlock(1, 15.5, 7, 0, 9.6); wallBlock(7.5, 15.5, 6, 0, 7.2); wallBlock(12, 15.5, 3, 0, 4.2); wallBlock(-17.5, 11.5, 8, Math.PI / 2, 8.4); wallBlock(-17.5, 4.6, 5.8, Math.PI / 2, 6.1); wallBlock(-17.5, 0, 3.4, Math.PI / 2, 3);
  b.hang('neon', -2, 8.2, 15.1, 5.4, 1.75, { ry: Math.PI, lit: 1.7, back: {} }); b.lamp(-2, 7.4, 13.4, '#ff4fa8', 70); for (const [n, x, y, z, ry] of [['p1', -12.8, 5.4, 15.06, Math.PI], ['p3', 7.4, 4.6, 15.06, Math.PI], ['p2', -17.06, 5, 11, Math.PI / 2]]) b.hang(n, x, y, z, 2.9, 4, { ry, lit: 0.7, back: { mat: 'wood', color: '#15110f' }, depth: 0.12 }); b.hang('time', -17.05, 4.3, 5, 2.5, 1, { ry: Math.PI / 2, lit: 1.8, back: {} }); b.lamp(-15.5, 4, 5, '#ff4a3a', 24);
  // The desk. High enough to run under, and the best place to be
  const D = 12.2, top = 0.78 * K; b.box(-3, D, 13, 3.4, 0.24, { y: top - 0.24, mat: 'wood', color: '#33251d', soft: 0.06 }); for (const [x, z] of [[-9.2, 10.9], [3.2, 10.9], [-9.2, 13.6], [3.2, 13.6]]) b.box(x, z, 0.34, 0.34, top - 0.2, { mat: 'iron', color: '#22252b' }); b.box(1.7, 12.4, 2.6, 2.6, top - 0.26, { mat: 'wood', color: '#2c201a' }); for (let i = 0; i < 3; i++) b.at('iron', new THREE.BoxGeometry(0.9, 0.08, 0.1), '#b9bec6', { x: 1.7, y: 0.6 + i * 0.75, z: 11.05 });
  for (const [n, x, ry, z] of [['m2', -7.4, -0.35, 13], ['m1', -3.2, 0, 13.3], ['m3', 1, 0.35, 13]]) { b.hang(n, x, top + 1.65, z, 3.9, 2.32, { ry: Math.PI + ry, lit: 1.3, back: { mat: 'plain', color: '#101216' }, depth: 0.22 }); b.box(x, z + 0.25, 0.35, 0.3, 0.8, { y: top, mat: 'iron', color: '#1b1d22', solid: false }); b.box(x, z + 0.1, 1.5, 0.9, 0.08, { y: top, mat: 'iron', color: '#1b1d22', solid: false }); b.site.solid(x, z + 0.1, 3.9, 0.5, top + 2.85, { ry, y0: top }); }
  b.lamp(-3, top + 1.6, 10.6, '#7ab8ff', 80); b.lamp(-7.5, top + 1.4, 10.8, '#ff6a6a', 30);
  b.box(-3.4, 11.35, 3.4, 1.15, 0.14, { y: top, mat: 'plain', color: '#15171b' }); for (let r = 0; r < 4; r++) for (let i = 0; i < 13; i++) b.at('glow', new THREE.BoxGeometry(0.2, 0.05, 0.2), new THREE.Color().setHSL((i / 13 + r * 0.06) % 1, 0.8, 0.5).getStyle(), { x: -4.95 + i * 0.255, y: top + 0.17, z: 10.95 + r * 0.26 }, 0.55); b.at('plain', new THREE.SphereGeometry(0.34, 16, 10).scale(0.8, 0.5, 1.25), '#1b1d22', { x: -0.9, y: top + 0.1, z: 11.4 });
  const tin = new THREE.LatheGeometry([[0, 0.05], [0.25, 0.05], [0.28, 0], [0.31, 0.02], [0.36, 0.1], [0.36, 1.3], [0.3, 1.41], [0.315, 1.43], [0.315, 1.455], [0.285, 1.455], [0.275, 1.415], [0, 1.415]].map(([x, y]) => new THREE.Vector2(x, y - 0.7275)), 32);
  const can = (x, z, y = 0, fall = false, ry = b.r(0.5, -0.5)) => { const r = 0.364, h = 1.455, rz = fall ? Math.PI / 2 : 0, Y = y + (fall ? 0.4 : h / 2), o = { x, y: Y, z, ry, rz };
    b.at('iron', tin.clone(), '#d3d8e0', o); b.at('iron', new THREE.CylinderGeometry(0.075, 0.075, 0.02, 14).scale(1, 1, 1.5).translate(0, 0.7, 0.05), '#f2c94c', o); const q = ry + Math.PI / 2; if (fall) b.hang('can', x + Math.sin(ry) * r, Y, z + Math.cos(ry) * r, Math.PI * 2 * r, 1.18, { ry, rz, lit: 0.55, curve: r }); else b.hang('can', x + Math.sin(q) * r, Y, z + Math.cos(q) * r, Math.PI * 2 * r, 1.18, { ry: q, lit: 0.55, curve: r });
    if (!fall) b.site.drum(x, z, r, y + h, y > 0.6 ? y : -0.5); else b.site.drum(x, z, 0.6, y + 0.74, y > 0.6 ? y : -0.5); };
  can(-9.1, 11.3, top); can(-8.2, 10.95, top); can(3, 11.95, top); can(5.6, 9.2); can(6.5, 8.6); can(-10.8, 7.6, 0, true); can(8.5, -2.6, 0, true); can(4.2, -8.8);
  // Two of them are open, with a straw bent down to where a seedling can reach it
  b.site.spots = { cans: [[5.6, 9.2, -2.2], [4.2, -8.8, 0.7]].map(([x, z, a]) => { const dx = Math.sin(a), dz = Math.cos(a), pts = [[x + dx * 0.12, 0.9, z + dz * 0.12], [x + dx * 0.16, 1.5, z + dz * 0.16], [x + dx * 0.24, 1.86, z + dz * 0.24], [x + dx * 0.5, 1.98, z + dz * 0.5], [x + dx * 0.78, 1.8, z + dz * 0.78], [x + dx * 0.9, 1.3, z + dz * 0.9], [x + dx * 0.93, 0.92, z + dz * 0.93]];
    b.put('glow', pipe(pts, 0.045, 28, 8, false), '#ff5fb0', 0.85); for (let i = 0; i < 5; i++) b.at('glow', new THREE.TorusGeometry(0.05, 0.012, 5, 10).rotateX(Math.PI / 2), '#fff3da', { x: x + dx * 0.915, y: 1.02 + i * 0.07, z: z + dz * 0.915 }, 0.9);
    b.at('iron', new THREE.CircleGeometry(0.1, 14).rotateX(-Math.PI / 2), '#0a0a0c', { x: x + dx * 0.12, y: 1.462, z: z + dz * 0.12 }); b.at('glow', new THREE.RingGeometry(0.62, 0.7, 36).rotateX(-Math.PI / 2), '#ff5fb0', { x, y: 0.05, z }, 0.7); b.lamp(x + dx * 0.9, 1.2, z + dz * 0.9, '#ff5fb0', 10);
    return { x: x + dx * 0.93, z: z + dz * 0.93, near: 1.5, pts, a }; }) };
  // Toilet paper, for the days that went the other way
  const paper = (x, z, { y = 0, r = 0.62, h = 1.06, lie = false, ry = 0, band = true, solid = true } = {}) => { const rz = lie ? Math.PI / 2 : 0, Y = y + (lie ? r : h / 2), core = r * 0.36, o = { x, y: Y, z, ry, rz };
    const ends = []; for (let i = 0; i <= 12; i++) ends.push(new THREE.Vector2(core + ((r - 0.012 - core) * i) / 12, h / 2 - (i === 12 ? 0.03 : i % 2 ? 0.012 : 0)));
    for (const k of [1, -1]) { const g = new THREE.LatheGeometry(ends.map((p) => new THREE.Vector2(p.x, p.y)).reverse(), 36); if (k < 0) g.rotateX(Math.PI); b.at('plaster', g, '#f4efe4', o); }
    b.at('plaster', new THREE.CylinderGeometry(core, core, h - 0.01, 28, 1, true).scale(-1, 1, 1), '#a9814f', o); b.at('plaster', new THREE.TorusGeometry(core, 0.022, 6, 28).rotateX(Math.PI / 2).translate(0, h / 2, 0), '#c79c66', o); b.at('plaster', new THREE.TorusGeometry(core, 0.022, 6, 28).rotateX(Math.PI / 2).translate(0, -h / 2, 0), '#c79c66', o);
    b.hang('sheet', x + Math.sin(ry) * r, Y, z + Math.cos(ry) * r, Math.PI * 2 * r, h - 0.04, { ry, rz, lit: 0.3, curve: r }); if (band) b.hang('band', x + Math.sin(ry) * (r + 0.012), Y, z + Math.cos(ry) * (r + 0.012), 1.5, 0.43, { ry, rz, lit: 0.5, curve: r + 0.012 });
    if (solid) b.site.drum(x, z, lie ? Math.max(r, h / 2) : r, Y + (lie ? r : h / 2), y > 0.6 ? y : -0.5); };
  // One on the edge of the desk, running over it; three stacked up; one that got away
  paper(2.7, 10.98, { y: top, r: 0.5, h: 0.92, lie: true, ry: Math.PI, band: false }); b.hang('sheet', 2.7, top + 0.5 - 0.95, 10.472, 1.9, 0.88, { ry: Math.PI, rz: Math.PI / 2, lit: 0.3 });
  paper(3.2, 6.1, { ry: Math.PI }); paper(4.5, 6.2, { ry: Math.PI + 0.2 }); paper(3.85, 6.15, { y: 1.06, ry: Math.PI - 0.15 });
  paper(-3.6, -8.6, { lie: true, ry: 0.5 }); for (let i = 0; i < 2; i++) { const d = 0.85 + i * 1.7; b.hang('sheet', -3.6 - Math.sin(0.5) * d, 0.085, -8.6 - Math.cos(0.5) * d, 1.7, 1.02, { rx: -Math.PI / 2, ry: 0.5 + Math.PI / 2, lit: 0.3 }); }
  // Coffee, long cold
  b.at('paint', new THREE.LatheGeometry([[0, 0], [0.27, 0], [0.3, 0.04], [0.31, 0.62], [0.27, 0.62], [0.26, 0.5], [0, 0.5]].map(([x, y]) => new THREE.Vector2(x, y)), 28), (px, py, pz, c) => c.set(Math.hypot(px + 0.35, pz - 11.7) < 0.262 && py > top + 0.3 ? '#2a160c' : '#4d3dff'), { x: -0.35, y: top, z: 11.7 }); b.at('paint', new THREE.TorusGeometry(0.17, 0.045, 8, 20), '#4d3dff', { x: 0, y: top + 0.32, z: 11.7 });
  for (const [x, y, rz] of [[-10.2, top + 2.4, 0.1], [-10.6, top + 1.55, -0.1], [-9.9, top + 1.35, 0.05]]) b.hang('note', x, y, 15.17, 0.62, 0.62, { ry: Math.PI, rz, lit: 0.55 });
  // The chair: how to get up there
  // Pushed back from the desk and half turned away, so the button on the floor is clear of it
  { const cx = -6.9, cz = 6.6, cr = 0.45, C = Math.cos(cr), S = Math.sin(cr), at = (lx, lz) => [cx + lx * C + lz * S, cz - lx * S + lz * C], DARK = '#22242b';
    for (let i = 0; i < 5; i++) { const a = i * 1.2566 + cr; b.put('plain', pipe([[cx, 0.4, cz], [cx + Math.sin(a) * 1.25, 0.22, cz + Math.cos(a) * 1.25]], 0.12, 2, 8, false), '#1b1c20'); b.at('plain', new THREE.SphereGeometry(0.2, 10, 8), '#111', { x: cx + Math.sin(a) * 1.25, y: 0.18, z: cz + Math.cos(a) * 1.25 }); }
    b.drum(cx, cz, 0.16, 1.0, { y: 0.2, mat: 'iron', color: '#777', solid: false }); b.drum(cx, cz, 0.3, 0.14, { y: 1.04, mat: 'iron', color: '#3a3d45', solid: false });
    b.box(cx, cz, 2.2, 2.1, 0.4, { y: 1.15, ry: cr, mat: 'plain', color: DARK, soft: 0.16, solid: false }); b.site.solid(cx, cz, 2.2, 2.1, 1.5, { ry: cr });
    // The back grows out of the seat on two steel arms, and there is somewhere to put an elbow
    const [bx, bz] = at(0, -1.08); b.box(bx, bz, 2.1, 0.34, 3.2, { y: 1.5, ry: cr, mat: 'plain', color: DARK, soft: 0.14, solid: false }); b.site.solid(bx, bz, 2.1, 0.4, 4.7, { ry: cr });
    const [sx, sz] = at(0, -1.262); b.at('plain', new THREE.BoxGeometry(0.4, 2.9, 0.03), '#c22a17', { x: sx, y: 3.1, z: sz, ry: cr });
    for (const k of [-1, 1]) { const [px, pz] = at(k * 0.62, -0.98); b.at('iron', new THREE.BoxGeometry(0.14, 1.5, 0.12), '#3a3d45', { x: px, y: 1.75, z: pz, ry: cr }); const [qx, qz] = at(k * 0.62, -0.55); b.at('iron', new THREE.BoxGeometry(0.14, 0.1, 0.95), '#3a3d45', { x: qx, y: 1.08, z: qz, ry: cr });
      const [ax, az] = at(k * 1.08, 0.1); b.at('iron', new THREE.BoxGeometry(0.1, 0.75, 0.1), '#3a3d45', { x: ax, y: 1.72, z: az, ry: cr }); b.at('plain', new THREE.BoxGeometry(0.26, 0.1, 1.3), '#17181d', { x: ax, y: 2.14, z: az, ry: cr }); } }
  // Books in stairs up to the bed, the bed itself, and the way over it
  const book = (x, z, w, d, h, y, c, ry = 0) => { b.box(x, z, w, d, h, { y, ry, mat: 'paint', color: c, soft: 0.04 }); b.box(x + Math.cos(ry) * 0.06, z - Math.sin(ry) * 0.06, w - 0.06, d - 0.14, h - 0.12, { y: y + 0.06, ry, mat: 'plaster', color: '#e8e1cc', solid: false, soft: 0 }); };
  book(6.6, 12.8, 2.6, 2, 0.5, 0, '#1d3a6b'); book(6.5, 12.7, 2.4, 1.9, 0.45, 0.5, '#7a1d28', 0.12); book(6.6, 12.8, 2.3, 1.8, 0.45, 0.95, '#1f6a4a', -0.1); b.hang('spines', 6.6, 0.25, 11.79, 2, 0.36, { ry: Math.PI, lit: 0.4 }); b.hang('trip', 6.6, 1.17, 11.88, 1.6, 0.34, { ry: Math.PI - 0.1, lit: 0.4 });
  const bx = 12.5, bz = 3.5; b.box(bx, bz, 5.4, 9, 0.9, { mat: 'wood', color: '#5a3d29' }); b.box(bx, bz, 5.2, 8.8, 0.65, { y: 0.9, mat: 'plain', color: '#d8dbe6', soft: 0.24 }); b.box(bx + 0.1, bz - 1.4, 5.6, 5.8, 0.34, { y: 1.42, mat: 'plain', color: '#4436a8', soft: 0.16, rz: 0.02 }); b.box(bx, bz + 4.4, 5.6, 0.4, 3.4, { mat: 'wood', color: '#4a3121' }); b.box(bx - 1.2, bz + 3.2, 2.1, 1.3, 0.5, { y: 1.5, ry: 0.15, mat: 'plain', color: '#eef0f6', soft: 0.22 }); b.box(bx + 1.3, bz + 3.2, 2.1, 1.3, 0.5, { y: 1.5, ry: -0.1, mat: 'plain', color: '#eef0f6', soft: 0.22 });
  b.box(bx, bz - 6, 2.4, 1.6, 1.25, { mat: 'wood', color: '#5a3d29' }); b.box(7.9, 0.9, 1.72, 3.32, 0.16, { ry: 0.35, mat: 'plain', color: '#0c0d10', soft: 0.06 }); b.hang('phone', 7.9, 0.175, 0.9, 1.56, 3.12, { rx: -Math.PI / 2, ry: 0.35, lit: 0.85 }); b.lamp(7.9, 1.5, 0.9, '#a88aff', 7);
  // Night lamp
  b.drum(8.6, 14, 0.7, 0.2, { mat: 'iron', color: '#2b2d33' }); b.put('iron', pipe([[8.6, 0.1, 14], [8.6, 6, 14], [7.4, 7.2, 13]], 0.1, 24, 8), '#2b2d33'); b.at('paint', new THREE.CylinderGeometry(0.4, 1, 1.1, 24, 1, true), '#c9862a', { x: 7.2, y: 6.9, z: 12.8, rx: -0.3 }); b.at('glow', new THREE.SphereGeometry(0.36, 14, 10), '#ffe0a0', { x: 7.2, y: 6.6, z: 12.7 }, 2.6); b.lamp(7, 5.6, 12, '#ffc878', 90);
  // Things on the floor, to hop between
  b.box(-11, -7, 4, 4, 0.5, { ry: 0.3, mat: 'plaster', color: '#cbb88f' }); b.hang('pizza', -11, 0.512, -7, 3.8, 3.8, { rx: -Math.PI / 2, ry: 0.3, lit: 0 }); b.box(-12.4, -4.6, 4, 0.3, 3.4, { ry: 0.3, rx: -0.2, mat: 'plaster', color: '#cbb88f' });
  const boxes = [[-12.5, 2.2, 2.6, 2.2, 1.4], [-14.2, 4.6, 2.2, 2.4, 2.9], [2.8, -13, 3.2, 1.2, 1.35], [8, -11.6, 3.6, 1.1, 1.35], [-5.5, -13, 4, 1.1, 1.35], [6.6, -4.6, 1.2, 4.2, 1.3], [-7.5, -0.6, 4.6, 1, 1.3], [0.6, 1.6, 1, 4.6, 1.35]]; boxes.forEach(([x, z, w, d, h], i) => { if (i < 2) b.box(x, z, w, d, h, { mat: 'plaster', color: '#a88458' }); else { const long = w > d; let y = 0, k = 0; while (y < h - 0.1) { const e = 0.38 + (k % 2) * 0.1; book(x + b.r(0.08, -0.08), z + b.r(0.08, -0.08), w, d, Math.min(e, h - y), y, b.pick(['#1d3a6b', '#7a1d28', '#1f6a4a', '#c9862a', '#3a2a5a', '#d9d3c4']), b.r(0.03, -0.03)); y += e; k++; } if (long) b.hang(i % 2 ? 'trip' : 'spines', x, 0.2, z - d / 2 - 0.04, 2.2, 0.32, { ry: Math.PI, lit: 0.35 }); } });
  const shoe = (x, z, ry) => { const s = new THREE.Shape(); s.moveTo(-1, 0); s.lineTo(-1, 0.95); s.quadraticCurveTo(-0.6, 1.1, -0.2, 0.9); s.quadraticCurveTo(0.4, 0.5, 0.95, 0.46); s.quadraticCurveTo(1.15, 0.25, 1.05, 0); b.at('paint', slabOf(s, 0.7, { bevel: 0.12 }).translate(0, 0.14, 0), '#e9e6de', { x, z, ry }); b.at('plain', new THREE.BoxGeometry(2.2, 0.16, 0.95), '#4d3dff', { x, y: 0.08, z, ry }); b.site.solid(x, z, 2.1, 0.9, 0.7, { ry }); }; shoe(12.8, -8.4, 0.6); shoe(14.6, -7.2, 2.2);
  // The one button on his desk that still works, fallen to the floor
  b.art('buy', 420, 170, (x, w, h) => { x.fillStyle = '#0d1a14'; x.fillRect(0, 0, w, h); fit(x, 'BUY INJ', w / 2, 92, w * 0.86, 96, `700 %px ${SLIM}`, '#2fe596', 'center'); fit(x, 'Wake up first. Then press.', w / 2, 146, w * 0.86, 34, `500 %px ${SLIM}`, '#b9c2ee', 'center'); });
  b.drum(-3, 7.2, 1.15, 0.34, { mat: 'plain', color: '#15171b', sides: 28 }); b.drum(-3, 7.2, 0.88, 0.2, { y: 0.34, mat: 'glow', color: '#2fe596', sides: 28, solid: false, bright: 1.3 }); b.site.drum(-3, 7.2, 0.9, 0.54);
  b.hang('buy', -3, 1.35, 8.75, 2.5, 1, { ry: Math.PI, rx: -0.25, lit: 1.2, back: { color: '#101216' }, depth: 0.1 }); for (const k of [-1, 1]) b.drum(-3 + k * 1.1, 8.85, 0.06, 1, { mat: 'iron', color: '#2a2e36', sides: 6, solid: false }); b.lamp(-3, 1.4, 7.2, '#2fe596', 22);
  b.site.spots.buy = { x: -3, z: 7.2, near: 2.1 };
  return b;
}
