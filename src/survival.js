// One life per result. Links contain only a target in tenths of a second.
const BEST = 'dead-chain:survival-v1';
const read = s => /^[1-9]\d{0,9}$/.test(s) ? Number(s) : 0;
export function formatTime(ticks) {
  const two = n => String(n).padStart(2, '0');
  const minutes = Math.floor(ticks / 600);
  return (minutes >= 60 ? Math.floor(minutes / 60) + ':' : '') +
    two(minutes % 60) + ':' + two(Math.floor(ticks / 10) % 60) + '.' + ticks % 10;
}
export function challengeOf(search) {
  return read(new URLSearchParams(search).get('survive'));
}
export function challengeUrl(href, ticks) {
  const url = new URL(href);
  url.search = '';
  url.hash = '';
  url.searchParams.set('survive', String(ticks));
  return url.href;
}
export function createClock(storage) {
  let best = 0, time = 0, active = false;
  const ticks = () => Math.floor(time * 10 + 1e-7);
  function previous() {
    try { best = Math.max(best, read(storage?.getItem(BEST))); } catch { /* in-memory record */ }
  }
  previous();
  return {
    start(ranked) { time = 0; active = ranked; },
    advance(dt) { if (active && dt > 0 && Number.isFinite(dt)) time += dt; },
    get ticks() { return ticks(); },
    get best() { return best; },
    finish() {
      if (!active) return null;
      active = false;
      previous();
      const value = ticks(), record = value > best;
      if (record) {
        best = value;
        try { storage?.setItem(BEST, String(best)); } catch { /* storage disabled */ }
      }
      return { value, best, record };
    },
  };
}

export function createSurvival() {
  let storage;
  try { storage = window.localStorage; } catch { /* private window */ }
  const clock = createClock(storage), target = challengeOf(location.search);
  const $ = id => document.getElementById(id);
  const face = $('survived'), goal = $('beat-time');
  const intro = $('time-intro');
  if (target || clock.best) {
    intro.hidden = false;
    intro.textContent = [target && 'Challenge · Survive longer than ' + formatTime(target),
      clock.best && 'Personal best ' + formatTime(clock.best)].filter(Boolean).join('   /   ');
  }
  let shown = -1;
  function draw() {
    const t = clock.ticks;
    if (t === shown) return;
    face.textContent = formatTime(t);
    if (target && (shown < 0 || shown <= target && t > target)) {
      goal.textContent = t > target ? 'Target beaten' : 'Beat ' + formatTime(target);
      goal.classList.toggle('won', t > target);
    }
    shown = t;
  }
  return {
    start(ranked) { clock.start(ranked); shown = -1; draw(); },
    advance: clock.advance,
    draw,
    finish(won) {
      const result = clock.finish();
      if (!result) return;
      const { value, best, record } = result;
      const panel = $(won ? 'time-win' : 'time-out');
      panel.textContent = 'Survived ' + formatTime(value) + '  ·  ' +
        (record ? 'Personal best' : 'Best ' + formatTime(best)) +
        (target ? (value > target ? '  ·  Target beaten' : '  ·  Target ' + formatTime(target)) : '');
      const button = $(won ? 'share-win' : 'share-out');
      const link = $(won ? 'link-win' : 'link-out');
      button.hidden = !value;
      link.hidden = true;
      button.textContent = 'Copy challenge link';
      button.onclick = async () => {
        const url = challengeUrl(location.href, value);
        try {
          await navigator.clipboard.writeText(url);
          button.textContent = 'Link copied · ' + formatTime(value);
        } catch {
          link.hidden = false; link.value = url; link.focus(); link.select();
          button.textContent = 'Select challenge link';
        }
      };
    },
  };
}
