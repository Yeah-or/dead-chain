// What a run is worth, and what there is to do in one besides lasting.
// Every trick in time with the last makes the next one worth more, and there is
// always one goal ahead: they are kept, and get harder, from one party to the next.
export const WORTH = { flip: 25, climb: 20, vault: 15, under: 30, pad: 15, stomp: 50, coin: 10, toss: 10, place: 250, goal: 500 };
export const HOLD = 3.2, FULL = 12; // seconds a chain lasts on the ground, and coins to a burn

// stat: what is counted. best: the most at one time, rather than so many since the goal was set
export const GOALS = [
  { stat: 'coins', need: 10, text: 'Pick up 10 coins' }, { stat: 'flips', need: 5, text: 'Turn 5 somersaults' }, { stat: 'climbs', need: 5, text: 'Climb 5 walls' },
  { stat: 'burns', need: 1, text: 'Burn: 12 coins, then slide in the air' }, { stat: 'stomps', need: 3, text: 'Bounce off 3 heads' }, { stat: 'places', need: 3, best: true, text: 'Find 3 places in one run' },
  { stat: 'unders', need: 4, text: 'Slide under 4 walls' }, { stat: 'chain', need: 4, best: true, text: 'Get a chain to ×4' }, { stat: 'time', need: 90, best: true, text: 'Last a minute and a half' },
  { stat: 'tossed', need: 40, text: 'Send 40 zombies flying' }, { stat: 'places', need: 7, best: true, text: 'Find 7 places in one run' }, { stat: 'high', need: 7, best: true, text: 'Stand 7 metres up' },
  { stat: 'chain', need: 8, best: true, text: 'Get a chain to ×8' }, { stat: 'time', need: 180, best: true, text: 'Last three minutes' }, { stat: 'places', need: 14, best: true, text: 'Find all 14 places in one run' },
];
// Past the end of the list they come round again, half as hard again each time
export function goalAt(level) {
  const g = GOALS[level % GOALS.length], lap = Math.floor(level / GOALS.length); if (!lap) return g;
  if (g.best && g.stat !== 'time') return { stat: 'score', best: true, need: 10000 * lap * (1 + level % GOALS.length), text: `Score ${(10000 * lap * (1 + level % GOALS.length)).toLocaleString('en-US')} in one run` };
  const need = Math.ceil(g.need * (1 + 0.5 * lap)), text = g.stat === 'time' ? `Last ${need} seconds` : g.stat === 'burns' ? `Burn ${need} times` : g.text.replace(/\d+/, need);
  return { ...g, need, text };
}

export function createTally(level = 0) {
  const zero = () => ({ coins: 0, flips: 0, climbs: 0, burns: 0, stomps: 0, places: 0, unders: 0, chain: 1, time: 0, tossed: 0, high: 0, score: 0, vaults: 0, pads: 0 });
  const t = {
    level, stats: zero(), from: zero(), links: 0, left: 0, charge: 0, found: new Set(), bestChain: 1,
    get score() { return t.stats.score; }, get times() { return Math.min(10, 1 + Math.floor(t.links / 3)); },
    get goal() { return goalAt(t.level); }, get done() { const g = t.goal; return Math.min(g.need, Math.floor(g.best ? t.stats[g.stat] : t.stats[g.stat] - t.from[g.stat])); },
    reset() { t.stats = zero(); t.from = zero(); t.links = t.left = t.charge = 0; t.bestChain = 1; t.found.clear(); },
    count(stat, n = 1) { t.stats[stat] += n; },
    // A trick done: what it brought, with the chain
    trick(what, n = 1) { if (what !== 'coin' && what !== 'goal' && what !== 'toss') t.links++; if (what !== 'goal') t.left = HOLD; const got = Math.round(WORTH[what] * n * t.times); t.stats.score += got; t.stats.chain = t.times; t.bestChain = Math.max(t.bestChain, t.times); return got; },
    // Time goes by. Returns the goal that has just been met, if one has
    pass(dt, { alt = 0, grounded = true } = {}) {
      t.stats.time += dt; if (grounded) t.stats.high = Math.max(t.stats.high, alt);
      if (grounded && t.left > 0 && (t.left -= dt) <= 0) { t.links = 0; t.stats.chain = 1; }
      const g = t.goal; if (t.done < g.need) return null;
      t.level++; t.from = { ...t.stats }; t.trick('goal'); return g;
    },
  };
  return t;
}
