// Game time only. Pausing, a background tab, or a large block must not accrue
// a debt of monsters to be paid on the next frame.
export const MAX_ACTIVE = 20;
// A proof changes the size of the pack, irrespective of frame rate or how
// many orders arrive in a block. The last slot is unlocked by the seed.
export function packLimit(proofs) {
  return proofs < 1 ? 3 : proofs < 3 ? 5 : proofs < 6 ? 8 :
    proofs < 9 ? 12 : proofs < 11 ? 15 : proofs < 12 ? 17 : MAX_ACTIVE;
}
const RECENT = 10, WAVE = 16;
export function createPacing() {
  const orders = [], scripted = [];
  let now, next, nextPair, giantAt, opening, rest, shield, seed, intro, fresh;
  function reset({ retry = false, revive = false } = {}) {
    now = nextPair = rest = 0;
    shield = revive ? 4 : 0;
    fresh = !revive;
    intro = false;
    opening = next = retry ? 5 : 2.5;
    giantAt = retry ? 13 : 9;
    seed = null;
    orders.length = scripted.length = 0;
  }
  reset();
  function relief(seconds = 4) {
    next = Math.max(next, now + seconds);
    rest = Math.max(rest, now + seconds);
    giantAt = Math.max(giantAt, next + 2);
    orders.length = 0;
  }
  return {
    reset, relief,
    get intro() { return intro; },
    get protected() { return now < shield; },
    rescue() { shield = now + 1.5; relief(4); },
    get recovery() { return Math.min(1, Math.max(0, (rest - now) / 1.4)); },
    offer(order) {
      // Explicit seed orders have a single short-lived slot. Location events
      // have a separate lane so the bell, guards and Santa do not wait for
      // the chain, and the chain cannot bury their orders in a busy block.
      if (order.seed) { seed = { order, until: now + 1 }; return; }
      if (order.note) {
        if (scripted.length < WAVE) scripted.push({ order, until: now + 2.5 });
        return;
      }
      if (orders.length === RECENT) orders.shift();
      orders.push({ order, until: now + 9 });
    },
    cancelWave(at) {
      // A bell can be struck before the last pair has broken the surface.
      for (let i = scripted.length - 1; i >= 0; --i) {
        if (scripted[i].order.tight === at) scripted.splice(i, 1);
      }
    },
    advance(dt, level, pool, safe, spawn) {
      now += dt;
      // Paid continuations keep their existing four seconds. A checkpoint
      // with proofs already banked resumes at the corresponding difficulty.
      intro = fresh && !level && now < 10;
      if (seed && seed.until < now) seed = null;
      if (seed) {
        if (spawn(seed.order)) seed = null;
        next = Math.max(next, now + 2);
        return;
      }
      while (scripted.length && scripted[0].until < now) scripted.shift();
      if (scripted.length) {
        if (now < nextPair) return;
        nextPair = now + 0.13; next = Math.max(next, now + 3);
        for (let n = 0; n < 2 && scripted.length; n++) {
          // The major threat is telegraphed immediately, as before.
          let best = 0;
          for (let i = 1; i < scripted.length; i++) if (scripted[i].order.usd > scripted[best].order.usd) best = i;
          if (!spawn(scripted[best].order)) break;
          scripted.splice(best, 1);
        }
        return;
      }
      if (now < next || !orders.length || safe) return;
      while (orders.length && orders[0].until < now) orders.shift();
      if (!orders.length) return;
      let count = 0, close = 0, giants = 0, heavy = 0;
      for (const e of pool) {
        if (e.mode === 'off') continue;
        count++;
        if (e.away < 10) close++;
        if (e.order.usd >= 300) heavy++;
        if (e.order.usd >= 1000) giants++;
      }
      // Spawn can rotate an unseen runner at the limit. Check again soon
      // when the pack is close to Pip or there is no safe entry point.
      next = now + 0.25;
      const cap = packLimit(level);
      if (count > cap || close >= 3 + Math.floor(level / 5)) return;
      for (let i = 0; i < orders.length; i++) {
        const order = orders[i].order;
        if (order.usd >= 300 && (intro || now < opening + 2 || heavy >= 2 + Math.floor(level / 5))) continue;
        if (order.usd >= 1000 && (now < giantAt || giants >= (level < 6 ? 1 : 2))) continue;
        if (!spawn(order, count === cap)) return;
        orders.splice(i, 1);
        next = now + 3.1 - 0.09 * level + (count >= 5 ? 0.4 : 0);
        if (order.usd >= 1000) giantAt = now + 17 - level * 0.45;
        return;
      }
    },
  };
}
