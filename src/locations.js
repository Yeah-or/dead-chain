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
    if (far < 80 || far > 87) continue;
    const free = Math.min(...LOCATIONS.map((l) => d.angleTo(l.dir) * R - l.radius));
    if (free > room) { room = free; best = d; }
  }
  LOCATIONS.push({ id: 'lounge', name: 'Inj Lounge', radius, built: true, dir: best });
}
export const location = (id) => LOCATIONS.find((l) => l.id === id);
for (const l of LOCATIONS) if (l.built && l.id !== 'sprout') flattenGround(l.dir, l.radius);
flattenGround(location('sprout').dir, 6, 3); // ceremonial clearing

// Small yards for climbing, on level ground of their own: one not far from where Pip starts,
// the rest in the widest stretches of graveyard between the places
const PARK_CLEARANCE = 13; // collision lookup reaches 6 m past each site's footprint
// Keep the whole 13-cell square clear, including its outer steps. Reserve
// the closest maze before fitting the smaller yards into the gaps.
function mazeSite(index, parks, near, far) {
  const cells = 13, halfSide = cells * 2.1 + 2, radius = Math.ceil(Math.SQRT2 * halfSide);
  const taken = LOCATIONS.concat(parks), n = 4000;
  let best = null, room = radius + PARK_CLEARANCE;
  for (let i = 0; i < n; i++) {
    const y = 1 - ((i + 0.5) / n) * 2, a = i * 2.39996, s = Math.sqrt(1 - y * y);
    const d = new THREE.Vector3(s * Math.cos(a), y, s * Math.sin(a)), away = d.angleTo(SPAWN) * R;
    if (away < near || away > far) continue;
    const free = Math.min(...taken.map(l => d.angleTo(l.dir) * R - l.radius));
    if (free > room) { room = free; best = d; }
  }
  if (!best) throw new Error('No free site for the full labyrinth');
  return { id: 'park-maze' + index, name: 'The Labyrinth', kind: 6, dir: best, radius, halfSide, cells };
}
const firstMaze = mazeSite(7, [], 68, 115);
export const PARKS = (() => {
  const built = LOCATIONS.filter((l) => l.built), out = [], NAMES = ['Candle Climb', 'The Ledger', 'The Crypt', 'Fallen Gates', 'The Mast', 'Dead Freight'], KIND = [0, 3, 4, 5, 1, 2], RADIUS = 12, MOST = 10, APART = 46; // half as wide again as they were, and nearly twice as many
  const taken = LOCATIONS.concat(firstMaze);
  const fits = (d) => d.angleTo(SPAWN) * R > 34 && taken.every((l) => d.angleTo(l.dir) * R > l.radius + RADIUS + PARK_CLEARANCE) && out.every((p) => d.angleTo(p.dir) * R > APART);
  const add = (d) => { if (out.length < MOST && fits(d)) out.push({ id: 'park' + out.length, name: NAMES[out.length % 6], kind: KIND[out.length % 6], dir: d, radius: RADIUS }); };
  for (let i = 0; i < 12 && !out.length; i++) add(walk(SPAWN, anyTangent(SPAWN).applyAxisAngle(SPAWN, 2.2 + i * 0.52), 40));
  const pairs = [];
  for (const a of built) for (const b of built) if (a.id < b.id) { const far = a.dir.angleTo(b.dir) * R, gap = far - a.radius - b.radius; if (gap > 2 * (RADIUS + PARK_CLEARANCE) && gap < 130) pairs.push({ a, b, gap, near: Math.min(a.dir.angleTo(SPAWN), b.dir.angleTo(SPAWN)) }); }
  pairs.sort((p, q) => p.near - q.near || p.gap - q.gap);
  for (const { a, b, gap } of pairs) add(walk(a.dir, flatten(b.dir.clone(), a.dir), a.radius + gap / 2));
  return out;
})();
PARKS.push(firstMaze);
for (let i = 0; i < 3; i++) PARKS.push(mazeSite(PARKS.length, PARKS, 120, Math.PI * R));
for (const p of PARKS) flattenGround(p.dir, p.radius, 9);

