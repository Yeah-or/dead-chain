import test from 'node:test';
import assert from 'node:assert/strict';
import { setImmediate as flush } from 'node:timers/promises';
import { connectChain } from '../src/chain.js';

function network(t, blocked = false) {
  const sockets = [], timers = [], status = [], requests = [];
  let ready = false;
  const mock = {
    localStorage: { getItem: k => k.endsWith('orders') ? '[null,{}]' : null, setItem() {} },
    WebSocket: class {
      constructor(url) { if (blocked) throw Error('blocked'); this.url = url; sockets.push(this); }
      send() {}
      close() { this.onclose?.(); }
      header(height) { this.onmessage({ data: JSON.stringify({ result: { data: { value: { header: { height } } } } }) }); }
    },
    fetch: async (url, options) => {
      requests.push(options.signal);
      return Response.json({ markets: ready ? [{ market_id: 'test', ticker: 'ABC/USDT' }] : [] });
    },
    addEventListener() {}, setInterval() {}, clearTimeout() {},
    setTimeout(fn, ms) { timers.push({ fn, ms }); },
  };
  for (const [k, v] of Object.entries(mock)) {
    const old = Object.getOwnPropertyDescriptor(globalThis, k);
    Object.defineProperty(globalThis, k, { configurable: true, value: v });
    t.after(() => { if (old) Object.defineProperty(globalThis, k, old); else delete globalThis[k]; });
  }
  const feed = connectChain({ onStatus(live) { status.push(live); assert.equal(live, feed.live); } });
  return { sockets, timers, status, requests, feed, recover() { ready = true; blocked = false; } };
}

test('a denied WebSocket cannot break startup or produce an immediate retry loop', async t => {
  const { sockets, timers, status, feed, recover } = network(t, true);
  await flush();
  assert.deepEqual(status, [false]);
  assert.deepEqual(feed.last, []);
  assert.equal(sockets.length, 0);
  const retry = timers.find(r => r.ms < 2000);
  assert.ok(retry.ms >= 800 && retry.ms <= 1200);
  recover(); retry.fn();
  assert.equal(sockets.length, 1);
});

test('fallback stays on for headers without markets and recovers after RPC or market outages', async t => {
  const { sockets, timers, status, feed, requests, recover } = network(t);
  await flush();
  assert.equal(requests.length, 4);
  assert.ok(requests.every(signal => signal instanceof AbortSignal));
  sockets[0].header(123);
  assert.equal(feed.live, false);
  recover(); await timers.find(r => r.ms > 10000).fn();
  sockets[0].header(124);
  assert.equal(feed.live, true);
  sockets[0].onmessage({ data: '{"error":{"message":"subscription rejected"}}' });
  assert.equal(feed.live, false);
  timers.find(r => r.ms < 2000).fn();
  assert.notEqual(sockets[0].url, sockets[1].url);
  sockets[0].header(125);
  assert.equal(feed.height, 124);
  sockets[1].header(126);
  assert.deepEqual(status, [false, true, false, true]);
});
