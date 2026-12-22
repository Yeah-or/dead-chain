// What hangs at the top of each place's light: its logo, or something that says what it is.
import * as THREE from 'three';
import * as L from './logos.js';

const P = (x, pts, close = true) => { x.beginPath(); pts.forEach(([a, b], i) => x[i ? 'lineTo' : 'moveTo'](a, b)); if (close) x.closePath(); };
// Each draws inside a square from -1 to 1, y down, in white or its own colours
const GLYPHS = {
  lounge(x) { x.lineWidth = 0.11; x.lineJoin = x.lineCap = 'round'; x.strokeStyle = '#fff'; P(x, [[-0.62, -0.5], [0.62, -0.5], [0, 0.16]]); x.stroke(); P(x, [[0, 0.16], [0, 0.66]], false); x.stroke(); P(x, [[-0.34, 0.68], [0.34, 0.68]], false); x.stroke(); x.fillStyle = '#ff4fa8'; P(x, [[-0.4, -0.3], [0.4, -0.3], [0, 0.12]]); x.fill(); x.fillStyle = '#ffd24a'; x.beginPath(); x.arc(0.5, -0.62, 0.17, 0, 7); x.fill(); },
  metro(x) { x.fillStyle = '#fff'; x.beginPath(); x.arc(0, 0, 0.8, 0, 7); x.fill(); x.fillStyle = '#1d3fbf'; x.font = '700 0.86px Barlow Condensed, Arial Narrow, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('42', 0, 0.05); },
  'times-square'(x) { L.injective(x, 0, 0, 1.75, '#fff'); },
  sprout(x) { x.fillStyle = '#7dffa0'; for (const k of [-1, 1]) { x.beginPath(); x.ellipse(k * 0.4, -0.3, 0.46, 0.24, k * -0.5, 0, 7); x.fill(); } x.strokeStyle = '#7dffa0'; x.lineWidth = 0.13; x.lineCap = 'round'; x.beginPath(); x.moveTo(0, -0.12); x.quadraticCurveTo(-0.08, 0.4, 0, 0.82); x.stroke(); },
  'wall-street'(x) { x.strokeStyle = '#fff'; x.lineWidth = 0.15; x.lineJoin = x.lineCap = 'round'; P(x, [[-0.78, 0.5], [-0.3, 0], [0.02, 0.28], [0.6, -0.42]], false); x.stroke(); x.fillStyle = '#fff'; P(x, [[0.82, -0.7], [0.3, -0.56], [0.7, -0.18]]); x.fill(); },
  canary(x) { L.canary(x, 0, 0, 1.7, '#fff'); },
  helix(x) { L.helix(x, 0, 0, 2.05); },
  choice(x) { L.choice(x, 0, 0, 1.7); },
  hydro(x) { L.hydro(x, 0, 0, 1.7); },
  talis(x) { L.talis(x, 0, 0, 1.7); },
  room(x) { x.fillStyle = '#fff'; P(x, [[0.22, -0.9], [-0.5, 0.1], [-0.04, 0.1], [-0.26, 0.9], [0.52, -0.16], [0.06, -0.16]]); x.fill(); },
  zen(x) { x.strokeStyle = '#fff'; x.lineCap = 'round'; for (let i = 0; i < 40; i++) { const a = 0.5 + (i / 40) * 5.5; x.lineWidth = 0.12 + 0.2 * Math.sin((i / 40) * Math.PI) ** 0.7; x.beginPath(); x.arc(0, 0, 0.66, a, a + 0.16); x.stroke(); } },
  shrine(x) { x.fillStyle = '#fff'; P(x, [[-0.92, -0.62], [0.92, -0.62], [0.8, -0.42], [-0.8, -0.42]]); x.fill(); x.fillRect(-0.66, -0.2, 1.32, 0.14); x.fillRect(-0.52, -0.44, 0.16, 1.24); x.fillRect(0.36, -0.44, 0.16, 1.24); },
  hackers(x) {
    x.fillStyle = x.strokeStyle = '#fff'; x.lineWidth = .11;
    P(x, [[-0.5, -0.62], [0.5, -0.62], [0.42, -0.1], [0.14, 0.18], [0.14, 0.42], [0.36, 0.5], [0.36, 0.64], [-0.36, 0.64], [-0.36, 0.5], [-0.14, 0.42], [-0.14, 0.18], [-0.42, -0.1]]); x.fill();
    for (const k of [-1,1]) {
      x.beginPath(); x.moveTo(k*.45, -.48);
      x.bezierCurveTo(k, -.65, k*.76, .06, k*.32, .03); x.stroke();
    }
  },
};

// Just the drawing, as big as asked, round (cx, cy)
export function glyph(x, id, cx, cy, size) { x.save(); x.translate(cx, cy); x.scale(size / 2, size / 2); (GLYPHS[id] || GLYPHS['times-square'])(x); x.restore(); }

export function emblem(id, color) {
  const S = 384, c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d'), col = new THREE.Color(color), css = (k, a) => `rgba(${Math.round(col.r * 255 * k)},${Math.round(col.g * 255 * k)},${Math.round(col.b * 255 * k)},${a})`;
  // Nothing but the logo: a soft light of the place's colour behind it, and a shade so it reads against the sky
  const halo = x.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2); halo.addColorStop(0, css(0.12, 0.6)); halo.addColorStop(0.45, css(0.3, 0.34)); halo.addColorStop(0.72, css(1, 0.16)); halo.addColorStop(1, css(1, 0)); x.fillStyle = halo; x.fillRect(0, 0, S, S);
  x.shadowColor = css(1, 0.9); x.shadowBlur = S * 0.07;
  x.save(); x.translate(S / 2, S / 2); x.scale(S * 0.27, S * 0.27); (GLYPHS[id] || GLYPHS['times-square'])(x); x.restore();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
