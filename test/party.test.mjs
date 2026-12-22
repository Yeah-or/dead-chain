import test from 'node:test';
import assert from 'node:assert/strict';
import { R, CELLS, buildCourse, cellOf } from '../src/party/course.js';
import { createHerd, sizeOf } from '../src/party/herd.js';
import { createTally, goalAt, GOALS, FULL } from '../src/party/goals.js';
import { createRunner } from '../src/party/runner.js';
import { createLedger, worth, LEAST } from '../src/party/ledger.js';
import { createCrew } from '../src/party/crew.js';

const TOP = { x: 0, y: 1, z: 0, alt: 0 };
// --- just enough protobuf to write a transaction down
const vi = (n) => { const o = []; do { o.push((n % 128) | (n > 127 ? 128 : 0)); n = Math.floor(n / 128); } while (n); return o; };
const put = (no, v) => { const b = typeof v === 'string' ? [...new TextEncoder().encode(v)] : v; return [...vi(no * 8 + 2), ...vi(b.length), ...b]; };
const any = (type, body) => [...put(1, type), ...put(2, body)];
const tx = (...messages) => Uint8Array.from(put(1, messages.flatMap((m) => put(1, m))));
const order = (market, price, amount) => [...put(1, market), ...put(2, [...put(3, String(price * 1e18)), ...put(4, String(amount * 1e18))])];
const MARKETS = { m: ['INJ/USDT PERP', 6], x: ['ATOM/INJ', 18] };

