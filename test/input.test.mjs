import assert from 'node:assert/strict';
import test from 'node:test';
import { createInput } from '../src/input.js';

// Two thumbs on the glass: one runs, the other turns the camera
function glass(t) {
  const kept = {}, on = {};
  for (const [k, v] of Object.entries({ document: { addEventListener() {}, pointerLockElement: null }, addEventListener() {}, innerWidth: 800, innerHeight: 400, matchMedia: () => ({ matches: false }) })) { kept[k] = globalThis[k]; globalThis[k] = v; }
  t.after(() => Object.assign(globalThis, kept));
  const input = createInput({ addEventListener: (n, fn) => { on[n] = fn; }, setPointerCapture() {}, style: {} }, { onPause() {}, onMute() {} });
  return { input, touch: (type, pointerId, clientX, clientY) => on['pointer' + type]({ pointerId, clientX, clientY, pointerType: 'touch' }) };
}

test('the phone taking one finger away does not stop the other', (t) => {
  const { input, touch } = glass(t);
  touch('down', 1, 100, 300); touch('move', 1, 100, 250);
  touch('down', 2, 600, 200); touch('move', 2, 650, 200);
  assert.ok(input.steer().active); assert.ok(input.looking); assert.ok(input.takeLook() > 0);
  touch('cancel', 2, 650, 200);
  assert.ok(input.steer().active, 'he keeps running'); assert.ok(!input.looking);
  touch('down', 3, 600, 200); touch('cancel', 1, 100, 250);
  assert.ok(!input.steer().active); assert.ok(input.looking, 'the camera is still held');
  touch('up', 3, 600, 200); assert.ok(!input.looking);
});
