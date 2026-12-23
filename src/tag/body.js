// How anybody moves in the playroom: run, jump, pull up on to a ledge, slide,
// bounce off a pump pad. Pip and Benny are the same kind of body with
// different numbers, so whatever one can do the other can be seen to do.
// Bodies are upright boxes, the hall is boxes, and nothing here knows about
// pictures: the same code runs the game and the tests.
import { HALL } from './level.js';

export const GRAVITY = 27, STEP = 0.55;

// Pip: small, springy, quick over a ledge and able to slide under a rail.
// Benny stays upright. A longer reach up a wall, a slower climb, no sliding.
export const PIP = { r: 0.38, h: 0.95, low: 0.5, speed: 9.4, jump: 10.6, reach: 1.25, climb: [0.2, 0.1], slides: true, grip: 62, air: 20, leaps: 1, rush: 0.24 };
export const BENNY = { r: 0.45, h: 2, speed: 9.4, jump: 8.6, reach: 2.3, climb: [0.3, 0.17], slides: false, grip: 55, air: 16, leaps: 0, rush: 0 };
// Pip's flow, from 0 to 1: every obstacle taken without stopping adds to it and it runs out by itself, so he is only faster than Benny while he keeps at it
export const FLOW = { jump: 0.24, climb: 0.16, under: 0.34, pad: 0.22, flip: 0.1, drain: 0.17 };

export const apex = (kind) => kind.jump * kind.jump / (2 * GRAVITY);
export const climbTime = (kind, rise) => kind.climb[0] + kind.climb[1] * rise;

export function createBody(kind, at) {
  return { kind, x: at.x, y: at.y || 0, z: at.z, vx: 0, vy: 0, vz: 0, grounded: true, coyote: 0, want: 0, slide: 0, cool: 0, low: false, climb: null, pace: 1, fell: 0, flow: 0, leaps: 0, from: 0, over: 0, under: false };
}

// Is a body of this size, feet at y, inside anything?
export function blocked(solids, x, y, z, r, h) {
  if (x - r < HALL.x0 || x + r > HALL.x1 || z - r < HALL.z0 || z + r > HALL.z1 || y < -1e-4) return true;
  for (let i = 0; i < solids.length; i++) {
    const s = solids[i];
    if (x + r > s.x0 + 1e-4 && x - r < s.x1 - 1e-4 && z + r > s.z0 + 1e-4 && z - r < s.z1 - 1e-4 && y + h > s.y0 + 1e-4 && y < s.y1 - 1e-4) return true;
  }
  return false;
}
// The top of whatever stops a body moving to (x, z) at height y; -1 if it is too tall to see over
function ledge(solids, x, y, z, r, h, most) {
  let top = -1;
  for (let i = 0; i < solids.length; i++) {
    const s = solids[i];
    if (x + r > s.x0 + 1e-4 && x - r < s.x1 - 1e-4 && z + r > s.z0 + 1e-4 && z - r < s.z1 - 1e-4 && y + h > s.y0 + 1e-4 && y < s.y1 - 1e-4) {
      if (s.y1 - y > most + 1e-4) return -1;
      top = Math.max(top, s.y1);
    }
  }
  return top;
}
// What is under his feet: the highest top not above them
export function support(solids, x, y, z, r) {
  let top = 0, on = null;
  for (let i = 0; i < solids.length; i++) {
    const s = solids[i];
    if (s.y1 <= y + 1e-3 && s.y1 > top && x + r > s.x0 + 1e-4 && x - r < s.x1 - 1e-4 && z + r > s.z0 + 1e-4 && z - r < s.z1 - 1e-4) { top = s.y1; on = s; }
  }
  return { top, on };
}

// A slide can expire halfway under a rail. Carry the last bit of momentum
// across its short axis until Pip can stand, including a sideways entry
// against a wall. Normal collisions and gravity still apply.
function clearSlide(b, solids) {
  const { r, h, speed } = b.kind;
  for (const s of solids) {
    if (b.x + r <= s.x0 + 1e-4 || b.x - r >= s.x1 - 1e-4 || b.z + r <= s.z0 + 1e-4 || b.z - r >= s.z1 - 1e-4 || b.y + h <= s.y0 + 1e-4 || b.y >= s.y1 - 1e-4) continue;
    const across = s.x1 - s.x0 < s.z1 - s.z0;
    const v = across ? b.vx : b.vz;
    const near = across ? b.x * 2 < s.x0 + s.x1 : b.z * 2 < s.z0 + s.z1;
    const out = (Math.abs(v) > 0.5 ? Math.sign(v) : near ? -1 : 1) * Math.max(Math.abs(v), speed * 0.55);
    if (across) b.vx = out; else b.vz = out;
    return true;
  }
  return false;
}

