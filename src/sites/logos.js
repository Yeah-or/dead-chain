// The marks of the projects that have a place on the planet, drawn by hand:
// as outlines to cut out of metal, and as paint for signs.
import * as THREE from 'three';

const S = () => new THREE.Shape();

// --- Helix: a thick wave crossed by a row of candles. 10 units wide.
export const HELIX = {
  wave: () => {
    const c = new THREE.CubicBezierCurve3(new THREE.Vector3(-3.6, 2.35, 0), new THREE.Vector3(0.6, 2.35, 0), new THREE.Vector3(-0.5, -2.35, 0), new THREE.Vector3(3.6, -2.35, 0));
    return c;
  },
  // x, y of the middle, half length
  bars: [[-3.28, -2.2, 0.3], [-2.25, -2.28, 0.4], [-1.4, -1.65, 0.5], [-0.55, -1.12, 0.3], [0.78, 1.12, 0.38], [1.62, 1.75, 0.38], [2.5, 2.25, 0.5], [3.35, 2.45, 0.26]],
  colors: ['#62d9d4', '#5fcfdd', '#5cc2e2', '#59b4e8', '#55a5ee', '#4f93f3', '#4a82f8', '#4670fb'],
  blue: '#5ab4ee',
};

// --- Choice: a rounded square parted by a funnel. 10 units wide.
export const CHOICE = {
  shapes: () => {
    const top = S();
    top.moveTo(-5, 0.6); top.lineTo(-5, 2.9); top.quadraticCurveTo(-5, 5, -2.9, 5); top.lineTo(2.9, 5); top.quadraticCurveTo(5, 5, 5, 2.5);
    top.lineTo(0, 2.5); top.bezierCurveTo(-1.9, 2.5, -1.8, 0.6, -3.5, 0.6); top.lineTo(-5, 0.6);
    const low = S();
    low.moveTo(-5, -0.6); low.lineTo(-3.5, -0.6); low.bezierCurveTo(-1.8, -0.6, -1.9, -2.5, 0, -2.5); low.lineTo(5, -2.5);
    low.quadraticCurveTo(5, -5, 2.9, -5); low.lineTo(-2.9, -5); low.quadraticCurveTo(-5, -5, -5, -2.9); low.lineTo(-5, -0.6);
    const tab = S();
    tab.moveTo(5, 1.28); tab.lineTo(0, 1.28); tab.absarc(0, 0, 1.28, Math.PI / 2, Math.PI * 1.5, false); tab.lineTo(5, -1.28); tab.lineTo(5, 1.28);
    return [top, low, tab];
  },
  ramp: (x, c) => { const t = THREE.MathUtils.clamp((x + 5) / 10, 0, 1); return t < 0.45 ? c.set('#ffe92e').lerp(new THREE.Color('#fbbf12'), t / 0.45) : c.set('#fbbf12').lerp(new THREE.Color('#ee7038'), (t - 0.45) / 0.55); },
};

