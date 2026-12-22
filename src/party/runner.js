// Pip at the party: the same run, jump, vault and slide as on the big planet,
// over a course that is all blocks, and with nothing on his back he can do
// more: a second press of the same key in the air is a somersault, or, with a
// wall in front of him, a climb to the top of it. Slide in the air and he
// comes straight down. No drawing here either.
import { R } from './course.js';
const RUN = 10.5, JUMP = 10.6, FLIP = 9.8, G = 27, STEP = 0.4, WIDE = 0.3, HANDS = 1.05, SLIDE = 0.65, CLIMB = 3.7;
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z;
const unit = (a) => { const l = Math.hypot(a.x, a.y, a.z) || 1; a.x /= l; a.y /= l; a.z /= l; return a; };
const level = (v, up) => { const k = dot(v, up); v.x -= up.x * k; v.y -= up.y * k; v.z -= up.z * k; return unit(v); };
const ease = (t) => t * t * (3 - 2 * t);

export function createRunner(course) {
  const me = { up: { x: 0, y: 1, z: 0 }, heading: { x: 0, y: 0, z: 1 }, view: { x: 0, y: 0, z: 1 } }, way = { x: 0, y: 0, z: 1 }, to = { x: 0, y: 0, z: 0 };
  const go = (d, metres) => { const a = metres / R, c = Math.cos(a), s = Math.sin(a); to.x = me.up.x * c + d.x * s; to.y = me.up.y * c + d.y * s; to.z = me.up.z * c + d.z * s; return unit(to); };
  const at = (p, tall = me.slide > 0 ? 0.5 : 1) => course.probe(p.x, p.y, p.z, me.alt, STEP, tall, WIDE);
  function reset() {
    Object.assign(me.up, { x: 0, y: 1, z: 0 }); Object.assign(me.heading, { x: 0, y: 0, z: 1 }); Object.assign(me.view, me.heading);
    Object.assign(me, { alt: 0, vy: 0, speed: 0, grounded: true, slide: 0, air: 0, want: 0, turn: 0, hops: 0, fell: 0, leaps: 1, spin: 0, slam: false, climb: null, under: false });
  }
  // A wall within arm's reach, with room to stand on top of it
  function reachUp() {
    for (const m of [0.3, 0.65, 1.05]) {
      let p = go(me.heading, m), on = course.probe(p.x, p.y, p.z, me.alt, STEP, 1, WIDE), top = 0;
      if (!on.wall) continue;
      for (let i = 0; i < 6 && on.wall; i++) { top = Math.max(top, on.wall.top); if (top - me.alt > CLIMB) return false; on = course.probe(p.x, p.y, p.z, top, 0.05, 1, WIDE); }
      if (on.wall) return false;
      p = go(me.heading, m + 0.35); on = course.probe(p.x, p.y, p.z, top, 0.4, 1, 0.1); if (on.wall || on.floor < top - 0.6) p = go(me.heading, m + 0.1);
      // Nothing over his head on the way up
      on = course.probe(me.up.x, me.up.y, me.up.z, me.alt + 0.9, 0, Math.max(0.1, top - me.alt), 0.1); if (on.wall) return false;
      me.climb = { t: 0, time: 0.16 + 0.085 * Math.max(0, top - me.alt), from: { ...me.up }, to: { ...p }, low: me.alt, top };
      Object.assign(me, { vy: 0, spin: 0, slide: 0, want: 0, grounded: false });
      return true;
    }
    return false;
  }
  reset();
  return Object.assign(me, {
    reset,
    look(angle) { // to the right by this much
      const { up, view } = me, c = Math.cos(-angle), s = Math.sin(-angle), x = up.y * view.z - up.z * view.y, y = up.z * view.x - up.x * view.z, z = up.x * view.y - up.y * view.x;
      view.x = view.x * c + x * s; view.y = view.y * c + y * s; view.z = view.z * c + z * s; level(view, up);
    },
    // Off somebody's head: lower each time, until he has stood on something that keeps still
    bounce() { me.vy = 11.5 * 0.9 ** me.hops++; me.grounded = false; me.air = 1; me.leaps = 1; },
    // stick: x to the right, y ahead. Returns what happened, for the ears
    step(dt, stick, jump, slide) {
      const { up, heading, view } = me; let heard = '';
      if (me.climb) { // hand over hand: up the face of it first, then over the edge
        const c = me.climb; c.t = Math.min(1, c.t + dt / c.time);
        const k = ease(Math.max(0, (c.t - 0.55) / 0.45)); me.alt = c.low + (c.top + 0.06 - c.low) * Math.min(1, c.t / 0.7);
        for (const a of ['x', 'y', 'z']) up[a] = c.from[a] + (c.to[a] - c.from[a]) * k;
        unit(up); level(heading, up); level(view, up);
        if (c.t >= 1) { me.climb = null; me.alt = c.top; me.grounded = true; me.leaps = 1; me.hops = 0; me.speed = Math.max(me.speed, RUN * 0.75); if (jump) me.want = 0.16; return 'climbed'; }
        return '';
      }
      const floating = !me.grounded && !(me.air < 0.1 && me.vy <= 0);
      if (jump && floating && !me.slam && reachUp()) return 'climb';
      if (jump && floating && me.leaps > 0 && !me.slam) { me.leaps--; me.vy = Math.max(FLIP, me.vy); me.spin = 1; me.want = 0; heard = 'flip'; }
      else if (jump) me.want = 0.16; else me.want -= dt;
      if (slide && floating && !me.slam && me.alt > 0.8) { me.slam = true; me.vy = -26; me.spin = 0; heard = 'dive'; }
      else if (slide && me.grounded && me.speed > 4 && me.slide <= 0) { me.slide = SLIDE; heard = 'slide'; me.under = false; }
      me.spin = Math.max(0, me.spin - dt / 0.52);
      me.slide = Math.max(0, me.slide - dt);
      // Still under something with no room to get up: he keeps sliding until he is out
      if (me.slide <= 0.05 || !me.under) { const over = course.probe(up.x, up.y, up.z, me.alt, STEP, 1, WIDE).wall; if (over && over.under > me.alt + 0.5) { if (!me.under && me.slide > 0) { me.under = true; heard = 'under'; } me.slide = Math.max(me.slide, 0.08); } }
      me.turn = 0;
      if (stick.active) {
        // up × view points to the left
        const rx = view.y * up.z - view.z * up.y, ry = view.z * up.x - view.x * up.z, rz = view.x * up.y - view.y * up.x;
        way.x = view.x * stick.y + rx * stick.x; way.y = view.y * stick.y + ry * stick.x; way.z = view.z * stick.y + rz * stick.x; level(way, up);
        const c = Math.max(-1, Math.min(1, dot(heading, way))), side = up.x * (heading.y * way.z - heading.z * way.y) + up.y * (heading.z * way.x - heading.x * way.z) + up.z * (heading.x * way.y - heading.y * way.x);
        const full = Math.atan2(side, c), a = full * (1 - Math.exp(-(me.slide > 0 ? 4 : 13) * dt)), cs = Math.cos(a), sn = Math.sin(a);
        const x = up.y * heading.z - up.z * heading.y, y = up.z * heading.x - up.x * heading.z, z = up.x * heading.y - up.y * heading.x;
        heading.x = heading.x * cs + x * sn; heading.y = heading.y * cs + y * sn; heading.z = heading.z * cs + z * sn; level(heading, up);
        me.turn = a / Math.max(dt, 1e-3);
      }
      me.speed = damp(me.speed, me.slide > 0 ? RUN * 1.12 : stick.active ? RUN : 0, stick.active || me.slide > 0 ? 7 : me.grounded ? 10 : 2, dt);

      if (me.want > 0 && (me.grounded || (me.air < 0.1 && me.vy <= 0)) && !me.under) { me.vy = JUMP; me.grounded = false; me.air = 1; me.want = 0; me.slide = 0; heard = 'jump'; }
      if (me.slide <= 0) me.under = false;
      const metres = me.speed * dt;
      if (metres > 1e-4) {
        let p = go(heading, metres), on = at(p), wall = on.wall;
        if (wall) {
          const up2 = wall.top - me.alt, over = !me.grounded && !me.slam && wall.under < me.alt + 0.9 && up2 < HANDS;
          if (over) { const need = Math.sqrt(2 * G * (up2 + 0.12)); if (me.vy < need) { me.vy = need; heard = 'vault'; } } // hands on the edge, and up
          else { // along it, whichever way he was leaning
            const s = wall.site, a = heading.x * s.right[0] + heading.y * s.right[1] + heading.z * s.right[2], b = heading.x * s.fwd[0] + heading.y * s.fwd[1] + heading.z * s.fwd[2];
            const axis = (v, k) => { way.x = v[0]; way.y = v[1]; way.z = v[2]; level(way, up); return at(go(way, metres * k)).wall; };
            const [v1, k1, v2, k2] = Math.abs(a) > Math.abs(b) ? [s.right, a, s.fwd, b] : [s.fwd, b, s.right, a];
            wall = axis(v1, k1) && axis(v2, k2); if (wall) me.speed = damp(me.speed, 1.5, 12, dt);
          }
        }
        if (!wall) { up.x = to.x; up.y = to.y; up.z = to.z; level(heading, up); level(view, up); }
      }

      const under = at(up); // a roof over his head stops him, the ground stops him the other way
      if (under.wall && me.vy > 0 && under.wall.under > me.alt + 0.4) me.vy = 0;
      const floor = under.floor, pad = under.pad;
      if (me.grounded && floor < me.alt - 0.02) { me.grounded = false; me.air = 0; me.vy = 0; }
      if (!me.grounded) {
        me.air += dt; me.vy -= G * dt; me.alt += me.vy * dt;
        if (me.alt <= floor && me.vy <= 0) { me.fell = -me.vy; me.alt = floor; me.vy = 0; me.grounded = true; me.hops = 0; me.leaps = 1; heard = me.slam ? 'slam' : 'land'; me.slam = false; }
      } else me.alt = floor;
      if (me.grounded && pad) { me.vy = 18.6; me.grounded = false; me.air = 1; me.leaps = 1; if (heard !== 'slam') heard = 'pad'; }
      return heard;
    },
  });
}
