import test from 'node:test';
import assert from 'node:assert/strict';
import { createSeedClock, deliverySeconds } from '../src/seed-clock.js';
import { LOCATIONS, location } from '../src/locations.js';
import { R, SPAWN } from '../src/sphere.js';
import { clues } from '../src/route.js';

const speed = 10.5;
const distance = dir => dir.angleTo(location('sprout').dir) * R;

function fixture() {
  const panel = { hidden: true, classList: { toggle: (name, on) => panel[name] = on } };
  const face = {}, fill = { style: {} }, cues = [];
  const clock = createSeedClock({ play: (name, options) => cues.push([name, options.rate]) },
    id => ({ 'seed-clock': panel, 'seed-left': face, 'seed-fill': fill })[id]);
  return { clock, panel, face, fill, cues };
}

test('Every last proof allows for dodging, a detour and a delayed departure', () => {
  const places = LOCATIONS.filter(s => Object.hasOwn(clues, s.id));
  assert.equal(places.length, 12);
  for (const site of places) {
    const far = distance(site.dir) + site.radius;
    const budget = deliverySeconds(far, speed);
    assert.ok(budget >= 9 + 1.4 * far / speed, site.id);
    assert.ok(budget <= 60, site.id);
  }
  assert.equal(deliverySeconds(distance(SPAWN), speed), 18);
  assert.equal(deliverySeconds(5, speed), 18);
});

test('Delivery clock counts active time, warns once per final second and expires once', () => {
  for (const hz of [30, 60, 144]) {
    const { clock, face, fill, panel, cues } = fixture();
    assert.equal(clock.advance(45), false);
    clock.start(distance(SPAWN), speed);
    assert.ok(clock.active && !panel.hidden && !panel.urgent);
    for (const dt of [0, -1, Infinity, NaN]) assert.equal(clock.advance(dt), false);
    assert.equal(face.textContent, '00:18.0');
    assert.equal(fill.style.transform, 'scaleX(1)');
    for (let i = 1; i < 18 * hz; i++) {
      assert.equal(clock.advance(1 / hz), false);
      if (i === 8 * hz) {
        assert.equal(face.textContent, '00:10.0');
        assert.equal(panel.urgent, true);
      }
    }
    assert.equal(face.textContent, '00:00.1');
    assert.deepEqual(cues.map(([name]) => name), Array(5).fill(['notes', 'tamp']).flat());
    assert.equal(clock.advance(1 / hz), true);
    assert.equal(clock.advance(1 / hz), false);
    assert.ok(!clock.active && panel.hidden);
  }
});

test('Arrival cancels a near timeout. A new attempt recalculates from the actual restart position', () => {
  const { clock, face, panel } = fixture();
  clock.start(distance(location('room').dir), speed);
  assert.equal(face.textContent, '00:56.0');
  clock.advance(55.95);
  clock.stop();
  assert.equal(clock.advance(.1), false);
  assert.ok(panel.hidden);
  clock.start(distance(SPAWN), speed);
  assert.equal(face.textContent, '00:18.0');
  assert.ok(!panel.hidden && !panel.urgent);
  assert.equal(clock.advance(18.01), true);
  clock.start(150, speed);
  assert.equal(face.textContent, '00:29.0');
});
