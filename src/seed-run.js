// The last stretch to the standing stones. The closer Pip gets, the more
// often something climbs out beside the path. Every point is on the sphere.
import { Vector3 } from 'three';
import { R, flatten, walk } from './sphere.js';

export const APPROACH = 132;
const CLEARING = 10; // stop digging before the 4.6 m finale trigger
const ROOM = 1.3; // world.solids is indexed with this much padding
const gap2 = metres => (metres / R) ** 2;

export function createSeedRun(world, pool) {
  const towards = new Vector3(), across = new Vector3(), direction = new Vector3(), out = new Vector3();
  let wait = 0, serial = 0, active = false;
  function reset(retry = false) {
    active = false; serial = 0; wait = retry ? 1.25 : 0;
  }
  function clear(dir, heart, width) {
    if (dir.distanceToSquared(heart) < gap2(CLEARING + width)) return false;
    if (!world.places.open(dir, width)) return false;
    for (const wall of world.solids.near(dir)) {
      if (wall.dir.distanceToSquared(dir) < gap2(wall.r + width)) return false;
    }
    for (const e of pool) {
      if (e.mode === 'off') continue;
      if (e.exit.distanceToSquared(dir) < gap2(2.6 + width + .4 * e.size) ||
          e.up.distanceToSquared(dir) < gap2(width + .55 * e.size)) return false;
    }
    return true;
  }
  function pick(pip, heart, distance, pressure, width) {
    const { up, heading } = pip;
    flatten(towards.copy(heart), up);
    across.crossVectors(up, towards);
    // Move the point along the flanks if a tree or a wall occupies it.
    // Keep a clear corridor both toward the heart and along Pip's actual
    // motion, even when he is taking a detour around one of the old trees.
    for (let i = 0; i < 24; ++i) {
      const side = (serial + (i >= 12 ? 1 : 0)) % 2 ? 1 : -1;
      const lateral = side * (7 + width + Math.random() * (i < 6 ? 5 : 11));
      // Even the quickest dig takes at least 1.38 s. A runner holding
      // his line at 10.5 m/s can pass the exit before the chase starts.
      const ahead = i % 6 === 5 ? -8 - Math.random() * 6 :
        Math.min(distance - 7, 11 + pressure * 1.5 + Math.random() * 3 - (i % 3) * 1.5);
      const length = Math.hypot(lateral, ahead);
      if (length < 11 + width) continue;
      direction.copy(towards).multiplyScalar(ahead).addScaledVector(across, lateral);
      const along = direction.dot(heading);
      if (along > 0 && length * length - along * along < (5 + width) ** 2) continue;
      walk(up, direction.multiplyScalar(1 / length), length, out);
      if (clear(out, heart, width)) return out;
    }
    // No unsafe fallback behind a wall or directly on his route.
    return null;
  }
  function offer(last, pressure, giants) {
    let real = null;
    if (last?.length) {
      const start = Math.floor(Math.random() * last.length);
      for (let i = 0; i < last.length; i++) {
        const candidate = last[(start + i) % last.length];
        if (!Number.isFinite(candidate.usd) || candidate.usd <= 0) continue;
        real = candidate;
        if (giants < 2 || real.usd < 1000) break;
      }
    }
    const order = real ? { ...real, at: Date.now(), again: true } :
      { sample: true, ticker: 'INJ', side: Math.random() < .5 ? 'buy' : 'sell',
        usd: 14 * 10 ** (Math.random() * (.9 + .9 * pressure)) };
    order.note = 'It came up for the seed.';
    order.seed = true;
    return order;
  }
  return {
    reset,
    get active() { return active; },
    step(dt, pip, heart, last, protectedNow, spawn) {
      if (!heart) { if (active) reset(); return false; }
      const distance = pip.up.angleTo(heart) * R;
      active = distance <= APPROACH;
      wait = Math.max(0, wait - dt);
      if (!active) return false;
      if (distance <= CLEARING || pip.safe || protectedNow || wait > 0) return true;
      const progress = Math.min(1, (APPROACH - distance) / (APPROACH - 18));
      const target = Math.min(pool.length, 9 + Math.floor((pool.length - 9) * progress));
      let count = 0, giants = 0;
      for (const e of pool) {
        if (e.mode === 'off') continue;
        count++;
        if (e.size >= 3) giants++;
      }
      wait = .16;
      if (count >= target) return true;
      const order = offer(last, progress, giants);
      const width = order.usd < 50 ? 1 : ROOM;
      const entry = pick(pip, heart, distance, progress, width);
      if (!entry || !spawn(order, false, entry, giants >= 2)) return true;
      serial++;
      // Only one new dig per simulation step. Never pay back missed arrivals
      // after a pause, a rescue, a full pool or a blocked flank.
      wait = .22 + 1.04 * (1 - progress) ** 2;
      return true;
    },
  };
}
