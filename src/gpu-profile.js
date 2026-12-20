// Opt in with ?profile=1. Sample a full frame occasionally, not the FPS
// counter. Never wait for the GPU: a late query simply skips the next sample.
// Three renders the shadow map *inside* renderer.render. Start the opaque
// scene timer only after the shadow pass to avoid overlapping WebGL queries.
const NAMES = ['Shadows', 'Lit HDR', 'Bloom', 'ACES', 'Edges'];
const COUNT = NAMES.length;
const format = values => NAMES.map((label, i) => label + ' ' + values[i].toFixed(2)).join(' · ');

export function createRenderProbe(renderer) {
  const gl = renderer.getContext(), map = renderer.shadowMap;
  const ext = gl.getExtension('EXT_disjoint_timer_query_webgl2');
  const gpu = new Float64Array(COUNT), cpu = gpu.slice(), times = gpu.slice();
  const queries = [];
  if (ext && gl.createQuery) {
    for (let i = 0; i < COUNT; ++i) {
      const q = gl.createQuery();
      if (!q) {
        for (const allocated of queries) gl.deleteQuery(allocated);
        queries.length = 0;
        break;
      }
      queries.push(q);
    }
  }
  const timer = queries.length === COUNT;
  let next = 0, pending = false, discard = false, active = false, pass = -1;
  let began = 0, gpuCount = 0, cpuCount = 0, draws = 0, tris = 0, shadowCalls = 0, before = 0;
  const read = () => {
    if (!pending) return;
    if (gl.getParameter(ext.GPU_DISJOINT_EXT)) discard = true;
    if (!gl.getQueryParameter(queries[COUNT - 1], gl.QUERY_RESULT_AVAILABLE)) return;
    if (!discard) {
      for (let i = 0; i < COUNT; i++) {
        const ns = gl.getQueryParameter(queries[i], gl.QUERY_RESULT);
        times[i] = ns / 1e6;
      }
      if (times.every(ms => Number.isFinite(ms) && ms >= 0) && times.some(ms => ms > 0)) {
        for (let i = 0; i < COUNT; i++) gpu[i] += times[i];
        gpuCount++;
      }
    }
    pending = false;
  };
  function split(stage) {
    if (pass !== -1) {
      if (timer) gl.endQuery(ext.TIME_ELAPSED_EXT);
      cpu[pass] += performance.now() - began;
    }
    pass = stage;
    if (stage !== -1) {
      began = performance.now();
      if (timer) gl.beginQuery(ext.TIME_ELAPSED_EXT, queries[stage]);
    }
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
      discard = true; next = gpuCount = cpuCount = draws = tris = shadowCalls = 0;
      gpu.fill(0); cpu.fill(0);
    },
    begin() {
      if (pending) read();
      if (next-- > 0 || pending || gl.isContextLost?.()) return false;
      next = 11;
      if (timer) gl.getParameter(ext.GPU_DISJOINT_EXT); // clear any earlier disjoint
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
      pending = timer;
      cpuCount++;
    },
    report() {
      if (!cpuCount) return '';
      const total = 'Scene + shadows · ' + Math.round(draws / cpuCount) + ' calls (' +
        Math.round(shadowCalls / cpuCount) + ' shadow) · ' + Math.round(tris / cpuCount / 1000) + 'k triangles';
      const device = gpuCount ? 'GPU ms · ' + format(gpu.map(v => v / gpuCount)) + ' (' + gpuCount + ' frames)' :
        timer ? 'Waiting for valid GPU timestamps' : 'GPU timer unavailable on this browser';
      return [total, device, 'CPU submit ms · ' + format(cpu.map(v => v / cpuCount))].join('\n');
    },
  };
}