// --- Hydro: four ribbons of a ball. 10 units wide. [shape, colour]
export const HYDRO = {
  ribbons: () => {
    const a = S(); a.moveTo(-2.45, 4.2); a.bezierCurveTo(-1.2, 5.2, 1.9, 5.2, 3.3, 3.6); a.bezierCurveTo(3.6, 3.1, 2.9, 2.75, 2.1, 2.9); a.bezierCurveTo(1.1, 3.1, 0.6, 3.9, -0.3, 3.85); a.bezierCurveTo(-1.2, 3.65, -2.0, 3.6, -2.45, 4.2);
    const b = S(); b.moveTo(-4.85, 0.9); b.bezierCurveTo(-4.95, 2.7, -3.2, 3.7, -1.7, 3.4); b.bezierCurveTo(0.2, 3.1, 1.6, 1.9, 3, 2.1); b.bezierCurveTo(3.8, 2.2, 4, 2.6, 4, 3.1); b.bezierCurveTo(4.8, 2.3, 5, 1, 4.6, 0.4); b.bezierCurveTo(4, -0.4, 2.2, 0.4, 0.9, 1); b.bezierCurveTo(-0.6, 1.7, -1.2, 2, -2, 1.6); b.bezierCurveTo(-3.2, 0.9, -3.7, 0, -4.3, 0.05); b.bezierCurveTo(-4.7, 0.1, -4.85, 0.5, -4.85, 0.9);
    const c = S(); c.moveTo(-4.6, -1.3); c.bezierCurveTo(-4.4, -0.2, -3, -0.35, -1.8, -0.9); c.bezierCurveTo(-0.6, -1.4, 0.6, -2, 1.6, -1.85); c.bezierCurveTo(2.9, -1.5, 3.4, -0.2, 4.4, -0.15); c.bezierCurveTo(5.1, -0.3, 4.9, -1.9, 4.2, -2.6); c.bezierCurveTo(3.2, -3.6, 1.6, -3.6, 0, -2.9); c.bezierCurveTo(-1.6, -2.2, -2.4, -2, -3.2, -2.1); c.bezierCurveTo(-3.8, -2.2, -4, -2.5, -3.9, -3); c.bezierCurveTo(-4.5, -2.5, -4.7, -2, -4.6, -1.3);
    const d = S(); d.moveTo(-3.1, -3.2); d.bezierCurveTo(-2.9, -2.6, -2, -2.9, -1.1, -3.3); d.bezierCurveTo(-0.2, -3.8, 0.6, -4, 1.4, -3.8); d.bezierCurveTo(2.2, -3.6, 2.5, -4, 2.5, -4.2); d.bezierCurveTo(1.5, -5.1, -0.4, -5.2, -1.8, -4.6); d.bezierCurveTo(-2.7, -4.2, -3.2, -3.7, -3.1, -3.2);
    return [[a, '#f08030'], [b, '#f07f2e'], [c, '#ee5128'], [d, '#e8482a']];
  },
};

// --- Talis: a fan with a ruler standing in it. 10 units wide. Lines to lay tube along.
export const TALIS = {
  white: [
    [[-3.3, 1.3], [-4.6, 0.85], [-4.95, 0.35], [-4.2, -1], [-3, -2.2], [-1.5, -3.1], [0.3, -3.45], [2.2, -3.1], [4, -2.1], [5.0, -1.25], [4.4, -0.55], [3.1, 0.35], [2.6, 0.6]],
    [[-4.15, -0.65], [-1.15, 3.85], [0.35, 4.55], [3.75, -2.1]], [[-1.15, 3.85], [2.05, -2.95]],
  ],
  closedCorner: true,
  dots: [[0.55, 2.3], [1.35, 0.65], [2.2, -1]],
  green: [[-3.5, -1.5], [-2.6, -0.9], [-2.25, 0.2], [-1.8, 1.15], [-1.2, 1.35], [-0.75, 0.9], [-0.6, 0], [-0.7, -1.4], [-0.5, -2.3], [0.25, -3.35]],
  ring: [-0.95, -1.4, 0.95],
};

// --- Painted on signs -----------------------------------------------------
export function drawShape(x, shape) {
  const p = shape.getPoints(20);
  x.beginPath(); p.forEach((v, i) => x[i ? 'lineTo' : 'moveTo'](v.x, v.y)); x.closePath();
}
const unit = (x, cx, cy, size, fn) => { x.save(); x.translate(cx, cy); x.scale(size / 10, -size / 10); fn(); x.restore(); };

