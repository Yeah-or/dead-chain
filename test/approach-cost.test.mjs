import test from 'node:test';
import assert from 'node:assert/strict';
import { MeshBasicMaterial, Scene } from 'three';
import { Site, area, createPlaces } from '../src/places.js';
import { createMeadow } from '../src/turf.js';
import { SPAWN, anyTangent, rng, walk } from '../src/sphere.js';

test('static chase grids match exhaustive cell tests, including stairs, cellar and pool edges', () => {
  const site = new Site({ id: 'grid', radius: 24, halfSide: 18, dir: SPAWN });
  site.wells.push(area(4, 1, 3, 4, .3));
  site.halls.push(area(3, 0, 15, 11, .7));
  site.pools.push({ x: -5, z: -10, r: 2.5, rim: .2 });
  site.wards.push(area(15, 5, 4, 11, 1.3));
  const rand = rng(981);
  for (let i = 0; i < 190; i++) {
    const x = 48 * rand() - 24, z = 48 * rand() - 24;
    if (!(i % 4)) site.drum(x, z, rand() * 3, 5 * rand());
    else site.solid(x, z, .3 + 6 * rand(), .3 + 6 * rand(), rand() * 8 - 4, {
      ry: 6 * rand(), slope: i % 3 ? 0 : .8 - rand(), y0: i % 5 ? -4 : 2,
    });
  }
  const places = createPlaces([site]);
  const { half, n, h } = site.map;
  function inside(s, x, z, pad) {
    const dx = x - s.x, dz = z - s.z;
    if (s.r) return dx * dx + dz * dz < (s.r + pad) ** 2;
    return Math.abs(dx * s.c - dz * s.s) < s.hw + pad && Math.abs(dx * s.s + dz * s.c) < s.hd + pad;
  }
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = i + .5 - half, z = j + .5 - half, k = j * n + i;
    const well = inside(site.wells[0], x, z, 0);
    let y = well ? -60 : 0, deep = inside(site.halls[0], x, z, .35) ? -4.2 : NaN;
    for (const s of site.solids) {
      if (!inside(s, x, z, s.slope ? .1 : .34)) continue;
      const along = (x - s.x) * s.s + (z - s.z) * s.c;
      const top = s.y1 + s.slope * Math.max(-s.hd, Math.min(s.hd, along));
      if ((top > -.6 || well) && s.y0 < 1.9) y = Math.max(y, top);
      if (s.y1 < -.2 && s.y0 < -3.4 && !s.slope && !Number.isNaN(deep))
        deep = top > -1.5 ? NaN : Math.max(deep, top);
    }
    const pool = site.pools[0], d = Math.hypot(x - pool.x, z - pool.z);
    if (d < pool.r + .5) y = NaN; else if (d < pool.r + .95) y = pool.rim;
    if (inside(site.wards[0], x, z, .5)) y = NaN;
    assert.equal(h[k], Math.fround(y));
    assert.equal(h[k + n*n], Math.fround(deep));
  }
  site.chart = () => assert.fail('the first pursuit should already have a grid');
  places.update(.1, SPAWN, 0);
  assert.ok(site.fields.some(f => f.dist));
});

test('grass sampled ahead of Pip matches immediate planting across turns and cube seams', () => {
  const clear = { near: () => [] };
  function fixture() {
    const scene = new Scene();
    const meadow = createMeadow(scene, new MeshBasicMaterial(), {
      pits: clear, solids: clear, bare: dir => dir.z > .9 && dir.x < .09,
    });
    const shot = () => new Map(scene.children.filter(m => m.visible).map(m => [
      m.boundingSphere.center.toArray().join(','), m.instanceMatrix.array.slice(0, m.count * 16),
    ]));
    return { meadow, shot };
  }
  const streamed = fixture(), direct = fixture(), heading = anyTangent(SPAWN);
  for (let i = 0; i <= 640; i++) {
    const pos = walk(SPAWN, heading, i * .28);
    const view = anyTangent(pos).applyAxisAngle(pos, i === 320 ? Math.PI : Math.sin(i * .011));
    streamed.meadow.update(pos, view, i === 0);
    if (i % 80) continue;
    direct.meadow.update(pos, view, true);
    for (let step = 0; step < 18; step++) streamed.meadow.update(pos, view);
    assert.deepEqual(streamed.shot(), direct.shot());
  }
});
