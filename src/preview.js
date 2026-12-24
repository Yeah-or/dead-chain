import { MAX_ACTIVE } from './pacing.js';

const $ = id => document.getElementById(id);
// Fastest: a profile of its own, never chosen by Auto. No shadows at all, and less of everything that is not the run itself.
export const LITE = 6;

// Track real frame intervals, including slow frames. Resolution changes and
// pause transitions restart the sample. Display updates at most twice a second.
export function createPacer(apply, actors) {
  let level = 0, lock = 0, good = 0, bad = 0, n = 0, seconds = 0, slow = 0, policy = 'auto';
  // A Retina step can more than double the pixel count. If a recent
  // upward probe failed, avoid repeatedly reallocating all the render
  // targets during the same chase. Other levels remain free to recover.
  const retry = new Float32Array(6);
  const retryLoad = new Uint8Array(retry.length);
  let probing = 0;
  // Require two measured windows before asking Auto for a faster cadence.
  // A steady 60 Hz cap (including a move to another screen) must not cause
  // repeated resolution cuts. Manual quality choices never use this policy.
  let goal = 60, previous = 0, steady60 = 0;
  function clearProbes() { probing = 0; retry.fill(0); }
  function reset() { seconds = n = slow = good = bad = steady60 = previous = 0; lock = 1.25; }
  function recalibrate() { goal = 60; reset(); }
  // Fastest keeps its level whatever happens. The one thing it gives up, once,
  // on a device that cannot hold its rate, is the finer picture of a phone.
  // To save its battery a phone holds every page at 30 frames. Fewer pixels
  // do not help that, so if nothing came of it the finer picture returns.
  let coarse = false, late = 0, trial = 0, settled = false, had = 0, got = 0;
  function set(i) { level = i; apply(i, coarse); reset(); }
  for (const b of document.querySelectorAll('[data-quality]')) b.onclick = () => {
    clearProbes();
    policy = b.dataset.quality; coarse = settled = false; late = trial = 0;
    for (const el of document.querySelectorAll('[data-quality]')) el.setAttribute('aria-pressed', String(el.dataset.quality === policy)); // the same choice in the main menu and in the pause menu
    try { localStorage.setItem('dead-chain-quality', policy); } catch {}
    set(policy === 'fast' ? 4 : policy === 'lite' ? LITE : 0); b.blur();
  };
  addEventListener('resize', () => { clearProbes(); recalibrate(); });
  document.addEventListener('visibilitychange', recalibrate);
  return (raw, active, paused, title = false) => {
    if (paused || document.hidden || raw <= 0 || raw >= 1) { recalibrate(); return; }
    n++; seconds += raw; if (raw > 1.26 / goal) slow++;
    if (raw >= 1/63 && raw <= 1/57) steady60++;
    if (seconds < .6) return;
    const fps = n/seconds, heavy = slow/n;
    const sustained = Math.min(previous, fps);
    if (sustained >= 72) goal = Math.min(90, Math.max(75, Math.round(sustained)));
    else if (goal > 60 && steady60 >= .94*n && fps >= 58 && fps <= 62) {
      goal = 60;
      bad = good = 0;
    }
    previous = fps;
    const node = $('meter');
    const count = active ? actors() : 0;
    const label = Math.round(fps) + ' FPS' + (active ? '   Ⅱ' : ''); // the frame rate and the pause mark, nothing about how many are after him
    if (node.textContent !== label) node.textContent = label;
    if (!active) clearProbes();
    else {
      probing -= seconds;
      // Costly locations can saturate a GPU with fewer than 20 enemies.
      // Keep cooldowns across small changes in the pack, but cancel each
      // one early when a meaningful part of that particular chase is over.
      for (let i = 0; i < retry.length; i++) {
        if (retry[i] <= 0) continue;
        const previousLoad = retryLoad[i];
        retry[i] = previousLoad - count >= Math.max(3, previousLoad * .25) ? 0 : retry[i] - seconds;
      }
    }
    lock -= seconds;
    n = slow = steady60 = seconds = 0;
    if (policy === 'lite' && !settled && lock <= 0 && active) {
      if (coarse) {
        got += fps;
        if (++trial === 4) { settled = true; if (got / 4 < had * 1.1) { coarse = false; set(LITE); } }
      } else {
        late = fps < 50 ? late + 1 : 0; had = late > 1 ? Math.min(had, fps) : fps;
        if (late >= 3) { coarse = true; got = 0; set(LITE); }
      }
    }
    // When a just-tried higher setting drops far below the target, count
    // bad windows immediately instead of waiting out the two-second lock.
    const struggling = probing > 0 && fps < Math.min(48, goal * .8);
    if (policy !== 'auto' || (lock > 0 && !struggling)) return;
    if (!active) {
      // Start a slow device at a sustainable quality before the first chase.
      // Keep a full pixel per CSS pixel on the menu.
      if (title && level < 2 && fps < 45) set(2);
      return;
    }
    bad = fps < Math.min(75, goal * .9) || heavy > .18 ? bad + 1 : 0;
    good = fps > goal * (58/60) && heavy < .04 ? good + 1 : 0;
    // Reserve the lowest resolution for sustained slow frames at the edge of the budget.
    const overloaded = level === 4 ? bad >= 2 && fps < 42 : bad >= 2 || fps < 31;
    if (probing > 0 && overloaded) {
      retry[level] = 36;
      retryLoad[level] = count;
      probing = 0;
    }
    if (fps < 22 && level < 4) set(4);
    else if (overloaded && level < 5) set(level === 4 ? 5 : Math.min(4, level + (fps < 31 ? 2 : 1)));
    else if (good >= 16 && level > 0 && retry[level-1] <= 0) {
      set(level-1); lock = 2; probing = 10;
    }
  };
}

