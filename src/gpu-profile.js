// Opt in with ?profile=1. Tile-based GPUs may charge an entire command
// buffer to each query in it. Alternate an end-to-end measurement with
// just ONE isolated stage on a different frame. Never wait for a result.
const NAMES = ['Shadows', 'Lit HDR', 'Bloom', 'ACES', 'Edges'];
const FRAME = NAMES.length;
const format = values => NAMES.map((label, i) => label + ' ' + values[i].toFixed(2)).join(' · ');

export function createRenderProbe(renderer) {
  const gl = renderer.getContext(), map = renderer.shadowMap;
  const ext = gl.getExtension('EXT_disjoint_timer_query_webgl2');
  const query = ext && gl.createQuery?.();
  const gpu = new Float64Array(FRAME + 1), counts = new Uint32Array(FRAME + 1);
  const cpu = new Float64Array(FRAME);
  let next = 0, cycle = 0, target = FRAME, pending = false, discard = false, timing = false;
  let active = false, pass = -1, began = 0, cpuCount = 0, draws = 0, tris = 0, shadowCalls = 0, before = 0;
  function read() {
    if (gl.getParameter(ext.GPU_DISJOINT_EXT)) discard = true;
    if (!gl.getQueryParameter(query, gl.QUERY_RESULT_AVAILABLE)) return;
    pending = false;
    if (discard) return;
    const ms = gl.getQueryParameter(query, gl.QUERY_RESULT) / 1e6;
    if (Number.isFinite(ms) && ms >= 0 && (ms || target !== FRAME)) {
      gpu[target] += ms;
      counts[target]++;
    }
  }
  function split(stage) {
    if (pass !== -1) cpu[pass] += performance.now() - began;
    if (timing && (target === pass || stage === -1)) {
      gl.endQuery(ext.TIME_ELAPSED_EXT);
      timing = false;
      pending = true;
    }
    pass = stage;
    if (stage !== -1) {
      if (query && (stage === target || (target === FRAME && stage === 0))) {
        gl.beginQuery(ext.TIME_ELAPSED_EXT, query);
        timing = true;
      }
      began = performance.now();
    }
  }
  function deviceReport() {
    if (!query) return 'GPU timer unavailable on this browser';
    if (!counts[FRAME]) return 'Waiting for valid GPU timestamps';
    const ms = gpu[FRAME] / counts[FRAME];
    const frame = 'GPU frame · ' + ms.toFixed(2) + ' ms (' + counts[FRAME] + ' frames)';
    if (!counts.every(n => n > 0)) return frame + ' · Sampling individual passes';
    const means = gpu.subarray(0, FRAME).map((sum, i) => sum / counts[i]);
    const sum = means.reduce((a, b) => a + b, 0);
    // Independent frames naturally vary. Reject large discrepancies rather
    // than presenting overlapping driver timings as additive GPU costs.
    if (sum > ms * 1.25 + .5 || sum < ms * .5)
      return frame + '\nGPU passes hidden · Driver timings disagree with the full frame';
    return frame + '\nGPU ms · ' + format(means);
  }
  const shadow = map.render;
  map.render = function (lights, scene, camera) {
    if (!active || pass !== -1) return shadow.call(this, lights, scene, camera);
    before = renderer.info.render.calls;
    split(0);
    try { return shadow.call(this, lights, scene, camera); }
    finally {
      shadowCalls += renderer.info.render.calls - before;
      split(1);
    }
  };
  return {
    reset() {
      // Drain any old query before reusing it, even after a regroup.
      discard = true; next = cycle = cpuCount = draws = tris = shadowCalls = 0;
      gpu.fill(0); counts.fill(0); cpu.fill(0);
    },
    begin() {
      if (gl.isContextLost?.()) return false;
      if (pending) read();
      if (next-- > 0 || pending) return false;
      next = 5;
      if (query) gl.getParameter(ext.GPU_DISJOINT_EXT);
      target = cycle % 2 ? Math.floor(cycle / 2) : FRAME;
      cycle = (cycle + 1) % (FRAME * 2);
      discard = false;
      active = true;
      return true;
    },
    bloom() {
      draws += renderer.info.render.calls - before;
      tris += renderer.info.render.triangles;
      split(2);
    },
    grade() { split(3); },
    edges() { split(4); },
    end() {
      split(-1);
      active = false;
      cpuCount++;
    },
    report() {
      if (!cpuCount) return '';
      const total = 'Scene + shadows · ' + Math.round(draws / cpuCount) + ' calls (' +
        Math.round(shadowCalls / cpuCount) + ' shadow) · ' + Math.round(tris / cpuCount / 1000) + 'k triangles';
      return [total, deviceReport(), 'CPU submit ms · ' + format(cpu.map(v => v / cpuCount))].join('\n');
    },
  };
}
