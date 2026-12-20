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
  let wait = 0, serial = 0, active = false, pressure = 0;
  function reset(retry = false) {
    active = false; pressure = 0; serial = 0; wait = retry ? 1.25 : 0;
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
  function pick(pip, heart, distance, width) {
    const { up, heading } = pip;
    flatten(towards.copy(heart), up);
    across.crossVectors(up, towards);
    // Move the point along the flanks if a tree or a wall occupies it.
    // Keep a clear corridor both toward the heart and along Pip's actual
    // motion, even when he is taking a detour around one of the old trees.
    for (let i = 0; i < 24; ++i) {
      const side = (serial + (i >= 12 ? 1 : 0)) % 2 ? 1 : -1;
      // A staggered outside shoulder, then an inside runner who can cut
      // across the path. Pip can see the dig before the runner stands up.
      // Passing the wide ones naturally leaves a pack at his back.
      const wide = serial % 3 === 0;
      // The last few should come from the far side of the trees, too:
      // give them space to run towards the light while Pip races in.
      const far = distance <= 29 && i % 12 < 8;
      const lateral = side * ((far ? CLEARING : 7) + width + Math.random() * (i < 6 ? 3 : 8));
      const lead = (wide ? 10 : 13) + 3.5 * pressure + Math.random() * 4;
      const ahead = far ? distance + 3 + Math.random() * 7 :
        i % 6 === 5 ? -8 - Math.random() * 6 :
        Math.min(distance - 1, lead - (i % 3) * 1.5);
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
  function offer(last, giants) {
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
    get pressure() { return pressure; },
    step(dt, pip, heart, last, protectedNow, spawn, limit = pool.length) {
      if (!heart) { if (active) reset(); return false; }
      const distance = pip.up.angleTo(heart) * R;
      active = distance <= APPROACH;
      pressure = active ? Math.min(1, (APPROACH - distance) / (APPROACH - 32)) : 0;
      wait = Math.max(0, wait - dt);
      if (!active) return false;
      if (distance <= CLEARING || pip.safe || protectedNow || wait > 0) return true;
      // Count nearby pursuers, not the whole map. Otherwise a full pool
      // left behind at the previous landmark makes the grove feel empty.
      const cap = Math.min(limit, pool.length);
      // Leave the final fifth of the wave time to break through the
      // trees across the clearing, rather than filling every slot early.
      const lastRush = Math.max(0, Math.min(1, (29 - distance) / 9));
      const target = Math.ceil(cap * (.3 + .5 * pressure + .2 * lastRush));
      const range = gap2(30 - 14 * pressure);
      let count = 0, near = 0, giants = 0;
      for (const e of pool) {
        if (e.mode === 'off') continue;
        count++;
        if (e.mode !== 'run' || e.up.distanceToSquared(pip.up) <= range) near++;
        if (e.size >= 3) giants++;
      }
      wait = .14;
      if (near >= target || count > cap) return true;
      const order = offer(last, giants);
      const width = order.usd < 50 ? 1 : ROOM;
      const entry = pick(pip, heart, distance, width);
      if (!entry || !spawn(order, count >= target, entry, giants >= 2)) return true;
      serial++;
      // Only one new dig per simulation step. Never pay back missed arrivals
      // after a pause, a rescue, a full pool or a blocked flank.
      wait = .15 + 1.28 * (1 - pressure) ** 2.4;
      return true;
    },
  };
}
