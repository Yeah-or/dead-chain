// The game of tag: a minute a round, turn and turn about, first to be two up.
// Benny hunts first. Whoever is hunting scores by catching; whoever is hunted
// scores by lasting the minute. After every round they change places.
export const ROUND = 60, READY = 3.6, PAUSE = 3.2, LEAD = 2;

// Every game Pip wins, Benny comes back a little quicker: how fast he is at a level, hunting and hunted
export const TOP_LEVEL = 9;
export const paceAt = (level, hunting, lead = 0) => { const k = 0.016 * (Math.min(TOP_LEVEL, Math.max(1, level)) - 1); return (hunting ? 1.09 : 1.03) + k - 0.02 * Math.max(-2, Math.min(2, lead)); };
// Sparks lie about in places worth getting to, a few at a time. So many of them and Benny goes down for a moment
export const SPARKS = 3, FELL = 3, DOWN = 2.4;

export function createTag() {
  const g = {
    phase: 'ready', // ready (the count-in) → play → point (a breather) → ready … → over
    round: 1, hunter: 'benny', left: ROUND, wait: READY, score: { pip: 0, benny: 0 },
    last: null, // { by: who scored, how: 'catch' | 'escape' }
    winner: null,
    get hunted() { return g.hunter === 'benny' ? 'pip' : 'benny'; },
    reset() { Object.assign(g, { phase: 'ready', round: 1, hunter: 'benny', left: ROUND, wait: READY, last: null, winner: null }); g.score.pip = g.score.benny = 0; },
    // caught: the hunter has hold of the other this instant. Returns what just happened, if anything:
    // 'go', 'catch', 'escape', 'next', 'over'
    update(dt, caught) {
      if (g.phase === 'ready') { g.wait -= dt; if (g.wait <= 0) { g.phase = 'play'; g.left = ROUND; return 'go'; } return null; }
      if (g.phase === 'play') {
        g.left = Math.max(0, g.left - dt);
        if (!caught && g.left > 0) return null;
        const by = caught ? g.hunter : g.hunted;
        g.score[by]++; g.last = { by, how: caught ? 'catch' : 'escape' };
        g.phase = 'point'; g.wait = PAUSE;
        return g.last.how;
      }
      if (g.phase === 'point') {
        g.wait -= dt; if (g.wait > 0) return null;
        if (Math.abs(g.score.pip - g.score.benny) >= LEAD) { g.phase = 'over'; g.winner = g.score.pip > g.score.benny ? 'pip' : 'benny'; return 'over'; }
        g.round++; g.hunter = g.hunted; g.phase = 'ready'; g.wait = READY; g.left = ROUND;
        return 'next';
      }
      return null;
    },
  };
  return g;
}
