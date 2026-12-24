import test from 'node:test';
import assert from 'node:assert/strict';
import { createHordeStats, createPacer } from '../src/preview.js';

test('Auto responds to slow frames, recovers slowly and respects graphics overrides', t => {
  const noop = () => {}, meter = {}, levels = [];
  const controls = ['auto', 'fast', 'max'].map(quality => ({
    dataset: { quality }, blur: noop, setAttribute: noop,
  }));
  const doc = globalThis.document, listen = globalThis.addEventListener;
  t.after(() => { globalThis.document = doc; globalThis.addEventListener = listen; });
  globalThis.addEventListener = noop;
  globalThis.document = {
    addEventListener: noop, querySelectorAll: () => controls, getElementById: () => meter,
  };
  let active = 20;
  const pace = createPacer(level => levels.push(level), () => active);
  const frames = (count, fps, running = true, paused = false) => {
    for (let n = 0; n < count; n++) pace(1/fps, running, paused, !running);
  };
  frames(60, 20, false);
  assert.deepEqual(levels, [2]);
  frames(90, 18);
  assert.deepEqual(levels, [2,4,5]);
  assert.match(meter.textContent, /FPS/);
  assert.doesNotMatch(meter.textContent, /active/);
  frames(120, 60);
  assert.equal(levels.at(-1), 5);
  frames(750, 60);
  assert.equal(levels.at(-1), 4);
  // Recover one more level, then reject it if the same pack is too costly.
  frames(780, 60);
  assert.equal(levels.at(-1), 3);
  frames(196, 48);
  assert.equal(levels.at(-1), 4);
  frames(1000, 60);
  assert.equal(levels.at(-1), 4);
  // When the pack thins the good frames count immediately.
  active = 9;
  frames(40, 60);
  assert.equal(levels.at(-1), 3);
  controls[2].onclick();
  frames(100, 12);
  assert.equal(levels.at(-1), 0);
  controls[1].onclick();
  frames(100, 12);
  assert.equal(levels.at(-1), 4);
  controls[0].onclick();
  frames(100, 12, true, true);
  assert.equal(levels.at(-1), 0);
});

test('Auto limits failed resolution upgrades even before the full pack arrives', t => {
  const { document, addEventListener } = globalThis;
  const noop = () => {};
  globalThis.document = { addEventListener: noop, querySelectorAll: () => [], getElementById: () => ({}) };
  globalThis.addEventListener = noop;
  t.after(() => { globalThis.document = document; globalThis.addEventListener = addEventListener; });
  for (const active of [0, 10, 19, 20]) {
    let level = 0, elapsed = 0, slow = 0, attempts = 0;
    const pace = createPacer(next => {
      if (next < level) attempts++;
      level = next;
    }, () => active);
    // Model a device that sustains 60 Hz just below the top Retina step.
    while (elapsed < 120) {
      const frame = level === 0 ? 1/38 : 1/60;
      elapsed += frame;
      if (!level) slow += frame;
      pace(frame, true, false);
    }
    assert.ok(attempts >= 2 && attempts <= 3, 'recover periodically without thrashing');
    assert.ok(slow < 6, 'return to the sustainable setting promptly');
    for (let i = 0; i < 60 * 55; i++) pace(1/60, true, false);
    assert.equal(level, 0, 'return to full detail once the device keeps up');
  }
});

test('practice reports actual close-pack intervals, including hitches, excluding pauses and approaches', () => {
  const stats = createHordeStats();
  const pack = Array.from({ length: 20 }, () => ({ mode: 'run', away: 3 }));
  pack[0].away = 6.01;
  stats.frame(.5, pack);
  pack[0].away = 6;
  stats.frame(.5, pack);
  assert.equal(stats.report(), '');
  for (let i = 0; i < 90; i++) stats.frame(.01, pack);
  for (let i = 0; i < 10; i++) stats.frame(.11, pack);
  assert.match(stats.report(), /2.0 s.*100 frames\n50.0 FPS avg.*110.0 ms p95/);
  stats.reset();
  stats.frame(10, pack);
  assert.equal(stats.report(), '');
  for (let i = 0; i < 5000; i++) stats.frame(.02, pack);
  assert.match(stats.report(), /15.0 s.*750 frames\n50.0 FPS avg/);
});

