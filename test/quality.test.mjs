import test from 'node:test';
import assert from 'node:assert/strict';
import { createPacer } from '../src/preview.js';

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
  const pace = createPacer(level => levels.push(level), () => 24);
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
