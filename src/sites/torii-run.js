// A single path for the vermilion gates, sanctuary, proof and camera.
import * as THREE from 'three';
import { torii, paperLantern } from './kit.js';

const first = -23, last = 6, count = 19;
const centre = z => .56 * Math.sin((z - first) * .235);
export const tunnel = {
  inside: ({ x, z }) => z >= first - 1 && z <= last + 1 && Math.abs(x - centre(z)) < 1.95,
  // A glance sideways or a jump to the roof should return control immediately.
  focus(p, speed, alt, alignment) {
    if (!this.inside(p) || alt > 1.05) return 0;
    const ease = THREE.MathUtils.smoothstep;
    return ease(Math.min(p.z - first, last - p.z), -1, 4) * ease(speed, 2, 7) *
      ease(Math.abs(alignment), .6, .95) * (1 - ease(Math.abs(p.x - centre(p.z)), 1.05, 1.84));
  },
};

export function gateRun(b) {
  b.site.tunnel = tunnel;
  b.site.wards.push({ x: 0, z: (first + last) / 2, hw: 2.6, hd: (last - first) / 2 + 1, c: 1, s: 0 });
  for (let i = 0; i < count; i++) {
    const z = first + (last - first) * i / (count - 1), x = centre(z);
    const ry = Math.atan(.56 * .235 * Math.cos((z - first) * .235));
    torii(b, x, z, { w: 3.9, h: 3.78, ry, tilt: i === 6 ? .065 : .021 * Math.sin(i * 2.9), broken: i === 6 });
    // The player sets off a travelling ripple of light. Keep the lane clear
    // even at the outside of a bend and leave the tops free for jumping.
    for (const side of [-1, 1]) {
      const offset = side * 1.5, px = x + offset * Math.cos(ry), pz = z - offset * Math.sin(ry);
      const phase = 1 + i;
      if (i % 2 === 0) {
        paperLantern(b, px, 2.46, pz, .79, i % 4 ? '#ff4d26' : '#ffb448');
        b.parts.glow.at(-1).userData.phase = phase;
      }
      b.at('glow', new THREE.BoxGeometry(.068, .035, 1.21), '#ff992e', { x: px, y: .084, z: pz, ry }, 1.2);
      b.parts.glow.at(-1).userData.phase = phase;
      b.at('iron', new THREE.BoxGeometry(.18, .042, 1.44), '#432815', { x: px, y: .054, z: pz, ry });
    }
    if (i % 4 === 2) b.lamp(x, 2.3, z, '#ff8038', 25);
  }
}
