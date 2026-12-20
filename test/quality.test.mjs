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
  let active = 24;
  const pace = createPacer(level => levels.push(level), () => active);
  const frames = (count, fps, running = true, paused = false) => {
    for (let n = 0; n < count; n++) pace(1/fps, running, paused, !running);
  };
  frames(60, 20, false);
  assert.deepEqual(levels, [2]);
  frames(90, 18);
  assert.deepEqual(levels, [2,4,5]);
  assert.match(meter.textContent, /24 active/);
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

test('practice reports actual close-pack intervals, including hitches, excluding pauses and approaches', () => {
  const stats = createHordeStats();
  const pack = Array.from({ length: 24 }, () => ({ mode: 'run', away: 3 }));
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
  const stats = createHordeStats(), pack = Array.from({ length: 24 }, () => ({ mode: 'run', away: 1 }));
  stats.frame(.02, pack, 2560, 1440);
  stats.frame(.02, pack, 1280, 720);
  assert.match(stats.report(), /2560×1440$/);
  stats.frame(.02, pack, 1280, 720);
  assert.match(stats.report(), /1280×720 – 2560×1440$/);
});

test('practice measures the preceding update and rounds the farthest pursuer outwards', () => {
  const stats = createHordeStats(), pack = Array.from({length:24}, () => ({mode:'run', away:1.2}));
  pack[5].away = 3.73;
  stats.frame(.016, pack, 2560, 1440, 1.75);
  pack[5].away = 11;
  stats.frame(.016, pack, 2560, 1440, 100);
  assert.match(stats.report(), /All 24 within 3.8 m/);
  assert.match(stats.report(), /Game update 1.8 ms p95/);
});
