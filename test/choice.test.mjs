import test from 'node:test';
import assert from 'node:assert/strict';
import { Group, Scene, Vector3 } from 'three';
import { createDoings } from '../src/doings.js';
import { location } from '../src/locations.js';
import { Site, createPlaces } from '../src/places.js';

function booth(t, side) {
  const previous = globalThis.document;
  t.after(() => { globalThis.document = previous; });
  const ctx = new Proxy({}, { get: () => () => ({ addColorStop() {} }) });
  globalThis.document = { createElement: () => ({ getContext: () => ctx }) };
  // Always draw a losing close. A timely jump must beat it either way.
  t.mock.method(Math, 'random', () => .81);
  const site = new Site(location('choice')), sites = [site];
  site.spots = { booth: { x0: -3, x1: 3, z0: 0, z1: 6, mid: 0, screen: { x: 0, y: 2, z: 6, w: 6, h: 3, ry: Math.PI } } };
  const heading = site.forward.clone(), up = site.at(side, 1);
  const orders = [], cues = [];
  const game = createDoings(new Scene(), { sites: { sites }, places: createPlaces(sites) }, {
    state: { grounded: true, alt: 0 }, heading, view: heading.clone(), feet: new Vector3(),
    dust() {}, announce() {}, sound: { play(name) { cues.push(name); } },
    pip: { root: new Group(), gear: { to: new Vector3() } },
    enemies: { offer(order) { orders.push(order); } },
  });
  function step(seconds, jump = false) {
    for (let i = 0; i < Math.round(seconds * 60); i++) game.update(1 / 60, true, up, jump && i === 0);
  }
  step(1/60);
  return { game, orders, cues, step, move(x) { site.at(x, 1, up); } };
}

for (const side of [-1, 1]) {
  test('Jump during the lit window locks a win at the ' + (side < 0 ? 'Long' : 'Short') + ' gate', t => {
    const { game, orders, cues, step } = booth(t, side);
    assert.equal(game.busy, true);
    step(2.6);
    assert.match(game.hint('choice'), /Jump now/);
    assert.ok(cues.includes('bell'));
    step(1.6, true);
    assert.ok(game.did('choice'));
    assert.equal(game.busy, false);
    assert.deepEqual(orders, []);
  });
}

test('An early jump leaves the chart running and a loss preserves the guaranteed retry', t => {
  const { game, orders, step, move } = booth(t, 1);
  step(8, true);
  assert.equal(game.did('choice'), false);
  assert.equal(orders.length, 4);
  move(-4);
  step(6);
  move(-1);
  step(8);
  assert.equal(game.did('choice'), true);
  assert.equal(orders.length, 4);
});