test('close-pack resolution refers to the measured frames, even across resizes', () => {
  const stats = createHordeStats(), pack = Array.from({ length: 20 }, () => ({ mode: 'run', away: 1 }));
  stats.frame(.02, pack, 2560, 1440);
  stats.frame(.02, pack, 1280, 720);
  assert.match(stats.report(), /2560×1440$/);
  stats.frame(.02, pack, 1280, 720);
  assert.match(stats.report(), /1280×720 – 2560×1440$/);
});

test('practice measures the preceding update and rounds the farthest pursuer outwards', () => {
  const stats = createHordeStats(), pack = Array.from({length:20}, () => ({mode:'run', away:1.2}));
  pack[5].away = 3.73;
  stats.frame(.016, pack, 2560, 1440, 1.75);
  pack[5].away = 11;
  stats.frame(.016, pack, 2560, 1440, 100);
  assert.match(stats.report(), /All 20 within 3.8 m/);
  assert.match(stats.report(), /Game update 1.8 ms p95/);
});

test('Auto learns high refresh in sustained windows but respects a 60 Hz lock and Ultra', t => {
  const levels = [], meter = {}, noop = () => {};
  const ultra = { dataset: { quality: 'max' }, blur: noop, setAttribute: noop };
  const doc = globalThis.document, listen = globalThis.addEventListener;
  t.after(() => { globalThis.document = doc; globalThis.addEventListener = listen; });
  globalThis.addEventListener = noop;
  globalThis.document = {
    addEventListener: noop, querySelectorAll: () => [ultra], getElementById: () => meter,
  };
  const pace = createPacer(level => levels.push(level), () => 20);
  function run(fps, seconds) {
    for (let i = 0; i < fps * seconds; i++) pace(1/fps, true, false);
  }
  run(60, 4);
  run(120, 4);
  run(60, 6); // screen or browser caps cadence
  run(75, 6);
  run(90, 6);
  assert.deepEqual(levels, []);
  run(65, 2);
  assert.deepEqual(levels, [1]);
  ultra.onclick();
  run(120, 4);
  run(48, 4);
  assert.deepEqual(levels, [1, 0]);
});

test('pack report includes tail latency and real 75 and 90 FPS budget hit rates', () => {
  const stats = createHordeStats(), pack = Array.from({length:20}, () => ({mode:'run', away:2}));
  stats.frame(.5, pack);
  for (const ms of [10,12,15,35]) stats.frame(ms/1000, pack);
  assert.match(stats.report(), /35.0 ms p99/);
  assert.match(stats.report(), /75 FPS 50.0%.*90 FPS 25.0%/);
});

test('Fastest gives up the finer picture of a phone once, when the rate cannot be held, and nothing else', (t) => {
  const { document: doc, addEventListener: listen } = globalThis, noop = () => {}, calls = [];
  t.after(() => { globalThis.document = doc; globalThis.addEventListener = listen; });
  const lite = { dataset: { quality: 'lite' }, setAttribute: noop, blur: noop };
  globalThis.addEventListener = noop;
  globalThis.document = { addEventListener: noop, querySelectorAll: () => [lite], getElementById: () => ({ textContent: '' }) };
  const pace = createPacer((level, coarse) => calls.push([level, coarse]), () => 5);
  lite.onclick();
  for (let i = 0; i < 600; i++) pace(1 / 60, true, false);
  assert.deepEqual(calls, [[6, false]]);
  for (let i = 0; i < 1500; i++) pace(1 / (calls.at(-1)[1] ? 56 : 35), true, false); // fewer pixels do help this one
  assert.deepEqual(calls, [[6, false], [6, true]]);
  // A phone saving its battery stays at 30 whatever is drawn: it gets the finer picture back, and is left alone
  calls.length = 0; lite.onclick();
  for (let i = 0; i < 1200; i++) pace(1 / 30, true, false);
  assert.deepEqual(calls, [[6, false], [6, true], [6, false]]);
});
