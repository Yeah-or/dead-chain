// Practice views share the game's rigs, lighting, map and animation loop.
import { Vector3 } from 'three';

import { MAX_ACTIVE } from './pacing.js';

const roster = [
  ['pip','Pip'], ['benny','Benny'], ['nonja','Nonja'], ['xiii','XIII'],
  ['ninja','Ninja'], ['ninjacat','Ninja Cat'], ['kira','Kira'],
  ['anonRed','Anon · Red'], ['anonDenim','Anon · Denim'], ['anonBeanie','Anon · Beanie'],
  ['king','King'], ['santa','Santa'], ['blockPale','Premier · Pale'],
  ['blockKing','Premier · King'], ['blockCross','Premier · Cross'], ['blockSkull','Premier · Skull'],
];
const $ = id => document.getElementById(id);
export function createGallery({ up, heading, enemies, pip, camera, state }) {
  let current = -1, actor = null, angle = 0, drag = null;
  const facing = new Vector3(), target = new Vector3();
  function show(i) {
    if (state.mode !== 'title') return;
    if (actor) enemies.dismiss(actor);
    current = i; angle = .17; drag = null;
    const open = i >= 0;
    document.body.classList.toggle('viewing', open);
    $('viewer').hidden = !open;
    $('title').inert = open;
    pip.root.visible = i <= 0;
    actor = i > 0 ? enemies.cast(roster[i][0], up, heading, 1) : null;
    if (!open) { $('cast').focus(); return; }
    $('model').textContent = roster[i][1];
    $('number').textContent = String(i+1).padStart(2,'0') + ' / ' + roster.length;
  }
  const move = n => show((current + n + roster.length) % roster.length);
  $('cast').onclick = () => { show(0); $('forward').focus(); };
  $('previous').onclick = () => move(-1);
  $('forward').onclick = () => move(1);
  $('back').onclick = () => show(-1);
  addEventListener('keydown', e => {
    if (current < 0) return;
    if (e.code === 'Escape') show(-1);
    else if (e.code === 'ArrowLeft') move(-1);
    else if (e.code === 'ArrowRight') move(1);
  });
  const area = $('orbit');
  area.onpointerdown = e => { area.setPointerCapture(e.pointerId); drag = e.clientX; };
  area.onpointermove = e => { if (drag !== null) { angle -= (e.clientX-drag)*.009; drag=e.clientX; } };
  area.onlostpointercapture = () => { drag=null; };
  return {
    get open() { return current >= 0; },
    frame(pos, time) {
      const h = actor ? Math.max(1.4, actor.zombie.height * 1.09) : 1.92;
      const beast = actor && actor.beast === actor.zombie;
      const d = Math.max(1.85, h * 1.44) * Math.max(1, (beast ? 1.26 : .78) / camera.aspect);
      facing.copy(heading).applyAxisAngle(up, angle + .08*Math.sin(time*.55));
      target.copy(pos).addScaledVector(up, h*.40);
      camera.position.copy(target).addScaledVector(facing, d).addScaledVector(up, h*.22);
      camera.lookAt(target);
    },
  };
}

// Track real frame intervals, including slow frames. Resolution changes and
// pause transitions restart the sample. Display updates at most twice a second.
export function createPacer(apply, actors) {
  let level = 0, lock = 0, good = 0, bad = 0, n = 0, seconds = 0, slow = 0, policy = 'auto';
  // A Retina step can more than double the pixel count. If a recent
  // upward probe failed, avoid repeatedly reallocating all the render
  // targets during the same chase. Other levels remain free to recover.
  const retry = new Float32Array(6);
  let probing = 0;
  function clearProbes() { probing = 0; retry.fill(0); }
  function reset() { seconds = n = slow = good = bad = 0; lock = 1.25; }
  function set(i) { level = i; apply(i); reset(); }
  for (const b of document.querySelectorAll('[data-quality]')) b.onclick = () => {
    clearProbes();
    policy = b.dataset.quality;
    for (const el of document.querySelectorAll('[data-quality]')) el.setAttribute('aria-pressed', String(el === b));
    set(policy === 'fast' ? 4 : 0); b.blur();
  };
  addEventListener('resize', () => { clearProbes(); reset(); });
  document.addEventListener('visibilitychange', reset);
  return (raw, active, paused, title = false) => {
    if (paused || document.hidden || raw <= 0 || raw >= 1) { reset(); return; }
    n++; seconds += raw; if (raw > .021) slow++;
    if (seconds < .6) return;
    const fps = n/seconds, heavy = slow/n;
    const node = $('meter');
    const count = active ? actors() : 0;
    node.textContent = Math.round(fps) + ' FPS' + (active ? '   ·   ' + count + ' active  Ⅱ' : '');
    if (count < MAX_ACTIVE) clearProbes();
    else {
      probing -= seconds;
      for (let i = 0; i < retry.length; i++) retry[i] -= seconds;
    }
    lock -= seconds;
    n = slow = seconds = 0;
    if (policy !== 'auto' || lock > 0) return;
    if (!active) {
      // Start a slow device at a sustainable quality before the first chase.
      // Keep a full pixel per CSS pixel on the menu and in the gallery.
      if (title && level < 2 && fps < 45) set(2);
      return;
    }
    bad = fps < 54 || heavy > .18 ? bad + 1 : 0;
    good = fps > 58 && heavy < .04 ? good + 1 : 0;
    // Reserve the lowest resolution for sustained slow frames at the edge of the budget.
    const overloaded = level === 4 ? bad >= 2 && fps < 42 : bad >= 2 || fps < 31;
    if (probing > 0 && overloaded) {
      retry[level] = 36;
      probing = 0;
    }
    if (fps < 22 && level < 4) set(4);
    else if (overloaded && level < 5) set(level === 4 ? 5 : Math.min(4, level + (fps < 31 ? 2 : 1)));
    else if (good >= 16 && level > 0 && retry[level-1] <= 0) {
      set(level-1); lock = 2; probing = count >= MAX_ACTIVE ? 10 : 0;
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
      let farthest = 0;
      let total = 0, lo = (at + samples.length - 1) % samples.length, hi = lo;
      for (let i = 1; i <= n && total < 15000; i++) {
        const k = (at + samples.length - i) % samples.length;
        const sample = samples[k];
        if (widths[k]*heights[k] < widths[lo]*heights[lo]) lo = k;
        if (widths[k]*heights[k] > widths[hi]*heights[hi]) hi = k;
        total += sample;
        ms.push(sample); cpu.push(updates[k]);
        farthest = Math.max(farthest, radii[k]);
      }
      ms.sort((a, b) => a - b);
      const p95 = ms[Math.ceil(ms.length * .95) - 1];
      cpu.sort((a, b) => a - b);
      const update95 = cpu[Math.ceil(cpu.length * .95) - 1];
      const logic = update95 ? '\nGame update ' + update95.toFixed(1) + ' ms p95  ·  ' : '\n';
      const size = i => widths[i] + '×' + heights[i];
      const resolution = widths[lo] ? logic + size(lo) + (lo === hi ? '' : ' – ' + size(hi)) : '';
      return 'All ' + MAX_ACTIVE + ' within ' + (Math.ceil(farthest*10)/10).toFixed(1) + ' m  ·  ' + (total / 1000).toFixed(1) + ' s  ·  ' + ms.length + ' frames\n' +
        (ms.length * 1000 / total).toFixed(1) + ' FPS avg  ·  ' + p95.toFixed(1) + ' ms p95' + resolution;
    },
  };
}
