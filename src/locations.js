// The map plan: where each themed place sits on the planet and how much room it
// gets. Only `built: true` places exist in the world so far; the rest are
// reserved sites that currently look like ordinary graveyard.
import * as THREE from 'three';
import { R, SPAWN, anyTangent, walk } from './sphere.js';

const PLAN = [
  { id: 'sprout', name: 'Sprout Grove', radius: 30, built: true },
  { id: 'wall-street', name: 'Wall Street and the NYSE', radius: 45 },
  { id: 'rwa', name: 'RWA tokenization', radius: 32 },
  { id: 'helix', name: 'Helix', radius: 32 },
  { id: 'premier-ninja', name: 'Premier Ninja', radius: 30 },
  { id: 'quants', name: 'Quants', radius: 30 },
  { id: 'cult-of-anons', name: 'Cult of Anons', radius: 30 },
  { id: 'nonja', name: 'Nonja', radius: 26 },
  { id: 'kira', name: 'Kira', radius: 26 },
  { id: 'ninja', name: 'Ninja meme', radius: 26 },
  { id: 'quantum-security', name: 'Quantum security', radius: 32 },
  { id: 'reserve-1', name: 'Reserved', radius: 30 },
  { id: 'reserve-2', name: 'Reserved', radius: 30 },
  { id: 'reserve-3', name: 'Reserved', radius: 30 },
  { id: 'reserve-4', name: 'Reserved', radius: 30 },
];

// Spread the sites by letting them push each other apart. Deterministic, so the
// map is the same for everyone. The grove stays put, a short run from the start.
function layout() {
  const n = PLAN.length;
  const dirs = PLAN.map((_, i) => {
    const y = 1 - ((i + 0.5) / n) * 2, a = i * 2.39996, s = Math.sqrt(1 - y * y);
    return new THREE.Vector3(s * Math.cos(a), y, s * Math.sin(a));
  });
  dirs[0] = walk(SPAWN, anyTangent(SPAWN), 62);
  const push = new THREE.Vector3(), d = new THREE.Vector3();
  for (let step = 0; step < 600; step++) {
    for (let i = 1; i < n; i++) {
      push.set(0, 0, 0);
      for (let j = 0; j < n; j++) {
        if (i === j) continue;
        d.copy(dirs[i]).sub(dirs[j]);
        const size = (PLAN[i].radius + PLAN[j].radius) / 60;
        push.addScaledVector(d.normalize(), size ** 4 / Math.max(0.05, dirs[i].distanceTo(dirs[j])) ** 5);
      }
      dirs[i].addScaledVector(push, 0.004 * (1 - step / 600)).normalize();
    }
  }
  return dirs;
}

const dirs = layout();
export const LOCATIONS = PLAN.map((p, i) => ({ ...p, dir: dirs[i] }));
export const location = (id) => LOCATIONS.find((l) => l.id === id);

// Smallest stretch of open graveyard between two neighbouring sites, in metres.
export function smallestGap() {
  let gap = Infinity;
  for (const a of LOCATIONS) for (const b of LOCATIONS) if (a !== b) gap = Math.min(gap, a.dir.angleTo(b.dir) * R - a.radius - b.radius);
  return gap;
}