const said = [];
// One small step. cmd: { x, z } which way to go (length up to 1), jump, slide.
// Returns what happened, for the sounds: 'jump', 'land', 'climb', 'pad', 'slide'.
export function stepBody(b, cmd, solids, dt) {
  const k = b.kind;
  said.length = 0;
  if (b.climb) { // hauling himself on to a ledge: up first, then over
    const c = b.climb; c.t += dt / c.time;
    const t = Math.min(1, c.t), up = Math.min(1, t / 0.62), over = Math.max(0, (t - 0.45) / 0.55);
    b.y = c.y0 + (c.y1 - c.y0) * (1 - (1 - up) * (1 - up));
    b.x = c.x0 + (c.x1 - c.x0) * over * over * (3 - 2 * over); b.z = c.z0 + (c.z1 - c.z0) * over * over * (3 - 2 * over);
    if (t >= 1) { b.climb = null; b.grounded = true; b.vy = 0; b.vx = c.dx * k.speed * 0.45; b.vz = c.dz * k.speed * 0.45; }
    return said;
  }
  b.flow = Math.max(0, b.flow - FLOW.drain * dt * (b.grounded ? 1 : 0.4));
  b.cool = Math.max(0, b.cool - dt); b.want = Math.max(0, b.want - dt);
  if (cmd.jump) b.want = 0.13;
  let mx = cmd.x, mz = cmd.z; const ml = Math.hypot(mx, mz); if (ml > 1) { mx /= ml; mz /= ml; }
  const speed = Math.hypot(b.vx, b.vz);

  // Sliding: a burst along the way he is going, low enough for the rails
  if (cmd.slide && k.slides && b.grounded && !b.low && b.cool <= 0 && speed > 3) { b.slide = 0.62; b.cool = 0.85; b.under = false; said.push('slide'); const s = k.speed * (1.28 + k.rush * b.flow) / speed; b.vx *= s; b.vz *= s; }
  if (b.slide > 0) {
    if (b.low && !b.under && k.rush && blocked(solids, b.x, b.y, b.z, k.r * 0.5, k.h)) { b.under = true; b.flow = Math.min(1, b.flow + FLOW.under); said.push('under'); } // through a gap at full tilt
    b.slide -= dt; b.low = true;
    const drag = Math.exp(-dt * 0.9); b.vx *= drag; b.vz *= drag; b.vx += mx * 6 * dt; b.vz += mz * 6 * dt;
  } else if (!b.low || !clearSlide(b, solids)) {
    b.low = false;
    const top = k.speed * b.pace * (1 + k.rush * b.flow), a = (b.grounded ? k.grip : k.air) * dt;
    const dx = mx * top - b.vx, dz = mz * top - b.vz, d = Math.hypot(dx, dz);
    if (d <= a) { b.vx = mx * top; b.vz = mz * top; } else { b.vx += dx / d * a; b.vz += dz / d * a; }
  }

  // Jump pressed with his feet on something. Against a ledge he can reach that is a pull up on to it, otherwise a jump
  const spring = b.want > 0 && (b.grounded || b.coyote > 0) && !b.low;

  // Sideways, one axis at a time: over a kerb, up on to a ledge, or stopped
  for (let axis = 0; axis < 2; axis++) {
    const v = axis ? b.vz : b.vx; if (!v) continue;
    const nx = axis ? b.x : b.x + v * dt, nz = axis ? b.z + v * dt : b.z;
    const bh = b.low ? k.low : k.h;
    if (!blocked(solids, nx, b.y, nz, k.r, bh)) { b.x = nx; b.z = nz; continue; }
    const pushing = (axis ? mz : mx) * Math.sign(v) > 0.3;
    const top = ledge(solids, nx, b.y, nz, k.r, bh, k.reach), rise = top - b.y;
    if (top >= 0 && rise <= STEP && b.grounded && !blocked(solids, nx, top, nz, k.r, bh)) { b.x = nx; b.z = nz; b.y = top; continue; }
    // He does not climb whatever he brushes against: only when he has jumped, or asked to
    if (top >= 0 && rise > 0.2 && pushing && (spring || !b.grounded) && !b.low && b.vy > -13 && !blocked(solids, b.x, b.y, b.z, k.r, rise + k.h)) {
      // Room to stand on it, a little way in from the edge?
      const s = Math.sign(v), tx = axis ? b.x : b.x + s * (k.r + 0.42), tz = axis ? b.z + s * (k.r + 0.42) : b.z;
      if (!blocked(solids, tx, top, tz, k.r, k.h)) {
        b.climb = { t: 0, time: climbTime(k, rise), x0: b.x, y0: b.y, z0: b.z, x1: tx, y1: top, z1: tz, dx: axis ? 0 : s, dz: axis ? s : 0 };
        b.vx = b.vy = b.vz = 0; b.grounded = false; b.want = 0; b.slide = 0; b.leaps = k.leaps; b.flow = Math.min(1, b.flow + (k.rush && FLOW.climb)); said.push('climb');
        return said;
      }
    }
    if (axis) b.vz = 0; else b.vx = 0;
  }

  // Once more in the air: a somersault
  if (cmd.jump && !spring && !b.grounded && b.coyote <= 0 && b.leaps > 0 && !b.low) { b.leaps--; b.vy = Math.max(b.vy, k.jump * 0.9); b.want = 0; b.flow = Math.min(1, b.flow + FLOW.flip); said.push('flip'); }
  if (spring) { b.leaps = k.leaps; b.from = b.over = b.y; b.vy = k.jump; b.grounded = false; b.coyote = 0; b.want = 0; b.slide = 0; said.push('jump'); }
  b.coyote = Math.max(0, b.coyote - dt);

  // Up and down
  const bh = b.low ? k.low : k.h;
  if (b.grounded) {
    const under = support(solids, b.x, b.y, b.z, k.r);
    if (under.top < b.y - 1e-3) { b.grounded = false; b.coyote = 0.11; b.vy = 0; }
    else if (under.on?.kind === 'pad') { b.leaps = k.leaps; b.flow = Math.min(1, b.flow + (k.rush && FLOW.pad)); b.vy = under.on.power; b.grounded = false; b.slide = 0; said.push('pad'); }
  }
  if (!b.grounded) {
    b.vy = Math.max(-38, b.vy - GRAVITY * dt);
    const ny = b.y + b.vy * dt;
    if (b.vy > 0) { if (k.rush) b.over = Math.max(b.over, support(solids, b.x, b.y, b.z, k.r).top); if (blocked(solids, b.x, ny, b.z, k.r, bh)) b.vy = 0; else b.y = ny; }
    else {
      const under = support(solids, b.x, b.y, b.z, k.r); b.over = Math.max(b.over, under.top);
      if (ny <= under.top) {
        // A jump counts if there was something in it: another height, or something under him on the way
        if (k.rush && (Math.abs(under.top - b.from) > 0.3 || b.over > Math.max(b.from, under.top) + 0.3)) b.flow = Math.min(1, b.flow + FLOW.jump);
        b.from = b.over = under.top; b.y = under.top; b.fell = -b.vy; b.vy = 0; b.grounded = true; said.push('land');
        if (under.on?.kind === 'pad') { b.leaps = k.leaps; b.flow = Math.min(1, b.flow + (k.rush && FLOW.pad)); b.vy = under.on.power; b.grounded = false; said.length = 0; said.push('pad'); }
      } else b.y = ny;
    }
  }
  return said;
}

// Whether the catcher has hold of the other: close on the ground plan, and their bodies overlap in height
export function touching(a, b, reach = 1.05) {
  const ha = a.low ? a.kind.low : a.kind.h, hb = b.low ? b.kind.low : b.kind.h;
  return Math.hypot(a.x - b.x, a.z - b.z) < reach && a.y < b.y + hb + 0.25 && b.y < a.y + ha + 0.25;
}
