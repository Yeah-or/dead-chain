// The planet's pulse.
//
// PLACEHOLDER: this ticks on a fixed timer close to Injective's block time.
// Nothing here reads the chain yet. The live feed should call `beat()` once per
// block instead of relying on the timer.
export const BLOCK_SECONDS = 0.59;

export function createHeartbeat(onBeat) {
  let t = 0;
  const hb = {
    level: 0, // 1 at the beat, decays towards 0
    since: 0, // seconds since the last beat
    beat() { hb.level = 1; hb.since = 0; onBeat?.(); },
    update(dt) {
      t += dt; hb.since += dt;
      hb.level *= Math.exp(-dt * 5.5);
      if (t >= BLOCK_SECONDS) { t %= BLOCK_SECONDS; hb.beat(); }
    },
  };
  return hb;
}