// Two drops of water chasing each other
export function injective(x, cx, cy, size, color = '#fff') {
  unit(x, cx, cy, size, () => {
    x.strokeStyle = color; x.lineCap = 'round'; x.lineJoin = 'round';
    for (const k of [1, -1]) {
      x.save(); x.scale(k, k);
      x.lineWidth = 1.75; x.beginPath(); x.moveTo(-2.9, -1.1); x.bezierCurveTo(-3.1, 1, 0.9, 1.5, 0.8, 3); x.bezierCurveTo(0.7, 4.4, -1.6, 4.1, -2.6, 3); x.stroke();
      x.lineWidth = 0.8; x.beginPath(); x.moveTo(-2.6, 3.1); x.bezierCurveTo(-4.1, 1.9, -4.4, 0.6, -4.3, -0.6); x.stroke();
      x.lineWidth = 0.8; x.beginPath(); x.moveTo(-2.9, -1.1); x.bezierCurveTo(-2.8, -2.8, -2, -3.8, -1.2, -4.2); x.stroke();
      x.restore();
    }
  });
}
// A caged bird seen from above: a broken ring with a beak
export function canary(x, cx, cy, size, color = '#fff') {
  unit(x, cx, cy, size, () => {
    x.strokeStyle = color; x.fillStyle = color; x.lineWidth = 0.95;
    for (const r of [2.1, 3.9]) for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4; for (const [s, e] of r > 3 ? [[0.12, 0.56], [0.66, 0.92], [1.02, 1.45]] : [[0.16, 1.41]]) { x.beginPath(); x.arc(0, 0, r, a + s, a + e); x.stroke(); } }
    x.beginPath(); x.moveTo(4.6, 1.3); x.lineTo(6.1, 0); x.lineTo(4.6, -1.3); x.closePath(); x.fill();
  });
}
export function exchange(x, cx, cy, size, color = '#22c3dd') { // a leaning N of two ribbons
  unit(x, cx, cy, size, () => {
    x.fillStyle = color;
    for (const k of [1, -1]) { x.save(); x.scale(k, k); x.beginPath(); x.moveTo(-4.6, -4); x.lineTo(-2.4, -4); x.lineTo(0.2, 3.2); x.lineTo(-2, 3.2); x.quadraticCurveTo(-2.6, 3.2, -2.9, 2.4); x.closePath(); x.fill(); x.restore(); }
  });
}
export const helix = (x, cx, cy, size) => unit(x, cx, cy, size, () => {
  x.lineCap = 'round'; x.strokeStyle = HELIX.blue; x.lineWidth = 0.85;
  x.beginPath(); HELIX.wave().getPoints(40).forEach((p, i) => x[i ? 'lineTo' : 'moveTo'](p.x, p.y)); x.stroke();
  x.lineWidth = 0.42; HELIX.bars.forEach(([a, b, h], i) => { x.strokeStyle = HELIX.colors[i]; x.beginPath(); x.moveTo(a, b - h); x.lineTo(a, b + h); x.stroke(); });
});
export const choice = (x, cx, cy, size) => unit(x, cx, cy, size, () => {
  const g = x.createLinearGradient(-5, 0, 5, 0); g.addColorStop(0, '#ffe92e'); g.addColorStop(0.45, '#fbbf12'); g.addColorStop(1, '#ee7038');
  x.fillStyle = g; for (const s of CHOICE.shapes()) { drawShape(x, s); x.fill(); }
});
export const hydro = (x, cx, cy, size) => unit(x, cx, cy, size, () => { for (const [s, c] of HYDRO.ribbons()) { x.fillStyle = c; drawShape(x, s); x.fill(); } });
export const talis = (x, cx, cy, size, white = '#fff') => unit(x, cx, cy, size, () => {
  x.lineCap = x.lineJoin = 'round'; x.lineWidth = 0.5; x.strokeStyle = x.fillStyle = white;
  const line = (p, smooth) => { x.beginPath(); (smooth ? new THREE.SplineCurve(p.map(([a, b]) => new THREE.Vector2(a, b))).getPoints(50).map((v) => [v.x, v.y]) : p).forEach(([a, b], i) => x[i ? 'lineTo' : 'moveTo'](a, b)); x.stroke(); };
  line(TALIS.white[0].slice(2, 10), true); line(TALIS.white[0].slice(0, 3)); line(TALIS.white[0].slice(9)); line(TALIS.white[1]); line(TALIS.white[2]);
  for (const [a, b] of TALIS.dots) { x.beginPath(); x.arc(a, b, 0.24, 0, 7); x.fill(); }
  x.strokeStyle = '#63e06d'; line(TALIS.green, true);
  x.strokeStyle = '#fdf04a'; x.fillStyle = '#000'; x.beginPath(); x.arc(...TALIS.ring, 0, 7); x.fill(); x.stroke();
});
