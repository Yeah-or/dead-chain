import { R } from '../sphere.js';
import { TRAILS } from '../locations.js';
import { nft } from './nft.js';
import { trailYard } from './trail-yard.js';

export function buildTrails(scene, live, api, built, sites) {
  for (const spec of TRAILS) {
    const b = trailYard(spec, api, nft);
    const f = b.finish(scene, live);
    // Authored colliders are exact, including the slopes. Ignore the sampled
    // heights of lettering, hangers and trim, so feet never catch on decor.
    f.site.field = null;
    f.reach = Math.cos((69 + spec.radius) / R);
    f.near = Math.cos((58 + spec.radius) / R);
    built.push(f); sites.push(f.site);
  }
}
