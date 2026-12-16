// The map plan: where each themed place sits on the planet and how much room it
// gets. Only `built: true` places exist in the world so far; the rest are
// reserved sites that currently look like ordinary graveyard. Sites early in
// the list end up closer to where Pip starts.
import * as THREE from 'three';
import { R, SPAWN, anyTangent, walk, flattenGround } from './sphere.js';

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
  { id: 'pagoda', name: 'The Broken Pagoda', radius: 28, built: true },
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
export const location = (id) => LOCATIONS.find((l) => l.id === id);
for (const l of LOCATIONS) if (l.built && l.id !== 'sprout') flattenGround(l.dir, l.radius);

// Smallest stretch of open graveyard between two neighbouring sites, in metres.
export function smallestGap() {
  let gap = Infinity;
  for (const a of LOCATIONS) for (const b of LOCATIONS) if (a !== b) gap = Math.min(gap, a.dir.angleTo(b.dir) * R - a.radius - b.radius);
  return gap;
}
