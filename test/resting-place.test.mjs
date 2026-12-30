import test from 'node:test';
import assert from 'node:assert/strict';
import { createRestingPlace, overGrave } from '../src/resting-place.js';
import { R, SPAWN, anyTangent, walk } from '../src/sphere.js';

const up = SPAWN.clone(), heading = anyTangent(up);
const metres = (a, b) => a.angleTo(b) * R;
const planet = ({ graves = [], rocks = [], floor = () => 0, open = () => true } = {}) =>
  ({ graves, places: { floor, open }, solids: { near: () => rocks } });
const ground = { alt: 0, floor: 0 };

test('on plain ground he is buried where he was caught', () => {
  assert.equal(createRestingPlace(planet())(up, heading, ground), null);
});

test('caught at the bottom of an open grave, or over one, he is buried beside it', () => {
  for (const off of [0, .7, 1.4]) for (const state of [{ alt: -1.25, floor: -1.25 }, { alt: .3, floor: -1.25 }, { alt: .9, floor: -1.25 }, ground]) {
    const graves = [{ dir: walk(up, heading, off) }];
    const found = createRestingPlace(planet({ graves }))(up, heading, state);
    assert.ok(found, off + ' ' + state.alt);
    assert.ok(!overGrave(graves, found));
    assert.ok(metres(up, found) < 6.1);
  }
});

test('the place he is taken to is never another grave, a rock or a building', () => {
  const graves = [{ dir: up }, { dir: walk(up, heading, 5) }];
  const rocks = [{ dir: walk(up, heading.clone().negate(), 4), r: 1 }];
  const wall = walk(up, heading.clone().applyAxisAngle(up, Math.PI / 2), 5);
  const found = createRestingPlace(planet({ graves, rocks, open: d => metres(d, wall) > 3 }))(up, heading, { alt: -1.25, floor: -1.25 });
  assert.ok(!overGrave(graves, found));
  assert.ok(metres(found, rocks[0].dir) >= 1.5);
  assert.ok(metres(found, wall) > 3);
});

test('from a roof or a stair he comes down to earth, the station keeps its own floor', () => {
  const site = planet({ floor: d => metres(d, up) < 3 ? 2 : 0 });
  assert.ok(metres(up, createRestingPlace(site)(up, heading, { alt: 2, floor: 2 })) >= 3);
  assert.ok(createRestingPlace(planet({ open: d => metres(d, up) > 2 }))(up, heading, { alt: -2, floor: -2 }));
  assert.equal(createRestingPlace(planet())(up, heading, { alt: -4.2, floor: -4.2 }), null);
});
