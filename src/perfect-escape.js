// Enemy contact (including the shared cooldown) is resolved in enemies.js.
// Only the simulation slows. Frames, input and the performance probe keep
// running at the browser's cadence, even on a slow display.
const LENGTH = .2;
export function createPerfectEscape() {
  let left = 0, count = 0;
  return {
    get count() { return count; },
    reset() { left = count = 0; },
    trigger(state, motion) {
      count++;
      left = motion === 1 ? LENGTH : 0;
      state.boost = Math.max(state.boost, 1.5);
    },
    advance(dt) {
      if (!left || !(dt > 0)) return dt;
      // Integrate the speed ramp (35% to 100%) across the frame,
      // including an unscaled tail when it straddles the end.
      const from = left;
      left = Math.max(0, left - dt);
      return dt - .65 * (from * from - left * left) / (2 * LENGTH);
    },
  };
}
