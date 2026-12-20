// The map plan: where each themed place sits on the planet and how much room it
// gets. Only `built: true` places exist in the world so far; the rest are
// reserved sites that currently look like ordinary graveyard. Sites early in
// the list end up closer to where Pip starts.
import * as THREE from 'three';
import { R, SPAWN, anyTangent, walk, flatten, flattenGround } from './sphere.js';

const PLAN = [
  { id: 'sprout', name: 'Sprout Grove', radius: 30, built: true },
  { id: 'metro', name: 'Times Square, 42 St Station', radius: 32, built: true },
  { id: 'choice', name: 'Choice', radius: 32, built: true },
  { id: 'shrine', name: 'The Old Shrine', radius: 30, built: true },
  { id: 'helix', name: 'Helix', radius: 30, built: true },
  { id: 'times-square', name: 'Times Square', radius: 34, built: true },
  { id: 'wall-street', name: 'The Trading Floor', radius: 30, built: true },
  { id: 'talis', name: 'Talis Protocol', radius: 28, built: true },
  { id: 'zen', name: 'The Dry Garden', radius: 27, built: true },
  { id: 'hydro', name: 'Hydro Protocol', radius: 30, built: true },
  { id: 'canary', name: 'Canary Capital at Nasdaq', radius: 25, built: true },
  { id: 'room', name: "A Trader's Room", radius: 25, built: true },
  { id: 'hackers', name: 'Injective Hacker House', radius: 28, built: true },
  { id: 'premier-ninja', name: 'Premier Ninja', radius: 30 },
  { id: 'quants', name: 'Quants', radius: 30 },
  { id: 'cult-of-anons', name: 'Cult of Anons', radius: 30 },
  { id: 'nonja', name: 'Nonja', radius: 26 },
  { id: 'kira', name: 'Kira', radius: 26 },
  { id: 'ninja', name: 'Ninja meme', radius: 26 },
  { id: 'rwa', name: 'RWA tokenization', radius: 32 },
  { id: 'quantum-security', name: 'Quantum security', radius: 32 },
];

// Spread the sites by letting them push each other apart. Deterministic, so the
// map is the same for everyone. The grove stays put, a short run from the
// start, and nothing is built on the start itself.
function layout() {
  const n = PLAN.length;
  const dirs = PLAN.map((_, i) => {
    const y = 1 - ((i + 0.5) / n) * 2, a = i * 2.39996, s = Math.sqrt(1 - y * y);
    return new THREE.Vector3(s * Math.cos(a), y, s * Math.sin(a));
  });
  dirs[0] = walk(SPAWN, anyTangent(SPAWN), 62);
  const push = new THREE.Vector3(), d = new THREE.Vector3(), middle = walk(SPAWN, anyTangent(SPAWN), 25);
  for (let step = 0; step < 900; step++) {
    for (let i = 1; i < n; i++) {
      push.set(0, 0, 0);
      for (let j = 0; j < n; j++) {
        if (i === j) continue;
        const from = j ? dirs[j] : middle;
        d.copy(dirs[i]).sub(from);
        push.addScaledVector(d.normalize(), 1 / Math.max(0.05, dirs[i].distanceTo(from)) ** 5);
      }
      const l = push.length();
      dirs[i].addScaledVector(push, (Math.min(l * 0.004, 0.05) / l) * (1 - step / 900)).normalize();
    }
  }
  const rest = dirs.slice(1).sort((a, b) => a.angleTo(SPAWN) - b.angleTo(SPAWN));
  return [dirs[0], ...rest];
}

