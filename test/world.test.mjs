import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { R, SPAWN, height, walk, anyTangent, rng } from '../src/sphere.js';
import { LOCATIONS, PARKS, location } from '../src/locations.js';
import { Site, createPlaces } from '../src/places.js';
import { park } from '../src/sites/parks.js';

const landmarks = LOCATIONS.filter(l => l.built);
const mazes = PARKS.filter(p => p.kind === 6);
const distance = (a, b = SPAWN) => a.dir.angleTo(b) * R;
const gap = (a, b) => distance(a, b.dir) - a.radius - b.radius;

test('The compact planet keeps every landmark, yard, maze and a clear start', () => {
  assert.equal(R, 185);
  assert.equal(landmarks.length, 14);
  assert.equal(PARKS.length, 14); // ten yards and four mazes
  assert.equal(mazes.length, 4);
  assert.ok(Math.abs(distance(location('sprout')) - 62) < 1e-6);
  assert.ok(distance(location('lounge')) >= 80 && distance(location('lounge')) <= 87);
  assert.ok(distance(PARKS[0]) < 45 && distance(mazes[0]) <= 115);
  // Keep undeveloped lots available for their future venues.
  const footprint = [...LOCATIONS, ...PARKS];
  for (const a of footprint) {
    assert.ok(distance(a) > a.radius + 25, a.id);
    if (a.built && a.id !== 'sprout' || PARKS.includes(a)) assert.equal(height(a.dir), 0);
    for (const b of footprint) {
      if (a !== b) assert.ok(gap(a,b) > 12, a.id + ' overlaps ' + b.id);
    }
  }
  const nearest = landmarks.map(a => Math.min(...landmarks.filter(b => a !== b).map(b => gap(a,b)))).sort((a,b) => a-b);
  assert.ok(nearest[0] >= 30);
  assert.ok((nearest[6] + nearest[7]) / 2 < 85);
});

test('Site hash matches the ordered scan at borders, overlaps and 10,000 seeded positions', () => {
  const sites = landmarks.concat(PARKS).map(s => new Site(s));
  const random = rng(2024);
  const sample = () => new Vector3(random()-.5,random()-.5,random()-.5).normalize();
  for (let i = 0; i < 245; i++) sites.push(new Site({ id: 'small'+i, dir: sample(), radius: 4.5 }));
  sites.push(new Site({ id: 'overlap', dir: sites[0].dir.clone(), radius: 12 }));
  const places = createPlaces(sites);
  function compare(dir) {
    // The place he stands in comes before the grounds of one he is only near; otherwise the first in order
    const expected = sites.find(s => s.dir.dot(dir) > s.core) ?? sites.find(s => s.dir.dot(dir) > s.near) ?? null;
    assert.equal(places.find(dir), expected);
  }
  for (const s of sites) {
    compare(s.dir);
    for (const epsilon of [-1e-6, 0, 1e-6]) compare(walk(s.dir, anyTangent(s.dir), s.radius + 6 + epsilon));
  }
  for (let i = 0; i < 10000; i++) compare(sample());
});

test('Maze corners, all four entrances and the gate remain usable on the sphere', () => {
  // The yard builder allocates a blank sheet. Its collision data needs no drawing context.
  const prior = globalThis.document;
  globalThis.document = { createElement: () => ({ getContext: () => null }) };
  try {
    for (const m of mazes) {
      assert.equal(m.cells, 13);
      const site = park(m, {}).site, places = createPlaces([site]);
      assert.equal(site.gates.length, 1);
      const side = m.cells * 2.1;
      for (const sign of [-1,1]) {
        assert.equal(places.floor(site.at(sign * side, 0), 0, 8, .1), 0);
        assert.equal(places.floor(site.at(0, sign * side), 0, 8, .1), 0);
        for (const k of [-1,1]) {
          const corner = site.at(sign * side, k * side);
          assert.equal(height(corner), 0);
          assert.equal(places.floor(corner, 7, .3, .1), 6.6);
        }
      }
      // Follow Pip as he leaves a maze. The nearest site fallback must keep
      // its destination on the compact, square navigation grid.
      places.update(.1, site.at(m.radius + 10, 0), 0);
      assert.ok(site.fields.some(f => f.at >= 0));
      assert.ok(site.map.half <= 33);
    }
  } finally {
    if (prior === undefined) delete globalThis.document;
    else globalThis.document = prior;
  }
});
