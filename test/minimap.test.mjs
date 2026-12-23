import test from 'node:test';
import assert from 'node:assert/strict';
import { Group, Scene, Vector3 } from 'three';
import { R, SPAWN, anyTangent, walk } from '../src/sphere.js';
import { LOCATIONS } from '../src/locations.js';
import { Site, createPlaces } from '../src/places.js';
import { createDoings } from '../src/doings.js';
import { tunnel } from '../src/sites/torii-run.js';
import { clues, createNavigation, nextStop, rewind } from '../src/route.js';
import { createMinimap } from '../src/minimap.js';

const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, a + ' ≠ ' + b);

function journey() {
  const done = new Set();
  const sites = LOCATIONS.filter(s => s.built).map(s => new Site(s));
  const site = id => sites.find(s => s.id === id);
  const tasks = {
    asks: id => Object.hasOwn(clues, id), did: id => done.has(id),
    waypoint() {}, hint() {}, birdQuest: false,
  };
  const route = createNavigation(sites, tasks, site('sprout').dir);
  return { done, sites, site, tasks, route };
}

// Capture real chart coordinates without a WebGL context. The static paper
// uses a different canvas, so only the live markers are counted here.
function chart(t, panel) {
  const previous = globalThis.document;
  t.after(() => { globalThis.document = previous; });
  const dots = [], lines = [];
  const context = new Proxy({
    clearRect() { dots.length = lines.length = 0; },
    arc(x,y) { dots.push([x,y]); },
    lineTo(x,y) { lines.push([x,y]); },
  }, { get: (o,k) => o[k] ?? (() => {}) });
  globalThis.document = { createElement: () => ({ getContext: () => context }) };
  const canvas = { style: {}, getContext: () => context, setAttribute(name, value) { this[name] = value; } };
  return { map: createMinimap(canvas, panel), dots, lines, canvas };
}

test('only pending proofs remain on the chart, then a single seed destination', t => {
  const { map, dots, lines, canvas } = chart(t);
  const { route, done, site, sites, tasks } = journey();
  const view = anyTangent(SPAWN);
  assert.equal(route.proofs.length, 12);
  for (const extra of ['metro', 'sprout']) {
    assert.notEqual(nextStop(sites, tasks.did, site(extra).dir, null, site(extra), false).id, extra);
  }
  for (let left = 12; left > 0; left--) {
    route.update(SPAWN, view, null);
    map.draw(route);
    assert.equal(dots.length, left - 1); // selected proof is a diamond
    assert(!done.has(route.destination.id));
    assert(tasks.asks(route.destination.id));
    const [x, y] = lines[0], c = canvas.width / 2;
    close(Math.atan2(x - c, c - y), route.angle);
    assert(canvas['aria-label'].includes(route.destination.name));
    done.add(route.destination.id);
  }
  route.update(SPAWN, view, null);
  map.draw(route);
  assert.equal(dots.length, 0);
  assert.equal(route.destination.id, 'sprout');
  assert.match(canvas['aria-label'], /seed/);
  close(route.metres, SPAWN.angleTo(site('sprout').dir) * R);

  done.delete('choice');
  rewind(done);
  route.update(SPAWN, view, null);
  map.draw(route);
  assert.equal(dots.length, 3);
  assert.notEqual(route.destination.id, 'sprout');
});

test('bearings agree with movement keys, stay accurate across the pole and keep separated dots', t => {
  const { route } = journey();
  const { map, dots, lines, canvas } = chart(t);
  const point = {};
  for (const up of [SPAWN, new Vector3(0,1,0), new Vector3(0,-1,0), ...route.proofs.map(s => s.dir)]) {
    const view = anyTangent(up);
    const right = new Vector3().crossVectors(view, up);
    route.update(up, view, null);
    for (const angle of [0, -Math.PI / 2, Math.PI / 2, Math.PI]) {
      const direction = view.clone().multiplyScalar(Math.cos(angle)).addScaledVector(right, Math.sin(angle));
      for (const metres of [.01, 25, 300, Math.PI * R - .01]) {
        route.measure(walk(up, direction, metres), point);
        close(Math.sin(point.angle), Math.sin(angle));
        close(Math.cos(point.angle), Math.cos(angle));
        close(point.metres, metres);
      }
    }
    map.draw(route);
    const c = canvas.width / 2;
    for (const [x, y] of dots) {
      assert(Math.hypot(x - c, y - c) > 23);
      assert(Math.hypot(x - c, y - c) <= c - 20);
      for (const [a, b] of dots) if (x !== a || y !== b) assert(Math.hypot(x - a, y - b) > 15);
      if (!route.arrived) assert(Math.hypot(x - lines[0][0], y - lines[0][1]) > 16);
    }
  }
});

