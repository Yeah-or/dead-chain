// The map from the top of Hydro: the whole planet laid out round Pip, the way he
// is looking at the top. Near things keep their distance, the far side of the
// planet is squeezed in round the rim.
import { emblem } from './sites/emblems.js';
import { BEACONS } from './sites/index.js';
import { LOCATIONS } from './locations.js';
import * as THREE from 'three';

export function createMinimap(canvas, sites) {
  const S = 2 * 168; canvas.width = canvas.height = S;
  const x = canvas.getContext('2d'), c = S / 2, RIM = c - 26;
  // Everything that never changes is drawn once, at the size it is shown: the paper, and each badge twice
  const sheet = (w, draw) => { const k = document.createElement('canvas'); k.width = k.height = w; draw(k.getContext('2d')); return k; };
  const small = (img, w) => sheet(w, (g) => { g.imageSmoothingQuality = 'high'; g.drawImage(img, 0, 0, w, w); });
  const marks = sites.filter((s) => !s.id.startsWith('park')).map((s) => { const img = emblem(s.id, BEACONS[s.id] || '#ffffff').image; return { s, icon: small(img, 44), near: small(img, 58) }; });
  const paper = sheet(S, (g) => { g.beginPath(); g.arc(c, c, c - 4, 0, 7); g.fillStyle = 'rgba(9, 16, 30, 0.72)'; g.fill(); g.lineWidth = 3; g.strokeStyle = 'rgba(232, 226, 208, 0.7)'; g.stroke();
    g.strokeStyle = 'rgba(232, 226, 208, 0.12)'; g.lineWidth = 2; for (const m of [100, 300]) { g.beginPath(); g.arc(c, c, RIM * Math.sqrt(m / 240 / Math.PI), 0, 7); g.stroke(); } });
  const grove = LOCATIONS.find((l) => l.id === 'sprout'); if (grove?.dir && !marks.some((m) => m.s.id === 'sprout')) { const img = emblem('sprout', '#7dffa0').image; marks.push({ s: grove, icon: small(img, 44), near: small(img, 58) }); }
  // The yards have no logo of their own: each gets a small sign of what is there
  const SIGNS = {
    'The Labyrinth': (g) => { g.beginPath(); for (const [a, b, c, d] of [[-8, -8, 8, -8], [8, -8, 8, 8], [8, 8, -8, 8], [-8, 8, -8, -3], [-8, -3, 3, -3], [3, -3, 3, 3], [3, 3, -3, 3]]) { g.moveTo(a, b); g.lineTo(c, d); } g.stroke(); },
    'Sprout Wood': (g) => { g.fillStyle = '#7dffa0'; g.strokeStyle = '#7dffa0'; for (const k of [-1, 1]) { g.beginPath(); g.ellipse(k * 4.5, -3.5, 5, 2.6, k * -0.5, 0, 7); g.fill(); } g.beginPath(); g.moveTo(0, -1); g.lineTo(0, 9); g.stroke(); },
    'Candle Climb': (g) => { [[-6, 2, 8], [0, -3, 10], [6, -7, 9]].forEach(([px, py, h], i) => { g.fillStyle = i === 1 ? '#ff6a6a' : '#5dffa0'; g.fillRect(px - 2, py, 4, h); g.fillRect(px - 0.5, py - 3, 1, h + 6); }); },
    'The Mast': (g) => { g.beginPath(); g.moveTo(0, 9); g.lineTo(0, -9); g.moveTo(0, -8); g.lineTo(8, -5); g.lineTo(0, -2); g.moveTo(-5, 9); g.lineTo(5, 9); g.stroke(); },
    'Dead Freight': (g) => { g.strokeRect(-9, -5, 8, 8); g.strokeRect(1, -5, 8, 8); g.strokeRect(-4, -13 + 8, 8, 0.01); g.beginPath(); g.moveTo(-9, 6); g.lineTo(9, 6); g.stroke(); },
    'The Ledger': (g) => { g.strokeRect(-7, -9, 14, 18); g.beginPath(); for (const y of [-4, 0, 4]) { g.moveTo(-4, y); g.lineTo(4, y); } g.stroke(); },
    'The Crypt': (g) => { g.beginPath(); g.moveTo(-8, 9); g.lineTo(-8, -2); g.arc(0, -2, 8, Math.PI, 0); g.lineTo(8, 9); g.moveTo(0, -6); g.lineTo(0, 4); g.moveTo(-3, -2); g.lineTo(3, -2); g.stroke(); },
    'Fallen Gates': (g) => { g.strokeStyle = '#ff6a4a'; g.beginPath(); g.moveTo(-10, -6); g.lineTo(10, -6); g.moveTo(-7, -1); g.lineTo(7, -1); g.moveTo(-5, -6); g.lineTo(-5, 9); g.moveTo(5, -6); g.lineTo(5, 9); g.stroke(); },
  };
  const sign = (name) => sheet(30, (g) => { g.translate(15, 15); g.fillStyle = 'rgba(9, 16, 30, 0.8)'; g.beginPath(); g.arc(0, 0, 14.5, 0, 7); g.fill(); g.strokeStyle = 'rgba(232, 226, 208, 0.9)'; g.fillStyle = 'rgba(232, 226, 208, 0.9)'; g.lineWidth = 1.8; g.lineCap = g.lineJoin = 'round'; g.scale(0.78, 0.78); (SIGNS[name] || ((q) => { q.beginPath(); q.arc(0, 0, 4, 0, 7); q.fill(); }))(g); });
  const signs = {}; for (const n of Object.keys(SIGNS)) signs[n] = sign(n);
  const yards = sites.filter((s) => s.id.startsWith('park') && s.name);
  const t = new THREE.Vector3(), right = new THREE.Vector3(), at = { x: 0, y: 0 };
  const put = (up, view, dir) => { // where a place falls on the paper
    const a = up.angleTo(dir); t.copy(dir).addScaledVector(up, -dir.dot(up)); const l = t.length() || 1, r = RIM * Math.sqrt(a / Math.PI);
    at.x = c + (t.dot(right) / l) * r; at.y = c - (t.dot(view) / l) * r; return a;
  };
  return {
    draw(dt, up, view, done, here) {
      right.crossVectors(view, up);
      x.clearRect(0, 0, S, S);
      x.drawImage(paper, 0, 0);
      for (const p of yards) { put(up, view, p.dir); const s = signs[p.name]; if (s) x.drawImage(s, Math.round(at.x - 15), Math.round(at.y - 15)); else { x.beginPath(); x.arc(at.x, at.y, 5, 0, 7); x.fillStyle = 'rgba(232, 226, 208, 0.45)'; x.fill(); } }
      for (const m of marks) {
        put(up, view, m.s.dir); const size = m.s === here ? 58 : 44;
        const over = done(m.s.id); x.globalAlpha = over ? 0.28 : 1; // what is done with has gone out
        x.drawImage(m.s === here ? m.near : m.icon, Math.round(at.x - size / 2), Math.round(at.y - size / 2)); x.globalAlpha = 1;
        if (over) { x.beginPath(); x.arc(at.x + size * 0.32, at.y - size * 0.32, 6, 0, 7); x.fillStyle = 'rgba(125,255,160,0.55)'; x.fill(); x.strokeStyle = '#0a1524'; x.lineWidth = 2; x.stroke(); }
      }
      // Pip, and which way is ahead
      x.fillStyle = '#7dffa0'; x.strokeStyle = '#0a1524'; x.lineWidth = 3; x.beginPath(); x.moveTo(c, c - 15); x.lineTo(c + 10, c + 11); x.lineTo(c, c + 5); x.lineTo(c - 10, c + 11); x.closePath(); x.fill(); x.stroke();
    },
  };
}
