// The map from the top of Hydro: the whole planet laid out round Pip, the way he
// is looking at the top. Near things keep their distance, the far side of the
// planet is squeezed in round the rim.
import { emblem } from './sites/emblems.js';
import { BEACONS } from './sites/index.js';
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
      for (const p of yards) { put(up, view, p.dir); x.beginPath(); x.arc(at.x, at.y, 5, 0, 7); x.fillStyle = 'rgba(232, 226, 208, 0.45)'; x.fill(); }
      for (const m of marks) {
        put(up, view, m.s.dir); const size = m.s === here ? 58 : 44;
        x.drawImage(m.s === here ? m.near : m.icon, Math.round(at.x - size / 2), Math.round(at.y - size / 2));
        if (done(m.s.id)) { x.beginPath(); x.arc(at.x + size * 0.32, at.y - size * 0.32, 7, 0, 7); x.fillStyle = '#7dffa0'; x.fill(); x.strokeStyle = '#0a1524'; x.lineWidth = 2; x.stroke(); }
      }
      // Pip, and which way is ahead
      x.fillStyle = '#7dffa0'; x.strokeStyle = '#0a1524'; x.lineWidth = 3; x.beginPath(); x.moveTo(c, c - 15); x.lineTo(c + 10, c + 11); x.lineTo(c, c + 5); x.lineTo(c - 10, c + 11); x.closePath(); x.fill(); x.stroke();
    },
  };
}
