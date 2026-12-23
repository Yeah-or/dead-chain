import { Vector3 } from 'three';
import { R } from './sphere.js';

// A run starts with no proofs. On a retry the last whole chapter survives.
// Keep the order they were won in, so nobody gets credit for an unvisited site.
export const checkpoint = n => Math.floor(n / 4) * 4;
export function rewind(proofs) {
  const keep = checkpoint(proofs.size);
  let i = 0;
  for (const id of proofs) if (++i > keep) proofs.delete(id);
}

// One rescue per journey. The first three proofs have to be earned again
// if the player dies before ever reaching a checkpoint.
export function createLeaf() {
  let ready = false;
  return {
    get ready() { return ready; },
    record(n) { if (n === 3) ready = true; },
    retry(n) { if (!n) ready = false; },
    use() {
      if (!ready) return false;
      ready = false;
      return true;
    },
  };
}

export const clues = {
  choice: 'Enter a Long or Short gate',
  'wall-street': 'Ring the opening bell',
  'times-square': 'Climb the INJC tower',
  hackers: 'Pull the launch lever',
  zen: 'Stand still with the team for 3 s',
  room: 'Press BUY INJ',
  helix: 'Reach the top of the spiral',
  hydro: 'Open 3 valves, then ride the jet',
  talis: 'Take Pip #1 and escape',
  canary: 'Catch the canary and return it',
  shrine: 'Cross the tunnel of red gates',
  lounge: 'Dance on the floor for 10 s',
};

// Stay on course near a tie. A player already in a venue or carrying the
// canary always gets the matching objective.
export function nextStop(sites, done, up, previous, here, bird) {
  let closest = null, best = -Infinity;
  for (const s of sites) {
    if (!Object.hasOwn(clues, s.id) || done(s.id)) continue;
    if (bird && s.id === 'canary') return s;
    if (s === here) { closest = s; best = Infinity; continue; }
    const score = up.dot(s.dir) + (s === previous ? .006 : 0);
    if (score > best) { best = score; closest = s; }
  }
  return closest;
}

// Both the HUD and the chart use the movement frame (W forward, D right).
// Outside a venue aim for its centre. Inside, follow the interaction that
// actually grants the proof. Its local coordinates can change between steps.
export function createNavigation(sites, tasks, heart) {
  const proofs = sites.filter(s => tasks.asks(s.id) && Object.hasOwn(clues, s.id));
  const grove = { id: 'sprout', name: 'Sprout Grove', dir: heart };
  const up = new Vector3(), right = new Vector3(), forward = new Vector3();
  const local = { x: 0, z: 0 }, target = new Vector3();
  const fixed = { 'wall-street': 'bell', 'times-square': 'top', hackers: 'lever', zen: 'hush', room: 'buy', helix: 'top' };
  return {
    proofs, done: tasks.did, destination: null, inside: false, angle: 0, metres: 0,
    measure(dir, out) {
      const x = dir.dot(right), y = dir.dot(forward);
      // atan2 is well conditioned even a few centimetres from the objective.
      out.angle = Math.atan2(x, y);
      out.metres = Math.atan2(Math.hypot(x, y), dir.dot(up)) * R;
    },
    update(position, view, here, playroom = null) {
      up.copy(position);
      right.crossVectors(view, up).normalize();
      forward.crossVectors(up, right);
      // On the living planet guide Pip to the landing outside the door.
      // Pointing at the centre of a solid hut would never signal arrival.
      const site = playroom || nextStop(proofs, tasks.did, up, this.destination, here, tasks.birdQuest) || grove;
      this.destination = site;
      this.inside = !playroom && site === here;
      target.copy(playroom ? playroom.threshold : site.dir);
      let reach = playroom ? playroom.reach : 1.25;
      if (this.inside) {
        const spot = site.spots?.[fixed[site.id]] || tasks.waypoint(site.id, site.local(up, local));
        if (spot?.isVector3) target.copy(spot); // the flying canary is in world coordinates
        else if (spot) {
          site.at(spot.x, spot.z, target);
          reach = spot.near ?? spot.r ?? reach;
        }
      }
      this.measure(target, this);
      this.arrived = this.metres < reach;
    },
    label() {
      const { id, name } = this.destination;
      if (id === 'playroom' && this.arrived) return 'Playroom · Take the lift';
      return this.inside ? tasks.hint(id) || clues[id] : name + ' · ' + Math.round(this.metres) + ' m';
    },
  };
}
