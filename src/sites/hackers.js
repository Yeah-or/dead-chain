// The Injective Hacker House: ten days in Bangkok, five projects that came out on top.
// A yard still being built, their five boards in a row, a cup, and a lever nobody has pulled yet.
import * as THREE from 'three';
import { Build, SANS, SLIM, fit } from './kit.js';

// The five, as Injective named them, with what each one is in a line
export const WINNERS = [
  ['HaloArena', 'Korea Exchange gold, onchain', 'HaloTrade: an agent that trades perps', '#f2c14e'],
  ['1gateway', 'One wallet for an AI agent', 'Pays for everything it needs, per call', '#5ad0ff'],
  ['Manekiai', 'A personal financial agent', 'Acts on your money 24/7. You keep custody', '#ff8fb8'],
  ['INJ Pass', 'An agent wallet on Injective', 'Type a prompt. It handles the rest', '#9d8cff'],
  ['Axcess Finance', 'Institutional onchain credit', 'Credit lines, tokenized on Injective', '#6fe0a8'],
];

export function hackers(loc, api) {
  const b = new Build(loc, api, { sheet: [2048, 1024] });
  const YELLOW = '#f4b81c', STEEL = '#3a4250', PLANK = '#8a6238';
  WINNERS.forEach(([name, what, more, tint], i) => b.art('w' + i, 420, 300, (x, w, h) => {
    x.fillStyle = '#0b0e16'; x.fillRect(0, 0, w, h); x.fillStyle = tint; x.fillRect(0, 0, w, 12); x.fillRect(0, h - 6, w, 6);
    fit(x, 'TOP 5', 58, 62, 90, 34, `700 %px ${SLIM}`, tint, 'center'); fit(x, '#' + (i + 1), w - 50, 64, 70, 44, `700 %px ${SLIM}`, '#ffffff', 'center');
    fit(x, name, w / 2, 150, w * 0.88, 78, `700 %px ${SANS}`, '#ffffff', 'center');
    fit(x, what, w / 2, 204, w * 0.9, 34, `600 %px ${SANS}`, tint, 'center'); fit(x, more, w / 2, 250, w * 0.9, 25, `500 %px ${SANS}`, '#aab3c4', 'center');
  }));
  b.art('title', 1200, 190, (x, w, h) => {
    const g = x.createLinearGradient(0, 0, w, 0); g.addColorStop(0, '#0a1030'); g.addColorStop(1, '#1b3d9a'); x.fillStyle = g; x.fillRect(0, 0, w, h);
    fit(x, 'INJECTIVE HACKER HOUSE', w / 2, 96, w * 0.92, 100, `700 %px ${SLIM}`, '#ffffff', 'center');
    fit(x, 'Bangkok. Ten days. Builders from eight countries. With HackQuest', w / 2, 156, w * 0.9, 38, `500 %px ${SANS}`, '#a9c4ff', 'center');
  });
  b.art('building', 640, 200, (x, w, h) => {
    x.fillStyle = YELLOW; x.fillRect(0, 0, w, h); x.fillStyle = '#16161a'; for (let i = -4; i < 18; i++) { x.beginPath(); x.moveTo(i * 44, 0); x.lineTo(i * 44 + 22, 0); x.lineTo(i * 44 - 8, 30); x.lineTo(i * 44 - 30, 30); x.fill(); x.beginPath(); x.moveTo(i * 44, h - 30); x.lineTo(i * 44 + 22, h - 30); x.lineTo(i * 44 - 8, h); x.lineTo(i * 44 - 30, h); x.fill(); }
    fit(x, 'BUILDING', w / 2, 134, w * 0.86, 104, `700 %px ${SLIM}`, '#16161a', 'center');
  });
  b.art('ship', 420, 150, (x, w, h) => { x.fillStyle = '#16161a'; x.fillRect(0, 0, w, h); fit(x, 'SHIP IT', w / 2, 76, w * 0.8, 74, `700 %px ${SLIM}`, YELLOW, 'center'); fit(x, 'Demo Day is whenever you are done', w / 2, 122, w * 0.9, 26, `500 %px ${SANS}`, '#c9ced8', 'center'); });
  b.art('pull', 360, 300, (x, w, h) => {
    x.fillStyle = '#c81f2b'; x.fillRect(0, 0, w, h); x.strokeStyle = '#fff'; x.lineWidth = 10; x.strokeRect(14, 14, w - 28, h - 28);
    fit(x, 'DO NOT', w / 2, 112, w * 0.76, 82, `700 %px ${SLIM}`, '#fff', 'center'); fit(x, 'PULL', w / 2, 204, w * 0.76, 100, `700 %px ${SLIM}`, '#ffe14a', 'center');
    fit(x, '(for the winners only)', w / 2, 256, w * 0.8, 26, `500 %px ${SANS}`, '#ffd0d0', 'center');
  });
  b.art('cup', 420, 90, (x, w, h) => { x.fillStyle = '#1a1408'; x.fillRect(0, 0, w, h); fit(x, 'THEY SHIPPED', w / 2, 64, w * 0.86, 58, `700 %px ${SLIM}`, '#ffd76a', 'center'); });

  b.pave(0, 0, 26, 24, { tile: 1.5, color: ['#4a4f58', '#545a64', '#434851'], miss: 0.06 });
  // The stage along the back: one long step, the title over it, and the five boards in a row
  b.box(0, 9.2, 22, 3.4, 0.6, { mat: 'plain', color: '#232834', soft: 0 }); b.box(0, 7.2, 22, 0.6, 0.3, { mat: 'plain', color: '#2c3240', soft: 0 });
  b.box(0, 10.7, 22.4, 0.4, 7.4, { mat: 'plain', color: '#161a24', soft: 0 });
  b.hang('title', 0, 5.2, 10.46, 15, 2.4, { ry: Math.PI, lit: 1.25, back: {}, depth: 0.12 });
  WINNERS.forEach(([, , , tint], i) => {
    const x = (2 - i) * 4.1; // first on the left, as he reads them from the yard
    b.box(x, 9.6, 3.3, 0.5, 0.9, { y: 0.6, mat: 'plain', color: '#10131c', soft: 0 });
    b.hang('w' + i, x, 1.6, 9.32, 3.3, 2.36, { ry: Math.PI, lit: 1.15, back: {}, depth: 0.1 });
    b.lamp(x, 3.2, 7.6, tint, 22);
  });
  // The cup, out in front where everybody can walk round it
  b.drum(0, 2.6, 1.5, 0.5, { mat: 'plain', color: '#232834', sides: 28 }); b.drum(0, 2.6, 0.75, 1.3, { y: 0.5, mat: 'stone', color: '#2e3340', sides: 20 });
  b.hang('cup', 0, 1.15, 1.83, 1.3, 0.28, { ry: Math.PI, lit: 0.9, depth: 0.02 });
  const GOLD = '#e7b93a';
  b.at('iron', new THREE.LatheGeometry([[0.34, 0], [0.36, 0.06], [0.1, 0.16], [0.07, 0.5], [0.16, 0.62], [0.42, 0.9], [0.56, 1.3], [0.6, 1.62], [0.54, 1.62], [0.5, 1.32], [0.36, 0.98], [0, 0.9]].map(([x, y]) => new THREE.Vector2(x, y)), 28), GOLD, { x: 0, y: 1.8, z: 2.6 }, 1.5);
  for (const k of [-1, 1]) b.at('iron', new THREE.TorusGeometry(0.27, 0.045, 8, 18, Math.PI).rotateZ(-k * Math.PI / 2), GOLD, { x: k * 0.56, y: 3.08, z: 2.6 }, 1.5);
  b.lamp(0, 4.6, 1.2, '#ffd76a', 46);

  // Still being built: a scaffold of three decks to climb, with the sign across its front
  const SX = -9.4, SZ = -3.5;
  for (const dx of [-2, 2]) for (const dz of [-1.3, 1.3]) b.box(SX + dx, SZ + dz, 0.14, 0.14, 6.6, { mat: 'iron', color: STEEL, soft: 0, solid: false });
  [1.7, 3.5, 5.3].forEach((y, i) => {
    b.box(SX + (i === 1 ? 0.5 : -0.2), SZ, i === 1 ? 3.4 : 3.9, 2.5, 0.12, { y, mat: 'wood', color: PLANK, soft: 0 });
    for (const dz of [-1.3, 1.3]) b.box(SX, SZ + dz, 4.1, 0.07, 0.07, { y: y + 0.95, mat: 'iron', color: STEEL, soft: 0, solid: false });
    for (const dx of [-2, 2]) b.at('iron', new THREE.CylinderGeometry(0.035, 0.035, 3.2, 6).rotateX(Math.PI / 2).rotateY(0).rotateX(i % 2 ? 0.6 : -0.6), STEEL, { x: SX + dx, y: y - 0.85, z: SZ });
  });
  b.box(SX + 2.9, SZ, 1.3, 1.3, 0.85, { mat: 'wood', color: '#6a4a2a' }); b.box(SX + 3.2, SZ + 1.5, 1.1, 1.1, 0.55, { mat: 'wood', color: '#7a5632' }); // crates: the first step up
  b.hang('building', SX, 6.3, SZ - 1.42, 4.3, 1.35, { ry: Math.PI, lit: 1.1, back: {}, depth: 0.08 }); b.hang('building', SX, 6.3, SZ + 1.42, 4.3, 1.35, { lit: 1.1, back: {}, depth: 0.08 });
  b.lamp(SX, 6.9, SZ, '#ffcf5a', 40);
  // A crane arm over the yard with a block hanging from it, and cones, pallets and a barrier round the works
  b.box(9.6, -4.2, 0.5, 0.5, 9.4, { mat: 'paint', color: YELLOW, soft: 0 }); b.box(6.6, -4.2, 8.6, 0.36, 0.36, { y: 9.2, mat: 'paint', color: YELLOW, soft: 0, solid: false });
  b.box(11.2, -4.2, 1.5, 0.9, 0.9, { y: 8.9, mat: 'plain', color: '#2b2f38', soft: 0, solid: false });
  b.at('iron', new THREE.CylinderGeometry(0.025, 0.025, 4.6, 5), '#1c1f26', { x: 3.6, y: 6.9, z: -4.2 }); b.box(3.6, -4.2, 1.5, 1.5, 1.1, { y: 3.5, mat: 'stone', color: '#7b828e', solid: false });
  b.hang('ship', 6.4, 1.5, -8.6, 3.2, 1.15, { lit: 1.05, back: {}, depth: 0.1 }); for (const k of [-1, 1]) b.box(6.4 + k * 1.3, -8.6, 0.12, 0.12, 2.1, { mat: 'iron', color: STEEL, soft: 0, solid: false });
  for (const [x, z] of [[4.4, -1.4], [5.6, -6.6], [-4.6, -7.4], [-5.4, 0.4], [1.9, -8.2], [10.6, 1.6]]) { b.drum(x, z, 0.22, 0.06, { mat: 'plain', color: '#1c1f26', sides: 10, solid: false }); b.drum(x, z, 0.16, 0.62, { y: 0.06, top: 0.03, mat: 'paint', color: '#f0642a', sides: 12, solid: false }); }
  for (const [x, z, ry] of [[8.8, 4.4, 0.2], [-10.4, 4.6, -0.3]]) for (let i = 0; i < 3; i++) b.box(x + i * 0.05, z, 1.5, 1.2, 0.16, { y: i * 0.16, mat: 'wood', color: i % 2 ? '#8a6238' : '#7a5632', ry: ry + i * 0.05, soft: 0 });
  for (const [x, z, ry] of [[-3.4, -9.6, 0], [0.6, -9.6, 0], [12, -1.5, Math.PI / 2]]) { b.box(x, z, 3.4, 0.14, 0.3, { y: 0.62, mat: 'paint', color: YELLOW, ry, soft: 0 }); for (const k of [-1.4, 1.4]) b.box(x + Math.cos(ry) * k, z - Math.sin(ry) * k, 0.12, 0.5, 0.95, { mat: 'iron', color: STEEL, ry, soft: 0, solid: false }); }

  // The lever: a yellow box with a slot, and the sign that makes sure it gets pulled
  const LX = 5.2, LZ = 3.4;
  b.box(LX, LZ, 1.1, 0.9, 0.95, { mat: 'paint', color: YELLOW, soft: 0.04 }); b.box(LX, LZ, 0.24, 0.6, 0.04, { y: 0.95, mat: 'plain', color: '#111318', soft: 0, solid: false });
  b.hang('pull', LX + 1.5, 1.75, LZ + 0.3, 1.5, 1.25, { ry: Math.PI + 0.35, lit: 1.2, back: {}, depth: 0.08 }); b.box(LX + 1.5, LZ + 0.36, 0.1, 0.1, 1.2, { mat: 'iron', color: STEEL, soft: 0, solid: false });
  b.lamp(LX, 2.6, LZ - 0.6, '#ff5a4a', 30);
  b.site.spots = { lever: { x: LX, y: 0.95, z: LZ, near: 2.3 }, sky: { x: 0, z: 4 } };
  return b;
}
