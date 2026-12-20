import { formatTime } from './survival.js';

// Budget the actual great-circle distance once, including a 40% detour and
// nine seconds for getting off a roof, choosing a line and dodging the pack.
// A revive just outside the clearing still gives Pip a chance to get moving.
export const deliverySeconds = (metres, runSpeed) => Math.max(18, Math.ceil(9 + 1.4 * metres / runSpeed));

export function createSeedClock(sound, get = id => document.getElementById(id)) {
  const panel = get('seed-clock'), face = get('seed-left'), fill = get('seed-fill');
  let budget = 0, left = 0, shown = -1;

  function draw() {
    const ticks = Math.ceil(left * 10 - 1e-7);
    if (ticks === shown) return;
    face.textContent = formatTime(ticks);
    fill.style.transform = 'scaleX(' + ticks / (budget * 10) + ')';
    panel.classList.toggle('urgent', ticks <= 100);
    if (ticks <= 50 && Math.ceil(shown / 10) > Math.ceil(ticks / 10)) {
      // The long bell would still be ringing on the next second. Layer a
      // short click over a low thud, getting louder as the light fades.
      const urgency = 5 - Math.ceil(ticks / 10);
      sound.play('notes', { gain: .78 + urgency * .07, rate: 1 + urgency * .09 });
      sound.play('tamp', { gain: .34 + urgency * .05, rate: .86 });
    }
    shown = ticks;
  }

  function stop() {
    budget = left = 0;
    panel.hidden = true;
  }

  return {
    get active() { return budget > 0; },
    start(metres, runSpeed) {
      budget = left = deliverySeconds(metres, runSpeed);
      shown = -1;
      panel.hidden = false;
      draw();
    },
    // Use the same active simulation time as movement. Pauses, hidden tabs
    // and the film cannot steal time. Report expiration just once per life.
    advance(dt) {
      if (!budget || !(dt > 0) || !Number.isFinite(dt)) return false;
      left -= dt;
      if (left <= 1e-8) { stop(); return true; }
      draw();
      return false;
    },
    stop,
  };
}
