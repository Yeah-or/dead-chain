// Local X points back up the approach, Z to the side. The front of the
// shot (positive Z) stays clear for the camera between the standing stones.
import { MathUtils, Vector3 } from 'three';
import { MAX_ACTIVE } from './pacing.js';

const { lerp, smoothstep: ease, clamp } = MathUtils;
export const LEAP = .46, GRAB = LEAP + 3, RELEASE = GRAB + .18, LAND = 4.78;
export const PLANT = 8.96, BEAM = 11.09, WIDE = 14.75, AWAY = 19.6, HOME = 27.6;
export const HEAL = 29.5, HERO = 34, REST = 46.75, END = REST + 8;
const FRIENDS = ['benny', 'nonja', 'ninjacat', 'xiii', 'kira', 'ninja', 'king', 'santa',
  'anonDenim', 'blockPale', 'blockKing', 'anonRed', 'blockSkull', 'anonBeanie', 'blockCross'];

// Stagger the pursuers in depth. Some have cut across the clearing,
// some brake at the side, the largest pack is chasing down Pip's tracks.
// Each mark has a short length of clear runway behind it.
const RUNS = [
  [3.0,-2.55, .95,-1.0], [5.55,1.35, 2,.45], [6.84,-1.43, 1.95,-.1],
  [1.4,-2.04, .82,-.48], [-1.86,1.88,-.46,.18], [5.46,-3.05, 1.25,-1.1],
  [6.36,2.77, 2.28,.65], [-2.46,-.76,-.68,-.48], [.32,-3.18, .36,-1.45],
  [7.21,.44, 1.74,.42], [3.91,3.57, 1.24,1.27], [-.93,-2.26,-.38,-.66],
  [8.11,-2.86, 1.41,-1.43], [4.24,-4.33, .87,-1.75], [7.93,2.05, 1.86,.58],
  [-2.12,-4.93, -.84,-1.7], [6.41,-4.45, 1.78,-1.42], [-2.25,5.27, -.65,1.29],
  [8.38,-.74, 2.05,-.11],
];

