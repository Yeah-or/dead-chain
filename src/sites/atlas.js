// The enamel map at spawn. Only the medallions go on the chart. The index
// has a separate, fixed-width track for each name, objective and distance.
import { R, SPAWN, anyTangent, flatten, signedAngle, walk, rng } from '../sphere.js';
import { clues } from '../route.js';
import { fit, GOTHIC, SLIM } from './kit.js';

const forward = anyTangent(SPAWN);
const dir = walk(walk(SPAWN, forward, 10.5), forward.clone().applyAxisAngle(SPAWN, Math.PI / 2), 5.5);
export const BOARD = {
  id: 'board-start', name: 'World map', dir,
  front: flatten(SPAWN.clone().sub(dir), dir),
  width: 2400, height: 1320,
};
const CX = 1200, CY = 660, SCALE = 1.34, TAU = 2 * Math.PI;
const gold = '#e7c58d', ice = '#f4f5ed', mint = '#8affcb', dim = '#a4bfd3';
const names = { metro: '42 St Station', canary: 'Canary Capital' };
const guides = { metro: 'Times Square subway', sprout: 'Bring the seed home', canary: 'Catch and return the canary' };

// Azimuthal equidistant projection. Straight up means Pip's initial
// heading. One pixel scale works for every distance, including the grove.
export function layoutAtlas(locations) {
  const rows = locations.map(({ dir, id, name }) => {
    const angle = -signedAngle(forward, flatten(dir.clone().sub(SPAWN), SPAWN), SPAWN);
    const distance = SPAWN.angleTo(dir) * R;
    return { id, name: names[id] || name, hint: guides[id] || clues[id],
      x: CX + SCALE * distance * Math.sin(angle), y: CY - SCALE * distance * Math.cos(angle),
      distance: Math.round(distance), angle };
  }).sort((a, b) => a.angle - b.angle);
  const half = Math.ceil(rows.length / 2);
  const sides = [rows.slice(0, half).reverse(), rows.slice(half)];
  for (const [i, side] of sides.entries()) {
    for (const [j, row] of side.entries()) {
      row.left = i ? 1750 : 58;
      row.cy = 174 + (j + .5) * 972 / side.length;
    }
  }
  return rows;
}

