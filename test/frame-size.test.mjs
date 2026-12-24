import test from 'node:test';
import assert from 'node:assert/strict';
import { budgets, createFrameSize } from '../src/frame-size.js';
import { createPacer } from '../src/preview.js';

function surface(t, dpr = 2) {
  const previous = globalThis.window;
  globalThis.window = { devicePixelRatio: dpr };
  t.after(() => { globalThis.window = previous; });
  const canvas = { clientWidth: 1280, clientHeight: 720, picture: false };
  const writes = [], projections = [];
  const renderer = {
    domElement: canvas,
    setDrawingBufferSize(w, h, ratio) {
      canvas.picture = false; // WebGL clears on every width/height assignment.
      canvas.width = Math.floor(w * ratio);
      canvas.height = Math.floor(h * ratio);
    },
  };
  const size = createFrameSize(renderer, { setSize(w, h) {
    assert.deepEqual([w, h], [canvas.width, canvas.height]);
    writes.push([w, h]);
  } }, aspect => projections.push(aspect));
  function render() { size.draw(); canvas.picture = true; }
  return { canvas, writes, projections, size, render };
}

for (const dpr of [1, 2]) test('Auto does not erase presented frames at DPR ' + dpr, t => {
  const { document, addEventListener } = globalThis;
  const noop = () => {}, meter = {};
  globalThis.document = { addEventListener: noop, querySelectorAll: () => [], getElementById: () => meter };
  globalThis.addEventListener = noop;
  t.after(() => { globalThis.document = document; globalThis.addEventListener = addEventListener; });
  const { canvas, size, render, writes } = surface(t, dpr);
  let budget = budgets[0], frames = 0;
  const pace = createPacer(level => { budget = budgets[level]; size.request(); }, () => 10);
  for (const [fps, seconds] of [[42,4],[60,14],[34,4],[60,14]]) {
    for (let i = 0; i < fps * seconds; ++i) {
      size.prepare(...budget);
      render();
      pace(1/fps, true, false);
      assert.ok(canvas.picture, 'frame cleared after rendering at ' + frames);
      frames++;
    }
  }
  assert.equal(frames, 1984);
  assert.deepEqual(writes[0], [1280*dpr, 720*dpr]);
  assert.ok(writes.length > 1, 'the scenario must change physical resolution');
  t.diagnostic('DPR ' + dpr + ': ' + (writes.length - 1) + ' changes, ' + frames + ' intact frames');
});

test('duplicate viewport events, interrupted draw, paused rotation and hidden canvas retain the last frame', t => {
  const { canvas, size, writes, render, projections } = surface(t);
  size.prepare(1, 1); render();
  for (let i = 0; i < 120; i++) {
    size.request(); size.request();
    assert.equal(size.prepare(1, 1), false);
    assert.ok(canvas.picture);
  }
  assert.equal(writes.length, 1);
  canvas.clientWidth = 0; size.request();
  assert.equal(size.prepare(1, 1), false);
  canvas.clientWidth = 720; canvas.clientHeight = 1280;
  assert.equal(size.prepare(1, 1), true);
  // Entering the arena skips one surface draw. Pending work must follow us.
  assert.ok(canvas.picture); assert.equal(writes.length, 1);
  assert.equal(size.prepare(1, 1), true);
  render();
  assert.deepEqual(writes.at(-1), [1440, 2560]);
  assert.deepEqual(projections, [16/9, 9/16]);
  window.devicePixelRatio = 1;
  for (let n = 0; n < 16; n++) if (size.prepare(1, 1)) render();
  assert.equal(writes.length, 3);
  assert.deepEqual(writes.at(-1), [720, 1280]);
});
