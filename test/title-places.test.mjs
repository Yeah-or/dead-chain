import test from 'node:test';
import assert from 'node:assert/strict';
import { GREENHOUSE } from '../src/garden.js';
import { LOCATIONS, location } from '../src/locations.js';
import { Site } from '../src/places.js';
import { SPAWN, walk } from '../src/sphere.js';
import { menuBackdrop, stackedPortrait } from '../src/title-places.js';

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

test('the stacked menu leaves space for the leaf tips and feet above Play', () => {
  for (const [height, top, bottom] of [[844, 244, 637], [686, 201, 493], [568, 148, 414], [660, 206, 485], [800, 220, 580], [460, 128, 305]]) {
    const { distance, aim, fov } = stackedPortrait(height, top, bottom);
    assert.ok(distance * .74 <= 5);
    const pitch = Math.atan((aim - 1.45) / distance);
    const project = (y, towardCamera) => {
      const angle = Math.atan((y - 1.45) / (distance - towardCamera));
      return height * (.5 - .5 * Math.tan(angle - pitch) / Math.tan(fov * Math.PI / 360));
    };
    assert.ok(project(2.62, .42) > top, 'leaves under the record at ' + height);
    assert.ok(project(0, .54) < bottom, 'feet above Play at ' + height);
  }
});
