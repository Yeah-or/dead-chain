// Inj Lounge: a bar that never closed, a dance floor, one record left on the deck,
// and an armchair by the fire for somebody who came back this winter.
import * as THREE from 'three';
import { Build, SLIM, GOTHIC, fit, pipe } from './kit.js';
import * as L from './logos.js';

const PINK = '#ff4fa8', BLUE = '#4d7dff', MINT = '#2fe5d0', GOLD = '#ffd24a', VELVET = '#5b2a6e', NIGHT = '#17121d';

// Letters of light: drawn twice, once wide and soft, once thin and white-hot
const neon = (x, text, cx, y, maxW, size, color, font = SLIM) => {
  x.save(); x.shadowColor = color; x.shadowBlur = size * 0.45; fit(x, text, cx, y, maxW, size, `700 %px ${font}`, color, 'center'); x.shadowBlur = size * 0.16; fit(x, text, cx, y, maxW, size, `700 %px ${font}`, color, 'center'); x.restore();
  x.save(); x.globalAlpha = 0.55; fit(x, text, cx, y, maxW, size, `700 %px ${font}`, '#fff', 'center'); x.restore();
};

export function lounge(loc, api) {
  const b = new Build(loc, api, { sheet: [2048, 1024] });
  b.art('neon', 1100, 300, (x, w, h) => { x.fillStyle = '#0d0912'; x.fillRect(0, 0, w, h); L.injective(x, 150, h / 2, 190, MINT); neon(x, 'INJ LOUNGE', 660, 170, 780, 170, PINK); neon(x, 'OPEN SINCE GENESIS  ·  NEVER CLOSED', 660, 252, 760, 44, BLUE); });
  b.art('door', 560, 300, (x, w, h) => { x.fillStyle = '#0d0912'; x.fillRect(0, 0, w, h); neon(x, 'INJ LOUNGE', w / 2, 118, w * 0.86, 104, PINK); fit(x, 'Dead or alive. No stones on the dance floor.', w / 2, 186, w * 0.9, 34, `500 %px ${SLIM}`, '#e9def5', 'center'); neon(x, 'TONIGHT: ONE RECORD ONLY', w / 2, 254, w * 0.86, 44, GOLD); });
  b.art('menu', 420, 520, (x, w, h) => { x.fillStyle = '#120d18'; x.fillRect(0, 0, w, h); neon(x, 'DRINKS', w / 2, 84, w * 0.7, 78, MINT);
    [['Burn Auction', 'on fire'], ['Liquidity on the rocks', 'deep'], ['Gas Fee', 'free'], ['Long Island Long', '100x'], ['Short & Bitter', 'rekt'], ['Mulled INJ', 'hot']].forEach(([n, p], i) => { fit(x, n, 34, 162 + i * 58, 250, 34, `500 %px ${SLIM}`, '#f1e9fa'); fit(x, p, w - 34, 162 + i * 58, 110, 34, `700 %px ${SLIM}`, GOLD, 'right'); }); });
  b.art('santa', 520, 240, (x, w, h) => { x.fillStyle = '#f3efe2'; x.fillRect(0, 0, w, h); x.strokeStyle = '#a1221b'; x.lineWidth = 12; x.strokeRect(10, 10, w - 20, h - 20); fit(x, 'SANTA IS OUT', w / 2, 104, w * 0.84, 92, `700 %px ${GOTHIC}`, '#a1221b', 'center'); fit(x, 'of gifts, of breath, of the grave', w / 2, 158, w * 0.84, 34, `500 %px ${SLIM}`, '#2a2024', 'center'); fit(x, 'He is behind you.', w / 2, 204, w * 0.8, 32, `700 %px ${SLIM}`, '#2a2024', 'center'); });
  b.art('deck', 480, 200, (x, w, h) => { x.fillStyle = '#0d0912'; x.fillRect(0, 0, w, h); neon(x, 'PLAY THE RECORD', w / 2, 96, w * 0.88, 72, MINT); fit(x, 'Nobody dead can stand still to it', w / 2, 156, w * 0.88, 32, `500 %px ${SLIM}`, '#e9def5', 'center'); });
  b.art('list', 420, 300, (x, w, h) => { x.fillStyle = '#120d18'; x.fillRect(0, 0, w, h); neon(x, 'GUEST LIST', w / 2, 76, w * 0.8, 62, PINK); ['Benny  ·  plus none', 'Nonja  ·  swords at the door', 'XIII  ·  barred twice', 'Pip  ·  not on the list'].forEach((t, i) => fit(x, t, w / 2, 134 + i * 44, w * 0.86, 30, `500 %px ${SLIM}`, i === 3 ? GOLD : '#f1e9fa', 'center')); });

  // The floor: dark boards, a carpet down the middle from the door, a floor of light to dance on
  b.pave(0, 0, 36, 30, { tile: 1.7, color: ['#2b1f29', '#33252f', '#261b24'], miss: 0.02, ragged: 0.5 });
  b.mark(0, -10.5, 3.2, 8, '#7d1424', { lift: 0.06 }); for (const k of [-1, 1]) b.mark(k * 1.75, -10.5, 0.16, 8, '#c9a23a', { lift: 0.065 });
  const FX = 0, FZ = -1, T = 1.7, tones = [PINK, '#6a4dff', MINT, BLUE];
  b.box(FX, FZ, 5 * T + 0.5, 5 * T + 0.5, 0.12, { mat: 'indoor', color: '#0b090e', soft: 0.02 });
  for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) b.at('glow', new THREE.PlaneGeometry(T - 0.14, T - 0.14).rotateX(-Math.PI / 2), tones[(i * 3 + j * 2 + ((i * j) % 2)) % 4], { x: FX + (i - 2) * T, y: 0.135, z: FZ + (j - 2) * T }, 0.42);

  // A truss over it with the mirror ball, and speakers stacked up one side to climb
  const PX = 6.6, TOP = 7;
  for (const k of [-1, 1]) { b.box(k * PX, FZ, 0.5, 0.5, TOP, { mat: 'iron', color: '#2a2e36', soft: 0.02 }); b.box(k * PX, FZ, 1.3, 1.3, 0.25, { mat: 'iron', color: '#1c1f25' }); }
  b.box(0, FZ, 2 * PX + 0.5, 0.7, 0.4, { y: TOP - 0.4, mat: 'iron', color: '#2a2e36', soft: 0.02 });
  for (let i = -5; i <= 5; i++) b.at('iron', new THREE.BoxGeometry(0.06, 0.5, 0.06), '#3a404a', { x: i * 1.1 + 0.55, y: TOP - 0.62, z: FZ, rz: i % 2 ? 0.6 : -0.6 });
  b.box(0, FZ, 2 * PX, 0.1, 0.08, { y: TOP - 0.92, mat: 'iron', color: '#2a2e36', solid: false });
  b.put('iron', pipe([[0, TOP - 0.9, FZ], [0, 5.95, FZ]], 0.025, 4, 6), '#8a8f99');
  for (const [x, c] of [[-4.4, PINK], [-2.2, BLUE], [2.2, MINT], [4.4, GOLD]]) { b.at('iron', new THREE.CylinderGeometry(0.16, 0.26, 0.5, 10), '#15171c', { x, y: TOP - 1.2, z: FZ, rx: 0.5 }); b.at('glow', new THREE.CircleGeometry(0.24, 12).rotateX(Math.PI / 2), c, { x, y: TOP - 1.46, z: FZ - 0.12 }, 1.6); }
  const speaker = (x, z, y, h) => { b.box(x, z, 1.7, 1.7, h, { y, mat: 'paint', color: '#15141a', soft: 0.04 }); for (const [dy, r] of [[h * 0.3, 0.5], [h * 0.74, 0.26]]) { b.at('iron', new THREE.TorusGeometry(r, 0.05, 6, 20), '#3b3f4a', { x: x - 0.86, y: y + dy, z, ry: Math.PI / 2 }); b.at('plain', new THREE.CircleGeometry(r, 18), '#07070a', { x: x - 0.862, y: y + dy, z, ry: -Math.PI / 2 }); } };
  speaker(PX + 1.9, FZ - 3.6, 0, 1.8); speaker(PX + 1.9, FZ - 1.8, 0, 1.8); speaker(PX + 1.9, FZ - 1.8, 1.8, 1.8); speaker(PX + 1.9, FZ, 0, 1.8); speaker(PX + 1.9, FZ, 1.8, 1.8); speaker(PX + 1.9, FZ, 3.6, 1.8);
  b.box(PX + 0.9, FZ, 1.6, 0.9, 0.14, { y: 5.4 + 0.0, mat: 'wood', color: '#6b4a2e' }); // a plank from the top speaker to the truss

  // The bar along the back wall, bottles lit from behind, and what is on tonight
  const WZ = 13.6;
  b.box(0, WZ, 30, 0.8, 6.2, { mat: 'plaster', color: NIGHT }); for (const k of [-1, 1]) b.box(k * 15.2, WZ - 4.2, 0.8, 9.2, 4.2, { mat: 'plaster', color: NIGHT });
  b.hang('neon', 2.5, 4.75, WZ - 0.43, 11, 3, { ry: Math.PI, lit: 1.7, back: { color: '#08060b' }, depth: 0.1 });
  b.box(2.5, WZ - 3.1, 14, 1.1, 1.12, { mat: 'indoor', color: '#3a2230' }); b.box(2.5, WZ - 3.2, 14.4, 1.5, 0.12, { y: 1.12, mat: 'indoor', color: '#b98a2c', soft: 0.03 }); b.box(2.5, WZ - 3.7, 14, 0.12, 0.1, { y: 0.3, mat: 'iron', color: '#c9a23a', solid: false });
  for (let i = 0; i < 6; i++) { const x = -3.2 + i * 2.3; b.drum(x, WZ - 4.6, 0.07, 0.78, { mat: 'iron', color: '#c9a23a', sides: 8, solid: false }); b.drum(x, WZ - 4.6, 0.34, 0.12, { y: 0.78, mat: 'indoor', color: i % 2 ? '#7d1424' : VELVET, sides: 16 }); b.drum(x, WZ - 4.6, 0.3, 0.04, { mat: 'iron', color: '#c9a23a', sides: 14, solid: false }); }
  for (const y of [1.75, 2.45, 3.15]) { b.box(2.5, WZ - 0.62, 13, 0.36, 0.06, { y, mat: 'indoor', color: '#241a26', solid: false }); b.at('glow', new THREE.PlaneGeometry(13, 0.5), y === 2.45 ? '#6a4dff' : PINK, { x: 2.5, y: y + 0.32, z: WZ - 0.42, ry: Math.PI }, 0.35); }
  const glass = ['#ffb347', '#7dffb0', '#ff6a8a', '#8ab8ff', '#fff2b0', '#c58aff'];
  for (let r = 0; r < 3; r++) for (let i = 0; i < 26; i++) { if (b.rand() < 0.14) continue; const x = -3.7 + i * 0.5 + b.r(0.08, -0.08), y = 1.81 + r * 0.7, h = b.r(0.46, 0.28), c = glass[Math.floor(b.rand() * glass.length)]; b.at('glow', new THREE.CylinderGeometry(0.075, 0.085, h, 8), c, { x, y: y + h / 2, z: WZ - 0.62 }, 0.75); b.at('glow', new THREE.CylinderGeometry(0.03, 0.035, 0.16, 6), c, { x, y: y + h + 0.08, z: WZ - 0.62 }, 0.75); }
  for (let i = 0; i < 5; i++) { const x = -2.6 + i * 2.5; b.at('lume', new THREE.CylinderGeometry(0.09, 0.06, 0.2, 10), i % 2 ? '#ffd9a0' : '#bfe9ff', { x, y: 1.34, z: WZ - 3.3 + b.r(0.3, -0.3) }); }
  b.hang('menu', -6.6, 3.1, WZ - 0.43, 2.2, 2.7, { ry: Math.PI, lit: 1.1, back: { color: '#08060b' }, depth: 0.08 });
  // Fairy lights along the top of the wall
  for (let i = 0; i <= 60; i++) { const x = -14.6 + i * (29.2 / 60); b.at('glow', new THREE.SphereGeometry(0.075, 6, 5), [PINK, GOLD, MINT, BLUE][i % 4], { x, y: 6.0 - 0.22 * Math.sin((i % 10) / 10 * Math.PI), z: WZ - 0.46 }, 1.5); }

  // The booth: two decks, one record
  const DX = 11.2, DZ = 6.4;
  b.box(DX, DZ, 6.4, 4.6, 0.45, { mat: 'indoor', color: '#1d1722' }); b.box(DX, DZ + 1, 4, 1.1, 0.95, { y: 0.45, mat: 'indoor', color: '#0f0d13' }); b.box(DX, DZ + 1, 4.2, 1.3, 0.08, { y: 1.4, mat: 'iron', color: '#2a2e36' });
  for (const k of [-1, 1]) { b.drum(DX + k * 1.1, DZ + 1, 0.5, 0.07, { y: 1.48, mat: 'iron', color: '#c7ccd6', sides: 24, solid: false }); b.at('iron', new THREE.BoxGeometry(0.05, 0.05, 0.6), '#8a8f99', { x: DX + k * 1.1 + 0.52, y: 1.6, z: DZ + 1.1, ry: 0.3 }); }
  b.box(DX, DZ + 1, 0.9, 0.7, 0.1, { y: 1.48, mat: 'plain', color: '#0c0c10', solid: false }); for (let i = 0; i < 6; i++) b.at('glow', new THREE.SphereGeometry(0.035, 6, 5), i % 2 ? MINT : PINK, { x: DX - 0.3 + (i % 3) * 0.3, y: 1.6, z: DZ + 0.85 + Math.floor(i / 3) * 0.3 }, 1.4);
  b.hang('deck', DX, 3.3, DZ + 2.3, 3.6, 1.5, { ry: Math.PI, lit: 1.3, back: { color: '#08060b' }, depth: 0.1 }); for (const k of [-1, 1]) b.drum(DX + k * 1.6, DZ + 2.3, 0.07, 2.6, { y: 0.45, mat: 'iron', color: '#2a2e36', sides: 6, solid: false });
  for (const k of [-1, 1]) speaker(DX + k * 3.1 + 0.86 * 0, DZ + 1.6, 0.45, 1.8);

  // Sofas round low tables on the other side
  const sofa = (x, z, w, ry, c = VELVET) => { const s = Math.sin(ry), co = Math.cos(ry); b.box(x, z, w, 1.1, 0.5, { ry, mat: 'indoor', color: c, soft: 0.14 }); b.box(x - s * 0.5, z - co * 0.5, w, 0.34, 1.15, { ry, mat: 'indoor', color: c, soft: 0.14 }); for (const k of [-1, 1]) b.box(x + co * k * (w / 2 + 0.14), z - s * k * (w / 2 + 0.14), 0.32, 1.1, 0.8, { ry, mat: 'indoor', color: c, soft: 0.14 }); };
  const table = (x, z) => { b.drum(x, z, 0.12, 0.42, { mat: 'iron', color: '#c9a23a', sides: 8, solid: false }); b.drum(x, z, 0.95, 0.08, { y: 0.42, mat: 'indoor', color: '#1a141f', sides: 22 }); b.at('lume', new THREE.CylinderGeometry(0.1, 0.1, 0.22, 8), '#ffd9a0', { x, y: 0.61, z }); b.at('glow', new THREE.SphereGeometry(0.05, 6, 5), '#ffb35c', { x, y: 0.76, z }, 2); b.lamp(x, 1.1, z, '#ffb35c', 9); };
  sofa(-11.4, -3.6, 3.4, 0); sofa(-13.7, -1.2, 3.2, Math.PI / 2); sofa(-11.4, 1.2, 3.4, Math.PI); table(-11.2, -1.2);
  sofa(-11.4, -11.2, 3.2, 0, '#7d1424'); sofa(-11.4, -6.8, 3.2, Math.PI, '#7d1424'); table(-11.2, -9);
  sofa(11.4, -9.4, 3.4, 0); sofa(13.6, -7.2, 3, -Math.PI / 2); table(11.2, -7.2);

  // His chair by the fire. The sack is empty
  const FXX = -10.6, FZZ = WZ - 0.9;
  b.box(FXX, FZZ, 4, 1, 3, { mat: 'plaster', color: '#6b3028' }); b.box(FXX, FZZ - 0.1, 4.4, 1.3, 0.2, { y: 3, mat: 'indoor', color: '#2a1d24' }); b.box(FXX, FZZ - 0.48, 2.2, 0.1, 1.5, { mat: 'plain', color: '#0a0707', solid: false });
  for (let i = 0; i < 7; i++) b.at('glow', new THREE.ConeGeometry(0.16 + 0.1 * b.rand(), 0.5 + 0.6 * b.rand(), 6), i % 2 ? '#ff7a1f' : '#ffc64a', { x: FXX - 0.8 + i * 0.27, y: 0.4 + 0.2 * b.rand(), z: FZZ - 0.62 }, 1.6);
  for (let i = 0; i < 3; i++) b.at('wood', new THREE.CylinderGeometry(0.11, 0.11, 1.5, 7).rotateZ(Math.PI / 2), '#3b2a1e', { x: FXX, y: 0.14 + i * 0.05, z: FZZ - 0.7 + i * 0.12, ry: (i - 1) * 0.3 });
  b.lamp(FXX, 1.2, FZZ - 2, '#ff8a3a', 34);
  for (let i = 0; i < 4; i++) { const x = FXX - 1.5 + i; b.at('indoor', new THREE.BoxGeometry(0.3, 0.6, 0.06), i % 2 ? '#b3161b' : '#1f7a45', { x, y: 2.55, z: FZZ - 0.62 }); b.at('indoor', new THREE.BoxGeometry(0.34, 0.16, 0.08), '#f3f1ea', { x, y: 2.86, z: FZZ - 0.62 }); b.at('indoor', new THREE.BoxGeometry(0.5, 0.26, 0.06), i % 2 ? '#b3161b' : '#1f7a45', { x: x + 0.12, y: 2.3, z: FZZ - 0.62 }); }
  const CX = -10.6, CZ = 8.2, RED = '#a3161b';
  b.box(CX, CZ, 1.9, 1.7, 0.62, { mat: 'indoor', color: RED, soft: 0.18 }); b.box(CX, CZ + 0.8, 1.9, 0.44, 2.3, { mat: 'indoor', color: RED, soft: 0.2 }); for (const k of [-1, 1]) { b.box(CX + k * 1.08, CZ, 0.42, 1.7, 1.05, { mat: 'indoor', color: RED, soft: 0.2 }); b.at('indoor', new THREE.SphereGeometry(0.2, 10, 8), '#c9a23a', { x: CX + k * 0.86, y: 2.34, z: CZ + 0.8 }); }
  b.box(CX, CZ + 0.72, 1.5, 0.3, 0.3, { y: 2.3, mat: 'indoor', color: '#f3f1ea', soft: 0.14, solid: false });
  b.at('indoor', new THREE.SphereGeometry(0.75, 12, 9).scale(1.2, 0.36, 1), '#6b4a2e', { x: CX + 2.6, y: 0.22, z: CZ - 0.4, ry: 0.5 }); b.at('indoor', new THREE.TorusGeometry(0.2, 0.05, 6, 12), '#c9a23a', { x: CX + 3.4, y: 0.3, z: CZ - 0.1, rx: 1.2 });
  b.hang('santa', CX - 2.4, 1.5, CZ - 0.6, 2.2, 1, { ry: Math.PI - 0.5, lit: 0.9, back: { color: '#101216' }, depth: 0.06 }); b.drum(CX - 2.4, CZ - 0.6, 0.06, 1, { mat: 'iron', color: '#2a2e36', sides: 6, solid: false });
  // A plate of biscuits nobody will come for
  b.drum(CX + 1.9, CZ + 1.2, 0.3, 0.7, { mat: 'wood', color: '#4a3424', sides: 10 }); b.at('indoor', new THREE.CylinderGeometry(0.24, 0.2, 0.04, 14), '#f3f1ea', { x: CX + 1.9, y: 0.72, z: CZ + 1.2 }); for (let i = 0; i < 4; i++) b.at('indoor', new THREE.CylinderGeometry(0.07, 0.07, 0.03, 8), '#b98a4a', { x: CX + 1.9 + b.r(0.1, -0.1), y: 0.75 + i * 0.012, z: CZ + 1.2 + b.r(0.1, -0.1) });

  // The door: a rope, the list, and the sign you see from the graves
  for (const k of [-1, 1]) { b.drum(k * 2.4, -14.6, 0.08, 1.05, { mat: 'iron', color: '#c9a23a', sides: 8 }); b.at('iron', new THREE.SphereGeometry(0.13, 10, 8), '#c9a23a', { x: k * 2.4, y: 1.1, z: -14.6 }); b.drum(k * 2.4, -14.6, 0.26, 0.05, { mat: 'iron', color: '#c9a23a', sides: 12, solid: false }); }
  b.put('indoor', pipe([[-2.4, 1, -14.6], [-1.2, 0.72, -14.6], [-0.4, 0.66, -14.6]], 0.05, 12, 6), '#7d1424'); // unhooked on one side: come in
  b.hang('door', -6.4, 2.6, -14.4, 5, 2.7, { ry: Math.PI, lit: 1.5, back: { color: '#08060b' }, depth: 0.12 }); for (const k of [-1, 1]) b.drum(-6.4 + k * 2.1, -14.3, 0.09, 1.4, { mat: 'iron', color: '#2a2e36', sides: 8, solid: false });
  b.hang('list', 5.2, 1.7, -14.4, 2.2, 1.6, { ry: Math.PI, lit: 1, back: { color: '#08060b' }, depth: 0.08 }); b.drum(5.2, -14.3, 0.07, 1, { mat: 'iron', color: '#2a2e36', sides: 6, solid: false });

  b.lamp(0, 5.2, FZ, '#a06aff', 46); b.lamp(2.5, 3, WZ - 2.4, PINK, 34); b.lamp(DX, 3, DZ, BLUE, 28); b.lamp(-6.4, 3.4, -13.4, PINK, 22);
  b.site.spots = { deck: { x: DX + 1.1, y: 1.585, z: DZ + 1, near: 2.6 }, ball: { x: 0, y: 5.35, z: FZ } };
  return b;
}
