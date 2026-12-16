// What Pip came for: planting the headstone. At the head of every open grave
// is a stone base with a slot. He swings the stone off his back, over his head
// and into it, then drives it down. That takes a few seconds of silence, and
// the chain is never silent for long: every real order pushes the stone back
// up. He can tear it out and run whenever he likes.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { R, height, surfacePoint, flatten, walk, signedAngle, standMatrix } from './sphere.js';
import { PULSE, uniforms, weathered } from './materials.js';
import { paint, merge } from './shapes.js';
import { dollars } from './enemies.js';

const { clamp, damp, lerp, smoothstep } = THREE.MathUtils;
export const SILENCE = 6; // seconds without an order to bury it completely
const KEEP = 0.45; // how much of the work survives an order
const HEAD = 2.75; // from the middle of the grave to the slot
const REACH = 2.4; // how near Pip has to be
const HEAVE = 0.95, GRAB = 0.46, FREE = 0.16; // after FREE he is already running
export const AHEAD = 0.98; // stone in front of Pip, in his own units

export function createBurial(scene, world, { pip, scale, sound, say, dust, dig, mark }) {
  // --- The places ---------------------------------------------------------
  const brick = (w, h, d, x, y, z, c) => paint(new RoundedBoxGeometry(w, h, d, 2, 0.03), c, { x, y, z });
  const base = merge([
    brick(1.02, 0.2, 0.2, 0, 0.02, -0.19, '#8d97a6'), brick(1.02, 0.2, 0.2, 0, 0.02, 0.19, '#78838f'),
    brick(0.21, 0.2, 0.2, -0.405, 0.02, 0, '#9a9a9c'), brick(0.21, 0.2, 0.2, 0.405, 0.02, 0, '#8d97a6'),
    brick(1.24, 0.1, 0.78, 0, -0.02, 0, '#6d7683'),
  ]);
  const glow = new THREE.MeshBasicMaterial({ color: PULSE });
  const slot = merge([
    paint(new THREE.BoxGeometry(0.6, 0.02, 0.18), '#ffffff', { y: 0.04 }),
    ...[-0.31, 0.31].map((z) => paint(new THREE.BoxGeometry(0.9, 0.018, 0.016), '#ffffff', { y: 0.034, z })),
  ]);
  const spots = world.graves.map((g) => {
    const dir = walk(g.dir, g.forward.clone().negate(), HEAD), forward = flatten(g.forward.clone(), dir);
    return { dir, forward, stand: walk(dir, forward.clone().negate(), AHEAD * scale) };
  });
  for (const [geo, mat, cast] of [[base, weathered({ bump: 0.05, scale: 3, moss: 0.4 }), true], [slot, glow, false]]) {
    const all = new THREE.InstancedMesh(geo, mat, spots.length);
    spots.forEach((s, i) => all.setMatrixAt(i, standMatrix(s.dir, s.forward)));
    all.castShadow = cast; all.receiveShadow = true; all.frustumCulled = false;
    scene.add(all);
  }

  // --- The work -----------------------------------------------------------
  const tmp = new THREE.Vector3(), metres = (a, b) => a.distanceTo(b) * R;
  const me = {
    phase: null, // heave, work, grab
    t: 0, near: null, at: null,
    depth: 0, shown: 0, best: 0, // 0..1: how far in it is, how far it looks, the furthest this run
    hush: 0, kick: 0, kickV: 0, tilt: 0, tiltV: 0, armed: false, beat: 0, full: false, pushed: 0,
    focus: 0, // how much the camera cares
  };
  const go = (phase) => { me.phase = phase; me.t = 0; };
  const stone = () => surfacePoint(me.at.dir, 0.1, new THREE.Vector3());

  function shove(strength) { me.kickV += 2.6 * strength; me.tiltV += (Math.random() < 0.5 ? -1 : 1) * 3.2 * strength; }
  // Not Object.assign: that would freeze the getters
  return Object.defineProperties(me, Object.getOwnPropertyDescriptors({
    // Is Pip tied up here? Then he can't be steered.
    get busy() { return me.phase === 'heave' || me.phase === 'work' || (me.phase === 'grab' && me.t < FREE); },
    begin(state) {
      if (me.phase || !me.near || !state.grounded) return false;
      me.at = me.near; me.depth = me.shown = me.kick = me.kickV = me.tilt = me.tiltV = me.hush = me.pushed = 0; me.full = me.armed = false;
      go('heave');
      sound.play('heave');
      say('Quiet now', `${SILENCE} seconds without a single order and it stays down`);
      return true;
    },
    // Changed his mind
    grab() {
      if (me.phase !== 'heave' && me.phase !== 'work') return;
      if (me.phase === 'work') { const p = stone(); dig(me.at.dir, 12, 0.75, p); } 
      me.from = me.phase === 'heave' ? clamp(me.t / HEAVE, 0, 1) : 1;
      go('grab');
      sound.play('heave', { rate: 1.35 });
      say(null);
    },
    // A real order landed while he was at it
    order(o) {
      if (me.phase !== 'work') return;
      me.hush = 0;
      if (me.pushed > 0) return; // one push for everything in the same block
      me.pushed = 0.28;
      const had = me.depth;
      me.depth *= KEEP; me.full = false;
      shove(0.55 + 0.75 * had);
      mark(me.at.dir); dig(me.at.dir, 5 + Math.round(9 * had), 0.5 + 0.4 * had, stone());
      sound.play('burst', { gain: 0.45 + 0.5 * had, rate: 1.25 });
      say(`${dollars(o.usd)} ${o.side}`, 'An order landed and pushed it back up', 'hit');
    },
    // Even with no orders there is always another block
    block(n) {
      if (me.phase !== 'work' || !me.full || me.t < me.full + 0.35) return;
      me.full = false; me.depth = 0.12; me.pushed = 0.28;
      shove(1.7); mark(me.at.dir); dig(me.at.dir, 22, 1.1, stone());
      sound.play('burst');
      say('Buried for one block', `Then came block ${n.toLocaleString('en-US')}. It is not dead`, 'hit');
    },
    reset() { me.phase = me.at = me.near = null; me.focus = me.best = 0; say(null); pip.carry(); },
    // steer: is the player pulling away; live: can we hear the chain at all
    update(dt, { up, heading, view, state, steering, jump, live, playing }) {
      if (!playing) { if (me.phase === 'heave' || me.phase === 'work') me.grab(); me.near = null; }
      me.t += dt;
      const on = me.phase === 'heave' || me.phase === 'work';
      me.focus = damp(me.focus, on ? 1 : 0, on ? 3 : 5.5, dt);

      if (on) {
        // Steps up to the base and squares up to it
        const k = 1 - Math.exp(-14 * dt);
        up.lerp(me.at.stand, k).normalize();
        for (const v of [heading, view]) flatten(v, up);
        heading.applyAxisAngle(up, signedAngle(heading, me.at.forward, up) * k); flatten(heading, up);
        view.applyAxisAngle(up, signedAngle(view, heading, up) * (1 - Math.exp(-4 * dt)));
        // Keys still held from running here don't count as running away
        if (!steering) me.armed = true;
        if (me.t > 0.12 && ((steering && me.armed) || jump)) me.grab();
      }
      if (me.phase === 'heave') {
        if (me.t - dt < HEAVE * 0.7 && me.t >= HEAVE * 0.7) { sound.play('slab'); dust(7, 1.2); dig(me.at.dir, 9, 0.6, stone()); shove(-0.3); }
        if (me.t >= HEAVE) { go('work'); me.beat = 0; }
      } else if (me.phase === 'work') {
        me.hush += dt; me.pushed -= dt;
        const before = me.beat;
        me.beat += dt / 0.52;
        if (Math.floor(before + 0.42) !== Math.floor(me.beat + 0.42)) { // both hands come down on it
          sound.play('tamp', { rate: lerp(1.1, 0.8, me.depth) }); dust(1, 0.6); dig(me.at.dir, 2, 0.3, stone());
          me.shown = lerp(me.shown, me.depth, 0.75); me.kickV -= 0.5;
        }
        if (live && me.pushed <= 0 && !me.full) {
          me.depth = Math.min(1, me.depth + dt / SILENCE);
          me.best = Math.max(me.best, me.depth);
          if (me.depth === 1) { me.full = me.t; sound.play('slab', { rate: 0.8 }); say('It is in', 'Not a sound'); }
          else if (me.hush > 1.1) say('Keep going', `Quiet for ${me.hush.toFixed(1)} seconds`);
        } else if (!live) say('The line is dead', 'No word from the chain, so nobody can say it is');
        if (me.shown > me.depth) me.shown = damp(me.shown, me.depth, 16, dt);
      } else if (me.phase === 'grab') {
        if (me.t - dt < GRAB * 0.82 && me.t >= GRAB * 0.82) { sound.play('rope'); sound.play('tamp', { rate: 0.8 }); dust(3, 0.8); }
        if (me.t >= GRAB) { me.phase = null; pip.carry(); }
      }
      // The stone hops and rocks when it is pushed
      const d = Math.min(dt, 0.03);
      me.kickV += (-me.kick * 150 - me.kickV * 11) * d; me.kick += me.kickV * d;
      me.tiltV += (-me.tilt * 190 - me.tiltV * 9) * d; me.tilt += me.tiltV * d;

      uniforms.uCut.value = 1 - smoothstep(me.focus, 0, 0.4); // what fades away in front of the camera
      if (!me.phase) {
        let gap = REACH; me.near = null;
        if (playing) for (const s of spots) { const x = metres(s.stand, up); if (x < gap) { gap = x; me.near = s; } }
      }
      glow.color.copy(PULSE).multiplyScalar(1.1 + uniforms.uBeat.value * 1.1);
    },
    // Everything pip.js needs to pose him
    get pose() {
      if (!me.phase) return null;
      const lift = (height(me.at.dir) - height(me.at.stand)) / scale;
      return { phase: me.phase, k: me.t / (me.phase === 'heave' ? HEAVE : me.phase === 'grab' ? GRAB : 1), from: me.from, beat: me.beat, sunk: me.shown, kick: Math.max(-0.05, me.kick), tilt: me.tilt, lift, ahead: AHEAD, full: !!me.full };
    },
  }));
}
