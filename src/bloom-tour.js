// A camera-only stop on the peaceful tour. The collection stays authoritative.
import { PLANTS } from './garden.js';
import { R } from './sphere.js';

export function createBloomTour(site, camera, pip, input, state, owns) {
  const el = id => document.getElementById(id);
  const panel = el('bloom-view');
  const point = (x, y, z) => site.at(x, z).clone().multiplyScalar(R + y);
  const beds = [{ name: 'Pip’s Greenhouse', from: point(0, 2.33, -5.00), target: point(0, 2.02, .55) }];
  PLANTS.forEach((p, i) => {
    const x = i % 2 ? 2.56 : -2.56, z = (Math.floor(i / 2) - 1) * 2.24;
    beds.push({ id: p.id, name: p.name, from: point(0, i === 0 ? 2.24 : i === 1 || i === 2 ? 2.66 : 3.12, z - .31), target: point(x, i === 0 ? 1.94 : 2.1, z) });
  });
  let index = -1, shots = [];
  function select(i) {
    index = (i + shots.length) % shots.length;
    el('bloom-title').textContent = shots[index].name;
    el('bloom-count').textContent = index ? 'Specimen ' + index + ' / ' + (shots.length - 1) : (shots.length - 1) + ' / ' + PLANTS.length + ' planted';
  }
  function close() {
    if (index < 0) return;
    index = -1;
    panel.hidden = true;
    document.body.classList.remove('blooming');
    site.previewPlants(false);
    pip.root.visible = true;
    input.takeLook(); input.takeTilt(); input.takeJump(); input.takeFire();
    input.takeAct(); input.takeSlide(); input.takeLeaf();
  }
  el('bloom-prev').onclick = () => select(index - 1);
  el('bloom-next').onclick = () => select(index + 1);
  el('bloom-close').onclick = close;
  addEventListener('keydown', e => {
    if (index < 0 || state.paused || e.ctrlKey || e.metaKey || e.altKey || e.code === 'Tab' ||
        e.code === 'Enter' || e.code === 'Space' || e.code === 'KeyM') return;
    e.stopImmediatePropagation();
    e.preventDefault();
    if (e.repeat) return;
    if (e.code === 'ArrowRight') select(index + 1);
    if (e.code === 'ArrowLeft') select(index - 1);
    if (e.code === 'Escape') close();
  }, true);
  return {
    get open() { return index >= 0; },
    show() {
      shots = beds.filter(b => !b.id || owns(b.id));
      el('bloom-next').hidden = el('bloom-prev').hidden = shots.length === 1;
      select(0);
      input.unlock();
      pip.root.visible = false;
      site.previewPlants(true);
      document.body.classList.add('blooming');
      panel.hidden = false;
      el(shots.length === 1 ? 'bloom-close' : 'bloom-next').focus();
    },
    close,
    shoot() {
      const shot = shots[index];
      camera.position.copy(shot.from);
      camera.up.copy(site.dir);
      camera.lookAt(shot.target);
      const fov = index ? (camera.aspect < 1 ? 69 : 55) : (camera.aspect < 1.4 ? 83 : 73);
      if (camera.fov !== fov) { camera.fov = fov; camera.updateProjectionMatrix(); }
    },
  };
}
