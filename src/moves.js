// What Pip can do besides run and jump. A second press in the air and he grabs
// the nearest edge and hauls himself up. A press right in front of something
// low and he goes over it, one of three ways. High enough up, and asked to,
// he takes a deep breath, his leaves fill, and he comes down under them.
import * as THREE from 'three';
import { R, flatten, walk } from './sphere.js';

const { damp, lerp, clamp, smoothstep } = THREE.MathUtils;
const BODY = 0.4, TALL = 0.95, GRAVITY = 27;
const REACH = 2.35; // the highest edge above his feet that he can still get hold of
const LOW = 1.5, THIN = 1.45; // the tallest and the thickest thing he goes over without stopping
const SINK = 2.25; // metres a second under the leaves: down all the way, never hanging at one height
const CLEAR = 1.7; // how far above the floor there is room to open them
const OVER = [0.02, 0.06, 0.3]; // how far over the top each way takes him: through the arms, on one hand, head over heels

const LINK = 3.2;
export function createMoves(world, { sound, dust, onCombo }) {
  const { places, solids } = world;
  const p = new THREE.Vector3(), q = new THREE.Vector3(), dir = new THREE.Vector3();
  let now = null, last = -1, used = false, want = 0, queue = 0, flip = 0, open = false, aloft = 0, leaves = 0;
  const pose = { vault: null, climb: null, flip: 0, trick: 0, breath: 0, leaves: 0, roll: 0, spark: 0, rebound: 0 };
  let chain = 0, left = 0, previous = '', mark = 0, downhill = 0, carry = 0;
  let flying = false, takeoff = 0, drop = 0, launch = 0, cooldown = 0, protectedJump = false;
  let sliding = false, skidded = false, glided = false;

  function clearChain() {
    chain = left = carry = downhill = launch = 0;
    previous = '';
    sliding = protectedJump = flying = glided = false;
    pose.roll = pose.rebound = 0;
  }

  // Count actual completions. Replaying the same gesture in open snow or
  // shuffling on one edge cannot feed a chain. Tricks use travelled metres,
  // never a frame counter, so the timing window is identical on every device.
  function trick(state, name, precision = false) {
    const distance = state.distance ?? 0;
    if (chain && !precision) {
      const repeated = name === previous;
      if (repeated && (name === 'Slide' || name === 'Glide' || name === 'Flip')) return;
      if (distance - mark < (repeated ? 3.1 : 1.25) || left > LINK - .2) return;
    }
    mark = distance;
    previous = name;
    left = LINK;
    chain++;
    carry = Math.max(carry, precision ? .2 : .11);
    if (chain >= 3 || precision) {
      // A short wind at his back. A reward from a gate always wins if longer.
      state.boost = Math.max(state.boost || 0, precision ? 1.4 : Math.min(3.5, .85 + chain * .28));
      pose.spark = 1;
      sound.play('notes', { gain: .34, rate: Math.min(1.7, .91 + .082 * chain) });
      dust(6, 1.1, '#98ffbd');
    }
    onCombo?.(chain, name);
  }

  function motion(dt, up, state, free) {
    cooldown = Math.max(0, cooldown - dt);
    pose.spark = Math.max(0, pose.spark - dt * .85);
    if (!free || state.stuck > 0 || state.slip > 0) { clearChain(); return; }
    left = Math.max(0, left - dt);
    if (!left) { chain = 0; previous = ''; }
    carry = Math.max(0, carry - .22 * dt);
    launch = Math.max(0, launch - dt);
    pose.rebound = Math.max(0, pose.rebound - 2.9 * dt);
    if (now) { flying = sliding = false; pose.roll = launch = 0; return; }
    if (pose.roll) {
      pose.roll += dt / .44;
      if (pose.roll >= 1 || state.slide > 0 || flip || open || state.duck > .15) pose.roll = 0;
    }
    if (state.slide > 0) {
      if (!sliding) { sliding = true; skidded = false; }
      if (!skidded && state.slide < .32 && state.speed >= 6) {
        skidded = true;
        trick(state, 'Slide');
      }
    } else {
      if (sliding) carry = Math.max(carry, .085 + downhill * .55);
      sliding = false;
      downhill = 0;
    }
    if (!state.grounded) {
      if (!flying) {
        flying = true; glided = protectedJump = false;
        takeoff = state.floor; drop = 0;
        // Only the opening frames of an actual launch qualify, never a
        // midair second press, bounce from a mattress or ordinary fall.
        launch = state.vy >= 8 && state.vy <= 10.7 ? .115 : 0;
      }
      drop = state.vy;
      if (open && aloft >= .46 && !glided && state.speed > 5) {
        glided = true;
        trick(state, 'Glide');
      }
    } else if (flying) {
      flying = false;
      if (state.speed < 5 || state.floor < -.2) return;
      if (drop < -12.2 && state.duck < .12 && places.ceiling(up, state.alt) > state.alt + 1.9) {
        pose.roll = .001;
        sound.play('scrape', { gain: .23, rate: 1.46 });
        dust(5, .88, '#edfbff');
        trick(state, 'Landing roll');
      } else if (state.floor > takeoff + .54) trick(state, 'Step up');
      else if (used && !glided && !protectedJump && state.speed >= 6) trick(state, 'Flip');
    }
  }

  // The top of everything in the way at a point, seen from a height
  function top(at, alt, pad) {
    let y = places.top(at, alt, pad);
    for (const c of solids.near(at)) if (c.h > y && at.distanceTo(c.dir) * R < c.r + pad) y = c.h;
    return y;
  }
  const way = () => { let w = Math.floor(Math.random() * 3); if (w === last) w = (w + 1 + Math.floor(Math.random() * 2)) % 3; return last = w; };

  // Something low and narrow straight ahead, with room to land behind it?
  function vault(up, heading, state) {
    if (state.speed < 2.5) return false;
    const base = state.alt, far = 0.75 + state.speed * 0.13; let near = 0, end = 0, high = base;
    for (let d = 0.12; d < far + THIN + 0.1; d += 0.07) {
      walk(up, heading, d, p);
      const y = top(p, base, 0.1);
      if (y > base + LOW) return false;
      if (y > base + 0.4) { if (!near) { if (d > far) return false; near = d; } high = Math.max(high, y); } else if (near) { end = d; break; }
      if (near && top(p, base, 0.34) > base + LOW) return false; // nor anything tall brushing his side
    }
    if (!near || !end || end - near > THIN) return false;
    const L = end + BODY + 0.3;
    if (places.ceiling(walk(up, heading, (near + end) / 2, p), high) < high + 1.15) return false;
    for (const d of [L - 0.15, L + 0.25]) if (top(walk(up, heading, d, p), base, 0.3) > base + 0.35) return false;
    const to = places.floor(walk(up, heading, L, p), base, 0.36, 0.3);
    if (to < base - 0.6) return false; // A drop behind a Helix step is not a safe vault landing.
    now = { kind: 'vault', t: 0, T: clamp(L / Math.max(state.speed, 6.6), .325, .68), L, near, end, high, base, to, up: up.clone(), dir: heading.clone(), way: way(), side: Math.random() < 0.5 ? 1 : -1, hand: near + Math.min(0.26, (end - near) / 2), touched: false };
    state.grounded = false; state.vy = 0; state.speed = Math.max(state.speed, 8.4);
    sound.play('jump', { rate: 1.15 }); dust(3);
    return true;
  }
  // An edge within reach, straight ahead or a little to the side
  function grab(up, heading, state) {
    const alt = state.alt;
    for (const a of [0, 0.4, -0.4, 0.85, -0.85]) {
      dir.copy(heading).applyAxisAngle(up, a);
      for (let d = 0.1; d < 1.35; d += 0.07) {
        const y = places.grip(walk(up, dir, d, p), up, alt, REACH, TALL);
        if (y === null) continue;
        if (y === false) break; // a wall with no edge to get hold of
        let stand = 0; for (const s of [0.45, 0.28, 0.12]) if (Math.abs(places.floor(walk(up, dir, d + s, q), y + 0.05, 0.1, 0.05) - y) < 0.12) { stand = d + s; break; }
        if (!stand) break;
        now = { kind: 'climb', t: 0, T: .395 + .122 * (y - alt), exit: clamp(state.speed * .76, 4, 8.6), edge: d, stand, top: y, base: alt, up: up.clone(), dir: dir.clone(), face: heading.clone(), touched: false };
        state.grounded = false; state.vy = 0; state.speed = 0; used = false; want = flip = 0; shut();
        return true;
      }
    }
    return false;
  }
  const shut = () => { open = false; };

  function travel(d, up, heading) { // along the way he set out on
    walk(now.up, now.dir, d, up);
    heading.copy(now.dir).multiplyScalar(Math.cos(d / R)).addScaledVector(now.up, -Math.sin(d / R)); flatten(heading, up);
  }
  return {
    pose,
    get busy() { return !!now; },
    get combo() { return chain; },
    get window() { return left / LINK; },
    slope(rise, moved, state) {
      if (state.slide <= 0 || moved < .001) return;
      const grade = clamp(-rise / moved, 0, .36);
      downhill = lerp(downhill, grade * .5, 1 - Math.exp(-moved * .95));
    },
    momentum(state) { return state.slide > 0 ? 1.2 + downhill : 1 + carry; },
    // A second press just before a mantle ends should still launch him.
    buffer() { if (now && now.T - now.t < .16) queue = .2; },
    dodge(state) {
      if (state.slide <= 0 || cooldown > 0 || state.stuck > 0) return false;
      skidded = true;
      cooldown = 1.4;
      trick(state, 'Thread the gap', true);
      return true;
    },
    evade(e, state) {
      if (!flying || !e.ground || now || open || cooldown > 0 || state.grounded || protectedJump ||
          state.speed < 4 || state.stuck > 0 || e.how === 'slash' || e.size > 2.05) return false;
      const above = (state.alt - e.alt) / (e.size * e.zombie.height);
      const spring = state.vy < -1 && above >= .62 && above <= 1.06;
      if (!spring && !(launch > 0 && state.vy > 6 && above > 0)) return false;
      if (spring) {
        state.vy = 8.9;
        flip = want = 0;
        pose.flip = 0; pose.rebound = 1;
        sound.play('jump', { rate: 1.4 });
      }
      protectedJump = true;
      cooldown = 2.5;
      trick(state, spring ? 'Rebound' : 'Perfect jump', true);
      return true;
    },
    get gliding() { return open && leaves > 0.4; },
    get spread() { return open; },
    reset() {
      now = pose.vault = pose.climb = null;
      used = open = false;
      want = queue = flip = leaves = aloft = cooldown = 0;
      pose.spark = pose.flip = pose.breath = pose.leaves = 0;
      clearChain();
    },
    // Room to open the leaves right now?
    roomy(up, state) { return !now && !state.grounded && state.alt - state.floor > CLEAR && places.ceiling(up, state.alt) - state.alt > 2.8; },
    // The leaves, asked for by name: open if there is room, shut if they are open
    leaf(up, state) {
      if (open) { open = false; return true; }
      if (!this.roomy(up, state)) return false;
      open = true; aloft = 0; flip = 0; sound.play('breath'); return true;
    },
    // Space with his feet on the ground. True if he went over something
    over: vault,
    // Space in the air
    press(up, heading, state) {
      if (grab(up, heading, state)) return;
      if (open) { open = false; return; }
      if (state.vy < 0 && state.alt - state.floor < 0.9) { queue = 0.16; return; }
      if (used) return;
      used = true; want = 0.5; flip = 1e-4; pose.trick = (pose.trick + 1 + Math.floor(Math.random() * 3)) % 4; // never the same one twice running
      state.vy = Math.max(state.vy, 5.2); sound.play('jump', { rate: 1.3 }); sound.play('wings', { gain: 0.5, rate: 1.4 });
    },
    // Pressed a moment too early: he jumps as soon as he lands
    queued() { if (queue <= 0) return false; queue = 0; return true; },
    // Right by an edge that is out of reach of a jump, but not of his hands
    near(up, heading, state) {
      if (!state.grounded) return false;
      const y = places.grip(walk(up, heading, 0.8, p), up, state.alt, REACH + 1.9, TALL);
      return !!y && y - state.alt > 2.1;
    },
    // Over or up, with nobody steering. Moves up, heading and state
    move(dt, { up, heading, state }) {
      const m = now; m.t += dt; const k = Math.min(1, m.t / m.T);
      if (m.kind === 'vault') {
        const a = Math.max(0.26, (m.near - 0.25) / m.L), b = Math.min(0.8, (m.end + 0.2) / m.L), over = m.high + OVER[m.way], d = m.L * k;
        travel(d, up, heading);
        state.alt = k < a ? lerp(m.base, over, Math.sin((k / a) * Math.PI / 2)) : k < b ? over + 0.07 * Math.sin(((k - a) / (b - a)) * Math.PI) : lerp(over, Math.max(m.to, m.base - 0.7), ((k - b) / (1 - b)) ** 1.7);
        if (!m.touched && d > m.hand - 0.45) { m.touched = true; sound.play('slap', { gain: 0.55, rate: 1.25 }); dust(3, 0.8); }
        pose.vault = { k, way: m.way, side: m.side, ahead: m.hand - d, high: m.high - state.alt };
        if (k < 1) return;
        now = pose.vault = null; state.vy = 0;
        trick(state, 'Vault');
        if (m.to > m.base - 0.6) { state.alt = m.to; state.grounded = true; dust(5, 1.2); sound.play('land', { gain: 0.8 }); } else state.vy = -2;
      } else {
        const hang = Math.max(Math.min(m.edge - 0.44, 0.9), -0.3), hold = Math.max(m.base, m.top - 1.32);
        const d = k < 0.2 ? lerp(0, hang, smoothstep(k, 0, 0.2)) : lerp(hang, m.stand, smoothstep(k, 0.58, 0.98));
        travel(Math.max(d, -0.3), up, heading);
        flatten(heading.copy(m.face.lerp(m.dir, 1 - Math.exp(-dt * 16))), up);
        state.alt = k < 0.2 ? lerp(m.base, hold, smoothstep(k, 0, 0.2)) : k < 0.74 ? lerp(hold, m.top + 0.1, smoothstep(k, 0.24, 0.74)) : lerp(m.top + 0.1, m.top, smoothstep(k, 0.8, 1));
        if (!m.touched && k > 0.14) { m.touched = true; sound.play('slap', { gain: 0.7 }); sound.play('scrape', { gain: 0.7, rate: 1.3 }); dust(3, 0.6); }
        pose.climb = { k, ahead: m.edge - d, high: m.top - state.alt };
        if (k < 1) return;
        now = pose.climb = null; state.alt = m.top; state.vy = 0; state.grounded = true; state.speed = m.exit;
        trick(state, 'Climb');
        dust(3, 0.7); sound.play('land', { gain: 0.45, rate: 1.2 });
      }
    },
    // How fast he is falling a moment later
    fall(vy, dt) {
      if (!open && leaves < 0.02) return vy - GRAVITY * dt;
      const k = clamp(leaves, 0, 1);
      return damp(vy - GRAVITY * (1 - k) * (open ? 0.5 : 1) * dt, -SINK, (vy > 0 ? 2.2 : 4.5) * k, dt); // going up they only slow him: he tips over the top and comes down
    },
    // Every step that nothing else has hold of him
    update(dt, up, heading, state, free) {
      motion(dt, up, state, free);
      queue = Math.max(0, queue - dt);
      if (!free) { open = used = false; want = 0; }
      else if (!now) {
        if (state.grounded) { if (open) dust(6, 1); open = used = false; want = 0; }
        else {
          if (want > 0) { want -= dt; grab(up, heading, state); }
          if (open && state.vy <= 0 && state.alt - state.floor < 0.5) open = false; // nearly down: fold them and land on his feet
        }
      }
      if (flip) { flip += dt / 0.44; if (flip >= 1 || now || state.grounded) flip = 0; }
      const before = aloft; aloft = open ? aloft + dt : 0;
      if (open && before < 0.14 && aloft >= 0.14) sound.play('unfurl');
      leaves = damp(leaves, open && aloft > 0.14 ? 1 : 0, open ? 11 : 14, dt); if (leaves < 0.002) leaves = 0;
      pose.flip = flip; pose.leaves = leaves; pose.breath = damp(pose.breath, open ? (aloft < 0.4 ? 1 : 0.35) : 0, 12, dt);
      if (!now) pose.vault = pose.climb = null;
    },
  };
}
