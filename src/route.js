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
  if (bird) return sites.find(s => s.id === 'canary');
  if (here && clues[here.id] && !done(here.id)) return here;
  let closest = null, best = -Infinity;
  for (const s of sites) {
    if (done(s.id)) continue;
    const score = up.dot(s.dir) + (s === previous ? .006 : 0);
    if (score > best) { best = score; closest = s; }
  }
  return closest;
}