test('a transaction is worth all the orders in it, wrapped or in a batch', () => {
  const one = any('/injective.exchange.v2.MsgCreateSpotLimitOrder', put(2, order('m', 5, 3)));
  assert.equal(worth(tx(one), MARKETS), 15);
  assert.equal(worth(tx(any('/cosmos.authz.v1beta1.MsgExec', put(2, one))), MARKETS), 15);
  assert.equal(worth(tx(any('/injective.exchange.v2.MsgBatchUpdateOrders', [...put(7, order('m', 5, 1)), ...put(8, order('m', 4, 2))])), MARKETS), 13);
  assert.equal(worth(tx(any('/injective.exchange.v2.MsgCreateSpotLimitOrder', put(2, order('x', 5, 3)))), MARKETS), 0, 'not priced in dollars');
});
test('money sent counts, and INJ at the price that last went by', () => {
  const rates = {}; worth(tx(any('/injective.exchange.v2.MsgCreateSpotLimitOrder', put(2, order('m', 5, 1)))), MARKETS, rates);
  assert.equal(worth(tx(any('/cosmos.bank.v1beta1.MsgSend', put(3, [...put(1, 'inj'), ...put(2, '4000000000000000000')]))), MARKETS, rates), 20);
  assert.equal(worth(Uint8Array.from([10, 200, 1]), MARKETS), 0, 'nonsense is worth nothing and breaks nothing');
});
test('every block is read once and in order, over a node that fails, and only ten dollars or more count', async () => {
  const small = tx(any('/injective.exchange.v2.MsgCreateSpotLimitOrder', put(2, order('m', 1, LEAST - 1)))), big = tx(any('/injective.exchange.v2.MsgCreateSpotLimitOrder', put(2, order('m', 1, LEAST))));
  const seen = []; let calls = 0;
  const ledger = createLedger((found, total, height) => seen.push([height, found.length, total]), async () => { if (++calls === 2) throw new Error('down'); return { result: { block: { data: { txs: [small, big].map((t) => btoa(String.fromCharCode(...t))) } } } }; });
  ledger.start(); ledger.height(5); assert.equal(calls, 0, 'waits for the market list'); ledger.setMarkets(MARKETS);
  ledger.height(10); ledger.height(13); ledger.height(12);
  for (let i = 0; i < 60 && seen.length < 4; i++) await new Promise((r) => setTimeout(r, 25));
  assert.deepEqual(seen, [10, 11, 12, 13].map((h) => [h, 1, 2]));
});
test('there is no limit to the crowd, and nobody in it is lost or thrown off the planet', () => {
  const herd = createHerd(); for (let i = 0; i < 9000; i++) herd.add(10 ** (1 + (i % 40) / 10), TOP);
  for (let i = 0; i < 90; i++) herd.step(1 / 30, { ...TOP, alt: 40 });
  assert.equal(herd.count, 9000);
  for (let i = 0; i < 9000; i += 37) { const m = herd.at(i); assert.ok(Math.abs(Math.hypot(m.x, m.y, m.z) - 1) < 1e-4); assert.ok(m.h >= -4 && m.h < 60); }
});
test('they come for him on the ground, and in the end on the highest roof as well', () => {
  for (const kind of [null, 'tower']) {
    const herd = createHerd(), s = kind && herd.course.sites.find((q) => q.kind === kind), t = s ? { x: s.up[0], y: s.up[1], z: s.up[2], alt: s.boxes[0].top } : TOP;
    for (let i = 0; i < (s ? 1500 : 60); i++) herd.add(50, t);
    let who = -1, secs = 0; while (who < 0 && secs < 90) { who = herd.step(1 / 30, t); secs += 1 / 30; }
    assert.ok(who >= 0, `${kind || 'ground'}: nobody reached him`); if (s) assert.ok(secs > 5, 'a roof is worth climbing');
  }
});
test('only who can be seen is sent to be drawn', () => {
  const herd = createHerd(), out = { near: new Float32Array(0), far: new Float32Array(0) }; for (let i = 0; i < 4000; i++) herd.add(20, TOP);
  herd.show({ x: 0, y: R + 4, z: -7 }, { x: 0, y: -0.3, z: 0.95 }, 0.4, 17, out);
  assert.ok(out.nearCount + out.farCount < 1500);
});
test('every square of the planet is found, and no course begins where Pip does', () => {
  const c = buildCourse(); assert.ok(c.sites.filter((s) => s.kind !== 'tree').length >= 20);
  for (let i = 0; i < 500; i++) { const a = i * 2.4, y = 1 - i / 250, r = Math.sqrt(Math.max(0, 1 - y * y)), k = cellOf(Math.cos(a) * r, y, Math.sin(a) * r); assert.ok(k >= 0 && k < 6 * CELLS * CELLS); }
  assert.equal(c.probe(0, 1, 0, 0, 0.4, 1, 0.3).wall, null);
});
test('Pip gets up on the blocks by jumping, never through a wall, and a pad throws him on to the tower', () => {
  const run = (dir, at, alt = 0) => { const c = buildCourse(), me = createRunner(c), s = c.sites.find((q) => q.kind === dir), v = [0, 1, 2].map((i) => s.up[i] * R + s.right[i] * at[0] + s.fwd[i] * at[1]), l = Math.hypot(...v); ['x', 'y', 'z'].forEach((k, i) => { me.up[k] = v[i] / l; me.heading[k] = me.view[k] = s.right[i] * at[2]; }); me.alt = alt; return me; };
  const ahead = { x: 0, y: 1, active: true }, none = { x: 0, y: 0, active: false };
  const walker = run('stairs', [-10, 0, 1]); let top = 0; for (let i = 0; i < 120; i++) { walker.step(1 / 60, ahead, false, false); top = Math.max(top, walker.alt); } assert.ok(top < 0.5, 'walked up a wall');
  const jumper = run('stairs', [-10, 0, 1]); top = 0; for (let i = 0; i < 180; i++) { jumper.step(1 / 60, ahead, jumper.grounded, false); if (jumper.grounded) top = Math.max(top, jumper.alt); } assert.ok(top >= 2.4, `only got to ${top}`);
  const pad = run('tower', [-6, 0, 1], 0.35); top = 0; for (let i = 0; i < 90; i++) { pad.step(1 / 60, i < 45 ? ahead : none, false, false); top = Math.max(top, pad.alt); } assert.ok(top > 5.4);
});
test('the crew answers every time, and with samples when the chain says nothing', () => {
  const back = [], crew = createCrew((m, give) => { structuredClone(m, { transfer: give }); back.push(m); });
  const m = { run: 1, dt: 0.1, pace: 1, target: { ...TOP, alt: 60 }, cam: { x: 0, y: 64, z: -7 }, look: { x: 0, y: -0.3, z: 0.95 }, cone: 0.3, close: 17 };
  crew({ reset: true }); for (let i = 0; i < 200; i++) crew(m);
  assert.equal(back.length, 200); assert.equal(back[60].count, 0); assert.ok(back[199].count > 30 && !back[199].live && !back[199].waiting);
});

