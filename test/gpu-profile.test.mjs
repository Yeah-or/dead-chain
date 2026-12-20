import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRenderProbe } from '../src/gpu-profile.js';

function fixture(timed = true) {
  let current = null, boundary = 0, id = 0;
  const stats = { calls: 0, triangles: 0 };
  const gl = {
    ext: { TIME_ELAPSED_EXT: 1, GPU_DISJOINT_EXT: 2 },
    getExtension: () => timed ? gl.ext : null,
    QUERY_RESULT_AVAILABLE: 3, QUERY_RESULT: 4, ready: false, clockChanged: false, fetched: 0,
    windows: [], costs: [1, 2, 3, 4, 5, 15],
    createQuery: () => ({}),
    getParameter: param => { assert.equal(param, 2); return gl.clockChanged; },
    getQueryParameter(q, p) {
      if (p === 3) return gl.ready;
      assert.ok(gl.ready); assert.equal(p, 4); gl.fetched++;
      return q.ns;
    },
    beginQuery(type, q) {
      assert.equal(current, null); assert.equal(type, 1);
      assert.notEqual(q.frame, id, 'only one GPU query per sampled frame');
      q.frame = id; q.start = boundary; current = q;
    },
    endQuery(type) {
      assert.ok(current); assert.equal(type, 1);
      gl.windows.push([current.start, boundary]);
      current.ns = gl.costs[boundary - current.start === 5 ? 5 : current.start] * 1e6;
      current = null;
    },
  };
  const shadowMap = { render() { stats.calls += 7; boundary = 1; } };
  const probe = createRenderProbe({ info: { render: stats }, getContext: () => gl, shadowMap });
  function frame() {
    id++;
    if (!probe.begin()) return false;
    stats.calls = boundary = 0;
    shadowMap.render();
    stats.calls += 14; stats.triangles = 15000;
    boundary = 2; probe.bloom();
    boundary = 3; probe.grade();
    boundary = 4; probe.edges();
    boundary = 5; probe.end();
    assert.equal(current, null);
    return true;
  }
  function collect() {
    gl.ready = true;
    for (let i = 0; i < 60; i++) frame();
    return probe.report();
  }
  return { frame, gl, probe, collect };
}

test('one asynchronous query per sample alternates whole GPU frame and isolated stages', () => {
  const { gl, collect } = fixture();
  const report = collect();
  const full = [0, 5];
  assert.deepEqual(gl.windows, [full, [0, 1], full, [1, 2], full, [2, 3], full, [3, 4], full, [4, 5]]);
  assert.match(report, /21 calls \(7 shadow\) · 15k triangles/);
  assert.match(report, /GPU frame · 15.00 ms \(5 frames\)/);
  assert.match(report, /GPU ms · Shadows 1.00 · Lit HDR 2.00 · Bloom 3.00 · ACES 4.00 · Edges 5.00/);
  assert.match(report, /CPU submit ms/);
});

test('inflated tile driver stage results never appear as independent costs', () => {
  const { gl, collect } = fixture();
  gl.costs = [3, 22.40, 18.99, 16.17, 16.64, 37.3];
  const report = collect();
  assert.match(report, /GPU frame · 37.30 ms/);
  assert.match(report, /GPU passes hidden/);
  assert.doesNotMatch(report, /22\.40|18\.99|GPU ms · Shadows/);
  assert.match(report, /CPU submit ms/);
});

test('late GPU results after regroup cannot pollute a new set of samples', () => {
  const { frame, gl, probe } = fixture();
  gl.costs[5] = 99;
  assert.ok(frame());
  for (let i = 0; i < 25; i++) assert.equal(frame(), false);
  assert.equal(gl.fetched, 0);
  probe.reset();
  gl.ready = true; gl.costs[5] = 15;
  assert.ok(frame()); assert.equal(gl.fetched, 0);
  assert.match(probe.report(), /Waiting/);
  frame();
  assert.match(probe.report(), /GPU frame · 15.00 ms/);
  assert.doesNotMatch(probe.report(), /GPU ms · Shadows/);
});

test('disjoint and missing devices never report submission time as GPU time', () => {
  for (const timed of [false, true]) {
    const { frame, gl, probe } = fixture(timed);
    frame(); gl.clockChanged = true; gl.ready = true; frame();
    assert.equal(gl.fetched, 0);
    assert.doesNotMatch(probe.report(), /GPU ms|GPU frame/);
    assert.match(probe.report(), timed ? /Waiting/ : /unavailable/);
    assert.match(probe.report(), /CPU submit ms/);
  }
});
