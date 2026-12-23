// Pip stays at the centre. Reserve space for his icon, then use a constant
// metres-to-pixels scale all the way to the far side of the planet.
import { R } from './sphere.js';

const SIZE = 336, C = SIZE / 2, RIM = C - 21;
const radius = metres => 28 + (RIM - 28) * metres / (R * Math.PI);
const house = [[-13,-1],[0,-12],[13,-1],[10,-1],[10,9],[3,9],[3,1],[-3,1],[-3,9],[-10,9],[-10,-1]];

export function createMinimap(canvas, panel) {
  canvas.width = canvas.height = SIZE;
  // A wrapped objective and the extra life badge can need four lines on a
  // phone. Keep the CSS safe-area inset and only read layout on resize.
  if (panel && typeof ResizeObserver !== 'undefined') {
    const spacing = new ResizeObserver(() => {
      const top = parseFloat(getComputedStyle(canvas).top);
      const gap = top - panel.getBoundingClientRect().bottom;
      canvas.style.marginTop = gap < 8 ? Math.ceil(8 - gap) + 'px' : '0px';
    });
    spacing.observe(panel);
    spacing.observe(canvas);
  }
  const x = canvas.getContext('2d'), point = { angle: 0, metres: 0 };
  const paper = document.createElement('canvas');
  paper.width = paper.height = SIZE;
  const g = paper.getContext('2d');
  g.beginPath(); g.arc(C, C, C - 4, 0, 2 * Math.PI);
  g.fillStyle = 'rgba(9, 16, 30, 0.76)'; g.fill();
  g.lineWidth = 3; g.strokeStyle = 'rgba(232, 226, 208, 0.7)'; g.stroke();
  g.strokeStyle = 'rgba(232, 226, 208, 0.14)'; g.lineWidth = 2;
  for (const m of [100, 300, 500]) {
    g.beginPath(); g.arc(C, C, radius(m), 0, 2 * Math.PI); g.stroke();
  }
  const accent = '#8bffc3', ink = '#071021';
  function paint(fill) {
    x.fillStyle = fill; x.fill();
    x.lineWidth = 2.5; x.strokeStyle = ink; x.stroke();
  }
  let lastLabel = '';
  return {
    draw(route) {
      x.clearRect(0, 0, SIZE, SIZE);
      x.drawImage(paper, 0, 0);
      const active = route.destination;
      const home = active.id === 'playroom';
      // Give the house room beside Pip, including on the last few steps.
      const r = home ? Math.max(48, radius(route.metres)) : radius(route.metres);
      const ax = C + Math.sin(route.angle) * r, ay = C - Math.cos(route.angle) * r;
      if (!route.arrived) {
        x.beginPath(); x.moveTo(C, C); x.lineTo(ax, ay);
        x.strokeStyle = 'rgba(139, 255, 195, .6)'; x.lineWidth = 2; x.stroke();
      }
      // One mark per outstanding proof. Never show optional venues or the
      // grove during the hunt. The last proof replaces the hunt with the seed.
      let left = 0;
      for (const site of route.proofs) {
        if (home) break;
        if (route.done(site.id)) continue;
        left++;
        if (site === active) continue;
        route.measure(site.dir, point);
        const d = radius(point.metres);
        const px = C + Math.sin(point.angle) * d, py = C - Math.cos(point.angle) * d;
        x.beginPath(); x.arc(px, py, 6, 0, 2 * Math.PI); paint('#55cda1');
      }
      // Put the selected objective above all other dots. On arrival colour
      // Pip instead of covering his heading with a marker that spins in place.
      if (home) {
        const hx = route.arrived ? C : ax, hy = route.arrived ? C - 48 : ay;
        x.beginPath(); x.arc(hx, hy, 18, 0, 2 * Math.PI); paint('#ffdd92');
        x.beginPath();
        for (const [dx,dy] of house) {
          x.lineTo(hx + dx, hy + dy);
        }
        x.closePath(); x.fillStyle = ink; x.fill();
      } else if (!route.arrived) {
        x.beginPath(); x.moveTo(ax, ay - 10); x.lineTo(ax + 9, ay);
        x.lineTo(ax, ay + 10); x.lineTo(ax - 9, ay); x.closePath(); paint(accent);
      }
      x.beginPath(); x.moveTo(C, C - 15); x.lineTo(C + 10, C + 11);
      x.lineTo(C, C + 5); x.lineTo(C - 10, C + 11); x.closePath(); paint(route.arrived ? accent : '#fff');
      const label = home ? route.label() : left ? left + (left === 1 ? ' proof' : ' proofs') + ' remaining. Next stop ' + active.name : 'Bring the seed to ' + active.name;
      if (lastLabel !== label) canvas.setAttribute('aria-label', lastLabel = label);
    },
  };
}
