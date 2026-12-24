import test from 'node:test';
import assert from 'node:assert/strict';
import { createOpeningProfile } from '../src/opening-profile.js';

test('counts stalls in the first five seconds, even across the sample boundary', () => {
  const stats = createOpeningProfile(), canvas = { width: 2560, height: 1440 };
  stats.reset(50);
  assert.equal(stats.report(), '');
  stats.frame(40, canvas);
  for (let i = 0; i <= 240; i++) stats.frame(62 + i * (1000 / 60), canvas);
  stats.frame(5063, canvas);
  stats.frame(9000, canvas);
  assert.match(stats.report(), /Play → first submit 12.0 ms · 2560×1440\nFirst 5.00 s · 48.2 FPS · p95 16.7 ms · worst 1001.0 ms/);
});

test('a resume samples a new interval without pause time and flags a resized buffer', () => {
  const stats = createOpeningProfile(), canvas = { width: 2560, height: 1440 };
  stats.reset(0);
  stats.frame(40, canvas);
  stats.reset(7000, true);
  stats.frame(7003, canvas);
  stats.frame(7003, canvas);
  stats.frame(7023, { ...canvas, width: 1920 });
  assert.match(stats.report(), /Resume → first submit 3.0 ms · size changed\nFirst 0.02 s · 50.0 FPS/);
});
