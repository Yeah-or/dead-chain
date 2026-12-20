import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRenderProbe } from '../src/gpu-profile.js';

function fixture(timed = true) {
  let current = null, ids = 0;
  const stats = { calls: 0, triangles: 0 };
  const gl = {
    ext: { TIME_ELAPSED_EXT: 1, GPU_DISJOINT_EXT: 2 },
    getExtension: () => timed ? gl.ext : null,
    QUERY_RESULT_AVAILABLE: 3, QUERY_RESULT: 4, ready: false, clockChanged: false, fetched: 0,
    createQuery: () => ({ n: ++ids }),
    getParameter: param => { assert.equal(param, 2); return gl.clockChanged; },
    getQueryParameter(q, p) {
      if (p === 3) return gl.ready;
      assert.ok(gl.ready); assert.equal(p, 4); gl.fetched++;
      return q.n * 1e6;
    },
    beginQuery(type, q) { assert.equal(current, null); assert.equal(type, 1); current = q; },
    endQuery(type) { assert.ok(current); assert.equal(type, 1); current = null; },
  };
  const shadowMap = { render() { stats.calls += 7; } };
  const probe = createRenderProbe({ info: { render: stats }, getContext: () => gl, shadowMap });
  function frame() {
    if (!probe.begin()) return false;
    stats.calls = 0;
    shadowMap.render();
    stats.calls += 14; stats.triangles = 15000;
    probe.bloom(); probe.grade(); probe.edges(); probe.end();
    return true;
  }
  return { frame, gl, probe };
}

test('GPU timings are asynchronous, non-overlapping and separate from CPU submission', () => {
  const { frame, gl, probe } = fixture();
  assert.ok(frame());
  for (let i = 0; i < 25; i++) assert.equal(frame(), false);
  assert.equal(gl.fetched, 0);
  gl.ready = true;
  assert.ok(frame());
  assert.match(probe.report(), /21 calls \(7 shadow\) · 15k triangles/);
  assert.match(probe.report(), /GPU ms · Shadows 1.00 · Lit HDR 2.00 · Bloom 3.00 · ACES 4.00 · Edges 5.00/);
  assert.match(probe.report(), /CPU submit ms/);
  probe.reset(); frame();
  assert.doesNotMatch(probe.report(), /GPU ms/);
});

test('disjoint and missing devices never report submission time as GPU time', () => {
  for (const timed of [false, true]) {
    const { frame, gl, probe } = fixture(timed);
    frame(); gl.clockChanged = true; gl.ready = true; frame();
    assert.equal(gl.fetched, 0);
    assert.doesNotMatch(probe.report(), /GPU ms/);
    assert.match(probe.report(), timed ? /Waiting/ : /unavailable/);
  }
});
