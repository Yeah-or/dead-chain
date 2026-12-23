import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { LOCATIONS } from '../src/locations.js';
import { Site, createPlaces } from '../src/places.js';
import { addActivity, createActivities, stunts } from '../src/sites/activities.js';
import { tunnel } from '../src/sites/torii-run.js';

function visit(id) {
  const site = new Site(LOCATIONS.find(s => s.id === id));
  site.stunt = stunts[id];
  if (id === 'shrine') site.tunnel = tunnel;
  if (id === 'times-square') site.broadcast = { value: -100 };
  const wins = [], messages = [];
  const act = createActivities(createPlaces([site]), {
    announce: m => messages.push(m), dust() {}, sound: { play() {} },
    onWin: key => { wins.push(key); return wins.length === 1; },
  });
  const state = { grounded: true, speed: 9, alt: 0, boost: 0 };
  const step = (i, next = {}, dt = .016, enabled = true) => {
    const { x, z, y } = site.stunt.pins[i];
    Object.assign(state, { alt: y }, next);
    act.update(dt, site.at(x, z), state, site.forward, enabled);
  };
  return { site, state, act, wins, step, messages };
}

test('Every built venue outside the greenhouse has a playable optional stunt', () => {
  const venues = LOCATIONS.filter(l => l.built && l.id !== 'sprout').map(l => l.id);
  assert.deepEqual(Object.keys(stunts).sort(), venues.sort());
  for (const id of venues) {
    const { state, step, wins, messages, site } = visit(id);
    const { move, pins } = site.stunt;
    const pose = { grounded: true };
    if (move === 'slide') pose.slide = .3;
    if (move === 'spring') step(0, { grounded: false });
    for (let i = 0; i < pins.length; i++) step(i, pose);
    assert.deepEqual(wins, [id], id);
    assert.ok(state.boost > 0);
    assert.match(messages.at(-1), /\+1 SEED/);
    if (move === 'spring') assert.ok(state.vy > 11 && !state.grounded);
    step(0); // remaining on the pin must not pay out on every frame
    assert.equal(wins.length, 1);
  }
});

test('Pair stunts require two different zones within the time limit, in either order', () => {
  const { wins, step } = visit('lounge');
  step(0); step(0); step(1, {}, 4);
  assert.equal(wins.length, 0);
  step(0, {}, 1);
  assert.deepEqual(wins, ['lounge']);
  const other = visit('lounge');
  other.step(0); other.step(2); // adjacent tiles do not count
  assert.equal(other.wins.length, 0);
  other.step(3);
  assert.deepEqual(other.wins, ['lounge']);
});

test('Only a live slide can take over the billboards and retry clears the broadcast', () => {
  const { site, step, act, wins } = visit('times-square');
  step(0); step(0, { slide: .4 }, .02, false);
  assert.equal(wins.length, 0);
  step(0, { slide: .2 });
  assert.ok(site.broadcast.value >= 0);
  act.reset();
  assert.ok(site.broadcast.value < -5);
});

test('The torii camera eases in both ways and stays clear of the roof', () => {
  const { site, state, act } = visit('shrine');
  const dir = site.at(0, -8);
  for (let z = -23; z <= 6; z++) assert.ok(tunnel.inside({ x: 0, z }));
  assert.ok(!tunnel.inside({ x: 0, z: 8 }));
  assert.ok(!tunnel.inside({ x: 4, z: -7 }));
  for (const k of [-1, 1]) {
    const heading = new Vector3().copy(site.forward).multiplyScalar(k);
    state.alt = 0;
    for (let i = 0; i < 25; i++) act.update(.02, dir, state, heading);
    assert.ok(act.tunnel > .9);
    state.alt = 4;
    for (let i = 0; i < 25; i++) act.update(.02, dir, state, heading);
    assert.ok(act.tunnel < .1);
  }
});

test('Stunts add no geometry, even to venues with no light fixtures', () => {
  for (const id of Object.keys(stunts)) {
    const builder = { site: { id }, parts: {} };
    addActivity(builder);
    assert.equal(builder.site.stunt, stunts[id]);
    assert.deepEqual(builder.parts, {});
  }
});

test('The mattress rebounds across its width with rising, capped lift and one reward', () => {
  const { state, site, step, act, wins } = visit('room');
  step(0, { grounded: false });
  const land = (x, z, y) => {
    Object.assign(state, { grounded: true, vy: 0, alt: y });
    act.update(1.4, site.at(x, z), state, site.forward);
  };
  land(10.15, -.4, 1.76);
  assert.equal(state.vy, 16);
  assert.equal(state.grounded, false);
  state.boost = 0;
  land(14, 6.7, 2);
  assert.equal(state.vy, 17.2);
  for (let i = 0; i < 6; i++) land(12.5, 3, 1.76);
  assert.equal(state.vy, 19.6);
  assert.equal(state.boost, 0);
  assert.deepEqual(wins, ['room']);
  land(15.9, 3, 1.76);
  assert.equal(state.vy, 0);
  step(0, { grounded: false });
  land(12.5, 3, 1.76);
  assert.equal(state.vy, 16);
  step(0, { grounded: true, vy: 0 }, .02, false);
  assert.equal(state.vy, 0);
});

test('the canary lock pauses bonus stunts, while springs still launch Pip', () => {
  for (const id of Object.keys(stunts)) {
    const { site, state, act, wins, messages } = visit(id);
    const attempt = (grounded, {x, y, z}) => {
      Object.assign(state, { grounded, alt: y, slide: .3 });
      act.update(.016, site.at(x, z), state, site.forward, true, true);
    };
    for (const pin of site.stunt.pins) { attempt(false, pin); attempt(true, pin); }
    assert.deepEqual(wins, [], id);
    assert.deepEqual(messages, [], id);
    assert.equal(state.boost, 0);
    if (site.stunt.launch) assert.equal(state.vy, site.stunt.launch);
  }
});