// Only used in Horde practice. Count the real interval following every
// frame with a full pack inside six metres, including stalls. No simulation
// delta clamp, no per-frame allocations, no remote reporting.
export function createHordeStats() {
  const samples = new Float64Array(4096);
  const widths = new Uint32Array(samples.length), heights = new Uint32Array(samples.length);
  const radii = new Float32Array(samples.length), updates = new Float32Array(samples.length);
  let radius = 0, update = 0;
  let n = 0, at = 0, close = false, priorWidth = 0, priorHeight = 0;
  return {
    reset() { n = at = 0; close = false; },
    frame(raw, pool, width = 0, height = 0, updateMs = 0) {
      if (close && raw > 0) {
        samples[at] = raw * 1000;
        radii[at] = radius; updates[at] = update;
        widths[at] = priorWidth;
        heights[at] = priorHeight;
        at = (at + 1) % samples.length;
        n = Math.min(n + 1, samples.length);
      }
      priorWidth = width;
      priorHeight = height;
      radius = 0; update = updateMs;
      close = pool.length === MAX_ACTIVE;
      for (const e of pool) {
        if (e.mode === 'off' || !(e.away <= 6)) { close = false; break; }
        radius = Math.max(radius, e.away);
      }
    },
    report() {
      if (!n) return '';
      // Read backwards up to 15 seconds. Sort a copy once, on pause only.
      const ms = [], cpu = [];
      let farthest = 0, within75 = 0, within90 = 0;
      let total = 0, lo = (at + samples.length - 1) % samples.length, hi = lo;
      for (let i = 1; i <= n && total < 15000; i++) {
        const k = (at + samples.length - i) % samples.length;
        const sample = samples[k];
        if (sample <= 1000/75) within75++;
        if (sample <= 1000/90) within90++;
        if (widths[k]*heights[k] < widths[lo]*heights[lo]) lo = k;
        if (widths[k]*heights[k] > widths[hi]*heights[hi]) hi = k;
        total += sample;
        ms.push(sample); cpu.push(updates[k]);
        farthest = Math.max(farthest, radii[k]);
      }
      ms.sort((a, b) => a - b);
      const p95 = ms[Math.ceil(ms.length * .95) - 1];
      const p99 = ms[Math.ceil(ms.length * .99) - 1];
      const percent = count => (count * 100 / ms.length).toFixed(1) + '%';
      cpu.sort((a, b) => a - b);
      const update95 = cpu[Math.ceil(cpu.length * .95) - 1];
      const logic = update95 ? '\nGame update ' + update95.toFixed(1) + ' ms p95  ·  ' : '\n';
      const size = i => widths[i] + '×' + heights[i];
      const resolution = widths[lo] ? logic + size(lo) + (lo === hi ? '' : ' – ' + size(hi)) : '';
      return 'All ' + MAX_ACTIVE + ' within ' + (Math.ceil(farthest*10)/10).toFixed(1) + ' m  ·  ' + (total / 1000).toFixed(1) + ' s  ·  ' + ms.length + ' frames\n' +
        (ms.length * 1000 / total).toFixed(1) + ' FPS avg  ·  ' + p95.toFixed(1) + ' ms p95  ·  ' + p99.toFixed(1) + ' ms p99\n' +
        'Within budget  ·  75 FPS ' + percent(within75) + '  ·  90 FPS ' + percent(within90) + resolution;
    },
  };
}
