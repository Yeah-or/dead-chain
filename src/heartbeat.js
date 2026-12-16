// The planet's pulse: one beat per Injective block. If the connection drops, a
// timer near the usual block time keeps the planet moving until it is back.
export const BLOCK_SECONDS = 0.59;

export function createHeartbeat(onBeat) {
  let t = 0, live = false;
  const hb = {
    level: 0, // 1 at the beat, decays towards 0
    since: 0, // seconds since the last beat
    beat() { hb.level = 1; hb.since = 0; t = 0; onBeat?.(); },
    setLive(on) { live = on; t = 0; },
    update(dt) {
      t += dt; hb.since += dt;
      hb.level *= Math.exp(-dt * 5.5);
      if (!live && t >= BLOCK_SECONDS) hb.beat();
    },
  };
  return hb;
}
