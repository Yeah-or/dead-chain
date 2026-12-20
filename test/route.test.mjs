import test from 'node:test';
import assert from 'node:assert/strict';
import { checkpoint, rewind, createLeaf, clues, nextStop } from '../src/route.js';
import { LOCATIONS } from '../src/locations.js';
import { SPAWN } from '../src/sphere.js';

const sites = LOCATIONS.filter(s => s.built && clues[s.id]);
test('all 12 real venues can be routed and retried in any order', () => {
  assert.equal(sites.length, 12);
  const done = new Set();
  let up = SPAWN;
  for (let n = 1; n <= 12; n++) {
    const s = nextStop(sites, id=>done.has(id), up, null, null, false);
    assert(s && !done.has(s.id));
    done.add(s.id); up = s.dir;
    const copy = new Set(done);
    rewind(copy);
    assert.deepEqual([...copy], [...done].slice(0, checkpoint(n)));
    assert.equal(copy.size, n < 4 ? 0 : n < 8 ? 4 : n < 12 ? 8 : 12);
  }
  assert.equal(nextStop(sites, id=>done.has(id), up, null, null, false), null);
  assert.equal(nextStop(sites, ()=>false, up, null, sites[0], true).id, 'canary');
});
test('the rescue cannot be farmed by restarting from four or eight', () => {
  const leaf = createLeaf();
  leaf.record(2); assert(!leaf.use());
  leaf.record(3); assert(leaf.use()); assert(!leaf.use());
  leaf.retry(4); leaf.record(5); leaf.retry(8); assert(!leaf.use());
  leaf.retry(0); leaf.record(3); leaf.record(4); leaf.retry(4); assert(leaf.use());
});
