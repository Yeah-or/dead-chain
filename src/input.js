// Keyboard and touch, reduced to one steering vector plus a jump request.
const KEYS = {
  KeyW: [0, 1], ArrowUp: [0, 1], KeyS: [0, -1], ArrowDown: [0, -1],
  KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0],
};

export function createInput(surface, { onPause }) {
  const down = new Set();
  let drag = null, jump = false;
  const out = { x: 0, y: 0, active: false };

  addEventListener('keydown', (e) => {
    if (KEYS[e.code]) { down.add(e.code); e.preventDefault(); }
    if (e.repeat) return;
    if (e.code === 'Space' && e.target.tagName !== 'BUTTON') { jump = true; e.preventDefault(); }
    if (e.code === 'KeyP' || e.code === 'Escape') onPause();
  });
  addEventListener('keyup', (e) => down.delete(e.code));
  addEventListener('blur', () => { down.clear(); drag = null; });

  surface.addEventListener('pointerdown', (e) => {
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0, t: performance.now(), moved: false };
    surface.setPointerCapture(e.pointerId);
  });
  surface.addEventListener('pointermove', (e) => {
    if (!drag || drag.id !== e.pointerId) return;
    drag.dx = e.clientX - drag.x; drag.dy = e.clientY - drag.y;
    const l = Math.hypot(drag.dx, drag.dy);
    if (l > 14) drag.moved = true;
    // Let the anchor trail the finger so reversing direction is instant.
    if (l > 60) { const k = (l - 60) / l; drag.x += drag.dx * k; drag.y += drag.dy * k; }
  });
  const end = (e) => {
    if (!drag || drag.id !== e.pointerId) return;
    if (!drag.moved && performance.now() - drag.t < 260) jump = true;
    drag = null;
  };
  surface.addEventListener('pointerup', end);
  surface.addEventListener('pointercancel', () => (drag = null));

  return {
    steer() {
      let x = 0, y = 0;
      for (const k of down) { x += KEYS[k][0]; y += KEYS[k][1]; }
      if (drag?.moved) { x = drag.dx; y = -drag.dy; }
      const l = Math.hypot(x, y);
      out.active = l > 0.01;
      out.x = out.active ? x / l : 0; out.y = out.active ? y / l : 0;
      return out;
    },
    takeJump() { const j = jump; jump = false; return j; },
  };
}