export function finalPack(enemies, heart, axis, at, place, point) {
  const max = enemies.sparse ? 12 : MAX_ACTIVE;
  const cast = enemies.stage();
  const behind = at(6.2, 0, new Vector3());
  cast.sort((l, r) => r.up.dot(behind) - l.up.dot(behind));
  while (cast.length > max) enemies.dismiss(cast.pop());
  // Benny is the first missing actor supplied below. If all slots are taken,
  // trade the furthest pursuer for him, keeping the same crowd budget.
  const biped = e => e.man === e.zombie;
  if (cast.length === max && !cast.some(e => e.who === 'benny')) enemies.dismiss(cast.pop());
  for (let i = 0; cast.length < max && i < max + FRIENDS.length; i++) {
    const who = FRIENDS[i % FRIENDS.length];
    if ((i < FRIENDS.length || who === 'benny') && cast.some(e => e.who === who)) continue;
    const extra = enemies.cast(who, behind, axis);
    if (!extra) break;
    cast.push(extra);
  }
  const catcher = cast.find(biped);
  const pursuers = cast.filter(e => e !== catcher);
  // The second lane faces the camera as Pip rises, including the portrait cut.
  const benny = catcher?.who === 'benny' ? null : pursuers.find(e => e.who === 'benny');
  const featured = catcher?.who === 'benny' ? catcher : benny;
  if (featured) featured.cast.featured = true;
  const tracks = [];
  for (const e of cast) {
    e.size = e === catcher ? 1.09 : clamp(e.size, .82, 1.16);
    e.zombie.rig.scale.setScalar(e.size);
    e.zombie.lunge = 0;
    e.faint = 0;
  }
  // Match bodies to the closest free track, so the same side of the
  // chase follows Pip into the cut. The landmarks stay put on the planet.
  for (const [x, z, dx, dz] of RUNS) {
    if (!pursuers.length) break;
    const start = at(x + dx, z + dz, new Vector3());
    let nearest = benny && tracks.length === 1 ? pursuers.indexOf(benny) : -1;
    if (nearest < 0) for (let i = 0; i < pursuers.length; i++) {
      if (pursuers[i] === benny && pursuers.length > 1) continue;
      if (nearest < 0 || pursuers[i].up.dot(start) > pursuers[nearest].up.dot(start)) nearest = i;
    }
    const e = pursuers.splice(nearest, 1)[0];
    const delay = ((e.n * 7 + tracks.length * 3) % 13) / 13;
    tracks.push({ e, x, z, dx, dz, delay, radius: Math.hypot(x, z) });
  }
  const grip = new Vector3(), target = new Vector3();
  function chase(t, pip, seed, seedX, seedZ) {
    // Heads follow the moving position, not the centre of the grove.
    target.copy(seed).addScaledVector(heart, .68 * ease(t, PLANT, BEAM));
    const watch = ease(t, LEAP, GRAB - .35) * (1 - ease(t, BEAM, BEAM + .38));
    const watchX = t < PLANT ? seedX : 0, watchZ = t < PLANT ? seedZ : 0;
    if (catcher) {
      const e = catcher, dive = ease(t, GRAB - 1.18, GRAB);
      const fall = ease(t, RELEASE, LAND);
      const rise = ease(t, HOME + .85, HOME + 2.3);
      const brace = ease(t, LAND, LAND + .45) * (1 - rise);
      const handX = pip.x - .075 * Math.sin(pip.pitch);
      const handY = pip.alt + .15 * Math.cos(pip.pitch);
      // His forearms catch Pip from just off-centre, then the impact
      // loosens his grip. He braces and recoils clear of the headstone.
      const slip = ease(t, LAND + .04, LAND + .86);
      const x = lerp(lerp(7.75, handX + 1.74 * e.size, Math.min(t / GRAB, 1)) + .74 * slip, 5.47, rise);
      // If Benny made the catch, he gets to his feet behind Pip in the same shot.
      const z = .12 + .22 * dive - 1.2 * slip + (e.who === 'benny' ? .60 : -.78) * rise;
      place(e, x, z, lerp(handX, 0, slip), 0, Math.max(0, handY - lerp(.18, .06, fall) * e.size) * dive * (1 - rise));
      const c = e.cast;
      c.pitch = dive * (1.16 + .13 * fall) * (1 - rise);
      c.lift = 0;
      c.gripWeight = ease(t, GRAB - .24, GRAB) * (1 - ease(t, LAND + .08, LAND + .57));
      c.grip = c.gripWeight ? point(handX, handY, 0, grip) : null;
      c.watchWeight = watch;
      c.watch = watch ? target : null;
      c.k = brace;
      c.pose = t < GRAB - 1.18 ? 'run' : t < HOME + 2.3 ? 'grab' : t < HERO ? 'wonder' : 'cheer';
      c.speed = c.pose === 'run' ? 5 : 0;
      c.rate = t < BEAM ? .2 : 1;
      if (c.pose === 'wonder') c.k = ease(t, HOME + 2.3, HERO);
    }
    for (const { e, x, z, dx, dz, delay, radius } of tracks) {
      const c = e.cast, stop = RELEASE + .08 + delay * .96;
      const left = Math.max(0, 1 - t / stop);
      const retreat = left * left * (1 + .7 * (1 - left));
      const hit = BEAM + radius / 26;
      const recoil = ease(t, hit, hit + .48) * (1 - ease(t, hit + .64, hit + 1.74));
      place(e, x + dx * retreat, z + dz * retreat, watchX, watchZ);
      c.watchWeight = watch;
      c.watch = watch ? target : null;
      c.pitch = -.18 * recoil;
      c.lift = .055 * recoil;
      c.rate = t < hit ? .12 + .15 * left : 1;
      c.speed = 5.8 * left;
      c.pose = t < stop ? 'run' : t < hit && e.n % 3 ? 'wonder' : t < hit + 1.5 ? 'shock' :
        t < HERO + delay * .85 ? 'wonder' : 'cheer';
      c.k = ease(t, HEAL + delay, HERO);
    }
    // The friends have stopped jumping by the time the camera returns.
    if (t >= REST - .7) for (const { cast: c } of cast) {
      c.pose = 'wonder';
      c.k = 1;
      c.rate = .32;
    }
  }
  return { cast, chase };
}
