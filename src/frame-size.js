export const budgets = [[1,1], [.52,1], [0,1], [0,.9], [0,.81], [0,.72], [0,1]];

// Changing canvas.width or .height erases the current WebGL picture, even if
// the value is unchanged. Neither DOM events nor the end-of-frame Auto tuner
// may do that. Measure once before simulation and commit only on a draw path.
export function createFrameSize(renderer, pipeline, project) {
  const canvas = renderer.domElement;
  let dirty = true, check = 0, pending = false;
  let w = 0, h = 0, ratio = 0, width = 0, height = 0;
  return {
    request() { dirty = true; },
    prepare(quality, scale) {
      if (!dirty && --check > 0) return pending;
      check = 16;
      const x = canvas.clientWidth, y = canvas.clientHeight;
      // A minimized or temporarily detached canvas has no useful size.
      if (!(x > 0 && y > 0)) return pending;
      dirty = false;
      const sharp = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(4.2e6 / (x * y)));
      const soft = Math.min(sharp, 1);
      const next = Math.max(1 / x, 1 / y, (soft + (sharp - soft) * quality) * scale);
      const a = Math.floor(x * next), b = Math.floor(y * next);
      const viewport = x !== w || y !== h;
      if (!viewport && width === a && height === b) return pending;
      w = x; h = y; ratio = next; width = a; height = b;
      if (viewport) project(w / h);
      pending = true;
      return true;
    },
    draw() {
      if (!pending) return;
      renderer.setDrawingBufferSize(w, h, ratio);
      pipeline.setSize(width, height);
      pending = false;
    },
  };
}