// A short course at each end of the busiest routes. Their footprints are
// reserved before the forest is scattered so the landings always stay clear.
export const TRAILS = (() => {
  const venues = LOCATIONS.filter(l => l.built);
  const reserved = LOCATIONS.concat(PARKS), trails = [];
  const yardRadius = 13;
  const size = kind => kind === 'flyover' || kind === 'switchback' ? yardRadius : 8;
  const start = { id: 'start', dir: SPAWN, radius: 6 };
  const kinds = ['qunt', 'wardrobe', 'inj', 'nonja', 'quants', 'washout', 'flyover', 'switchback'];
  const ordered = site => venues.filter(p => p !== site).sort((a, b) => site.dir.dot(b.dir) - site.dir.dot(a.dir));
  const place = (source, target, dir, kind) => {
    const radius = size(kind);
    if (dir.angleTo(SPAWN) * R < (radius === yardRadius ? 64 : 26)) return false;
    if (reserved.some(p => p.dir.angleTo(dir) * R < p.radius + radius + PARK_CLEARANCE)) return false;
    const site = { dir, radius, kind, name: '', id: 'park-trail-' + trails.length,
      from: source.id, to: target.id, forward: flatten(source.dir.clone(), dir) };
    reserved.push(site); trails.push(site);
    flattenGround(dir, radius, 6, kind === 'washout' ? 1.48 : 0);
    return true;
  };
  function departure(source, kind, shift = 0) {
    const near = ordered(source).slice(0, 5);
    // Try the direct line first, then slide around the edge of the venue.
    for (const offset of [0, .16, -.16, .36, -.36, .64, -.64, 1, -1]) {
      for (let i = 0; i < near.length; i++) {
        const to = near[(i + shift) % near.length];
        const axis = flatten(to.dir.clone(), source.dir).applyAxisAngle(source.dir, offset);
        for (const inset of [14, 19, 24]) {
          if (place(source, to, walk(source.dir, axis, source.radius + size(kind) + inset), kind)) return;
        }
      }
    }
  }
  departure(start, 'qunt');

  for (let i = 0; i < venues.length; i++) departure(venues[i], venues[i].id === 'lounge' ? 'wardrobe' : kinds[(i + 2) % kinds.length]);
  for (let i = 0; i < venues.length; i++) departure(venues[i], kinds[(i + 5) % kinds.length], 1);
  // Break up the longest uninterrupted sections between neighbours.
  const pairs = new Set();
  for (const a of venues) for (const b of ordered(a).slice(0, 3)) {
    const pair = [a.id, b.id].sort().join('/');
    if (pairs.has(pair)) continue;
    pairs.add(pair);
    const gap = a.dir.angleTo(b.dir) * R - a.radius - b.radius;
    if (gap < 72) continue;
    const dir = walk(a.dir, flatten(b.dir.clone(), a.dir), a.radius + gap / 2);
    place(a, b, dir, kinds[trails.length % kinds.length]);
  }
  // Fill unused routes, serving the least connected venues first. Try
  // straight ahead, then shift sideways by less than a yard's radius.
  const yards = trails.filter(t => t.radius === yardRadius);
  const links = id => yards.filter(t => t.from === id || t.to === id).length;
  const paths = [];
  for (const a of venues) for (const b of venues) {
    if (a.id >= b.id) continue;
    const gap = a.dir.angleTo(b.dir) * R - a.radius - b.radius;
    if (gap < 55 || gap > 215) continue;
    if (yards.some(t => (t.from === a.id && t.to === b.id) || (t.to === a.id && t.from === b.id))) continue;
    paths.push({ a, b, gap });
  }
  paths.sort((a, b) => a.gap - b.gap);
  function fill({ a, b, gap }) {
    const heading = flatten(b.dir.clone(), a.dir);
    const right = new THREE.Vector3().crossVectors(heading, a.dir);
    const kind = yards.length % 2 ? 'switchback' : 'flyover';
    for (const offset of [0, 6, -6, 12, -12]) {
      for (const ratio of [.5, .4, .6, .3, .7, .2, .8]) {
        const dir = walk(a.dir, heading, a.radius + gap * ratio);
        if (place(a, b, walk(dir, right, offset), kind)) {
          yards.push(trails.at(-1));
          return;
        }
      }
    }
  }
  for (const target of [1, 2, 3]) for (const path of paths) {
    if (path.tried || (links(path.a.id) >= target && links(path.b.id) >= target)) continue;
    path.tried = true;
    fill(path);
  }
  return trails;
})();
