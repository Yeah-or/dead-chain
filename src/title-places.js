import { SPAWN, anyTangent, walk } from './sphere.js';

// Snow clearings in the local coordinates of each landmark. Angle is the
// centre of the camera sweep, measured from the front of the landmark.
const STAGES = [
  ['shrine', 0.4, -27.7, 0],
  ['lounge', -3.6, -17.5, 0.09],
  ['hackers', 1.2, -13.5, -0.08],
  ['helix', 2, -25.6, -0.05],
  ['times-square', 0, -31.9, 0],
  ['choice', -3, -27.4, 0.17],
  ['wall-street', 0, -24, 0.04],
  ['canary', -2, -20.6, 0.13],
  ['zen', 2, -15.5, -0.08],
  ['greenhouse', 1.8, -7, -0.09],
  ['hydro', -3, -25.6, 0.14],
];

function clearSweep(site, up, heading) {
  for (const angle of [-0.57, -0.46, -0.35, -0.24, -0.13]) {
    const towardLens = heading.clone().applyAxisAngle(up, angle);
    for (let distance = 0.5; distance <= 5; distance += 0.5) {
      const { x, z } = site.local(walk(up, towardLens, distance));
      if (site.top(x, z, 0, 0.4) > 0.15 || site.ceiling(x, z, 0) < 2) return false;
    }
  }
  return true;
}

export function menuBackdrop(sites, previousId, random = Math.random) {
  const choices = STAGES.filter(([id]) => id !== previousId && sites.some(s => s.id === id));
  const first = Math.floor(random() * choices.length);
  for (let i = 0; i < choices.length; i++) {
    const [id, x, z, angle] = choices[(first + i) % choices.length];
    const site = sites.find(s => s.id === id);
    if (Math.hypot(x, z) > site.radius || site.bare(x, z, 0.5) || site.top(x, z, 0, 0.5) !== 0) continue;
    const up = site.at(x, z);
    // The menu camera orbits -0.35 radians from Pip's heading.
    const heading = site.facing(x, z, Math.PI + 0.35 + angle);
    if (clearSweep(site, up, heading)) return { id, up, heading };
  }
  return { id: 'start', up: SPAWN.clone(), heading: anyTangent(SPAWN) };
}

// The stacked menu leaves a window between the last line and Play. Frame
// the entire gesture cycle, including the raised leaves, inside that space.
// The lens stays within the same 5 m of snow checked by clearSweep.
export function stackedPortrait(height, top, bottom) {
  const span = Math.max(7.35, 3.18 * height / Math.max(height * .22, bottom - top));
  const distance = 6.4;
  return {
    distance,
    aim: 1.26 + span * ((top + bottom) / (2 * height) - .5),
    fov: 2 * Math.atan(span / (2 * distance)) * 180 / Math.PI,
  };
}
