// The map from the top of Hydro: the whole planet laid out round Pip, the way he
// is looking at the top. Near things keep their distance, the far side of the
// planet is squeezed in round the rim.
import { R } from './sphere.js';
import { LOCATIONS } from './locations.js';
import * as THREE from 'three';

export function createMinimap(canvas, sites) {
  const S = 2 * 168; canvas.width = canvas.height = S;
  const x = canvas.getContext('2d'), c = S / 2, RIM = c - 26;
  // What never changes is drawn once: the paper
  const sheet = (w, draw) => { const k = document.createElement('canvas'); k.width = k.height = w; draw(k.getContext('2d')); return k; };
  const marks = sites.filter((s) => !s.id.startsWith('park') && s.id !== 'metro').map((s) => ({ s }));
  const paper = sheet(S, (g) => { g.beginPath(); g.arc(c, c, c - 4, 0, 7); g.fillStyle = 'rgba(9, 16, 30, 0.72)'; g.fill(); g.lineWidth = 3; g.strokeStyle = 'rgba(232, 226, 208, 0.7)'; g.stroke();
    g.strokeStyle = 'rgba(232, 226, 208, 0.12)'; g.lineWidth = 2; for (const m of [100, 300]) { g.beginPath(); g.arc(c, c, RIM * Math.sqrt(m / R / Math.PI), 0, 7); g.stroke(); } });
  const grove = LOCATIONS.find((l) => l.id === 'sprout'); if (grove?.dir && !marks.some((m) => m.s.id === 'sprout')) marks.push({ s: grove });
  const t = new THREE.Vector3(), right = new THREE.Vector3(), at = { x: 0, y: 0 };
  const put = (up, view, dir) => { // where a place falls on the paper
    const a = up.angleTo(dir); t.copy(dir).addScaledVector(up, -dir.dot(up)); const l = t.length() || 1, r = RIM * Math.sqrt(a / Math.PI);
    at.x = c + (t.dot(right) / l) * r; at.y = c - (t.dot(view) / l) * r; return a;
  };
  // Only what is still asked of him is on the map: a green dot for each place with a proof of life left to win, gone the moment it is won;
  // a ringed one for the grove the ending needs; and a blue one for the way underground
  const under = sites.find((s) => s.id === 'metro');
  const dot = (r, fill, ring = false) => { x.beginPath(); x.arc(at.x, at.y, r, 0, 7); x.fillStyle = fill; x.fill(); x.strokeStyle = '#0a1524'; x.lineWidth = 2.5; x.stroke(); if (ring) { x.beginPath(); x.arc(at.x, at.y, r + 5, 0, 7); x.strokeStyle = fill; x.lineWidth = 2; x.stroke(); } };
  return {
    draw(dt, up, view, done, here, asked) {
      right.crossVectors(view, up);
      x.clearRect(0, 0, S, S);
      x.drawImage(paper, 0, 0);
      if (under) { put(up, view, under.dir); dot(under === here ? 9 : 7, '#4aa3ff'); }
      for (const m of marks) {
        const grove = m.s.id === 'sprout';
        if (!grove && (!asked(m.s.id) || done(m.s.id))) continue;
        put(up, view, m.s.dir); dot(m.s === here ? 10 : 7.5, '#5dff8f', grove || m.s === here);
      }
      // Pip, and which way is ahead
      x.fillStyle = '#ffffff'; x.strokeStyle = '#0a1524'; x.lineWidth = 3; x.beginPath(); x.moveTo(c, c - 15); x.lineTo(c + 10, c + 11); x.lineTo(c, c + 5); x.lineTo(c - 10, c + 11); x.closePath(); x.fill(); x.stroke();
    },
  };
}
