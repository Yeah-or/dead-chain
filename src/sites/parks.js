// Small yards out among the graves, for climbing: up by jumps, off the top on his leaves.
import * as THREE from 'three';
import { Build, fit, SLIM, tower, hurdle, candle } from './kit.js';

const sign = (b, x, z, ry, text, sub, color) => {
  b.art('sign', 440, 150, (c, w, h) => { c.fillStyle = '#14161b'; c.fillRect(0, 0, w, h); c.strokeStyle = color; c.lineWidth = 6; c.strokeRect(6, 6, w - 12, h - 12); fit(c, text, w / 2, 72, w * 0.86, 58, `700 %px ${SLIM}`, '#fff', 'center'); fit(c, sub, w / 2, 120, w * 0.86, 30, `500 %px ${SLIM}`, color, 'center'); });
  const s = Math.sin(ry), c = Math.cos(ry);
  for (const k of [-1, 1]) b.at('wood', new THREE.BoxGeometry(0.1, 1.3, 0.1), '#5d4029', { x: x + c * k * 0.85, y: 0.65, z: z - s * k * 0.85 });
  b.box(x, z, 2.2, 0.08, 0.78, { y: 1.2, ry, mat: 'plain', color: '#14161b', solid: false, soft: 0 });
  for (const k of [-1, 1]) b.hang('sign', x + s * k * 0.045, 1.59, z + c * k * 0.045, 2.2, 0.75, { ry: k > 0 ? ry : ry + Math.PI, lit: 0.85 });
  b.site.solid(x, z, 2.2, 0.2, 2, { ry });
};
const yard = (b, colors) => b.pave(0, 0, 14.5, 14.5, { tile: 1.8, color: colors, ragged: 0.9, miss: 0.12 });

// Candles of a chart, each a jump above the last, round to the one in the middle
function candles(b) {
  yard(b, ['#22262d', '#282c34', '#1d2127']);
  const n = 6;
  for (let i = 0; i < n; i++) { const a = -2.1 + i * 0.92; candle(b, Math.sin(a) * 3.5, Math.cos(a) * 3.5, { h: 1.2 + i * 1.45, w: 1.6, up: i % 3 !== 1, wick: 0.5 }); }
  candle(b, 0, 0, { h: 1.2 + n * 1.45, w: 2.3, up: true, wick: 1.4 });
  b.lamp(0, 13.4, 0, '#1fd68a', 20);
  hurdle(b, 4.6, -4.9, { ry: 0.75, trim: '#1fd68a' }); hurdle(b, -5.6, 3.2, { ry: 1.4, trim: '#ff4a56' });
  sign(b, -4.4, -5.6, 0.5, 'CANDLE CLIMB', 'Buy the top. Then jump off it.', '#1fd68a');
}

// One mast with steps round it, and a plank out over the edge
function mast(b) {
  yard(b, ['#2a2d33', '#30343b', '#25282e']);
  const h = 12.8;
  tower(b, 0, 0, { h, w: 2.4, trim: '#fbbf12' });
  b.box(0, 3.1, 1, 3.4, 0.14, { y: h + 0.34, mat: 'wood', color: '#8a6a44' });
  for (const k of [-1, 1]) b.at('glow', new THREE.BoxGeometry(0.05, 0.05, 3.4), '#fbbf12', { x: k * 0.47, y: h + 0.5, z: 3.1 }, 1.3);
  b.at('iron', new THREE.CylinderGeometry(0.05, 0.08, 3, 6), '#8e959e', { x: 0, y: h + 1.8, z: -1 }); b.at('glow', new THREE.SphereGeometry(0.16, 10, 8), '#ff4038', { x: 0, y: h + 3.35, z: -1 }, 2.2);
  hurdle(b, -4.8, -2.2, { ry: 1.2 }); hurdle(b, -5.4, 1.6, { ry: 1.75, h: 1.3 }); hurdle(b, 4.9, 3.6, { ry: -0.7 });
  b.box(4.6, -3.6, 1.6, 1.6, 0.8, { mat: 'stone', color: '#4a4f59' }); b.box(5.4, -1.9, 1.2, 1.2, 1.5, { mat: 'stone', color: '#565c68', ry: 0.3 });
  sign(b, 3.6, -6, -0.4, 'THE MAST', 'Open your leaves on the way down', '#fbbf12');
}

// Freight that never left: three boxes stacked crosswise, a crate up to each
function freight(b) {
  yard(b, ['#2b2a28', '#33312e', '#242321']);
  const box = (x, z, y, along, color) => {
    const w = along ? 2.4 : 6, d = along ? 6 : 2.4;
    b.box(x, z, w, d, 2.6, { y, mat: 'paint', color, soft: 0.03 });
    for (let i = -5; i <= 5; i++) for (const k of [-1, 1]) b.at('paint', new THREE.BoxGeometry(along ? 0.05 : 0.16, 2.3, along ? 0.16 : 0.05), color, along ? { x: x + k * 1.21, y: y + 1.3, z: z + i * 0.5 } : { x: x + i * 0.5, y: y + 1.3, z: z + k * 1.21 }, 0.8);
    for (const k of [-1, 1]) for (const e of [-1, 1]) b.at('iron', new THREE.BoxGeometry(0.06, 2.4, 0.06), '#c9ced6', along ? { x: x + e * 0.5, y: y + 1.3, z: z + k * 3.02 } : { x: x + k * 3.02, y: y + 1.3, z: z + e * 0.5 });
  };
  const crate = (x, z, y, ry = 0) => { b.box(x, z, 1.3, 1.3, 1.3, { y, ry, mat: 'wood', color: '#7b5a38' }); b.at('wood', new THREE.BoxGeometry(1.36, 0.12, 1.36), '#5d4029', { x, y: y + 1.24, z, ry }); };
  box(0, 0.6, 0, true, '#a23a28'); crate(2, 2.2, 0, 0.1);
  box(1.2, -1.2, 2.6, false, '#2b5682'); crate(0, 2.2, 2.6, -0.15);
  box(3, -0.2, 5.2, true, '#2f6b4c'); crate(0.1, -1.2, 5.2, 0.2);
  b.box(3, 3.6, 1, 2.6, 0.14, { y: 7.8, mat: 'wood', color: '#8a6a44' }); for (const k of [-1, 1]) b.at('glow', new THREE.BoxGeometry(0.05, 0.05, 2.6), '#ff8a3a', { x: 3 + k * 0.47, y: 7.97, z: 3.6 }, 1.3);
  b.lamp(3, 10.8, 0, '#ff8a3a', 20); b.at('iron', new THREE.CylinderGeometry(0.04, 0.06, 2.2, 6), '#8e959e', { x: 3, y: 8.9, z: -2.8 }); b.at('glow', new THREE.SphereGeometry(0.14, 10, 8), '#ff8a3a', { x: 3, y: 10.05, z: -2.8 }, 2.2);
  crate(-3.6, -3.4, 0, 0.5); crate(-4.6, -2.2, 0, -0.2); b.box(-4.2, -3.1, 1, 1, 1, { y: 1.3, ry: 0.3, mat: 'wood', color: '#6d4c30' });
  hurdle(b, -4.8, 3.4, { ry: 1.2, trim: '#ff8a3a' });
  sign(b, -2.6, 6, 2.9, 'DEAD FREIGHT', 'Stack it. Climb it. Leap.', '#ff8a3a');
}

const KINDS = [candles, mast, freight];
export function park(p, api) { const b = new Build(p, api, { sheet: [512, 256] }); KINDS[p.kind](b); return b; }
