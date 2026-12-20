import test from 'node:test';
import assert from 'node:assert/strict';
import { GREENHOUSE } from '../src/garden.js';
import { LOCATIONS, location } from '../src/locations.js';
import { Site } from '../src/places.js';
import { SPAWN, walk } from '../src/sphere.js';
import { menuBackdrop } from '../src/title-places.js';

test('menu landmarks stay behind Pip throughout the camera sweep, without repeating', () => {
  const sites = [...LOCATIONS.filter(l => l.built), GREENHOUSE].map((loc, i) => new Site(loc, i * 0.32));
  const seen = new Set();
  for (let i = 0; i < 32; i++) {
    const random = () => i / 32;
    const { id, up, heading } = menuBackdrop(sites, null, random);
    assert.notEqual(menuBackdrop(sites, id, random).id, id);
    const site = sites.find(s => s.id === id);
    assert.ok(site, id);
    seen.add(id);
    const { x, z } = site.local(up);
    assert.ok(Math.hypot(x, z) < site.radius && z < 0, id);
    assert.ok(Math.abs(up.length() - 1) < 1e-9 && Math.abs(heading.length() - 1) < 1e-9);
    assert.ok(Math.abs(up.dot(heading)) < 1e-9);
    for (const a of [-0.57, -0.35, -0.13]) {
      const lens = walk(up, heading.clone().applyAxisAngle(up, a), 4.74);
      assert.ok(lens.dot(site.dir) < up.dot(site.dir), id);
    }
  }
  assert.ok(seen.size >= 8);
  for (const key of ['shrine', 'times-square', 'helix', 'greenhouse']) assert.ok(seen.has(key));
});

test('skip a blocked standing spot or a new wall at either end of the orbit', () => {
  const site = new Site(location('shrine')), other = new Site(location('lounge'));
  const { up, heading } = menuBackdrop([site], null);
  for (const angle of [null, -0.57, -0.13]) {
    const blocker = angle === null ? up : walk(up, heading.clone().applyAxisAngle(up, angle), 4.6);
    const { x, z } = site.local(blocker);
    site.solid(x, z, 0.35, 0.35, 2);
    assert.equal(menuBackdrop([site, other], null, () => 0).id, other.id);
    assert.equal(menuBackdrop([site], null).id, 'start');
    site.solids.pop();
  }
});

test('a missing scene falls back to a fresh copy of spawn', () => {
  const { up, heading } = menuBackdrop([], null);
  assert.notEqual(up, SPAWN);
  assert.ok(up.equals(SPAWN));
  assert.ok(Math.abs(heading.dot(up)) < 1e-9);
});