export function paintAtlas(ctx, rows, colors, icons) {
  const { width: w, height: h } = BOARD;
  const line = (x, y, xx, yy, color, size = 2) => {
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(xx, yy);
    ctx.strokeStyle = color; ctx.lineWidth = size; ctx.stroke();
  };
  const circle = (x, y, r, fill, stroke, size = 2) => {
    ctx.beginPath(); ctx.arc(x, y, r, 0, TAU);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = size; ctx.stroke(); }
  };
  const text = (s, x, y, max, size, color = ice, align = 'left', font = SLIM, weight = 700) =>
    fit(ctx, s, x, y, max, size, weight + ' %px ' + font, color, align);
  const diamond = (x, y, r, color) => {
    ctx.save(); ctx.translate(x, y); ctx.rotate(Math.PI / 4);
    ctx.fillStyle = color; ctx.fillRect(-r, -r, 2*r, 2*r); ctx.restore();
  };

  const sky = ctx.createRadialGradient(CX, CY, 52, CX, CY, 1370);
  sky.addColorStop(0, '#183953'); sky.addColorStop(.52, '#0c1b30'); sky.addColorStop(1, '#07101d');
  ctx.fillStyle = sky; ctx.fillRect(0, 0, w, h);
  const random = rng(745);
  for (let i = 0; i < 560; i++) {
    const x = 672 + random()*1056, y = 32 + random()*(h-64);
    if (i % 20 === 0) diamond(x, y, 3, '#86bbce88');
    else circle(x, y, random()*2.3 + .6, '#c3e6ff56');
  }
  // Engraved double border with brass corner pins.
  for (const inset of [10, 26]) {
    ctx.strokeStyle = inset === 10 ? gold : '#906f4f';
    ctx.lineWidth = inset === 10 ? 7 : 2;
    ctx.strokeRect(inset, inset, w-2*inset, h-2*inset);
  }
  for (const x of [26, w-26]) for (const y of [26, h-26]) {
    diamond(x, y, 17, gold); circle(x, y, 8, '#504937');
  }
  for (const x of [58, 1750]) {
    ctx.fillStyle = '#091423c9'; ctx.fillRect(x-8, 170, 608, 980);
    line(x, 170, x+592, 170, gold, 4); line(x, 1150, x+592, 1150, gold, 4);
    for (let i = 0; i < 7; i++) {
      const y = 174 + 972*i/7;
      if (i % 2 === 0) { ctx.fillStyle = '#28465e40'; ctx.fillRect(x-8, y, 608, 972/7); }
      if (i) line(x, y, x+592, y, '#33516a');
    }
  }

  // Etched compass rose, distance rings and ten-degree divisions.
  for (let i = 0; i < 180; i++) {
    const a = i * TAU / 180, x = Math.sin(a), y = -Math.cos(a);
    const r = i % 15 === 0 ? 493 : i % 5 === 0 ? 502 : 511;
    line(CX+x*r, CY+y*r, CX+x*520, CY+y*520, i % 5 ? '#678397' : gold, i % 5 ? 2 : 4);
    if (i % 15 === 0) line(CX, CY, CX+x*487, CY+y*487, '#5779975c');
  }
  circle(CX, CY, 528, null, '#bba57b', 3);
  circle(CX, CY, 488, null, '#748a96');
  for (let r = 50; r <= 350; r += 50) {
    const major = r % 100 === 0;
    ctx.setLineDash(major ? [] : [4, 12]);
    circle(CX, CY, SCALE*r, null, major ? '#749abd9e' : '#7193b082', major ? 2.6 : 2);
  }
  ctx.setLineDash([]);
  for (const {id, x, y} of rows) {
    const col = colors[id] || mint;
    line(CX, CY, x, y, col + '91', 4);
  }
  for (const r of [100, 200, 300]) {
    const y = CY - r*SCALE;
    text(r + ' m', CX + 9, y - 8, 56, 28, '#c3dbe7', 'left', SLIM, 500);
  }
  const badge = (logo, col, x, y, r) => {
    circle(x, y, r+4, '#07131f');
    circle(x, y, r, '#0c1929', col, 4);
    ctx.drawImage(logo, x-1.33*r, y-1.33*r, 2.66*r, 2.66*r);
  };
  for (const {id, x, y, cy, left, name, hint, distance} of rows) {
    const col = colors[id] || mint, logo = icons[id].image;
    badge(logo, col, x, y, 38);
    badge(logo, col, left+56, cy, 45);
    text(name, left+122, cy+2, 337, 55);
    text(distance + ' m', left+582, cy+2, 108, 47, col, 'right');
    text(hint, left+123, cy+47, 460, 38, dim, 'left', SLIM, 500);
  }
  circle(CX, CY, 32, '#08182a', mint, 3);
  ctx.fillStyle = mint; ctx.beginPath(); ctx.moveTo(CX, CY-23);
  ctx.lineTo(CX+16, CY+17); ctx.lineTo(CX, CY+8); ctx.lineTo(CX-16, CY+17); ctx.closePath(); ctx.fill();
  text('START', CX, CY+73, 116, 36, mint, 'center');
  text('World map', 64, 128, 578, 109, ice, 'left', GOTHIC);
  text('Dead Chain', 2336, 128, 578, 109, gold, 'right', GOTHIC);
  text('FORWARD', CX, 87, 300, 43, mint, 'center');
  diamond(CX, 132, 10, mint);
  text('BEHIND', CX, h-60, 280, 40, dim, 'center');
  text('Distances from the start', 64, h-78, 572, 46, ice);
  text('Follow the matching beacons', w-64, h-78, 536, 44, ice, 'right');
  // Sprout flourishes beside the legend, clear of all routes and labels.
  for (const s of [-1, 1]) for (const y of [101, 1220]) {
    const x = CX + s*447;
    for (const d of [-1,1]) {
      ctx.fillStyle = gold; ctx.beginPath(); ctx.ellipse(x+d*24, y-7, 27, 12, d*-.6, 0, TAU); ctx.fill();
    }
    line(x,y+5,x,y+25,gold,5);
    for (const d of [-1,1]) {
      line(x+d*67, y, x+d*121, y, '#ae996c', 3);
      diamond(x+d*130, y, 5, gold);
    }
  }
}

