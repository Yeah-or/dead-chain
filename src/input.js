// Keyboard, mouse and touch, reduced to where to run, where to look and a jump.
// Pip runs only while a key is held or a finger is on the stick.
// On a touch screen the left half is the stick, which comes up under the thumb wherever it lands, and the right half turns the camera.
const KEYS = {
  KeyW: [0, 1], ArrowUp: [0, 1], KeyS: [0, -1], ArrowDown: [0, -1],
  KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0],
};

export function createInput(surface, { onPause, onMute, onMusic = () => {}, onTap = () => false, free = () => false, onUnlock = () => {}, stick = null }) {
  const down = new Set();
  let drag = null, look = null, jump = false, act = false, fire = false, leaf = false, slide = false, turn = 0, tilt = 0;
  const locked = () => document.pointerLockElement === surface;
  const lock = () => { if (!locked() && matchMedia('(pointer: fine)').matches) surface.requestPointerLock?.()?.catch?.(() => {}); };
  // With the camera his own, the mouse turns it without a button held, and a click is a click on whatever is in the middle
  document.addEventListener('mousemove', (e) => { if (locked()) { turn += e.movementX * 0.0026; tilt += e.movementY * 0.002; } });
  document.addEventListener('pointerlockchange', () => { if (!locked()) onUnlock(); });
  const out = { x: 0, y: 0, active: false };
  // The stick on the glass: its ring sits where the thumb came down, the knob leans the way he runs. At rest it goes back to its corner
  const knob = stick?.firstElementChild, REACH = 40;
  const paint = () => {
    if (!stick) return;
    if (!drag?.touch) { stick.classList.remove('held'); stick.style.left = stick.style.top = stick.style.bottom = ''; knob.style.transform = ''; return; }
    const l = Math.hypot(drag.dx, drag.dy), k = l > REACH ? REACH / l : 1;
    stick.classList.add('held'); stick.style.left = `${drag.x}px`; stick.style.top = `${drag.y}px`; stick.style.bottom = 'auto';
    knob.style.transform = `translate(${drag.dx * k}px, ${drag.dy * k}px)`;
  };

  addEventListener('keydown', (e) => {
    if (KEYS[e.code]) { down.add(e.code); e.preventDefault(); }
    if (e.repeat) return;
    if (e.code === 'Space' && e.target.tagName !== 'BUTTON') { jump = true; e.preventDefault(); }
    if (e.code === 'KeyE') act = true;
    if (e.code === 'KeyQ') leaf = true;
    if ((e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'KeyC') && !e.repeat) slide = true;
    if (e.code === 'KeyM') onMute();
    if (e.code === 'KeyB' && !e.repeat) onMusic();
    if (e.code === 'KeyP' || e.code === 'Escape') onPause();
  });
  addEventListener('keyup', (e) => down.delete(e.code));
  addEventListener('blur', () => { down.clear(); drag = look = null; paint(); });

  surface.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && free()) { if (locked()) onTap(innerWidth / 2, innerHeight / 2, true); else lock(); return; }
    surface.setPointerCapture(e.pointerId);
    if (e.pointerType !== 'mouse') { // a finger: the stick on the left, the camera on the right, and a second finger anywhere is the camera too
      if (drag || e.clientX > innerWidth * 0.5) { if (!look) look = { id: e.pointerId, x: e.clientX, from: e.clientX, y: e.clientY }; return; }
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0, t: performance.now(), moved: false, touch: true }; paint(); return;
    }
    // The mouse looks around, and so does a second finger, or any finger on the right of the screen when the camera is his own
    if (e.pointerType === 'mouse' || drag || (free() && e.clientX > innerWidth * 0.55)) { look = { id: e.pointerId, x: e.clientX, from: e.clientX, y: e.clientY }; return; }
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0, t: performance.now(), moved: false };
  });
  surface.addEventListener('pointermove', (e) => {
    if (look?.id === e.pointerId) { turn += (e.clientX - look.x) / Math.min(innerWidth, 900) * 3.4; if (free()) tilt += (e.clientY - (look.ly ?? look.y)) / Math.min(innerHeight, 900) * 2; look.ly = e.clientY; look.x = e.clientX; return; }
    if (!drag && e.pointerType === 'mouse') surface.style.cursor = onTap(e.clientX, e.clientY, false) ? 'pointer' : '';
    if (!drag || drag.id !== e.pointerId) return;
    drag.dx = e.clientX - drag.x; drag.dy = e.clientY - drag.y;
    const l = Math.hypot(drag.dx, drag.dy);
    if (l > (drag.touch ? 7 : 14)) drag.moved = true;
    // Let the anchor trail the finger so reversing direction is instant.
    if (l > 60) { const k = (l - 60) / l; drag.x += drag.dx * k; drag.y += drag.dy * k; drag.dx -= drag.dx * k; drag.dy -= drag.dy * k; }
    paint();
  });
  const end = (e) => {
    if (look?.id === e.pointerId) { if (Math.abs(e.clientX - look.from) < 6 && Math.abs(e.clientY - look.y) < 6) onTap(e.clientX, e.clientY, true); look = null; return; }
    if (!drag || drag.id !== e.pointerId) return;
    if (drag.touch) { if (!drag.moved && performance.now() - drag.t < 260) onTap(e.clientX, e.clientY, true); drag = null; paint(); return; } // jumping and sliding have buttons of their own
    if (!drag.moved && performance.now() - drag.t < 260 && !onTap(e.clientX, e.clientY, true)) jump = true;
    else if (performance.now() - drag.t < 240 && drag.dy > 50 && Math.abs(drag.dx) < drag.dy * 0.6) slide = true; // a quick flick downwards: he drops and slides
    drag = null;
  };
  surface.addEventListener('pointerup', end);
  // Only the finger that was taken away: the other one may still be on the stick
  surface.addEventListener('pointercancel', (e) => { if (look?.id === e.pointerId) look = null; if (drag?.id === e.pointerId) { drag = null; paint(); } });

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
    // Radians to swing the camera by since last asked
    takeLook() { const t = turn; turn = 0; return t; },
    // And how far to tip it up or down
    takeTilt() { const t = tilt; tilt = 0; return t; },
    get looking() { return !!look; },
    lock, unlock() { if (locked()) document.exitPointerLock(); },
    takeAct() { const a = act; act = false; return a; },
    takeFire() { const f = fire; fire = false; return f; },
    takeLeaf() { const l = leaf; leaf = false; return l; },
    takeSlide() { const l = slide; slide = false; return l; }, slideNow() { slide = true; },
    takeJump() { const j = jump; jump = false; return j; }, jumpNow() { jump = true; },
  };
}
