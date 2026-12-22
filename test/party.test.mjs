import test from 'node:test';
import assert from 'node:assert/strict';
import { R, CELLS, buildCourse, cellOf } from '../src/party/course.js';
import { createHerd } from '../src/party/herd.js';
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