// The front of the panel is z=0. Sink both posts behind the backing
// rather than letting their front faces break through the sign.
export function buildBoard(b, rows, colors, icons) {
  b.art('atlas', BOARD.width, BOARD.height, ctx => paintAtlas(ctx, rows, colors, icons));
  b.hang('atlas', 0, 4.06, 0, 9.2, 5.06, { lit: 1.14, back: { mat: 'wood', color: '#32271b' }, depth: .18 });
  for (const k of [-1, 1]) {
    b.box(4.19*k, -.37, .32, .3, 8.11, { y: -1.3, mat: 'wood', color: '#483325' });
    b.box(4.19*k, -.37, .48, .48, 2.13, { y: -1.3, mat: 'iron', color: '#564638', solid: false });
    b.box(4.19*k, -.37, .54, .54, .09, { y: .8, mat: 'iron', color: '#c29a5e', solid: false });
  }
  for (const y of [1.34, 6.64])
    b.box(0, -.16, 9.66, .44, .17, { y, mat: 'wood', color: '#604330', solid: false });
  for (const k of [-1, 0, 1]) {
    b.box(k*3.56, .02, 1.08, .36, .08, { mat: 'glow', color: '#ffe5ae', y: 6.77, solid: false, bright: 1.8 });
    b.lamp(k*3.56, 7, .8, '#ffe2b0', 30);
  }
}

// Read the printed canvas itself, so even on a small screen the sign is sharp.
// There is only one texture, with no redraws or uploads when opening the map.
export function createAtlasReader(art, state, setPaused) {
  const button = document.getElementById('read-board'), panel = document.getElementById('board-view');
  const close = document.getElementById('close-board'), sheet = document.getElementById('board-sheet');
  const range = Math.cos(10.3 / R);
  const approach = Math.cos(16 / R);
  let available = false, looking = false;
  function show() {
    if (!available || state.paused || panel.open || state.mode !== 'run') return;
    if (!art.parentNode) sheet.appendChild(art);
    setPaused(true);
    document.body.classList.add('reading-board');
    panel.showModal();
    const overflow = sheet.scrollWidth - sheet.clientWidth;
    panel.classList.toggle('wide-map', overflow > 1);
    sheet.scrollLeft = overflow / 2;
    close.focus();
  }
  function hide() {
    if (!panel.open) return;
    panel.close();
    document.body.classList.remove('reading-board');
    if (state.mode === 'run') setPaused(false);
  }
  button.onclick = show;
  close.onclick = hide;
  panel.addEventListener('cancel', e => { e.preventDefault(); hide(); });
  addEventListener('keydown', e => {
    if (!panel.open && (!available || e.code !== 'KeyB')) return;
    e.stopImmediatePropagation();
    if (e.repeat) return;
    if (e.code === 'KeyB' || e.code === 'KeyP' || e.code === 'Escape') {
      e.preventDefault();
      if (panel.open) hide(); else show();
    }
  }, true);
  return (up, free, view) => {
    const dot = up.dot(BOARD.dir);
    const near = free && state.mode === 'run' && !state.paused && dot >= approach && up.dot(BOARD.front) > 0;
    const ready = near && dot >= range;
    // Keep the timer out of the sign's sightline, including on approach.
    const facing = near && view.dot(BOARD.dir) > Math.sqrt(Math.max(0, 1 - dot * dot)) * .82;
    if (facing !== looking) {
      looking = facing;
      document.body.classList.toggle('by-board', facing);
    }
    if (ready !== available) { available = ready; button.hidden = !ready; }
  };
}