// Pip put down beside a structure, looking along its x axis
const beside = (c, kind, x, z, way = 1) => { const me = createRunner(c), s = c.sites.find((q) => q.kind === kind), v = [0, 1, 2].map((i) => s.up[i] * R + s.right[i] * x + s.fwd[i] * z), l = Math.hypot(...v); ['x', 'y', 'z'].forEach((k, i) => { me.up[k] = v[i] / l; me.heading[k] = me.view[k] = s.right[i] * way; }); return me; };
const AHEAD = { x: 0, y: 1, active: true }, IDLE = { x: 0, y: 0, active: false };
test('the second press in the air is a somersault, once, and with a wall ahead it is a climb', () => {
  const c = buildCourse(), me = createRunner(c), said = [];
  for (let i = 0; i < 90; i++) said.push(me.step(1 / 60, IDLE, i === 0 || i === 20 || i === 30, false));
  assert.equal(said.filter((s) => s === 'flip').length, 1); assert.ok(said.includes('land'));
  const cat = beside(c, 'cliffs', -10, -2); let top = 0, climbed = false;
  for (let i = 0; i < 150; i++) { const s = cat.step(1 / 60, AHEAD, i === 6 || i === 16, false); climbed ||= s === 'climb'; if (cat.grounded) top = Math.max(top, cat.alt); }
  assert.ok(climbed && top > 3, `three metres of wall, and he got to ${top.toFixed(1)}`);
});
test('slide in the air brings him straight down, and slide on the ground takes him under what nobody else can pass', () => {
  const c = buildCourse(), me = createRunner(c), said = []; for (let i = 0; i < 60; i++) said.push(me.step(1 / 60, IDLE, i === 0, i === 18)); assert.ok(said.includes('dive') && said.includes('slam'));
  const low = createRunner(c), s = c.sites.find((q) => q.kind === 'slots'), at = (z) => [0, 1, 2].map((i) => s.up[i] * R + s.fwd[i] * z), v = at(-10), l = Math.hypot(...v);
  ['x', 'y', 'z'].forEach((k, i) => { low.up[k] = v[i] / l; low.heading[k] = low.view[k] = s.fwd[i]; }); let under = 0;
  for (let i = 0; i < 160; i++) { const z = (low.up.x * s.fwd[0] + low.up.y * s.fwd[1] + low.up.z * s.fwd[2]) * R; if (low.step(1 / 60, AHEAD, false, z > -7.6 && low.slide <= 0) === 'under') under++; }
  assert.ok(under >= 2, `went under ${under}`);
});
test('a burn throws those who are near, they come down again, and nobody is lost', () => {
  const herd = createHerd(), d = (m) => [Math.sin(m / R), Math.cos(m / R), 0]; for (let i = 0; i < 40; i++) herd.add(50, TOP, d(3 + i * 0.6));
  const far = { ...TOP, alt: 30 }; for (let i = 0; i < 40; i++) herd.step(1 / 30, far, 0.01);
  herd.step(1 / 30, { ...TOP, alt: 2 }, 0.01, { reach: 10, power: 16 }); assert.ok(herd.tossed >= 10 && herd.tossed < 40, `${herd.tossed} thrown`);
  let high = 0; for (let i = 0; i < 90; i++) { herd.step(1 / 30, far, 0.01); high = Math.max(high, herd.at(0).h); }
  assert.ok(high > 2); assert.equal(herd.count, 40); for (let i = 0; i < 40; i++) assert.ok(herd.at(i).h < 5 && herd.at(i).vy === 0);
});
test('more money, a bigger man; all eight kinds come, and are handed over in order', () => {
  assert.ok(sizeOf(10) < 0.8 && sizeOf(1000) > 1.2 && sizeOf(100000) > 2.2 && sizeOf(1e9) <= 2.7);
  const herd = createHerd(), out = { near: new Float32Array(0), far: new Float32Array(0) }; for (let i = 0; i < 3000; i++) herd.add(20, TOP); for (let i = 0; i < 60; i++) herd.step(1 / 30, { ...TOP, alt: 40 });
  herd.show({ x: 0, y: R + 8, z: -9 }, { x: 0, y: -0.6, z: 0.8 }, 0.2, 14, out);
  for (const [data, kinds, n] of [[out.near, out.nearKinds, out.nearCount], [out.far, out.farKinds, out.farCount]]) { assert.equal(kinds.reduce((a, b) => a + b), n); let i = 0; kinds.forEach((q, k) => { for (let j = 0; j < q; j++, i++) assert.equal(Math.floor(data[i * 8 + 7] / 8), k); }); }
  assert.ok(out.farKinds.every((q) => q > 0));
});
test('nothing on the course stands in anything else, there are coins on top, and every place can be found', () => {
  const c = buildCourse(); assert.equal(new Set(c.sites.map((s) => s.name).filter(Boolean)).size, c.places); assert.ok(c.coins.length > 300);
  for (let i = 0; i < c.sites.length; i++) for (let j = 0; j < i; j++) { const a = c.sites[i], b = c.sites[j]; assert.ok(Math.acos(Math.min(1, a.up[0] * b.up[0] + a.up[1] * b.up[1] + a.up[2] * b.up[2])) * R > a.reach + b.reach + 1.5, `${a.kind} and ${b.kind}`); }
});
test('tricks in a row are worth more, the chain lapses, and goals follow one another without end', () => {
  const t = createTally(0); const one = t.trick('flip'); for (let i = 0; i < 6; i++) t.trick('climb'); assert.ok(t.trick('flip') > one); assert.equal(t.times, 3);
  t.pass(4); assert.equal(t.times, 1, 'too long on the ground');
  t.count('coins', GOALS[0].need); assert.equal(t.pass(0.1).stat, 'coins'); assert.equal(t.level, 1); assert.equal(t.done, 0, 'the next one starts from nothing');
  for (let i = 0; i < 60; i++) { const g = goalAt(i); assert.ok(g.text && g.need > 0 && t.stats[g.stat] !== undefined, `goal ${i}`); } assert.ok(FULL > 0);
});