const dirs = layout();
export const LOCATIONS = PLAN.map((p, i) => ({ ...p, dir: dirs[i] }));
// The Inj Lounge came later. It takes the emptiest stretch within a short run of the start,
// so that nothing that was already there had to move
{
  const n = 3000, radius = 26; let best = null, room = -Infinity;
  for (let i = 0; i < n; i++) {
    const y = 1 - ((i + 0.5) / n) * 2, a = i * 2.39996, s = Math.sqrt(1 - y * y), d = new THREE.Vector3(s * Math.cos(a), y, s * Math.sin(a)), far = d.angleTo(SPAWN) * R;
    if (far < 85 || far > 130) continue;
    const free = Math.min(...LOCATIONS.map((l) => d.angleTo(l.dir) * R - l.radius));
    if (free > room) { room = free; best = d; }
  }
  LOCATIONS.push({ id: 'lounge', name: 'Inj Lounge', radius, built: true, dir: best });
}
export const location = (id) => LOCATIONS.find((l) => l.id === id);
for (const l of LOCATIONS) if (l.built && l.id !== 'sprout') flattenGround(l.dir, l.radius);

// Small yards for climbing, on level ground of their own: one not far from where Pip starts,
// the rest in the widest stretches of graveyard between the places
const PARK_CLEARANCE = 13; // collision lookup reaches 6 m past each site's footprint
export const PARKS = (() => {
  const built = LOCATIONS.filter((l) => l.built), out = [], NAMES = ['Candle Climb', 'The Ledger', 'The Crypt', 'Fallen Gates', 'The Mast', 'Dead Freight'], KIND = [0, 3, 4, 5, 1, 2], RADIUS = 8;
  const fits = (d) => d.angleTo(SPAWN) * R > 30 && built.every((l) => d.angleTo(l.dir) * R > l.radius + RADIUS + PARK_CLEARANCE) && out.every((p) => d.angleTo(p.dir) * R > 70);
  const add = (d) => { if (out.length < 7 && fits(d)) out.push({ id: 'park' + out.length, name: NAMES[out.length % 6], kind: KIND[out.length % 6], dir: d, radius: RADIUS }); };
  for (let i = 0; i < 12 && !out.length; i++) add(walk(SPAWN, anyTangent(SPAWN).applyAxisAngle(SPAWN, 2.2 + i * 0.52), 40));
  const pairs = [];
  for (const a of built) for (const b of built) if (a.id < b.id) { const far = a.dir.angleTo(b.dir) * R, gap = far - a.radius - b.radius; if (gap > 2 * (RADIUS + PARK_CLEARANCE) && gap < 130) pairs.push({ a, b, gap, near: Math.min(a.dir.angleTo(SPAWN), b.dir.angleTo(SPAWN)) }); }
  pairs.sort((p, q) => p.near - q.near || p.gap - q.gap);
  for (const { a, b, gap } of pairs) add(walk(a.dir, flatten(b.dir.clone(), a.dir), a.radius + gap / 2));
  return out;
})();
// Four labyrinths in the widest gaps left, the first within a short run of the start. As big as the gap allows
for (const [near, far] of [[55, 115], [120, 999], [70, 999], [70, 999]]) {
  const n = 4000; let best = null, room = -Infinity;
  for (let i = 0; i < n; i++) {
    const y = 1 - ((i + 0.5) / n) * 2, a = i * 2.39996, s = Math.sqrt(1 - y * y), d = new THREE.Vector3(s * Math.cos(a), y, s * Math.sin(a)), away = d.angleTo(SPAWN) * R;
    if (away < near || away > far) continue;
    const free = Math.min(...LOCATIONS.filter((l) => l.built).map((l) => d.angleTo(l.dir) * R - l.radius), ...PARKS.map((p) => d.angleTo(p.dir) * R - p.radius));
    if (free > room) { room = free; best = d; }
  }
  // Reserve the full diagonal of the square paving, including the steps at
  // its corners. The maze still needs an odd cell count for its central gate.
  for (let cells = 13; best && cells >= 5; cells -= 2) {
    const halfSide = cells * 2.1 + 2, radius = Math.ceil(Math.SQRT2 * halfSide);
    if (radius + PARK_CLEARANCE > room) continue;
    PARKS.push({ id: 'park-maze' + PARKS.length, name: 'The Labyrinth', kind: 6, dir: best, radius, halfSide, cells });
    break;
  }
}
for (const p of PARKS) flattenGround(p.dir, p.radius, 9);
