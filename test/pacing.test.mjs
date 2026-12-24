import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createPacing, packLimit } from '../src/pacing.js';

test('burst filtering, cap and steady rotation over all twelve proofs', () => {
  for (let level = 0; level <= 12; level++) {
    const pacing = createPacing(), pool = [], times = [];
    const cap = [3, 5, 5, 8, 8, 8, 12, 12, 12, 15, 15, 17, 20][level];
    assert.equal(packLimit(level), cap);
    for (let tick = 1; tick <= 1200; tick++) {
      for (let i = 0; i < 20; i++) pacing.offer({ usd: 25, i, tick });
      pacing.advance(0.05, level, pool, false, (order, rotate) => {
        assert.equal(order.tick, tick);
        assert.equal(order.i, 10); // only the latest ten in the block were retained
        assert.ok(tick >= 50);
        if (times.length) assert.ok((tick - times.at(-1)) * 0.05 >= 3.099 - 0.09 * level);
        times.push(tick);
        assert.equal(rotate, pool.length === cap);
        if (rotate) pool.shift();
        pool.push({ mode: 'run', away: 40, order });
        return true;
      });
    }
    assert.equal(pool.length, cap);
    assert.ok(times.length > cap);
  }
});

test('ten-second learning window delays giants and never stacks on a continuation', () => {
  const pacing = createPacing();
  const arrivals = [];
  const spawn = order => { arrivals.push(order.usd); return true; };
  for (let i = 0; i < 99; i++) {
    pacing.offer({ usd: 5000 });
    pacing.advance(.1, 0, [], false, spawn);
  }
  assert.ok(pacing.intro);
  assert.deepEqual(arrivals, []);
  pacing.advance(.4, 0, [], false, spawn);
  assert.ok(!pacing.intro);
  assert.deepEqual(arrivals, [5000]);
  pacing.reset({ retry: true, revive: true });
  pacing.advance(1, 0, [], false, spawn);
  assert.ok(pacing.protected && !pacing.intro);
  pacing.reset({ retry: true });
  pacing.advance(1, 4, [], false, spawn);
  assert.ok(!pacing.intro && !pacing.protected);
});

test('giants are spaced and cannot block eligible smaller orders', () => {
  for (const level of [0, 3, 6, 12]) {
    const pacing = createPacing(), pool = [], times = [];
    let ordinary = 0;
    for (let tick = 1; tick <= 700; tick++) {
      pacing.offer({ usd: 10000 });
      pacing.offer({ usd: 20 });
      pacing.advance(0.1, level, pool, false, order => {
        if (order.usd >= 1000) {
          times.push(tick / 10);
          pool.push({ mode: 'run', away: 32, order });
        } else ordinary++;
        return true;
      });
    }
    assert.ok(ordinary > 10);
    assert.equal(times.length, level < 6 ? 1 : 2);
    if (times.length > 1) assert.ok(times[1] - times[0] >= 16.99 - level * 0.45);
  }
});

test('retry, safety, rescue and recovery do not accumulate spawn debt', () => {
  const p = createPacing();
  const never = () => assert.fail('unexpected arrival');
  p.offer({ usd: 14 }); p.reset({ retry: true });
  p.advance(4.9, 7, [], false, never);
  p.advance(1, 7, [], false, never);
  p.offer({ usd: 15 });
  p.advance(0.1, 7, [], true, never);
  p.advance(10, 7, [], false, never);
  p.rescue();
  assert.ok(p.protected);
  p.advance(1.51, 7, [], false, never);
  assert.ok(!p.protected && p.recovery > 0);
  p.relief(5); p.offer({ usd: 17 });
  p.advance(4.99, 7, [], false, never);
  let total = 0;
  p.advance(0.1, 7, [], false, () => { total++; return true; });
  assert.equal(total, 1);
  assert.equal(p.recovery, 0);
});

test('scripted waves emerge in pairs, bell cancels stragglers, blocked queues expire', () => {
  const p = createPacing(), bell = {}, seen = [];
  for (let i = 1; i <= 12; i++) p.offer({ usd: i, tight: bell, note: 'floor' });
  const spawn = order => { seen.push(order.usd); return true; };
  p.advance(0.01, 0, [], false, spawn);
  p.advance(0.09, 0, [], false, spawn);
  assert.deepEqual(seen, [12,11]);
  p.cancelWave(bell);
  p.advance(1, 0, [], false, spawn);
  assert.equal(seen.length, 2);
  p.offer({ usd: 240, note: 'Santa' });
  p.advance(0.2, 0, [], false, () => false);
  p.advance(3, 0, [], false, spawn);
  assert.equal(seen.length, 2);
});

test('final seed orders keep their own cadence and original transaction', () => {
  const p = createPacing();
  p.relief(5);
  const pool = Array.from({ length: 16 }, () => ({ mode: 'run', order: { usd: 120 }, away: 5 }));
  for (let i = 0; i < 10; i++) {
    const seed = { seed: true, note: 'seed', usd: 18, hash: 'order' + i };
    p.offer(seed);
    let spawned;
    p.advance(0.55, 12, pool, false, order => { spawned = order; return true; });
    assert.equal(spawned, seed);
  }
});

test('a paid continuation gets four seconds of protection, a new run clears it', () => {
  const p = createPacing();
  p.reset({ retry: true, revive: true });
  p.advance(3.99, 11, [], false, () => false);
  assert.ok(p.protected);
  p.advance(.02, 11, [], false, () => false);
  assert.ok(!p.protected);
  p.reset({ retry: true, revive: true });
  assert.ok(p.protected);
  p.reset({ retry: true });
  assert.ok(!p.protected);
});