test('guidance follows interactions within the venue instead of stopping at its edge', () => {
  const { route, site, tasks, done } = journey();
  const room = site('room'), hydro = site('hydro'), bird = site('canary');
  room.spots = { buy: { x: -3, z: 7.2, near: 2.1 } };
  route.update(room.at(0, -23), room.forward, room);
  assert.equal(route.destination.id, 'room');
  assert.equal(route.label(), clues.room);
  assert(!route.arrived);
  close(route.metres, room.at(0, -23).angleTo(room.at(-3, 7.2)) * R);
  route.update(room.at(-3, 5.3), room.forward, room);
  assert(route.arrived);

  let next = { x: -15.6, z: -2 };
  tasks.waypoint = () => next;
  route.update(hydro.dir, hydro.forward, hydro);
  close(route.metres, Math.hypot(next.x, next.z));
  next = { x: -9, z: 8.6 };
  route.update(hydro.dir, hydro.forward, hydro);
  close(route.metres, Math.hypot(next.x, next.z));

  tasks.birdQuest = true;
  route.update(hydro.dir, hydro.forward, hydro);
  assert.equal(route.destination, bird);
  next = bird.at(0, 5).multiplyScalar(R + 8);
  route.update(bird.dir, bird.forward, bird);
  close(route.metres, 5);
  close(next.length(), R + 8);
  done.add('canary'); // the stow animation can still report a bird quest
  route.update(bird.dir, bird.forward, bird);
  assert.notEqual(route.destination, bird);
  assert(!route.inside);
});

test('wrapped instructions on a narrow screen leave a gap above the map', t => {
  let resize, bottom = 114.5;
  const oldObserver = globalThis.ResizeObserver, oldStyle = globalThis.getComputedStyle;
  t.after(() => { globalThis.ResizeObserver = oldObserver; globalThis.getComputedStyle = oldStyle; });
  globalThis.ResizeObserver = class {
    constructor(callback) { resize = callback; }
    observe() {}
  };
  globalThis.getComputedStyle = () => ({ top: '88px' });
  const { canvas } = chart(t, { getBoundingClientRect: () => ({ bottom }) });
  resize();
  assert.equal(canvas.style.marginTop, '35px');
  bottom = 64;
  resize();
  assert.equal(canvas.style.marginTop, '0px');
});

test('using the suggested valves, vent and shrine gates really awards both proofs', t => {
  const { site } = journey();
  const hydro = site('hydro'), shrine = site('shrine'), sites = [hydro, shrine];
  hydro.spots = {
    valves: [[-15.6, -2], [11.6, -3], [0, -13.6]].map(([x,z]) => ({ x, z, near: 2.3 })),
    vent: { x: -9, z: 8.6, r: 1.9, y: .3 }, steam: [[0, 0, 0]],
  };
  shrine.tunnel = tunnel;
  const doc = globalThis.document, height = globalThis.innerHeight;
  t.after(() => { globalThis.document = doc; globalThis.innerHeight = height; });
  const ctx = new Proxy({}, { get: () => () => ({ addColorStop() {} }) });
  globalThis.document = { createElement: () => ({ getContext: () => ctx }) };
  globalThis.innerHeight = 600;
  const world = { sites: { sites }, places: createPlaces(sites) };
  const tasks = createDoings(new Scene(), world, {
    pip: { root: new Group(), gear: {} }, state: { alt: 0 }, sound: { play() {} }, announce() {}, dust() {},
  });
  const route = createNavigation(sites, tasks, site('sprout').dir);
  let p = { x: 0, z: 0 };
  for (let i = 0; i < 4; i++) {
    p = tasks.waypoint('hydro', p);
    const up = hydro.at(p.x, p.z);
    route.update(up, hydro.forward, hydro);
    assert(route.arrived);
    tasks.update(.016, true, up);
    if (i < 3) {
      assert.equal(tasks.offer(up), 'Open the valve');
      tasks.act(up);
    }
  }
  assert(tasks.did('hydro'));
  p = { x: 2, z: -17 };
  for (const end of [-22, 5]) {
    p = tasks.waypoint('shrine', p);
    assert.equal(p.z, end);
    const up = shrine.at(p.x, p.z);
    tasks.update(.016, true, up);
    route.update(up, shrine.forward, shrine);
    if (end < 0) close(route.metres, 27);
  }
  assert.deepEqual(tasks.deeds, [2,2]);
  assert.equal(route.destination.id, 'sprout');
});

test('only after the finale, the gold house leads to the real lift threshold and clears on restart', t => {
  const { route, done, site } = journey();
  const { map, dots, lines, canvas } = chart(t);
  const grove = site('sprout').dir, view = anyTangent(grove);
  const hut = { id: 'playroom', name: 'Benny’s Playroom', dir: walk(grove, view, 36), threshold: walk(grove, view, 33.15), reach: 2.1 };
  for (const p of route.proofs) done.add(p.id);
  route.update(grove, view, null); map.draw(route);
  assert.equal(route.destination.id, 'sprout');
  route.update(grove, view, null, hut); map.draw(route);
  close(route.metres, 33.15); close(route.angle, 0);
  assert.equal(dots.length, 1); assert.deepEqual(dots[0], lines[0]);
  assert.ok(dots[0][1] < canvas.height / 2 - 35);
  assert.match(canvas['aria-label'], /Playroom.*33 m/);
  route.update(walk(grove, view, 31.1), view, null, hut); map.draw(route);
  assert.ok(route.arrived);
  assert.match(canvas['aria-label'], /Take the lift/);
  done.clear(); route.update(grove, view, null); map.draw(route);
  assert.ok(!canvas['aria-label'].includes('Playroom'));
  assert.equal(dots.length, 11);
});
