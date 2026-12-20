import test from 'node:test';
import assert from 'node:assert/strict';
import { BOARD, layoutAtlas, paintAtlas } from '../src/sites/atlas.js';
import { LOCATIONS } from '../src/locations.js';
import { R, SPAWN } from '../src/sphere.js';

const locations = LOCATIONS.filter(l => l.built);
const rows = layoutAtlas(locations);

test('all 14 landmarks have separate signs, correct distances and unobstructed icons', () => {
  assert.equal(rows.length, 14);
  assert.equal(new Set(rows.map(r => r.id)).size, 14);
  assert.equal(rows.find(r => r.id === 'sprout').x, BOARD.width / 2);
  for (const row of rows) {
    assert.ok(row.hint && row.name);
    assert.equal(row.distance, Math.round(SPAWN.angleTo(locations.find(l => l.id === row.id).dir) * R));
    assert.ok(row.x > 650 + 42 && row.x < 1750 - 42);
    const r = Math.hypot(row.x - 1200, row.y - 660);
    assert.ok(r > 42 + 32 && r < 488 - 42);
    for (const other of rows) if (other !== row) {
      assert.ok(Math.hypot(row.x - other.x, row.y - other.y) > 84);
      if (row.left === other.left) assert.ok(Math.abs(row.cy - other.cy) > 130);
    }
  }
});

test('banner holds its longest names and hints even with a wide fallback font', () => {
  const labels = [], noop = () => {};
  const ctx = new Proxy({
    createRadialGradient: () => ({ addColorStop: noop }),
    measureText: s => ({ width: parseFloat(ctx.font.split(' ')[1]) * s.length }),
    fillText(label, x, y) {
      const width = ctx.measureText(label).width;
      const left = x - width * ({ left: 0, center: .5, right: 1 })[ctx.textAlign];
      labels.push({ label, left, right: left + width, y });
    },
  }, { get: (o,k) => o[k] ?? noop });
  const icons = Object.fromEntries(rows.map(r => [r.id, { image: {} }]));
  paintAtlas(ctx, rows, {}, icons);
  for (const row of rows) {
    const find = label => labels.find(l => l.label === label);
    const name = find(row.name), distance = find(row.distance + ' m'), hint = find(row.hint);
    assert.ok(name.left > row.left + 106 && name.right < distance.left);
    assert.ok(distance.right < row.left + 592 && name.y === distance.y);
    assert.ok(hint.right < row.left + 592 && hint.y > name.y + 38);
  }
});

test('the Hacker House badge paints a filled cup and both handles', async t => {
  const original = globalThis.document;
  t.after(() => { globalThis.document = original; });
  let fills = 0, handles = 0;
  const ctx = new Proxy({
    createRadialGradient: () => ({ addColorStop() {} }),
    fill: () => fills++, bezierCurveTo: () => handles++,
  }, { get: (o, k) => o[k] ?? (() => {}) });
  globalThis.document = { createElement: () => ({ getContext: () => ctx }) };
  const { emblem } = await import('../src/sites/emblems.js');
  const icon = emblem('hackers', '#ffdd80');
  assert.equal(fills, 1);
  assert.equal(handles, 2);
  icon.dispose();
});
