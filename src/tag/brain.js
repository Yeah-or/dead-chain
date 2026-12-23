// What Benny does with the map. Hunting, he heads for where Pip is going to
// be, and when Pip is somewhere he cannot follow (mid-slide) he goes and
// stands where Pip will have to come out. Hunted, he works out everywhere he
// can get to before Pip can and picks the place that keeps Pip longest away,
// and if Pip is nowhere near he stops and waits for him.
// The same brain drives a stand-in Pip in the tests, on Pip's own map.
import { GRAVITY, STEP, blocked } from './body.js';
import { WALK, CLIMB, HOP, LEAP, edge, nodeAt, price, remoteness, route, travel } from './nav.js';

// How much being in the middle of things, with ways to go, is worth to the hunted, in seconds of start
const ROOM = 3;
// How far ahead of the hunter he has to be all the way there, in seconds, and how much better another place has to be before he changes his mind
const MARGIN = 0.3, STICK = 2.5;

export function createBrain(mine, theirs, solids, { sharp = 1 } = {}) {
  const kind = mine.kind, N = mine.nodes;
  if (N[0].far === undefined) remoteness(mine);
  // The same square on the other one's map, where there is one
  const twin = N.map((n) => { const at = theirs.cells[n.j * theirs.W + n.i].find((id) => Math.abs(theirs.nodes[id].y - n.y) <= 0.3); return at === undefined ? -1 : at; });
  const mt = new Float32Array(N.length), mp = new Int32Array(N.length);
  const tt = new Float32Array(theirs.nodes.length), tp = new Int32Array(theirs.nodes.length);
  const banned = new Map(); // ways that did not work, until when
  const cmd = { x: 0, z: 0, jump: false, slide: false };
  let clock = 0, think = 0, path = null, at = 0, goal = -1, last = { x: 0, z: 0, t: 0 }, idle = false, ambush = false, air = -1, leapt = -1, runup = 0;
  const level = (x, y, z) => { const id = nodeAt(mine, x, y, z), n = N[id]; return n && Math.abs(n.y - y) <= STEP && Math.abs(n.x - x) <= 0.71 && Math.abs(n.z - z) <= 0.71; };
  // A straight run from where he is, with floor under all of it and nothing in it
  const open = (me, x, z) => {
    const d = Math.hypot(x - me.x, z - me.z), n = Math.ceil(d / 0.4);
    for (let i = 1; i <= n; i++) { const t = i / n, px = me.x + (x - me.x) * t, pz = me.z + (z - me.z) * t; if (blocked(solids, px, me.y, pz, kind.r, kind.h) || !level(px, me.y, pz)) return false; }
    return true;
  };
  const key = (a, b) => a * 65536 + b;
  const forbid = (a, b) => { banned.set(key(a, b), clock + 5); const e = edge(mine, a, b); if (e && !e.was) { e.was = e.cost; price(mine, e, e.cost + 30); } };
  const forgive = () => { for (const [k, until] of banned) if (until < clock) { banned.delete(k); const e = edge(mine, k >> 16, k & 65535); if (e?.was) { price(mine, e, e.was); e.was = 0; } } };

  function hunt(me, foe, here) {
    const d = Math.hypot(foe.x - me.x, foe.z - me.z), lead = Math.min(0.55, d / (2 * kind.speed)) * sharp;
    let px = foe.x + foe.vx * lead, pz = foe.z + foe.vz * lead;
    if (blocked(solids, px, foe.y, pz, 0.2, 0.5)) { px = foe.x; pz = foe.z; }
    let to = nodeAt(mine, px, foe.y, pz), n = N[to];
    ambush = !n || Math.hypot(n.x - px, n.z - pz) > 1.2 || Math.abs(n.y - foe.y) > 1.1;
    travel(mine, here, null, mt, mp, null, ambush ? -1 : to);
    if (ambush) {
      // He is somewhere this body cannot go. Where does he get out soonest?
      travel(theirs, nodeAt(theirs, foe.x, foe.y, foe.z), null, tt, tp);
      let best = Infinity;
      for (const m of N) { const w = twin[m.id]; if (w < 0 || !isFinite(mt[m.id])) continue; const s = tt[w] + 0.3 * mt[m.id]; if (s < best) { best = s; to = m.id; } }
    }
    goal = to; path = route(mp, here, to); at = 0;
  }

  function flee(me, foe, here) {
    travel(theirs, nodeAt(theirs, foe.x, foe.y, foe.z), null, tt, tp);
    const his = (id) => { const w = twin[id]; return w < 0 ? 0 : tt[w]; };
    const near = (n) => { const d = Math.hypot(n.x - foe.x, n.z - foe.z) + Math.abs(n.y - foe.y); return d < 5 ? (5 - d) * 0.3 : 0; };
    // Only the ways he can be first along, every step of them; and going near him costs
    travel(mine, here, near, mt, mp, (n, t) => his(n.id) < t * 1.03 + MARGIN);
    const worth = (id) => { const t = his(id); return 0.35 * Math.min(t, 8) + Math.min(t - mt[id], 6) - 0.05 * mt[id] - N[id].far * ROOM; };
    let best = -Infinity, to = -1;
    for (const m of N) { if (m.id === here || !isFinite(mt[m.id])) continue; const s = worth(m.id); if (s > best) { best = s; to = m.id; } }
    if (to < 0) { // nowhere he is sure of: the place he loses least on
      travel(mine, here, near, mt, mp);
      for (const m of N) { if (m.id === here || !isFinite(mt[m.id]) || mt[m.id] > 2.5) continue; const s = his(m.id) - mt[m.id] - m.far; if (s > best) { best = s; to = m.id; } }
      goal = to < 0 ? here : to; path = route(mp, here, goal); at = 0; idle = false; return;
    }
    // No dithering between two good places: he keeps to the one he chose while it is still a good one
    if (goal >= 0 && goal !== here && isFinite(mt[goal]) && worth(goal) > best - STICK) to = goal;
    idle = his(here) > 4.2 && Math.hypot(foe.x - me.x, foe.z - me.z) > 9;
    goal = to; path = route(mp, here, to); at = 0;
  }

  return {
    get idle() { return idle; }, get ambush() { return ambush; }, get path() { return path; }, get goal() { return goal; },
    reset() { path = null; goal = -1; think = 0; idle = ambush = false; air = leapt = -1; runup = 0; banned.clear(); for (const n of N) for (const e of n.out) if (e.was) { price(mine, e, e.was); e.was = 0; } last = { x: 0, z: 0, t: clock }; },
    // role: 'hunt' or 'flee'. Returns which way to push, and whether to jump.
    think(me, foe, role, dt) {
      clock += dt; think -= dt;
      cmd.x = cmd.z = 0; cmd.jump = cmd.slide = false;
      if (me.climb) return cmd;
      const here = nodeAt(mine, me.x, me.y, me.z);
      if (here < 0) return cmd;
      if (!me.grounded && air >= 0) {
        // Brake for the landing instead of sprinting past a narrow catwalk.
        // If this is a pull-up the ledge is above the apex: keep reaching.
        const n = N[air], disc = me.vy * me.vy + 2 * GRAVITY * (me.y - n.y);
        const t = disc < 0 ? 0 : (me.vy + Math.sqrt(disc)) / GRAVITY;
        if (t > dt) {
          const run = Math.max(t * kind.speed * me.pace, Math.hypot(n.x - me.x, n.z - me.z));
          cmd.x = (n.x - me.x) / run; cmd.z = (n.z - me.z) / run;
        } else steer(me, n.x, n.z);
        return cmd;
      }
      if (me.grounded) air = -1;
      forgive();
      // Not getting anywhere: give up on this way and find another
      if (clock - last.t > 0.55) {
        if (path && at + 1 < path.length && !idle && Math.hypot(me.x - last.x, me.z - last.z) < 0.3) { forbid(path[at], path[at + 1]); think = 0; cmd.jump = me.grounded; }
        last = { x: me.x, z: me.z, t: clock };
      }
      let on = path ? path.indexOf(here, at) : -1;
      if (on > at + 4) on = -1;
      if (think <= 0 || on < 0 || on >= path.length - 1) {
        if (me.grounded || !path) { if (role === 'hunt') { idle = false; hunt(me, foe, here); } else flee(me, foe, here); think = role === 'hunt' ? 0.16 : 0.24; on = 0; }
      }
      if (on >= 0) at = on;
      if (role === 'flee' && idle) return cmd;
      // Close enough to see him and nothing between: straight at him
      if (role === 'hunt' && !ambush && Math.abs(foe.y - me.y) < 0.6 && me.grounded) {
        const d = Math.hypot(foe.x - me.x, foe.z - me.z), lead = Math.min(0.3, d / (2 * kind.speed)) * sharp;
        const px = foe.x + foe.vx * lead, pz = foe.z + foe.vz * lead;
        if (d < 5 && open(me, px, pz)) { steer(me, px, pz); return cmd; }
        if (d < 5 && open(me, foe.x, foe.z)) { steer(me, foe.x, foe.z); return cmd; }
      }
      if (!path || at + 1 >= path.length) { if (role === 'hunt') steer(me, foe.x, foe.z); return cmd; }
      const a = N[path[at]], b = N[path[at + 1]], e = edge(mine, a.id, b.id);
      if (!e) { think = 0; return cmd; }
      if (e.type !== LEAP) { leapt = -1; runup = 0; }
      if (e.type === WALK) {
        // Cut the corners of the grid where there is a clear run
        let j = at + 1;
        while (j + 1 < path.length && j < at + 6) { const n = N[path[j + 1]], f = edge(mine, path[j], path[j + 1]); if (!f || f.type !== WALK || Math.abs(n.y - me.y) > STEP || !open(me, n.x, n.z)) break; j++; }
        const end = N[path[j]], next = N[path[j + 1]];
        steer(me, end.x, end.z);
        // Jump *before* an overhang: waiting until he touches its edge
        // sends him running under the deck and back out in a loop.
        if (me.grounded && next && edge(mine, end.id, next.id)?.type === HOP) {
          const dx = next.x - end.x, dz = next.z - end.z;
          const along = (end.x - me.x) * dx + (end.z - me.z) * dz;
          const approach = me.vx * dx + me.vz * dz;
          if (along > 0 && along < approach * 0.2 && Math.abs((end.x - me.x) * dz - (end.z - me.z) * dx) < 0.6
            && !blocked(solids, me.x, me.y, me.z, kind.r, kind.h + next.y - me.y)) {
            steer(me, next.x, next.z); cmd.jump = true; air = next.id;
          }
        }
      } else if (e.type === LEAP) {
        const len = Math.hypot(b.x - a.x, b.z - a.z), dx = (b.x - a.x) / len, dz = (b.z - a.z) / len;
        const along = (me.x - a.x) * dx + (me.z - a.z) * dz, off = (me.x - a.x) * dz - (me.z - a.z) * dx, pace = me.vx * dx + me.vz * dz;
        // A long one from a standing start: back off a couple of paces first, once
        if (len > 2.6 && pace < kind.speed * 0.6 && along > -0.6 && leapt !== a.id && me.grounded && level(a.x - dx * 1.5, a.y, a.z - dz * 1.5)) { leapt = a.id; runup = 0.36; }
        if (runup > 0) { runup -= dt; steer(me, a.x - dx * 2, a.z - dz * 2); return cmd; }
        // Run straight at it, drifting on to the line, and go from the edge
        const drift = Math.max(-0.5, Math.min(0.5, off * 0.9));
        const flight = (kind.jump + Math.sqrt(Math.max(0, kind.jump ** 2 - 2 * GRAVITY * (b.y - a.y)))) / GRAVITY;
        const push = Math.min(1, len / (flight * kind.speed * me.pace));
        cmd.x = dx * push - dz * drift; cmd.z = dz * push + dx * drift;
        if (me.grounded && along > 0.12) { cmd.jump = true; air = b.id; }
      } else {
        steer(me, b.x, b.z);
        // Up against it: jump, which is a pull up where the ledge is in reach
        if ((e.type === HOP || e.type === CLIMB) && me.grounded && Math.max(Math.abs(b.x - me.x), Math.abs(b.z - me.z)) < 0.5 + kind.r + 0.12) { cmd.jump = true; air = b.id; }
      }
      return cmd;
    },
  };
  function steer(me, x, z) { const dx = x - me.x, dz = z - me.z, d = Math.hypot(dx, dz); if (d > 0.05) { cmd.x = dx / d; cmd.z = dz / d; } }
}
